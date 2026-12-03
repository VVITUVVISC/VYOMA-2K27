-- ============================================================================
-- VYOMA 2K26 — Migration 0005: Participant Track Registration System
-- Non-destructive migration: preserves all existing tables, records, & RLS.
-- Adds expanded registration statuses, public/internal remarks, status
-- change history, persistent server-side rate limiting, and secure RPCs.
-- Execute in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/mqbnoedmjvcjzeugbysi
-- ============================================================================

-- 1. Expand registration statuses safely & add remarks / status audit columns
DO $$
DECLARE
  v_con_name TEXT;
BEGIN
  SELECT c.conname INTO v_con_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'registrations'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%registration_status%';

  IF v_con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.registrations DROP CONSTRAINT %I', v_con_name);
  END IF;
END;
$$;

ALTER TABLE public.registrations
  ADD CONSTRAINT registrations_registration_status_check
  CHECK (registration_status IN ('pending', 'under_review', 'approved', 'confirmed', 'rejected', 'waitlisted', 'cancelled'));

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS public_remarks TEXT
    CHECK (public_remarks IS NULL OR char_length(trim(public_remarks)) <= 600),
  ADD COLUMN IF NOT EXISTS internal_remarks TEXT
    CHECK (internal_remarks IS NULL OR char_length(trim(internal_remarks)) <= 1000),
  ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS status_updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.registrations
SET status_updated_at = COALESCE(updated_at, created_at, now())
WHERE status_updated_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_registrations_ref_email
  ON public.registrations (upper(registration_number), lower(email));

-- 2. Registration Status Change History (Admin-only via RLS)
CREATE TABLE IF NOT EXISTS public.registration_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  public_remarks TEXT,
  internal_remarks TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reg_status_history_reg_id
  ON public.registration_status_history (registration_id, changed_at DESC);

ALTER TABLE public.registration_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reg_history_admin_select" ON public.registration_status_history;
CREATE POLICY "reg_history_admin_select" ON public.registration_status_history
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "reg_history_admin_insert" ON public.registration_status_history;
CREATE POLICY "reg_history_admin_insert" ON public.registration_status_history
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin());

GRANT SELECT, INSERT ON public.registration_status_history TO authenticated;
GRANT ALL ON TABLE public.registration_status_history TO service_role;

-- 3. Persistent Server-Side Rate Limiting Table (Private: No anon/auth SELECT)
CREATE TABLE IF NOT EXISTS public.tracking_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  blocked_until TIMESTAMPTZ
);

ALTER TABLE public.tracking_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tracking_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.tracking_rate_limits TO service_role;

-- 4. Update submit_vyoma_registration idempotent replays to return normalized public status metadata
DROP FUNCTION IF EXISTS public.track_vyoma_registration(TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.track_vyoma_registration(
  p_registration_number TEXT,
  p_email TEXT,
  p_rate_key TEXT DEFAULT 'global'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_ref TEXT;
  v_clean_email TEXT;
  v_rate_bucket TEXT;
  v_rl public.tracking_rate_limits%ROWTYPE;
  v_reg public.registrations%ROWTYPE;
  v_local_part TEXT;
  v_domain_part TEXT;
  v_masked_email TEXT;
  v_norm_status TEXT;
BEGIN
  v_rate_bucket := COALESCE(NULLIF(trim(p_rate_key), ''), 'global');

  -- Persistent sliding-window abuse protection: 15 lookups per 5-minute window per key
  SELECT * INTO v_rl
  FROM public.tracking_rate_limits
  WHERE bucket_key = v_rate_bucket
  FOR UPDATE;

  IF FOUND THEN
    IF v_rl.blocked_until IS NOT NULL AND v_rl.blocked_until > now() THEN
      RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Too many lookup attempts. Please wait a few minutes.';
    END IF;

    IF v_rl.window_start > now() - interval '5 minutes' THEN
      IF v_rl.attempt_count >= 15 THEN
        UPDATE public.tracking_rate_limits
        SET blocked_until = now() + interval '5 minutes',
            attempt_count = attempt_count + 1
        WHERE bucket_key = v_rate_bucket;
        RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Too many lookup attempts. Please wait a few minutes.';
      ELSE
        UPDATE public.tracking_rate_limits
        SET attempt_count = attempt_count + 1
        WHERE bucket_key = v_rate_bucket;
      END IF;
    ELSE
      UPDATE public.tracking_rate_limits
      SET window_start = now(),
          attempt_count = 1,
          blocked_until = NULL
      WHERE bucket_key = v_rate_bucket;
    END IF;
  ELSE
    INSERT INTO public.tracking_rate_limits (bucket_key, window_start, attempt_count)
    VALUES (v_rate_bucket, now(), 1)
    ON CONFLICT (bucket_key) DO UPDATE SET
      attempt_count = CASE
        WHEN tracking_rate_limits.window_start > now() - interval '5 minutes' THEN tracking_rate_limits.attempt_count + 1
        ELSE 1
      END,
      window_start = CASE
        WHEN tracking_rate_limits.window_start > now() - interval '5 minutes' THEN tracking_rate_limits.window_start
        ELSE now()
      END,
      blocked_until = NULL;
  END IF;

  v_clean_ref := upper(trim(COALESCE(p_registration_number, '')));
  v_clean_email := lower(trim(COALESCE(p_email, '')));

  IF v_clean_ref !~ '^VYOMA[A-Z0-9-]{4,32}$' THEN
    RAISE EXCEPTION 'INVALID_REG_ID: Please enter a valid Registration ID (e.g., VYOMA26-1006-0C42).';
  END IF;

  IF v_clean_email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'INVALID_EMAIL: Please enter a valid registered email address.';
  END IF;

  SELECT * INTO v_reg
  FROM public.registrations r
  WHERE upper(trim(r.registration_number)) = v_clean_ref
    AND lower(trim(r.email)) = v_clean_email
  LIMIT 1;

  -- Identical response whether ID doesn't exist or email doesn't match (prevents enumeration)
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  v_local_part := split_part(v_reg.email, '@', 1);
  v_domain_part := split_part(v_reg.email, '@', 2);
  v_masked_email := CASE
    WHEN char_length(v_local_part) <= 2 THEN substr(v_local_part, 1, 1) || '***@' || v_domain_part
    ELSE substr(v_local_part, 1, 2) || repeat('*', LEAST(5, GREATEST(2, char_length(v_local_part) - 2))) || '@' || v_domain_part
  END;

  -- Map legacy 'confirmed' transparently to 'approved' for unified public tracking display
  v_norm_status := CASE
    WHEN v_reg.registration_status = 'confirmed' THEN 'approved'
    ELSE v_reg.registration_status
  END;

  RETURN jsonb_build_object(
    'found', true,
    'registration', jsonb_build_object(
      'registration_number', v_reg.registration_number,
      'team_name', v_reg.team_name,
      'team_lead_name', v_reg.participant_name,
      'email_masked', v_masked_email,
      'college_name', v_reg.college_name,
      'selected_track', v_reg.selected_track,
      'selected_challenge', v_reg.selected_challenge,
      'team_size', v_reg.team_size,
      'created_at', v_reg.created_at,
      'registration_status', v_norm_status,
      'status_updated_at', COALESCE(v_reg.status_updated_at, v_reg.updated_at, v_reg.created_at),
      'public_remarks', NULLIF(trim(COALESCE(v_reg.public_remarks, '')), '')
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.track_vyoma_registration(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_vyoma_registration(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 5. Active-Admin-Only Registration Status & Remarks Update RPC (Records History + Audit)
DROP FUNCTION IF EXISTS public.admin_update_registration_status(UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_update_registration_status(
  p_registration_id UUID,
  p_new_status TEXT,
  p_public_remarks TEXT DEFAULT NULL,
  p_internal_remarks TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_actor UUID;
  v_actor_email TEXT;
  v_clean_status TEXT;
  v_clean_public TEXT;
  v_clean_internal TEXT;
  v_prev public.registrations%ROWTYPE;
  v_updated public.registrations%ROWTYPE;
BEGIN
  v_actor := auth.uid();
  IF v_actor IS NULL OR NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'PERMISSION_DENIED: Only active VYOMA administrators can update registration statuses.'
      USING ERRCODE = '42501';
  END IF;

  v_clean_status := lower(trim(COALESCE(p_new_status, '')));
  IF v_clean_status = 'confirmed' THEN
    v_clean_status := 'approved';
  END IF;

  IF v_clean_status NOT IN ('pending', 'under_review', 'approved', 'rejected', 'waitlisted', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid registration status: %', v_clean_status;
  END IF;

  v_clean_public := NULLIF(trim(COALESCE(p_public_remarks, '')), '');
  v_clean_internal := NULLIF(trim(COALESCE(p_internal_remarks, '')), '');

  IF v_clean_public IS NOT NULL AND char_length(v_clean_public) > 600 THEN
    RAISE EXCEPTION 'Public remarks cannot exceed 600 characters.';
  END IF;
  IF v_clean_internal IS NOT NULL AND char_length(v_clean_internal) > 1000 THEN
    RAISE EXCEPTION 'Internal remarks cannot exceed 1000 characters.';
  END IF;

  SELECT * INTO v_prev
  FROM public.registrations
  WHERE id = p_registration_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration record not found.';
  END IF;

  SELECT email INTO v_actor_email
  FROM public.admin_users
  WHERE user_id = v_actor
  LIMIT 1;

  UPDATE public.registrations
  SET
    registration_status = v_clean_status,
    public_remarks = v_clean_public,
    internal_remarks = v_clean_internal,
    status_updated_at = now(),
    status_updated_by = v_actor
  WHERE id = p_registration_id
  RETURNING * INTO v_updated;

  INSERT INTO public.registration_status_history (
    registration_id,
    previous_status,
    new_status,
    public_remarks,
    internal_remarks,
    changed_by,
    changed_by_email,
    changed_at
  ) VALUES (
    p_registration_id,
    v_prev.registration_status,
    v_clean_status,
    v_clean_public,
    v_clean_internal,
    v_actor,
    v_actor_email,
    now()
  );

  RETURN jsonb_build_object(
    'id', v_updated.id,
    'registration_number', v_updated.registration_number,
    'registration_status', v_updated.registration_status,
    'public_remarks', v_updated.public_remarks,
    'internal_remarks', v_updated.internal_remarks,
    'status_updated_at', v_updated.status_updated_at,
    'status_updated_by', v_updated.status_updated_by
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_registration_status(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_registration_status(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
