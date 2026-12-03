BEGIN;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO service_role;
GRANT INSERT ON public.admin_audit_logs TO service_role;
UPDATE storage.buckets SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/avif'] WHERE id IN ('team-photos','event-photos');
NOTIFY pgrst, 'reload schema';
COMMIT;
