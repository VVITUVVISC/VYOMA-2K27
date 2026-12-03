// Supabase Edge Function: create-admin-user
// Deploy with: supabase functions deploy create-admin-user --no-verify-jwt
// Uses built-in Edge Function environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const EMAIL_RX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const VALID_ROLES = new Set(['administrator', 'super_administrator']);

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

async function findAuthUserByEmail(
  adminClient: ReturnType<typeof createClient>,
  targetEmail: string
) {
  let page = 1;
  const perPage = 200;
  while (page <= 20) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users || [];
    const match = users.find((u) => String(u.email || '').toLowerCase() === targetEmail);
    if (match) return match;
    if (users.length < perPage) break;
    page += 1;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(500, { error: 'Server environment is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.' });
    }

    const authHeader = req.headers.get('Authorization') || '';
    const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!accessToken) {
      return jsonResponse(401, { error: 'Missing administrator access token.' });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    // 1. Validate caller JWT & resolve requesting identity
    const { data: callerData, error: callerErr } = await adminClient.auth.getUser(accessToken);
    if (callerErr || !callerData?.user) {
      return jsonResponse(401, { error: 'Invalid or expired administrator session.' });
    }
    const requesterId = callerData.user.id;

    // 2. Confirm requester is an active super_administrator in public.admin_users
    const { data: requesterAdmin, error: reqAdminErr } = await adminClient
      .from('admin_users')
      .select('user_id, role, is_active')
      .eq('user_id', requesterId)
      .maybeSingle();

    if (
      reqAdminErr ||
      !requesterAdmin ||
      !requesterAdmin.is_active ||
      requesterAdmin.role !== 'super_administrator'
    ) {
      return jsonResponse(403, { error: 'Forbidden: Only active super_administrators can provision administrators.' });
    }

    // 3. Parse and validate request payload
    const body = await req.json();
    const action = body.action === 'authorize_existing' ? 'authorize_existing' : 'create';
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const role = String(body.role || 'administrator').trim();
    const isActive = body.is_active !== false;
    const confirmEmail = Boolean(body.confirm_email);

    if (fullName.length < 2 || fullName.length > 120) {
      return jsonResponse(400, { error: 'Full name must be between 2 and 120 characters.' });
    }
    if (!EMAIL_RX.test(email)) {
      return jsonResponse(400, { error: 'Please enter a valid email address.' });
    }
    if (!VALID_ROLES.has(role)) {
      return jsonResponse(400, { error: 'Invalid administrator role selected.' });
    }

    // Check existing administrator record first
    const { data: existingAdmin } = await adminClient
      .from('admin_users')
      .select('user_id, email, role, is_active')
      .eq('email', email)
      .maybeSingle();

    const existingAuthUser = await findAuthUserByEmail(adminClient, email);

    // 4A. Separate authorized workflow for an already-existing Auth user (no silent password overwrite)
    if (action === 'authorize_existing') {
      if (!existingAuthUser) {
        return jsonResponse(404, { error: 'No existing Supabase Authentication user matches this email.' });
      }
      if (existingAdmin) {
        return jsonResponse(409, { error: 'This user already exists in admin_users.' });
      }

      const { data: inserted, error: insertErr } = await adminClient
        .from('admin_users')
        .insert({
          user_id: existingAuthUser.id,
          full_name: fullName,
          email,
          role,
          is_active: isActive
        })
        .select('user_id, full_name, email, role, is_active, created_at')
        .single();

      if (insertErr) {
        return jsonResponse(400, { error: insertErr.message });
      }

      await adminClient.from('admin_audit_logs').insert({
        admin_user_id: requesterId,
        action: 'authorize_existing_admin',
        entity_type: 'admin_users',
        entity_id: existingAuthUser.id,
        details: { role, is_active: isActive }
      });

      return jsonResponse(200, {
        status: 'authorized_existing',
        administrator: inserted
      });
    }

    // 4B. Create new Auth user workflow — never silently overwrite existing Auth account
    if (existingAuthUser) {
      return jsonResponse(409, {
        error_code: 'EMAIL_EXISTS',
        existing_user_id: existingAuthUser.id,
        already_admin: Boolean(existingAdmin),
        error: existingAdmin
          ? 'An administrator account with this email already exists.'
          : 'An authentication user with this email already exists. Use the separate Authorize Existing Account action to grant access without changing their password.'
      });
    }

    const password = String(body.password || '');
    if (password.length < 8) {
      return jsonResponse(400, { error: 'Password must be at least 8 characters long.' });
    }

    const { data: createdAuth, error: createAuthErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: confirmEmail,
      user_metadata: { full_name: fullName }
    });

    if (createAuthErr || !createdAuth?.user?.id) {
      return jsonResponse(400, {
        error: createAuthErr?.message || 'Unable to create Supabase Authentication user.'
      });
    }

    const newUserId = createdAuth.user.id;

    // 5. Insert administrator row; rollback Auth user automatically on DB failure
    const { data: adminRow, error: adminInsertErr } = await adminClient
      .from('admin_users')
      .insert({
        user_id: newUserId,
        full_name: fullName,
        email,
        role,
        is_active: isActive
      })
      .select('user_id, full_name, email, role, is_active, created_at')
      .single();

    if (adminInsertErr) {
      const rollback = await adminClient.auth.admin.deleteUser(newUserId);
      if (rollback.error) return jsonResponse(500, { error: 'Administrator profile creation failed and Auth cleanup failed. Contact the project owner to reconcile the account.' });
      return jsonResponse(500, {
        error: `Administrator authorization failed (${adminInsertErr.message}). Auth user creation was rolled back.`
      });
    }

    await adminClient.from('admin_audit_logs').insert({
      admin_user_id: requesterId,
      action: 'create_admin_user',
      entity_type: 'admin_users',
      entity_id: newUserId,
      details: { role, is_active: isActive, email_confirmed_on_provision: confirmEmail }
    });

    return jsonResponse(201, {
      status: 'created',
      administrator: adminRow
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Unexpected administrator provisioning error.'
    });
  }
});
