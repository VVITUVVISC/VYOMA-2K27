(() => {
  'use strict';

  const THEME_KEY = 'vyoma2k26_theme';
  let currentAdmin = null;
  let activeView = 'overview';

  const gateEl = document.getElementById('adminGate');
  const gateTitle = document.getElementById('gateTitle');
  const gateMessage = document.getElementById('gateMessage');
  const gateActions = document.getElementById('gateActions');
  const workspaceEl = document.getElementById('adminWorkspace');
  const sidebarEl = document.getElementById('adminSidebar');
  const navEl = document.getElementById('adminNav');
  const navAdminsBtn = document.getElementById('navAdminsBtn');
  const viewHeading = document.getElementById('adminViewHeading');
  const viewContainer = document.getElementById('adminViewContainer');
  const roleBadgeEl = document.getElementById('adminRoleBadge');
  const accountEmailEl = document.getElementById('adminAccountEmail');
  const themeBtn = document.getElementById('adminThemeBtn');
  const logoutBtn = document.getElementById('adminLogoutBtn');
  const sidebarToggleBtn = document.getElementById('adminSidebarToggle');

  const modalEl = document.getElementById('adminModal');
  const modalTitleEl = document.getElementById('adminModalTitle');
  const modalBodyEl = document.getElementById('adminModalBody');
  const modalCloseBtn = document.getElementById('adminModalClose');

  const esc = (v) => (window.VyomaSupabase ? window.VyomaSupabase.escapeHtml(v) : String(v ?? ''));

  function syncThemeUi() {
    const isLight = document.documentElement.dataset.theme === 'light';
    if (themeBtn) themeBtn.textContent = isLight ? 'Theme: Light' : 'Theme: Dark';
  }

  if (themeBtn) {
    syncThemeUi();
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
      syncThemeUi();
    });
  }

  if (sidebarToggleBtn && sidebarEl) {
    sidebarToggleBtn.addEventListener('click', () => sidebarEl.classList.toggle('is-open'));
  }

  const toastStackEl = document.getElementById('adminToastStack');
  let modalDirty = false;
  let cmsActiveTab = 'journey';
  let cmsMilestoneFilter = 'all';

  function showToast(type, message, durationMs = 4600) {
    if (!toastStackEl || !message) return;
    const toast = document.createElement('div');
    toast.className = `admin-toast admin-toast--${type === 'error' ? 'error' : type === 'info' ? 'info' : 'success'}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `<span>${esc(message)}</span><button type="button" aria-label="Dismiss notification" style="background:transparent;border:none;color:inherit;cursor:pointer;font-size:15px;line-height:1;">&times;</button>`;
    const remove = () => { if (toast.parentNode) toast.remove(); };
    toast.querySelector('button')?.addEventListener('click', remove);
    toastStackEl.appendChild(toast);
    if (durationMs > 0) window.setTimeout(remove, durationMs);
  }

  function renderSkeleton(rows = 4) {
    return Array.from({ length: rows }, (_, i) =>
      `<div class="admin-skeleton" style="width:${i === 0 ? '48%' : i % 2 === 0 ? '92%' : '100%'};"></div>`
    ).join('');
  }

  function setModalDirty(flag = true) {
    modalDirty = Boolean(flag);
  }

  function openModal(title, htmlContent, onMount, { trackDirty = false } = {}) {
    modalDirty = false;
    modalTitleEl.textContent = title;
    modalBodyEl.innerHTML = htmlContent;
    modalEl.hidden = false;
    if (trackDirty) {
      const markDirty = (e) => {
        if (e.target && (e.target.matches('input, textarea, select') || e.target.closest('input, textarea, select'))) {
          modalDirty = true;
        }
      };
      modalBodyEl.addEventListener('input', markDirty);
      modalBodyEl.addEventListener('change', markDirty);
    }
    if (typeof onMount === 'function') onMount(modalBodyEl);
  }

  function closeModal(force = false) {
    if (modalDirty && !force) {
      const ok = window.confirm('You have unsaved changes in this dialog. Discard changes and close?');
      if (!ok) return;
    }
    modalDirty = false;
    modalEl.hidden = true;
    modalBodyEl.innerHTML = '';
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', () => closeModal(false));
  if (modalEl) {
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeModal(false);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalEl.hidden) closeModal(false);
  });

  async function saveCmsRecord(table, operation, payload, matchCol, matchVal) {
    const sb = window.VyomaSupabase.requireClient();
    const run = async (data) => {
      if (operation === 'insert') {
        return sb.from(table).insert(data).select().single();
      }
      if (operation === 'update') {
        return sb.from(table).update(data).eq(matchCol, matchVal).select().single();
      }
      return sb.from(table).upsert(data, { onConflict: matchCol });
    };

    const res = await run(payload);
    if (res.error && ['PGRST204', '42703'].includes(res.error.code)) {
      const errText = String(res.error.message || res.error.details || '');
      if (Object.prototype.hasOwnProperty.call(payload, 'slot_role') && errText.includes('slot_role')) {
        const stripped = { ...payload };
        delete stripped.slot_role;
        const retryRes = await run(stripped);
        if (retryRes.error) throw retryRes.error;
        return retryRes;
      }
      throw new Error('CMS database upgrade required: run migration 202612020002_vyoma_cms_upgrade.sql. No changes were saved.');
    }
    if (res.error) throw res.error;
    return res;
  }

  function confirmAction(title, message, onConfirm) {
    openModal(
      title,
      `
      <p style="margin-bottom: 18px;">${esc(message)}</p>
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="pill" type="button" id="confirmCancelBtn">Cancel</button>
        <button class="pill primary" type="button" id="confirmProceedBtn" style="background: #DC2626; color: #fff; border-color: #DC2626;">Confirm Delete</button>
      </div>
      `,
      (root) => {
        root.querySelector('#confirmCancelBtn').addEventListener('click', closeModal);
        root.querySelector('#confirmProceedBtn').addEventListener('click', async (ev) => {
          ev.currentTarget.disabled = true;
          ev.currentTarget.textContent = 'Processing…';
          try {
            await onConfirm();
            closeModal();
          } catch (err) {
            alert(err?.message || 'Action failed.');
            ev.currentTarget.disabled = false;
            ev.currentTarget.textContent = 'Confirm Delete';
          }
        });
      }
    );
  }

  async function bootAdmin() {
    const sb = window.VyomaSupabase;
    if (!sb || !sb.isConfigured) {
      gateTitle.textContent = 'Supabase Configuration Required';
      gateMessage.textContent = 'Add your project SUPABASE_PUBLISHABLE_KEY (or legacy anon key) in supabase-config.js to unlock administrator authentication.';
      gateActions.hidden = false;
      return;
    }

    try {
      const check = await sb.verifyActiveAdminSession({ syncSignIn: false });
      if (!check.authorized) {
        if (check.reason === 'unauthorized' || check.reason === 'inactive') {
          gateTitle.textContent = 'Access Denied';
          gateMessage.textContent = check.errorMessage || 'This account is not listed as an active administrator in admin_users. Unauthorized sessions are signed out automatically.';
        } else if (check.reason === 'migration_required') {
          gateTitle.textContent = 'Database Migration Required';
          gateMessage.textContent = check.errorMessage || 'Run the required SQL migrations in Supabase SQL Editor before opening the dashboard.';
        } else if (check.reason === 'db_error') {
          gateTitle.textContent = 'Database Permission Error';
          gateMessage.textContent = check.errorMessage || 'Unable to verify administrator privileges due to database permission settings.';
        } else if (check.reason === 'expired_session') {
          gateTitle.textContent = 'Session Expired';
          gateMessage.textContent = check.errorMessage || 'Your administrator session has expired. Please sign in again.';
        } else {
          gateTitle.textContent = 'Administrator Sign In Required';
          gateMessage.textContent = 'Please sign in with an authorized administrator email and password to continue.';
        }
        gateActions.hidden = false;
        return;
      }

      currentAdmin = check.admin;
      gateEl.hidden = true;
      workspaceEl.hidden = false;

      if (roleBadgeEl) roleBadgeEl.textContent = currentAdmin.role.replace('_', ' ').toUpperCase();
      if (accountEmailEl) accountEmailEl.textContent = currentAdmin.email || check.session.user.email || '';
      if (navAdminsBtn) navAdminsBtn.hidden = currentAdmin.role !== 'super_administrator';

      // Perform optional last-sign-in sync cleanly without blocking dashboard rendering
      void sb.syncLastSignInSafely();

      renderView('overview');
    } catch (err) {
      gateTitle.textContent = 'Authorization Check Failed';
      gateMessage.textContent = err?.message || 'Could not validate administrator permissions.';
      gateActions.hidden = false;
    }
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (window.VyomaSupabase) await window.VyomaSupabase.signOutAdmin();
      window.location.replace('admin-login.html');
    });
  }

  const VIEW_TITLES = {
    overview: 'Overview',
    registrations: 'Participant Registrations',
    team: 'Events & Team CMS',
    events: 'Events & Team CMS',
    gallery: 'Events & Team CMS',
    messages: 'Contact Messages',
    settings: 'Website Settings',
    admins: 'Administrator Management',
    audit: 'Audit Logs'
  };

  if (navEl) {
    navEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-view]');
      if (!btn) return;
      const view = btn.dataset.view;
      if (view === 'admins' && currentAdmin?.role !== 'super_administrator') return;
      sidebarEl.classList.remove('is-open');
      renderView(view);
    });
  }

  async function renderView(view) {
    activeView = view;
    if (viewHeading) viewHeading.textContent = VIEW_TITLES[view] || 'Dashboard';
    const navTarget = (view === 'team' || view === 'gallery') ? 'events' : view;
    document.querySelectorAll('#adminNav [data-view]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.view === navTarget);
    });
    viewContainer.innerHTML = `<div class="admin-panel"><div style="display:flex;flex-direction:column;gap:12px;">${renderSkeleton(4)}</div></div>`;

    try {
      if (view === 'overview') await renderOverview();
      else if (view === 'registrations') await renderRegistrations();
      else if (view === 'team') await renderEventsCmsHub('office_bearers');
      else if (view === 'events') await renderEventsCmsHub(cmsActiveTab || 'journey');
      else if (view === 'gallery') await renderEventsCmsHub('media_library');
      else if (view === 'messages') await renderMessagesManager();
      else if (view === 'settings') await renderSettingsManager();
      else if (view === 'admins') await renderAdminManagement();
      else if (view === 'audit') await renderAuditLogs();
    } catch (err) {
      viewContainer.innerHTML = `<div class="admin-panel"><div class="reg-alert reg-alert--error">${esc(err?.message || 'Error loading view.')}</div></div>`;
    }
  }

  /* ------------------------------------------------------------------------
     1. Overview (Real Database Stats Only)
     ------------------------------------------------------------------------ */
  async function renderOverview() {
    const sb = window.VyomaSupabase.requireClient();
    const [regRes, teamRes, evRes] = await Promise.all([
      sb.from('registrations').select('id, registration_number, participant_name, selected_track, selected_challenge, team_size, registration_status, created_at').order('created_at', { ascending: false }),
      sb.from('team_members').select('id, is_published'),
      sb.from('events').select('id, is_published')
    ]);
    if (regRes.error) throw regRes.error;

    const regs = regRes.data || [];
    const totalRegs = regs.length;
    const totalParticipants = regs.reduce((sum, r) => sum + Number(r.team_size || 1), 0);
    const individualCount = regs.filter((r) => Number(r.team_size) === 1).length;
    const teamCount = regs.filter((r) => Number(r.team_size) > 1).length;
    const publishedTeam = (teamRes.data || []).filter((m) => m.is_published).length;
    const publishedEvents = (evRes.data || []).filter((e) => e.is_published).length;

    const byTrack = countBy(regs, (r) => r.selected_track);
    const byChallenge = countBy(regs, (r) => r.selected_challenge);
    const byStatus = countBy(regs, (r) => r.registration_status);

    viewContainer.innerHTML = `
      <div class="admin-kpi-grid">
        <div class="admin-kpi"><small>Total Registrations</small><b>${totalRegs}</b></div>
        <div class="admin-kpi"><small>Total Participants</small><b>${totalParticipants}</b></div>
        <div class="admin-kpi"><small>Individual / Team</small><b>${individualCount} / ${teamCount}</b></div>
        <div class="admin-kpi"><small>Published Team</small><b>${publishedTeam}</b></div>
        <div class="admin-kpi"><small>Published Events</small><b>${publishedEvents}</b></div>
      </div>

      <div class="split">
        <section class="admin-panel">
          <div class="admin-panel__head"><h3>Registrations by Track &amp; Status</h3></div>
          ${totalRegs === 0 ? '<div class="admin-empty">No participant registrations yet.</div>' : renderBars(byTrack, totalRegs)}
          <div style="height: 16px;"></div>
          ${totalRegs === 0 ? '' : renderBars(byStatus, totalRegs)}
        </section>

        <section class="admin-panel">
          <div class="admin-panel__head"><h3>Registrations by Challenge</h3></div>
          ${totalRegs === 0 ? '<div class="admin-empty">No challenge distribution data yet.</div>' : renderBars(byChallenge, totalRegs)}
        </section>
      </div>

      <section class="admin-panel">
        <div class="admin-panel__head">
          <h3>Recent Registrations</h3>
          <button class="admin-btn-sm" type="button" id="ovGoRegBtn">Manage All ↗</button>
        </div>
        ${
          regs.length === 0
            ? '<div class="admin-empty">No recent registrations found in database.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Ref #</th><th>Lead</th><th>Track</th><th>Challenge</th><th>Size</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>${regs.slice(0, 8).map((r) => `
                  <tr>
                    <td><code>${esc(r.registration_number)}</code></td>
                    <td>${esc(r.participant_name)}</td>
                    <td>${esc(r.selected_track)}</td>
                    <td>${esc(r.selected_challenge)}</td>
                    <td>${r.team_size}</td>
                    <td><span class="admin-badge admin-badge--${esc(r.registration_status)}">${esc((r.registration_status === 'confirmed' ? 'approved' : r.registration_status || 'pending').replace('_', ' '))}</span></td>
                    <td>${new Date(r.created_at).toLocaleDateString()}</td>
                  </tr>`).join('')}
                </tbody></table></div>`
        }
      </section>
    `;
    const goBtn = document.getElementById('ovGoRegBtn');
    if (goBtn) goBtn.addEventListener('click', () => renderView('registrations'));
  }

  function countBy(items, keyFn) {
    const map = new Map();
    items.forEach((item) => {
      const k = keyFn(item) || 'Unspecified';
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()];
  }

  function renderBars(entries, total) {
    return `<div class="admin-bars">${entries
      .map(([label, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return `<div class="admin-bar-row"><span>${esc(label)}</span><div class="admin-bar-track"><div class="admin-bar-fill" style="width:${pct}%"></div></div><strong>${count}</strong></div>`;
      })
      .join('')}</div>`;
  }

  /* ------------------------------------------------------------------------
     2. Participant Registrations Management (Server Filter, Pagination, CSV)
     ------------------------------------------------------------------------ */
  const regFilterState = { q: '', college: '', track: '', challenge: '', status: '', page: 0 };

  async function renderRegistrations() {
    const PAGE_SIZE = 15;
    const sb = window.VyomaSupabase.requireClient();

    let query = sb
      .from('registrations')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (regFilterState.track) query = query.eq('selected_track', regFilterState.track);
    if (regFilterState.status) {
      if (regFilterState.status === 'approved') {
        query = query.in('registration_status', ['approved', 'confirmed']);
      } else {
        query = query.eq('registration_status', regFilterState.status);
      }
    }
    if (regFilterState.challenge) query = query.ilike('selected_challenge', `%${regFilterState.challenge}%`);
    if (regFilterState.college) query = query.ilike('college_name', `%${regFilterState.college}%`);
    if (regFilterState.q) {
      const safeQ = regFilterState.q.replace(/[%_,()]/g, '');
      query = query.or(
        `participant_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,registration_number.ilike.%${safeQ}%,team_name.ilike.%${safeQ}%`
      );
    }

    const from = regFilterState.page * PAGE_SIZE;
    const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data || [];
    const totalCount = count || 0;

    const statusOptions = [
      { value: 'pending', label: 'Pending' },
      { value: 'under_review', label: 'Under Review' },
      { value: 'approved', label: 'Approved' },
      { value: 'waitlisted', label: 'Waitlisted' },
      { value: 'rejected', label: 'Rejected' },
      { value: 'cancelled', label: 'Cancelled' }
    ];

    const normRegStatus = (st) => (st === 'confirmed' ? 'approved' : (st || 'pending'));

    viewContainer.innerHTML = `
      <section class="admin-panel">
        <div class="admin-panel__head">
          <h3>Participant Registrations (${totalCount})</h3>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <a class="admin-btn-sm" href="track-registration.html" target="_blank" rel="noopener">Open Tracking Page ↗</a>
            <button class="pill primary" type="button" id="exportCsvBtn">Export CSV ↗</button>
          </div>
        </div>
        <div class="admin-toolbar">
          <input class="reg-input" id="fRegQ" placeholder="Search ID, team, lead, email" value="${esc(regFilterState.q)}">
          <input class="reg-input" id="fRegCollege" placeholder="Filter college" value="${esc(regFilterState.college)}">
          <input class="reg-input" id="fRegChallenge" placeholder="Filter challenge" value="${esc(regFilterState.challenge)}">
          <select class="reg-input" id="fRegTrack">
            <option value="">All Tracks</option>
            <option value="Dune to Dawn" ${regFilterState.track === 'Dune to Dawn' ? 'selected' : ''}>Dune to Dawn</option>
            <option value="Alchemy" ${regFilterState.track === 'Alchemy' ? 'selected' : ''}>Alchemy</option>
          </select>
          <select class="reg-input" id="fRegStatus">
            <option value="">All Statuses</option>
            ${statusOptions.map((o) => `<option value="${o.value}" ${regFilterState.status === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
          <button class="admin-btn-sm" type="button" id="applyRegFiltersBtn">Apply</button>
          <button class="admin-btn-sm" type="button" id="resetRegFiltersBtn">Reset</button>
        </div>

        ${
          rows.length === 0
            ? '<div class="admin-empty">No registrations match your filter criteria.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Reference</th><th>Lead Name</th><th>College</th><th>Track / Challenge</th><th>Size</th><th>Status &amp; Updated</th><th>Actions</th></tr></thead>
                <tbody>
                  ${rows.map((r) => {
                    const st = normRegStatus(r.registration_status);
                    const updatedAt = r.status_updated_at || r.updated_at || r.created_at;
                    return `
                    <tr>
                      <td><code>${esc(r.registration_number)}</code></td>
                      <td><strong>${esc(r.participant_name)}</strong><br><small style="color:var(--text-secondary)">${esc(r.email)}</small></td>
                      <td>${esc(r.college_name)}<br><small style="color:var(--text-secondary)">${esc(r.department)} · ${esc(r.academic_year)}</small></td>
                      <td>${esc(r.selected_track)}<br><small style="color:var(--text-secondary)">${esc(r.selected_challenge)}</small></td>
                      <td>${r.team_size}${r.team_name ? `<br><small>${esc(r.team_name)}</small>` : ''}</td>
                      <td>
                        <div style="display:grid; gap:6px;">
                          <span class="admin-badge admin-badge--${esc(st)}">${esc(st.replace('_', ' '))}</span>
                          <select class="reg-input reg-status-select" data-id="${esc(r.id)}" style="padding:5px 8px; font-size:12px;">
                            ${statusOptions.map((o) => `<option value="${o.value}" ${st === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                          </select>
                          <small style="color:var(--text-secondary)">Updated: ${new Date(updatedAt).toLocaleString()}</small>
                        </div>
                      </td>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-view-reg="${esc(r.id)}">Review / Remarks</button>
                          <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-del-reg="${esc(r.id)}" data-ref="${esc(r.registration_number)}">Delete</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody></table></div>`
        }

        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px;">
          <small style="color:var(--text-secondary)">Page ${regFilterState.page + 1} · Showing ${rows.length} of ${totalCount}</small>
          <div class="admin-actions-row">
            <button class="admin-btn-sm" type="button" id="regPrevPage" ${regFilterState.page === 0 ? 'disabled' : ''}>← Prev</button>
            <button class="admin-btn-sm" type="button" id="regNextPage" ${(from + PAGE_SIZE) >= totalCount ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
      </section>
    `;

    document.getElementById('applyRegFiltersBtn').addEventListener('click', () => {
      regFilterState.q = document.getElementById('fRegQ').value.trim();
      regFilterState.college = document.getElementById('fRegCollege').value.trim();
      regFilterState.challenge = document.getElementById('fRegChallenge').value.trim();
      regFilterState.track = document.getElementById('fRegTrack').value;
      regFilterState.status = document.getElementById('fRegStatus').value;
      regFilterState.page = 0;
      renderRegistrations();
    });

    document.getElementById('resetRegFiltersBtn').addEventListener('click', () => {
      Object.assign(regFilterState, { q: '', college: '', track: '', challenge: '', status: '', page: 0 });
      renderRegistrations();
    });

    document.getElementById('regPrevPage').addEventListener('click', () => {
      if (regFilterState.page > 0) { regFilterState.page--; renderRegistrations(); }
    });
    document.getElementById('regNextPage').addEventListener('click', () => {
      if ((from + PAGE_SIZE) < totalCount) { regFilterState.page++; renderRegistrations(); }
    });

    document.getElementById('exportCsvBtn').addEventListener('click', async () => {
      let csvQuery = sb.from('registrations').select('*').order('created_at', { ascending: false });
      if (regFilterState.track) csvQuery = csvQuery.eq('selected_track', regFilterState.track);
      if (regFilterState.status) {
        if (regFilterState.status === 'approved') {
          csvQuery = csvQuery.in('registration_status', ['approved', 'confirmed']);
        } else {
          csvQuery = csvQuery.eq('registration_status', regFilterState.status);
        }
      }
      if (regFilterState.challenge) csvQuery = csvQuery.ilike('selected_challenge', `%${regFilterState.challenge}%`);
      if (regFilterState.college) csvQuery = csvQuery.ilike('college_name', `%${regFilterState.college}%`);
      if (regFilterState.q) {
        const safeQ = regFilterState.q.replace(/[%_,()]/g, '');
        csvQuery = csvQuery.or(
          `participant_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,registration_number.ilike.%${safeQ}%,team_name.ilike.%${safeQ}%`
        );
      }
      const { data: allRows, error: csvErr } = await csvQuery.limit(2000);
      if (csvErr) return alert(csvErr.message);

      const cols = ['registration_number', 'participant_name', 'email', 'phone_number', 'college_name', 'department', 'academic_year', 'selected_track', 'selected_challenge', 'team_name', 'team_size', 'registration_status', 'public_remarks', 'status_updated_at', 'consent_at', 'created_at'];
      const csvLines = [cols.join(',')];
      (allRows || []).forEach((row) => {
        csvLines.push(cols.map((c) => `"${String(row[c] ?? '').replace(/"/g, '""')}"`).join(','));
      });
      const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vyoma-2k27-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

    viewContainer.querySelectorAll('.reg-status-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const reg = rows.find((x) => x.id === sel.dataset.id);
        try {
          await window.VyomaSupabase.updateRegistrationStatus({
            registration_id: sel.dataset.id,
            new_status: sel.value,
            public_remarks: reg?.public_remarks || '',
            internal_remarks: reg?.internal_remarks || ''
          });
          showToast('success', `Updated ${reg?.registration_number || 'registration'} status to ${sel.value.replace('_', ' ')}.`);
          await renderRegistrations();
        } catch (uErr) {
          showToast('error', uErr?.message || 'Status update failed.');
          renderRegistrations();
        }
      });
    });

    viewContainer.querySelectorAll('[data-view-reg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const reg = rows.find((x) => x.id === btn.dataset.viewReg);
        if (!reg) return;
        const [memRes, histRes] = await Promise.all([
          sb.from('registration_members').select('*').eq('registration_id', reg.id).order('member_role'),
          sb.from('registration_status_history').select('*').eq('registration_id', reg.id).order('changed_at', { ascending: false }).limit(20)
        ]);
        const members = memRes.data || [];
        const history = histRes.error ? [] : (histRes.data || []);
        const currentNorm = normRegStatus(reg.registration_status);
        openModal(
          `Registration · ${reg.registration_number}`,
          `
          <div class="reg-summary-list" style="max-width:100%; margin:0 0 18px;">
            <div><span>Lead</span><strong>${esc(reg.participant_name)}</strong></div>
            <div><span>Email</span><strong>${esc(reg.email)}</strong></div>
            <div><span>Phone</span><strong>${esc(reg.phone_number)}</strong></div>
            <div><span>College</span><strong>${esc(reg.college_name)}</strong></div>
            <div><span>Department &amp; Year</span><strong>${esc(reg.department)} · ${esc(reg.academic_year)}</strong></div>
            <div><span>Track</span><strong>${esc(reg.selected_track)}</strong></div>
            <div><span>Challenge</span><strong>${esc(reg.selected_challenge)}</strong></div>
            <div><span>Team Name</span><strong>${esc(reg.team_name || '—')}</strong></div>
            <div><span>Status Updated</span><strong>${new Date(reg.status_updated_at || reg.updated_at || reg.created_at).toLocaleString()}</strong></div>
            <div><span>Consent Logged</span><strong>${new Date(reg.consent_at).toLocaleString()}</strong></div>
          </div>

          <div style="margin: -6px 0 14px; display:flex; justify-content:flex-end;">
            <a class="admin-btn-sm" href="track-registration.html?id=${encodeURIComponent(reg.registration_number)}" target="_blank" rel="noopener">View Public Status Page ↗</a>
          </div>

          <form id="regReviewForm" style="display:grid; gap:12px; padding:14px; border:1px solid var(--border-metallic); border-radius:14px; margin-bottom:18px;">
            <strong>Update Status &amp; Remarks</strong>
            <div class="reg-field">
              <label for="rrStatusSelect">Registration Status</label>
              <select class="reg-input" id="rrStatusSelect">
                ${statusOptions.map((o) => `<option value="${o.value}" ${currentNorm === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
              </select>
            </div>
            <div class="reg-field">
              <label for="rrPublicRemarks">Public Administrator Remarks (Visible on Track Registration page)</label>
              <textarea class="reg-input" id="rrPublicRemarks" rows="2" maxlength="600" placeholder="Optional instructions or review feedback visible to the team">${esc(reg.public_remarks || '')}</textarea>
            </div>
            <div class="reg-field">
              <label for="rrInternalRemarks">Private Internal Remarks (Administrators only — never shown publicly)</label>
              <textarea class="reg-input" id="rrInternalRemarks" rows="2" maxlength="1000" placeholder="Internal jury/coordinator notes">${esc(reg.internal_remarks || '')}</textarea>
            </div>
            <div class="admin-modal__actions">
              <button class="pill" type="button" id="rrCloseBtn">Close</button>
              <button class="pill primary" type="submit" id="rrSaveBtn">Save Status &amp; Remarks</button>
            </div>
          </form>

          <h4 style="margin: 0 0 10px;">Team Roster (${members.length})</h4>
          <div class="admin-table-wrap" style="margin-bottom: 18px;">
            <table class="admin-table">
              <thead><tr><th>Role</th><th>Name</th><th>Email</th><th>Phone</th><th>Dept / Year</th></tr></thead>
              <tbody>${members.map((m) => `<tr><td>${esc(m.member_role)}</td><td>${esc(m.full_name)}</td><td>${esc(m.email)}</td><td>${esc(m.phone_number || '—')}</td><td>${esc(m.department)} · ${esc(m.academic_year)}</td></tr>`).join('')}</tbody>
            </table>
          </div>

          <h4 style="margin: 0 0 10px;">Status Change History (${history.length})</h4>
          ${
            history.length === 0
              ? '<div class="admin-empty">No status transitions logged yet.</div>'
              : `<div class="admin-table-wrap"><table class="admin-table">
                  <thead><tr><th>Timestamp</th><th>Transition</th><th>Updated By</th><th>Public Remarks</th><th>Internal Remarks</th></tr></thead>
                  <tbody>${history.map((h) => `
                    <tr>
                      <td>${new Date(h.changed_at).toLocaleString()}</td>
                      <td>${esc(h.previous_status || '—')} → <strong>${esc(h.new_status)}</strong></td>
                      <td>${esc(h.changed_by_email || h.changed_by || 'System')}</td>
                      <td>${esc(h.public_remarks || '—')}</td>
                      <td>${esc(h.internal_remarks || '—')}</td>
                    </tr>`).join('')}
                  </tbody></table></div>`
          }
          `,
          (root) => {
            root.querySelector('#rrCloseBtn').addEventListener('click', () => closeModal(false));
            root.querySelector('#regReviewForm').addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const saveBtn = root.querySelector('#rrSaveBtn');
              saveBtn.disabled = true;
              saveBtn.textContent = 'Saving…';
              try {
                await window.VyomaSupabase.updateRegistrationStatus({
                  registration_id: reg.id,
                  new_status: root.querySelector('#rrStatusSelect').value,
                  public_remarks: root.querySelector('#rrPublicRemarks').value.trim(),
                  internal_remarks: root.querySelector('#rrInternalRemarks').value.trim()
                });
                showToast('success', `Saved status and remarks for ${reg.registration_number}.`);
                closeModal(true);
                await renderRegistrations();
              } catch (err) {
                showToast('error', err?.message || 'Could not update status.');
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save Status & Remarks';
              }
            });
          },
          { trackDirty: true }
        );
      });
    });

    viewContainer.querySelectorAll('[data-del-reg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        confirmAction(
          'Delete Registration',
          `Permanently remove registration ${btn.dataset.ref}? This deletes the registration and associated team roster.`,
          async () => {
            const { error: dErr } = await sb.from('registrations').delete().eq('id', btn.dataset.delReg);
            if (dErr) throw dErr;
            await renderRegistrations();
          }
        );
      });
    });
  }
  /* ------------------------------------------------------------------------
     3. Reusable Media Source Selector (Option A: Upload | Option B: URL)
     ------------------------------------------------------------------------ */
  function createImageSourceMarkup(prefix, { initialUrl = '', initialSource = 'upload', multiple = false, title = 'Photograph' } = {}) {
    const startExt = initialSource === 'external';
    return `
      <div class="cms-media-widget" data-widget="${esc(prefix)}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
          <label style="font-weight:700; font-size:13px;">${esc(title)}</label>
          <div class="cms-source-tabs" role="tablist">
            <button type="button" class="cms-source-tab ${!startExt ? 'is-active' : ''}" data-src-tab="upload">Option A: Upload Image</button>
            <button type="button" class="cms-source-tab ${startExt ? 'is-active' : ''}" data-src-tab="external">Option B: External URL</button>
          </div>
        </div>

        <div data-pane="upload" ${startExt ? 'hidden' : ''}>
          <div class="cms-dropzone" id="${esc(prefix)}Dropzone" tabindex="0">
            <p style="margin:0 0 6px; font-weight:600;">Drag &amp; drop ${multiple ? 'images' : 'an image'} here, or click to select</p>
            <small style="color:var(--text-secondary);">JPG, JPEG, PNG or WebP · Max 5 MB (auto-compressed if larger)</small>
            <input id="${esc(prefix)}FileInput" type="file" ${multiple ? 'multiple' : ''} accept="image/jpeg,image/png,image/webp,image/avif" style="margin-top:10px; max-width:100%;">
          </div>
          <div class="cms-progress" id="${esc(prefix)}ProgressWrap" hidden>
            <div class="cms-progress__bar" id="${esc(prefix)}ProgressBar"></div>
          </div>
          <small id="${esc(prefix)}ProgressText" style="display:block; margin-top:4px; color:var(--text-secondary);"></small>
        </div>

        <div data-pane="external" ${startExt ? '' : 'hidden'}>
          <div style="display:flex; gap:8px; align-items:center;">
            <input class="reg-input" id="${esc(prefix)}UrlInput" type="url" value="${esc(startExt ? initialUrl : '')}" placeholder="https://images.unsplash.com/... or public Google Drive file link">
            <button class="pill" type="button" id="${esc(prefix)}LoadUrlBtn" style="white-space:nowrap;">Load Preview</button>
          </div>
          <small id="${esc(prefix)}UrlNote" style="display:block; margin-top:5px; color:var(--text-secondary);">Must be a publicly accessible HTTPS image URL (not a private login page or Drive folder).</small>
        </div>

        <div id="${esc(prefix)}ErrorAlert" class="reg-alert reg-alert--error" style="margin-top:8px;" hidden></div>

        <div id="${esc(prefix)}PreviewBox" class="cms-img-preview" style="margin-top:10px;" ${initialUrl ? '' : 'hidden'}>
          <img id="${esc(prefix)}PreviewImg" src="${esc(initialUrl)}" alt="Preview">
          <div style="display:flex; justify-content:space-between; align-items:center; width:100%; padding:8px 10px; gap:8px;">
            <small id="${esc(prefix)}PreviewMeta" style="color:var(--text-secondary);">${initialUrl ? 'Current saved image' : ''}</small>
            <button type="button" class="admin-btn-sm admin-btn-sm--danger" id="${esc(prefix)}RemoveImgBtn">Remove Image</button>
          </div>
        </div>
      </div>
    `;
  }

  function bindImageSourceWidget(root, prefix, { initialUrl = '', initialSource = 'upload', onPreviewChange = null } = {}) {
    const widget = root.querySelector(`[data-widget="${prefix}"]`);
    const fileInput = root.querySelector(`#${prefix}FileInput`);
    const dropzone = root.querySelector(`#${prefix}Dropzone`);
    const progressWrap = root.querySelector(`#${prefix}ProgressWrap`);
    const progressBar = root.querySelector(`#${prefix}ProgressBar`);
    const progressText = root.querySelector(`#${prefix}ProgressText`);
    const urlInput = root.querySelector(`#${prefix}UrlInput`);
    const loadUrlBtn = root.querySelector(`#${prefix}LoadUrlBtn`);
    const urlNote = root.querySelector(`#${prefix}UrlNote`);
    const errAlert = root.querySelector(`#${prefix}ErrorAlert`);
    const previewBox = root.querySelector(`#${prefix}PreviewBox`);
    const previewImg = root.querySelector(`#${prefix}PreviewImg`);
    const previewMeta = root.querySelector(`#${prefix}PreviewMeta`);
    const removeBtn = root.querySelector(`#${prefix}RemoveImgBtn`);

    const state = {
      sourceType: initialSource === 'external' ? 'external' : 'upload',
      files: [],
      externalUrl: initialSource === 'external' ? initialUrl : '',
      externalVerified: Boolean(initialSource === 'external' && initialUrl),
      previewUrl: initialUrl || '',
      removed: false
    };

    const showErr = (msg) => {
      errAlert.textContent = msg;
      errAlert.hidden = !msg;
    };

    const notifyPreview = () => {
      if (typeof onPreviewChange === 'function') onPreviewChange(state.previewUrl, state);
    };

    widget.querySelectorAll('[data-src-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        state.sourceType = tabBtn.dataset.srcTab;
        widget.querySelectorAll('[data-src-tab]').forEach((b) => b.classList.toggle('is-active', b === tabBtn));
        widget.querySelectorAll('[data-pane]').forEach((pane) => {
          pane.hidden = pane.dataset.pane !== state.sourceType;
        });
        showErr('');
      });
    });

    const handleFiles = (fileList) => {
      showErr('');
      const selected = [...(fileList || [])];
      if (!selected.length) return;
      try {
        selected.forEach((f) => window.VyomaSupabase.validateImageFile(f));
        state.files = selected;
        state.removed = false;
        state.sourceType = 'upload';
        const objUrl = URL.createObjectURL(selected[0]);
        state.previewUrl = objUrl;
        previewImg.src = objUrl;
        previewBox.hidden = false;
        previewMeta.textContent = selected.length > 1
          ? `${selected.length} files staged (${selected.map((f) => f.name).slice(0, 2).join(', ')}…)`
          : `${selected[0].name} (${(selected[0].size / 1024).toFixed(0)} KB)`;
        setModalDirty(true);
        notifyPreview();
      } catch (err) {
        showErr(err.message);
        fileInput.value = '';
      }
    };

    fileInput.addEventListener('change', () => handleFiles(fileInput.files));
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
    });

    async function verifyExternalUrl(silent = false) {
      showErr('');
      const raw = urlInput.value.trim();
      if (!raw) {
        if (!silent) showErr('Enter an image URL first.');
        return null;
      }
      loadUrlBtn.disabled = true;
      loadUrlBtn.textContent = 'Checking…';
      try {
        const normalized = window.VyomaSupabase.normalizeExternalImageUrl(raw);
        if (normalized.note) urlNote.textContent = normalized.note;
        urlInput.value = normalized.url;
        const probe = await window.VyomaSupabase.probeExternalImage(normalized.url);
        state.sourceType = 'external';
        state.externalUrl = probe.url;
        state.externalVerified = true;
        state.previewUrl = probe.url;
        state.files = [];
        state.removed = false;
        previewImg.src = probe.url;
        previewBox.hidden = false;
        previewMeta.textContent = `External image loaded (${probe.width} × ${probe.height}px)`;
        setModalDirty(true);
        notifyPreview();
        return probe.url;
      } catch (err) {
        state.externalVerified = false;
        showErr(err.message);
        return null;
      } finally {
        loadUrlBtn.disabled = false;
        loadUrlBtn.textContent = 'Load Preview';
      }
    }

    loadUrlBtn.addEventListener('click', () => verifyExternalUrl(false));
    urlInput.addEventListener('change', () => {
      state.externalUrl = urlInput.value.trim();
      state.externalVerified = false;
    });

    removeBtn.addEventListener('click', () => {
      state.files = [];
      state.externalUrl = '';
      state.externalVerified = false;
      state.previewUrl = '';
      state.removed = true;
      fileInput.value = '';
      urlInput.value = '';
      previewImg.removeAttribute('src');
      previewBox.hidden = true;
      setModalDirty(true);
      notifyPreview();
    });

    return {
      getState: () => state,
      verifyExternalUrl,
      setProgress: (pct, label = '') => {
        progressWrap.hidden = pct === null;
        progressBar.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`;
        progressText.textContent = label;
      }
    };
  }

  /* ------------------------------------------------------------------------
     4. Events & Team CMS Hub (4 Integrated Tabs)
     ------------------------------------------------------------------------ */
  function parseMilestoneIndex(label = '') {
    const m = String(label).match(/^0?([1-9][0-9]?)\b/);
    return m ? `0${m[1]}`.slice(-2) : '';
  }

  async function renderEventsCmsHub(tab = 'journey') {
    cmsActiveTab = tab;
    const sb = window.VyomaSupabase.requireClient();
    const [evRes, galRes, teamRes] = await Promise.all([
      sb.from('events').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('event_gallery').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      sb.from('team_members').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true })
    ]);
    if (evRes.error) throw evRes.error;
    if (galRes.error) throw galRes.error;
    if (teamRes.error) throw teamRes.error;

    const events = evRes.data || [];
    const allPhotos = galRes.data || [];
    const allTeam = teamRes.data || [];
    const officeBearers = allTeam.filter((m) => m.category === 'office_bearer');
    const teamLeads = allTeam.filter((m) => m.category === 'team_lead');

    const tabsMarkup = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
        <div class="cms-tabs" role="tablist">
          <button type="button" class="cms-tab ${cmsActiveTab === 'journey' ? 'is-active' : ''}" data-cms-tab="journey">01 — VVISC Journey <span class="admin-badge">${events.length}</span></button>
          <button type="button" class="cms-tab ${cmsActiveTab === 'office_bearers' ? 'is-active' : ''}" data-cms-tab="office_bearers">02 — Office Bearers <span class="admin-badge">${officeBearers.length}</span></button>
          <button type="button" class="cms-tab ${cmsActiveTab === 'team_leads' ? 'is-active' : ''}" data-cms-tab="team_leads">03 — Team Leads <span class="admin-badge">${teamLeads.length}</span></button>
          <button type="button" class="cms-tab ${cmsActiveTab === 'media_library' ? 'is-active' : ''}" data-cms-tab="media_library">04 — Media Library <span class="admin-badge">${allPhotos.length}</span></button>
        </div>
        <a class="pill" href="events.html" target="_blank" rel="noopener">Open Public Events Page ↗</a>
      </div>
    `;

    let bodyHtml = '';
    if (cmsActiveTab === 'journey') {
      bodyHtml = renderJourneyTabHtml(events, allPhotos);
    } else if (cmsActiveTab === 'office_bearers') {
      bodyHtml = renderTeamTabHtml('office_bearer', officeBearers);
    } else if (cmsActiveTab === 'team_leads') {
      bodyHtml = renderTeamTabHtml('team_lead', teamLeads);
    } else {
      bodyHtml = renderMediaLibraryTabHtml(events, allPhotos, allTeam);
    }

    viewContainer.innerHTML = `${tabsMarkup}${bodyHtml}`;

    viewContainer.querySelectorAll('[data-cms-tab]').forEach((b) => {
      b.addEventListener('click', () => renderEventsCmsHub(b.dataset.cmsTab));
    });

    if (cmsActiveTab === 'journey') bindJourneyTabEvents(events, allPhotos);
    else if (cmsActiveTab === 'office_bearers') bindTeamTabEvents('office_bearer', officeBearers);
    else if (cmsActiveTab === 'team_leads') bindTeamTabEvents('team_lead', teamLeads);
    else bindMediaLibraryTabEvents(events, allPhotos, allTeam);
  }

  function pickPrimaryAndSecondaryPhotos(ev, evPhotos = []) {
    const sorted = [...evPhotos].sort((a, b) => {
      const rank = (p) => (p.slot_role === 'primary' || p.is_cover ? 0 : p.slot_role === 'secondary' ? 1 : 2);
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return Number(a.display_order || 999) - Number(b.display_order || 999);
    });
    const resolved = window.VyomaSupabase.resolveEventGalleryItems({ ...ev, gallery: sorted });
    const primaryRow = sorted.find((p) => p.slot_role === 'primary' || p.is_cover) || sorted[0] || null;
    const secondaryRow = sorted.find((p) => p.id !== primaryRow?.id && (p.slot_role === 'secondary' || !p.is_cover)) || null;
    const pItem = resolved[0] || null;
    const sItem = resolved[1] || null;
    return { sorted, resolved, primaryRow, secondaryRow, primaryItem: pItem, secondaryItem: sItem };
  }

  async function resolveWidgetMediaUpload(root, widget, urlInputId, existingRecord, bucket, folder, label) {
    const imgState = widget.getState();
    let mediaPath = imgState.removed ? null : (existingRecord?.path || null);
    let mediaUrl = imgState.removed ? null : (existingRecord?.url || null);
    let sourceType = existingRecord?.sourceType || 'upload';

    if (imgState.sourceType === 'upload' && imgState.files[0]) {
      widget.setProgress(8, `Compressing & uploading ${label}…`);
      mediaPath = await window.VyomaSupabase.uploadStorageImage(bucket, imgState.files[0], folder, (pct) => {
        widget.setProgress(pct, `Uploading ${label}… ${pct}%`);
      });
      mediaUrl = null;
      sourceType = 'upload';
    } else if (imgState.sourceType === 'external') {
      const rawUrl = root.querySelector(`#${urlInputId}`).value.trim();
      if (rawUrl) {
        const verified = imgState.externalVerified ? imgState.externalUrl : await widget.verifyExternalUrl(false);
        if (!verified) throw new Error(`Load and verify the external URL for ${label} before saving.`);
        mediaUrl = verified;
        mediaPath = null;
        sourceType = 'external';
      } else {
        mediaUrl = null;
        mediaPath = null;
      }
    }
    return { mediaPath, mediaUrl, sourceType, removed: Boolean(imgState.removed) };
  }

  function renderJourneyTabHtml(events, allPhotos) {
    const milestoneKeys = [...new Set(events.map((e) => parseMilestoneIndex(e.milestone_label)).filter(Boolean))].sort();
    const visibleEvents = cmsMilestoneFilter === 'all'
      ? events
      : events.filter((e) => parseMilestoneIndex(e.milestone_label) === cmsMilestoneFilter || e.id === cmsMilestoneFilter);

    return `
      <section class="admin-panel">
        <div class="admin-panel__head">
          <div>
            <h3>VVISC Journey Milestones (${visibleEvents.length})</h3>
            <p style="font-size:12.5px; color:var(--text-secondary); margin:4px 0 0;">Independent Primary (Image 1), Secondary (Image 2), extra gallery photos, drag-and-drop ordering, and live card previews.</p>
          </div>
          <button class="pill primary" type="button" id="addEventBtn">+ Add Journey Event</button>
        </div>

        <div class="cms-milestone-pills">
          <button type="button" class="cms-milestone-pill ${cmsMilestoneFilter === 'all' ? 'is-active' : ''}" data-ms-filter="all">All Milestones (${events.length})</button>
          ${milestoneKeys.map((k) => {
            const first = events.find((e) => parseMilestoneIndex(e.milestone_label) === k);
            return `<button type="button" class="cms-milestone-pill ${cmsMilestoneFilter === k ? 'is-active' : ''}" data-ms-filter="${esc(k)}">${esc(first?.milestone_label || k)}</button>`;
          }).join('')}
        </div>

        ${
          visibleEvents.length === 0
            ? '<div class="admin-empty">No journey milestones found for this filter.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Order</th><th>Milestone</th><th>Event &amp; Highlights</th><th>Primary, Secondary &amp; Gallery</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  ${visibleEvents.map((ev) => {
                    const evPhotos = allPhotos.filter((p) => p.event_id === ev.id);
                    const { resolved } = pickPrimaryAndSecondaryPhotos(ev, evPhotos);
                    const img1 = resolved[0]?.url || '';
                    const img2 = resolved[1]?.url || '';
                    const globalIdx = events.findIndex((x) => x.id === ev.id);
                    return `
                    <tr>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-move-ev="${esc(ev.id)}" data-dir="-1" ${globalIdx === 0 ? 'disabled' : ''}>↑</button>
                          <span>${ev.display_order}</span>
                          <button class="admin-btn-sm" type="button" data-move-ev="${esc(ev.id)}" data-dir="1" ${globalIdx === events.length - 1 ? 'disabled' : ''}>↓</button>
                        </div>
                      </td>
                      <td>
                        <span class="admin-badge" style="border-color:${esc(ev.accent_color || '#E8C38B')};">${esc(ev.milestone_label)}</span>
                        <br><small style="color:var(--text-secondary);">${esc(ev.event_date || 'VVISC')}</small>
                      </td>
                      <td>
                        <strong>${esc(ev.event_name)}</strong>
                        ${ev.event_category ? `<small style="color:var(--gold-contrast); margin-left:6px;">[${esc(ev.event_category)}]</small>` : ''}
                        <br><small style="color:var(--text-secondary)">${esc(ev.short_description || ev.description || '')}</small>
                      </td>
                      <td>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                          <div class="admin-slot-thumbs">
                            ${img1 ? `<img src="${esc(img1)}" alt="Image 1" title="Primary Image (1)" style="width:48px;height:36px;border-radius:6px;object-fit:cover;border:1px solid rgba(232,195,139,0.5);">` : '<span title="No Image 1" style="width:48px;height:36px;border-radius:6px;background:var(--bg-secondary);display:inline-grid;place-items:center;font-size:10px;">1: —</span>'}
                            ${img2 ? `<img src="${esc(img2)}" alt="Image 2" title="Secondary Image (2)" style="width:48px;height:36px;border-radius:6px;object-fit:cover;border:1px solid rgba(139,92,246,0.5);">` : '<span title="No Image 2" style="width:48px;height:36px;border-radius:6px;background:var(--bg-secondary);display:inline-grid;place-items:center;font-size:10px;">2: —</span>'}
                          </div>
                          <button class="admin-btn-sm" type="button" data-ev-gallery="${esc(ev.id)}">Gallery (${resolved.length})</button>
                        </div>
                      </td>
                      <td>
                        <button class="admin-btn-sm" type="button" data-ev-pub="${esc(ev.id)}" data-pub="${ev.is_published ? '1' : '0'}">${ev.is_published ? 'Published ✓' : 'Draft'}</button>
                      </td>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-ev-preview="${esc(ev.id)}">Preview</button>
                          <button class="admin-btn-sm" type="button" data-edit-ev="${esc(ev.id)}">Edit</button>
                          <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-del-ev="${esc(ev.id)}" data-name="${esc(ev.event_name)}">Delete</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody></table></div>`
        }
      </section>
    `;
  }

  function bindJourneyTabEvents(events, allPhotos) {
    const sb = window.VyomaSupabase.requireClient();

    viewContainer.querySelectorAll('[data-ms-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        cmsMilestoneFilter = b.dataset.msFilter;
        renderEventsCmsHub('journey');
      });
    });

    document.getElementById('addEventBtn').addEventListener('click', () => openEventEditor(null, events.length + 1, []));

    viewContainer.querySelectorAll('[data-edit-ev]').forEach((b) => {
      b.addEventListener('click', () => {
        const ev = events.find((x) => x.id === b.dataset.editEv);
        if (ev) openEventEditor(ev, ev.display_order, allPhotos.filter((p) => p.event_id === ev.id));
      });
    });

    viewContainer.querySelectorAll('[data-ev-gallery]').forEach((b) => {
      b.addEventListener('click', () => {
        const ev = events.find((x) => x.id === b.dataset.evGallery);
        if (ev) openEventGalleryModal(ev, allPhotos.filter((p) => p.event_id === ev.id));
      });
    });

    viewContainer.querySelectorAll('[data-ev-preview]').forEach((b) => {
      b.addEventListener('click', () => {
        const ev = events.find((x) => x.id === b.dataset.evPreview);
        if (ev) openEventPreviewModal(ev, allPhotos.filter((p) => p.event_id === ev.id));
      });
    });

    viewContainer.querySelectorAll('[data-ev-pub]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextPub = b.dataset.pub !== '1';
        const { error } = await sb.from('events').update({ is_published: nextPub }).eq('id', b.dataset.evPub);
        if (error) showToast('error', error.message);
        else {
          showToast('success', nextPub ? 'Milestone event published.' : 'Milestone moved to draft.');
          renderEventsCmsHub('journey');
        }
      });
    });

    viewContainer.querySelectorAll('[data-move-ev]').forEach((b) => {
      b.addEventListener('click', async () => {
        const idx = events.findIndex((x) => x.id === b.dataset.moveEv);
        const swap = idx + Number(b.dataset.dir);
        if (idx < 0 || swap < 0 || swap >= events.length) return;
        const a = events[idx], c = events[swap];
        await Promise.all([
          sb.from('events').update({ display_order: c.display_order === a.display_order ? swap + 1 : c.display_order }).eq('id', a.id),
          sb.from('events').update({ display_order: c.display_order === a.display_order ? idx + 1 : a.display_order }).eq('id', c.id)
        ]);
        renderEventsCmsHub('journey');
      });
    });

    viewContainer.querySelectorAll('[data-del-ev]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = events.find((x) => x.id === b.dataset.delEv);
        confirmAction('Delete Event Milestone', `Delete "${b.dataset.name}" and its gallery records?`, async () => {
          if (target?.cover_image_path) {
            const cnt = await window.VyomaSupabase.checkMediaUsageCount(target.cover_image_path);
            if (cnt <= 1) await window.VyomaSupabase.deleteStorageImage('event-photos', target.cover_image_path).catch(() => {});
          }
          const { error } = await sb.from('events').delete().eq('id', b.dataset.delEv);
          if (error) throw error;
          showToast('success', 'Milestone deleted.');
          await renderEventsCmsHub('journey');
        });
      });
    });
  }

  function openEventEditor(existing = null, defaultOrder = 1, evPhotos = []) {
    const sb = window.VyomaSupabase.requireClient();
    const ev = existing || {
      event_name: '',
      milestone_label: cmsMilestoneFilter !== 'all' ? `${cmsMilestoneFilter} — NEW` : '',
      event_date: '',
      event_category: 'Workshop',
      highlight_label: '',
      short_description: '',
      detailed_description: '',
      description: '',
      cover_image_path: '',
      cover_image_url: '',
      cover_image_source_type: 'upload',
      accent_color: '#E8C38B',
      display_order: defaultOrder,
      is_published: true
    };
    const { primaryRow, secondaryRow, primaryItem, secondaryItem, resolved } = pickPrimaryAndSecondaryPhotos(ev, evPhotos);
    const img1Url = primaryItem?.url || '';
    const img1Src = primaryRow?.source_type || (img1Url && !primaryRow?.image_path && !ev.cover_image_path ? 'external' : (ev.cover_image_source_type || 'upload'));
    const img2Url = secondaryItem?.url || '';
    const img2Src = secondaryRow?.source_type || (img2Url && !secondaryRow?.image_path ? 'external' : 'upload');
    const extraCount = Math.max(0, resolved.length - 2);

    openModal(
      existing ? `Edit Milestone · ${ev.event_name}` : 'Add Journey Event Milestone',
      `
      <form id="evEditorForm" style="display:grid; gap:14px;">
        <div class="reg-grid">
          <div class="reg-field"><label>Event Name *</label><input class="reg-input" id="evName" required value="${esc(ev.event_name)}"></div>
          <div class="reg-field"><label>Milestone Label *</label><input class="reg-input" id="evLabel" required value="${esc(ev.milestone_label)}" placeholder="e.g., 03 — AUGUST"></div>
          <div class="reg-field"><label>Event Category</label><input class="reg-input" id="evCategory" value="${esc(ev.event_category || '')}" placeholder="Flagship, Workshop, Summit…"></div>
          <div class="reg-field"><label>Highlight Label</label><input class="reg-input" id="evHighlight" value="${esc(ev.highlight_label || '')}" placeholder="e.g., 450+ Participants · Keynote"></div>
          <div class="reg-field"><label>Event Date (Optional)</label><input class="reg-input" id="evDate" type="date" value="${esc(ev.event_date || '')}"></div>
          <div class="reg-field"><label>Accent Color</label><input class="reg-input" id="evColor" type="color" value="${esc(ev.accent_color || '#E8C38B')}" style="height:44px;padding:4px;"></div>
          <div class="reg-field"><label>Display Order</label><input class="reg-input" id="evOrder" type="number" value="${ev.display_order}"></div>
          <div class="reg-field" style="justify-content:end;">
            <label class="reg-consent" style="margin:0;"><input id="evPub" type="checkbox" ${ev.is_published ? 'checked' : ''}><span>Published on Events Page</span></label>
          </div>
        </div>
        <div class="reg-field"><label>Short Description / Tags (separate with ·)</label><input class="reg-input" id="evShortDesc" value="${esc(ev.short_description || ev.description || '')}" placeholder="AI Prototyping · Team Ideation · Campus Showcase"></div>
        <div class="reg-field"><label>Detailed Description</label><textarea class="reg-input" id="evDetailDesc" rows="3" placeholder="Full narrative shown on expanded views…">${esc(ev.detailed_description || ev.description || '')}</textarea></div>

        <div class="cms-dual-media-grid">
          <div class="cms-media-slot-card">
            <div class="cms-media-slot-head">
              <span class="admin-badge" style="border-color:rgba(232,195,139,0.55); color:#E8C38B;">Primary Image — Image 1</span>
              <small style="color:var(--text-secondary);">Main featured photograph (never overwrites Image 2)</small>
            </div>
            ${createImageSourceMarkup('evImg1', { initialUrl: img1Url, initialSource: img1Src, title: 'Primary Image (Image 1)' })}
            <div class="reg-grid" style="margin-top:10px;">
              <div class="reg-field"><label>Image 1 Caption</label><input class="reg-input" id="evImg1Caption" value="${esc(primaryItem?.caption || '')}" placeholder="Main milestone caption"></div>
              <div class="reg-field"><label>Image 1 Alt Text</label><input class="reg-input" id="evImg1Alt" value="${esc(primaryItem?.alt || '')}" placeholder="Descriptive accessibility text"></div>
            </div>
          </div>

          <div class="cms-media-slot-card">
            <div class="cms-media-slot-head">
              <span class="admin-badge" style="border-color:rgba(139,92,246,0.55); color:#C4B5FD;">Secondary Image — Image 2</span>
              <small style="color:var(--text-secondary);">Optional layered highlight (leave blank for single-photo layout)</small>
            </div>
            ${createImageSourceMarkup('evImg2', { initialUrl: img2Url, initialSource: img2Src, title: 'Secondary Image (Image 2)' })}
            <div class="reg-grid" style="margin-top:10px;">
              <div class="reg-field"><label>Image 2 Caption</label><input class="reg-input" id="evImg2Caption" value="${esc(secondaryItem?.caption || '')}" placeholder="Secondary photo caption"></div>
              <div class="reg-field"><label>Image 2 Alt Text</label><input class="reg-input" id="evImg2Alt" value="${esc(secondaryItem?.alt || '')}" placeholder="Descriptive accessibility text"></div>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div>
            ${existing ? `<button class="pill" type="button" id="evOpenExtraGalleryBtn">Manage All / Reorder Gallery (${resolved.length}${extraCount ? ` · +${extraCount} extra` : ''})</button>` : '<small style="color:var(--text-secondary);">Save milestone first to upload extra 3+ gallery photos.</small>'}
          </div>
          <div style="display:flex; gap:10px;">
            <button class="pill" type="button" id="evCancelBtn">Cancel</button>
            <button class="pill primary" type="submit" id="evSaveBtn">Save &amp; Publish Event</button>
          </div>
        </div>
      </form>
      `,
      (root) => {
        const img1Widget = bindImageSourceWidget(root, 'evImg1', { initialUrl: img1Url, initialSource: img1Src });
        const img2Widget = bindImageSourceWidget(root, 'evImg2', { initialUrl: img2Url, initialSource: img2Src });

        root.querySelector('#evCancelBtn').addEventListener('click', () => closeModal(false));
        const extraBtn = root.querySelector('#evOpenExtraGalleryBtn');
        if (extraBtn && existing) {
          extraBtn.addEventListener('click', () => openEventGalleryModal(ev, evPhotos));
        }

        root.querySelector('#evEditorForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = root.querySelector('#evSaveBtn');
          btn.disabled = true;
          btn.textContent = 'Saving…';
          try {
            const existing1 = primaryItem
              ? { path: primaryRow?.image_path || ev.cover_image_path || null, url: primaryRow?.image_url || primaryItem.url || null, sourceType: img1Src }
              : null;
            const existing2 = secondaryItem
              ? { path: secondaryRow?.image_path || null, url: secondaryRow?.image_url || secondaryItem.url || null, sourceType: img2Src }
              : null;

            const up1 = await resolveWidgetMediaUpload(root, img1Widget, 'evImg1UrlInput', existing1, 'event-photos', 'covers', 'Image 1 (Primary)');
            const up2 = await resolveWidgetMediaUpload(root, img2Widget, 'evImg2UrlInput', existing2, 'event-photos', 'secondary', 'Image 2 (Secondary)');

            // Image 1 keeps its own clean path/url in upload mode (don't accidentally persist external fallback URL if uploaded)
            const img1Path = up1.removed ? null : (up1.sourceType === 'upload' ? (up1.mediaPath || existing1?.path || null) : null);
            const img1ExtUrl = up1.removed ? null : (up1.sourceType === 'external' ? up1.mediaUrl : null);
            const img2Path = up2.removed ? null : (up2.sourceType === 'upload' ? (up2.mediaPath || existing2?.path || null) : null);
            const img2ExtUrl = up2.removed ? null : (up2.sourceType === 'external' ? up2.mediaUrl : null);

            const shortD = root.querySelector('#evShortDesc').value.trim();
            const detailD = root.querySelector('#evDetailDesc').value.trim();
            const evName = root.querySelector('#evName').value.trim();
            const isPub = Boolean(root.querySelector('#evPub').checked);

            const payload = {
              event_name: evName,
              milestone_label: root.querySelector('#evLabel').value.trim(),
              event_category: root.querySelector('#evCategory').value.trim() || null,
              highlight_label: root.querySelector('#evHighlight').value.trim() || null,
              event_date: root.querySelector('#evDate').value || null,
              short_description: shortD || null,
              detailed_description: detailD || null,
              description: shortD || detailD || null,
              accent_color: root.querySelector('#evColor').value || '#E8C38B',
              cover_image_path: img1Path,
              cover_image_url: img1ExtUrl,
              cover_image_source_type: up1.sourceType,
              display_order: Number(root.querySelector('#evOrder').value || 0),
              is_published: isPub
            };

            const res = existing
              ? await saveCmsRecord('events', 'update', payload, 'id', ev.id)
              : await saveCmsRecord('events', 'insert', payload);
            if (res.error) throw res.error;
            const savedEv = res.data || ev;

            // Synchronize Image 1 & Image 2 cleanly in event_gallery as independent rows
            const syncSlot = async (row, hasMedia, pathVal, urlVal, srcType, capVal, altVal, role, orderNum, isCover) => {
              if (!hasMedia) {
                if (row?.id) {
                  await sb.from('event_gallery').delete().eq('id', row.id);
                }
                return;
              }
              const rowPayload = {
                event_id: savedEv.id,
                image_path: pathVal,
                image_url: urlVal,
                source_type: srcType,
                caption: capVal || (role === 'primary' ? evName : `${evName} Highlight`),
                alt_text: altVal || capVal || `${evName} ${role} photograph`,
                display_order: orderNum,
                is_cover: isCover,
                slot_role: role,
                is_published: true
              };
              if (row?.id) {
                await saveCmsRecord('event_gallery', 'update', rowPayload, 'id', row.id);
              } else {
                await saveCmsRecord('event_gallery', 'insert', rowPayload);
              }
            };

            const has1 = Boolean(img1Path || img1ExtUrl) && !up1.removed;
            const has2 = Boolean(img2Path || img2ExtUrl) && !up2.removed;
            await syncSlot(
              primaryRow, has1, img1Path, img1ExtUrl, up1.sourceType,
              root.querySelector('#evImg1Caption').value.trim(),
              root.querySelector('#evImg1Alt').value.trim(),
              'primary', 1, true
            );
            await syncSlot(
              secondaryRow, has2, img2Path, img2ExtUrl, up2.sourceType,
              root.querySelector('#evImg2Caption').value.trim(),
              root.querySelector('#evImg2Alt').value.trim(),
              'secondary', 2, false
            );

            showToast('success', existing ? 'Journey milestone & photographs updated.' : 'Journey milestone created.');
            closeModal(true);
            await renderEventsCmsHub('journey');
          } catch (err) {
            showToast('error', err?.message || 'Error saving event.');
            btn.disabled = false;
            btn.textContent = 'Save & Publish Event';
          }
        });
      },
      { trackDirty: true }
    );
  }

  function openEventPreviewModal(ev, evPhotos) {
    const { resolved } = pickPrimaryAndSecondaryPhotos(ev, evPhotos);
    openModal(
      `Preview · ${ev.milestone_label}`,
      `
      <div class="admin-preview-box" style="text-align:left;">
        <span class="admin-badge" style="border-color:${esc(ev.accent_color || '#E8C38B')};">${esc(ev.milestone_label)}</span>
        ${ev.highlight_label ? `<span class="admin-badge" style="margin-left:8px;">${esc(ev.highlight_label)}</span>` : ''}
        <h3 style="margin:12px 0 6px;">${esc(ev.event_name)}</h3>
        <p style="margin:0 0 12px; color:var(--text-secondary);">${esc(ev.detailed_description || ev.short_description || ev.description || '')}</p>
        ${resolved.length ? `<div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:12px;">
          ${resolved.map((it, i) => `
            <figure style="margin:0;">
              <img src="${esc(it.url)}" alt="${esc(it.alt || it.caption || '')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;border:1px solid var(--border-metallic);">
              <figcaption style="margin-top:4px; font-size:11.5px; color:var(--text-secondary);">${i === 0 ? 'Primary · ' : i === 1 ? 'Secondary · ' : `#${i + 1} · `}${esc(it.caption || 'Milestone photo')}</figcaption>
            </figure>`).join('')}
        </div>` : '<p style="font-size:13px;color:var(--text-secondary);">No cover or gallery photographs uploaded yet — renders clean text-only milestone.</p>'}
      </div>
      `
    );
  }

  function openEventGalleryModal(ev, evPhotos) {
    const orderedPhotos = [...evPhotos].sort((a, b) => {
      const rank = (p) => (p.slot_role === 'primary' || p.is_cover ? 0 : p.slot_role === 'secondary' ? 1 : 2);
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return Number(a.display_order || 999) - Number(b.display_order || 999);
    });

    openModal(
      `Gallery · ${ev.milestone_label} — ${ev.event_name}`,
      `
      <div style="display:grid; gap:18px;">
        <form id="evGalAddForm" style="padding:14px; border:1px solid var(--border-metallic); border-radius:14px; display:grid; gap:12px;">
          <strong>Add Photographs to ${esc(ev.event_name)}</strong>
          ${createImageSourceMarkup('egAdd', { multiple: true, title: 'Upload Multiple or Link External Image URL' })}
          <div class="reg-grid">
            <div class="reg-field"><label>Slot Role</label>
              <select class="reg-input" id="egSlotRole">
                <option value="secondary" ${orderedPhotos.length === 1 ? 'selected' : ''}>Secondary (Image 2)</option>
                <option value="primary" ${orderedPhotos.length === 0 ? 'selected' : ''}>Primary (Image 1)</option>
                <option value="gallery" ${orderedPhotos.length >= 2 ? 'selected' : ''}>Additional Gallery Photo (3+)</option>
              </select>
            </div>
            <div class="reg-field"><label>Caption</label><input class="reg-input" id="egCaption" placeholder="Highlight moment caption"></div>
            <div class="reg-field"><label>Alt Text (Accessibility)</label><input class="reg-input" id="egAlt" placeholder="Descriptive text for screen readers"></div>
          </div>
          <div style="display:flex; justify-content:flex-end;">
            <button class="pill primary" type="submit" id="egSubmitBtn">Add to Event Gallery</button>
          </div>
        </form>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
            <strong>Existing Photographs (${orderedPhotos.length})</strong>
            <small style="color:var(--text-secondary);">Drag cards or use ↑ / ↓ to reorder. Slot 1 = Primary, Slot 2 = Secondary.</small>
          </div>
          ${orderedPhotos.length === 0 ? '<div class="admin-empty">No photographs attached to this milestone yet.</div>' : `
            <div class="admin-cards-grid" id="egExistingGrid">
              ${orderedPhotos.map((p, idx) => {
                const url = window.VyomaSupabase.resolveRecordImage('event-photos', p, { pathField: 'image_path', urlField: 'image_url' });
                const slotBadge = idx === 0 ? '1 · Primary ★' : idx === 1 ? '2 · Secondary' : `${idx + 1} · Extra`;
                return `
                <article class="admin-media-card admin-media-card--draggable" draggable="true" data-gal-id="${esc(p.id)}">
                  <img src="${esc(url)}" alt="${esc(p.alt_text || p.caption || '')}" style="aspect-ratio:16/10;object-fit:cover;">
                  <div class="admin-media-card__body">
                    <div style="display:flex; justify-content:space-between; gap:4px; align-items:center; flex-wrap:wrap;">
                      <span class="admin-badge">${esc(slotBadge)}</span>
                      <small style="color:var(--gold-contrast);">${p.source_type === 'external' || (p.image_url && !p.image_path) ? 'External URL' : 'Uploaded'}</small>
                    </div>
                    <strong>${esc(p.caption || 'Untitled')}</strong>
                    <div class="admin-actions-row">
                      <button class="admin-btn-sm" type="button" data-eg-move="${esc(p.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                      <button class="admin-btn-sm" type="button" data-eg-move="${esc(p.id)}" data-dir="1" ${idx === orderedPhotos.length - 1 ? 'disabled' : ''}>↓</button>
                      <button class="admin-btn-sm" type="button" data-eg-replace="${esc(p.id)}">Replace</button>
                      <button class="admin-btn-sm" type="button" data-eg-cover="${esc(p.id)}">Set Primary</button>
                      <button class="admin-btn-sm" type="button" data-eg-edit="${esc(p.id)}">Caption</button>
                      <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-eg-del="${esc(p.id)}">Delete</button>
                    </div>
                  </div>
                </article>`;
              }).join('')}
            </div>
          `}
        </div>
      </div>
      `,
      (root) => {
        const sb = window.VyomaSupabase.requireClient();
        const widget = bindImageSourceWidget(root, 'egAdd', {});

        async function refreshEvGalleryModal() {
          const { data } = await sb.from('event_gallery').select('*').eq('event_id', ev.id).order('display_order').order('created_at', { ascending: true });
          openEventGalleryModal(ev, data || []);
        }

        async function persistOrderedPhotoSequence(reorderedList) {
          for (let i = 0; i < reorderedList.length; i++) {
            const item = reorderedList[i];
            const role = i === 0 ? 'primary' : i === 1 ? 'secondary' : 'gallery';
            await saveCmsRecord('event_gallery', 'update', {
              display_order: i + 1,
              is_cover: i === 0,
              slot_role: role
            }, 'id', item.id);
          }
          const primary = reorderedList[0];
          if (primary) {
            await saveCmsRecord('events', 'update', {
              cover_image_path: primary.image_path || null,
              cover_image_url: primary.image_url || null,
              cover_image_source_type: primary.source_type || (primary.image_url && !primary.image_path ? 'external' : 'upload')
            }, 'id', ev.id);
          }
        }

        function openReplaceGalleryPhotoModal(targetPhoto) {
          const currentUrl = window.VyomaSupabase.resolveRecordImage('event-photos', targetPhoto, { pathField: 'image_path', urlField: 'image_url' });
          const currentSrc = targetPhoto.source_type || (targetPhoto.image_url && !targetPhoto.image_path ? 'external' : 'upload');
          openModal(
            `Replace Photograph · ${targetPhoto.caption || ev.event_name}`,
            `
            <form id="egReplaceForm" style="display:grid; gap:14px;">
              ${createImageSourceMarkup('egRep', { initialUrl: currentUrl, initialSource: currentSrc, title: 'Replacement Image (Does Not Affect Other Slots)' })}
              <div class="reg-grid">
                <div class="reg-field"><label>Caption</label><input class="reg-input" id="egRepCap" value="${esc(targetPhoto.caption || '')}"></div>
                <div class="reg-field"><label>Alt Text</label><input class="reg-input" id="egRepAlt" value="${esc(targetPhoto.alt_text || '')}"></div>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:10px;">
                <button class="pill" type="button" id="egRepCancelBtn">Cancel</button>
                <button class="pill primary" type="submit" id="egRepSaveBtn">Replace Photograph</button>
              </div>
            </form>
            `,
            (rRoot) => {
              const repWidget = bindImageSourceWidget(rRoot, 'egRep', { initialUrl: currentUrl, initialSource: currentSrc });
              rRoot.querySelector('#egRepCancelBtn').addEventListener('click', () => refreshEvGalleryModal());
              rRoot.querySelector('#egReplaceForm').addEventListener('submit', async (re) => {
                re.preventDefault();
                const saveBtn = rRoot.querySelector('#egRepSaveBtn');
                saveBtn.disabled = true;
                saveBtn.textContent = 'Replacing…';
                try {
                  const roleFolder = targetPhoto.slot_role === 'primary' || targetPhoto.is_cover ? 'covers' : targetPhoto.slot_role === 'secondary' ? 'secondary' : 'gallery';
                  const existingMeta = { path: targetPhoto.image_path || null, url: targetPhoto.image_url || null, sourceType: currentSrc };
                  const up = await resolveWidgetMediaUpload(rRoot, repWidget, 'egRepUrlInput', existingMeta, 'event-photos', roleFolder, 'replacement image');
                  if (up.removed) throw new Error('Choose an image or external URL to replace this photograph (use Delete to remove).');
                  const nextPath = up.sourceType === 'upload' ? up.mediaPath : null;
                  const nextUrl = up.sourceType === 'external' ? up.mediaUrl : null;
                  const nextCap = rRoot.querySelector('#egRepCap').value.trim() || null;
                  const nextAlt = rRoot.querySelector('#egRepAlt').value.trim() || null;

                  await saveCmsRecord('event_gallery', 'update', {
                    image_path: nextPath,
                    image_url: nextUrl,
                    source_type: up.sourceType,
                    caption: nextCap,
                    alt_text: nextAlt
                  }, 'id', targetPhoto.id);

                  if (targetPhoto.is_cover || targetPhoto.slot_role === 'primary') {
                    await saveCmsRecord('events', 'update', {
                      cover_image_path: nextPath,
                      cover_image_url: nextUrl,
                      cover_image_source_type: up.sourceType
                    }, 'id', ev.id);
                  }

                  showToast('success', 'Photograph replaced independently.');
                  await refreshEvGalleryModal();
                  renderEventsCmsHub('journey');
                } catch (err) {
                  showToast('error', err?.message || 'Replace failed.');
                  saveBtn.disabled = false;
                  saveBtn.textContent = 'Replace Photograph';
                }
              });
            }
          );
        }

        // Drag-and-drop card reordering
        const gridEl = root.querySelector('#egExistingGrid');
        if (gridEl) {
          let dragId = null;
          gridEl.querySelectorAll('.admin-media-card--draggable').forEach((card) => {
            card.addEventListener('dragstart', (de) => {
              dragId = card.dataset.galId;
              card.classList.add('is-dragging');
              if (de.dataTransfer) {
                de.dataTransfer.effectAllowed = 'move';
                de.dataTransfer.setData('text/plain', dragId);
              }
            });
            card.addEventListener('dragover', (de) => {
              de.preventDefault();
              if (card.dataset.galId !== dragId) card.classList.add('is-drop-target');
            });
            card.addEventListener('dragleave', () => card.classList.remove('is-drop-target'));
            card.addEventListener('drop', async (de) => {
              de.preventDefault();
              card.classList.remove('is-drop-target');
              const dropId = card.dataset.galId;
              if (!dragId || !dropId || dragId === dropId) return;
              const fromIdx = orderedPhotos.findIndex((p) => p.id === dragId);
              const toIdx = orderedPhotos.findIndex((p) => p.id === dropId);
              if (fromIdx < 0 || toIdx < 0) return;
              const reordered = [...orderedPhotos];
              const [moved] = reordered.splice(fromIdx, 1);
              reordered.splice(toIdx, 0, moved);
              try {
                await persistOrderedPhotoSequence(reordered);
                showToast('success', 'Gallery order updated.');
                await refreshEvGalleryModal();
                renderEventsCmsHub('journey');
              } catch (err) {
                showToast('error', err?.message || 'Failed to reorder photos.');
              }
            });
            card.addEventListener('dragend', () => {
              dragId = null;
              gridEl.querySelectorAll('.admin-media-card--draggable').forEach((el) => el.classList.remove('is-dragging', 'is-drop-target'));
            });
          });
        }

        root.querySelector('#evGalAddForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = root.querySelector('#egSubmitBtn');
          btn.disabled = true;
          btn.textContent = 'Saving…';
          try {
            const st = widget.getState();
            const cap = root.querySelector('#egCaption').value.trim();
            const alt = root.querySelector('#egAlt').value.trim();
            const chosenRole = root.querySelector('#egSlotRole').value;
            const asPrimary = chosenRole === 'primary';
            const folder = asPrimary ? 'covers' : chosenRole === 'secondary' ? 'secondary' : 'gallery';
            const startOrder = asPrimary ? 1 : chosenRole === 'secondary' ? 2 : orderedPhotos.length + 1;

            if (st.sourceType === 'upload') {
              if (!st.files.length) throw new Error('Select at least one image or switch to Option B: External URL.');
              for (let i = 0; i < st.files.length; i++) {
                const file = st.files[i];
                widget.setProgress(5, `Uploading ${i + 1} of ${st.files.length}…`);
                const path = await window.VyomaSupabase.uploadStorageImage('event-photos', file, folder, (pct) => {
                  widget.setProgress(pct, `Uploading ${file.name} (${pct}%)`);
                });
                const slotRole = i === 0 ? chosenRole : (chosenRole === 'primary' && i === 1 ? 'secondary' : 'gallery');
                const isFirstPrimary = asPrimary && i === 0;
                if (isFirstPrimary) {
                  await sb.from('event_gallery').update({ is_cover: false }).eq('event_id', ev.id);
                }
                const payload = {
                  event_id: ev.id,
                  image_path: path,
                  image_url: null,
                  source_type: 'upload',
                  caption: cap || file.name.replace(/\.[^.]+$/, ''),
                  alt_text: alt || cap || `${ev.event_name} photograph`,
                  display_order: startOrder + i,
                  is_cover: isFirstPrimary,
                  slot_role: slotRole,
                  is_published: true
                };
                const ins = await saveCmsRecord('event_gallery', 'insert', payload);
                if (ins.error) throw ins.error;
                if (isFirstPrimary) {
                  await saveCmsRecord('events', 'update', { cover_image_path: path, cover_image_url: null, cover_image_source_type: 'upload' }, 'id', ev.id);
                }
              }
            } else {
              const rawUrl = root.querySelector('#egAddUrlInput').value.trim();
              if (!rawUrl) throw new Error('Enter an external image URL.');
              const verified = st.externalVerified ? st.externalUrl : await widget.verifyExternalUrl(false);
              if (!verified) throw new Error('Load and verify the external URL first.');
              if (asPrimary) {
                await sb.from('event_gallery').update({ is_cover: false }).eq('event_id', ev.id);
              }
              const payload = {
                event_id: ev.id,
                image_path: null,
                image_url: verified,
                source_type: 'external',
                caption: cap || `${ev.event_name} Highlight`,
                alt_text: alt || cap || `${ev.event_name} photograph`,
                display_order: startOrder,
                is_cover: asPrimary,
                slot_role: chosenRole,
                is_published: true
              };
              const ins = await saveCmsRecord('event_gallery', 'insert', payload);
              if (ins.error) throw ins.error;
              if (asPrimary) {
                await saveCmsRecord('events', 'update', { cover_image_path: null, cover_image_url: verified, cover_image_source_type: 'external' }, 'id', ev.id);
              }
            }
            showToast('success', 'Photograph(s) added to event gallery.');
            setModalDirty(false);
            await refreshEvGalleryModal();
            renderEventsCmsHub('journey');
          } catch (err) {
            showToast('error', err?.message || 'Upload failed.');
            btn.disabled = false;
            btn.textContent = 'Add to Event Gallery';
          }
        });

        root.querySelectorAll('[data-eg-move]').forEach((b) => {
          b.addEventListener('click', async () => {
            const idx = orderedPhotos.findIndex((p) => p.id === b.dataset.egMove);
            const swap = idx + Number(b.dataset.dir);
            if (idx < 0 || swap < 0 || swap >= orderedPhotos.length) return;
            const reordered = [...orderedPhotos];
            const [moved] = reordered.splice(idx, 1);
            reordered.splice(swap, 0, moved);
            await persistOrderedPhotoSequence(reordered);
            await refreshEvGalleryModal();
            renderEventsCmsHub('journey');
          });
        });

        root.querySelectorAll('[data-eg-replace]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = orderedPhotos.find((x) => x.id === b.dataset.egReplace);
            if (p) openReplaceGalleryPhotoModal(p);
          });
        });

        root.querySelectorAll('[data-eg-cover]').forEach((b) => {
          b.addEventListener('click', async () => {
            const idx = orderedPhotos.findIndex((x) => x.id === b.dataset.egCover);
            if (idx < 0) return;
            const reordered = [...orderedPhotos];
            const [chosen] = reordered.splice(idx, 1);
            reordered.unshift(chosen);
            await persistOrderedPhotoSequence(reordered);
            showToast('success', 'Primary photograph (Image 1) updated.');
            await refreshEvGalleryModal();
            renderEventsCmsHub('journey');
          });
        });

        root.querySelectorAll('[data-eg-edit]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = orderedPhotos.find((x) => x.id === b.dataset.egEdit);
            if (p) openMediaCaptionModal(p, () => renderEventsCmsHub('journey'));
          });
        });

        root.querySelectorAll('[data-eg-del]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = orderedPhotos.find((x) => x.id === b.dataset.egDel);
            if (!p) return;
            deleteGalleryPhotoWithCheck(p, async () => {
              await refreshEvGalleryModal();
              renderEventsCmsHub('journey');
            });
          });
        });
      },
      { trackDirty: true }
    );
  }

  /* ------------------------------------------------------------------------
     5. Office Bearers & Team Leads CMS Tabs
     ------------------------------------------------------------------------ */
  function renderTeamTabHtml(category, members) {
    const isBearer = category === 'office_bearer';
    const title = isBearer ? 'VVISC Office Bearers' : 'VVISC Team Leads';
    return `
      <section class="admin-panel">
        <div class="admin-panel__head">
          <div>
            <h3>${title} (${members.length})</h3>
            <p style="font-size:12.5px; color:var(--text-secondary); margin:4px 0 0;">Supports portrait uploads, external URLs, live card preview, display ordering, and public publish toggles.</p>
          </div>
          <button class="pill primary" type="button" id="addTeamCatBtn">+ Add ${isBearer ? 'Office Bearer' : 'Team Lead'}</button>
        </div>

        ${
          members.length === 0
            ? `<div class="admin-empty">No ${isBearer ? 'office bearers' : 'team leads'} configured yet.</div>`
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Order</th><th>Member</th><th>${isBearer ? 'Dept &amp; Year' : 'Team &amp; Dept'}</th><th>Source</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  ${members.map((m, idx) => {
                    const photoUrl = window.VyomaSupabase.resolveRecordImage('team-photos', m, { pathField: 'photo_path', urlField: 'photo_url' });
                    const isExt = m.photo_source_type === 'external' || (m.photo_url && !m.photo_path);
                    return `
                    <tr>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-move-team="${esc(m.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                          <span>${m.display_order}</span>
                          <button class="admin-btn-sm" type="button" data-move-team="${esc(m.id)}" data-dir="1" ${idx === members.length - 1 ? 'disabled' : ''}>↓</button>
                        </div>
                      </td>
                      <td>
                        <div style="display:flex; align-items:center; gap:10px;">
                          ${photoUrl ? `<img src="${esc(photoUrl)}" alt="" style="width:42px;height:42px;border-radius:50%;object-fit:cover;">` : `<span style="width:42px;height:42px;border-radius:50%;background:var(--bg-secondary);display:inline-grid;place-items:center;font-weight:700;">${esc((m.full_name || 'VM').slice(0, 2).toUpperCase())}</span>`}
                          <div><strong>${esc(m.full_name)}</strong><br><small style="color:var(--text-secondary)">${esc(m.designation)}</small></div>
                        </div>
                      </td>
                      <td>${esc(m.team_name || '—')}<br><small style="color:var(--text-secondary)">${esc([m.department, m.academic_year].filter(Boolean).join(' · ') || '—')}</small></td>
                      <td><span class="admin-badge">${photoUrl ? (isExt ? 'External URL' : 'Uploaded') : 'Initials'}</span></td>
                      <td>
                        <button class="admin-btn-sm" type="button" data-toggle-pub="${esc(m.id)}" data-pub="${m.is_published ? '1' : '0'}">${m.is_published ? 'Published ✓' : 'Draft'}</button>
                      </td>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-preview-team="${esc(m.id)}">Preview</button>
                          <button class="admin-btn-sm" type="button" data-edit-team="${esc(m.id)}">Edit</button>
                          <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-del-team="${esc(m.id)}" data-name="${esc(m.full_name)}">Delete</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody></table></div>`
        }
      </section>
    `;
  }

  function bindTeamTabEvents(category, members) {
    const sb = window.VyomaSupabase.requireClient();
    const tabName = category === 'office_bearer' ? 'office_bearers' : 'team_leads';

    document.getElementById('addTeamCatBtn').addEventListener('click', () => openTeamEditor(null, members.length + 1, category));

    viewContainer.querySelectorAll('[data-edit-team]').forEach((b) => {
      b.addEventListener('click', () => openTeamEditor(members.find((x) => x.id === b.dataset.editTeam), 1, category));
    });

    viewContainer.querySelectorAll('[data-preview-team]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = members.find((x) => x.id === b.dataset.previewTeam);
        if (!m) return;
        const imgUrl = window.VyomaSupabase.resolveRecordImage('team-photos', m, { pathField: 'photo_path', urlField: 'photo_url' });
        const meta = [m.team_name, m.department, m.academic_year].filter(Boolean).map(esc).join(' · ');
        openModal(
          `Team Card Preview · ${m.full_name}`,
          `
          <div class="admin-preview-box">
            <div class="team-card" style="max-width:320px; margin:auto;">
              <div class="team-portrait-wrap" style="width:96px;height:96px;">
                <div class="team-portrait-frame">${imgUrl ? `<img src="${esc(imgUrl)}" alt="">` : `<span class="team-portrait-initials">${esc((m.full_name || 'VM').slice(0, 2).toUpperCase())}</span>`}</div>
              </div>
              <h4 class="team-card__name">${esc(m.full_name)}</h4>
              <div class="team-card__role">${esc(m.designation)}</div>
              ${meta ? `<div class="team-card__meta">${meta}</div>` : ''}
              ${m.biography ? `<p class="team-card__bio">${esc(m.biography)}</p>` : ''}
            </div>
          </div>
          `
        );
      });
    });

    viewContainer.querySelectorAll('[data-toggle-pub]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextPub = b.dataset.pub !== '1';
        const { error } = await sb.from('team_members').update({ is_published: nextPub }).eq('id', b.dataset.togglePub);
        if (error) showToast('error', error.message);
        else {
          showToast('success', nextPub ? 'Member published.' : 'Member moved to draft.');
          renderEventsCmsHub(tabName);
        }
      });
    });

    viewContainer.querySelectorAll('[data-move-team]').forEach((b) => {
      b.addEventListener('click', async () => {
        const idx = members.findIndex((x) => x.id === b.dataset.moveTeam);
        const swapIdx = idx + Number(b.dataset.dir);
        if (idx < 0 || swapIdx < 0 || swapIdx >= members.length) return;
        const a = members[idx], c = members[swapIdx];
        await Promise.all([
          sb.from('team_members').update({ display_order: c.display_order === a.display_order ? swapIdx + 1 : c.display_order }).eq('id', a.id),
          sb.from('team_members').update({ display_order: c.display_order === a.display_order ? idx + 1 : a.display_order }).eq('id', c.id)
        ]);
        renderEventsCmsHub(tabName);
      });
    });

    viewContainer.querySelectorAll('[data-del-team]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = members.find((x) => x.id === b.dataset.delTeam);
        confirmAction('Remove Team Member', `Delete ${b.dataset.name}?`, async () => {
          if (target?.photo_path) {
            const cnt = await window.VyomaSupabase.checkMediaUsageCount(target.photo_path);
            if (cnt <= 1) await window.VyomaSupabase.deleteStorageImage('team-photos', target.photo_path).catch(() => {});
          }
          const { error } = await sb.from('team_members').delete().eq('id', b.dataset.delTeam);
          if (error) throw error;
          showToast('success', 'Team member deleted.');
          await renderEventsCmsHub(tabName);
        });
      });
    });
  }

  function openTeamEditor(existing = null, defaultOrder = 1, defaultCategory = 'office_bearer') {
    const m = existing || {
      full_name: '',
      designation: '',
      category: defaultCategory,
      team_name: '',
      department: '',
      academic_year: '',
      biography: '',
      photo_path: '',
      photo_url: '',
      photo_source_type: 'upload',
      linkedin_url: '',
      public_email: '',
      extra_links: {},
      display_order: defaultOrder,
      is_published: false
    };
    const initialPhotoUrl = window.VyomaSupabase.resolveRecordImage('team-photos', m, { pathField: 'photo_path', urlField: 'photo_url' });
    const initialPhotoSrc = m.photo_source_type || (m.photo_url && !m.photo_path ? 'external' : 'upload');
    const links = m.extra_links && typeof m.extra_links === 'object' ? m.extra_links : {};

    openModal(
      existing ? `Edit Member · ${m.full_name}` : 'Add VVISC Team Member',
      `
      <form id="teamEditorForm" style="display:grid; gap:14px;">
        <div class="reg-grid">
          <div class="reg-field"><label>Full Name *</label><input class="reg-input" id="tmName" required value="${esc(m.full_name)}"></div>
          <div class="reg-field"><label>Designation *</label><input class="reg-input" id="tmDesig" required value="${esc(m.designation)}"></div>
          <div class="reg-field">
            <label>Category *</label>
            <select class="reg-input" id="tmCat">
              <option value="office_bearer" ${m.category === 'office_bearer' ? 'selected' : ''}>VVISC Office Bearer</option>
              <option value="team_lead" ${m.category === 'team_lead' ? 'selected' : ''}>VVISC Team Lead</option>
            </select>
          </div>
          <div class="reg-field"><label>Team Name (Leads grouping)</label><input class="reg-input" id="tmTeam" value="${esc(m.team_name || '')}" placeholder="e.g., Technical Team"></div>
          <div class="reg-field"><label>Department</label><input class="reg-input" id="tmDept" value="${esc(m.department || '')}"></div>
          <div class="reg-field"><label>Academic Year</label><input class="reg-input" id="tmYear" value="${esc(m.academic_year || '')}" placeholder="e.g., 3rd Year"></div>
          <div class="reg-field"><label>LinkedIn Profile URL</label><input class="reg-input" id="tmLinkedin" type="url" value="${esc(m.linkedin_url || '')}" placeholder="https://www.linkedin.com/in/..."></div>
          <div class="reg-field"><label>GitHub Profile URL</label><input class="reg-input" id="tmGithub" type="url" value="${esc(links.github || '')}" placeholder="https://github.com/..."></div>
          <div class="reg-field"><label>Public Email</label><input class="reg-input" id="tmEmail" type="email" value="${esc(m.public_email || '')}"></div>
          <div class="reg-field"><label>Portfolio / Instagram URL</label><input class="reg-input" id="tmSocial" type="url" value="${esc(links.website || links.instagram || '')}" placeholder="https://..."></div>
          <div class="reg-field"><label>Display Order</label><input class="reg-input" id="tmOrder" type="number" value="${m.display_order}"></div>
        </div>
        <div class="reg-field"><label>Short Biography</label><textarea class="reg-input" id="tmBio" rows="2" maxlength="600">${esc(m.biography || '')}</textarea></div>
        ${createImageSourceMarkup('tmPhoto', { initialUrl: initialPhotoUrl, initialSource: initialPhotoSrc, title: 'Portrait Photograph' })}
        <label class="reg-consent" style="margin: 4px 0;">
          <input id="tmPublished" type="checkbox" ${m.is_published ? 'checked' : ''}>
          <span>Publish immediately on public Events page</span>
        </label>
        <div class="admin-preview-box">
          <small style="display:block; margin-bottom:8px; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.12em;">Live Compact Card Preview</small>
          <div id="tmCardPreview"></div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button class="pill" type="button" id="tmCancelBtn">Cancel</button>
          <button class="pill primary" type="submit" id="tmSaveBtn">Save Member</button>
        </div>
      </form>
      `,
      (root) => {
        const previewHost = root.querySelector('#tmCardPreview');
        let activePreviewUrl = initialPhotoUrl;

        function refreshPreview() {
          const cat = root.querySelector('#tmCat').value;
          const isBearer = cat === 'office_bearer';
          const name = root.querySelector('#tmName').value.trim() || 'Member Name';
          const desig = root.querySelector('#tmDesig').value.trim() || 'Designation';
          const team = root.querySelector('#tmTeam').value.trim();
          const dept = root.querySelector('#tmDept').value.trim();
          const year = root.querySelector('#tmYear').value.trim();
          const hasLi = Boolean(root.querySelector('#tmLinkedin').value.trim());
          const hasGh = Boolean(root.querySelector('#tmGithub').value.trim());
          const hasEm = Boolean(root.querySelector('#tmEmail').value.trim());
          const badgeText = isBearer ? desig : (team || dept || 'VVISC Team');
          const subRole = isBearer ? [dept, year].filter(Boolean).join(' · ') : `${desig}${year ? ` · ${year}` : ''}`;
          previewHost.innerHTML = `
            <div class="team-card ${isBearer ? 'team-card--bearer' : 'team-card--lead'} is-in" style="max-width:255px; min-height:245px; margin:auto; opacity:1; transform:none;">
              ${!isBearer ? `<span class="team-card__dept-badge">${esc(badgeText)}</span>` : ''}
              <div class="team-portrait-wrap" style="width:${isBearer ? '92px' : '84px'};height:${isBearer ? '92px' : '84px'};margin:0 auto 10px;">
                <div class="team-portrait-ring"></div>
                <div class="team-portrait-frame">${activePreviewUrl ? `<img src="${esc(activePreviewUrl)}" alt="">` : `<span class="team-portrait-initials">${esc(name.slice(0, 2).toUpperCase())}</span>`}</div>
              </div>
              <h4 class="team-card__name" style="margin:0 0 4px;">${esc(name)}</h4>
              <div class="team-card__role" style="margin-bottom:4px;">${esc(isBearer ? desig : subRole)}</div>
              ${isBearer && subRole ? `<div class="team-card__meta" style="margin-bottom:10px;">${esc(subRole)}</div>` : ''}
              <div style="display:flex; justify-content:center; gap:8px; margin-top:auto; padding-top:8px;">
                ${hasLi ? '<span class="admin-badge">in</span>' : ''}
                ${hasGh ? '<span class="admin-badge">gh</span>' : ''}
                ${hasEm ? '<span class="admin-badge">@</span>' : ''}
              </div>
            </div>
          `;
        }

        const photoWidget = bindImageSourceWidget(root, 'tmPhoto', {
          initialUrl: initialPhotoUrl,
          initialSource: initialPhotoSrc,
          onPreviewChange: (url) => { activePreviewUrl = url; refreshPreview(); }
        });

        ['#tmName', '#tmDesig', '#tmCat', '#tmTeam', '#tmDept', '#tmYear', '#tmLinkedin', '#tmGithub', '#tmEmail'].forEach((sel) => {
          root.querySelector(sel).addEventListener('input', refreshPreview);
          root.querySelector(sel).addEventListener('change', refreshPreview);
        });
        refreshPreview();
        root.querySelector('#tmCancelBtn').addEventListener('click', () => closeModal(false));

        root.querySelector('#teamEditorForm').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const saveBtn = root.querySelector('#tmSaveBtn');
          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving…';
          try {
            const imgState = photoWidget.getState();
            let nextPhotoPath = imgState.removed ? null : (m.photo_path || null);
            let nextPhotoUrl = imgState.removed ? null : (m.photo_url || null);
            let nextSourceType = m.photo_source_type || 'upload';

            if (imgState.sourceType === 'upload' && imgState.files[0]) {
              photoWidget.setProgress(8, 'Compressing & uploading portrait…');
              const uploaded = await window.VyomaSupabase.uploadStorageImage('team-photos', imgState.files[0], 'profiles', (pct) => {
                photoWidget.setProgress(pct, `Uploading… ${pct}%`);
              });
              // Keep previous media until explicitly cleaned up.
              nextPhotoPath = uploaded;
              nextPhotoUrl = null;
              nextSourceType = 'upload';
            } else if (imgState.sourceType === 'external') {
              const rawUrl = root.querySelector('#tmPhotoUrlInput').value.trim();
              if (rawUrl) {
                const verified = imgState.externalVerified ? imgState.externalUrl : await photoWidget.verifyExternalUrl(false);
                if (!verified) throw new Error('Load and verify the external portrait image URL before saving.');
                nextPhotoUrl = verified;
                nextPhotoPath = null;
                nextSourceType = 'external';
              } else {
                nextPhotoUrl = null;
                nextPhotoPath = null;
              }
            }

            const rawLi = root.querySelector('#tmLinkedin').value.trim();
            const safeLi = rawLi ? window.VyomaSupabase.sanitizeUrl(rawLi, { linkedinOnly: true }) : '';
            if (rawLi && !safeLi) throw new Error('LinkedIn URL must begin with https://linkedin.com/...');

            const rawGh = root.querySelector('#tmGithub').value.trim();
            const safeGh = rawGh ? window.VyomaSupabase.sanitizeUrl(rawGh) : '';

            const rawSocial = root.querySelector('#tmSocial').value.trim();
            const safeSocial = rawSocial ? window.VyomaSupabase.sanitizeUrl(rawSocial) : '';
            const nextCat = root.querySelector('#tmCat').value;

            const nextLinks = {};
            if (safeGh) nextLinks.github = safeGh;
            if (safeSocial) nextLinks.website = safeSocial;

            const payload = {
              full_name: root.querySelector('#tmName').value.trim(),
              designation: root.querySelector('#tmDesig').value.trim(),
              category: nextCat,
              team_name: root.querySelector('#tmTeam').value.trim() || null,
              department: root.querySelector('#tmDept').value.trim() || null,
              academic_year: root.querySelector('#tmYear').value.trim() || null,
              biography: root.querySelector('#tmBio').value.trim() || null,
              photo_path: nextPhotoPath,
              photo_url: nextPhotoUrl,
              photo_source_type: nextSourceType,
              linkedin_url: safeLi || null,
              public_email: window.VyomaSupabase.sanitizeEmail(root.querySelector('#tmEmail').value) || null,
              extra_links: nextLinks,
              display_order: Number(root.querySelector('#tmOrder').value || 0),
              is_published: Boolean(root.querySelector('#tmPublished').checked)
            };

            const res = existing
              ? await saveCmsRecord('team_members', 'update', payload, 'id', m.id)
              : await saveCmsRecord('team_members', 'insert', payload);
            if (res.error) throw res.error;
            showToast('success', existing ? 'Team member updated.' : 'Team member added.');
            closeModal(true);
            await renderEventsCmsHub(nextCat === 'office_bearer' ? 'office_bearers' : 'team_leads');
          } catch (err) {
            showToast('error', err?.message || 'Could not save member.');
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Member';
          }
        });
      },
      { trackDirty: true }
    );
  }

  /* ------------------------------------------------------------------------
     6. Centralized Media Library Tab
     ------------------------------------------------------------------------ */
  const mediaFilterState = { q: '', scope: 'all', source: 'all' };

  function renderMediaLibraryTabHtml(events, allPhotos, allTeam) {
    const q = mediaFilterState.q.toLowerCase();
    const items = [];

    allPhotos.forEach((p) => {
      const ev = events.find((e) => e.id === p.event_id);
      const url = window.VyomaSupabase.resolveRecordImage('event-photos', p, { pathField: 'image_path', urlField: 'image_url' });
      const srcType = p.source_type || (p.image_url && !p.image_path ? 'external' : 'upload');
      items.push({
        kind: 'gallery',
        id: p.id,
        url,
        rawRef: p.image_path || p.image_url || '',
        bucket: 'event-photos',
        sourceType: srcType,
        badge: ev ? ev.milestone_label : 'Journey Event',
        title: p.caption || ev?.event_name || 'Untitled Photograph',
        altText: p.alt_text || '',
        isPublished: p.is_published,
        isCover: Boolean(p.is_cover),
        record: p
      });
    });

    allTeam.forEach((m) => {
      const url = window.VyomaSupabase.resolveRecordImage('team-photos', m, { pathField: 'photo_path', urlField: 'photo_url' });
      if (!url) return;
      const srcType = m.photo_source_type || (m.photo_url && !m.photo_path ? 'external' : 'upload');
      items.push({
        kind: m.category === 'office_bearer' ? 'office_bearer' : 'team_lead',
        id: m.id,
        url,
        rawRef: m.photo_path || m.photo_url || '',
        bucket: 'team-photos',
        sourceType: srcType,
        badge: m.category === 'office_bearer' ? 'Office Bearer' : 'Team Lead',
        title: m.full_name,
        altText: m.designation || '',
        isPublished: m.is_published,
        isCover: false,
        record: m
      });
    });

    const filtered = items.filter((item) => {
      if (mediaFilterState.scope !== 'all' && item.kind !== mediaFilterState.scope) return false;
      if (mediaFilterState.source !== 'all' && item.sourceType !== mediaFilterState.source) return false;
      if (q) {
        const hay = `${item.title} ${item.altText} ${item.badge} ${item.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return `
      <section class="admin-panel">
        <div class="admin-panel__head">
          <div>
            <h3>Media Library (${filtered.length} assets)</h3>
            <p style="font-size:12.5px; color:var(--text-secondary); margin:4px 0 0;">Manage uploaded Storage photos &amp; external image URLs with reference-checked deletion.</p>
          </div>
          <button class="pill primary" type="button" id="mlAddAssetBtn" ${events.length === 0 ? 'disabled' : ''}>+ Add Media Asset</button>
        </div>

        <div class="admin-toolbar">
          <input class="reg-input" id="mlSearchInput" placeholder="Search caption, name, event, or URL…" value="${esc(mediaFilterState.q)}">
          <select class="reg-input" id="mlScopeFilter">
            <option value="all" ${mediaFilterState.scope === 'all' ? 'selected' : ''}>All Categories</option>
            <option value="gallery" ${mediaFilterState.scope === 'gallery' ? 'selected' : ''}>Journey Event Photos</option>
            <option value="office_bearer" ${mediaFilterState.scope === 'office_bearer' ? 'selected' : ''}>Office Bearer Portraits</option>
            <option value="team_lead" ${mediaFilterState.scope === 'team_lead' ? 'selected' : ''}>Team Lead Portraits</option>
          </select>
          <select class="reg-input" id="mlSourceFilter">
            <option value="all" ${mediaFilterState.source === 'all' ? 'selected' : ''}>All Sources</option>
            <option value="upload" ${mediaFilterState.source === 'upload' ? 'selected' : ''}>Uploaded Storage</option>
            <option value="external" ${mediaFilterState.source === 'external' ? 'selected' : ''}>External URLs</option>
          </select>
        </div>

        ${
          filtered.length === 0
            ? '<div class="admin-empty">No media assets match your current filter.</div>'
            : `<div class="admin-cards-grid">
                ${filtered.map((item) => `
                  <article class="admin-media-card">
                    <img src="${esc(item.url)}" alt="${esc(item.altText || item.title)}" loading="lazy">
                    <div class="admin-media-card__body">
                      <div style="display:flex; justify-content:space-between; gap:4px; align-items:center;">
                        <small style="color:var(--gold-contrast); font-weight:700;">${esc(item.badge)}</small>
                        <span class="admin-badge">${item.sourceType === 'external' ? 'URL' : 'Upload'}${item.isCover ? ' · ★' : ''}</span>
                      </div>
                      <strong>${esc(item.title)}</strong>
                      <div class="admin-actions-row">
                        <button class="admin-btn-sm" type="button" data-ml-copy="${esc(item.url)}">Copy URL</button>
                        ${item.kind === 'gallery' ? `
                          <button class="admin-btn-sm" type="button" data-ml-reuse="${esc(item.id)}">Reuse</button>
                          <button class="admin-btn-sm" type="button" data-ml-caption="${esc(item.id)}">Caption</button>
                          <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-ml-del="${esc(item.id)}">Delete</button>
                        ` : `
                          <button class="admin-btn-sm" type="button" data-ml-edit-member="${esc(item.id)}" data-cat="${esc(item.kind)}">Edit Member</button>
                        `}
                      </div>
                    </div>
                  </article>
                `).join('')}
              </div>`
        }
      </section>
    `;
  }

  function bindMediaLibraryTabEvents(events, allPhotos, allTeam) {
    const applyFilter = () => {
      mediaFilterState.q = document.getElementById('mlSearchInput').value.trim();
      mediaFilterState.scope = document.getElementById('mlScopeFilter').value;
      mediaFilterState.source = document.getElementById('mlSourceFilter').value;
      renderEventsCmsHub('media_library');
    };
    document.getElementById('mlSearchInput').addEventListener('change', applyFilter);
    document.getElementById('mlScopeFilter').addEventListener('change', applyFilter);
    document.getElementById('mlSourceFilter').addEventListener('change', applyFilter);

    document.getElementById('mlAddAssetBtn')?.addEventListener('click', () => {
      openModal(
        'Add Media Asset to Event Milestone',
        `
        <form id="mlAddForm" style="display:grid; gap:14px;">
          <div class="reg-field">
            <label>Assign to Journey Milestone *</label>
            <select class="reg-input" id="mlEventId" required>
              ${events.map((e) => `<option value="${esc(e.id)}">${esc(e.milestone_label)} — ${esc(e.event_name)}</option>`).join('')}
            </select>
          </div>
          ${createImageSourceMarkup('mlAsset', { multiple: true, title: 'Image File(s) or External URL' })}
          <div class="reg-grid">
            <div class="reg-field"><label>Caption</label><input class="reg-input" id="mlCaption" placeholder="Highlight caption"></div>
            <div class="reg-field"><label>Alt Text</label><input class="reg-input" id="mlAlt" placeholder="Accessible description"></div>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="pill" type="button" id="mlCancelBtn">Cancel</button>
            <button class="pill primary" type="submit" id="mlSubmitBtn">Save Media Asset</button>
          </div>
        </form>
        `,
        (root) => {
          const widget = bindImageSourceWidget(root, 'mlAsset', {});
          root.querySelector('#mlCancelBtn').addEventListener('click', () => closeModal(false));
          root.querySelector('#mlAddForm').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const btn = root.querySelector('#mlSubmitBtn');
            btn.disabled = true;
            btn.textContent = 'Saving…';
            try {
              const eventId = root.querySelector('#mlEventId').value;
              const cap = root.querySelector('#mlCaption').value.trim();
              const alt = root.querySelector('#mlAlt').value.trim();
              const st = widget.getState();

              if (st.sourceType === 'upload') {
                if (!st.files.length) throw new Error('Select image file(s) or switch to Option B: External URL.');
                for (let i = 0; i < st.files.length; i++) {
                  const file = st.files[i];
                  widget.setProgress(5, `Uploading ${i + 1} of ${st.files.length}…`);
                  const path = await window.VyomaSupabase.uploadStorageImage('event-photos', file, 'gallery', (pct) => {
                    widget.setProgress(pct, `Uploading ${file.name} (${pct}%)`);
                  });
                  const ins = await saveCmsRecord('event_gallery', 'insert', {
                    event_id: eventId,
                    image_path: path,
                    image_url: null,
                    source_type: 'upload',
                    caption: cap || file.name.replace(/\.[^.]+$/, ''),
                    alt_text: alt || cap || 'VVISC 2026 event photograph',
                    display_order: allPhotos.length + i + 1,
                    is_published: true
                  });
                  if (ins.error) throw ins.error;
                }
              } else {
                const rawUrl = root.querySelector('#mlAssetUrlInput').value.trim();
                if (!rawUrl) throw new Error('Enter an external image URL.');
                const verified = st.externalVerified ? st.externalUrl : await widget.verifyExternalUrl(false);
                if (!verified) throw new Error('Load and verify the external URL before saving.');
                const ins = await saveCmsRecord('event_gallery', 'insert', {
                  event_id: eventId,
                  image_path: null,
                  image_url: verified,
                  source_type: 'external',
                  caption: cap || 'VVISC 2026 Highlight',
                  alt_text: alt || cap || 'VVISC 2026 event photograph',
                  display_order: allPhotos.length + 1,
                  is_published: true
                });
                if (ins.error) throw ins.error;
              }
              showToast('success', 'Media asset saved to library.');
              closeModal(true);
              await renderEventsCmsHub('media_library');
            } catch (err) {
              showToast('error', err?.message || 'Save failed.');
              btn.disabled = false;
              btn.textContent = 'Save Media Asset';
            }
          });
        },
        { trackDirty: true }
      );
    });

    viewContainer.querySelectorAll('[data-ml-copy]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(b.dataset.mlCopy);
          showToast('success', 'Image URL copied to clipboard.');
        } catch (_) {
          showToast('info', b.dataset.mlCopy);
        }
      });
    });

    viewContainer.querySelectorAll('[data-ml-caption]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = allPhotos.find((x) => x.id === b.dataset.mlCaption);
        if (p) openMediaCaptionModal(p, () => renderEventsCmsHub('media_library'));
      });
    });

    viewContainer.querySelectorAll('[data-ml-reuse]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = allPhotos.find((x) => x.id === b.dataset.mlReuse);
        if (!p) return;
        openModal(
          'Reuse Image in Another Milestone',
          `
          <form id="reuseImgForm" style="display:grid; gap:14px;">
            <div class="reg-field">
              <label>Target Event Milestone *</label>
              <select class="reg-input" id="reuseEvId" required>
                ${events.map((e) => `<option value="${esc(e.id)}" ${e.id === p.event_id ? 'disabled' : ''}>${esc(e.milestone_label)} — ${esc(e.event_name)}</option>`).join('')}
              </select>
            </div>
            <label class="reg-consent" style="margin:0;"><input id="reuseAsCover" type="checkbox"><span>Also set as cover photograph for target milestone</span></label>
            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button class="pill" type="button" id="reuseCancel">Cancel</button>
              <button class="pill primary" type="submit">Attach Copy</button>
            </div>
          </form>
          `,
          (root) => {
            root.querySelector('#reuseCancel').addEventListener('click', () => closeModal(false));
            root.querySelector('#reuseImgForm').addEventListener('submit', async (e) => {
              e.preventDefault();
              const targetEvId = root.querySelector('#reuseEvId').value;
              const asCover = Boolean(root.querySelector('#reuseAsCover').checked);
              const payload = {
                event_id: targetEvId,
                image_path: p.image_path || null,
                image_url: p.image_url || null,
                source_type: p.source_type || (p.image_url && !p.image_path ? 'external' : 'upload'),
                caption: p.caption,
                alt_text: p.alt_text,
                display_order: allPhotos.length + 1,
                is_cover: asCover,
                is_published: true
              };
              const ins = await saveCmsRecord('event_gallery', 'insert', payload);
              if (ins.error) return showToast('error', ins.error.message);
              if (asCover) {
                await saveCmsRecord('events', 'update', {
                  cover_image_path: p.image_path || null,
                  cover_image_url: p.image_url || null,
                  cover_image_source_type: payload.source_type
                }, 'id', targetEvId);
              }
              showToast('success', 'Image attached to target milestone without duplicating storage.');
              closeModal(true);
              renderEventsCmsHub('media_library');
            });
          }
        );
      });
    });

    viewContainer.querySelectorAll('[data-ml-del]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = allPhotos.find((x) => x.id === b.dataset.mlDel);
        if (p) deleteGalleryPhotoWithCheck(p, () => renderEventsCmsHub('media_library'));
      });
    });

    viewContainer.querySelectorAll('[data-ml-edit-member]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = allTeam.find((x) => x.id === b.dataset.mlEditMember);
        if (m) openTeamEditor(m, m.display_order, m.category);
      });
    });
  }

  function openMediaCaptionModal(photo, onDone) {
    openModal(
      'Edit Photograph Metadata',
      `
      <form id="mediaCapForm" style="display:grid; gap:14px;">
        <div class="reg-field"><label>Caption</label><input class="reg-input" id="mcCaption" value="${esc(photo.caption || '')}"></div>
        <div class="reg-field"><label>Alt Text</label><input class="reg-input" id="mcAlt" value="${esc(photo.alt_text || '')}"></div>
        <label class="reg-consent" style="margin:0;"><input id="mcPub" type="checkbox" ${photo.is_published !== false ? 'checked' : ''}><span>Published</span></label>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button class="pill" type="button" id="mcCancel">Cancel</button>
          <button class="pill primary" type="submit">Save Metadata</button>
        </div>
      </form>
      `,
      (root) => {
        const sb = window.VyomaSupabase.requireClient();
        root.querySelector('#mcCancel').addEventListener('click', () => closeModal(false));
        root.querySelector('#mediaCapForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const { error } = await sb.from('event_gallery').update({
            caption: root.querySelector('#mcCaption').value.trim() || null,
            alt_text: root.querySelector('#mcAlt').value.trim() || null,
            is_published: Boolean(root.querySelector('#mcPub').checked)
          }).eq('id', photo.id);
          if (error) return showToast('error', error.message);
          showToast('success', 'Photograph metadata updated.');
          closeModal(true);
          if (typeof onDone === 'function') await onDone();
        });
      },
      { trackDirty: true }
    );
  }

  async function deleteGalleryPhotoWithCheck(photo, onDone) {
    const sb = window.VyomaSupabase.requireClient();
    const targetRef = photo.image_path || photo.image_url || '';
    const refCount = targetRef ? await window.VyomaSupabase.checkMediaUsageCount(targetRef) : 0;
    const msg = refCount > 1
      ? `This image is currently referenced ${refCount} times (other milestones or covers). Deleting this entry will only remove it from this gallery and keep the file intact.`
      : 'Permanently delete this photograph from this milestone?';

    confirmAction('Delete Photograph', msg, async () => {
      if (photo.image_path && refCount <= 1) {
        await window.VyomaSupabase.deleteStorageImage('event-photos', photo.image_path).catch(() => {});
      }
      const { error } = await sb.from('event_gallery').delete().eq('id', photo.id);
      if (error) throw error;
      showToast('success', 'Photograph deleted.');
      if (typeof onDone === 'function') await onDone();
    });
  }

  /* ------------------------------------------------------------------------
     6. Contact Messages
     ------------------------------------------------------------------------ */
  async function renderMessagesManager() {
    const sb = window.VyomaSupabase.requireClient();
    const { data, error } = await sb.from('contact_messages').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const msgs = data || [];

    viewContainer.innerHTML = `
      <section class="admin-panel">
        <div class="admin-panel__head"><h3>Contact Messages (${msgs.length})</h3></div>
        ${
          msgs.length === 0
            ? '<div class="admin-empty">No contact inquiries received yet.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Sender</th><th>Subject &amp; Message</th><th>Status</th><th>Received</th><th>Actions</th></tr></thead>
                <tbody>
                  ${msgs.map((m) => `
                    <tr>
                      <td><strong>${esc(m.sender_name)}</strong><br><small style="color:var(--text-secondary)">${esc(m.email)}</small></td>
                      <td><strong>${esc(m.subject)}</strong><br><small style="color:var(--text-secondary)">${esc(m.message)}</small></td>
                      <td>
                        <select class="reg-input msg-status-sel" data-id="${esc(m.id)}" style="padding:5px 8px;font-size:12px;">
                          ${['new', 'in_review', 'resolved', 'archived'].map((s) => `<option value="${s}" ${m.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                        </select>
                      </td>
                      <td>${new Date(m.created_at).toLocaleString()}</td>
                      <td><button class="admin-btn-sm admin-btn-sm--danger" type="button" data-del-msg="${esc(m.id)}">Delete</button></td>
                    </tr>`).join('')}
                </tbody></table></div>`
        }
      </section>
    `;

    viewContainer.querySelectorAll('.msg-status-sel').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await sb.from('contact_messages').update({ status: sel.value }).eq('id', sel.dataset.id);
      });
    });

    viewContainer.querySelectorAll('[data-del-msg]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmAction('Delete Message', 'Permanently delete this contact message?', async () => {
          await sb.from('contact_messages').delete().eq('id', b.dataset.delMsg);
          await renderMessagesManager();
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. Safe Structured Website Settings (No Arbitrary HTML/JS/SQL)
     ------------------------------------------------------------------------ */
  async function renderSettingsManager() {
    const sb = window.VyomaSupabase.requireClient();
    const { data, error } = await sb.from('site_settings').select('*');
    if (error) throw error;
    const map = {};
    (data || []).forEach((r) => { map[r.setting_key] = r.setting_value || {}; });

    const regOpen = map.registration_open || { enabled: true, notice: '' };
    const eventInfo = map.event_info || { title: 'VYOMA 2K27', dates: '23–25 January 2027', venue: 'VVITU' };
    const contactInfo = map.contact_info || { faculty_coordinator: 'Dr. G. Somasekhar', chapter: 'VVISC IUCEE Student Chapter', email: '' };
    const social = map.social_links || { instagram: 'https://www.instagram.com/vvisc_vvitu/', instagram_handle: '@vvisc_vvitu' };
    const ann = map.announcement || { enabled: false, message: '' };
    const deadline = map.registration_deadline || { label: '18 January 2027', deadline: '' };
    const ext = map.external_registration_url || { url: '' };
    const rules = map.team_rules || { min_size: 2, max_size: 4, allow_individual: true };

    viewContainer.innerHTML = `
      <form class="admin-panel" id="siteSettingsForm" style="display:grid; gap:18px;">
        <div class="admin-panel__head"><h3>Public Website Settings</h3><button class="pill primary" type="submit" id="saveSettingsBtn">Save Settings</button></div>
        <div class="reg-grid">
          <div class="reg-field">
            <label>Registration Status</label>
            <select class="reg-input" id="ssRegEnabled">
              <option value="true" ${regOpen.enabled !== false ? 'selected' : ''}>Open</option>
              <option value="false" ${regOpen.enabled === false ? 'selected' : ''}>Closed</option>
            </select>
          </div>
          <div class="reg-field"><label>Registration Status Notice</label><input class="reg-input" id="ssRegNotice" value="${esc(regOpen.notice || '')}"></div>
          <div class="reg-field"><label>Announcement Banner</label><select class="reg-input" id="ssAnnEnabled"><option value="false" ${!ann.enabled ? 'selected' : ''}>Hidden</option><option value="true" ${ann.enabled ? 'selected' : ''}>Visible</option></select></div>
          <div class="reg-field"><label>Announcement Message (Plain Text)</label><input class="reg-input" id="ssAnnMsg" value="${esc(ann.message || '')}"></div>
          <div class="reg-field"><label>Event Dates Label</label><input class="reg-input" id="ssEventDates" value="${esc(eventInfo.dates || '')}"></div>
          <div class="reg-field"><label>Registration Deadline Label</label><input class="reg-input" id="ssDeadlineLabel" value="${esc(deadline.label || '')}"></div>
          <div class="reg-field"><label>Faculty Coordinator</label><input class="reg-input" id="ssCoord" value="${esc(contactInfo.faculty_coordinator || '')}"></div>
          <div class="reg-field"><label>Public Contact Email</label><input class="reg-input" id="ssContactEmail" type="email" value="${esc(contactInfo.email || '')}"></div>
          <div class="reg-field"><label>Instagram URL</label><input class="reg-input" id="ssInstaUrl" type="url" value="${esc(social.instagram || '')}"></div>
          <div class="reg-field"><label>Instagram Handle</label><input class="reg-input" id="ssInstaHandle" value="${esc(social.instagram_handle || '')}"></div>
          <div class="reg-field"><label>Min Team Size</label><input class="reg-input" id="ssMinSize" type="number" min="1" max="4" value="${rules.min_size ?? 2}"></div>
          <div class="reg-field"><label>Max Team Size</label><input class="reg-input" id="ssMaxSize" type="number" min="1" max="4" value="${rules.max_size ?? 4}"></div>
          <div class="reg-field"><label>Allow Individual Registration</label><select class="reg-input" id="ssAllowIndiv"><option value="true" ${rules.allow_individual !== false ? 'selected' : ''}>Yes</option><option value="false" ${rules.allow_individual === false ? 'selected' : ''}>No</option></select></div>
          <div class="reg-field"><label>External Registration URL (Optional)</label><input class="reg-input" id="ssExtUrl" type="url" value="${esc(ext.url || '')}"></div>
        </div>
      </form>
    `;

    document.getElementById('siteSettingsForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = document.getElementById('saveSettingsBtn');
      btn.disabled = true; btn.textContent = 'Saving…';
      try {
        const upserts = [
          { setting_key: 'registration_open', setting_value: { enabled: document.getElementById('ssRegEnabled').value === 'true', notice: document.getElementById('ssRegNotice').value.trim() }, is_public: true },
          { setting_key: 'announcement', setting_value: { enabled: document.getElementById('ssAnnEnabled').value === 'true', message: document.getElementById('ssAnnMsg').value.trim() }, is_public: true },
          { setting_key: 'event_info', setting_value: { title: 'VYOMA 2K27', dates: document.getElementById('ssEventDates').value.trim(), venue: 'VVITU' }, is_public: true },
          { setting_key: 'registration_deadline', setting_value: { label: document.getElementById('ssDeadlineLabel').value.trim(), deadline: deadline.deadline || '' }, is_public: true },
          { setting_key: 'contact_info', setting_value: { faculty_coordinator: document.getElementById('ssCoord').value.trim(), chapter: 'VVISC IUCEE Student Chapter', email: window.VyomaSupabase.sanitizeEmail(document.getElementById('ssContactEmail').value) }, is_public: true },
          { setting_key: 'social_links', setting_value: { instagram: window.VyomaSupabase.sanitizeUrl(document.getElementById('ssInstaUrl').value), instagram_handle: document.getElementById('ssInstaHandle').value.trim() }, is_public: true },
          { setting_key: 'team_rules', setting_value: { min_size: Number(document.getElementById('ssMinSize').value || 2), max_size: Number(document.getElementById('ssMaxSize').value || 4), allow_individual: document.getElementById('ssAllowIndiv').value === 'true' }, is_public: true },
          { setting_key: 'external_registration_url', setting_value: { url: window.VyomaSupabase.sanitizeUrl(document.getElementById('ssExtUrl').value) }, is_public: true }
        ];
        const { error: uErr } = await sb.from('site_settings').upsert(upserts, { onConflict: 'setting_key' });
        if (uErr) throw uErr;
        alert('Website settings saved.');
      } catch (err) {
        alert(err?.message || 'Error saving settings.');
      } finally {
        btn.disabled = false; btn.textContent = 'Save Settings';
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Super-Admin Restricted Administrator Management
     ------------------------------------------------------------------------ */
  const adminFilterState = { q: '', role: '', status: '' };

  async function renderAdminManagement() {
    if (currentAdmin?.role !== 'super_administrator') {
      viewContainer.innerHTML = `<div class="admin-panel"><div class="reg-alert reg-alert--error">Access restricted to Super Administrators.</div></div>`;
      return;
    }

    const sb = window.VyomaSupabase.requireClient();
    const { data, error } = await sb.from('admin_users').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    const allAdmins = data || [];
    const activeSuperCount = allAdmins.filter((a) => a.role === 'super_administrator' && a.is_active).length;

    const q = adminFilterState.q.toLowerCase();
    const filteredAdmins = allAdmins.filter((a) => {
      if (adminFilterState.role && a.role !== adminFilterState.role) return false;
      if (adminFilterState.status === 'active' && !a.is_active) return false;
      if (adminFilterState.status === 'disabled' && a.is_active) return false;
      if (q) {
        const hay = `${a.full_name || ''} ${a.email || ''} ${a.user_id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    viewContainer.innerHTML = `
      <section class="admin-panel">
        <div class="admin-panel__head">
          <div>
            <h3>Authorized Administrators (${filteredAdmins.length} / ${allAdmins.length})</h3>
            <p style="font-size:12.5px; color:var(--text-secondary); margin:4px 0 0;">Accounts are provisioned cleanly via the Edge Function without manual UUID copy-pasting.</p>
          </div>
          <button class="pill primary" type="button" id="addAdminBtn">+ Create Administrator Account</button>
        </div>

        <div class="admin-toolbar">
          <input class="reg-input" id="admSearchInput" placeholder="Search full name or email…" value="${esc(adminFilterState.q)}">
          <select class="reg-input" id="admRoleFilter">
            <option value="">All Roles</option>
            <option value="super_administrator" ${adminFilterState.role === 'super_administrator' ? 'selected' : ''}>Super Administrator</option>
            <option value="administrator" ${adminFilterState.role === 'administrator' ? 'selected' : ''}>Administrator</option>
          </select>
          <select class="reg-input" id="admStatusFilter">
            <option value="">All Statuses</option>
            <option value="active" ${adminFilterState.status === 'active' ? 'selected' : ''}>Active</option>
            <option value="disabled" ${adminFilterState.status === 'disabled' ? 'selected' : ''}>Disabled</option>
          </select>
        </div>

        ${
          filteredAdmins.length === 0
            ? '<div class="admin-empty">No administrator accounts match your filters.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Full Name &amp; Email</th><th>Role</th><th>Status</th><th>Created</th><th>Last Sign-In</th><th>Actions</th></tr></thead>
                <tbody>
                  ${filteredAdmins.map((a) => {
                    const isSelf = a.user_id === currentAdmin.user_id;
                    const isLastSuper = a.role === 'super_administrator' && a.is_active && activeSuperCount <= 1;
                    const lockDemote = isLastSuper;
                    return `
                    <tr>
                      <td>
                        <strong>${esc(a.full_name || 'Administrator')}</strong>
                        ${isSelf ? '<span class="admin-badge" style="margin-left:6px;">You</span>' : ''}
                        <br><small style="color:var(--text-secondary)">${esc(a.email || '—')}</small>
                      </td>
                      <td>
                        <select class="reg-input adm-role-sel" data-uid="${esc(a.user_id)}" ${lockDemote ? 'disabled title="At least one active super administrator is required"' : ''} style="padding:5px 8px;font-size:12px;">
                          <option value="administrator" ${a.role === 'administrator' ? 'selected' : ''}>administrator</option>
                          <option value="super_administrator" ${a.role === 'super_administrator' ? 'selected' : ''}>super_administrator</option>
                        </select>
                      </td>
                      <td>
                        <button class="admin-btn-sm" type="button" data-adm-active="${esc(a.user_id)}" data-val="${a.is_active ? '1' : '0'}" ${(isSelf || lockDemote) ? 'disabled' : ''}>
                          ${a.is_active ? 'Active ✓' : 'Disabled'}
                        </button>
                      </td>
                      <td>${a.created_at ? new Date(a.created_at).toLocaleDateString() : '—'}</td>
                      <td>${a.last_sign_in_at ? new Date(a.last_sign_in_at).toLocaleString() : '<span style="color:var(--text-secondary)">Not synced</span>'}</td>
                      <td>
                        <div class="admin-actions-row">
                          <button class="admin-btn-sm" type="button" data-edit-adm="${esc(a.user_id)}">Edit</button>
                          <button class="admin-btn-sm" type="button" data-reset-adm="${esc(a.email || '')}">Reset Password</button>
                          <button class="admin-btn-sm admin-btn-sm--danger" type="button" data-del-adm="${esc(a.user_id)}" data-email="${esc(a.email || '')}" ${(isSelf || lockDemote) ? 'disabled' : ''}>Revoke</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody></table></div>`
        }
      </section>
    `;

    const applyAdminFilters = () => {
      adminFilterState.q = document.getElementById('admSearchInput').value.trim();
      adminFilterState.role = document.getElementById('admRoleFilter').value;
      adminFilterState.status = document.getElementById('admStatusFilter').value;
      renderAdminManagement();
    };
    document.getElementById('admSearchInput').addEventListener('change', applyAdminFilters);
    document.getElementById('admRoleFilter').addEventListener('change', applyAdminFilters);
    document.getElementById('admStatusFilter').addEventListener('change', applyAdminFilters);

    document.getElementById('addAdminBtn').addEventListener('click', () => {
      openModal(
        'Create Administrator Account',
        `
        <form id="createAdminForm" style="display:grid; gap:14px;">
          <div id="caErrorBox" class="reg-alert reg-alert--error" hidden></div>
          <div id="caExistingBox" class="reg-alert reg-alert--info" hidden>
            <p style="margin:0 0 8px;">An authentication account already exists for this email address. Authorize that existing user as an administrator without changing their password?</p>
            <button class="pill primary" type="button" id="caAuthorizeExistingBtn">Authorize Existing Auth User</button>
          </div>
          <div class="reg-grid">
            <div class="reg-field">
              <label for="caFullName">Full Name *</label>
              <input class="reg-input" id="caFullName" required minlength="2" maxlength="120" placeholder="e.g., Ananya Sharma">
            </div>
            <div class="reg-field">
              <label for="caEmail">Email Address *</label>
              <input class="reg-input" id="caEmail" type="email" required placeholder="member@yourdomain.edu">
            </div>
            <div class="reg-field">
              <label for="caPassword">Password * (min 8 chars)</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input class="reg-input" id="caPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Create strong password">
                <button class="admin-btn-sm" type="button" data-toggle-vis="caPassword" aria-label="Show password">Show</button>
              </div>
            </div>
            <div class="reg-field">
              <label for="caConfirmPassword">Confirm Password *</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input class="reg-input" id="caConfirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Repeat password">
                <button class="admin-btn-sm" type="button" data-toggle-vis="caConfirmPassword" aria-label="Show confirm password">Show</button>
              </div>
            </div>
            <div class="reg-field">
              <label for="caRole">Administrator Role *</label>
              <select class="reg-input" id="caRole">
                <option value="administrator">administrator</option>
                <option value="super_administrator">super_administrator</option>
              </select>
            </div>
            <div class="reg-field" style="justify-content:end;">
              <label class="reg-consent" style="margin:0;">
                <input id="caActive" type="checkbox" checked>
                <span>Activate account immediately</span>
              </label>
              <label class="reg-consent" style="margin:6px 0 0;">
                <input id="caConfirmEmail" type="checkbox" checked>
                <span>Auto-confirm email for immediate sign-in</span>
              </label>
            </div>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:4px;">
            <button class="pill" type="button" id="caCancel">Cancel</button>
            <button class="pill primary" type="submit" id="caSubmitBtn">Create Administrator Account</button>
          </div>
        </form>
        `,
        (root) => {
          const errBox = root.querySelector('#caErrorBox');
          const existingBox = root.querySelector('#caExistingBox');
          const submitBtn = root.querySelector('#caSubmitBtn');

          root.querySelectorAll('[data-toggle-vis]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const input = root.querySelector(`#${btn.dataset.toggleVis}`);
              if (!input) return;
              const showing = input.type === 'text';
              input.type = showing ? 'password' : 'text';
              btn.textContent = showing ? 'Show' : 'Hide';
            });
          });

          root.querySelector('#caCancel').addEventListener('click', () => closeModal(false));

          async function runAuthorizeExisting() {
            errBox.hidden = true;
            const authBtn = root.querySelector('#caAuthorizeExistingBtn');
            authBtn.disabled = true;
            authBtn.textContent = 'Authorizing…';
            try {
              const res = await window.VyomaSupabase.invokeCreateAdminUser({
                action: 'authorize_existing',
                full_name: root.querySelector('#caFullName').value.trim(),
                email: root.querySelector('#caEmail').value.trim().toLowerCase(),
                role: root.querySelector('#caRole').value,
                is_active: Boolean(root.querySelector('#caActive').checked)
              });
              showToast('success', `Authorized existing account for ${res.admin?.email || 'administrator'}.`);
              closeModal(true);
              await renderAdminManagement();
            } catch (err) {
              errBox.textContent = err?.message || 'Could not authorize existing user.';
              errBox.hidden = false;
              authBtn.disabled = false;
              authBtn.textContent = 'Authorize Existing Auth User';
            }
          }

          root.querySelector('#caAuthorizeExistingBtn').addEventListener('click', runAuthorizeExisting);

          root.querySelector('#createAdminForm').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            errBox.hidden = true;
            existingBox.hidden = true;

            const fullName = root.querySelector('#caFullName').value.trim();
            const email = root.querySelector('#caEmail').value.trim().toLowerCase();
            const password = root.querySelector('#caPassword').value;
            const confirmPassword = root.querySelector('#caConfirmPassword').value;
            const role = root.querySelector('#caRole').value;
            const isActive = Boolean(root.querySelector('#caActive').checked);
            const confirmEmail = Boolean(root.querySelector('#caConfirmEmail').checked);

            if (!fullName || !email) {
              errBox.textContent = 'Full name and email address are required.';
              errBox.hidden = false;
              return;
            }
            if (password.length < 8) {
              errBox.textContent = 'Password must be at least 8 characters.';
              errBox.hidden = false;
              return;
            }
            if (password !== confirmPassword) {
              errBox.textContent = 'Passwords do not match.';
              errBox.hidden = false;
              return;
            }

            submitBtn.disabled = true;
            submitBtn.textContent = 'Creating Account…';
            try {
              const res = await window.VyomaSupabase.invokeCreateAdminUser({
                action: 'create',
                full_name: fullName,
                email,
                password,
                role,
                is_active: isActive,
                confirm_email: confirmEmail
              });
              showToast('success', `Created ${res.admin?.role || role} account for ${res.admin?.email || email}.`);
              closeModal(true);
              await renderAdminManagement();
            } catch (err) {
              if (err?.code === 'EMAIL_EXISTS' || err?.status === 409) {
                existingBox.hidden = false;
              }
              errBox.textContent = err?.message || 'Could not create administrator account.';
              errBox.hidden = false;
              submitBtn.disabled = false;
              submitBtn.textContent = 'Create Administrator Account';
            }
          });
        },
        { trackDirty: true }
      );
    });

    viewContainer.querySelectorAll('[data-edit-adm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = allAdmins.find((x) => x.user_id === btn.dataset.editAdm);
        if (!a) return;
        const isSelf = a.user_id === currentAdmin.user_id;
        const isLastSuper = a.role === 'super_administrator' && a.is_active && activeSuperCount <= 1;
        openModal(
          `Edit Administrator · ${a.email || a.full_name}`,
          `
          <form id="editAdminForm" style="display:grid; gap:14px;">
            <div class="reg-field"><label>Email Address</label><input class="reg-input" value="${esc(a.email || '')}" disabled></div>
            <div class="reg-field"><label>Full Name *</label><input class="reg-input" id="eaFullName" required value="${esc(a.full_name || '')}"></div>
            <div class="reg-field">
              <label>Role</label>
              <select class="reg-input" id="eaRole" ${isLastSuper ? 'disabled' : ''}>
                <option value="administrator" ${a.role === 'administrator' ? 'selected' : ''}>administrator</option>
                <option value="super_administrator" ${a.role === 'super_administrator' ? 'selected' : ''}>super_administrator</option>
              </select>
            </div>
            <label class="reg-consent" style="margin:0;">
              <input id="eaActive" type="checkbox" ${a.is_active ? 'checked' : ''} ${(isSelf || isLastSuper) ? 'disabled' : ''}>
              <span>Account active</span>
            </label>
            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button class="pill" type="button" id="eaCancel">Cancel</button>
              <button class="pill primary" type="submit" id="eaSave">Save Changes</button>
            </div>
          </form>
          `,
          (root) => {
            root.querySelector('#eaCancel').addEventListener('click', () => closeModal(false));
            root.querySelector('#editAdminForm').addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const saveBtn = root.querySelector('#eaSave');
              saveBtn.disabled = true;
              saveBtn.textContent = 'Saving…';
              const payload = {
                full_name: root.querySelector('#eaFullName').value.trim(),
                role: root.querySelector('#eaRole').value,
                is_active: Boolean(root.querySelector('#eaActive').checked),
                updated_at: new Date().toISOString()
              };
              const { error: uErr } = await saveCmsRecord('admin_users', 'update', payload, 'user_id', a.user_id);
              if (uErr) {
                showToast('error', uErr.message);
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save Changes';
                return;
              }
              showToast('success', 'Administrator profile updated.');
              closeModal(true);
              await renderAdminManagement();
            });
          },
          { trackDirty: true }
        );
      });
    });

    viewContainer.querySelectorAll('.adm-role-sel').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const { error: uErr } = await sb.from('admin_users').update({ role: sel.value }).eq('user_id', sel.dataset.uid);
        if (uErr) {
          showToast('error', uErr.message);
          renderAdminManagement();
        } else {
          showToast('success', `Updated role to ${sel.value}.`);
          renderAdminManagement();
        }
      });
    });

    viewContainer.querySelectorAll('[data-adm-active]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextVal = b.dataset.val !== '1';
        const { error: uErr } = await sb.from('admin_users').update({ is_active: nextVal }).eq('user_id', b.dataset.admActive);
        if (uErr) showToast('error', uErr.message);
        else {
          showToast('success', nextVal ? 'Administrator activated.' : 'Administrator disabled.');
          renderAdminManagement();
        }
      });
    });

    viewContainer.querySelectorAll('[data-reset-adm]').forEach((b) => {
      b.addEventListener('click', async () => {
        const email = b.dataset.resetAdm;
        if (!email) return;
        confirmAction('Send Password Recovery Email', `Send a secure password reset email to ${email}?`, async () => {
          const { error: rErr } = await window.VyomaSupabase.sendAdminPasswordReset(email);
          if (rErr) throw rErr;
          showToast('success', `Password recovery link sent to ${email}.`);
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-adm]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmAction('Revoke Administrator Access', `Remove dashboard authorization for ${b.dataset.email || 'this administrator'}?`, async () => {
          const { error: dErr } = await sb.from('admin_users').delete().eq('user_id', b.dataset.delAdm);
          if (dErr) throw dErr;
          showToast('success', 'Administrator access revoked.');
          await renderAdminManagement();
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. Read-Only Trusted Audit Logs
     ------------------------------------------------------------------------ */
  async function renderAuditLogs() {
    const sb = window.VyomaSupabase.requireClient();
    const { data, error } = await sb.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(120);
    if (error) throw error;
    const logs = data || [];

    viewContainer.innerHTML = `
      <section class="admin-panel">
        <div class="admin-panel__head"><h3>Administrative Audit Trail (${logs.length})</h3></div>
        ${
          logs.length === 0
            ? '<div class="admin-empty">No administrative actions recorded yet.</div>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Timestamp</th><th>Action</th><th>Entity</th><th>Record ID</th><th>Admin UUID</th></tr></thead>
                <tbody>${logs.map((l) => `
                  <tr>
                    <td>${new Date(l.created_at).toLocaleString()}</td>
                    <td><span class="admin-badge">${esc(l.action)}</span></td>
                    <td>${esc(l.entity_type)}</td>
                    <td><code>${esc(l.entity_id || '—')}</code></td>
                    <td><code>${esc(l.admin_user_id || '—')}</code></td>
                  </tr>`).join('')}
                </tbody></table></div>`
        }
      </section>
    `;
  }

  document.addEventListener('DOMContentLoaded', bootAdmin);
})();
