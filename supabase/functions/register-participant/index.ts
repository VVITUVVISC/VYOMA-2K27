// Supabase Edge Function: register-participant
// Deploy with:
//   supabase functions deploy register-participant --no-verify-jwt
// Optional secrets:
//   supabase secrets set ALLOWED_ORIGINS="https://your-production-domain.com,https://*.ngrok-free.app"
//   supabase secrets set RESEND_API_KEY="re_..." FROM_EMAIL="VYOMA 2K27 <noreply@yourdomain.com>"

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_LOCAL_ORIGINS = [
  'http://127.0.0.1:5500',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  'http://localhost:3000'
];

const BASE_CORS_HEADERS = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-idempotency-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin'
};

function matchesOriginPattern(origin: string, pattern: string): boolean {
  const cleanPattern = pattern.trim().replace(/\/+$/, '');
  if (!cleanPattern) return false;
  if (cleanPattern === '*') return true;
  if (cleanPattern === origin) return true;
  if (cleanPattern.includes('*')) {
    const escaped = cleanPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '[A-Za-z0-9-]+');
    return new RegExp(`^${escaped}$`, 'i').test(origin);
  }
  return false;
}

function buildCorsHeaders(req: Request): { allowed: boolean; headers: Record<string, string> } {
  const origin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '');
  const configuredRaw = (Deno.env.get('ALLOWED_ORIGINS') || '').trim();
  const configuredList = configuredRaw
    ? configuredRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  if (!origin) {
    return { allowed: true, headers: { ...BASE_CORS_HEADERS, 'Access-Control-Allow-Origin': '*' } };
  }

  const isLocal = DEFAULT_LOCAL_ORIGINS.some((o) => matchesOriginPattern(origin, o));
  const matchesConfigured = configuredList.some((pat) => matchesOriginPattern(origin, pat));

  // If ALLOWED_ORIGINS secret is explicitly set, restrict to localhost + configured origins;
  // otherwise echo valid HTTP(S) origins cleanly so deployments work out of the box.
  const allowed = configuredList.length > 0
    ? (isLocal || matchesConfigured)
    : /^https?:\/\/[^/\s]+$/i.test(origin);

  return {
    allowed,
    headers: {
      ...BASE_CORS_HEADERS,
      'Access-Control-Allow-Origin': allowed ? origin : DEFAULT_LOCAL_ORIGINS[0]
    }
  };
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

// Lightweight per-isolate rate limiter (sliding 60s window per IP)
const ipBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 8;
  const hits = (ipBuckets.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxRequests) {
    ipBuckets.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipBuckets.set(ip, hits);
  return false;
}

function classifyRpcError(err: { code?: string; message?: string; details?: string }): {
  status: number;
  error_code: string;
  message: string;
} {
  const msg = String(err?.message || 'Registration could not be completed.');
  const code = String(err?.code || '').toUpperCase();
  const lower = msg.toLowerCase();

  if (code === '42883' || code === 'PGRST202' || lower.includes('gen_random_bytes') || lower.includes('does not exist')) {
    return {
      status: 503,
      error_code: 'MIGRATION_REQUIRED',
      message: 'Registration database migration required: run 202612020003_vyoma_registration_fix.sql in Supabase SQL Editor.'
    };
  }
  if (code === '42501' || lower.includes('permission denied') || lower.includes('rls')) {
    return {
      status: 403,
      error_code: 'PERMISSION_DENIED',
      message: 'Database permission error executing participant registration.'
    };
  }
  if (lower.includes('already registered')) {
    return {
      status: 409,
      error_code: 'DUPLICATE_REGISTRATION',
      message: msg
    };
  }
  if (lower.includes('currently closed') || lower.includes('deadline has passed')) {
    return {
      status: 403,
      error_code: 'REGISTRATION_CLOSED',
      message: msg
    };
  }
  if (lower.includes('wait a moment')) {
    return {
      status: 429,
      error_code: 'RATE_LIMITED',
      message: msg
    };
  }
  return {
    status: 400,
    error_code: 'VALIDATION_ERROR',
    message: msg
  };
}

Deno.serve(async (req: Request) => {
  const { allowed, headers: corsHeaders } = buildCorsHeaders(req);

  // Handle CORS preflight immediately before payload processing or rate limiting
  if (req.method === 'OPTIONS') {
    if (!allowed) {
      return new Response(null, { status: 403, headers: corsHeaders });
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (!allowed) {
    return jsonResponse({ error: 'Origin not allowed.', error_code: 'CORS_ORIGIN_DENIED' }, 403, corsHeaders);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.', error_code: 'METHOD_NOT_ALLOWED' }, 405, corsHeaders);
  }

  try {
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('cf-connecting-ip') ||
      'unknown';

    if (isRateLimited(clientIp)) {
      return jsonResponse(
        { error: 'Too many registration requests. Please wait a minute and try again.', error_code: 'RATE_LIMITED' },
        429,
        { ...corsHeaders, 'Retry-After': '60' }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON request payload.', error_code: 'INVALID_JSON' }, 400, corsHeaders);
    }

    // Anti-spam honeypot
    if (body.website_url && String(body.website_url).trim().length > 0) {
      return jsonResponse({ error: 'Invalid submission.', error_code: 'VALIDATION_ERROR' }, 400, corsHeaders);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[register-participant] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret');
      return jsonResponse({ error: 'Server configuration incomplete.', error_code: 'SERVER_CONFIG_ERROR' }, 500, corsHeaders);
    }

    const participantName = String(body.participant_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone_number || '').trim();
    const college = String(body.college_name || '').trim();
    const dept = String(body.department || '').trim();
    const year = String(body.academic_year || '').trim();
    const track = String(body.selected_track || '').trim();
    const challenge = String(body.selected_challenge || '').trim();
    const teamName = body.team_name ? String(body.team_name).trim() : null;
    const members = Array.isArray(body.members) ? body.members : [];
    const consent = Boolean(body.consent);
    const idempotencyKey =
      String(req.headers.get('x-idempotency-key') || body.idempotency_key || '').trim() || null;

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let rpcRes = await adminClient.rpc('submit_vyoma_registration', {
      p_participant_name: participantName,
      p_email: email,
      p_phone_number: phone,
      p_college_name: college,
      p_department: dept,
      p_academic_year: year,
      p_selected_track: track,
      p_selected_challenge: challenge,
      p_team_name: teamName,
      p_members: members,
      p_consent: consent,
      p_idempotency_key: idempotencyKey
    });

    // Compatibility if 0003 migration has not added p_idempotency_key yet
    if (rpcRes.error && rpcRes.error.code === 'PGRST202') {
      rpcRes = await adminClient.rpc('submit_vyoma_registration', {
        p_participant_name: participantName,
        p_email: email,
        p_phone_number: phone,
        p_college_name: college,
        p_department: dept,
        p_academic_year: year,
        p_selected_track: track,
        p_selected_challenge: challenge,
        p_team_name: teamName,
        p_members: members,
        p_consent: consent
      });
    }

    if (rpcRes.error) {
      const classified = classifyRpcError(rpcRes.error);
      console.warn('[register-participant] RPC rejected registration:', classified.error_code, rpcRes.error.code || '');
      return jsonResponse({ error: classified.message, error_code: classified.error_code }, classified.status, corsHeaders);
    }

    const data = rpcRes.data as Record<string, unknown>;

    // Optional confirmation email only when RESEND_API_KEY + FROM_EMAIL secrets are configured
    const resendKey = Deno.env.get('RESEND_API_KEY') || '';
    const fromEmail = Deno.env.get('FROM_EMAIL') || '';
    const configuredSiteUrl = (Deno.env.get('SITE_URL') || req.headers.get('origin') || '').trim().replace(/\/+$/, '');
    const trackUrl = configuredSiteUrl
      ? `${configuredSiteUrl}/track-registration.html?id=${encodeURIComponent(String(data.registration_number || ''))}`
      : `track-registration.html?id=${encodeURIComponent(String(data.registration_number || ''))}`;
    const emailConfigured = Boolean(resendKey && fromEmail);
    let emailSent = false;
    let emailError: string | null = null;

    if (emailConfigured && !data?.idempotent) {
      try {
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: `VYOMA 2K27 Registration Confirmed — ${data.registration_number}`,
            text:
              `REGISTRATION SUCCESSFUL\n\n` +
              `Welcome to the VYOMA 2K27 journey.\n\n` +
              `Registration ID: ${data.registration_number}\n` +
              `Participant / Lead: ${data.participant_name}\n` +
              (data.team_name ? `Team Name: ${data.team_name}\n` : '') +
              `Track: ${data.selected_track}\n` +
              `Challenge: ${data.selected_challenge}\n` +
              `Participants: ${data.team_size}\n` +
              `Initial Registration Status: ${String(data.registration_status || 'Pending')}\n\n` +
              `Track Registration Status: ${trackUrl}\n\n` +
              `22–24 January 2027 · VVITU`
          })
        });
        if (emailRes.ok) {
          emailSent = true;
        } else {
          const errText = await emailRes.text().catch(() => '');
          emailError = `Email provider returned HTTP ${emailRes.status}.`;
          console.warn('[register-participant] Resend failure:', emailRes.status, errText.slice(0, 180));
        }
      } catch (mailErr) {
        emailError = 'Confirmation email delivery failed.';
        console.warn('[register-participant] Resend exception:', mailErr instanceof Error ? mailErr.message : String(mailErr));
      }
    }

    return jsonResponse(
      {
        ...data,
        email_configured: emailConfigured,
        email_sent: emailSent,
        email_error: emailError
      },
      200,
      corsHeaders
    );
  } catch (err) {
    console.error('[register-participant] Unhandled error:', err instanceof Error ? err.message : String(err));
    return jsonResponse(
      { error: 'Unexpected registration server error.', error_code: 'INTERNAL_ERROR' },
      500,
      corsHeaders
    );
  }
});
