-- ============================================================================
-- VYOMA 2K27 — Journey Multi-Image Gallery Upgrade (Non-Destructive)
-- Migration: 202612070001_vyoma_journey_gallery_upgrade.sql
--
-- Upgrades public.event_gallery to support explicit Primary (Image 1),
-- Secondary (Image 2), and Additional Gallery slots with independent storage
-- paths/URLs, captions, alt text, display order, and published visibility.
-- Preserves all existing records, repairs legacy comma-separated cover URLs,
-- and migrates single-image events into slot_role = 'primary' without duplication.
-- ============================================================================

BEGIN;

-- 1. Extend public.event_gallery non-destructively
ALTER TABLE public.event_gallery
  ADD COLUMN IF NOT EXISTS slot_role TEXT NOT NULL DEFAULT 'gallery'
    CHECK (slot_role IN ('primary', 'secondary', 'gallery')),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_event_gallery_updated_at ON public.event_gallery;
CREATE TRIGGER trg_event_gallery_updated_at
  BEFORE UPDATE ON public.event_gallery
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_event_gallery_event_slot_order
  ON public.event_gallery (event_id, is_published, display_order, created_at);

-- 2. Safely repair legacy comma-separated external URLs in events & event_gallery
--    (e.g., two URLs pasted into a single cover_image_url input) and backfill
--    independent Primary / Secondary rows without duplicating single images.
DO $$
DECLARE
  v_ev RECORD;
  v_parts TEXT[];
  v_url1 TEXT;
  v_url2 TEXT;
  v_existing_cnt INTEGER;
  v_gal RECORD;
  v_idx INTEGER;
BEGIN
  -- Fix any legacy comma-separated cover_image_url on public.events
  FOR v_ev IN
    SELECT id, event_name, cover_image_path, cover_image_url, cover_image_source_type
    FROM public.events
    ORDER BY display_order ASC, created_at ASC
  LOOP
    v_url1 := NULL;
    v_url2 := NULL;

    IF v_ev.cover_image_url IS NOT NULL AND v_ev.cover_image_url ~ '(?:\s|%20)*,(?:\s|%20)*https?://' THEN
      v_parts := regexp_split_to_array(trim(v_ev.cover_image_url), '(?:\s|%20)*,(?:\s|%20)*(?=https?://)');
      v_url1 := NULLIF(trim(COALESCE(v_parts[1], '')), '');
      IF array_length(v_parts, 1) >= 2 THEN
        v_url2 := NULLIF(trim(COALESCE(v_parts[2], '')), '');
      END IF;

      -- Clean primary cover column to hold only the first single URL
      IF v_url1 IS NOT NULL THEN
        UPDATE public.events
        SET cover_image_url = v_url1,
            cover_image_source_type = 'external',
            updated_at = now()
        WHERE id = v_ev.id;
      END IF;
    END IF;

    SELECT COUNT(*) INTO v_existing_cnt
    FROM public.event_gallery
    WHERE event_id = v_ev.id;

    -- Migrate single existing event cover into event_gallery as slot_role = 'primary' (never duplicated)
    IF v_existing_cnt = 0 THEN
      IF v_url1 IS NOT NULL THEN
        INSERT INTO public.event_gallery (
          event_id, image_path, image_url, source_type, caption, alt_text,
          display_order, is_cover, slot_role, is_published
        ) VALUES (
          v_ev.id, NULL, v_url1, 'external',
          v_ev.event_name, v_ev.event_name || ' primary photograph',
          1, true, 'primary', true
        );
        IF v_url2 IS NOT NULL AND v_url2 <> v_url1 THEN
          INSERT INTO public.event_gallery (
            event_id, image_path, image_url, source_type, caption, alt_text,
            display_order, is_cover, slot_role, is_published
          ) VALUES (
            v_ev.id, NULL, v_url2, 'external',
            v_ev.event_name || ' Highlight', v_ev.event_name || ' secondary photograph',
            2, false, 'secondary', true
          );
        END IF;
      ELSIF COALESCE(trim(v_ev.cover_image_path), '') <> '' OR COALESCE(trim(v_ev.cover_image_url), '') <> '' THEN
        INSERT INTO public.event_gallery (
          event_id,
          image_path,
          image_url,
          source_type,
          caption,
          alt_text,
          display_order,
          is_cover,
          slot_role,
          is_published
        ) VALUES (
          v_ev.id,
          NULLIF(trim(COALESCE(v_ev.cover_image_path, '')), ''),
          NULLIF(trim(COALESCE(v_ev.cover_image_url, '')), ''),
          COALESCE(NULLIF(trim(v_ev.cover_image_source_type), ''), CASE WHEN COALESCE(trim(v_ev.cover_image_path), '') <> '' THEN 'upload' ELSE 'external' END),
          v_ev.event_name,
          v_ev.event_name || ' photograph',
          1,
          true,
          'primary',
          true
        );
      END IF;
    ELSE
      -- Also handle extra split URL if gallery already had rows without secondary
      IF v_url2 IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.event_gallery
        WHERE event_id = v_ev.id AND COALESCE(image_url, '') = v_url2
      ) THEN
        INSERT INTO public.event_gallery (
          event_id, image_path, image_url, source_type, caption, alt_text,
          display_order, is_cover, slot_role, is_published
        ) VALUES (
          v_ev.id, NULL, v_url2, 'external',
          v_ev.event_name || ' Highlight', v_ev.event_name || ' secondary photograph',
          2, false, 'secondary', true
        );
      END IF;
    END IF;

    -- Assign clean deterministic slot_role & sequential display_order for every event's existing gallery rows
    v_idx := 0;
    FOR v_gal IN
      SELECT id, is_cover
      FROM public.event_gallery
      WHERE event_id = v_ev.id
      ORDER BY is_cover DESC, display_order ASC, created_at ASC
    LOOP
      v_idx := v_idx + 1;
      UPDATE public.event_gallery
      SET display_order = v_idx,
          is_cover = (v_idx = 1),
          slot_role = CASE
            WHEN v_idx = 1 THEN 'primary'
            WHEN v_idx = 2 THEN 'secondary'
            ELSE 'gallery'
          END
      WHERE id = v_gal.id;
    END LOOP;
  END LOOP;
END $$;

-- 3. Ensure team-photos and event-photos buckets remain up-to-date (5 MB max, safe web images)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('team-photos', 'team-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('event-photos', 'event-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

GRANT SELECT ON public.events, public.event_gallery, public.team_members TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.events, public.event_gallery, public.team_members TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
