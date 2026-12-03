// Supabase Edge Function: track-registration
// Public participant registration status lookup (server-validated & rate-limited).
// Deploy with: supabase functions deploy track-registration --no-verify-jwt
// Optional secret: ALLOWED_ORIGINS="https://your-production-domain.com,https://*.ngrok-free.app"

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_LOCAL_ORIGINS = [
  'http://127.0.0.1:5500',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  'http://localhost:3000'
];

const BASE_CORS_HEADERS = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin'
};

const REG_ID_RX = /^VYOMA[A-Z0-9-]{4,32}$/;
const EMAIL_RX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function matchesOriginPattern(origin: string, pattern: string): boolean {
  const clean = pattern.trim().replace(/\/+$/, '');
  if (!clean) return false;
  if (clean === '*') return true;
  if (clean === origin) return true;
  if (clean.includes('*')) {
    const escaped = clean.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '[A-Za-z0-9-]+');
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
  const matchesConfigured = configuredList.some((p) => matchesOriginPattern(origin, p));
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
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  const { allowed, headers: corsHeaders } = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    if (!allowed) return new Response(null, { status: 403, headers: corsHeaders });
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (!allowed) {
    return jsonResponse(403, { error: 'Origin not allowed.', error_code: 'CORS_ORIGIN_DENIED' }, corsHeaders);
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.', error_code: 'METHOD_NOT_ALLOWED' }, corsHeaders);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(500, { error: 'Server configuration incomplete.', error_code: 'SERVER_CONFIG_ERROR' }, corsHeaders);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch (_) {
      return jsonResponse(400, { error: 'Invalid JSON request payload.', error_code: 'INVALID_JSON' }, corsHeaders);
    }

    // Optional honeypot field
    if (body.website_url && String(body.website_url).trim().length > 0) {
      return jsonResponse(400, { error: 'Invalid lookup request.', error_code: 'VALIDATION_ERROR' }, corsHeaders);
    }

    const registrationId = String(body.registration_id || body.registration_number || '').trim().toUpperCase();
    const email = String(body.email || '').trim().toLowerCase();

    if (!REG_ID_RX.test(registrationId)) {
      return jsonResponse(
        400,
        { error: 'Please enter a valid Registration ID (e.g., VYOMA26-1006-0C42).', error_code: 'INVALID_REG_ID' },
        corsHeaders
      );
    }

    if (!EMAIL_RX.test(email) || email.length > 160) {
      return jsonResponse(
        400,
        { error: 'Please enter the valid registered email address.', error_code: 'INVALID_EMAIL' },
        corsHeaders
      );
    }

    const rawIp =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const ipHash = await sha256Hex(`vyoma-track:${rawIp}`);

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data, error } = await adminClient.rpc('track_vyoma_registration', {
      p_registration_number: registrationId,
      p_email: email,
      p_rate_key: ipHash
    });

    if (error) {
      const msg = String(error.message || '');
      const code = String(error.code || '').toUpperCase();
      if (msg.includes('RATE_LIMIT_EXCEEDED')) {
        return jsonResponse(
          429,
          {
            error: 'Too many tracking lookup attempts. Please wait a few minutes and try again.',
            error_code: 'RATE_LIMITED'
          },
          { ...corsHeaders, 'Retry-After': '300' }
        );
      }
      if (code === 'PGRST202' || code === '42883' || msg.toLowerCase().includes('does not exist')) {
        return jsonResponse(
          503,
          {
            error: 'Tracking backend upgrade required: run migration 202612030002_vyoma_track_registration.sql in Supabase SQL Editor.',
            error_code: 'MIGRATION_REQUIRED'
          },
          corsHeaders
        );
      }
      if (msg.includes('INVALID_REG_ID')) {
        return jsonResponse(400, { error: 'Invalid Registration ID format.', error_code: 'INVALID_REG_ID' }, corsHeaders);
      }
      if (msg.includes('INVALID_EMAIL')) {
        return jsonResponse(400, { error: 'Please enter a valid email address.', error_code: 'INVALID_EMAIL' }, corsHeaders);
      }
      return jsonResponse(500, { error: 'Unable to check registration status right now.', error_code: 'SERVER_ERROR' }, corsHeaders);
    }

    const result = data as { found?: boolean; registration?: Record<string, unknown> } | null;
    if (!result?.found || !result.registration) {
      // Strictly generic error so valid IDs cannot be enumerated
      return jsonResponse(
        404,
        {
          error: 'No matching registration was found for that Registration ID and email address.',
          error_code: 'NOT_FOUND_OR_MISMATCH'
        },
        corsHeaders
      );
    }

    // Return explicit allowlist of public tracking fields only
    const r = result.registration;
    return jsonResponse(
      200,
      {
        found: true,
        registration: {
          registration_number: r.registration_number,
          team_name: r.team_name ?? null,
          team_lead_name: r.team_lead_name,
          email_masked: r.email_masked,
          college_name: r.college_name,
          selected_track: r.selected_track,
          selected_challenge: r.selected_challenge,
          team_size: r.team_size,
          created_at: r.created_at,
          registration_status: r.registration_status,
          status_updated_at: r.status_updated_at,
          public_remarks: r.public_remarks ?? null
        }
      },
      corsHeaders
    );
  } catch (err) {
    console.error('[track-registration] Unexpected error:', err instanceof Error ? err.message : String(err));
    return jsonResponse(
      500,
      { error: 'Unexpected error while checking registration status.', error_code: 'SERVER_ERROR' },
      corsHeaders
    );
  }
});
