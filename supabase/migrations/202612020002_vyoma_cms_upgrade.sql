-- ============================================================================
-- VYOMA 2K26 — Non-Destructive CMS & Administrator Upgrade Migration
-- Execute in Supabase SQL Editor AFTER 202612020001_vyoma_schema.sql.
-- Preserves all existing tables, events, team profiles, and registrations.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend admin_users (Full Name, Last Sign-In, Updated Timestamp)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS last_sign_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent deleting, deactivating, or demoting the last active super_administrator
CREATE OR REPLACE FUNCTION public.prevent_last_super_admin_removal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  remaining_supers INTEGER;
BEGIN
  IF OLD.role = 'super_administrator' AND OLD.is_active = true THEN
    IF TG_OP = 'DELETE'
       OR NEW.is_active = false
       OR NEW.role <> 'super_administrator'
    THEN
      SELECT COUNT(*) INTO remaining_supers
      FROM public.admin_users
      WHERE role = 'super_administrator'
        AND is_active = true
        AND user_id <> OLD.user_id;

      IF remaining_supers < 1 THEN
        RAISE EXCEPTION 'Cannot remove or deactivate the last active super_administrator.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_last_super_admin ON public.admin_users;
CREATE TRIGGER trg_protect_last_super_admin
  BEFORE UPDATE OR DELETE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_super_admin_removal();

-- Refresh get_my_admin_profile with full_name and last_sign_in_at
DROP FUNCTION IF EXISTS public.get_my_admin_profile();
CREATE OR REPLACE FUNCTION public.get_my_admin_profile()
RETURNS TABLE (
  user_id UUID,
  full_name TEXT,
  email TEXT,
  role TEXT,
  is_active BOOLEAN,
  last_sign_in_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT au.user_id, au.full_name, au.email, au.role, au.is_active, au.last_sign_in_at
  FROM public.admin_users au
  WHERE au.user_id = auth.uid()
    AND au.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_admin_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_admin_profile() TO authenticated;

-- Trusted session stamp for active administrators (never alters roles or status)
CREATE OR REPLACE FUNCTION public.sync_my_last_sign_in()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  UPDATE public.admin_users
  SET last_sign_in_at = now()
  WHERE user_id = auth.uid()
    AND is_active = true;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_my_last_sign_in() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_my_last_sign_in() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Extend team_members (External Image URLs & Optional Social Links)
-- ----------------------------------------------------------------------------
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS photo_source_type TEXT NOT NULL DEFAULT 'upload'
    CHECK (photo_source_type IN ('upload', 'external')),
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS extra_links JSONB NOT NULL DEFAULT '{}'::jsonb;

-- ----------------------------------------------------------------------------
-- 3. Extend events (Short/Detailed Description, Category, Highlight, External Cover URL)
-- ----------------------------------------------------------------------------
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS short_description TEXT,
  ADD COLUMN IF NOT EXISTS detailed_description TEXT,
  ADD COLUMN IF NOT EXISTS event_category TEXT,
  ADD COLUMN IF NOT EXISTS highlight_label TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_source_type TEXT NOT NULL DEFAULT 'upload'
    CHECK (cover_image_source_type IN ('upload', 'external')),
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

-- Non-destructive metadata backfill for existing rows only where empty
UPDATE public.events
SET
  short_description = COALESCE(short_description, description),
  event_category = COALESCE(event_category, CASE
    WHEN milestone_label ILIKE '%JANUARY%' THEN 'Achievement'
    WHEN milestone_label ILIKE '%COMMUNITY%' THEN 'Community'
    WHEN milestone_label ILIKE '%AUGUST%' THEN 'Technical'
    WHEN milestone_label ILIKE '%SEPTEMBER%' THEN 'Leadership'
    WHEN milestone_label ILIKE '%OCTOBER%' THEN 'Hackathon'
    WHEN milestone_label ILIKE '%DECEMBER%' THEN 'Flagship'
    ELSE 'Milestone'
  END),
  highlight_label = COALESCE(highlight_label, CASE
    WHEN milestone_label ILIKE '%JANUARY%' THEN 'Best Student Chapter Award'
    WHEN milestone_label ILIKE '%AUGUST%' THEN '193+ CodeRush participants'
    WHEN milestone_label ILIKE '%OCTOBER%' THEN '₹50K Hackathon prize pool'
    WHEN milestone_label ILIKE '%DECEMBER%' THEN 'Where Ideas Rise Beyond Boundaries'
    ELSE NULL
  END)
WHERE short_description IS NULL OR event_category IS NULL;

-- ----------------------------------------------------------------------------
-- 4. Extend event_gallery (External Image URLs & Cover Selection)
-- ----------------------------------------------------------------------------
ALTER TABLE public.event_gallery
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'upload'
    CHECK (source_type IN ('upload', 'external')),
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS is_cover BOOLEAN NOT NULL DEFAULT false;

-- Allow NULL image_path when external image_url is provided cleanly
ALTER TABLE public.event_gallery
  ALTER COLUMN image_path DROP NOT NULL;

ALTER TABLE public.event_gallery
  DROP CONSTRAINT IF EXISTS event_gallery_image_path_check;

ALTER TABLE public.event_gallery
  DROP CONSTRAINT IF EXISTS chk_event_gallery_has_media;

ALTER TABLE public.event_gallery
  ADD CONSTRAINT chk_event_gallery_has_media CHECK (
    (COALESCE(trim(image_path), '') <> '') OR (COALESCE(trim(image_url), '') <> '')
  );

-- ----------------------------------------------------------------------------
-- 5. Media Reference Protection RPC (Checks Active Event/Team Usage Before Delete)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_media_usage_count(p_target TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean TEXT := trim(COALESCE(p_target, ''));
  v_count INTEGER := 0;
  v_tmp INTEGER := 0;
BEGIN
  IF v_clean = '' OR NOT public.is_active_admin() THEN
    RETURN 0;
  END IF;

  SELECT COUNT(*) INTO v_tmp
  FROM public.team_members
  WHERE photo_path = v_clean OR photo_url = v_clean;
  v_count := v_count + v_tmp;

  SELECT COUNT(*) INTO v_tmp
  FROM public.events
  WHERE cover_image_path = v_clean OR cover_image_url = v_clean;
  v_count := v_count + v_tmp;

  SELECT COUNT(*) INTO v_tmp
  FROM public.event_gallery
  WHERE image_path = v_clean OR image_url = v_clean;
  v_count := v_count + v_tmp;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.get_media_usage_count(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_media_usage_count(TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Re-Verify Storage Buckets & Table Grants (Idempotent)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('team-photos', 'team-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('event-photos', 'event-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.team_members, public.events, public.event_gallery, public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.team_members, public.events, public.event_gallery TO authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.registrations, public.contact_messages TO authenticated;
GRANT SELECT, DELETE ON public.registration_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;
