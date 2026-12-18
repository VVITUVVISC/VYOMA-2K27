(() => {
  'use strict';

  document.documentElement.classList.add('js');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SESSION_INTRO_KEY = 'vyoma2k27_intro_seen';

  /* ========================================================================
     1. Cosmic Orbital Navigation System (Shared Across All Pages)
     ======================================================================== */
  const progressBar = document.querySelector('.progress');
  const orbitalTrigger = document.getElementById('orbitalTrigger');

  function updateProgressOnScroll() {
    if (!progressBar) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.width = `${Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100))}%`;
  }

  window.addEventListener('scroll', updateProgressOnScroll, { passive: true });
  updateProgressOnScroll();

  // Ensure a visible top-right "Check Status" pill appears beside "Register Now" on every public page
  try {
    const hud = document.getElementById('orbitalHud');
    const regPill = document.getElementById('globalRegisterBtn');
    const currentSeg = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const isStatusPage = ['track-registration.html', 'check-status.html', 'tract-register.html'].includes(currentSeg);
    let statusLink = document.getElementById('globalCheckStatusBtn');
    if (hud && regPill && !isStatusPage && !statusLink) {
      statusLink = document.createElement('a');
      statusLink.className = 'hud-check-status';
      statusLink.id = 'globalCheckStatusBtn';
      statusLink.href = 'track-registration.html';
      statusLink.setAttribute('aria-label', 'Check your VYOMA 2K27 registration status');
      statusLink.innerHTML = '<span>Check Status</span><span aria-hidden="true">↗</span>';
      hud.insertBefore(statusLink, regPill);
    }
    if (statusLink && !statusLink.dataset.veilWired) {
      statusLink.dataset.veilWired = '1';
      statusLink.addEventListener('click', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0 || prefersReducedMotion.matches) return;
        const veil = document.getElementById('pageTransition');
        if (!veil) return;
        ev.preventDefault();
        veil.classList.add('is-active');
        window.setTimeout(() => {
          window.location.href = statusLink.getAttribute('href') || 'track-registration.html';
        }, 280);
      });
    }
  } catch (_) {}

  if (orbitalTrigger) {
    const ORBITAL_DESTINATIONS = [
      {
        id: 'home',
        num: '01',
        label: 'Home',
        href: 'index.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2.5L14.2 9.8L21.5 12L14.2 14.2L12 21.5L9.8 14.2L2.5 12L9.8 9.8L12 2.5Z"/>
          <circle cx="12" cy="12" r="2.1" stroke-width="1.2"/>
        </svg>`
      },
      {
        id: 'about',
        num: '02',
        label: 'About',
        href: 'index.html#mission',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="5"/>
          <ellipse cx="12" cy="12" rx="10.5" ry="3.8" transform="rotate(-24 12 12)"/>
        </svg>`
      },
      {
        id: 'tracks',
        num: '03',
        label: 'Tracks & Challenges',
        href: 'tracks.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" aria-hidden="true">
          <ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(32 12 12)"/>
          <ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(-32 12 12)"/>
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>
        </svg>`
      },
      {
        id: 'schedule',
        num: '04',
        label: 'Schedule',
        href: 'schedule.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3"/>
          <path d="M8 3V6.5M16 3V6.5M3.5 9.5H20.5"/>
          <circle cx="12" cy="14.5" r="3"/>
          <path d="M12 13v1.6l1.2.8"/>
        </svg>`
      },
      {
        id: 'events',
        num: '05',
        label: 'Events',
        href: 'events.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4.5 17.5C8 16.5 9.6 10.5 13 11.8C16.2 13 16.8 6.8 19.5 5.8" stroke-dasharray="1.5 2.5"/>
          <circle cx="12.6" cy="11.6" r="6.2" stroke-opacity="0.35" stroke-dasharray="6 4"/>
          <circle cx="4.5" cy="17.5" r="1.9" fill="currentColor" stroke="none"/>
          <circle cx="12.6" cy="11.6" r="2.2" fill="currentColor" stroke="none"/>
          <circle cx="19.5" cy="5.8" r="2.2" fill="currentColor" stroke="none"/>
          <circle cx="7.8" cy="7.2" r="1.3" fill="currentColor" stroke="none"/>
          <path d="M7.8 7.2L12.6 11.6" stroke-opacity="0.65"/>
        </svg>`
      },
      {
        id: 'register',
        num: '06',
        label: 'Register',
        href: 'register.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke-dasharray="14 5"/>
          <circle cx="12" cy="12" r="4.5"/>
          <path d="M12 3.5V1.5M12 22.5V20.5M3.5 12H1.5M22.5 12H20.5"/>
          <path d="M12 9.4L12.8 11.2L14.6 12L12.8 12.8L12 14.6L11.2 12.8L9.4 12L11.2 11.2L12 9.4Z" fill="currentColor" stroke="none"/>
        </svg>`
      },
      {
        id: 'track',
        num: '07',
        label: 'Check Status',
        href: 'track-registration.html',
        icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7.2" stroke-dasharray="12 4"/>
          <circle cx="11" cy="11" r="2.3" fill="currentColor" stroke="none"/>
          <path d="M16.4 16.4L21 21"/>
        </svg>`
      }
    ];

    function buildTickMarksSvg() {
      const ticks = [];
      for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const isMajor = deg % 15 === 0;
        const isCardinal = deg % 45 === 0;
        const rOuter = 390;
        const rInner = isCardinal ? 374 : isMajor ? 380 : 385;
        const x1 = (400 + rOuter * Math.cos(rad)).toFixed(1);
        const y1 = (400 + rOuter * Math.sin(rad)).toFixed(1);
        const x2 = (400 + rInner * Math.cos(rad)).toFixed(1);
        const y2 = (400 + rInner * Math.sin(rad)).toFixed(1);
        const stroke = isCardinal ? '#E8C38B' : '#D9DCE8';
        const op = isCardinal ? '0.72' : isMajor ? '0.42' : '0.18';
        const sw = isCardinal ? '1.6' : '1';
        ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${sw}"/>`);
      }
      return ticks.join('');
    }

    function buildOverlayDOM() {
      const veil = document.createElement('div');
      veil.className = 'page-transition-veil';
      veil.id = 'pageTransition';
      veil.setAttribute('aria-hidden', 'true');
      document.body.appendChild(veil);

      const overlay = document.createElement('div');
      overlay.className = 'orbital-overlay';
      overlay.id = 'orbitalOverlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Cosmic Orbital Navigation');
      overlay.setAttribute('aria-hidden', 'true');

      // Active arc centered at 180deg (leftmost horizontal point of r=362 circle: ~163deg to ~197deg)
      const arcR = 362;
      const a1 = (162 * Math.PI) / 180;
      const a2 = (198 * Math.PI) / 180;
      const ax1 = (400 + arcR * Math.cos(a1)).toFixed(1);
      const ay1 = (400 + arcR * Math.sin(a1)).toFixed(1);
      const ax2 = (400 + arcR * Math.cos(a2)).toFixed(1);
      const ay2 = (400 + arcR * Math.sin(a2)).toFixed(1);

      overlay.innerHTML = `
        <div class="orbital-telemetry" aria-hidden="true">
          <span>VYOMA 2K27 · ORBITAL NAVIGATION</span>
          <strong>↑ ↓ PREVIEW &nbsp;·&nbsp; CLICK OR ENTER TO TRAVEL &nbsp;·&nbsp; ESC CLOSE</strong>
        </div>
        <div class="orbital-stage" id="orbitalStage">
          <div class="orbital-hover-zone" id="orbitalHoverZone" aria-hidden="true"></div>
          <svg class="orbital-rings" viewBox="0 0 800 800" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="orbitalGoldArc" x1="0" y1="240" x2="0" y2="560" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.25"/>
                <stop offset="50%" stop-color="#E8C38B" stop-opacity="1"/>
                <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.25"/>
              </linearGradient>
              <linearGradient id="orbitalPreviewGrad" x1="0" y1="280" x2="0" y2="520" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#60A5FA" stop-opacity="0.2"/>
                <stop offset="50%" stop-color="#8B5CF6" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#E8C38B" stop-opacity="0.7"/>
              </linearGradient>
              <radialGradient id="orbitalHubGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.24"/>
                <stop offset="65%" stop-color="#17102D" stop-opacity="0.1"/>
                <stop offset="100%" stop-color="#070611" stop-opacity="0"/>
              </radialGradient>
            </defs>

            <circle cx="400" cy="400" r="395" fill="url(#orbitalHubGlow)"/>

            <g class="orbital-ring-group--outer" id="orbitalOuterRing">
              <circle cx="400" cy="400" r="390" stroke="#D9DCE8" stroke-opacity="0.18" stroke-width="1"/>
              ${buildTickMarksSvg()}
            </g>

            <circle cx="400" cy="400" r="332" stroke="#D9DCE8" stroke-opacity="0.24" stroke-width="1"/>
            <circle cx="400" cy="400" r="324" stroke="#8B5CF6" stroke-opacity="0.22" stroke-width="0.9" stroke-dasharray="6 8"/>

            <path class="orbital-preview-arc" id="orbitalPreviewArc" d="M ${ax1} ${ay1} A ${arcR} ${arcR} 0 0 1 ${ax2} ${ay2}" stroke="url(#orbitalPreviewGrad)" stroke-width="2" stroke-linecap="round"/>

            <path class="orbital-active-arc" d="M ${ax1} ${ay1} A ${arcR} ${arcR} 0 0 1 ${ax2} ${ay2}" stroke="url(#orbitalGoldArc)" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="${ax1}" cy="${ay1}" r="2.4" fill="#E8C38B"/>
            <circle cx="${ax2}" cy="${ay2}" r="2.4" fill="#E8C38B"/>
            <line x1="22" y1="400" x2="48" y2="400" stroke="#E8C38B" stroke-width="1.4" stroke-opacity="0.85"/>

            <g class="orbital-ring-group--inner" id="orbitalInnerRing">
              <circle cx="400" cy="400" r="256" stroke="#8B5CF6" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="28 10 4 10"/>
              <circle cx="400" cy="400" r="190" stroke="#60A5FA" stroke-opacity="0.22" stroke-width="0.9" stroke-dasharray="12 14"/>
              <circle cx="400" cy="400" r="122" stroke="#E8C38B" stroke-opacity="0.24" stroke-width="1"/>
              <path d="M 188 264 L 245 215 L 295 270 M 192 528 L 250 578 L 310 532" stroke="#D9DCE8" stroke-opacity="0.22" stroke-width="0.9"/>
              <circle cx="188" cy="264" r="2.2" fill="#60A5FA" fill-opacity="0.7"/>
              <circle cx="245" cy="215" r="2" fill="#E8C38B" fill-opacity="0.7"/>
              <circle cx="192" cy="528" r="2.2" fill="#8B5CF6" fill-opacity="0.8"/>
              <circle cx="250" cy="578" r="2" fill="#D9DCE8" fill-opacity="0.65"/>
            </g>
          </svg>

          <nav class="orbital-items" id="orbitalItems" aria-label="Orbital destinations">
            ${ORBITAL_DESTINATIONS.map(
              (dest, idx) => `
              <a
                class="orbital-item"
                href="${dest.href}"
                data-index="${idx}"
                data-id="${dest.id}"
                tabindex="-1"
              >
                <span class="orbital-label">
                  <span class="orbital-meta">
                    <span>${dest.num}</span>
                    <span class="orbital-active-tag">ACTIVE</span>
                  </span>
                  <span class="orbital-name">${dest.label}</span>
                  <span class="orbital-underline" aria-hidden="true"></span>
                </span>
                <span class="orbital-node">${dest.icon}</span>
              </a>`
            ).join('')}
          </nav>
        </div>
      `;

      document.body.appendChild(overlay);
      return { overlay, veil };
    }

    const { overlay: orbitalOverlay, veil: pageVeil } = buildOverlayDOM();
    const orbitalStage = document.getElementById('orbitalStage');
    const orbitalHoverZone = document.getElementById('orbitalHoverZone');
    const orbitalOuterRing = document.getElementById('orbitalOuterRing');
    const orbitalInnerRing = document.getElementById('orbitalInnerRing');
    const orbitalPreviewArc = document.getElementById('orbitalPreviewArc');
    const orbitalItemEls = Array.from(document.querySelectorAll('.orbital-item'));

    const ITEM_COUNT = ORBITAL_DESTINATIONS.length;
    const getStepDeg = () => (window.innerWidth <= 640 ? 18 : 22);
    const hoverCapableQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const HOVER_OPEN_DELAY_MS = 125;
    const HOVER_CLOSE_DELAY_MS = 420;

    let isMenuOpen = false;
    let isNavigating = false;
    let activeIndex = 0;
    let wheelPos = 0;
    let ringRotation = 0;
    let wheelRaf = null;
    let openTimer = null;
    let closeTimer = null;
    let openedAtMs = 0;
    let openedByHover = false;
    let lastFocusedBeforeMenu = null;
    let lastWheelStepTime = 0;

    function getCurrentFileName() {
      const seg = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
      return seg === '' ? 'index.html' : seg;
    }

    function detectRouteIndex() {
      const file = getCurrentFileName();
      const hash = window.location.hash.toLowerCase();
      if (file === 'tracks.html' || file === 'challenges.html') return 2;
      if (file === 'schedule.html') return 3;
      if (file === 'events.html' || file === 'experience.html') return 4;
      if (file === 'register.html') return 5;
      if (file === 'track-registration.html' || file === 'check-status.html' || file === 'tract-register.html') return 6;
      if (file === 'index.html') {
        if (hash === '#mission') return 1;
        const missionEl = document.getElementById('mission');
        const duneEl = document.getElementById('dune');
        if (missionEl) {
          const top = missionEl.offsetTop - 220;
          const bottom = duneEl ? duneEl.offsetTop - 180 : Infinity;
          if (window.scrollY >= top && window.scrollY < bottom) return 1;
        }
        return 0;
      }
      return 0;
    }

    function shortestDelta(fromIdx, toIdx, count) {
      let d = ((toIdx - fromIdx) % count + count) % count;
      if (d > count / 2) d -= count;
      return d;
    }

    function updateItemAriaState(selectedIdx) {
      orbitalItemEls.forEach((el, idx) => {
        const isSel = idx === selectedIdx;
        el.classList.toggle('is-active', isSel);
        el.setAttribute('tabindex', isMenuOpen ? (isSel ? '0' : '-1') : '-1');
        if (isSel) {
          el.setAttribute('aria-current', 'page');
        } else {
          el.removeAttribute('aria-current');
        }
      });
    }

    function layoutWheel(pos) {
      const stageSize = orbitalStage.offsetWidth || 680;
      const cx = stageSize / 2;
      const cy = stageSize / 2;
      const trackR = stageSize * (332 / 800);
      const stepDeg = getStepDeg();
      const tiltScale = window.innerWidth <= 640 ? 3.8 : 5.2;

      orbitalItemEls.forEach((el, idx) => {
        const offset = shortestDelta(pos, idx, ITEM_COUNT);
        const angleDeg = 180 - offset * stepDeg;
        const rad = (angleDeg * Math.PI) / 180;
        const nx = cx + trackR * Math.cos(rad);
        const ny = cy + trackR * Math.sin(rad);
        const tiltDeg = offset * tiltScale;
        const absOff = Math.abs(offset);
        const opacity = absOff > 3.02 ? Math.max(0, 1 - (absOff - 3.02) / 0.45) : 1;

        el.style.setProperty('--nx', `${nx.toFixed(2)}px`);
        el.style.setProperty('--ny', `${ny.toFixed(2)}px`);
        el.style.setProperty('--ntilt', `${tiltDeg.toFixed(2)}deg`);
        el.style.setProperty('--nopacity', opacity.toFixed(3));
      });

      if (orbitalOuterRing) {
        orbitalOuterRing.setAttribute('transform', `rotate(${ringRotation.toFixed(2)} 400 400)`);
      }
      if (orbitalInnerRing) {
        orbitalInnerRing.setAttribute('transform', `rotate(${(-ringRotation * 0.58).toFixed(2)} 400 400)`);
      }
    }

    function animateWheelTo(targetIdx, onComplete) {
      const stepDeg = getStepDeg();
      const delta = shortestDelta(wheelPos, targetIdx, ITEM_COUNT);
      activeIndex = ((targetIdx % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
      updateItemAriaState(activeIndex);

      if (prefersReducedMotion.matches || Math.abs(delta) < 0.001) {
        wheelPos = activeIndex;
        ringRotation += delta * stepDeg;
        layoutWheel(wheelPos);
        if (onComplete) onComplete();
        return;
      }

      const startPos = wheelPos;
      const endPos = startPos + delta;
      const startRing = ringRotation;
      const endRing = startRing + delta * stepDeg;

      if (window.gsap) {
        const tweenObj = { pos: startPos, ring: startRing };
        window.gsap.killTweensOf(tweenObj);
        window.gsap.to(tweenObj, {
          pos: endPos,
          ring: endRing,
          duration: 0.48,
          ease: 'power3.out',
          onUpdate: () => {
            wheelPos = tweenObj.pos;
            ringRotation = tweenObj.ring;
            layoutWheel(wheelPos);
          },
          onComplete: () => {
            wheelPos = activeIndex;
            ringRotation = endRing;
            layoutWheel(wheelPos);
            if (onComplete) onComplete();
          }
        });
        return;
      }

      if (wheelRaf) cancelAnimationFrame(wheelRaf);
      const startTime = performance.now();
      const duration = 460;

      function step(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        wheelPos = startPos + (endPos - startPos) * eased;
        ringRotation = startRing + (endRing - startRing) * eased;
        layoutWheel(wheelPos);
        if (t < 1) {
          wheelRaf = requestAnimationFrame(step);
        } else {
          wheelPos = activeIndex;
          ringRotation = endRing;
          layoutWheel(wheelPos);
          wheelRaf = null;
          if (onComplete) onComplete();
        }
      }
      wheelRaf = requestAnimationFrame(step);
    }

    function clearOpenTimer() {
      if (openTimer) {
        clearTimeout(openTimer);
        openTimer = null;
      }
    }

    function clearCloseTimer() {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
    }

    function hidePreviewArc() {
      if (orbitalPreviewArc) {
        orbitalPreviewArc.classList.remove('is-visible');
      }
    }

    function showPreviewArcForIndex(idx) {
      if (!orbitalPreviewArc || idx === activeIndex) {
        hidePreviewArc();
        return;
      }
      const offset = shortestDelta(wheelPos, idx, ITEM_COUNT);
      const rotDeg = -offset * getStepDeg();
      orbitalPreviewArc.setAttribute('transform', `rotate(${rotDeg.toFixed(2)} 400 400)`);
      orbitalPreviewArc.classList.add('is-visible');
    }

    function openMenu(source = 'click') {
      clearOpenTimer();
      clearCloseTimer();
      if (isMenuOpen || isNavigating) return;

      isMenuOpen = true;
      openedByHover = source === 'hover';
      openedAtMs = performance.now();
      lastFocusedBeforeMenu = document.activeElement;

      activeIndex = detectRouteIndex();
      wheelPos = activeIndex;
      updateItemAriaState(activeIndex);
      hidePreviewArc();
      layoutWheel(wheelPos);

      document.body.classList.add('nav-open');
      orbitalOverlay.classList.add('is-open');
      orbitalOverlay.setAttribute('aria-hidden', 'false');
      orbitalTrigger.classList.add('is-open');
      orbitalTrigger.setAttribute('aria-expanded', 'true');
      orbitalTrigger.setAttribute('aria-label', 'Close orbital navigation menu');

      if (!prefersReducedMotion.matches) {
        if (window.gsap) {
          window.gsap.killTweensOf(orbitalItemEls);
          const ringTween = { r: ringRotation - 24 };
          window.gsap.to(ringTween, {
            r: ringRotation,
            duration: 0.54,
            ease: 'power3.out',
            onUpdate: () => {
              if (orbitalOuterRing) {
                orbitalOuterRing.setAttribute('transform', `rotate(${ringTween.r.toFixed(2)} 400 400)`);
              }
              if (orbitalInnerRing) {
                orbitalInnerRing.setAttribute('transform', `rotate(${(-ringTween.r * 0.58).toFixed(2)} 400 400)`);
              }
            }
          });
          window.gsap.fromTo(
            orbitalItemEls,
            { '--item-reveal': 0, scale: 0.9 },
            {
              '--item-reveal': 1,
              scale: 1,
              duration: 0.46,
              stagger: 0.032,
              ease: 'power3.out',
              clearProps: 'scale'
            }
          );
        }
      }

      if (!openedByHover) {
        requestAnimationFrame(() => {
          const currentEl = orbitalItemEls[activeIndex];
          if (currentEl) currentEl.focus({ preventScroll: true });
        });
      }
    }

    function closeMenu(restoreFocus = true) {
      clearOpenTimer();
      clearCloseTimer();
      if (!isMenuOpen) return;

      isMenuOpen = false;
      hidePreviewArc();
      orbitalItemEls.forEach((el) => el.classList.remove('is-preview'));

      if (!prefersReducedMotion.matches && window.gsap) {
        window.gsap.killTweensOf(orbitalItemEls);
        window.gsap.to(orbitalItemEls, {
          '--item-reveal': 0,
          duration: 0.24,
          stagger: 0.02,
          ease: 'power2.in',
          onComplete: () => {
            orbitalItemEls.forEach((el) => el.style.removeProperty('--item-reveal'));
          }
        });
        const closeRing = { r: ringRotation };
        window.gsap.to(closeRing, {
          r: ringRotation - 18,
          duration: 0.42,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (orbitalOuterRing) {
              orbitalOuterRing.setAttribute('transform', `rotate(${closeRing.r.toFixed(2)} 400 400)`);
            }
            if (orbitalInnerRing) {
              orbitalInnerRing.setAttribute('transform', `rotate(${(-closeRing.r * 0.58).toFixed(2)} 400 400)`);
            }
          }
        });
      }

      document.body.classList.remove('nav-open');
      orbitalOverlay.classList.remove('is-open');
      orbitalOverlay.setAttribute('aria-hidden', 'true');
      orbitalTrigger.classList.remove('is-open');
      orbitalTrigger.setAttribute('aria-expanded', 'false');
      orbitalTrigger.setAttribute('aria-label', 'Open orbital navigation menu');

      if (restoreFocus) {
        const targetFocus =
          lastFocusedBeforeMenu && lastFocusedBeforeMenu !== document.body ? lastFocusedBeforeMenu : orbitalTrigger;
        if (targetFocus && typeof targetFocus.focus === 'function') {
          targetFocus.focus({ preventScroll: true });
        }
      }
    }

    function scheduleHoverClose() {
      clearOpenTimer();
      clearCloseTimer();
      if (!isMenuOpen || isNavigating) return;
      closeTimer = setTimeout(() => {
        closeMenu(false);
      }, HOVER_CLOSE_DELAY_MS);
    }

    function navigateToDestination(index) {
      if (isNavigating) return;
      const dest = ORBITAL_DESTINATIONS[index];
      if (!dest) return;

      clearOpenTimer();
      clearCloseTimer();
      hidePreviewArc();

      const currentFile = getCurrentFileName();
      const [targetPathRaw, targetHash] = dest.href.split('#');
      const targetFile = targetPathRaw.toLowerCase();
      const isSamePage = currentFile === targetFile;

      isNavigating = true;
      animateWheelTo(index, () => {
        if (isSamePage) {
          closeMenu(false);
          isNavigating = false;
          if (targetHash) {
            const targetEl = document.getElementById(targetHash);
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
            }
          } else {
            window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
          }
          return;
        }

        if (prefersReducedMotion.matches) {
          closeMenu(false);
          window.location.href = dest.href;
          return;
        }

        pageVeil.classList.add('is-active');
        setTimeout(() => {
          closeMenu(false);
          window.location.href = dest.href;
        }, 240);
      });
    }

    // Hover-triggered opening & continuous interaction region for mouse/fine pointers
    function isFinePointerEvent(e) {
      return hoverCapableQuery.matches && (e.pointerType === 'mouse' || e.pointerType === 'pen' || !e.pointerType);
    }

    orbitalTrigger.addEventListener('pointerenter', (e) => {
      if (!isFinePointerEvent(e) || isNavigating) return;
      clearCloseTimer();
      if (!isMenuOpen && !openTimer) {
        openTimer = setTimeout(() => {
          openTimer = null;
          openMenu('hover');
        }, HOVER_OPEN_DELAY_MS);
      }
    });

    orbitalTrigger.addEventListener('pointerleave', (e) => {
      if (!isFinePointerEvent(e)) return;
      clearOpenTimer();
      if (e.relatedTarget && orbitalStage.contains(e.relatedTarget)) return;
      if (isMenuOpen) {
        scheduleHoverClose();
      }
    });

    orbitalStage.addEventListener('pointerenter', (e) => {
      if (!isFinePointerEvent(e)) return;
      clearCloseTimer();
    });

    orbitalStage.addEventListener('pointerleave', (e) => {
      if (!isFinePointerEvent(e)) return;
      if (e.relatedTarget && (e.relatedTarget === orbitalTrigger || orbitalTrigger.contains(e.relatedTarget))) return;
      scheduleHoverClose();
    });

    // Touch / keyboard / manual click toggle on trigger button
    orbitalTrigger.addEventListener('click', () => {
      clearOpenTimer();
      clearCloseTimer();
      if (isMenuOpen) {
        // Guard against immediate double-action right after hover-opening
        if (openedByHover && performance.now() - openedAtMs < 320) return;
        closeMenu(true);
      } else {
        openMenu('click');
      }
    });

    // Click/tap outside wheel items closes menu
    orbitalOverlay.addEventListener('click', (e) => {
      if (!e.target.closest('.orbital-item')) {
        closeMenu(true);
      }
    });

    orbitalItemEls.forEach((el, idx) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigateToDestination(idx);
      });

      el.addEventListener('pointerenter', (e) => {
        if (isFinePointerEvent(e)) {
          clearCloseTimer();
        }
        el.classList.add('is-preview');
        showPreviewArcForIndex(idx);
      });

      el.addEventListener('pointerleave', (e) => {
        el.classList.remove('is-preview');
        if (isFinePointerEvent(e)) {
          hidePreviewArc();
        }
      });
    });

    // Keyboard navigation: Escape, Arrow rotation preview, Enter/Space confirm, Tab trap
    document.addEventListener('keydown', (e) => {
      if (!isMenuOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = (activeIndex + 1) % ITEM_COUNT;
        animateWheelTo(nextIdx);
        orbitalItemEls[nextIdx].focus({ preventScroll: true });
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = (activeIndex - 1 + ITEM_COUNT) % ITEM_COUNT;
        animateWheelTo(prevIdx);
        orbitalItemEls[prevIdx].focus({ preventScroll: true });
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        const focusedItem = document.activeElement?.closest?.('.orbital-item');
        if (focusedItem) {
          e.preventDefault();
          navigateToDestination(Number(focusedItem.dataset.index));
        }
        return;
      }

      if (e.key === 'Tab') {
        const focusables = [orbitalTrigger, orbitalItemEls[activeIndex]].filter(Boolean);
        const curIdx = focusables.indexOf(document.activeElement);
        e.preventDefault();
        const nextFocus = focusables[(curIdx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length];
        if (nextFocus) nextFocus.focus({ preventScroll: true });
      }
    });

    // Mouse wheel spin on open orbital overlay
    orbitalOverlay.addEventListener(
      'wheel',
      (e) => {
        if (!isMenuOpen) return;
        e.preventDefault();
        const now = performance.now();
        if (now - lastWheelStepTime < 150) return;
        if (Math.abs(e.deltaY) < 8) return;
        lastWheelStepTime = now;
        const step = e.deltaY > 0 ? 1 : -1;
        const nextIdx = (activeIndex + step + ITEM_COUNT) % ITEM_COUNT;
        animateWheelTo(nextIdx);
        orbitalItemEls[nextIdx].focus({ preventScroll: true });
      },
      { passive: false }
    );

    // Touch swipe gesture on open orbital overlay
    let touchStartY = null;
    orbitalOverlay.addEventListener(
      'touchstart',
      (e) => {
        if (!isMenuOpen || e.touches.length !== 1) return;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    orbitalOverlay.addEventListener(
      'touchend',
      (e) => {
        if (!isMenuOpen || touchStartY === null || e.changedTouches.length !== 1) return;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartY = null;
        if (Math.abs(dy) < 28) return;
        const step = dy < 0 ? 1 : -1;
        const nextIdx = (activeIndex + step + ITEM_COUNT) % ITEM_COUNT;
        animateWheelTo(nextIdx);
      },
      { passive: true }
    );

    window.addEventListener('resize', () => {
      if (isMenuOpen) layoutWheel(wheelPos);
    });
  }

  /* ========================================================================
     2. Shared Scroll Reveal (.reveal)
     ======================================================================== */
  const revealNodes = document.querySelectorAll('.reveal');
  if (revealNodes.length) {
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealNodes.forEach((el) => revealObs.observe(el));
  }

  /* ========================================================================
     3. Cinematic Hero Controller
     ======================================================================== */
  const hero = document.getElementById('hero');
  const heroVideo = document.getElementById('heroVideo');
  const heroPoster = document.getElementById('heroPoster');
  const heroTitleCutout = document.getElementById('heroTitleCutout');
  const heroContent = document.getElementById('heroContent');
  const heroMediaFrame = document.getElementById('heroMediaFrame');
  const cosmicAtmosphere = document.getElementById('cosmicAtmosphere');
  const cosmicCanvas = document.getElementById('cosmicCanvas');
  const cosmicHeroRings = document.getElementById('cosmicHeroRings');
  const scrollIndicator = document.getElementById('scrollIndicator');
  const heroControls = document.querySelector('.hero-controls');
  const soundToggle = document.getElementById('soundToggle');
  const replayIntroBtn = document.getElementById('replayIntro');

  if (hero && heroVideo && heroPoster && heroContent) {
    let introFinished = false;
    let autoplayWatchdog = null;

    // Pre-decode final WebP frame & title cutout so transition on ended has zero flicker
    if (typeof heroPoster.decode === 'function') {
      heroPoster.decode().catch(() => {});
    }
    if (heroTitleCutout && typeof heroTitleCutout.decode === 'function') {
      heroTitleCutout.decode().catch(() => {});
    }

    /* ======================================================================
       3B. Real-Time Living Cosmic Universe (Canvas Starfield, Celestials,
           Shooting Stars, Nebula & Orbital Parallax)
       ====================================================================== */
    const cosmicController = (() => {
      if (!cosmicCanvas || prefersReducedMotion.matches) {
        return { activate: () => hero.classList.add('is-cosmic-live'), pause: () => hero.classList.remove('is-cosmic-live') };
      }

      let ctx = null;
      try {
        ctx = cosmicCanvas.getContext('2d', { alpha: true });
      } catch (_) {
        ctx = null;
      }
      if (!ctx) {
        return { activate: () => hero.classList.add('is-cosmic-live'), pause: () => hero.classList.remove('is-cosmic-live') };
      }

      const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
      let isLive = false;
      let isHeroInView = true;
      let rafId = null;
      let lastTs = 0;
      let width = 0;
      let height = 0;
      let dpr = 1;

      // Damped cursor parallax & gravity state
      let targetMx = 0;
      let targetMy = 0;
      let currMx = 0;
      let currMy = 0;
      let cursorPx = -9999;
      let cursorPy = -9999;
      let smoothCursorPx = -9999;
      let smoothCursorPy = -9999;
      let cursorActive = false;
      let cursorGlowStrength = 0;

      // Scene entities
      let stars = [];
      let dust = [];
      let asteroids = [];
      let planets = [];
      let meteors = [];
      let nextMeteorAt = 0;

      function rand(min, max) {
        return min + Math.random() * (max - min);
      }

      function createAsteroids(isCompact) {
        const count = isCompact ? 4 : 6;
        const list = [];
        for (let i = 0; i < count; i++) {
          const verts = [];
          const sides = 6 + (i % 3);
          const r = rand(2.6, 5.5);
          for (let v = 0; v < sides; v++) {
            const a = (v / sides) * Math.PI * 2;
            const vr = r * rand(0.68, 1.15);
            verts.push([Math.cos(a) * vr, Math.sin(a) * vr]);
          }
          // Place in outer perimeter away from center title
          const onTop = i % 2 === 0;
          list.push({
            x: onTop ? rand(0.06, 0.94) : (i % 4 === 1 ? rand(0.04, 0.16) : rand(0.84, 0.96)),
            y: onTop ? rand(0.08, 0.28) : rand(0.26, 0.72),
            vx: rand(-0.000004, 0.000004) || 0.000003,
            vy: rand(-0.0000025, 0.0000025),
            rot: rand(0, Math.PI * 2),
            rotSpeed: rand(-0.00025, 0.00025),
            verts,
            parallax: rand(0.65, 0.95),
            tint: i % 2 === 0 ? '#D9DCE8' : '#E8C38B'
          });
        }
        return list;
      }

      function initEntities() {
        const isCompact = width < 768;
        const distCount = isCompact ? 75 : 145;
        const midCount = isCompact ? 45 : 90;
        const fgCount = isCompact ? 22 : 42;
        const dustCount = isCompact ? 24 : 52;

        stars = [];
        const addStar = (layer, count, sizeMin, sizeMax, speedMin, speedMax, parallax, palette) => {
          for (let i = 0; i < count; i++) {
            stars.push({
              layer,
              x: Math.random() * width,
              y: Math.random() * height,
              size: rand(sizeMin, sizeMax),
              baseAlpha: rand(0.32, layer === 2 ? 0.92 : 0.75),
              twinkleSpeed: rand(0.0012, 0.0038),
              twinklePhase: rand(0, Math.PI * 2),
              vx: rand(-speedMax, speedMax) * 0.45,
              vy: rand(-speedMax, -speedMin),
              parallax,
              color: palette[i % palette.length]
            });
          }
        };

        addStar(0, distCount, 0.45, 1.05, 0.004, 0.012, 5, ['#D9DCE8', '#B8C4F2', '#C6B4FF']);
        addStar(1, midCount, 0.9, 1.75, 0.012, 0.026, 12, ['#FFFFFF', '#D9DCE8', '#C6A5FF', '#E8C38B']);
        addStar(2, fgCount, 1.45, 2.55, 0.024, 0.048, 22, ['#FFFFFF', '#E8C38B', '#93C5FD', '#C6A5FF']);

        dust = [];
        for (let i = 0; i < dustCount; i++) {
          dust.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: rand(-0.018, 0.018),
            vy: rand(-0.022, 0.012),
            size: rand(0.9, 2.1),
            alpha: rand(0.16, 0.46),
            parallax: rand(18, 28),
            color: i % 3 === 0 ? '232,195,139' : i % 3 === 1 ? '139,92,246' : '217,220,232'
          });
        }

        const scaleR = isCompact ? 0.65 : 1;
        planets = [
          {
            baseX: isCompact ? 0.16 : 0.13,
            baseY: isCompact ? 0.13 : 0.23,
            orbitRx: 14 * scaleR,
            orbitRy: 7 * scaleR,
            angle: 0.4,
            speed: 0.00014,
            radius: 19 * scaleR,
            parallax: 15,
            bodyColor: '#12102A',
            rimColor: '#93C5FD',
            glowColor: 'rgba(139, 92, 246, 0.28)'
          },
          {
            baseX: isCompact ? 0.84 : 0.89,
            baseY: isCompact ? 0.14 : 0.45,
            orbitRx: 11 * scaleR,
            orbitRy: 6 * scaleR,
            angle: 2.2,
            speed: -0.00011,
            radius: 12 * scaleR,
            parallax: 12,
            bodyColor: '#1B1124',
            rimColor: '#E8C38B',
            glowColor: 'rgba(232, 195, 139, 0.24)'
          }
        ];

        asteroids = createAsteroids(isCompact);
      }

      function resizeCanvas() {
        const rect = hero.getBoundingClientRect();
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        const isCompact = width < 768;
        dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 1.75);
        cosmicCanvas.width = Math.round(width * dpr);
        cosmicCanvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        initEntities();
      }

      function spawnMeteor(now) {
        const fromLeft = Math.random() < 0.52;
        const startX = fromLeft ? rand(0.05, 0.45) * width : rand(0.55, 0.95) * width;
        const startY = rand(0.04, 0.3) * height;
        const angle = fromLeft ? rand(0.32, 0.56) : Math.PI - rand(0.32, 0.56);
        const speed = rand(0.68, 1.05); // px/ms
        meteors.push({
          x: startX,
          y: startY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          len: rand(120, 190),
          life: 0,
          maxLife: rand(700, 1050),
          gold: Math.random() < 0.55
        });
        nextMeteorAt = now + rand(3200, 6800);
      }

      function drawFrame(now) {
        if (!isLive || !isHeroInView || document.hidden) {
          rafId = null;
          return;
        }

        if (!lastTs) lastTs = now;
        const dt = Math.min(48, Math.max(8, now - lastTs));
        lastTs = now;

        // Touch devices get gentle automatic drift; fine-pointer devices use damped mouse parallax
        if (!hoverQuery.matches) {
          targetMx = Math.sin(now * 0.00032) * 0.42;
          targetMy = Math.cos(now * 0.00026) * 0.34;
          cursorGlowStrength = 0;
        }

        currMx += (targetMx - currMx) * 0.06;
        currMy += (targetMy - currMy) * 0.06;

        if (cursorActive) {
          smoothCursorPx += (cursorPx - smoothCursorPx) * 0.14;
          smoothCursorPy += (cursorPy - smoothCursorPy) * 0.14;
          cursorGlowStrength += (1 - cursorGlowStrength) * 0.09;
        } else {
          cursorGlowStrength += (0 - cursorGlowStrength) * 0.08;
        }

        // Apply subtle damped parallax to nebula & orbital rings (keeping title stationary!)
        if (cosmicAtmosphere) {
          cosmicAtmosphere.style.transform = `translate3d(${(currMx * -8).toFixed(2)}px, ${(currMy * -6).toFixed(2)}px, 0)`;
        }
        if (cosmicHeroRings) {
          cosmicHeroRings.style.transform = `perspective(1200px) translate3d(${(currMx * 10).toFixed(2)}px, ${(currMy * 8).toFixed(2)}px, 0) rotateY(${(currMx * 1.8).toFixed(2)}deg) rotateX(${(-currMy * 1.4).toFixed(2)}deg)`;
        }

        // Scroll depth progress (0 at top -> 1 past hero)
        const scrollRatio = Math.min(1, Math.max(0, window.scrollY / Math.max(1, height)));
        const scrollBoost = 1 + scrollRatio * 2.4;
        const isLightTheme = document.documentElement.dataset.theme === 'light';

        ctx.clearRect(0, 0, width, height);

        // 1. Soft cosmic cursor ambient glow in empty hero areas
        if (cursorGlowStrength > 0.01 && smoothCursorPx > 0) {
          const grad = ctx.createRadialGradient(smoothCursorPx, smoothCursorPy, 0, smoothCursorPx, smoothCursorPy, 130);
          grad.addColorStop(0, `rgba(139, 92, 246, ${((isLightTheme ? 0.12 : 0.09) * cursorGlowStrength).toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(232, 195, 139, ${((isLightTheme ? 0.07 : 0.04) * cursorGlowStrength).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(7, 6, 17, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(smoothCursorPx, smoothCursorPy, 130, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Three-layer starfield
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt * scrollBoost;

          if (s.x < -4) s.x = width + 4;
          else if (s.x > width + 4) s.x = -4;
          if (s.y < -4) s.y = height + 4;
          else if (s.y > height + 4) s.y = -4;

          const px = s.x + currMx * s.parallax;
          const py = s.y + currMy * s.parallax - scrollRatio * s.parallax * 2.2;

          const tw = s.layer === 0 ? 1 : 0.65 + 0.35 * Math.sin(now * s.twinkleSpeed + s.twinklePhase);
          ctx.globalAlpha = s.baseAlpha * tw;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(px, py, s.size, 0, Math.PI * 2);
          ctx.fill();

          if (s.layer === 2 && s.size > 2.05) {
            ctx.globalAlpha = s.baseAlpha * tw * (isLightTheme ? 0.32 : 0.24);
            ctx.beginPath();
            ctx.arc(px, py, s.size * 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        // 3. Slowly orbiting distant shaded planets
        for (let i = 0; i < planets.length; i++) {
          const p = planets[i];
          p.angle += p.speed * dt;
          const cx = p.baseX * width + Math.cos(p.angle) * p.orbitRx + currMx * p.parallax;
          const cy = p.baseY * height + Math.sin(p.angle) * p.orbitRy + currMy * p.parallax - scrollRatio * 24;

          // Atmospheric halo
          const halo = ctx.createRadialGradient(cx, cy, p.radius * 0.7, cx, cy, p.radius * 1.9);
          halo.addColorStop(0, p.glowColor);
          halo.addColorStop(1, 'rgba(7, 6, 17, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, p.radius * 1.9, 0, Math.PI * 2);
          ctx.fill();

          // Dark shaded planet sphere + atmospheric crescent rim
          const bodyGrad = ctx.createRadialGradient(
            cx - p.radius * 0.45,
            cy - p.radius * 0.45,
            p.radius * 0.1,
            cx,
            cy,
            p.radius
          );
          bodyGrad.addColorStop(0, p.rimColor);
          bodyGrad.addColorStop(0.28, p.bodyColor);
          bodyGrad.addColorStop(1, '#06050F');
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Drifting tumbling asteroids & cosmic fragments
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.rot += a.rotSpeed * dt;

          if (a.x < -0.05) a.x = 1.05;
          else if (a.x > 1.05) a.x = -0.05;
          if (a.y < -0.05) a.y = 0.35;
          else if (a.y > 0.78) a.y = 0.05;

          const ax = a.x * width + currMx * 14 * a.parallax;
          const ay = a.y * height + currMy * 11 * a.parallax - scrollRatio * 18;

          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(a.rot);
          const rockGrad = ctx.createLinearGradient(-5, -5, 5, 5);
          rockGrad.addColorStop(0, a.tint === '#E8C38B' ? 'rgba(232, 195, 139, 0.65)' : 'rgba(186, 196, 224, 0.65)');
          rockGrad.addColorStop(0.5, '#1e1934');
          rockGrad.addColorStop(1, '#070611');
          ctx.fillStyle = rockGrad;
          ctx.strokeStyle = a.tint;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          for (let v = 0; v < a.verts.length; v++) {
            const [vx, vy] = a.verts[v];
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.globalAlpha = 0.26;
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // 5. Occasional diagonal shooting stars (3.2–6.8s intervals, max 2)
        if (now >= nextMeteorAt && meteors.length < 2) {
          spawnMeteor(now);
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const accel = 1 + (m.life / m.maxLife) * 0.45;
          m.x += m.vx * dt * accel;
          m.y += m.vy * dt * accel;

          const progress = m.life / m.maxLife;
          const alpha = Math.sin(progress * Math.PI);
          const mag = Math.hypot(m.vx, m.vy) || 1;
          const tx = m.x - (m.vx / mag) * m.len * (0.6 + progress * 0.5);
          const ty = m.y - (m.vy / mag) * m.len * (0.6 + progress * 0.5);

          const trail = ctx.createLinearGradient(tx, ty, m.x, m.y);
          trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
          trail.addColorStop(0.65, m.gold ? `rgba(232, 195, 139, ${(0.45 * alpha).toFixed(3)})` : `rgba(217, 220, 232, ${(0.42 * alpha).toFixed(3)})`);
          trail.addColorStop(1, `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(3)})`);

          ctx.strokeStyle = trail;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 252, 240, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // 6. Interactive cosmic dust reacting gently to cursor gravity
        for (let i = 0; i < dust.length; i++) {
          const d = dust[i];
          if (cursorActive && cursorGlowStrength > 0.05) {
            const dx = smoothCursorPx - d.x;
            const dy = smoothCursorPy - d.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 21000 && distSq > 16) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / 145) * 0.0016 * dt;
              // Gentle orbital swirl + subtle attraction around cursor
              d.vx += (dx / dist) * force * 0.55 - (dy / dist) * force * 0.85;
              d.vy += (dy / dist) * force * 0.55 + (dx / dist) * force * 0.85;
            }
          }

          d.vx *= 0.985;
          d.vy *= 0.985;
          d.x += d.vx * dt;
          d.y += (d.vy - scrollRatio * 0.03) * dt;

          if (d.x < -8) d.x = width + 8;
          else if (d.x > width + 8) d.x = -8;
          if (d.y < -8) d.y = height + 8;
          else if (d.y > height + 8) d.y = -8;

          const px = d.x + currMx * d.parallax;
          const py = d.y + currMy * d.parallax - scrollRatio * d.parallax * 1.8;

          ctx.fillStyle = `rgba(${d.color}, ${d.alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, d.size, 0, Math.PI * 2);
          ctx.fill();
        }

        rafId = requestAnimationFrame(drawFrame);
      }

      // Pointer parallax & empty-space cursor interaction
      hero.addEventListener('pointermove', (e) => {
        if (!isLive || !hoverQuery.matches) return;
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

        const rect = hero.getBoundingClientRect();
        const rx = e.clientX - rect.left;
        const ry = e.clientY - rect.top;
        targetMx = ((rx / Math.max(1, rect.width)) - 0.5) * 2;
        targetMy = ((ry / Math.max(1, rect.height)) - 0.5) * 2;

        // Disable gravity/ambient halo when hovering interactive UI elements
        const overInteractive = Boolean(
          e.target && e.target.closest && e.target.closest('a, button, .hero-controls, .hero-content')
        );
        if (overInteractive) {
          cursorActive = false;
        } else {
          cursorActive = true;
          cursorPx = rx;
          cursorPy = ry;
        }
      });

      hero.addEventListener('pointerleave', () => {
        targetMx = 0;
        targetMy = 0;
        cursorActive = false;
      });

      // Pause rendering when hero is outside viewport or browser tab is hidden
      if ('IntersectionObserver' in window) {
        const heroVisObs = new IntersectionObserver(
          (entries) => {
            isHeroInView = entries[0] ? entries[0].isIntersecting : true;
            if (isLive && isHeroInView && !document.hidden && !rafId) {
              lastTs = 0;
              rafId = requestAnimationFrame(drawFrame);
            }
          },
          { threshold: 0.02 }
        );
        heroVisObs.observe(hero);
      }

      document.addEventListener('visibilitychange', () => {
        if (isLive && isHeroInView && !document.hidden && !rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(drawFrame);
        }
      });

      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (isLive) resizeCanvas();
        }, 120);
      });

      return {
        activate() {
          if (isLive) return;
          isLive = true;
          resizeCanvas();
          nextMeteorAt = performance.now() + rand(1200, 2600);
          hero.classList.add('is-cosmic-live');
          if (!rafId && isHeroInView && !document.hidden) {
            lastTs = 0;
            rafId = requestAnimationFrame(drawFrame);
          }
        },
        pause() {
          isLive = false;
          hero.classList.remove('is-cosmic-live');
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        }
      };
    })();

    function revealHeroContent() {
      hero.classList.add('is-revealed');
      heroContent.setAttribute('aria-hidden', 'false');
    }

    function hideHeroContent() {
      hero.classList.remove('is-revealed');
      heroContent.setAttribute('aria-hidden', 'true');
    }

    function seekVideoToEndFrame() {
      const holdFinal = () => {
        try {
          if (Number.isFinite(heroVideo.duration) && heroVideo.duration > 0.1) {
            heroVideo.currentTime = Math.max(0, heroVideo.duration - 0.04);
          }
        } catch (_) {}
      };
      if (heroVideo.readyState >= 1) {
        holdFinal();
      } else {
        heroVideo.addEventListener('loadedmetadata', holdFinal, { once: true });
      }
    }

    function swapVideoToPoster() {
      const applySwap = () => {
        heroVideo.pause();
        heroVideo.classList.add('is-finished');
        cosmicController.activate();
      };

      if (heroVideo.readyState >= 2) {
        applySwap();
      } else if (heroPoster.complete && heroPoster.naturalWidth > 0) {
        applySwap();
      } else {
        heroPoster.addEventListener('load', applySwap, { once: true });
      }
    }

    function completeIntro(persistToSession) {
      if (introFinished) return;
      introFinished = true;
      if (autoplayWatchdog) {
        clearTimeout(autoplayWatchdog);
        autoplayWatchdog = null;
      }
      if (persistToSession) {
        try {
          sessionStorage.setItem(SESSION_INTRO_KEY, '1');
        } catch (_) {
          // Ignore storage restrictions
        }
      }
      swapVideoToPoster();
      revealHeroContent();
    }

    function updateSoundButtonUI() {
      if (!soundToggle) return;
      const isUnmuted = !heroVideo.muted;
      soundToggle.classList.toggle('is-unmuted', isUnmuted);
      soundToggle.setAttribute('aria-pressed', String(isUnmuted));
      soundToggle.setAttribute('aria-label', isUnmuted ? 'Mute intro audio' : 'Enable intro audio');
    }

    function tryStartPlayback() {
      introFinished = false;
      cosmicController.pause();
      heroVideo.classList.remove('is-finished');

      const playPromise = heroVideo.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay blocked by browser policy: seamlessly fall back to final-frame poster & live cosmos
          heroVideo.pause();
          completeIntro(false);
        });
      }

      // Guard against silent autoplay stall when data is ready
      autoplayWatchdog = setTimeout(() => {
        if (!introFinished && heroVideo.paused && heroVideo.currentTime === 0) {
          completeIntro(false);
        }
      }, 1500);
    }

    // Check reduced-motion preference or existing session completion
    let alreadySeenInSession = false;
    try {
      alreadySeenInSession = sessionStorage.getItem(SESSION_INTRO_KEY) === '1';
    } catch (_) {
      alreadySeenInSession = false;
    }

    if (prefersReducedMotion.matches || alreadySeenInSession) {
      heroVideo.pause();
      seekVideoToEndFrame();
      introFinished = true;
      heroVideo.classList.add('is-finished');
      cosmicController.activate();
      revealHeroContent();
    } else {
      hideHeroContent();
      if (heroVideo.paused) {
        tryStartPlayback();
      } else {
        // Already playing via autoplay attribute
        autoplayWatchdog = setTimeout(() => {
          if (!introFinished && heroVideo.paused && heroVideo.currentTime === 0) {
            completeIntro(false);
          }
        }, 1500);
      }
    }

    heroVideo.addEventListener('ended', () => {
      completeIntro(true);
    });

    heroVideo.addEventListener('error', () => {
      completeIntro(false);
    });

    // Sound Toggle (never interrupts or restarts playback)
    if (soundToggle) {
      updateSoundButtonUI();
      soundToggle.addEventListener('click', () => {
        heroVideo.muted = !heroVideo.muted;
        if (!heroVideo.muted) {
          heroVideo.volume = 1;
        }
        updateSoundButtonUI();
      });
    }

    // Manual Replay Intro button (only restarts when explicitly clicked)
    if (replayIntroBtn) {
      replayIntroBtn.addEventListener('click', () => {
        if (window.scrollY > 20) {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
        }
        hideHeroContent();
        heroVideo.pause();
        if (heroVideo.readyState === 0) heroVideo.load();
        heroVideo.currentTime = 0;
        tryStartPlayback();
      });
    }

    /* ======================================================================
       4. Advanced Scroll Animations (GSAP + ScrollTrigger, with rAF fallback)
       ====================================================================== */
    function initScrollAnimations() {
      if (prefersReducedMotion.matches) return;

      if (window.gsap && window.ScrollTrigger) {
        window.gsap.registerPlugin(window.ScrollTrigger);

        // Hero galaxy parallax & cinematic depth scale on scroll
        if (heroMediaFrame) {
          window.gsap.fromTo(
            heroMediaFrame,
            { yPercent: 0, scale: 1 },
            {
              yPercent: 12,
              scale: 1.1,
              ease: 'none',
              scrollTrigger: {
                trigger: hero,
                start: 'top top',
                end: 'bottom top',
                scrub: true
              }
            }
          );
        }

        // Smoothly fade hero foreground UI as the mission section enters
        const fadeTargets = [heroContent, scrollIndicator, heroControls].filter(Boolean);
        if (fadeTargets.length) {
          window.gsap.fromTo(
            fadeTargets,
            { opacity: 1, y: 0 },
            {
              opacity: 0,
              y: -26,
              ease: 'none',
              scrollTrigger: {
                trigger: hero,
                start: 'top top',
                end: '45% top',
                scrub: true
              }
            }
          );
        }

        // Dune to Dawn warm amber & golden lighting bloom + subtle image parallax
        const duneSection = document.querySelector('.world.dune');
        const duneGlow = document.querySelector('.world-glow--dune');
        const duneImg = document.querySelector('.world.dune .world-image img');
        if (duneSection && duneGlow) {
          window.gsap.fromTo(
            duneGlow,
            { opacity: 0.25 },
            {
              opacity: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: duneSection,
                start: 'top 85%',
                end: 'center center',
                scrub: true
              }
            }
          );
        }
        if (duneSection && duneImg) {
          window.gsap.fromTo(
            duneImg,
            { yPercent: -4 },
            {
              yPercent: 4,
              ease: 'none',
              scrollTrigger: {
                trigger: duneSection,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true
              }
            }
          );
        }

        // Alchemy electric violet & midnight-blue lighting bloom + subtle image parallax
        const alchemySection = document.querySelector('.world.alchemy');
        const alchemyGlow = document.querySelector('.world-glow--alchemy');
        const alchemyImg = document.querySelector('.world.alchemy .world-image img');
        if (alchemySection && alchemyGlow) {
          window.gsap.fromTo(
            alchemyGlow,
            { opacity: 0.25 },
            {
              opacity: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: alchemySection,
                start: 'top 85%',
                end: 'center center',
                scrub: true
              }
            }
          );
        }
        if (alchemySection && alchemyImg) {
          window.gsap.fromTo(
            alchemyImg,
            { yPercent: -4 },
            {
              yPercent: 4,
              ease: 'none',
              scrollTrigger: {
                trigger: alchemySection,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true
              }
            }
          );
        }

        window.addEventListener('load', () => window.ScrollTrigger.refresh(), { once: true });
        return;
      }

      // Lightweight native rAF fallback when GSAP CDN is unavailable
      let ticking = false;
      function applyNativeParallax() {
        ticking = false;
        const heroH = Math.max(1, hero.offsetHeight);
        const progress = Math.min(1, Math.max(0, window.scrollY / heroH));

        if (heroMediaFrame) {
          const scale = 1 + progress * 0.1;
          const yPct = progress * 12;
          heroMediaFrame.style.transform = `translate3d(0, ${yPct}%, 0) scale(${scale})`;
        }

        const uiFade = Math.max(0, 1 - progress / 0.45);
        const uiY = -Math.min(1, progress / 0.45) * 26;
        [heroContent, scrollIndicator, heroControls].forEach((el) => {
          if (!el) return;
          el.style.opacity = String(uiFade);
          el.style.transform = `translate3d(0, ${uiY}px, 0)`;
        });
      }

      window.addEventListener(
        'scroll',
        () => {
          if (!ticking) {
            ticking = true;
            requestAnimationFrame(applyNativeParallax);
          }
        },
        { passive: true }
      );
      applyNativeParallax();
    }

    initScrollAnimations();
  }

  /* ========================================================================
     5. Existing Feature Modules: Challenge Bank, Formats, Countdown, Track Select
     ======================================================================== */
  const banks = [
    [
      ['Food wastage', 'Demand prediction'],
      ['Uncontrolled crowds', 'Crowd flow planning'],
      ['Water wastage', 'Smart monitoring'],
      ['Poor waste segregation', 'Intelligent waste management'],
      ['Delayed college transportation', 'Route optimization'],
      ['Rural healthcare accessibility', 'Community health platforms'],
      ['Agricultural pest management', 'Affordable detection systems'],
      ['Lost-and-found difficulties', 'Centralized tracking']
    ],
    [
      ['Education in 2040', 'Adaptive learning ecosystems'],
      ['Human life on Mars', 'Sustainable space habitats'],
      ['Autonomous future cities', 'Smart city systems'],
      ['Predictive healthcare', 'AI-assisted healthcare'],
      ['Next-generation clean energy', 'Advanced energy systems'],
      ['Human-machine collaboration', 'Intelligent interfaces'],
      ['Future disaster prevention', 'Autonomous response systems'],
      ['Self-sustaining ecosystems', 'Integrated resource systems']
    ]
  ];

  if (document.querySelector('#bank')) {
    let activeBank = 'all';
    const searchInput = document.querySelector('#search');
    const resultEl = document.querySelector('#result');
    const bankEl = document.querySelector('#bank');
    const filterButtons = [...document.querySelectorAll('[data-bank]')];

    function getTrackEntries() {
      if (activeBank === 'all') {
        return [
          ...banks[0].map((pair, idx) => ({ trackIdx: 0, code: `DTD-0${idx + 1}`, trackName: 'Dune to Dawn', tagClass: 'challenge-track-tag--dune', pair })),
          ...banks[1].map((pair, idx) => ({ trackIdx: 1, code: `ALC-0${idx + 1}`, trackName: 'Alchemy', tagClass: 'challenge-track-tag--alchemy', pair }))
        ];
      }
      const bIdx = Number(activeBank) === 1 ? 1 : 0;
      return banks[bIdx].map((pair, idx) => ({
        trackIdx: bIdx,
        code: `${bIdx ? 'ALC' : 'DTD'}-0${idx + 1}`,
        trackName: bIdx ? 'Alchemy' : 'Dune to Dawn',
        tagClass: bIdx ? 'challenge-track-tag--alchemy' : 'challenge-track-tag--dune',
        pair
      }));
    }

    function renderBank() {
      const q = (searchInput?.value || '').toLowerCase().trim();
      const rows = getTrackEntries().filter(
        (entry) => entry.pair.join(' ').toLowerCase().includes(q) || entry.trackName.toLowerCase().includes(q) || entry.code.toLowerCase().includes(q)
      );
      if (resultEl) resultEl.textContent = `${rows.length} challenge${rows.length === 1 ? '' : 's'}`;
      bankEl.innerHTML = rows.length
        ? rows
            .map(
              (entry, animIdx) => `
              <article class="tile" style="animation-delay:${Math.min(animIdx * 28, 280)}ms">
                <div class="challenge-tile-head">
                  <small>${entry.code}</small>
                  <span class="challenge-track-tag ${entry.tagClass}">${entry.trackName}</span>
                </div>
                <h3>${entry.pair[0]}</h3>
                <p>${entry.pair[1]}</p>
                <a class="challenge-tile-cta" href="register.html?track=${entry.trackIdx}">Register with Track ↗</a>
              </article>`
            )
            .join('')
        : `<div class="tile" style="grid-column:1/-1;text-align:center;"><h3>No matching problem statements</h3><p>Try clearing your search or switching tracks above.</p></div>`;
    }

    function setBankFilter(nextBank) {
      activeBank = String(nextBank) === '0' || String(nextBank) === '1' ? String(nextBank) : 'all';
      filterButtons.forEach((x) => {
        const isMatch = String(x.dataset.bank) === activeBank;
        x.classList.toggle('active', isMatch);
        x.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      });
      renderBank();
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => setBankFilter(btn.dataset.bank));
    });

    document.querySelectorAll('[data-jump-bank]').forEach((jumpBtn) => {
      jumpBtn.addEventListener('click', () => {
        setBankFilter(jumpBtn.dataset.jumpBank);
        const challengesSec = document.getElementById('challenges');
        if (challengesSec) {
          challengesSec.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });

    const params = new URLSearchParams(window.location.search);
    const hashLower = window.location.hash.toLowerCase();
    if (params.get('track') === '0' || hashLower === '#dune-challenges') setBankFilter('0');
    else if (params.get('track') === '1' || hashLower === '#alchemy-challenges') setBankFilter('1');
    else if (filterButtons.some((b) => String(b.dataset.bank) === 'all')) setBankFilter('all');
    else setBankFilter('0');

    if (searchInput) searchInput.addEventListener('input', renderBank);
  }

  const formatsEl = document.querySelector('#formats');
  if (formatsEl) {
    formatsEl.innerHTML = [
      'Innovation Wall|Chart presentation',
      'Reel Your Innovation|60–90 second vertical video',
      'Build to Believe|Model or prototype',
      'Problem to Performance|Live skit',
      'Click to Explore|Interactive digital showcase',
      'The 3-Minute Pitch|Storytelling',
      'Future in Frames|Mini documentary'
    ]
      .map(
        (x, i) =>
          `<article class="tile"><small>FORMAT 0${i + 1}</small><h3>${x.split('|')[0]}</h3><p>${x.split('|')[1]}</p></article>`
      )
      .join('');
  }

  if (document.querySelector('#days')) {
    function tickCountdown() {
      const t = Math.max(0, Math.floor((new Date('2027-01-23T00:00:00+05:30') - Date.now()) / 1000));
      const vals = [Math.floor(t / 86400), Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60];
      ['days', 'hours', 'mins', 'secs'].forEach((id, i) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(vals[i]).padStart(2, '0');
      });
    }
    tickCountdown();
    setInterval(tickCountdown, 1000);
  }

  /* ========================================================================
     5b. Participant Registration & Contact Inquiry Modules (Supabase Connected)
     ======================================================================== */
  const choiceEl = document.querySelector('#choice');
  if (choiceEl) {
    const trackParam = new URLSearchParams(location.search).get('track');
    if (trackParam === '0' || trackParam === '1') {
      choiceEl.value = trackParam;
    }
  }

  const regForm = document.getElementById('vyomaRegisterForm');
  if (regForm && choiceEl) {
    const challengeEl = document.getElementById('regChallenge');
    const teamSizeEl = document.getElementById('regTeamSize');
    const teamNameEl = document.getElementById('regTeamName');
    const teamReqNoteEl = document.getElementById('regTeamReqNote');
    const teamBoxEl = document.getElementById('regTeamBox');
    const membersListEl = document.getElementById('regMembersList');
    const regErrorEl = document.getElementById('regError');
    const regSubmitBtn = document.getElementById('regSubmitBtn');
    const regSuccessEl = document.getElementById('regSuccess');
    const regRefCodeEl = document.getElementById('regRefCode');
    const regSummaryEl = document.getElementById('regSummaryList');
    const regEmailStatusEl = document.getElementById('regEmailStatus');
    const regAnotherBtn = document.getElementById('regAnotherBtn');
    const regCopyIdBtn = document.getElementById('regCopyIdBtn');
    const regStatusNotice = document.getElementById('regStatusNotice');

    let isSubmittingReg = false;
    let registrationsOpen = true;
    let teamRules = { min_size: 2, max_size: 4, allow_individual: true };
    let activeSubmissionKey = '';

    const nextSubmissionKey = () =>
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `vyoma-reg-${crypto.randomUUID()}`
        : `vyoma-reg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

    regForm.addEventListener('input', () => { activeSubmissionKey = ''; });
    regForm.addEventListener('change', () => { activeSubmissionKey = ''; });

    function populateChallengesForTrack() {
      if (!challengeEl) return;
      const trackIdx = choiceEl.value === '1' ? 1 : 0;
      const list = (banks[trackIdx] || []).map(([title]) => title);
      list.push('Open Idea within Track');
      challengeEl.innerHTML = list
        .map((title) => `<option value="${title.replace(/"/g, '&quot;')}">${title}</option>`)
        .join('');
    }

    function syncTrackInUrl() {
      const url = new URL(location.href);
      url.searchParams.set('track', choiceEl.value === '1' ? '1' : '0');
      history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }

    function renderTeamMemberInputs() {
      if (!teamSizeEl || !membersListEl || !teamBoxEl) return;
      const totalSize = Math.max(1, Math.min(4, Number(teamSizeEl.value || 1)));
      const extraNeeded = totalSize - 1;

      if (teamReqNoteEl) {
        teamReqNoteEl.textContent = totalSize === 1 ? '(Optional for Individual)' : '(Optional / Recommended)';
      }

      if (extraNeeded <= 0) {
        teamBoxEl.hidden = true;
        membersListEl.innerHTML = '';
        return;
      }

      const existing = [...membersListEl.querySelectorAll('.reg-member-card')].map((card) => ({
        full_name: card.querySelector('[data-m="full_name"]')?.value || '',
        email: card.querySelector('[data-m="email"]')?.value || '',
        phone_number: card.querySelector('[data-m="phone_number"]')?.value || '',
        college_name: card.querySelector('[data-m="college_name"]')?.value || '',
        department: card.querySelector('[data-m="department"]')?.value || '',
        academic_year: card.querySelector('[data-m="academic_year"]')?.value || ''
      }));

      teamBoxEl.hidden = false;
      membersListEl.innerHTML = Array.from({ length: extraNeeded }, (_, idx) => {
        const prev = existing[idx] || {};
        const n = idx + 2;
        const esc = (v) => String(v || '').replace(/"/g, '&quot;');
        return `
          <div class="reg-member-card">
            <div class="reg-member-head">
              <span>Teammate #${n}</span>
              <small>Team Member</small>
            </div>
            <div class="reg-grid">
              <div class="reg-field">
                <label for="mName${n}">Full Name *</label>
                <input class="reg-input" id="mName${n}" data-m="full_name" type="text" maxlength="120" required value="${esc(prev.full_name)}" placeholder="Full name">
              </div>
              <div class="reg-field">
                <label for="mEmail${n}">Email Address *</label>
                <input class="reg-input" id="mEmail${n}" data-m="email" type="email" maxlength="160" required value="${esc(prev.email)}" placeholder="teammate@example.edu">
              </div>
              <div class="reg-field">
                <label for="mPhone${n}">Phone Number</label>
                <input class="reg-input" id="mPhone${n}" data-m="phone_number" type="tel" maxlength="20" value="${esc(prev.phone_number)}" placeholder="Optional mobile">
              </div>
              <div class="reg-field">
                <label for="mCollege${n}">College</label>
                <input class="reg-input" id="mCollege${n}" data-m="college_name" type="text" maxlength="180" value="${esc(prev.college_name)}" placeholder="Leave blank if same college">
              </div>
              <div class="reg-field">
                <label for="mDept${n}">Department</label>
                <input class="reg-input" id="mDept${n}" data-m="department" type="text" maxlength="120" value="${esc(prev.department)}" placeholder="Leave blank if same">
              </div>
              <div class="reg-field">
                <label for="mYear${n}">Academic Year</label>
                <select class="reg-input" id="mYear${n}" data-m="academic_year">
                  <option value="">Same as Lead</option>
                  <option value="1st Year" ${prev.academic_year === '1st Year' ? 'selected' : ''}>1st Year</option>
                  <option value="2nd Year" ${prev.academic_year === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                  <option value="3rd Year" ${prev.academic_year === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                  <option value="4th Year" ${prev.academic_year === '4th Year' ? 'selected' : ''}>4th Year</option>
                  <option value="Postgraduate" ${prev.academic_year === 'Postgraduate' ? 'selected' : ''}>Postgraduate</option>
                </select>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    function showRegError(msg) {
      if (!regErrorEl) return;
      regErrorEl.textContent = msg;
      regErrorEl.hidden = false;
      regErrorEl.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
    }

    function clearRegError() {
      if (regErrorEl) {
        regErrorEl.hidden = true;
        regErrorEl.textContent = '';
      }
    }

    populateChallengesForTrack();
    renderTeamMemberInputs();
    choiceEl.addEventListener('change', () => {
      populateChallengesForTrack();
      syncTrackInUrl();
    });
    if (teamSizeEl) teamSizeEl.addEventListener('change', renderTeamMemberInputs);

    // Load live registration rules/status from site_settings if Supabase is active
    if (window.VyomaSupabase && window.VyomaSupabase.isConfigured) {
      window.VyomaSupabase.fetchPublicSiteSettings()
        .then((settings) => {
          if (settings.registration_open && settings.registration_open.enabled === false) {
            registrationsOpen = false;
            if (regStatusNotice) {
              regStatusNotice.textContent =
                settings.registration_open.notice || 'Registrations for VYOMA 2K27 are currently closed.';
              regStatusNotice.hidden = false;
            }
            if (regSubmitBtn) {
              regSubmitBtn.disabled = true;
              regSubmitBtn.textContent = 'Registrations Closed';
            }
          }
          if (settings.team_rules) {
            teamRules = {
              min_size: Number(settings.team_rules.min_size || 2),
              max_size: Number(settings.team_rules.max_size || 4),
              allow_individual: settings.team_rules.allow_individual !== false
            };
            if (teamSizeEl) {
              const indivOpt = teamSizeEl.querySelector('option[value="1"]');
              if (indivOpt) indivOpt.disabled = !teamRules.allow_individual;
              if (!teamRules.allow_individual && Number(teamSizeEl.value) === 1) {
                teamSizeEl.value = String(teamRules.min_size);
                renderTeamMemberInputs();
              }
            }
          }
          if (settings.registration_deadline && settings.registration_deadline.label) {
            const dl = document.getElementById('regDeadlineLine');
            if (dl) dl.textContent = `Registration deadline: ${settings.registration_deadline.label}`;
          }
          if (settings.external_registration_url && settings.external_registration_url.url && regStatusNotice) {
            const extUrl = window.VyomaSupabase.sanitizeUrl(settings.external_registration_url.url);
            if (extUrl && !registrationsOpen) {
              regStatusNotice.innerHTML = `${window.VyomaSupabase.escapeHtml(regStatusNotice.textContent)} <a href="${extUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Official portal ↗</a>`;
            }
          }
        })
        .catch(() => {});
    }

    const emailRx = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmittingReg) return;
      clearRegError();

      if (!registrationsOpen) {
        showRegError('Registrations for VYOMA 2K27 are currently closed.');
        return;
      }

      if (!window.VyomaSupabase || !window.VyomaSupabase.isConfigured) {
        showRegError(
          'Registration backend is awaiting Supabase public credentials in supabase-config.js.'
        );
        return;
      }

      const honeypot = document.getElementById('regHoneypot')?.value || '';
      if (honeypot.trim().length > 0) {
        showRegError('Invalid submission.');
        return;
      }

      const participantName = document.getElementById('regName')?.value.trim() || '';
      const email = document.getElementById('regEmail')?.value.trim().toLowerCase() || '';
      const phone = document.getElementById('regPhone')?.value.trim() || '';
      const college = document.getElementById('regCollege')?.value.trim() || '';
      const dept = document.getElementById('regDept')?.value.trim() || '';
      const year = document.getElementById('regYear')?.value.trim() || '';
      const selectedTrack = choiceEl.value === '1' ? 'Alchemy' : 'Dune to Dawn';
      const selectedChallenge = challengeEl?.value.trim() || '';
      const teamName = teamNameEl?.value.trim() || '';
      const teamSize = Number(teamSizeEl?.value || 1);
      const consent = Boolean(document.getElementById('regConsent')?.checked);

      if (participantName.length < 2) return showRegError('Please enter your full name.');
      if (!emailRx.test(email)) return showRegError('Please enter a valid email address.');
      const phoneDigits = phone.replace(/\D/g, '');
      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        return showRegError('Please enter a valid 10 to 15 digit phone number.');
      }
      if (college.length < 2 || dept.length < 2 || !year) {
        return showRegError('Please enter your college, department, and academic year.');
      }
      if (!selectedChallenge) return showRegError('Please choose a challenge domain.');
      if (teamSize > 1 && teamSize < teamRules.min_size) {
        return showRegError(`Team entries require at least ${teamRules.min_size} participants.`);
      }
      if (teamSize === 1 && !teamRules.allow_individual) {
        return showRegError(`Individual entries are disabled; minimum team size is ${teamRules.min_size}.`);
      }

      const memberCards = [...(membersListEl?.querySelectorAll('.reg-member-card') || [])];
      const members = [];
      for (let i = 0; i < memberCards.length; i++) {
        const card = memberCards[i];
        const mName = card.querySelector('[data-m="full_name"]')?.value.trim() || '';
        const mEmail = card.querySelector('[data-m="email"]')?.value.trim().toLowerCase() || '';
        const mPhone = card.querySelector('[data-m="phone_number"]')?.value.trim() || '';
        const mCollege = card.querySelector('[data-m="college_name"]')?.value.trim() || college;
        const mDept = card.querySelector('[data-m="department"]')?.value.trim() || dept;
        const mYear = card.querySelector('[data-m="academic_year"]')?.value.trim() || year;
        if (mName.length < 2) return showRegError(`Please enter a valid full name for Teammate #${i + 2}.`);
        if (!emailRx.test(mEmail)) return showRegError(`Please enter a valid email for Teammate #${i + 2}.`);
        if (mPhone && (mPhone.replace(/\D/g, '').length < 10 || mPhone.replace(/\D/g, '').length > 15)) {
          return showRegError(`Phone number for Teammate #${i + 2} must be 10 to 15 digits.`);
        }
        members.push({
          full_name: mName,
          email: mEmail,
          phone_number: mPhone,
          college_name: mCollege,
          department: mDept,
          academic_year: mYear
        });
      }

      if (!consent) {
        return showRegError('Please confirm participant accuracy and privacy consent before submitting.');
      }

      if (!activeSubmissionKey) {
        activeSubmissionKey = nextSubmissionKey();
      }

      isSubmittingReg = true;
      if (regSubmitBtn) {
        regSubmitBtn.disabled = true;
        regSubmitBtn.textContent = 'Securing Registration…';
      }

      try {
        const res = await window.VyomaSupabase.submitParticipantRegistration({
          participant_name: participantName,
          email,
          phone_number: phone,
          college_name: college,
          department: dept,
          academic_year: year,
          selected_track: selectedTrack,
          selected_challenge: selectedChallenge,
          team_name: teamName || null,
          members,
          consent: true,
          website_url: honeypot,
          idempotency_key: activeSubmissionKey
        });

        const esc = window.VyomaSupabase.escapeHtml;
        if (regRefCodeEl) regRefCodeEl.textContent = res.registration_number;
        const regTrackStatusBtn = document.getElementById('regTrackStatusBtn');
        if (regTrackStatusBtn && res.registration_number) {
          regTrackStatusBtn.href = `track-registration.html?id=${encodeURIComponent(res.registration_number)}`;
        }
        if (regSummaryEl) {
          const displayStatus = String(res.registration_status || 'pending').replace(/^[a-z]/, (c) => c.toUpperCase());
          regSummaryEl.innerHTML = `
            <div><span>${res.team_name ? 'Team Name' : 'Participant'}</span><strong>${esc(res.team_name || res.participant_name)}</strong></div>
            ${res.team_name ? `<div><span>Team Lead</span><strong>${esc(res.participant_name)}</strong></div>` : ''}
            <div><span>Selected Track</span><strong>${esc(res.selected_track)}</strong></div>
            <div><span>Challenge Domain</span><strong>${esc(res.selected_challenge)}</strong></div>
            <div><span>Participants</span><strong>${esc(String(res.team_size))}</strong></div>
            <div><span>Registration Status</span><strong>${esc(displayStatus)}</strong></div>
          `;
        }
        if (regEmailStatusEl) {
          if (res.email_sent) {
            regEmailStatusEl.textContent = 'A confirmation email has been dispatched to your registered address.';
          } else if (res.email_configured) {
            regEmailStatusEl.textContent =
              'Your registration is safely saved, though confirmation email delivery did not complete. Please copy and save your Registration ID above.';
          } else {
            regEmailStatusEl.textContent =
              'Email confirmation is not configured yet. Your registration is saved in the database — please copy or screenshot your Registration ID above.';
          }
        }
        if (regCopyIdBtn) {
          regCopyIdBtn.textContent = 'Copy Registration ID';
          regCopyIdBtn.onclick = async () => {
            try {
              await navigator.clipboard.writeText(res.registration_number);
              regCopyIdBtn.textContent = 'Copied ✓';
              window.setTimeout(() => { regCopyIdBtn.textContent = 'Copy Registration ID'; }, 2400);
            } catch (_) {
              regCopyIdBtn.textContent = res.registration_number;
            }
          };
        }

        activeSubmissionKey = '';
        regForm.hidden = true;
        if (regSuccessEl) regSuccessEl.hidden = false;
      } catch (err) {
        showRegError(err?.message || 'Registration failed. Your entered details have been kept intact.');
      } finally {
        isSubmittingReg = false;
        if (regSubmitBtn && registrationsOpen) {
          regSubmitBtn.disabled = false;
          regSubmitBtn.textContent = 'Complete Registration ↗';
        }
      }
    });

    if (regAnotherBtn) {
      regAnotherBtn.addEventListener('click', () => {
        activeSubmissionKey = '';
        regForm.reset();
        const trackParam = new URLSearchParams(location.search).get('track');
        if (trackParam === '0' || trackParam === '1') {
          choiceEl.value = trackParam;
        }
        populateChallengesForTrack();
        renderTeamMemberInputs();
        clearRegError();
        if (regSuccessEl) regSuccessEl.hidden = true;
        regForm.hidden = false;
      });
    }
  }

  // Track Registration Status Page Handler
  const trackForm = document.getElementById('vyomaTrackForm');
  if (trackForm) {
    const regIdInput = document.getElementById('trackRegId');
    const emailInput = document.getElementById('trackEmail');
    const hpInput = document.getElementById('trackHoneypot');
    const submitBtn = document.getElementById('trackSubmitBtn');
    const clearBtn = document.getElementById('trackClearBtn');
    const errEl = document.getElementById('trackError');
    const resultCard = document.getElementById('trackResultCard');
    const trRegNumberEl = document.getElementById('trRegNumber');
    const trStatusBadgeEl = document.getElementById('trStatusBadge');
    const trStatusDescEl = document.getElementById('trStatusDesc');
    const trTimelineEl = document.getElementById('trackTimeline');
    const trRemarksBox = document.getElementById('trPublicRemarksBox');
    const trRemarksText = document.getElementById('trPublicRemarksText');
    const trDetailsGrid = document.getElementById('trDetailsGrid');
    const trCopyIdBtn = document.getElementById('trCopyIdBtn');
    const trRefreshBtn = document.getElementById('trRefreshBtn');

    let isCheckingTrack = false;
    let lastLookup = null;

    // Prefill ONLY Registration ID from URL query param (?id=...); never pass or read email in URL
    try {
      const params = new URLSearchParams(window.location.search);
      const prefillId = params.get('id');
      if (prefillId && regIdInput) {
        regIdInput.value = String(prefillId).trim().toUpperCase();
      }
    } catch (_) {}

    function showTrackErr(msg) {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.hidden = false;
    }

    function clearTrackErr() {
      if (errEl) {
        errEl.hidden = true;
        errEl.textContent = '';
      }
    }

    function setTrackBtnLoading(btn, loading, idleText, busyText) {
      if (!btn) return;
      btn.disabled = loading;
      btn.classList.toggle('is-loading', loading);
      const label = btn.querySelector('.track-btn-label');
      if (label) label.textContent = loading ? busyText : idleText;
    }

    function buildTimelineHtml(statusKey) {
      const normalized = statusKey === 'confirmed' ? 'approved' : (statusKey || 'pending');
      const esc = window.VyomaSupabase.escapeHtml;

      if (normalized === 'rejected' || normalized === 'waitlisted' || normalized === 'cancelled') {
        const meta = window.VyomaSupabase.REGISTRATION_STATUS_META[normalized] || { label: normalized, tone: normalized };
        return `
          <div class="track-steps track-steps--outcome">
            <div class="track-step is-done">
              <span class="track-node">✓</span>
              <div class="track-step-copy">
                <strong>Registration Submitted</strong>
                <small>Entry logged</small>
              </div>
            </div>
            <div class="track-connector is-active"><span></span></div>
            <div class="track-step is-outcome track-step--${esc(meta.tone)}">
              <span class="track-node">${normalized === 'waitlisted' ? '⏳' : '✕'}</span>
              <div class="track-step-copy">
                <strong>${esc(meta.label)}</strong>
                <small>${normalized === 'waitlisted' ? 'Awaiting slot availability' : normalized === 'rejected' ? 'Not approved' : 'Registration cancelled'}</small>
              </div>
            </div>
          </div>
        `;
      }

      const stageIdx = normalized === 'approved' ? 2 : normalized === 'under_review' ? 1 : 0;
      const stages = [
        { title: 'Registration Submitted', sub: 'Entry received' },
        { title: 'Under Review', sub: 'Committee evaluation' },
        { title: 'Approved', sub: 'Confirmed for VYOMA 2K27' }
      ];

      return `
        <div class="track-steps">
          ${stages
            .map((st, idx) => {
              const isDone = idx < stageIdx || (stageIdx === 2 && idx === 2);
              const isCurrent = idx === stageIdx;
              const cls = isDone && !isCurrent ? 'is-done' : isDone && isCurrent ? 'is-done is-current' : isCurrent ? 'is-done is-current' : 'is-upcoming';
              const glyph = isDone ? '✓' : `0${idx + 1}`;
              const connector = idx < stages.length - 1
                ? `<div class="track-connector ${idx < stageIdx ? 'is-active' : ''}"><span></span></div>`
                : '';
              return `
                <div class="track-step ${cls}">
                  <span class="track-node">${glyph}</span>
                  <div class="track-step-copy">
                    <strong>${esc(st.title)}</strong>
                    <small>${esc(st.sub)}</small>
                  </div>
                </div>
                ${connector}
              `;
            })
            .join('')}
        </div>
      `;
    }

    function renderTrackResult(reg) {
      const sb = window.VyomaSupabase;
      const esc = sb.escapeHtml;
      const rawStatus = String(reg.registration_status || 'pending').toLowerCase();
      const statusKey = rawStatus === 'confirmed' ? 'approved' : rawStatus;
      const meta = sb.REGISTRATION_STATUS_META[statusKey] || sb.REGISTRATION_STATUS_META.pending;

      if (trRegNumberEl) trRegNumberEl.textContent = reg.registration_number;
      if (trStatusBadgeEl) {
        trStatusBadgeEl.className = `track-status-badge track-status-badge--${meta.tone}`;
        trStatusBadgeEl.textContent = meta.label;
      }
      if (trStatusDescEl) trStatusDescEl.textContent = meta.description;
      if (trTimelineEl) trTimelineEl.innerHTML = buildTimelineHtml(statusKey);

      if (trRemarksBox && trRemarksText) {
        const remark = String(reg.public_remarks || '').trim();
        trRemarksBox.hidden = !remark;
        trRemarksText.textContent = remark;
      }

      if (trDetailsGrid) {
        const createdText = reg.created_at ? new Date(reg.created_at).toLocaleString() : '—';
        const updatedText = reg.status_updated_at ? new Date(reg.status_updated_at).toLocaleString() : createdText;
        trDetailsGrid.innerHTML = `
          <div><span>Registration ID</span><strong><code>${esc(reg.registration_number)}</code></strong></div>
          <div><span>Team Name</span><strong>${esc(reg.team_name || 'Individual Entry')}</strong></div>
          <div><span>Team Lead</span><strong>${esc(reg.team_lead_name || '—')}</strong></div>
          <div><span>Verified Email</span><strong>${esc(reg.email_masked || '—')}</strong></div>
          <div><span>College / Institution</span><strong>${esc(reg.college_name || '—')}</strong></div>
          <div><span>Selected Track</span><strong>${esc(reg.selected_track || '—')}</strong></div>
          <div><span>Challenge Domain</span><strong>${esc(reg.selected_challenge || '—')}</strong></div>
          <div><span>Participants</span><strong>${esc(String(reg.team_size || 1))}</strong></div>
          <div><span>Registered On</span><strong>${esc(createdText)}</strong></div>
          <div><span>Last Status Update</span><strong>${esc(updatedText)}</strong></div>
          <div><span>Current Status</span><strong>${esc(meta.label)}</strong></div>
        `;
      }

      if (trCopyIdBtn) {
        trCopyIdBtn.textContent = 'Copy Registration ID';
        trCopyIdBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(reg.registration_number);
            trCopyIdBtn.textContent = 'Copied ✓';
            window.setTimeout(() => { trCopyIdBtn.textContent = 'Copy Registration ID'; }, 2400);
          } catch (_) {
            trCopyIdBtn.textContent = reg.registration_number;
          }
        };
      }

      if (resultCard) {
        resultCard.hidden = false;
        resultCard.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
    }

    async function performTrackingLookup({ isRefresh = false } = {}) {
      if (isCheckingTrack) return;
      clearTrackErr();

      if (!window.VyomaSupabase || !window.VyomaSupabase.isConfigured) {
        showTrackErr('Registration tracking requires Supabase public configuration.');
        return;
      }

      const registrationId = isRefresh && lastLookup
        ? lastLookup.registration_id
        : (regIdInput?.value || '').trim().toUpperCase();
      const email = isRefresh && lastLookup
        ? lastLookup.email
        : (emailInput?.value || '').trim().toLowerCase();

      if (!registrationId) {
        showTrackErr('Please enter your Registration ID (e.g., VYOMA26-1006-0C42).');
        return;
      }
      if (!email) {
        showTrackErr('Please enter your registered email address.');
        return;
      }

      isCheckingTrack = true;
      setTrackBtnLoading(submitBtn, true, 'Check Registration Status ↗', 'Checking Status…');
      setTrackBtnLoading(trRefreshBtn, true, 'Refresh Status ↻', 'Refreshing…');

      try {
        const reg = await window.VyomaSupabase.trackParticipantRegistration({
          registration_id: registrationId,
          email,
          honeypot: hpInput?.value || ''
        });
        lastLookup = { registration_id: registrationId, email };
        renderTrackResult(reg);
      } catch (err) {
        if (!isRefresh && resultCard) resultCard.hidden = true;
        showTrackErr(err?.message || 'Unable to verify registration details.');
      } finally {
        isCheckingTrack = false;
        setTrackBtnLoading(submitBtn, false, 'Check Registration Status ↗', 'Checking Status…');
        setTrackBtnLoading(trRefreshBtn, false, 'Refresh Status ↻', 'Refreshing…');
      }
    }

    trackForm.addEventListener('submit', (e) => {
      e.preventDefault();
      void performTrackingLookup({ isRefresh: false });
    });

    if (trRefreshBtn) {
      trRefreshBtn.addEventListener('click', () => {
        void performTrackingLookup({ isRefresh: true });
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        trackForm.reset();
        lastLookup = null;
        clearTrackErr();
        if (resultCard) resultCard.hidden = true;
        if (window.location.search) {
          try {
            window.history.replaceState({}, '', window.location.pathname);
          } catch (_) {}
        }
      });
    }
  }

  const contactForm = document.getElementById('vyomaContactForm');
  if (contactForm) {
    const feedbackEl = document.getElementById('contactFeedback');
    const submitBtn = document.getElementById('contactSubmitBtn');
    let sending = false;

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sending) return;
      if (feedbackEl) {
        feedbackEl.hidden = true;
        feedbackEl.className = 'reg-alert';
      }

      if (!window.VyomaSupabase || !window.VyomaSupabase.isConfigured) {
        if (feedbackEl) {
          feedbackEl.classList.add('reg-alert--error');
          feedbackEl.textContent = 'Contact form requires Supabase public credentials in supabase-config.js.';
          feedbackEl.hidden = false;
        }
        return;
      }

      const senderName = document.getElementById('contactName')?.value.trim() || '';
      const email = document.getElementById('contactEmail')?.value.trim() || '';
      const subject = document.getElementById('contactSubject')?.value.trim() || '';
      const message = document.getElementById('contactMessage')?.value.trim() || '';

      sending = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending…';
      }

      try {
        await window.VyomaSupabase.submitContactInquiry({
          sender_name: senderName,
          email,
          subject,
          message
        });
        contactForm.reset();
        if (feedbackEl) {
          feedbackEl.classList.add('reg-alert--info');
          feedbackEl.textContent = 'Message sent! The VVISC team will review your inquiry soon.';
          feedbackEl.hidden = false;
        }
      } catch (err) {
        if (feedbackEl) {
          feedbackEl.classList.add('reg-alert--error');
          feedbackEl.textContent = err?.message || 'Could not send message.';
          feedbackEl.hidden = false;
        }
      } finally {
        sending = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send Message ↗';
        }
      }
    });
  }

  // Hydrate Global Public Site Settings (Announcements, Footer Socials, Coordinator)
  if (window.VyomaSupabase && window.VyomaSupabase.isConfigured) {
    window.VyomaSupabase.fetchPublicSiteSettings()
      .then((settings) => {
        if (settings.announcement && settings.announcement.enabled && settings.announcement.message) {
          const existingBar = document.querySelector('.site-announcement');
          if (!existingBar) {
            const bar = document.createElement('div');
            bar.className = 'site-announcement';
            bar.textContent = String(settings.announcement.message);
            const mainEl = document.querySelector('main');
            if (mainEl && mainEl.parentNode) {
              mainEl.parentNode.insertBefore(bar, mainEl);
            }
          }
        }
        if (settings.social_links && settings.social_links.instagram) {
          const safeInsta = window.VyomaSupabase.sanitizeUrl(settings.social_links.instagram);
          if (safeInsta) {
            document.querySelectorAll('footer a[href*="instagram.com"], #regInstagramBtn').forEach((a) => {
              a.href = safeInsta;
              if (settings.social_links.instagram_handle) {
                a.textContent = `${settings.social_links.instagram_handle} ↗`;
              }
            });
          }
        }
        if (settings.event_info && settings.event_info.dates) {
          const evSub = document.getElementById('regEventSubtitle');
          if (evSub) evSub.textContent = `${settings.event_info.dates} · ${settings.event_info.venue || 'VVITU'}`;
        }
        if (settings.contact_info && settings.contact_info.faculty_coordinator) {
          const coordEl = document.getElementById('regCoordinatorName');
          if (coordEl) coordEl.textContent = settings.contact_info.faculty_coordinator;
        }
      })
      .catch(() => {});
  }

  /* ========================================================================
     6. Global Cosmic Register Capsule (Magnetic Hover, Ripple, Theme Adapt)
     ======================================================================== */
  const globalRegisterBtn = document.getElementById('globalRegisterBtn');
  if (globalRegisterBtn) {
    const regRippleWrap = globalRegisterBtn.querySelector('.cosmic-register__ripple');
    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    let isLaunchingReg = false;

    // Subtle magnetic cursor-following glow & capsule micro-translation
    globalRegisterBtn.addEventListener('pointermove', (e) => {
      if (!hoverQuery.matches || prefersReducedMotion.matches) return;
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const rect = globalRegisterBtn.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const normX = (relX / Math.max(1, rect.width) - 0.5) * 2;
      const normY = (relY / Math.max(1, rect.height) - 0.5) * 2;

      globalRegisterBtn.style.setProperty('--mx', `${relX.toFixed(1)}px`);
      globalRegisterBtn.style.setProperty('--my', `${relY.toFixed(1)}px`);
      globalRegisterBtn.style.setProperty('--tx', `${(normX * 4).toFixed(2)}px`);
      globalRegisterBtn.style.setProperty('--ty', `${(normY * 3).toFixed(2)}px`);
    });

    globalRegisterBtn.addEventListener('pointerleave', () => {
      globalRegisterBtn.style.setProperty('--tx', '0px');
      globalRegisterBtn.style.setProperty('--ty', '0px');
    });

    // Click energy ripple + brief launch animation + existing registration navigation
    globalRegisterBtn.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      if (isLaunchingReg) return;

      const rect = globalRegisterBtn.getBoundingClientRect();
      const rx = e.clientX ? e.clientX - rect.left : rect.width / 2;
      const ry = e.clientY ? e.clientY - rect.top : rect.height / 2;

      if (regRippleWrap && !prefersReducedMotion.matches) {
        regRippleWrap.innerHTML = '';
        const wave = document.createElement('span');
        wave.className = 'ripple-wave';
        wave.style.left = `${rx.toFixed(1)}px`;
        wave.style.top = `${ry.toFixed(1)}px`;
        regRippleWrap.appendChild(wave);
      }

      const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
      if (file === 'register.html') {
        const choiceTarget = document.getElementById('choice');
        if (choiceTarget) {
          choiceTarget.scrollIntoView({
            behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
            block: 'center'
          });
          choiceTarget.focus({ preventScroll: true });
        }
        return;
      }

      if (prefersReducedMotion.matches) {
        window.location.href = globalRegisterBtn.getAttribute('href') || 'register.html';
        return;
      }

      isLaunchingReg = true;
      globalRegisterBtn.classList.add('is-launching');
      const veil = document.getElementById('pageTransition');

      setTimeout(() => {
        if (veil) veil.classList.add('is-active');
        setTimeout(() => {
          window.location.href = globalRegisterBtn.getAttribute('href') || 'register.html';
        }, 180);
      }, 170);
    });

    // Dynamic theme adaptation: Galaxy (default) / Dune to Dawn / Alchemy
    const duneWorld = document.querySelector('.world.dune');
    const alchemyWorld = document.querySelector('.world.alchemy');

    function updateRegisterTheme() {
      let nextTheme = 'galaxy';
      const probeY = Math.min(260, window.innerHeight * 0.35);

      if (duneWorld) {
        const r = duneWorld.getBoundingClientRect();
        if (r.top <= probeY && r.bottom >= probeY) {
          nextTheme = 'dune';
        }
      }
      if (alchemyWorld) {
        const r = alchemyWorld.getBoundingClientRect();
        if (r.top <= probeY && r.bottom >= probeY) {
          nextTheme = 'alchemy';
        }
      }

      if (globalRegisterBtn.getAttribute('data-reg-theme') !== nextTheme) {
        globalRegisterBtn.setAttribute('data-reg-theme', nextTheme);
      }
    }

    if (duneWorld || alchemyWorld) {
      let themeTicking = false;
      window.addEventListener(
        'scroll',
        () => {
          if (!themeTicking) {
            themeTicking = true;
            requestAnimationFrame(() => {
              themeTicking = false;
              updateRegisterTheme();
            });
          }
        },
        { passive: true }
      );
      updateRegisterTheme();
    } else {
      globalRegisterBtn.setAttribute('data-reg-theme', 'galaxy');
    }
  }

  /* ========================================================================
     7. Global Theme Toggle & Persistent Light / Dark Mode
     ======================================================================== */
  const THEME_STORAGE_KEY = 'vyoma2k26_theme';
  const themeToggle = document.getElementById('themeToggle');
  let waveFallbackEl = null;
  let waveTimer = null;

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist = false) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = normalized;

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
      } catch (_) {
        // Ignore storage write errors
      }
    }

    if (themeToggle) {
      const isLight = normalized === 'light';
      themeToggle.classList.toggle('is-light', isLight);
      themeToggle.setAttribute('aria-checked', isLight ? 'true' : 'false');
      themeToggle.setAttribute(
        'aria-label',
        isLight ? 'Switch to Dark Mode (Midnight Universe)' : 'Switch to Light Mode (Celestial Dawn)'
      );
    }
  }

  function triggerWaveFallback(theme, x, y) {
    if (prefersReducedMotion.matches) return;
    if (!waveFallbackEl) {
      waveFallbackEl = document.createElement('div');
      waveFallbackEl.className = 'theme-wave-fallback';
      waveFallbackEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(waveFallbackEl);
    }

    waveFallbackEl.style.setProperty('--vt-x', `${x}px`);
    waveFallbackEl.style.setProperty('--vt-y', `${y}px`);
    waveFallbackEl.style.background =
      theme === 'light'
        ? 'radial-gradient(circle at var(--vt-x) var(--vt-y), rgba(255, 250, 235, 0.34), rgba(112, 69, 184, 0.14) 42%, transparent 72%)'
        : 'radial-gradient(circle at var(--vt-x) var(--vt-y), rgba(139, 92, 246, 0.32), rgba(7, 6, 17, 0.22) 42%, transparent 72%)';

    waveFallbackEl.classList.remove('is-active');
    void waveFallbackEl.offsetWidth;
    waveFallbackEl.classList.add('is-active');

    if (waveTimer) clearTimeout(waveTimer);
    waveTimer = setTimeout(() => {
      if (waveFallbackEl) waveFallbackEl.classList.remove('is-active');
    }, 560);
  }

  // Sync initial DOM and button ARIA state on load
  applyTheme(getSavedTheme(), false);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      const nextTheme = current === 'light' ? 'dark' : 'light';

      const rect = themeToggle.getBoundingClientRect();
      const vtX = rect.left + rect.width / 2;
      const vtY = rect.top + rect.height / 2;

      document.documentElement.style.setProperty('--vt-x', `${vtX.toFixed(1)}px`);
      document.documentElement.style.setProperty('--vt-y', `${vtY.toFixed(1)}px`);

      if (typeof document.startViewTransition === 'function' && !prefersReducedMotion.matches) {
        try {
          document.startViewTransition(() => {
            applyTheme(nextTheme, true);
          });
          return;
        } catch (_) {
          // Fall back cleanly if view transition is interrupted
        }
      }

      triggerWaveFallback(nextTheme, vtX, vtY);
      applyTheme(nextTheme, true);
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
      applyTheme(e.newValue, false);
    }
  });

  /* ========================================================================
     8. Events Page: VVISC 2026 Annual Journey, Counters, SVG Route & Lightbox
     ======================================================================== */
  if (document.body.classList.contains('events-page')) {
    function initAmbientCosmos(canvas, alwaysDarkPalette = false) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const host = canvas.parentElement || canvas;
      let width = 0;
      let height = 0;
      let dpr = 1;
      let isInView = true;
      let rafId = null;
      let stars = [];
      let dust = [];
      let shootingStars = [];
      let lastTs = 0;
      let nextShootAt = performance.now() + 1800;

      function seedParticles() {
        const starCount = window.innerWidth < 768 ? 55 : 95;
        stars = Array.from({ length: starCount }, (_, idx) => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.6 + Math.random() * 1.6,
          vx: (Math.random() - 0.5) * 0.008,
          vy: (Math.random() - 0.5) * 0.008,
          alpha: 0.3 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
          twSpeed: 0.001 + Math.random() * 0.0022,
          tone: idx % 5 === 0 ? 'gold' : idx % 3 === 0 ? 'violet' : 'silver'
        }));

        const dustCount = window.innerWidth < 768 ? 16 : 30;
        dust = Array.from({ length: dustCount }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.4 + Math.random() * 2.2,
          vx: (Math.random() - 0.5) * 0.018,
          vy: -0.008 - Math.random() * 0.018,
          alpha: 0.14 + Math.random() * 0.24
        }));
      }

      function resize() {
        const rect = host.getBoundingClientRect();
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seedParticles();
      }

      function spawnMeteor() {
        if (prefersReducedMotion.matches || width < 320) return;
        shootingStars.push({
          x: width * (0.18 + Math.random() * 0.62),
          y: height * (0.06 + Math.random() * 0.28),
          vx: 0.36 + Math.random() * 0.24,
          vy: 0.14 + Math.random() * 0.12,
          len: 80 + Math.random() * 70,
          life: 0,
          maxLife: 760 + Math.random() * 340
        });
      }

      function drawStatic() {
        resize();
        const isLight = !alwaysDarkPalette && document.documentElement.dataset.theme === 'light';
        ctx.clearRect(0, 0, width, height);
        for (const s of stars) {
          ctx.globalAlpha = s.alpha * (isLight ? 0.55 : 0.85);
          ctx.fillStyle = isLight
            ? s.tone === 'gold' ? '#A67C38' : '#7045B8'
            : s.tone === 'gold' ? '#E8C38B' : s.tone === 'violet' ? '#A78BFA' : '#D9DCE8';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function render(now) {
        if (!isInView || document.hidden || prefersReducedMotion.matches) {
          rafId = null;
          return;
        }
        if (!lastTs) lastTs = now;
        const dt = Math.min(48, Math.max(8, now - lastTs));
        lastTs = now;

        const isLight = !alwaysDarkPalette && document.documentElement.dataset.theme === 'light';
        ctx.clearRect(0, 0, width, height);

        for (const s of stars) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < -4) s.x = width + 4;
          else if (s.x > width + 4) s.x = -4;
          if (s.y < -4) s.y = height + 4;
          else if (s.y > height + 4) s.y = -4;

          const tw = 0.65 + 0.35 * Math.sin(now * s.twSpeed + s.phase);
          ctx.globalAlpha = s.alpha * tw * (isLight ? 0.52 : 0.92);
          ctx.fillStyle = isLight
            ? s.tone === 'gold' ? '#A67C38' : s.tone === 'violet' ? '#7045B8' : '#3B82F6'
            : s.tone === 'gold' ? '#E8C38B' : s.tone === 'violet' ? '#C4B5FD' : '#E2E8F0';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const d of dust) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y < -8) d.y = height + 8;
          if (d.x < -8) d.x = width + 8;
          else if (d.x > width + 8) d.x = -8;

          ctx.globalAlpha = d.alpha * (isLight ? 0.45 : 0.8);
          ctx.fillStyle = isLight ? '#7045B8' : '#E8C38B';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (now >= nextShootAt) {
          spawnMeteor();
          nextShootAt = now + 3800 + Math.random() * 4400;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const m = shootingStars[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life >= m.maxLife) {
            shootingStars.splice(i, 1);
            continue;
          }
          const env = Math.sin((m.life / m.maxLife) * Math.PI);
          const mag = Math.hypot(m.vx, m.vy) || 1;
          const tx = m.x - (m.vx / mag) * m.len;
          const ty = m.y - (m.vy / mag) * m.len;
          const g = ctx.createLinearGradient(tx, ty, m.x, m.y);
          g.addColorStop(0, 'rgba(139, 92, 246, 0)');
          g.addColorStop(1, isLight ? `rgba(112, 69, 184, ${(0.55 * env).toFixed(2)})` : `rgba(255, 244, 214, ${(0.88 * env).toFixed(2)})`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }

        ctx.globalAlpha = 1;
        rafId = requestAnimationFrame(render);
      }

      resize();
      if (prefersReducedMotion.matches) {
        drawStatic();
      } else {
        rafId = requestAnimationFrame(render);
      }

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((e) => e.isIntersecting);
            isInView = visible;
            if (visible && !prefersReducedMotion.matches && !rafId) {
              lastTs = 0;
              rafId = requestAnimationFrame(render);
            }
          },
          { threshold: 0.02 }
        );
        io.observe(host);
      }

      window.addEventListener('resize', () => {
        if (prefersReducedMotion.matches) drawStatic();
        else resize();
      });

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && isInView && !prefersReducedMotion.matches && !rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(render);
        }
      });
    }

    initAmbientCosmos(document.getElementById('eventsHeroCanvas'), false);
    initAmbientCosmos(document.getElementById('finaleCanvas'), true);

    // 1. Staggered Impact Statistics & Count-Up Animations
    const statsGrid = document.getElementById('eventsStats');
    if (statsGrid) {
      let statsAnimated = false;
      const counterEls = [...statsGrid.querySelectorAll('[data-counter-kind]')];

      function formatCounter(kind, val) {
        if (kind === 'plus') return `${val}+`;
        if (kind === 'rupee-k') return `₹${val}K`;
        return String(val);
      }

      function animateCounter(el, delayMs) {
        const kind = el.dataset.counterKind;
        const target = Number(el.dataset.target || 0);
        if (prefersReducedMotion.matches) {
          el.textContent = formatCounter(kind, target);
          return;
        }
        const startVal = kind === 'year' ? 2000 : 0;
        const duration = kind === 'year' ? 1200 : 1350;
        el.textContent = formatCounter(kind, startVal);

        setTimeout(() => {
          const t0 = performance.now();
          function step(now) {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            const curr = Math.round(startVal + (target - startVal) * eased);
            el.textContent = formatCounter(kind, curr);
            if (p < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        }, delayMs);
      }

      function revealStats() {
        if (statsAnimated) return;
        statsAnimated = true;
        statsGrid.classList.add('is-in');
        counterEls.forEach((el, idx) => animateCounter(el, idx * 140));
      }

      if ('IntersectionObserver' in window) {
        const statsIo = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              revealStats();
              statsIo.disconnect();
            }
          },
          { threshold: 0.25 }
        );
        statsIo.observe(statsGrid);
      } else {
        revealStats();
      }
    }

    // 2. Scroll-Driven Constellation Journey (Milestones 01–05 Scrub + Milestone 06 Finale)
    const journeyStage = document.getElementById('journeyStage');
    const scenes = [...document.querySelectorAll('.milestone-scene')];
    const finaleSection = document.getElementById('milestone-06');
    const rail = document.getElementById('journeyRail');
    const railCurrent = document.getElementById('railCurrent');
    const railDots = [...document.querySelectorAll('.journey-rail__dot')];
    const routeProgress = document.getElementById('journeyRouteProgress');
    const routeNodes = [...document.querySelectorAll('.route-node')];
    const energyDot = document.getElementById('journeyEnergyDot');

    const routeLength = routeProgress && typeof routeProgress.getTotalLength === 'function'
      ? routeProgress.getTotalLength()
      : 1120;

    if (routeProgress) {
      routeProgress.style.strokeDasharray = `${routeLength}`;
      routeProgress.style.strokeDashoffset = `${routeLength}`;
    }

    const canScrubDesktop = () => window.innerWidth >= 1024 && !prefersReducedMotion.matches;

    function syncLayoutMode() {
      document.body.classList.toggle('is-scrub-ready', canScrubDesktop());
    }
    syncLayoutMode();

    function applyJourneyState(activeIdx, stageFraction) {
      const clampedIdx = Math.max(0, Math.min(5, activeIdx));
      const sceneIdx = Math.min(4, clampedIdx);

      scenes.forEach((scene, i) => {
        scene.classList.toggle('is-active', i === sceneIdx);
        scene.classList.toggle('is-passed', i < sceneIdx);
      });

      if (journeyStage && scenes[sceneIdx]) {
        const mood = scenes[sceneIdx].dataset.mood || 'gold';
        if (journeyStage.getAttribute('data-active-mood') !== mood) {
          journeyStage.setAttribute('data-active-mood', mood);
        }
      }

      if (railCurrent) {
        railCurrent.textContent = `0${clampedIdx + 1}`;
      }
      if (rail) {
        const teamEl = document.getElementById('teamShowcase');
        const teamTop = teamEl ? teamEl.getBoundingClientRect().top : Infinity;
        const inJourneyZone = window.scrollY > window.innerHeight * 0.45 && teamTop > window.innerHeight * 0.62;
        rail.classList.toggle('is-engaged', inJourneyZone);
        rail.style.setProperty('--rail-progress', (clampedIdx / 5).toFixed(3));
      }

      railDots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === clampedIdx);
        dot.classList.toggle('is-complete', i < clampedIdx);
      });

      routeNodes.forEach((node, i) => {
        node.classList.toggle('is-active', i === clampedIdx);
        node.classList.toggle('is-complete', i < clampedIdx);
      });

      const lineFraction = clampedIdx === 5
        ? 1
        : Math.max(0.02, Math.min(0.86, stageFraction * 0.84));

      if (routeProgress) {
        routeProgress.style.strokeDashoffset = `${(routeLength * (1 - lineFraction)).toFixed(2)}`;
      }
      if (energyDot && routeProgress && typeof routeProgress.getPointAtLength === 'function') {
        const pt = routeProgress.getPointAtLength(lineFraction * routeLength);
        energyDot.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      }

      if (!prefersReducedMotion.matches && scenes[sceneIdx]) {
        const localOffset = ((stageFraction * 5) % 1 - 0.5) * -14;
        scenes[sceneIdx].style.setProperty('--photo-parallax', `${localOffset.toFixed(1)}px`);
      }
    }

    function updateJourneyOnScroll() {
      if (!journeyStage || scenes.length === 0) return;

      if (finaleSection) {
        const fRect = finaleSection.getBoundingClientRect();
        if (fRect.top <= window.innerHeight * 0.55) {
          applyJourneyState(5, 1);
          return;
        }
      }

      if (canScrubDesktop()) {
        const stageRange = Math.max(1, journeyStage.offsetHeight - window.innerHeight);
        const progress = Math.max(0, Math.min(1, (window.scrollY - journeyStage.offsetTop) / stageRange));
        const activeScene = Math.min(4, Math.floor(progress * 4.999));
        applyJourneyState(activeScene, progress);
      } else {
        let bestIdx = 0;
        let bestDist = Infinity;
        const probeY = window.innerHeight * 0.42;
        scenes.forEach((sc, idx) => {
          const r = sc.getBoundingClientRect();
          const dist = Math.abs(r.top + r.height * 0.35 - probeY);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });
        applyJourneyState(bestIdx, bestIdx / 4);
      }
    }

    function scrollToMilestone(targetIdx) {
      const behavior = prefersReducedMotion.matches ? 'auto' : 'smooth';
      if (targetIdx >= 5 && finaleSection) {
        window.scrollTo({ top: finaleSection.offsetTop, behavior });
        return;
      }
      if (canScrubDesktop() && journeyStage) {
        const stageRange = Math.max(1, journeyStage.offsetHeight - window.innerHeight);
        const targetProgress = Math.min(0.95, targetIdx * 0.2 + 0.08);
        window.scrollTo({ top: journeyStage.offsetTop + targetProgress * stageRange, behavior });
        return;
      }
      const targetEl = scenes[targetIdx];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior, block: 'center' });
      }
    }

    railDots.forEach((dot) => {
      dot.addEventListener('click', () => {
        scrollToMilestone(Number(dot.dataset.milestoneTarget || 0));
      });
    });

    routeNodes.forEach((node) => {
      node.style.cursor = 'pointer';
      node.style.pointerEvents = 'auto';
      node.addEventListener('click', () => {
        scrollToMilestone(Number(node.dataset.routeNode || 0));
      });
    });

    if (window.gsap && window.ScrollTrigger && journeyStage) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({
        trigger: journeyStage,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: () => updateJourneyOnScroll()
      });
    }

    let journeyTicking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (!journeyTicking) {
          journeyTicking = true;
          requestAnimationFrame(() => {
            journeyTicking = false;
            updateJourneyOnScroll();
          });
        }
      },
      { passive: true }
    );

    window.addEventListener('resize', () => {
      syncLayoutMode();
      updateJourneyOnScroll();
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });

    updateJourneyOnScroll();

    // 3. Accessible Full-Screen Gallery Lightbox (Supports Static + Dynamic DB Cards + Milestone Sets + Swipe)
    const lightbox = document.getElementById('eventsLightbox');
    const milestoneGallerySets = new Map();
    if (lightbox) {
      const lbStage = document.getElementById('lightboxStage');
      const lbMilestone = document.getElementById('lightboxMilestone');
      const lbTitle = document.getElementById('lightboxTitle');
      const lbNote = document.getElementById('lightboxNote');
      const lbPrev = document.getElementById('lightboxPrev');
      const lbNext = document.getElementById('lightboxNext');
      const lbCloseBtn = lightbox.querySelector('.events-lightbox__close');
      let currentLbIndex = 0;
      let activeCustomItems = null;
      let lastTriggerEl = null;

      const getGalleryCards = () => [...document.querySelectorAll('[data-gallery-item]')];

      function renderLightboxItem(idx) {
        const sourceItems = Array.isArray(activeCustomItems) && activeCustomItems.length
          ? activeCustomItems
          : getGalleryCards().map((card) => ({
              title: card.dataset.title || '',
              milestone: card.dataset.milestone || '',
              src: card.dataset.src || '',
              slot: card.dataset.slot || ''
            }));
        if (!sourceItems.length) return;
        currentLbIndex = (idx + sourceItems.length) % sourceItems.length;
        const item = sourceItems[currentLbIndex];

        lbMilestone.textContent = item.milestone || '';
        lbTitle.textContent = item.title || '';

        if (item.src) {
          lbStage.innerHTML = '';
          const img = document.createElement('img');
          img.src = item.src;
          img.alt = item.title || item.milestone || 'Event gallery photo';
          lbStage.appendChild(img);
          lbNote.textContent = `${currentLbIndex + 1} / ${sourceItems.length}`;
        } else {
          const esc = window.VyomaSupabase ? window.VyomaSupabase.escapeHtml : (s) => s;
          lbStage.innerHTML = `
            <div class="events-lightbox__placeholder">
              <strong>${esc(item.title)}</strong>
              <p>Replaceable event documentation frame for <span>${esc(item.milestone)}</span>.</p>
              ${item.slot ? `<code>${esc(item.slot)}</code>` : ''}
            </div>
          `;
          lbNote.textContent = `Slot ${currentLbIndex + 1} of ${sourceItems.length} · Ready for chapter photograph`;
        }
      }

      function openLightbox(idx, triggerEl, customItems = null) {
        lastTriggerEl = triggerEl || document.activeElement;
        activeCustomItems = customItems;
        renderLightboxItem(idx);
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        if (lbCloseBtn) lbCloseBtn.focus();
      }

      function closeLightbox() {
        lightbox.hidden = true;
        activeCustomItems = null;
        document.body.style.overflow = '';
        if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
          lastTriggerEl.focus();
        }
      }

      document.addEventListener('click', (e) => {
        const viewAllTrigger = e.target.closest('[data-open-milestone-gallery]');
        if (viewAllTrigger) {
          const key = viewAllTrigger.dataset.openMilestoneGallery;
          const setItems = milestoneGallerySets.get(key);
          if (setItems && setItems.length) {
            openLightbox(0, viewAllTrigger, setItems);
          }
          return;
        }
        const trigger = e.target.closest('[data-gallery-item]');
        if (!trigger) return;
        const cards = getGalleryCards();
        const idx = cards.indexOf(trigger);
        if (idx >= 0) openLightbox(idx, trigger, null);
      });

      lightbox.querySelectorAll('[data-lightbox-close]').forEach((el) => {
        el.addEventListener('click', closeLightbox);
      });

      if (lbPrev) lbPrev.addEventListener('click', () => renderLightboxItem(currentLbIndex - 1));
      if (lbNext) lbNext.addEventListener('click', () => renderLightboxItem(currentLbIndex + 1));

      if (lbStage) {
        let touchStartX = 0;
        let touchStartY = 0;
        lbStage.addEventListener('touchstart', (te) => {
          const t = te.changedTouches && te.changedTouches[0];
          if (!t) return;
          touchStartX = t.clientX;
          touchStartY = t.clientY;
        }, { passive: true });
        lbStage.addEventListener('touchend', (te) => {
          const t = te.changedTouches && te.changedTouches[0];
          if (!t) return;
          const dx = t.clientX - touchStartX;
          const dy = t.clientY - touchStartY;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            renderLightboxItem(dx > 0 ? currentLbIndex - 1 : currentLbIndex + 1);
          }
        }, { passive: true });
      }

      document.addEventListener('keydown', (e) => {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          closeLightbox();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          renderLightboxItem(currentLbIndex - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          renderLightboxItem(currentLbIndex + 1);
        }
      });
    }

    // 4. Dynamic Supabase Team Showcase (Leadership Constellation & Orbital Network)
    function getInitials(name) {
      return String(name || '')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0] || '')
        .join('')
        .toUpperCase() || 'VV';
    }

    function getTeamSocialIconsHtml(member, esc, sb) {
      const linkedin = sb && member.linkedin_url ? sb.sanitizeUrl(member.linkedin_url, { linkedinOnly: true }) : '';
      const pubEmail = sb && member.public_email ? sb.sanitizeEmail(member.public_email) : '';
      const extra = member.extra_links && typeof member.extra_links === 'object' ? member.extra_links : {};
      const githubUrl = sb && extra.github ? sb.sanitizeUrl(extra.github) : '';
      const otherUrl = sb && (extra.website || extra.instagram) ? sb.sanitizeUrl(extra.website || extra.instagram) : '';
      const resolvedGithub = githubUrl || (otherUrl && /github\.com/i.test(otherUrl) ? otherUrl : '');
      const resolvedOther = otherUrl && otherUrl !== resolvedGithub ? otherUrl : '';

      const icons = [];
      if (linkedin) {
        icons.push(`
          <a class="team-social-icon" href="${linkedin}" target="_blank" rel="noopener noreferrer" aria-label="${esc(member.full_name)} on LinkedIn" title="LinkedIn">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
              <rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>
            </svg>
          </a>
        `);
      }
      if (resolvedGithub) {
        icons.push(`
          <a class="team-social-icon" href="${resolvedGithub}" target="_blank" rel="noopener noreferrer" aria-label="${esc(member.full_name)} on GitHub" title="GitHub">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
            </svg>
          </a>
        `);
      }
      if (pubEmail) {
        icons.push(`
          <a class="team-social-icon" href="mailto:${esc(pubEmail)}" aria-label="Email ${esc(member.full_name)}" title="Email">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-10 7L2 7"/>
            </svg>
          </a>
        `);
      }
      if (resolvedOther) {
        icons.push(`
          <a class="team-social-icon" href="${resolvedOther}" target="_blank" rel="noopener noreferrer" aria-label="${esc(member.full_name)} link" title="Profile Link">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
          </a>
        `);
      }
      return icons.length ? `<div class="team-card__links">${icons.join('')}</div>` : '';
    }

    function buildTeamCardHtml(member, isLead = false) {
      const sb = window.VyomaSupabase;
      const esc = sb ? sb.escapeHtml : (v) => String(v ?? '');
      const photoUrl = sb
        ? sb.resolveRecordImage('team-photos', member, { pathField: 'photo_path', urlField: 'photo_url' })
        : '';
      const initials = esc(getInitials(member.full_name));
      const deptLabel = (member.team_name || member.department || 'VVISC Chapter').trim();
      const academicLine = [member.department, member.academic_year].filter((x) => Boolean(x && String(x).trim())).map(esc).join(' · ');
      const leadRoleLine = [member.designation, member.academic_year].filter((x) => Boolean(x && String(x).trim())).map(esc).join(' · ');
      const socialHtml = getTeamSocialIconsHtml(member, esc, sb);

      return `
        <article class="team-card ${isLead ? 'team-card--lead' : 'team-card--bearer'}">
          ${isLead ? `<span class="team-card__dept-badge">${esc(deptLabel)}</span>` : ''}
          <div class="team-portrait-wrap">
            <svg class="team-portrait-orbit" viewBox="0 0 120 120" fill="none" aria-hidden="true">
              <circle cx="60" cy="60" r="56" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.1" stroke-dasharray="14 6 3 6"/>
              <circle cx="60" cy="4" r="2.2" fill="currentColor"/>
            </svg>
            <div class="team-portrait-frame">
              ${
                photoUrl
                  ? `<img src="${esc(photoUrl)}" width="104" height="104" alt="${esc(member.full_name)} — ${esc(member.designation)}" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'team-portrait-initials',textContent:'${initials}'}))">`
                  : `<span class="team-portrait-initials" aria-hidden="true">${initials}</span>`
              }
            </div>
          </div>
          <h4 class="team-card__name">${esc(member.full_name)}</h4>
          <div class="team-card__role">${isLead ? leadRoleLine : esc(member.designation)}</div>
          ${!isLead && academicLine ? `<div class="team-card__meta">${academicLine}</div>` : ''}
          ${isLead && member.department && member.team_name && member.department !== member.team_name ? `<div class="team-card__meta">${esc(member.department)}</div>` : ''}
          ${socialHtml}
        </article>
      `;
    }

    function observeTeamSectionAnimation(sectionEl, activeClass, cardSelector, staggerMs) {
      if (!sectionEl) return;
      const cards = [...sectionEl.querySelectorAll(cardSelector)];
      if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) {
        sectionEl.classList.add(activeClass);
        cards.forEach((c) => {
          c.classList.remove('will-animate');
          c.classList.add('is-in');
        });
        return;
      }

      cards.forEach((c) => c.classList.add('will-animate'));

      const trigger = () => {
        sectionEl.classList.add(activeClass);
        cards.forEach((card, i) => {
          window.setTimeout(() => card.classList.add('is-in'), i * staggerMs);
        });
      };

      const rect = sectionEl.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.9) {
        trigger();
        return;
      }

      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((en) => en.isIntersecting)) {
            trigger();
            io.disconnect();
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
      );
      io.observe(sectionEl);
    }

    async function loadAndRenderTeamShowcase() {
      const bearersSection = document.getElementById('officeBearersSection');
      const leadsSection = document.getElementById('teamLeadsSection');
      const bearersGrid = document.getElementById('officeBearersGrid');
      const leadsGrid = document.getElementById('teamLeadsGrid');
      const filtersEl = document.getElementById('teamDeptFilters');
      if (!bearersGrid || !leadsGrid) return;

      const sb = window.VyomaSupabase;
      if (!sb || !sb.isConfigured) {
        bearersGrid.innerHTML = `<div class="team-state-card"><strong>Team showcase ready</strong><p>Connect your Supabase public key in <code>supabase-config.js</code> and publish VVISC Office Bearers from the Admin Dashboard.</p></div>`;
        leadsGrid.innerHTML = `<div class="team-state-card"><strong>Team leads ready</strong><p>Published VVISC Team Leads will render automatically once configured.</p></div>`;
        return;
      }

      try {
        const { members } = await sb.fetchPublishedTeamMembers();
        const bearers = members.filter((m) => m.category === 'office_bearer');
        const leads = members.filter((m) => m.category === 'team_lead');

        if (bearers.length === 0) {
          bearersGrid.innerHTML = `<div class="team-state-card"><strong>No Office Bearers published yet</strong><p>Authorized administrators can add and publish VVISC Office Bearers in the Admin Dashboard.</p></div>`;
        } else {
          bearersGrid.innerHTML = bearers.map((m) => buildTeamCardHtml(m, false)).join('');
          observeTeamSectionAnimation(bearersSection, 'is-constellation-active', '.team-card--bearer', 110);
        }

        const departments = [...new Set(leads.map((m) => (m.team_name || m.department || 'Chapter Teams').trim()).filter(Boolean))];
        let activeDept = 'ALL';

        const renderFilteredLeads = (deptKey, animateImmediately = false) => {
          const filtered = deptKey === 'ALL'
            ? leads
            : leads.filter((m) => (m.team_name || m.department || 'Chapter Teams').trim() === deptKey);

          if (filtered.length === 0) {
            leadsGrid.innerHTML = `<div class="team-state-card"><strong>No Team Leads published yet</strong><p>Authorized administrators can add and publish VVISC Team Leads in the Admin Dashboard.</p></div>`;
            return;
          }

          leadsGrid.innerHTML = filtered.map((m) => buildTeamCardHtml(m, true)).join('');
          if (animateImmediately) {
            leadsSection?.classList.add('is-network-active');
            const cards = [...leadsGrid.querySelectorAll('.team-card--lead')];
            cards.forEach((c, idx) => {
              c.classList.add('will-animate');
              requestAnimationFrame(() => window.setTimeout(() => c.classList.add('is-in'), idx * 55));
            });
          } else {
            observeTeamSectionAnimation(leadsSection, 'is-network-active', '.team-card--lead', 85);
          }
        };

        if (filtersEl && departments.length > 0) {
          const esc = sb.escapeHtml;
          const allPills = [{ key: 'ALL', label: 'All Teams' }, ...departments.map((d) => ({ key: d, label: d }))];
          filtersEl.innerHTML = allPills
            .map((p) => `<button type="button" class="team-dept-pill ${p.key === 'ALL' ? 'is-active' : ''}" role="tab" aria-selected="${p.key === 'ALL' ? 'true' : 'false'}" data-team-filter="${esc(p.key)}">${esc(p.label)}</button>`)
            .join('');

          filtersEl.querySelectorAll('[data-team-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const chosen = btn.dataset.teamFilter;
              if (chosen === activeDept) return;
              activeDept = chosen;
              filtersEl.querySelectorAll('[data-team-filter]').forEach((b) => {
                const match = b.dataset.teamFilter === activeDept;
                b.classList.toggle('is-active', match);
                b.setAttribute('aria-selected', match ? 'true' : 'false');
              });
              leadsGrid.classList.add('is-switching');
              window.setTimeout(() => {
                renderFilteredLeads(activeDept, true);
                leadsGrid.classList.remove('is-switching');
              }, 140);
            });
          });
        } else if (filtersEl) {
          filtersEl.innerHTML = '';
        }

        renderFilteredLeads('ALL', false);
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      } catch (err) {
        bearersGrid.innerHTML = `<div class="team-state-card"><strong>Team directory temporarily unavailable</strong><p>Unable to load team profiles right now. Please try refreshing shortly.</p></div>`;
        leadsGrid.innerHTML = '';
      }
    }

    loadAndRenderTeamShowcase();

    // 5. Dynamic Published Events & Independent Multi-Image Layered Gallery Hydration
    async function hydrateDynamicEventsFromSupabase() {
      const sb = window.VyomaSupabase;
      if (!sb || !sb.isConfigured) return;

      try {
        const { events } = await sb.fetchPublishedEventsWithGallery();
        if (!events || !events.length) return;

        const esc = sb.escapeHtml;
        const scenesContainer = document.querySelector('.journey-scenes');
        if (!scenesContainer) return;

        const scheduleRefresh = (() => {
          let timer = null;
          return () => {
            if (!window.ScrollTrigger) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => window.ScrollTrigger.refresh(), 120);
          };
        })();

        function resolveEventPhotos(ev) {
          if (typeof sb.resolveEventGalleryItems === 'function') {
            return sb.resolveEventGalleryItems(ev).map((it) => ({
              src: it.url,
              caption: it.caption || ev.event_name,
              alt: it.alt || it.caption || `${ev.event_name} photograph`,
              slotRole: it.slotRole
            }));
          }
          return [];
        }

        function buildDynamicPhotoCard(ev, photo, extraClass = '') {
          return `
            <button
              class="event-photo-card ${extraClass}"
              type="button"
              data-gallery-item
              data-milestone="${esc(ev.milestone_label)}"
              data-title="${esc(photo.caption)}"
              data-src="${esc(photo.src)}"
            >
              <img src="${esc(photo.src)}" alt="${esc(photo.alt)}" loading="lazy" decoding="async" onerror="this.style.display='none'; this.parentElement.classList.add('is-img-error');">
              <span class="photo-meta">
                <span class="photo-tag">${esc(ev.milestone_label)}</span>
                <strong>${esc(photo.caption)}</strong>
              </span>
            </button>
          `;
        }

        function renderMilestoneGalleryHtml(ev, photos, scopeKey) {
          if (!photos || photos.length === 0) {
            return {
              className: 'milestone-gallery milestone-gallery--empty',
              html: `
                <div class="milestone-empty-plaque">
                  <strong>${esc(ev.event_name)}</strong>
                  <span>${esc(ev.short_description || ev.description || ev.milestone_label)}</span>
                </div>
              `
            };
          }

          milestoneGallerySets.set(scopeKey, photos.map((p) => ({
            milestone: ev.milestone_label,
            title: p.caption,
            src: p.src,
            slot: ''
          })));

          if (photos.length === 1) {
            return {
              className: 'milestone-gallery milestone-gallery--solo',
              html: buildDynamicPhotoCard(ev, photos[0], 'event-photo-card--primary')
            };
          }

          const viewAllBtn = photos.length >= 3
            ? `<div class="gallery-view-all-row"><button type="button" class="gallery-view-all-btn" data-open-milestone-gallery="${esc(scopeKey)}">View Gallery (${photos.length} Photos) ↗</button></div>`
            : '';

          return {
            className: 'milestone-gallery milestone-gallery--layered',
            html: `
              ${buildDynamicPhotoCard(ev, photos[0], 'event-photo-card--primary')}
              ${buildDynamicPhotoCard(ev, photos[1], 'event-photo-card--secondary')}
              ${viewAllBtn}
            `
          };
        }

        const allScenes = [...document.querySelectorAll('.milestone-scene')];
        events.slice(0, allScenes.length).forEach((ev, idx) => {
          const scene = allScenes[idx];
          if (!scene) return;
          const periodEl = scene.querySelector('.ms-period');
          const titleEl = scene.querySelector('.milestone-title');
          const listEl = scene.querySelector('.milestone-list');
          const galleryEl = scene.querySelector('.milestone-gallery');

          if (periodEl && ev.milestone_label) {
            const cleanedPeriod = ev.milestone_label.replace(/^0?\d+\s*[—-]\s*/, '');
            if (cleanedPeriod) periodEl.textContent = cleanedPeriod;
          }
          if (routeNodes[idx] && ev.milestone_label) {
            const labelNode = routeNodes[idx].querySelector('text');
            if (labelNode) {
              const shortLabel = ev.milestone_label.replace(/^0?(\d+)\s*[—-]\s*([A-Za-z]{3}).*$/, '0$1 · $2').toUpperCase();
              if (shortLabel) labelNode.textContent = shortLabel.slice(-8);
            }
          }
          if (titleEl && ev.event_name) titleEl.textContent = ev.event_name;

          const descSource = ev.short_description || ev.description || '';
          if (listEl && (descSource.includes('·') || descSource.includes('•'))) {
            const items = descSource
              .split(/[·•]/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (items.length) {
              listEl.innerHTML = items.map((item) => `<li>${esc(item)}</li>`).join('');
            }
          }

          if (galleryEl) {
            const photos = resolveEventPhotos(ev);
            const rendered = renderMilestoneGalleryHtml(ev, photos, `ms-${idx}`);
            galleryEl.className = rendered.className;
            galleryEl.innerHTML = rendered.html;
            galleryEl.querySelectorAll('img').forEach((img) => {
              img.addEventListener('load', scheduleRefresh, { once: true });
            });
          }
        });

        // Hydrate Milestone 06 (VYOMA 2K27 finale gallery) if configured in CMS
        const decEvent = events.find((e, idx) => idx === 5 || /^0?6\b/.test(e.milestone_label || '') || /vyoma/i.test(e.event_name || ''));
        if (decEvent) {
          const decPhotos = resolveEventPhotos(decEvent);
          const finaleGal = document.querySelector('.finale-gallery');
          if (finaleGal && decPhotos.length > 0) {
            finaleGal.innerHTML = decPhotos
              .slice(0, 3)
              .map((photo) => buildDynamicPhotoCard(decEvent, photo, 'event-photo-card--finale'))
              .join('');
            finaleGal.querySelectorAll('img').forEach((img) => {
              img.addEventListener('load', scheduleRefresh, { once: true });
            });
          }
        }

        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
      } catch (_) {
        // Keep built-in journey fallback quietly when DB unavailable
      }
    }

    hydrateDynamicEventsFromSupabase();
  }

  /* ========================================================================
     10. Animated Cosmic Event Schedule Page (schedule.html)
     ======================================================================== */
  if (document.body.classList.contains('schedule-page')) {
    const heroCanvas = document.getElementById('scheduleStarCanvas');
    const heroSection = document.getElementById('scheduleHero');
    const pathProgress = document.getElementById('schedulePathProgress');
    const glowDot = document.getElementById('schedulePathGlowDot');
    const timelineStage = document.getElementById('scheduleTimelineStage');
    const activeDayBadge = document.getElementById('activeDayIndicator');
    const liveStatusEl = document.getElementById('scheduleLiveStatus');
    const stickyLiveEl = document.getElementById('scheduleStickyLiveText');
    const backTopBtn = document.getElementById('scheduleBackToTop');
    const daySections = [...document.querySelectorAll('[data-day-section]')];
    const schedCards = [...document.querySelectorAll('[data-sched-id]')];
    const DAY_LABELS = {
      '1': 'DAY 01 · IGNITE THE IDEAS · SAT 23 JAN',
      '2': 'DAY 02 · BUILD BEYOND BOUNDARIES · SUN 24 JAN',
      '3': 'DAY 03 · CELEBRATE INNOVATION · MON 25 JAN'
    };

    // A. Lightweight Starfield Canvas (pauses outside viewport & respects reduced motion)
    if (heroCanvas && heroSection && !prefersReducedMotion.matches) {
      const ctx = heroCanvas.getContext('2d');
      let heroVisible = true;
      let rafId = null;
      const stars = Array.from({ length: 72 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 1.4 + 0.4,
        v: Math.random() * 0.00018 + 0.00005,
        a: Math.random() * Math.PI * 2
      }));

      const resizeCanvas = () => {
        const r = heroSection.getBoundingClientRect();
        heroCanvas.width = Math.max(1, Math.floor(r.width * Math.min(window.devicePixelRatio || 1, 2)));
        heroCanvas.height = Math.max(1, Math.floor(r.height * Math.min(window.devicePixelRatio || 1, 2)));
      };

      const renderStars = () => {
        if (!heroVisible || !ctx) {
          rafId = null;
          return;
        }
        const { width: w, height: h } = heroCanvas;
        const isLight = document.documentElement.dataset.theme === 'light';
        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          st.y -= st.v;
          if (st.y < -0.02) st.y = 1.02;
          st.a += 0.02;
          const alpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(st.a));
          ctx.beginPath();
          ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
          ctx.fillStyle = isLight ? `rgba(76, 40, 137, ${(alpha * 0.42).toFixed(2)})` : `rgba(232, 195, 139, ${alpha.toFixed(2)})`;
          ctx.fill();
        }
        rafId = requestAnimationFrame(renderStars);
      };

      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      if ('IntersectionObserver' in window) {
        const heroIo = new IntersectionObserver((entries) => {
          heroVisible = Boolean(entries[0]?.isIntersecting);
          if (heroVisible && !rafId) renderStars();
        }, { threshold: 0.01 });
        heroIo.observe(heroSection);
      }
      renderStars();
    }

    // B. SVG Cosmic Mission Path & Bidirectional Scroll Progress
    const pathLen = pathProgress && typeof pathProgress.getTotalLength === 'function'
      ? pathProgress.getTotalLength()
      : 1200;

    if (pathProgress) {
      pathProgress.style.strokeDasharray = `${pathLen}`;
      pathProgress.style.strokeDashoffset = `${pathLen}`;
    }

    function updateMissionPathProgress() {
      if (!timelineStage) return;
      const rect = timelineStage.getBoundingClientRect();
      const total = Math.max(1, rect.height - window.innerHeight * 0.55);
      const passed = window.innerHeight * 0.45 - rect.top;
      const pct = Math.max(0, Math.min(1, passed / total));

      if (pathProgress) {
        pathProgress.style.strokeDashoffset = `${(pathLen * (1 - pct)).toFixed(2)}`;
      }
      if (glowDot && pathProgress && typeof pathProgress.getPointAtLength === 'function') {
        const pt = pathProgress.getPointAtLength(pct * pathLen);
        glowDot.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      }

      // Sticky Active-Day Floating Pill Visibility + Active Day Detection
      const floatingDayEl = document.getElementById('scheduleFloatingDay');
      const mRect = timelineStage.getBoundingClientRect();
      if (floatingDayEl) {
        const inTimeline = mRect.top < window.innerHeight * 0.72 && mRect.bottom > 180;
        floatingDayEl.hidden = !inTimeline;
      }

      const visibleDays = daySections.filter((sec) => !sec.hidden);
      if (visibleDays.length && activeDayBadge) {
        let activeKey = visibleDays[0].dataset.daySection;
        const probeY = window.innerHeight * 0.42;
        visibleDays.forEach((sec) => {
          if (sec.getBoundingClientRect().top <= probeY) activeKey = sec.dataset.daySection;
        });
        activeDayBadge.textContent = DAY_LABELS[activeKey] || activeDayBadge.textContent;
      }

      if (backTopBtn) {
        backTopBtn.hidden = window.scrollY < 460;
      }
    }

    if (window.gsap && window.ScrollTrigger && timelineStage) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({
        trigger: timelineStage,
        start: 'top 65%',
        end: 'bottom 55%',
        scrub: true,
        onUpdate: () => updateMissionPathProgress()
      });
    }

    let schedTick = false;
    window.addEventListener('scroll', () => {
      if (!schedTick) {
        schedTick = true;
        requestAnimationFrame(() => {
          schedTick = false;
          updateMissionPathProgress();
        });
      }
    }, { passive: true });
    updateMissionPathProgress();

    // C. Performant Card Entrance (safe fallback even if IO/GSAP disabled)
    if (!prefersReducedMotion.matches && 'IntersectionObserver' in window) {
      schedCards.forEach((c) => {
        const r = c.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.92) c.classList.add('will-reveal');
      });
      const cardIo = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('is-visible');
            cardIo.unobserve(en.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
      schedCards.forEach((c) => cardIo.observe(c));
    }

    // D. Interactive Day Filtering, Hero Jump Chips & Back to Top
    const dayFilterBtns = [...document.querySelectorAll('[data-day-filter]')];
    function setDayFilter(dayVal) {
      const chosen = String(dayVal || 'all');
      dayFilterBtns.forEach((b) => {
        const match = b.dataset.dayFilter === chosen;
        b.classList.toggle('active', match);
        b.setAttribute('aria-selected', match ? 'true' : 'false');
      });
      daySections.forEach((sec) => {
        sec.hidden = chosen !== 'all' && sec.dataset.daySection !== chosen;
      });
      schedCards.forEach((c) => c.classList.add('is-visible'));
      if (chosen !== 'all' && activeDayBadge) {
        activeDayBadge.textContent = DAY_LABELS[chosen] || '';
      }
      updateMissionPathProgress();
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    }

    dayFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const day = btn.dataset.dayFilter;
        setDayFilter(day);
        const missionEl = document.getElementById('scheduleMission');
        if (missionEl) {
          missionEl.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });

    document.querySelectorAll('[data-jump-day]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const dayNum = chip.dataset.jumpDay;
        setDayFilter('all');
        const targetDay = document.getElementById(`day-${dayNum}`);
        if (targetDay) {
          targetDay.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });

    const exploreBtn = document.getElementById('exploreScheduleBtn');
    if (exploreBtn) {
      exploreBtn.addEventListener('click', () => {
        setDayFilter('all');
        const day1 = document.getElementById('day-1');
        if (day1) day1.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      });
    }

    if (backTopBtn) {
      backTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
      });
    }

    // E. Real-Time Asia/Kolkata (IST) Festival Progress Tracker
    const EVENT_START_MS = Date.parse('2027-01-23T08:00:00+05:30');
    const EVENT_END_MS = Date.parse('2027-01-25T16:00:00+05:30');
    const parsedActivities = schedCards.map((el) => ({
      el,
      id: el.dataset.schedId,
      title: el.querySelector('h3')?.textContent?.trim() || '',
      timeLabel: el.querySelector('.schedule-card__time')?.textContent?.trim() || '',
      cat: el.querySelector('.schedule-card__cat')?.textContent?.trim() || 'VYOMA 2K27',
      startStr: el.dataset.start,
      endStr: el.dataset.end,
      startMs: Date.parse(el.dataset.start || ''),
      endMs: Date.parse(el.dataset.end || '')
    }));

    function updateIstScheduleStatus(nowMs = Date.now()) {
      schedCards.forEach((c) => c.classList.remove('is-live-session'));
      if (liveStatusEl) liveStatusEl.classList.remove('is-live');

      const textSpan = liveStatusEl?.querySelector('.schedule-live-text');
      if (nowMs < EVENT_START_MS) {
        const diffDays = Math.floor((EVENT_START_MS - nowMs) / 86400000);
        const msg = diffDays > 0
          ? `Upcoming · Starts 23 Jan 2027 · 08:00 AM IST (${diffDays}d remaining)`
          : 'Upcoming · Starts 23 January 2027 · 08:00 AM IST';
        if (textSpan) textSpan.textContent = msg;
        if (stickyLiveEl) stickyLiveEl.textContent = 'Upcoming · 23–25 Jan 2027 (IST)';
        return;
      }

      if (nowMs > EVENT_END_MS) {
        if (textSpan) textSpan.textContent = 'Event Completed · VYOMA 2K27 Concluded';
        if (stickyLiveEl) stickyLiveEl.textContent = 'Event Completed';
        return;
      }

      const active = parsedActivities.find((a) => nowMs >= a.startMs && nowMs < a.endMs);
      if (active) {
        active.el.classList.add('is-live-session');
        if (liveStatusEl) liveStatusEl.classList.add('is-live');
        if (textSpan) textSpan.textContent = `Live Now (IST): ${active.title} · ${active.timeLabel}`;
        if (stickyLiveEl) stickyLiveEl.textContent = `Live: ${active.title}`;
      } else {
        const nextUp = parsedActivities.find((a) => a.startMs > nowMs);
        const nextMsg = nextUp ? `Up Next (IST): ${nextUp.title} (${nextUp.timeLabel})` : 'Event In Progress (IST)';
        if (textSpan) textSpan.textContent = nextMsg;
        if (stickyLiveEl) stickyLiveEl.textContent = nextUp ? `Next: ${nextUp.title}` : 'In Progress (IST)';
      }
    }

    updateIstScheduleStatus();
    window.setInterval(() => updateIstScheduleStatus(), 30000);

    // F. Download Calendar (.ics) with Asia/Kolkata VTIMEZONE + Print PDF
    function toIcsLocalString(isoWithOffset) {
      // Converts "2027-01-22T08:00:00+05:30" -> "20270122T080000"
      return String(isoWithOffset || '').slice(0, 19).replace(/[-:]/g, '');
    }

    function escapeIcsText(val) {
      return String(val || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    }

    const addCalBtn = document.getElementById('scheduleAddCalendarBtn');
    if (addCalBtn) {
      addCalBtn.addEventListener('click', () => {
        const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
        const lines = [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//VVISC VVITU//VYOMA 2K27 Schedule//EN',
          'CALSCALE:GREGORIAN',
          'METHOD:PUBLISH',
          'X-WR-CALNAME:VYOMA 2K27 — VVISC Event Schedule',
          'X-WR-TIMEZONE:Asia/Kolkata',
          'BEGIN:VTIMEZONE',
          'TZID:Asia/Kolkata',
          'BEGIN:STANDARD',
          'DTSTART:19700101T000000',
          'TZOFFSETFROM:+0530',
          'TZOFFSETTO:+0530',
          'TZNAME:IST',
          'END:STANDARD',
          'END:VTIMEZONE'
        ];

        parsedActivities.forEach((act) => {
          if (!act.startStr || !act.endStr) return;
          lines.push(
            'BEGIN:VEVENT',
            `UID:vyoma-2k27-${act.id}@vvisc-vvitu`,
            `DTSTAMP:${stamp}`,
            `DTSTART;TZID=Asia/Kolkata:${toIcsLocalString(act.startStr)}`,
            `DTEND;TZID=Asia/Kolkata:${toIcsLocalString(act.endStr)}`,
            `SUMMARY:${escapeIcsText(`VYOMA 2K27 — ${act.title}`)}`,
            `DESCRIPTION:${escapeIcsText(`${act.cat} (${act.timeLabel} IST) · VVISC – IUCEE Student Chapter, VVIT University`)}`,
            'LOCATION:VVIT University',
            'END:VEVENT'
          );
        });

        lines.push('END:VCALENDAR');
        const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'VYOMA-2K27-Schedule.ics';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

    const printBtn = document.getElementById('schedulePrintPdfBtn');
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }
  }
})();