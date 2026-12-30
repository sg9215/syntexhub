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

  /* Landing page interactive SHA-256 Master-Freeze Tester */
  const hashBtn = document.getElementById('mini-hash-btn');
  const hashInput = document.getElementById('mini-hash-input');
  const hashFile = document.getElementById('mini-hash-file');
  const hashOut = document.getElementById('mini-hash-output');

  async function sha256Hex(buffer) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  if (hashBtn && hashInput && hashOut) {
    hashBtn.addEventListener('click', async () => {
      const txt = hashInput.value;
      if (!txt.trim()) {
        hashOut.className = 'result-box';
        hashOut.textContent = 'Enter a short ad caption, SMS line, or script excerpt above first.';
        return;
      }
      const hex = await sha256Hex(new TextEncoder().encode(txt));
      hashOut.className = 'result-box is-ok';
      hashOut.innerHTML = '';
      const title = document.createElement('strong');
      title.textContent = 'Frozen locally (never uploaded) — SHA-256: ';
      const code = document.createElement('span');
      code.className = 'mono';
      code.textContent = hex;
      hashOut.append(title, document.createElement('br'), code);
    });
  }

  if (hashFile && hashOut) {
    hashFile.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const hex = await sha256Hex(await file.arrayBuffer());
      hashOut.className = 'result-box is-ok';
      hashOut.innerHTML = '';
      const title = document.createElement('strong');
      title.textContent = `${file.name} (${file.size.toLocaleString('en-IN')} bytes) — SHA-256:`;
      const code = document.createElement('span');
      code.className = 'mono';
      code.textContent = hex;
      hashOut.append(title, document.createElement('br'), code);
    });
  }

  /* Landing page interactive ₹10,000 Rule & Lead-Time Quick Checker */
  const cashBtn = document.getElementById('mini-cash-btn');
  const cashAmt = document.getElementById('mini-cash-amt');
  const cashMode = document.getElementById('mini-cash-mode');
  const cashOut = document.getElementById('mini-cash-output');

  if (cashBtn && cashAmt && cashMode && cashOut) {
    cashBtn.addEventListener('click', () => {
      const amt = Number(cashAmt.value || 0);
      const mode = cashMode.value;
      if (amt <= 0) {
        cashOut.className = 'result-box';
        cashOut.textContent = 'Enter a valid INR amount greater than ₹0.';
        return;
      }
      if (mode === 'cash' && amt > 10000) {
        cashOut.className = 'result-box is-bad';
        cashOut.textContent = `FLAGGED: ₹${amt.toLocaleString('en-IN')} in cash exceeds the ₹10,000 per-payee limit. Route via account-payee cheque, draft, RTGS, NEFT, or electronic mode from the candidate's election bank account.`;
      } else if (mode === 'cash') {
        cashOut.className = 'result-box';
        cashOut.textContent = `CHECK CUMULATIVE TOTAL: ₹${amt.toLocaleString('en-IN')} is ≤ ₹10,000 individually, but total cash to the same single payee across the entire election must not exceed ₹10,000.`;
      } else {
        cashOut.className = 'result-box is-ok';
        cashOut.textContent = `PASS (subject to bank proof): ₹${amt.toLocaleString('en-IN')} via ${mode}. Retain invoice, UTR/cheque number, and deliverable statement for the expenditure register.`;
      }
    });
  }

  const yr = document.getElementById('footer-year');
  if (yr) yr.textContent = String(new Date().getFullYear());
})();
