# VYOMA 2K26 — repaired website

Extract the ZIP to a new folder. Keep your old folder as a backup. Open the new folder in VS Code and run Live Server on port 5500. Do not open the HTML with file://.

## Existing Supabase project (required once)
1. Open SQL Editor at https://supabase.com/dashboard/project/mqbnoedmjvcjzeugbysi/sql/new . The initial 0001 migration was already run according to your screenshot. Do not reset the database.
2. Run the entire 0002 migration if not already applied, then the entire 0003 registration fix if not already applied (or rerun 0003 to install the corrected generator). Run the new 0004 repair migration. Files are under supabase/migrations. Stop if any query errors. For a fresh database run 0001 through 0004 in order.
3. Open Edge Functions, Deploy a new function, Via Editor. Paste the complete supabase/functions/create-admin-user/index.ts file. Set the name exactly create-admin-user. Deploy. Repeat for register-participant using its own index.ts. Do not paste the default Hello World code. The old bright-action function is not used.
4. The included CLI config disables gateway JWT verification for these two functions because the registration endpoint is public and the admin endpoint independently validates the Bearer token with Auth getUser and checks active super_administrator in the database. If using the dashboard, set the legacy Verify JWT setting off for these exact functions only after deploying the supplied code. Never disable RLS or remove the admin checks.

Alternative to dashboard deployment, from the extracted project root in VS Code terminal (Node.js required):
```
npx supabase login
npx supabase link --project-ref mqbnoedmjvcjzeugbysi
npx supabase functions deploy create-admin-user --use-api --no-verify-jwt
npx supabase functions deploy register-participant --use-api --no-verify-jwt
```
Use either deployment method, not both. No frontend hosting is required. The public project configuration is already included. Never add a service-role key to frontend code.

## Verify
- Sign in as existing super administrator, create an officer using a unique email and strong temporary password, and confirm the user appears in Auth Users and admin_users. Test their login in an incognito window. Verify ordinary administrators cannot provision other users.
- In Events & Team CMS, save a public HTTPS image URL, reopen the record, and check events.html. Repeat for gallery, Office Bearers and Team Leads. Test upload as well.
- Submit a test registration and verify it appears in the dashboard. Confirmation email is optional and requires RESEND_API_KEY and FROM_EMAIL secrets. The database confirmation should work without email.
- Rotate the administrator password visible in the earlier screenshot using Supabase Auth recovery or a trusted server-side admin update.

## Changes and limitations
Canonical media source values now match SQL constraints (external/upload). Removed silent schema fallback that could lose metadata. Fixed preview sizing, added favicon, improved provisioning errors and rollback reporting, required idempotent registration RPC. Old media is retained when replacing photos to avoid deleting a still-referenced image before a successful database update. Clean unused files manually after verifying references. Existing public website design is retained. JavaScript syntax checked locally; live authenticated operations, SQL execution and Edge deployment must be verified in your account. No claim of production readiness until these tests pass.
