-- ============================================================================
-- VYOMA 2K26 — Migration 0003: Participant Registration Backend Fix
-- Non-destructive migration: preserves all existing tables and records.
-- Fixes pgcrypto schema qualification (extensions.gen_random_bytes),
-- adds idempotent duplicate-prevention support, deadline verification,
-- teammate uniqueness checks, and unambiguous RPC permissions.
-- Execute in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/mqbnoedmjvcjzeugbysi
-- ============================================================================

-- 1. Ensure pgcrypto is installed in the extensions schema cleanly
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;

DO $$
DECLARE
  v_ext_schema TEXT;
BEGIN
  SELECT n.nspname INTO v_ext_schema
  FROM pg_extension e
  JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';

  IF v_ext_schema IS NULL THEN
    CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
  ELSIF v_ext_schema <> 'extensions' THEN
    BEGIN
      ALTER EXTENSION pgcrypto SET SCHEMA extensions;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END IF;
END;
$$;

-- 2. Ensure sequence and idempotency key column exist safely
CREATE SEQUENCE IF NOT EXISTS public.vyoma_reg_seq START 1001;

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_idempotency_key
  ON public.registrations (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- 3. Secure Registration ID Generator (explicit extensions.gen_random_bytes)
CREATE OR REPLACE FUNCTION public.generate_vyoma_registration_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_seq BIGINT;
  v_suffix TEXT;
  v_candidate TEXT;
  v_attempt INTEGER := 0;
BEGIN
  LOOP
    v_attempt := v_attempt + 1;
    v_seq := nextval('public.vyoma_reg_seq');

    -- Call extensions.gen_random_bytes(2); fallback cleanly if pgcrypto sits in public on custom DBs
    BEGIN
      v_suffix := upper(substr(encode(extensions.gen_random_bytes(2), 'hex'), 1, 4));
    EXCEPTION WHEN undefined_function THEN
      v_suffix := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    END;

    v_candidate := format('VYOMA26-%s-%s', lpad(v_seq::text, greatest(4, length(v_seq::text)), '0'), v_suffix);

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.registrations WHERE registration_number = v_candidate
    ) OR v_attempt >= 8;
  END LOOP;

  RETURN v_candidate;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_vyoma_registration_number() FROM PUBLIC;

-- 4. Drop older 11-parameter overload so RPC resolution is 100% unambiguous
DROP FUNCTION IF EXISTS public.submit_vyoma_registration(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN
);

-- 5. Recreate Production Registration RPC (supports both 11-arg and 12-arg callers)
CREATE OR REPLACE FUNCTION public.submit_vyoma_registration(
  p_participant_name TEXT,
  p_email TEXT,
  p_phone_number TEXT,
  p_college_name TEXT,
  p_department TEXT,
  p_academic_year TEXT,
  p_selected_track TEXT,
  p_selected_challenge TEXT,
  p_team_name TEXT DEFAULT NULL,
  p_members JSONB DEFAULT '[]'::jsonb,
  p_consent BOOLEAN DEFAULT false,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_open_setting JSONB;
  v_deadline_setting JSONB;
  v_deadline_text TEXT;
  v_deadline_ts TIMESTAMPTZ;
  v_team_rules JSONB;
  v_min_size INTEGER := 2;
  v_max_size INTEGER := 4;
  v_allow_individual BOOLEAN := true;
  v_clean_name TEXT;
  v_clean_email TEXT;
  v_clean_phone TEXT;
  v_clean_college TEXT;
  v_clean_dept TEXT;
  v_clean_year TEXT;
  v_clean_track TEXT;
  v_clean_challenge TEXT;
  v_clean_team TEXT;
  v_clean_idem TEXT;
  v_extra_count INTEGER := 0;
  v_total_size INTEGER := 1;
  v_reg_id UUID;
  v_reg_number TEXT;
  v_existing public.registrations%ROWTYPE;
  v_member JSONB;
  v_m_name TEXT;
  v_m_email TEXT;
  v_m_phone TEXT;
  v_seen_emails TEXT[];
BEGIN
  v_clean_idem := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');

  -- Return existing confirmed record cleanly if retried with the same idempotency key
  IF v_clean_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.registrations
    WHERE idempotency_key = v_clean_idem
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'registration_number', v_existing.registration_number,
        'participant_name', v_existing.participant_name,
        'selected_track', v_existing.selected_track,
        'selected_challenge', v_existing.selected_challenge,
        'team_name', v_existing.team_name,
        'team_size', v_existing.team_size,
        'registration_status', v_existing.registration_status,
        'created_at', v_existing.created_at,
        'idempotent', true
      );
    END IF;
  END IF;

  IF p_consent IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Participant privacy consent is required.';
  END IF;

  -- Check registration open/closed setting
  SELECT setting_value INTO v_open_setting
  FROM public.site_settings WHERE setting_key = 'registration_open' LIMIT 1;

  IF v_open_setting IS NOT NULL AND COALESCE((v_open_setting->>'enabled')::boolean, true) = false THEN
    RAISE EXCEPTION 'Registrations for VYOMA 2K26 are currently closed.';
  END IF;

  -- Enforce configured registration deadline if present
  SELECT setting_value INTO v_deadline_setting
  FROM public.site_settings WHERE setting_key = 'registration_deadline' LIMIT 1;

  v_deadline_text := NULLIF(trim(COALESCE(v_deadline_setting->>'deadline', '')), '');
  IF v_deadline_text IS NOT NULL THEN
    BEGIN
      v_deadline_ts := v_deadline_text::timestamptz;
      IF now() > v_deadline_ts THEN
        RAISE EXCEPTION 'Registrations for VYOMA 2K26 have closed as the deadline has passed.';
      END IF;
    EXCEPTION
      WHEN OTHERS THEN
        IF SQLERRM LIKE '%deadline has passed%' THEN
          RAISE;
        END IF;
    END;
  END IF;

  SELECT setting_value INTO v_team_rules
  FROM public.site_settings WHERE setting_key = 'team_rules' LIMIT 1;

  IF v_team_rules IS NOT NULL THEN
    v_min_size := COALESCE((v_team_rules->>'min_size')::integer, 2);
    v_max_size := COALESCE((v_team_rules->>'max_size')::integer, 4);
    v_allow_individual := COALESCE((v_team_rules->>'allow_individual')::boolean, true);
  END IF;

  v_clean_name := trim(COALESCE(p_participant_name, ''));
  v_clean_email := lower(trim(COALESCE(p_email, '')));
  v_clean_phone := trim(COALESCE(p_phone_number, ''));
  v_clean_college := trim(COALESCE(p_college_name, ''));
  v_clean_dept := trim(COALESCE(p_department, ''));
  v_clean_year := trim(COALESCE(p_academic_year, ''));
  v_clean_track := trim(COALESCE(p_selected_track, ''));
  v_clean_challenge := trim(COALESCE(p_selected_challenge, ''));
  v_clean_team := NULLIF(trim(COALESCE(p_team_name, '')), '');

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
    RAISE EXCEPTION 'Please enter a valid full name (2 to 120 characters).';
  END IF;

  IF v_clean_email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' OR char_length(v_clean_email) > 160 THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;

  IF char_length(regexp_replace(v_clean_phone, '\D', '', 'g')) NOT BETWEEN 10 AND 15 THEN
    RAISE EXCEPTION 'Please enter a valid 10 to 15 digit phone number.';
  END IF;

  IF char_length(v_clean_college) < 2 OR char_length(v_clean_dept) < 2 OR char_length(v_clean_year) < 1 THEN
    RAISE EXCEPTION 'Please complete college, department, and academic year details.';
  END IF;

  IF v_clean_track NOT IN ('Dune to Dawn', 'Alchemy') THEN
    RAISE EXCEPTION 'Please select a valid VYOMA 2K26 track.';
  END IF;

  IF char_length(v_clean_challenge) < 2 OR char_length(v_clean_challenge) > 160 THEN
    RAISE EXCEPTION 'Please select or enter your challenge domain.';
  END IF;

  IF jsonb_typeof(COALESCE(p_members, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Invalid team member list format.';
  END IF;

  v_extra_count := jsonb_array_length(COALESCE(p_members, '[]'::jsonb));
  v_total_size := 1 + v_extra_count;

  IF v_total_size > v_max_size THEN
    RAISE EXCEPTION 'Team size cannot exceed % participants.', v_max_size;
  END IF;

  IF v_total_size = 1 AND NOT v_allow_individual THEN
    RAISE EXCEPTION 'Minimum team size is % participants.', v_min_size;
  END IF;

  IF v_total_size > 1 AND v_total_size < v_min_size THEN
    RAISE EXCEPTION 'Team registrations require at least % participants.', v_min_size;
  END IF;

  -- Validate every additional team member up front before writing anything
  v_seen_emails := ARRAY[v_clean_email];
  FOR v_member IN SELECT * FROM jsonb_array_elements(COALESCE(p_members, '[]'::jsonb))
  LOOP
    v_m_name := trim(COALESCE(v_member->>'full_name', ''));
    v_m_email := lower(trim(COALESCE(v_member->>'email', '')));
    v_m_phone := NULLIF(trim(COALESCE(v_member->>'phone_number', '')), '');

    IF char_length(v_m_name) < 2 OR char_length(v_m_name) > 120 THEN
      RAISE EXCEPTION 'Every team member must have a valid full name.';
    END IF;
    IF v_m_email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' THEN
      RAISE EXCEPTION 'Every team member must have a valid email address.';
    END IF;
    IF v_m_email = ANY(v_seen_emails) THEN
      RAISE EXCEPTION 'Each participant in a team must use a unique email address.';
    END IF;
    IF v_m_phone IS NOT NULL AND char_length(regexp_replace(v_m_phone, '\D', '', 'g')) NOT BETWEEN 10 AND 15 THEN
      RAISE EXCEPTION 'Optional team member phone numbers must contain 10 to 15 digits.';
    END IF;
    v_seen_emails := array_append(v_seen_emails, v_m_email);
  END LOOP;

  -- Prevent duplicate active registration or rapid accidental re-submission
  IF EXISTS (
    SELECT 1 FROM public.registrations
    WHERE lower(email) = v_clean_email
      AND registration_status <> 'cancelled'
  ) THEN
    RAISE EXCEPTION 'This email address is already registered for VYOMA 2K26.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations
    WHERE regexp_replace(phone_number, '\D', '', 'g') = regexp_replace(v_clean_phone, '\D', '', 'g')
      AND created_at > now() - interval '15 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait a moment before submitting another registration.';
  END IF;

  v_reg_number := public.generate_vyoma_registration_number();

  BEGIN
    INSERT INTO public.registrations (
      registration_number,
      participant_name,
      email,
      phone_number,
      college_name,
      department,
      academic_year,
      selected_track,
      selected_challenge,
      team_name,
      team_size,
      registration_status,
      idempotency_key,
      consent_at
    ) VALUES (
      v_reg_number,
      v_clean_name,
      v_clean_email,
      v_clean_phone,
      v_clean_college,
      v_clean_dept,
      v_clean_year,
      v_clean_track,
      v_clean_challenge,
      v_clean_team,
      v_total_size,
      'pending',
      v_clean_idem,
      now()
    )
    RETURNING id INTO v_reg_id;
  EXCEPTION WHEN unique_violation THEN
    IF v_clean_idem IS NOT NULL THEN
      SELECT * INTO v_existing
      FROM public.registrations
      WHERE idempotency_key = v_clean_idem
      LIMIT 1;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'registration_number', v_existing.registration_number,
          'participant_name', v_existing.participant_name,
          'selected_track', v_existing.selected_track,
          'selected_challenge', v_existing.selected_challenge,
          'team_name', v_existing.team_name,
          'team_size', v_existing.team_size,
          'registration_status', v_existing.registration_status,
          'created_at', v_existing.created_at,
          'idempotent', true
        );
      END IF;
    END IF;
    RAISE EXCEPTION 'This email address is already registered for VYOMA 2K26.';
  END;

  -- Insert primary participant as team lead in registration_members
  INSERT INTO public.registration_members (
    registration_id,
    full_name,
    email,
    phone_number,
    college_name,
    department,
    academic_year,
    member_role
  ) VALUES (
    v_reg_id,
    v_clean_name,
    v_clean_email,
    v_clean_phone,
    v_clean_college,
    v_clean_dept,
    v_clean_year,
    'lead'
  );

  -- Insert additional team members atomically
  FOR v_member IN SELECT * FROM jsonb_array_elements(COALESCE(p_members, '[]'::jsonb))
  LOOP
    INSERT INTO public.registration_members (
      registration_id,
      full_name,
      email,
      phone_number,
      college_name,
      department,
      academic_year,
      member_role
    ) VALUES (
      v_reg_id,
      trim(COALESCE(v_member->>'full_name', '')),
      lower(trim(COALESCE(v_member->>'email', ''))),
      NULLIF(trim(COALESCE(v_member->>'phone_number', '')), ''),
      COALESCE(NULLIF(trim(v_member->>'college_name'), ''), v_clean_college),
      COALESCE(NULLIF(trim(v_member->>'department'), ''), v_clean_dept),
      COALESCE(NULLIF(trim(v_member->>'academic_year'), ''), v_clean_year),
      'member'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'registration_number', v_reg_number,
    'participant_name', v_clean_name,
    'selected_track', v_clean_track,
    'selected_challenge', v_clean_challenge,
    'team_name', v_clean_team,
    'team_size', v_total_size,
    'registration_status', 'pending',
    'created_at', now(),
    'idempotent', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_vyoma_registration(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN, TEXT
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_vyoma_registration(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN, TEXT
) TO anon, authenticated, service_role;
