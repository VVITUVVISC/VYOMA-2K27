-- ============================================================================
-- VYOMA 2K26 & VVISC 2026 — Complete Supabase Schema, RLS, Storage & RPCs
-- Execute in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/mqbnoedmjvcjzeugbysi
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Shared Timestamp Trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Core Tables
-- ----------------------------------------------------------------------------

-- Authorized Administrators (never auto-created from sign-up)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'administrator' CHECK (role IN ('administrator', 'super_administrator')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_users_active_role
  ON public.admin_users (is_active, role);

-- VVISC Team Showcase Members
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  designation TEXT NOT NULL CHECK (char_length(trim(designation)) BETWEEN 2 AND 120),
  category TEXT NOT NULL CHECK (category IN ('office_bearer', 'team_lead')),
  team_name TEXT CHECK (team_name IS NULL OR char_length(trim(team_name)) <= 120),
  department TEXT CHECK (department IS NULL OR char_length(trim(department)) <= 120),
  academic_year TEXT CHECK (academic_year IS NULL OR char_length(trim(academic_year)) <= 40),
  biography TEXT CHECK (biography IS NULL OR char_length(biography) <= 600),
  photo_path TEXT,
  linkedin_url TEXT CHECK (
    linkedin_url IS NULL
    OR linkedin_url = ''
    OR linkedin_url ~* '^https?://([a-z0-9-]+\.)*linkedin\.com/.*$'
  ),
  public_email TEXT CHECK (
    public_email IS NULL
    OR public_email = ''
    OR public_email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
  ),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_members_published_order
  ON public.team_members (is_published, category, display_order, created_at);

-- VVISC Annual Journey Milestones & Events
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL CHECK (char_length(trim(event_name)) BETWEEN 2 AND 160),
  milestone_label TEXT NOT NULL CHECK (char_length(trim(milestone_label)) BETWEEN 2 AND 80),
  event_date DATE NULL,
  description TEXT CHECK (description IS NULL OR char_length(description) <= 1500),
  cover_image_path TEXT,
  accent_color TEXT NOT NULL DEFAULT '#E8C38B' CHECK (accent_color ~* '^#[0-9A-Fa-f]{6}$'),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_published_order
  ON public.events (is_published, display_order, created_at);

-- Photographs Associated With Events
CREATE TABLE IF NOT EXISTS public.event_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  image_path TEXT NOT NULL CHECK (char_length(trim(image_path)) > 0),
  caption TEXT CHECK (caption IS NULL OR char_length(caption) <= 240),
  alt_text TEXT CHECK (alt_text IS NULL OR char_length(alt_text) <= 240),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_gallery_event_order
  ON public.event_gallery (event_id, is_published, display_order, created_at);

-- Participant Registrations
CREATE TABLE IF NOT EXISTS public.registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT NOT NULL UNIQUE,
  participant_name TEXT NOT NULL CHECK (char_length(trim(participant_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'),
  phone_number TEXT NOT NULL CHECK (char_length(regexp_replace(phone_number, '\D', '', 'g')) BETWEEN 10 AND 15),
  college_name TEXT NOT NULL CHECK (char_length(trim(college_name)) BETWEEN 2 AND 180),
  department TEXT NOT NULL CHECK (char_length(trim(department)) BETWEEN 2 AND 120),
  academic_year TEXT NOT NULL CHECK (char_length(trim(academic_year)) BETWEEN 1 AND 40),
  selected_track TEXT NOT NULL CHECK (selected_track IN ('Dune to Dawn', 'Alchemy')),
  selected_challenge TEXT NOT NULL CHECK (char_length(trim(selected_challenge)) BETWEEN 2 AND 160),
  team_name TEXT CHECK (team_name IS NULL OR char_length(trim(team_name)) <= 120),
  team_size INTEGER NOT NULL DEFAULT 1 CHECK (team_size BETWEEN 1 AND 4),
  registration_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (registration_status IN ('pending', 'confirmed', 'waitlisted', 'cancelled')),
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_active_email
  ON public.registrations (lower(email))
  WHERE registration_status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_registrations_filters
  ON public.registrations (registration_status, selected_track, created_at DESC);

-- Team Members Linked to a Registration
CREATE TABLE IF NOT EXISTS public.registration_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'),
  phone_number TEXT CHECK (
    phone_number IS NULL
    OR phone_number = ''
    OR char_length(regexp_replace(phone_number, '\D', '', 'g')) BETWEEN 10 AND 15
  ),
  college_name TEXT NOT NULL CHECK (char_length(trim(college_name)) BETWEEN 2 AND 180),
  department TEXT NOT NULL CHECK (char_length(trim(department)) BETWEEN 2 AND 120),
  academic_year TEXT NOT NULL CHECK (char_length(trim(academic_year)) BETWEEN 1 AND 40),
  member_role TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('lead', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_registration_members_reg_id
  ON public.registration_members (registration_id);

-- Contact Messages
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL CHECK (char_length(trim(sender_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) BETWEEN 2 AND 160),
  message TEXT NOT NULL CHECK (char_length(trim(message)) BETWEEN 5 AND 2000),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'resolved', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON public.contact_messages (status, created_at DESC);

-- Public Website Configuration Settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL UNIQUE CHECK (setting_key ~ '^[a-z0-9_]{2,64}$'),
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trusted Administrative Audit Logs (trigger-managed only)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

-- Attach updated_at Triggers
DROP TRIGGER IF EXISTS trg_team_members_updated_at ON public.team_members;
CREATE TRIGGER trg_team_members_updated_at
  BEFORE UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_registrations_updated_at ON public.registrations;
CREATE TRIGGER trg_registrations_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Non-Recursive Admin Authorization Helpers (SECURITY DEFINER + search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = auth.uid()
      AND au.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = auth.uid()
      AND au.is_active = true
      AND au.role = 'super_administrator'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_admin_profile()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  role TEXT,
  is_active BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT au.user_id, au.email, au.role, au.is_active
  FROM public.admin_users au
  WHERE au.user_id = auth.uid()
    AND au.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, anon;

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, anon;

REVOKE ALL ON FUNCTION public.get_my_admin_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_admin_profile() TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Trusted Backend Audit Trigger (Prevents Unrestricted Client Log Forging)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.audit_admin_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  actor UUID;
  record_id TEXT;
BEGIN
  actor := auth.uid();
  IF actor IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = actor AND is_active = true) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'admin_users' THEN
    record_id := COALESCE(NEW.user_id::text, OLD.user_id::text);
  ELSE
    record_id := COALESCE(NEW.id::text, OLD.id::text);
  END IF;

  INSERT INTO public.admin_audit_logs (admin_user_id, action, entity_type, entity_id, details)
  VALUES (
    actor,
    lower(TG_OP),
    TG_TABLE_NAME,
    record_id,
    jsonb_build_object('table', TG_TABLE_NAME, 'op', TG_OP)
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_admin_users ON public.admin_users;
CREATE TRIGGER trg_audit_admin_users AFTER INSERT OR UPDATE OR DELETE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_team_members ON public.team_members;
CREATE TRIGGER trg_audit_team_members AFTER INSERT OR UPDATE OR DELETE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_events ON public.events;
CREATE TRIGGER trg_audit_events AFTER INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_event_gallery ON public.event_gallery;
CREATE TRIGGER trg_audit_event_gallery AFTER INSERT OR UPDATE OR DELETE ON public.event_gallery
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_registrations ON public.registrations;
CREATE TRIGGER trg_audit_registrations AFTER UPDATE OR DELETE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_contact_messages ON public.contact_messages;
CREATE TRIGGER trg_audit_contact_messages AFTER UPDATE OR DELETE ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS trg_audit_site_settings ON public.site_settings;
CREATE TRIGGER trg_audit_site_settings AFTER INSERT OR UPDATE OR DELETE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

-- ----------------------------------------------------------------------------
-- 5. Atomic Public Registration & Contact RPCs
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.vyoma_reg_seq START WITH 1001 INCREMENT BY 1;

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
  p_consent BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_open_setting JSONB;
  v_team_rules JSONB;
  v_is_open BOOLEAN := true;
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
  v_extra_count INTEGER := 0;
  v_total_size INTEGER := 1;
  v_reg_id UUID;
  v_reg_number TEXT;
  v_member JSONB;
  v_seq BIGINT;
BEGIN
  IF p_consent IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Participant privacy consent is required.';
  END IF;

  SELECT setting_value INTO v_open_setting
  FROM public.site_settings WHERE setting_key = 'registration_open' LIMIT 1;

  IF v_open_setting IS NOT NULL AND COALESCE((v_open_setting->>'enabled')::boolean, true) = false THEN
    RAISE EXCEPTION 'Registrations for VYOMA 2K26 are currently closed.';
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

  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Please enter a valid full name.';
  END IF;

  IF v_clean_email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' THEN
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

  IF char_length(v_clean_challenge) < 2 THEN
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

  v_seq := nextval('public.vyoma_reg_seq');
  v_reg_number := format(
    'VYOMA26-%s-%s',
    lpad(v_seq::text, 4, '0'),
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4))
  );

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
    now()
  )
  RETURNING id INTO v_reg_id;

  -- Insert primary participant as team lead in registration_members for unified rosters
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
    'created_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_vyoma_registration(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_vyoma_registration(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_contact_message(
  p_sender_name TEXT,
  p_email TEXT,
  p_subject TEXT,
  p_message TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT := trim(COALESCE(p_sender_name, ''));
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_subject TEXT := trim(COALESCE(p_subject, ''));
  v_message TEXT := trim(COALESCE(p_message, ''));
  v_msg_id UUID;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Please enter your name.';
  END IF;
  IF v_email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;
  IF char_length(v_subject) < 2 THEN
    RAISE EXCEPTION 'Please enter a message subject.';
  END IF;
  IF char_length(v_message) < 5 THEN
    RAISE EXCEPTION 'Please enter a valid message.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.contact_messages
    WHERE lower(email) = v_email
      AND created_at > now() - interval '20 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait a moment before sending another message.';
  END IF;

  INSERT INTO public.contact_messages (sender_name, email, subject, message)
  VALUES (v_name, v_email, v_subject, v_message)
  RETURNING id INTO v_msg_id;

  RETURN jsonb_build_object('id', v_msg_id, 'submitted', true);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_contact_message(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_contact_message(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security Policies (Strictly Enforced Across Every Table)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- admin_users
DROP POLICY IF EXISTS "admin_users_read_own_or_super" ON public.admin_users;
CREATE POLICY "admin_users_read_own_or_super" ON public.admin_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "admin_users_super_insert" ON public.admin_users;
CREATE POLICY "admin_users_super_insert" ON public.admin_users
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "admin_users_super_update" ON public.admin_users;
CREATE POLICY "admin_users_super_update" ON public.admin_users
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "admin_users_super_delete" ON public.admin_users;
CREATE POLICY "admin_users_super_delete" ON public.admin_users
  FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- team_members
DROP POLICY IF EXISTS "team_members_public_read_published" ON public.team_members;
CREATE POLICY "team_members_public_read_published" ON public.team_members
  FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_active_admin());

DROP POLICY IF EXISTS "team_members_admin_insert" ON public.team_members;
CREATE POLICY "team_members_admin_insert" ON public.team_members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "team_members_admin_update" ON public.team_members;
CREATE POLICY "team_members_admin_update" ON public.team_members
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "team_members_admin_delete" ON public.team_members;
CREATE POLICY "team_members_admin_delete" ON public.team_members
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- events
DROP POLICY IF EXISTS "events_public_read_published" ON public.events;
CREATE POLICY "events_public_read_published" ON public.events
  FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_active_admin());

DROP POLICY IF EXISTS "events_admin_insert" ON public.events;
CREATE POLICY "events_admin_insert" ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "events_admin_update" ON public.events;
CREATE POLICY "events_admin_update" ON public.events
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "events_admin_delete" ON public.events;
CREATE POLICY "events_admin_delete" ON public.events
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- event_gallery
DROP POLICY IF EXISTS "event_gallery_public_read_published" ON public.event_gallery;
CREATE POLICY "event_gallery_public_read_published" ON public.event_gallery
  FOR SELECT TO anon, authenticated
  USING (
    public.is_active_admin()
    OR (
      is_published = true
      AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_gallery.event_id AND e.is_published = true)
    )
  );

DROP POLICY IF EXISTS "event_gallery_admin_insert" ON public.event_gallery;
CREATE POLICY "event_gallery_admin_insert" ON public.event_gallery
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "event_gallery_admin_update" ON public.event_gallery;
CREATE POLICY "event_gallery_admin_update" ON public.event_gallery
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "event_gallery_admin_delete" ON public.event_gallery;
CREATE POLICY "event_gallery_admin_delete" ON public.event_gallery
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- registrations (zero public SELECT/INSERT/UPDATE/DELETE; submissions handled via SECURITY DEFINER RPC)
DROP POLICY IF EXISTS "registrations_admin_select" ON public.registrations;
CREATE POLICY "registrations_admin_select" ON public.registrations
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "registrations_admin_update" ON public.registrations;
CREATE POLICY "registrations_admin_update" ON public.registrations
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "registrations_admin_delete" ON public.registrations;
CREATE POLICY "registrations_admin_delete" ON public.registrations
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- registration_members (zero public access)
DROP POLICY IF EXISTS "registration_members_admin_select" ON public.registration_members;
CREATE POLICY "registration_members_admin_select" ON public.registration_members
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "registration_members_admin_delete" ON public.registration_members;
CREATE POLICY "registration_members_admin_delete" ON public.registration_members
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- contact_messages (public submit via submit_contact_message RPC; admin read/manage)
DROP POLICY IF EXISTS "contact_messages_admin_select" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_select" ON public.contact_messages
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "contact_messages_admin_update" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_update" ON public.contact_messages
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "contact_messages_admin_delete" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_delete" ON public.contact_messages
  FOR DELETE TO authenticated
  USING (public.is_active_admin());

-- site_settings
DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (is_public = true OR public.is_active_admin());

DROP POLICY IF EXISTS "site_settings_admin_insert" ON public.site_settings;
CREATE POLICY "site_settings_admin_insert" ON public.site_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin());

DROP POLICY IF EXISTS "site_settings_admin_update" ON public.site_settings;
CREATE POLICY "site_settings_admin_update" ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- admin_audit_logs (read-only for active admins; strictly trigger-inserted)
DROP POLICY IF EXISTS "admin_audit_logs_admin_select" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_select" ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (public.is_active_admin());

-- Explicit Table & Schema Privileges (Evaluated Before RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.team_members, public.events, public.event_gallery, public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.team_members, public.events, public.event_gallery TO authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.registrations, public.contact_messages TO authenticated;
GRANT SELECT, DELETE ON public.registration_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.vyoma_reg_seq TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Supabase Storage Buckets (team-photos, event-photos)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('team-photos', 'team-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('event-photos', 'event-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read VYOMA media buckets" ON storage.objects;
CREATE POLICY "Public read VYOMA media buckets" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('team-photos', 'event-photos'));

DROP POLICY IF EXISTS "Admin upload VYOMA media buckets" ON storage.objects;
CREATE POLICY "Admin upload VYOMA media buckets" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('team-photos', 'event-photos') AND public.is_active_admin());

DROP POLICY IF EXISTS "Admin update VYOMA media buckets" ON storage.objects;
CREATE POLICY "Admin update VYOMA media buckets" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id IN ('team-photos', 'event-photos') AND public.is_active_admin())
  WITH CHECK (bucket_id IN ('team-photos', 'event-photos') AND public.is_active_admin());

DROP POLICY IF EXISTS "Admin delete VYOMA media buckets" ON storage.objects;
CREATE POLICY "Admin delete VYOMA media buckets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id IN ('team-photos', 'event-photos') AND public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 8. Preserve Existing 2026 Events & Public Site Settings Seed
-- ----------------------------------------------------------------------------
INSERT INTO public.events (event_name, milestone_label, event_date, description, accent_color, display_order, is_published)
SELECT * FROM (VALUES
  ('National Recognition', '01 — JANUARY', DATE '2026-01-01', 'IASF 2026 · EduAIThon · Best Student Chapter Award', '#E8C38B', 1, true),
  ('Growing the VVISC Community', '02 — STUDENT COMMUNITY', NULL::date, 'New Member Induction · Orientation Day · Semester-0 Interaction', '#C4B5FD', 2, true),
  ('CodeRush 1.0 & AUNSF 4.0', '03 — AUGUST', DATE '2026-08-01', 'CodeRush 1.0 · AUNSF 4.0', '#38BDF8', 3, true),
  ('Engineering & Leadership', '04 — SEPTEMBER', DATE '2026-09-15', 'Engineers'' Day · IUCEE Founder''s Visit · Aavishkar Manthan 4.0', '#E2E8F0', 4, true),
  ('48-Hour Innovation Sprint', '05 — OCTOBER', DATE '2026-10-01', 'INNOSPRINT 2026 · 48-Hour National Hackathon', '#22D3EE', 5, true),
  ('VYOMA 2K26 Regional Ideathon', '06 — 22–24 JANUARY 2027', DATE '2027-01-22', 'VYOMA 2K26 · Regional Ideathon · Where Ideas Rise Beyond Boundaries', '#E8C38B', 6, true)
) AS v(event_name, milestone_label, event_date, description, accent_color, display_order, is_published)
WHERE NOT EXISTS (SELECT 1 FROM public.events);

INSERT INTO public.site_settings (setting_key, setting_value, is_public)
VALUES
  ('registration_open', '{"enabled": true, "notice": "Registrations open for VYOMA 2K26."}'::jsonb, true),
  ('event_info', '{"title": "VYOMA 2K26", "dates": "22–24 January 2027", "venue": "VVITU"}'::jsonb, true),
  ('contact_info', '{"faculty_coordinator": "Dr Naveen Ravela", "chapter": "VVISC IUCEE Student Chapter", "email": ""}'::jsonb, true),
  ('social_links', '{"instagram": "https://www.instagram.com/vvisc_vvitu/", "instagram_handle": "@vvisc_vvitu"}'::jsonb, true),
  ('announcement', '{"enabled": false, "message": ""}'::jsonb, true),
  ('registration_deadline', '{"deadline": "2027-01-18T23:59:59+05:30", "label": "18 January 2027"}'::jsonb, true),
  ('external_registration_url', '{"url": ""}'::jsonb, true),
  ('team_rules', '{"min_size": 2, "max_size": 4, "allow_individual": true}'::jsonb, true)
ON CONFLICT (setting_key) DO NOTHING;
