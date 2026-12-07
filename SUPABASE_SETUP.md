# VYOMA 2K27 & VVISC 2026 — Supabase Backend Setup Guide

**Supabase Project Dashboard:** `https://supabase.com/dashboard/project/mqbnoedmjvcjzeugbysi`  
**Supabase API URL:** `https://mqbnoedmjvcjzeugbysi.supabase.co`

---

## 1. Run Database Schema, RLS Policies & Storage Buckets

1. Open your Supabase Dashboard → **SQL Editor** → **New query**.
2. Paste the full contents of `supabase/migrations/202612020001_vyoma_schema.sql` and click **Run** (if not already run).
3. Run the non-destructive CMS & Admin Management upgrade migration: paste `supabase/migrations/202612020002_vyoma_cms_upgrade.sql` in a **New query** and click **Run**.
4. Run the non-destructive Participant Registration backend fix migration: paste `supabase/migrations/202612020003_vyoma_registration_fix.sql` in a **New query** and click **Run**.
5. Run the non-destructive Journey Multi-Image Gallery upgrade migration: paste `supabase/migrations/202612070001_vyoma_journey_gallery_upgrade.sql` in a **New query** and click **Run** (upgrades `event_gallery` with `slot_role`, repairs legacy comma-separated cover URLs into separate Primary/Secondary rows, and backfills single covers without duplication).
5. Verify:
   - `pgcrypto` is installed in the `extensions` schema and `public.generate_vyoma_registration_number()` resolves `extensions.gen_random_bytes(2)` cleanly inside `SET search_path = public, pg_temp`.
   - `public.registrations.idempotency_key` column & unique index exist and `public.submit_vyoma_registration(...)` supports duplicate/idempotent protection without granting public `SELECT` access.
   - Tables & upgraded CMS columns created: `admin_users` (`full_name`, `last_sign_in_at`, `updated_at`, last-super-admin protection trigger), `team_members` (`photo_source_type`, `photo_url`, `extra_links`), `events` (`short_description`, `detailed_description`, `event_category`, `highlight_label`, `cover_image_source_type`, `cover_image_url`), `event_gallery` (`source_type`, `image_url`, `is_cover`), `registrations`, `registration_members`, `contact_messages`, `site_settings`, `admin_audit_logs`.
   - RPC helpers added: `get_my_admin_profile()`, `sync_my_last_sign_in()`, `get_media_usage_count(TEXT)`.
   - Storage buckets created: `team-photos`, `event-photos` (5 MB max, JPG/PNG/WebP/AVIF only).
   - Row Level Security enabled on all 9 tables.

---

## 2. Configure Public Frontend Credentials

1. Open Supabase Dashboard → **Project Settings** → **API Keys**.
2. Copy your **Publishable key** (`sb_publishable_...`) or legacy **anon public** key (`eyJ...`).
3. Open `supabase-config.js` and replace `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with your public key:

```js
window.VYOMA_SUPABASE_CONFIG = Object.assign(
  {
    SUPABASE_URL: 'https://mqbnoedmjvcjzeugbysi.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'paste_your_publishable_or_anon_key_here',
    SITE_URL: ''
  },
  window.__VYOMA_CONFIG__ || {}
);
```

> **Security Warning:** Never place the `service_role` key, secret keys, or database password in `supabase-config.js` or any frontend file.

---

## 3. Initial Super Administrator Setup (No Auto-Signup)

1. Open Supabase Dashboard → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter your real administrator email address (check **Auto Confirm User**). Do not add a public signup endpoint.
3. Copy the newly created user's **User UID** (UUID).
4. Open **SQL Editor** and run (replacing `<YOUR_AUTH_USER_UUID>` and `<YOUR_ADMIN_EMAIL>`):

```sql
INSERT INTO public.admin_users (user_id, email, role, is_active)
VALUES (
  '<YOUR_AUTH_USER_UUID>'::uuid,
  '<YOUR_ADMIN_EMAIL>',
  'super_administrator',
  true
);
```

5. Configure Email Authentication & Password in **Authentication** → **Providers** → **Email**:
   - Ensure **Email** provider is enabled (supports **Email & Password** sign-in cleanly without hitting email rate limits, plus fallback **Magic Link / OTP**).
   - **Set a password for an existing user** (without SQL or email rate limits):
     1. Copy `.env.example` to `.env` locally (never commit `.env` — it is excluded in `.gitignore`), or set `SUPABASE_SERVICE_ROLE_KEY` in your terminal session.
     2. From the project folder, install script dependencies (`npm --prefix scripts install` or `npm.cmd --prefix scripts install` on Windows) and run:
        ```bash
        node scripts/set-admin-password.mjs
        ```
     3. Enter and confirm your new password securely at the masked prompt. The script calls `supabase.auth.admin.updateUserById()` for `7673b87d-6901-4c66-b4c1-cf88950004fa`.
     4. Remove `SUPABASE_SERVICE_ROLE_KEY` / delete local `.env` once finished.
   - The frontend `admin-login.html` never exposes public administrator sign-up (`shouldCreateUser: false` for OTP/Magic Link, and `signInWithPassword` never creates new accounts).
6. Configure Allowed Redirect URLs in **Authentication** → **URL Configuration**:
   - **Site URL**: `https://your-production-domain.com` (or `http://127.0.0.1:5500` during local testing)
   - **Additional Redirect URLs**:
     - `http://localhost:5500/**`
     - `http://127.0.0.1:5500/**`
     - `https://your-production-domain.com/**`
7. Open any page on the website, scroll to the footer, click **Sign In**, enter your authorized email and password, and sign in.

---

## 4. Deploy Edge Functions (`create-admin-user` & `register-participant`)

### A. Automatic Administrator Account Creation (`create-admin-user`)
Deploy this Edge Function so Super Administrators can create new administrator accounts directly inside **Admin Dashboard → Administrator Management → + Create Administrator Account** without looking up User UUIDs manually:

```bash
supabase login
supabase link --project-ref mqbnoedmjvcjzeugbysi
supabase functions deploy create-admin-user --no-verify-jwt
```

> **How it stays secure:** Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into the Edge Function runtime. The function verifies the caller's Bearer JWT, confirms the caller is an active `super_administrator` in `public.admin_users`, creates the Auth user via `auth.admin.createUser()`, authorizes them in `public.admin_users`, and automatically rolls back the Auth user if the database insert fails. Never place `SUPABASE_SERVICE_ROLE_KEY` in frontend JavaScript or `.env` commits.

### B. Participant Registration Edge Function (`register-participant`, Optional Email Confirmation)

The registration form uses `supabase/functions/register-participant/index.ts` when deployed (with automatic fallback to the `SECURITY DEFINER` PostgreSQL RPC `public.submit_vyoma_registration` if the Edge Function has not been deployed yet):

```bash
supabase functions deploy register-participant --no-verify-jwt
```

Optional Edge Function secrets (allowed browser origins + Resend confirmation emails):

```bash
# Optional: restrict non-local origins to your tunnel & production domain(s)
supabase secrets set ALLOWED_ORIGINS="https://your-production-domain.com,https://*.ngrok-free.app"

# Optional: confirmation email delivery
supabase secrets set RESEND_API_KEY="re_your_key" FROM_EMAIL="VYOMA 2K27 <noreply@yourdomain.com>"
```

Local origins (`http://127.0.0.1:5500`, `http://localhost:5500`) are always permitted for preflight `OPTIONS` and `POST` requests. Confirmation emails are only reported as dispatched when `RESEND_API_KEY` + `FROM_EMAIL` are configured and Resend returns HTTP 2xx.

---

## 5. Local Development & Production Deployment

- **Local Development:** Serve the folder with any static HTTP server (do not use `file://` URLs for auth redirects):
  ```bash
  npx serve .
  # or
  python -m http.server 5500
  ```
- **Production Deployment:** Deploy this directory directly to Vercel, Netlify, Cloudflare Pages, or GitHub Pages. No build tool is required. Remember to add your production `admin-login.html` URL to Supabase **Authentication → URL Configuration → Redirect URLs** and set `SITE_URL` in `supabase-config.js` if needed.


---

## Track Registration Status System (Migration + Edge Functions)

1. Run `supabase/migrations/202612030002_vyoma_track_registration.sql` in Supabase Dashboard → **SQL Editor** → **New query**.
2. Deploy Edge Functions from this folder:
```bash
supabase functions deploy track-registration --no-verify-jwt
supabase functions deploy register-participant --no-verify-jwt
```
