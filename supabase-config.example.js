// Copy this file to supabase-config.js (or edit supabase-config.js directly).
// SECURITY: Only put PUBLIC Supabase credentials here (Publishable Key or legacy Anon Key).
// NEVER expose service_role keys, secret keys, or database passwords in frontend code.

window.VYOMA_SUPABASE_CONFIG = {
  SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co',
  // Supports modern sb_publishable_... key or legacy anon JWT key:
  SUPABASE_PUBLISHABLE_KEY: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY',
  // Optional fallback redirect base URL for email magic links in production:
  SITE_URL: ''
};
