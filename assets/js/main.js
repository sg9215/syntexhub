(() => {
  'use strict';

  /* Responsive Navbar layout sync (Modern Web Guidance pattern) */
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  const menuBtn = header?.querySelector('.menu-button');

  if (header && inner && menu && menuBtn) {
    let lastCollapsedWidth = 0;

    function syncNav() {
      const wasOpen = menu.hasAttribute('popover') && menu.matches(':popover-open');
      header.classList.add('is-measuring');
      header.classList.add('is-wide');
      menu.removeAttribute('popover');

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      header.classList.toggle('is-wide', fits);
      if (!fits) {
        menu.setAttribute('popover', 'auto');
        lastCollapsedWidth = header.clientWidth;
        if (wasOpen && typeof menu.showPopover === 'function') {
          try { menu.showPopover(); } catch {}
        }
      }
      requestAnimationFrame(() => header.classList.remove('is-measuring'));
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (header.classList.contains('is-wide') || header.clientWidth > lastCollapsedWidth + 8) {
          syncNav();
        }
      });
      ro.observe(header);
      ro.observe(menu);
    }
    syncNav();

    /* Close mobile popover on nav anchor click */
    menu.addEventListener('click', (e) => {
      if (e.target.closest('a') && menu.hasAttribute('popover') && typeof menu.hidePopover === 'function') {
        try { menu.hidePopover(); } catch {}
      }
    });
  }

  /* Copy buttons with Invoker Commands + fallback */
  let lastCopyMsg = '';
  const copyTimers = new WeakMap();

  function legacyCopy(text) {
    const prev = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try { return document.execCommand('copy'); } finally { field.remove(); prev?.focus({ preventScroll: true }); }
  }

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastCopyMsg) message += '\u00A0';
    lastCopyMsg = message;
    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => { if (tip) tip.textContent = message; });
    copyTimers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2200));
  }

  async function handleCopy(button, target) {
    const text = target.matches('input, textarea') ? target.value : (target.textContent || '').trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else if (!legacyCopy(text)) throw new Error('Copy failed');
      reportCopy(button, true);
    } catch {
      if (legacyCopy(text)) reportCopy(button, true);
      else reportCopy(button, false);
    }
  }

  document.addEventListener('command', (e) => {
    if (e.command === '--copy') handleCopy(e.source, e.target);
  }, true);
  if (!('CommandEvent' in window)) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button[command="--copy"]');
      if (!btn) return;
      const tgt = document.getElementById(btn.getAttribute('commandfor'));
      if (tgt) handleCopy(btn, tgt);
    });
  }

  const yr = document.getElementById('footer-year');
  if (yr) yr.textContent = String(new Date().getFullYear());
})();

/* Research Desk: contact form composes an email in the visitor's own mail client (no server, no upload) */
(() => {
  'use strict';
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const subject = `Sample / pilot request — ${val('cf-service')} — ${val('cf-state') || 'state not specified'}`;
    const body = [
      'Hello SyntexHub Research Desk,',
      '',
      `Organisation / name: ${val('cf-name')}`,
      `Service: ${val('cf-service')}`,
      `State(s) and timeline: ${val('cf-state') || '—'}`,
      '',
      val('cf-msg') || '(no message)',
      '',
      `Reply to: ${val('cf-email')}`,
    ].join('\n');
    const href = `mailto:admin@syntexhub.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const status = document.getElementById('cf-status');
    if (status) status.textContent = 'Your email app should open now with the request filled in. If it did not, copy admin@syntexhub.com and send the details directly.';
    window.location.href = href;
  });
})();
