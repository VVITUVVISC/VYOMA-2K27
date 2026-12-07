(() => {
  'use strict';

  const cfg = window.VYOMA_SUPABASE_CONFIG || {};
  const SUPABASE_URL = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const SUPABASE_KEY = String(cfg.SUPABASE_PUBLISHABLE_KEY || cfg.SUPABASE_ANON_KEY || '').trim();

  const hasValidKey =
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_KEY) &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    !SUPABASE_KEY.includes('YOUR_SUPABASE_') &&
    !SUPABASE_KEY.includes('service_role');

  let client = null;
  if (hasValidKey && window.supabase && typeof window.supabase.createClient === 'function') {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(rawUrl, { linkedinOnly = false } = {}) {
    const val = String(rawUrl || '').trim();
    if (!val) return '';
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      if (linkedinOnly && !/(^|\.)linkedin\.com$/i.test(parsed.hostname)) return '';
      return parsed.href;
    } catch (_) {
      return '';
    }
  }

  function sanitizeEmail(rawEmail) {
    const val = String(rawEmail || '').trim();
    if (!val) return '';
    return /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(val) ? val : '';
  }

  function getMediaUrl(bucket, pathOrUrl) {
    const raw = String(pathOrUrl || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return sanitizeUrl(raw);
    if (raw.startsWith('assets/')) return raw;
    if (!SUPABASE_URL) return '';
    const cleanPath = raw.replace(/^\/+/, '');
    if (cleanPath.startsWith(`${bucket}/`)) {
      return `${SUPABASE_URL}/storage/v1/object/public/${cleanPath}`;
    }
    return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${cleanPath}`;
  }

  function splitLegacyMediaList(raw) {
    const text = String(raw || '').trim();
    if (!text) return [];
    const parts = text
      .split(/(?:\s|%20)*,(?:\s|%20)*(?=(?:https?:\/\/|assets\/))/i)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length ? parts : [text];
  }

  function resolveRecordImage(bucket, record, { pathField = 'image_path', urlField = 'image_url' } = {}) {
    if (!record) return '';
    const extRaw = String(record[urlField] || '').trim();
    const extFirst = extRaw ? splitLegacyMediaList(extRaw)[0] : '';
    const pathVal = String(record[pathField] || '').trim();
    if (record.source_type === 'external' || record.photo_source_type === 'external' || record.cover_image_source_type === 'external') {
      if (extFirst) return sanitizeUrl(extFirst);
    }
    if (pathVal) return getMediaUrl(bucket, pathVal);
    if (extFirst) return sanitizeUrl(extFirst);
    return '';
  }

  function resolveEventGalleryItems(ev) {
    if (!ev) return [];
    const roleWeight = { primary: 0, secondary: 1, gallery: 2 };
    const seen = new Set();
    const items = [];

    const pushItem = (rawUrl, meta = {}) => {
      const clean = /^https?:\/\//i.test(rawUrl) ? sanitizeUrl(rawUrl) : getMediaUrl('event-photos', rawUrl);
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      const role = meta.slotRole || (items.length === 0 ? 'primary' : items.length === 1 ? 'secondary' : 'gallery');
      items.push({
        id: meta.id || null,
        url: clean,
        caption: String(meta.caption || '').trim(),
        alt: String(meta.alt || '').trim(),
        slotRole: role,
        displayOrder: Number.isFinite(Number(meta.displayOrder)) ? Number(meta.displayOrder) : items.length + 1,
        isCover: Boolean(meta.isCover || role === 'primary'),
        path: meta.path || '',
        sourceType: meta.sourceType || (/^https?:\/\//i.test(rawUrl) ? 'external' : 'storage')
      });
    };

    const sortedGallery = [...(Array.isArray(ev.gallery) ? ev.gallery : [])].sort((a, b) => {
      const wa = roleWeight[a.slot_role] ?? (a.is_cover ? 0 : 2);
      const wb = roleWeight[b.slot_role] ?? (b.is_cover ? 0 : 2);
      if (wa !== wb) return wa - wb;
      const da = Number(a.display_order || 999);
      const db = Number(b.display_order || 999);
      if (da !== db) return da - db;
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });

    sortedGallery.forEach((g) => {
      const rawExt = String(g.image_url || '').trim();
      const rawPath = String(g.image_path || '').trim();
      if (g.source_type === 'external' || (!rawPath && rawExt)) {
        splitLegacyMediaList(rawExt).forEach((part, idx) => {
          pushItem(part, {
            id: idx === 0 ? g.id : null,
            caption: g.caption || '',
            alt: g.alt_text || '',
            slotRole: g.slot_role || (g.is_cover && idx === 0 ? 'primary' : idx === 1 ? 'secondary' : 'gallery'),
            displayOrder: g.display_order,
            isCover: g.is_cover && idx === 0,
            path: '',
            sourceType: 'external'
          });
        });
      } else if (rawPath) {
        pushItem(rawPath, {
          id: g.id,
          caption: g.caption || '',
          alt: g.alt_text || '',
          slotRole: g.slot_role || (g.is_cover ? 'primary' : 'gallery'),
          displayOrder: g.display_order,
          isCover: g.is_cover,
          path: rawPath,
          sourceType: 'storage'
        });
      }
    });

    // Include event cover fallback(s) ONLY if not already present in gallery (never duplicates single images)
    const hasPrimary = items.some((it) => it.slotRole === 'primary' || it.isCover);
    const coverExt = String(ev.cover_image_url || '').trim();
    const coverPath = String(ev.cover_image_path || '').trim();
    if (coverPath && (ev.cover_image_source_type !== 'external' || !coverExt)) {
      if (!hasPrimary || !seen.has(getMediaUrl('event-photos', coverPath))) {
        pushItem(coverPath, {
          caption: ev.event_name || '',
          alt: `${ev.event_name || 'VVISC Milestone'} primary photograph`,
          slotRole: hasPrimary ? 'gallery' : 'primary',
          displayOrder: 1,
          isCover: !hasPrimary,
          path: coverPath,
          sourceType: 'storage'
        });
      }
    } else if (coverExt) {
      splitLegacyMediaList(coverExt).forEach((part, idx) => {
        pushItem(part, {
          caption: idx === 0 ? ev.event_name || '' : `${ev.event_name || 'VVISC Milestone'} Highlight`,
          alt: `${ev.event_name || 'VVISC Milestone'} ${idx === 0 ? 'primary' : 'secondary'} photograph`,
          slotRole: !hasPrimary && idx === 0 ? 'primary' : idx === 1 ? 'secondary' : 'gallery',
          displayOrder: idx + 1,
          isCover: !hasPrimary && idx === 0,
          path: '',
          sourceType: 'external'
        });
      });
    }

    return items;
  }

  function normalizeExternalImageUrl(rawUrl) {
    const input = String(rawUrl || '').trim();
    if (!input) {
      throw new Error('Please paste an image URL.');
    }
    let parsed;
    try {
      parsed = new URL(input);
    } catch (_) {
      throw new Error('Invalid URL format. Include https://...');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Only https:// or http:// image URLs are supported.');
    }

    const host = parsed.hostname.toLowerCase();
    // Reject obvious unsupported folder or cloud-drive viewer links unless directly convertible
    if (host.includes('drive.google.com')) {
      if (parsed.pathname.includes('/folders/')) {
        throw new Error('Google Drive folder links cannot be rendered as images. Provide a direct public file link or upload the image.');
      }
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idParam = parsed.searchParams.get('id');
      const driveId = (fileMatch && fileMatch[1]) || idParam;
      if (!driveId) {
        throw new Error('Unsupported Google Drive URL. Share the specific image file publicly or upload it manually.');
      }
      return {
        url: `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveId)}`,
        note: 'Converted public Google Drive link — verify it loads in preview below (private files will fail).'
      };
    }

    if (host.includes('docs.google.com') || host.includes('photos.app.goo.gl') || host.includes('1drv.ms')) {
      throw new Error('Shared album/page links cannot be embedded directly. Paste a direct image file URL (.jpg/.png/.webp) or upload the image.');
    }

    if (host.includes('dropbox.com')) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return {
        url: parsed.toString(),
        note: 'Adjusted Dropbox link to raw image mode — verify in preview below.'
      };
    }

    return { url: parsed.toString(), note: '' };
  }

  function probeExternalImage(url, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('Image timed out. Verify the link is public, active, and points directly to an image.'));
      }, timeoutMs);

      img.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!img.naturalWidth) {
          reject(new Error('URL did not return a valid image.'));
          return;
        }
        resolve({ width: img.naturalWidth, height: img.naturalHeight, url });
      };

      img.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error('Could not load image from this URL. Check permissions, expiry, or upload the file manually.'));
      };

      img.src = url;
    });
  }

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const MAX_RAW_SELECT_BYTES = 24 * 1024 * 1024;

  function validateImageFile(file) {
    if (!file) throw new Error('No file selected.');
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error('Unsupported format. Upload JPG, JPEG, PNG, or WebP images only.');
    }
    if (file.size > MAX_RAW_SELECT_BYTES) {
      throw new Error('Selected file is larger than 24 MB. Please choose a smaller image.');
    }
    const extMap = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp'
    };
    return extMap[file.type] || 'webp';
  }

  async function compressImageIfNeeded(file) {
    validateImageFile(file);
    if (file.size <= MAX_IMAGE_BYTES) return file;

    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unable to read image for compression.'));
        el.src = imgUrl;
      });

      const maxDim = 2048;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > maxDim || h > maxDim) {
        const scale = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of [0.86, 0.74, 0.62]) {
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', quality));
        if (blob && blob.size <= MAX_IMAGE_BYTES) {
          const baseName = file.name.replace(/\.[^.]+$/, '');
          return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
        }
      }
      throw new Error('Compressed image still exceeds 5 MB limit. Please resize the image before uploading.');
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  function buildUniqueFilename(ext, folder = 'uploads') {
    const token =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const safeFolder = String(folder || 'uploads').replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'uploads';
    return `${safeFolder}/${Date.now()}-${token}.${ext}`;
  }

  function getAdminRedirectUrl() {
    if (cfg.SITE_URL) {
      return `${String(cfg.SITE_URL).replace(/\/+$/, '')}/admin-login.html`;
    }
    try {
      const origin = window.location.origin;
      const baseDir = window.location.pathname.replace(/[^/]*$/, '');
      if (origin && origin !== 'null') {
        return `${origin}${baseDir}admin-login.html`;
      }
    } catch (_) {}
    return undefined;
  }

  function requireClient() {
    if (!client) {
      throw new Error(
        'Supabase is not configured yet. Add your public Publishable/Anon Key to supabase-config.js.'
      );
    }
    return client;
  }

  /* ------------------------------------------------------------------------
     Public Data Readers & Controlled Submissions
     ------------------------------------------------------------------------ */
  async function fetchPublicSiteSettings() {
    if (!client) return {};
    const { data, error } = await client
      .from('site_settings')
      .select('setting_key, setting_value')
      .eq('is_public', true);
    if (error) throw error;
    const map = {};
    (data || []).forEach((row) => {
      map[row.setting_key] = row.setting_value;
    });
    return map;
  }

  async function fetchPublishedTeamMembers() {
    if (!client) return { configured: false, members: [] };
    const { data, error } = await client
      .from('team_members')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return { configured: true, members: data || [] };
  }

  async function fetchPublishedEventsWithGallery() {
    if (!client) return { configured: false, events: [] };
    const [evRes, galRes] = await Promise.all([
      client
        .from('events')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true }),
      client
        .from('event_gallery')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true })
    ]);
    if (evRes.error) throw evRes.error;
    if (galRes.error) throw galRes.error;

    const galleryByEvent = new Map();
    (galRes.data || []).forEach((g) => {
      const list = galleryByEvent.get(g.event_id) || [];
      list.push(g);
      galleryByEvent.set(g.event_id, list);
    });

    const merged = (evRes.data || []).map((ev) => ({
      ...ev,
      gallery: galleryByEvent.get(ev.id) || []
    }));

    return { configured: true, events: merged };
  }

  function generateIdempotencyKey() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `vyoma-reg-${crypto.randomUUID()}`;
    }
    return `vyoma-reg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }

  function formatRegistrationError(err, fallbackMsg = 'Could not complete registration. Your details have been preserved.') {
    const code = String(err?.error_code || err?.code || '').toUpperCase();
    const status = Number(err?.status || 0);
    const msg = String(err?.message || err?.error || '');
    const lower = msg.toLowerCase();

    if (
      code === 'MIGRATION_REQUIRED' ||
      code === '42883' ||
      code === 'PGRST202' ||
      isMissingRpcError(err) ||
      isMissingSchemaError(err) ||
      lower.includes('gen_random_bytes')
    ) {
      return 'Registration backend upgrade required: run supabase/migrations/202612020003_vyoma_registration_fix.sql in your Supabase SQL Editor.';
    }
    if (code === 'DUPLICATE_REGISTRATION' || code === '23505' || lower.includes('already registered')) {
      return 'This email address is already registered for VYOMA 2K27.';
    }
    if (code === 'REGISTRATION_CLOSED' || lower.includes('currently closed') || lower.includes('deadline has passed')) {
      return msg || 'Registrations for VYOMA 2K27 are currently closed.';
    }
    if (code === 'RATE_LIMITED' || status === 429 || lower.includes('wait a moment') || lower.includes('too many')) {
      return msg || 'Too many registration attempts. Please wait a minute before trying again.';
    }
    if (code === 'PERMISSION_DENIED' || code === '42501' || status === 401 || lower.includes('permission denied') || lower.includes('rls')) {
      return 'Database permission error while saving registration. Verify Supabase migration 0001 and 0003 permissions.';
    }
    if (code === 'NETWORK_ERROR' || lower.includes('failed to fetch') || lower.includes('networkerror')) {
      return 'Network error while connecting to VYOMA registration servers. Please check your connection and try again.';
    }
    if (code === 'VALIDATION_ERROR' || status === 400) {
      return msg || 'Invalid registration information. Please review your form details and try again.';
    }
    return msg || fallbackMsg;
  }

  async function submitParticipantRegistration(payload) {
    const sb = requireClient();
    const idempotencyKey = String(payload?.idempotency_key || '').trim() || generateIdempotencyKey();

    const rpcBaseArgs = {
      p_participant_name: String(payload.participant_name || '').trim(),
      p_email: String(payload.email || '').trim().toLowerCase(),
      p_phone_number: String(payload.phone_number || '').trim(),
      p_college_name: String(payload.college_name || '').trim(),
      p_department: String(payload.department || '').trim(),
      p_academic_year: String(payload.academic_year || '').trim(),
      p_selected_track: String(payload.selected_track || '').trim(),
      p_selected_challenge: String(payload.selected_challenge || '').trim(),
      p_team_name: payload.team_name ? String(payload.team_name).trim() : null,
      p_members: Array.isArray(payload.members) ? payload.members : [],
      p_consent: Boolean(payload.consent)
    };

    // Step 1: Attempt deployed register-participant Edge Function (supports CORS + rate limiting + confirmation email)
    let shouldTryRpcFallback = false;
    try {
      const edgeRes = await fetch(`${SUPABASE_URL}/functions/v1/register-participant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'x-idempotency-key': idempotencyKey
        },
        body: JSON.stringify({ ...payload, idempotency_key: idempotencyKey })
      });

      let edgeBody = null;
      try {
        edgeBody = await edgeRes.json();
      } catch (_) {}

      if (edgeRes.ok && edgeBody?.registration_number) {
        return {
          ...edgeBody,
          email_configured: Boolean(edgeBody.email_configured),
          email_sent: Boolean(edgeBody.email_sent),
          email_error: edgeBody.email_error || null
        };
      }

      // Only fall back to RPC when Edge Function is not deployed (HTTP 404 NOT_FOUND)
      if (edgeRes.status === 404 || edgeBody?.code === 'NOT_FOUND') {
        console.warn('[VYOMA Registration] Edge Function unavailable (404), using idempotent RPC fallback.');
        shouldTryRpcFallback = true;
      } else {
        throw new Error(
          formatRegistrationError({
            status: edgeRes.status,
            error_code: edgeBody?.error_code || edgeBody?.code,
            message: edgeBody?.error || edgeBody?.message
          })
        );
      }
    } catch (edgeErr) {
      if (!shouldTryRpcFallback) {
        const msg = String(edgeErr?.message || '');
        const isTransportOrCorsBlock = edgeErr instanceof TypeError || /failed to fetch|networkerror|load failed|cors/i.test(msg);
        if (!isTransportOrCorsBlock) {
          throw edgeErr;
        }
        console.warn('[VYOMA Registration] Edge Function unreachable (CORS/network), attempting idempotent RPC fallback.');
        shouldTryRpcFallback = true;
      }
    }

    // Step 2: Safe, idempotent RPC fallback (async/await + explicit error handling; never calls .catch on PostgREST builder)
    try {
      let rpcRes = await sb.rpc('submit_vyoma_registration', {
        ...rpcBaseArgs,
        p_idempotency_key: idempotencyKey
      });

      // Require the idempotent RPC; never retry through the legacy overload.
      if (rpcRes.error && rpcRes.error.code === 'PGRST202') {
        console.warn('[VYOMA Registration] Migration 0003 pending; refusing unsafe legacy retry.');
        throw new Error('Registration database upgrade required. Run migration 202612020003_vyoma_registration_fix.sql.');
      }

      if (rpcRes.error) {
        console.warn('[VYOMA Registration] RPC error:', rpcRes.error.code || 'ERR', rpcRes.error.message);
        throw new Error(formatRegistrationError(rpcRes.error));
      }

      const data = rpcRes.data || {};
      if (!data.registration_number) {
        throw new Error('Registration did not return a confirmation reference ID.');
      }

      return {
        ...data,
        registration_status: data.registration_status || 'pending',
        email_configured: false,
        email_sent: false,
        email_error: null
      };
    } catch (rpcErr) {
      if (rpcErr instanceof TypeError || /failed to fetch|networkerror/i.test(String(rpcErr?.message || ''))) {
        throw new Error(formatRegistrationError({ error_code: 'NETWORK_ERROR', message: rpcErr?.message }));
      }
      throw rpcErr instanceof Error ? rpcErr : new Error(formatRegistrationError(rpcErr));
    }
  }

  const REGISTRATION_STATUS_META = {
    pending: {
      label: 'Pending',
      tone: 'pending',
      description: 'Your registration has been received and is awaiting review by the VVISC committee.'
    },
    under_review: {
      label: 'Under Review',
      tone: 'under_review',
      description: 'VVISC administrators are actively reviewing your team and submission details.'
    },
    approved: {
      label: 'Approved',
      tone: 'approved',
      description: 'Congratulations! Your VYOMA 2K27 registration has been approved.'
    },
    confirmed: {
      label: 'Approved',
      tone: 'approved',
      description: 'Congratulations! Your VYOMA 2K27 registration has been approved.'
    },
    rejected: {
      label: 'Rejected',
      tone: 'rejected',
      description: 'This registration was not approved. Review administrator remarks or contact the VVISC team.'
    },
    waitlisted: {
      label: 'Waitlisted',
      tone: 'waitlisted',
      description: 'Your registration is currently on the waiting list. Keep an eye on updates here.'
    },
    cancelled: {
      label: 'Cancelled',
      tone: 'cancelled',
      description: 'This registration has been cancelled.'
    }
  };

  function formatTrackingError(err, fallbackMsg = 'Unable to check registration status right now.') {
    const code = String(err?.error_code || err?.code || '').toUpperCase();
    const status = Number(err?.status || 0);
    const msg = String(err?.message || err?.error || '');
    const lower = msg.toLowerCase();

    if (code === 'NETWORK_OFFLINE' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return 'You appear to be offline. Reconnect to the internet and try again.';
    }
    if (code === 'MIGRATION_REQUIRED' || code === 'PGRST202' || code === '42883' || lower.includes('does not exist')) {
      return 'Tracking backend setup required: run supabase/migrations/202612030002_vyoma_track_registration.sql in Supabase SQL Editor.';
    }
    if (code === 'RATE_LIMITED' || status === 429 || lower.includes('rate_limit_exceeded') || lower.includes('too many')) {
      return 'Too many lookup attempts. Please wait a few minutes before trying again.';
    }
    if (code === 'INVALID_REG_ID' || lower.includes('invalid_reg_id')) {
      return 'Please enter a valid Registration ID (e.g., VYOMA26-1006-0C42).';
    }
    if (code === 'INVALID_EMAIL' || lower.includes('invalid_email')) {
      return 'Please enter a valid registered email address.';
    }
    if (code === 'NOT_FOUND_OR_MISMATCH' || status === 404) {
      return 'No matching registration was found for that Registration ID and email address.';
    }
    if (code === 'NETWORK_ERROR' || lower.includes('failed to fetch') || lower.includes('networkerror')) {
      return 'Unable to connect to the VYOMA tracking server. Check your connection and try again.';
    }
    return fallbackMsg;
  }

  async function trackParticipantRegistration({ registration_id, email, honeypot = '' }) {
    const sb = requireClient();
    const cleanId = String(registration_id || '').trim().toUpperCase();
    const cleanEmail = sanitizeEmail(email);

    if (!/^VYOMA[A-Z0-9-]{4,32}$/.test(cleanId)) {
      throw new Error('Please enter a valid Registration ID (e.g., VYOMA26-1006-0C42).');
    }
    if (!cleanEmail) {
      throw new Error('Please enter a valid registered email address.');
    }

    let shouldTryRpcFallback = false;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/track-registration`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        },
        body: JSON.stringify({
          registration_id: cleanId,
          email: cleanEmail,
          website_url: String(honeypot || '')
        })
      });

      let body = null;
      try {
        body = await res.json();
      } catch (_) {}

      if (res.ok && body?.found && body?.registration) {
        return body.registration;
      }

      if (res.status === 404 && body?.code === 'NOT_FOUND') {
        shouldTryRpcFallback = true;
      } else {
        throw new Error(
          formatTrackingError({
            status: res.status,
            error_code: body?.error_code || body?.code,
            message: body?.error || body?.message
          })
        );
      }
    } catch (edgeErr) {
      if (!shouldTryRpcFallback) {
        const msg = String(edgeErr?.message || '');
        const isTransportOrCors = edgeErr instanceof TypeError || /failed to fetch|networkerror|load failed|cors/i.test(msg);
        if (!isTransportOrCors) throw edgeErr;
        shouldTryRpcFallback = true;
      }
    }

    // Fallback directly to rate-limited SECURITY DEFINER RPC when Edge Function isn't deployed yet
    try {
      const { data, error } = await sb.rpc('track_vyoma_registration', {
        p_registration_number: cleanId,
        p_email: cleanEmail,
        p_rate_key: 'browser-rpc'
      });

      if (error) {
        throw new Error(formatTrackingError(error));
      }

      if (!data?.found || !data?.registration) {
        throw new Error('No matching registration was found for that Registration ID and email address.');
      }

      return data.registration;
    } catch (rpcErr) {
      if (rpcErr instanceof TypeError || /failed to fetch|networkerror/i.test(String(rpcErr?.message || ''))) {
        throw new Error(formatTrackingError({ error_code: 'NETWORK_ERROR', message: rpcErr?.message }));
      }
      throw rpcErr instanceof Error ? rpcErr : new Error(formatTrackingError(rpcErr));
    }
  }

  async function updateRegistrationStatus({ registration_id, new_status, public_remarks = '', internal_remarks = '' }) {
    const sb = requireClient();
    const { data, error } = await sb.rpc('admin_update_registration_status', {
      p_registration_id: registration_id,
      p_new_status: new_status,
      p_public_remarks: public_remarks || null,
      p_internal_remarks: internal_remarks || null
    });

    if (error) {
      if (isMissingRpcError(error)) {
        const err = new Error('Tracking database migration required: run 202612030002_vyoma_track_registration.sql in Supabase SQL Editor.');
        err.code = 'MIGRATION_REQUIRED';
        throw err;
      }
      throw new Error(error.message || 'Could not update registration status.');
    }
    return data;
  }


  async function submitContactInquiry(payload) {
    const sb = requireClient();
    const { data, error } = await sb.rpc('submit_contact_message', {
      p_sender_name: payload.sender_name,
      p_email: payload.email,
      p_subject: payload.subject,
      p_message: payload.message
    });
    if (error) throw new Error(error.message || 'Could not send message.');
    return data;
  }

  /* ------------------------------------------------------------------------
     Administrator Auth (Email & Password Primary + Magic Link / OTP + Recovery)
     ------------------------------------------------------------------------ */
  function isMissingRpcError(err) {
    const code = String(err?.code || '').toUpperCase();
    const status = Number(err?.status || 0);
    const msg = String(err?.message || '').toLowerCase();
    return (
      code === 'PGRST202' ||
      code === '42883' ||
      status === 404 ||
      msg.includes('could not find the function') ||
      (msg.includes('function') && msg.includes('does not exist'))
    );
  }

  function isMissingSchemaError(err) {
    const code = String(err?.code || '').toUpperCase();
    const msg = String(err?.message || '').toLowerCase();
    return (
      code === 'PGRST204' ||
      code === 'PGRST205' ||
      code === '42703' ||
      code === '42P01' ||
      msg.includes('schema cache') ||
      (msg.includes('column') && msg.includes('does not exist')) ||
      (msg.includes('relation') && msg.includes('does not exist'))
    );
  }

  async function safeSignOut() {
    if (!client) return;
    try {
      await client.auth.signOut();
    } catch (_) {}
  }

  async function syncLastSignInSafely() {
    if (!client) return false;
    try {
      const { error } = await client.rpc('sync_my_last_sign_in');
      if (error) {
        if (isMissingRpcError(error) || isMissingSchemaError(error)) {
          console.warn('[VYOMA Admin] Optional RPC sync_my_last_sign_in() unavailable until migration 202612020002_vyoma_cms_upgrade.sql is applied:', error.message);
        } else {
          console.warn('[VYOMA Admin] Optional sync_my_last_sign_in() failed:', error.message);
        }
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[VYOMA Admin] Optional sync_my_last_sign_in() error:', err?.message || err);
      return false;
    }
  }

  function formatAdminAuthError(err, fallbackMsg = 'Authentication failed.') {
    const status = Number(err?.status || err?.code || 0);
    const code = String(err?.code || '').toLowerCase();
    const msg = String(err?.message || '');
    const lower = msg.toLowerCase();

    if (status === 429 || code.includes('rate_limit') || lower.includes('rate limit') || lower.includes('too many requests')) {
      return 'Email rate limit exceeded (HTTP 429). Please wait before requesting another email, or sign in directly using Email & Password.';
    }
    if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
      return 'Incorrect email or password. Verify your credentials or use Forgot Password.';
    }
    if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
      return 'Your Supabase Auth email is not confirmed yet. Confirm the user in Supabase Authentication → Users.';
    }
    if (code === 'otp_expired' || lower.includes('expired') || lower.includes('invalid refresh token')) {
      return 'Your sign-in session or verification link has expired. Please sign in again.';
    }
    if (isMissingRpcError(err) || isMissingSchemaError(err)) {
      return 'Database migration required: an administrator RPC function or database column is missing. Run supabase/migrations/202612020001_vyoma_schema.sql and 202612020002_vyoma_cms_upgrade.sql in the Supabase SQL Editor.';
    }
    if (code === '42501' || lower.includes('permission denied') || lower.includes('rls')) {
      return 'Database permission error while verifying administrator authorization. Ensure the SQL migration and admin_users policies are active.';
    }
    if (lower.includes('signups not allowed') || lower.includes('user not found')) {
      return 'Access restricted: Only pre-authorized administrator accounts can sign in.';
    }
    return msg || fallbackMsg;
  }

  async function signInAdminWithPassword(email, password) {
    const sb = requireClient();
    const cleanEmail = sanitizeEmail(email);
    const pwd = String(password || '');
    if (!cleanEmail) throw new Error('Please enter a valid administrator email address.');
    if (pwd.length < 1) throw new Error('Please enter your administrator password.');

    const { error } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password: pwd
    });
    if (error) throw new Error(formatAdminAuthError(error, 'Invalid email or password.'));

    const check = await verifyActiveAdminSession({ syncSignIn: false });
    if (!check.authorized) {
      throw new Error(
        check.errorMessage ||
        'Access denied. This account is not an active administrator in admin_users.'
      );
    }
    return check;
  }

  async function sendAdminPasswordReset(email) {
    const sb = requireClient();
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) throw new Error('Please enter a valid administrator email address.');

    const redirectTo = getAdminRedirectUrl();
    const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo
    });
    if (error) throw new Error(formatAdminAuthError(error, 'Could not send password recovery email.'));
    return true;
  }

  async function updateAdminPassword(newPassword) {
    const sb = requireClient();
    const pwd = String(newPassword || '');
    if (pwd.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    const { data, error } = await sb.auth.updateUser({ password: pwd });
    if (error) throw new Error(formatAdminAuthError(error, 'Unable to update administrator password.'));
    return data;
  }

  async function sendAdminLoginLink(email) {
    const sb = requireClient();
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) throw new Error('Please enter a valid administrator email address.');

    const emailRedirectTo = getAdminRedirectUrl();
    const { error } = await sb.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: false,
        emailRedirectTo
      }
    });
    if (error) throw new Error(formatAdminAuthError(error, 'Unable to send login link right now.'));
    return true;
  }

  async function verifyAdminEmailOtp(email, token) {
    const sb = requireClient();
    const cleanEmail = sanitizeEmail(email);
    const cleanToken = String(token || '').trim();
    if (!cleanEmail || !cleanToken) throw new Error('Email and verification code are required.');
    const { data, error } = await sb.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'email'
    });
    if (error) throw new Error(formatAdminAuthError(error, 'Invalid or expired OTP code.'));
    return data;
  }

  async function verifyActiveAdminSession({ syncSignIn = false } = {}) {
    if (!client) return { authorized: false, reason: 'unconfigured', admin: null, session: null };

    let sessionData;
    try {
      const res = await client.auth.getSession();
      if (res.error) {
        return {
          authorized: false,
          reason: 'expired_session',
          errorMessage: formatAdminAuthError(res.error),
          admin: null,
          session: null
        };
      }
      sessionData = res.data;
    } catch (err) {
      return {
        authorized: false,
        reason: 'expired_session',
        errorMessage: formatAdminAuthError(err, 'Unable to read administrator session.'),
        admin: null,
        session: null
      };
    }

    if (!sessionData?.session) {
      return { authorized: false, reason: 'no_session', admin: null, session: null };
    }

    // Revalidate JWT against Supabase Auth server so revoked/expired sessions fail safely
    let userCheck;
    try {
      const res = await client.auth.getUser();
      if (res.error || !res.data?.user) {
        await safeSignOut();
        return {
          authorized: false,
          reason: 'expired_session',
          errorMessage: 'Your administrator session has expired. Please sign in again.',
          admin: null,
          session: null
        };
      }
      userCheck = res.data;
    } catch (_) {
      await safeSignOut();
      return {
        authorized: false,
        reason: 'expired_session',
        errorMessage: 'Your administrator session could not be validated. Please sign in again.',
        admin: null,
        session: null
      };
    }

    // Verify administrator profile, active status, and assigned role via SECURITY DEFINER RPC
    let rows;
    try {
      const { data, error: rpcErr } = await client.rpc('get_my_admin_profile');
      if (rpcErr) {
        await safeSignOut();
        const needsMigration = isMissingRpcError(rpcErr) || isMissingSchemaError(rpcErr);
        return {
          authorized: false,
          reason: needsMigration ? 'migration_required' : 'db_error',
          errorMessage: formatAdminAuthError(rpcErr),
          admin: null,
          session: null
        };
      }
      rows = data;
    } catch (err) {
      await safeSignOut();
      const needsMigration = isMissingRpcError(err) || isMissingSchemaError(err);
      return {
        authorized: false,
        reason: needsMigration ? 'migration_required' : 'db_error',
        errorMessage: formatAdminAuthError(err, 'Failed to verify administrator profile.'),
        admin: null,
        session: null
      };
    }

    const adminRow = Array.isArray(rows) ? rows[0] : rows;
    if (!adminRow || adminRow.user_id !== userCheck.user.id) {
      await safeSignOut();
      return {
        authorized: false,
        reason: 'unauthorized',
        errorMessage: 'Access denied. This account is not listed as an administrator in admin_users. Unauthorized sessions are signed out automatically.',
        admin: null,
        session: null
      };
    }

    if (adminRow.is_active !== true) {
      await safeSignOut();
      return {
        authorized: false,
        reason: 'inactive',
        errorMessage: 'Access denied. This administrator account is currently disabled. Contact a Super Administrator.',
        admin: null,
        session: null
      };
    }

    if (!['administrator', 'super_administrator'].includes(adminRow.role)) {
      await safeSignOut();
      return {
        authorized: false,
        reason: 'unauthorized',
        errorMessage: 'Access denied. No valid administrator role is assigned to this account.',
        admin: null,
        session: null
      };
    }

    // Non-blocking optional last sign-in sync (only triggered explicitly, never blocking login)
    if (syncSignIn) {
      void syncLastSignInSafely();
    }

    return {
      authorized: true,
      reason: 'ok',
      admin: adminRow,
      session: sessionData.session
    };
  }

  async function signOutAdmin() {
    if (!client) return;
    await client.auth.signOut();
  }

  async function invokeCreateAdminUser(payload) {
    const sb = requireClient();
    const { data: sessionData } = await sb.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new Error('Your administrator session has expired. Please sign in again.');
    }

    let res;
    try {
      res = await fetch(`${SUPABASE_URL}/functions/v1/create-admin-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
      });
    } catch (err) {
      throw new Error('Cannot reach create-admin-user. Deploy the exact Edge Function name in Supabase and check its OPTIONS/CORS response.');
    }

    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body?.error || (res.status === 404 ? 'Deploy the create-admin-user Edge Function in Supabase.' : `Provisioning request failed (${res.status}).`));
      err.status = res.status;
      err.code = body?.error_code || '';
      err.details = body;
      throw err;
    }
    return body;
  }

  /* ------------------------------------------------------------------------
     Admin Storage Upload (with Compression + Real Progress) & Media Reference Checks
     ------------------------------------------------------------------------ */
  async function uploadStorageImage(bucket, rawFile, folder = 'uploads', onProgress = null) {
    const sb = requireClient();
    const file = await compressImageIfNeeded(rawFile);
    const ext = validateImageFile(file);
    const objectPath = buildUniqueFilename(ext, folder);

    if (typeof onProgress === 'function') {
      const { data: sessionData } = await sb.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (token) {
        try {
          await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`, true);
            xhr.setRequestHeader('apikey', SUPABASE_KEY);
            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            xhr.setRequestHeader('x-upsert', 'false');
            xhr.setRequestHeader('cache-control', '3600');
            xhr.setRequestHeader('Content-Type', file.type);
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable) {
                onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                onProgress(100);
                resolve();
              } else {
                let errMsg = `Upload failed (${xhr.status})`;
                try {
                  const j = JSON.parse(xhr.responseText);
                  if (j?.message || j?.error) errMsg = j.message || j.error;
                } catch (_) {}
                reject(new Error(errMsg));
              }
            };
            xhr.onerror = () => reject(new Error('Network error during file upload.'));
            xhr.send(file);
          });
          return objectPath;
        } catch (xhrErr) {
          throw xhrErr;
        }
      }
    }

    const { data, error } = await sb.storage.from(bucket).upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type
    });
    if (error) throw error;
    if (typeof onProgress === 'function') onProgress(100);
    return data.path;
  }

  async function deleteStorageImage(bucket, pathOrUrl) {
    const sb = requireClient();
    let objectPath = String(pathOrUrl || '').trim();
    if (!objectPath) return;
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = objectPath.indexOf(marker);
    if (idx >= 0) {
      objectPath = objectPath.slice(idx + marker.length);
    }
    if (/^https?:\/\//i.test(objectPath) || objectPath.startsWith('assets/')) return;
    const { error } = await sb.storage.from(bucket).remove([objectPath]);
    if (error) throw error;
  }

  async function checkMediaUsageCount(target) {
    const sb = requireClient();
    const clean = String(target || '').trim();
    if (!clean) return 0;

    try {
      const { data, error } = await sb.rpc('get_media_usage_count', { p_target: clean });
      if (!error && typeof data === 'number') return data;
    } catch (_) {}

    const [tmRes, evRes, galRes] = await Promise.all([
      sb.from('team_members').select('*'),
      sb.from('events').select('*'),
      sb.from('event_gallery').select('*')
    ]);
    let count = 0;
    (tmRes.data || []).forEach((r) => { if (r.photo_path === clean || r.photo_url === clean) count++; });
    (evRes.data || []).forEach((r) => { if (r.cover_image_path === clean || r.cover_image_url === clean) count++; });
    (galRes.data || []).forEach((r) => { if (r.image_path === clean || r.image_url === clean) count++; });
    return count;
  }

  window.VyomaSupabase = {
    hasConfig: hasValidKey,
    sdkLoaded: Boolean(window.supabase && typeof window.supabase.createClient === 'function'),
    isConfigured: hasValidKey && Boolean(client),
    url: SUPABASE_URL,
    client,
    requireClient,
    escapeHtml,
    sanitizeUrl,
    sanitizeEmail,
    getMediaUrl,
    splitLegacyMediaList,
    resolveRecordImage,
    resolveEventGalleryItems,
    normalizeExternalImageUrl,
    probeExternalImage,
    validateImageFile,
    compressImageIfNeeded,
    fetchPublicSiteSettings,
    fetchPublishedTeamMembers,
    fetchPublishedEventsWithGallery,
    submitParticipantRegistration,
    trackParticipantRegistration,
    updateRegistrationStatus,
    REGISTRATION_STATUS_META,
    submitContactInquiry,
    formatAdminAuthError,
    signInAdminWithPassword,
    sendAdminPasswordReset,
    updateAdminPassword,
    sendAdminLoginLink,
    verifyAdminEmailOtp,
    verifyActiveAdminSession,
    syncLastSignInSafely,
    signOutAdmin,
    isMissingRpcError,
    isMissingSchemaError,
    invokeCreateAdminUser,
    uploadStorageImage,
    deleteStorageImage,
    checkMediaUsageCount
  };
})();
