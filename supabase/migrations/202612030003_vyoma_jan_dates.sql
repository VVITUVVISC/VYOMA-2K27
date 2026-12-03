-- VYOMA 2K27 Branding & Date Update Migration: 22–24 January 2027 (Idempotent & Non-Destructive)
BEGIN;

UPDATE public.site_settings
SET setting_value = jsonb_set(
      jsonb_set(setting_value, '{title}', '"VYOMA 2K27"'::jsonb),
      '{dates}', '"22\u201324 January 2027"'::jsonb
    ),
    updated_at = now()
WHERE setting_key = 'event_info';

UPDATE public.site_settings
SET setting_value = jsonb_set(setting_value, '{notice}', '"Registrations open for VYOMA 2K27."'::jsonb),
    updated_at = now()
WHERE setting_key = 'registration_open'
  AND COALESCE(setting_value->>'notice', '') ILIKE '%VYOMA 2K26%';

UPDATE public.site_settings
SET setting_value = jsonb_set(
      jsonb_set(setting_value, '{deadline}', '"2027-01-18T23:59:59+05:30"'::jsonb),
      '{label}', '"18 January 2027"'::jsonb
    ),
    updated_at = now()
WHERE setting_key = 'registration_deadline'
  AND (
    COALESCE(setting_value->>'label', '') ILIKE '%December%'
    OR COALESCE(setting_value->>'deadline', '') LIKE '2026-12-%'
  );

UPDATE public.events
SET event_name = 'VYOMA 2K27 Regional Ideathon',
    milestone_label = '06 — 22–24 JANUARY 2027',
    event_date = DATE '2027-01-22',
    description = 'VYOMA 2K27 · Regional Ideathon · Where Ideas Rise Beyond Boundaries',
    updated_at = now()
WHERE milestone_label ILIKE '%DECEMBER%' OR event_name ILIKE '%VYOMA 2K26%';

COMMIT;
