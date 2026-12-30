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

  /* Landing page interactive Video & Script Seal Check (Local SHA-256) */
  const hashInput = document.getElementById('mini-hash-input');
  const hashFile = document.getElementById('mini-hash-file');
  const sealTextBtn = document.getElementById('mini-seal-text-btn');
  const checkTextBtn = document.getElementById('mini-check-text-btn');
  const sealFileBtn = document.getElementById('mini-seal-file-btn');
  const checkFileBtn = document.getElementById('mini-check-file-btn');
  const clearLockBtn = document.getElementById('mini-hash-clear-btn');
  const lockedBox = document.getElementById('mini-hash-locked');
  const hashOut = document.getElementById('mini-hash-output');
  const copyRow = document.getElementById('mini-copy-row');
  const copyVal = document.getElementById('mini-seal-code-val');

  let lockedSeal = null; // { kind: 'text'|'file', label: string, hex: string }

  async function sha256Hex(buffer) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function updateLockedUI() {
    if (!lockedBox || !copyRow) return;
    if (!lockedSeal) {
      lockedBox.hidden = true;
      copyRow.hidden = true;
      if (checkTextBtn) checkTextBtn.disabled = true;
      if (checkFileBtn) checkFileBtn.disabled = true;
      return;
    }
    lockedBox.hidden = false;
    lockedBox.className = 'result-box';
    lockedBox.innerHTML = '';
    const hdr = document.createElement('strong');
    hdr.textContent = `LOCKED ORIGINAL (${lockedSeal.kind.toUpperCase()}): `;
    const lbl = document.createElement('span');
    lbl.textContent = lockedSeal.label;
    const code = document.createElement('span');
    code.className = 'mono';
    code.textContent = lockedSeal.hex;
    lockedBox.append(hdr, lbl, document.createElement('br'), code);
    if (copyVal) copyVal.textContent = lockedSeal.hex;
    copyRow.hidden = false;
    if (checkTextBtn) checkTextBtn.disabled = false;
    if (checkFileBtn) checkFileBtn.disabled = !(hashFile && hashFile.files && hashFile.files[0]);
  }

  function showCompare(isMatch, currentLabel, currentHex) {
    hashOut.innerHTML = '';
    if (isMatch) {
      hashOut.className = 'result-box is-ok';
      const t = document.createElement('strong');
      t.textContent = 'EXACT MATCH — Unedited original!';
      const p = document.createElement('div');
      p.textContent = `${currentLabel} matches your locked original byte-for-byte.`;
      hashOut.append(t, p);
    } else {
      hashOut.className = 'result-box is-bad';
      const t = document.createElement('strong');
      t.textContent = 'CHANGED — Not the same as locked original!';
      const p = document.createElement('div');
      p.textContent = `Because ${currentLabel} is different, its seal code changed — re-approval is required before posting.`;
      const c1 = document.createElement('div');
      c1.className = 'mono';
      c1.style.marginTop = '0.35rem';
      c1.textContent = `Original: ${lockedSeal.hex.slice(0, 24)}…`;
      const c2 = document.createElement('div');
      c2.className = 'mono';
      c2.textContent = `Current : ${currentHex.slice(0, 24)}…`;
      hashOut.append(t, p, c1, c2);
    }
  }

  async function hashSelectedFile() {
    const file = hashFile?.files?.[0];
    if (!file) return null;
    if (file.size > 200 * 1024 * 1024) {
      hashOut.className = 'result-box is-bad';
      hashOut.textContent = `File is ${formatBytes(file.size)} — pick a file under 200 MB for phone/browser testing.`;
      return null;
    }
    hashOut.className = 'result-box';
    hashOut.textContent = `Reading ${file.name} (${formatBytes(file.size)}) on your device…`;
    const hex = await sha256Hex(await file.arrayBuffer());
    return { kind: 'file', label: `${file.name} (${formatBytes(file.size)})`, hex };
  }

  if (hashFile && sealFileBtn && checkFileBtn && hashOut) {
    hashFile.addEventListener('change', () => {
      const f = hashFile.files?.[0];
      sealFileBtn.disabled = !f;
      checkFileBtn.disabled = !(f && lockedSeal);
      if (f) {
        hashOut.className = 'result-box';
        hashOut.innerHTML = '';
        const b = document.createElement('strong');
        b.textContent = `Selected file: ${f.name} (${formatBytes(f.size)}). `;
        hashOut.append(b, document.createTextNode(lockedSeal ? 'Tap "Check File for Changes" or "Seal File as Original".' : 'Tap "Seal File as Original" to lock its fingerprint.'));
      }
    });

    sealFileBtn.addEventListener('click', async () => {
      const res = await hashSelectedFile();
      if (!res) return;
      lockedSeal = res;
      updateLockedUI();
      hashOut.className = 'result-box is-ok';
      hashOut.innerHTML = '';
      const b = document.createElement('strong');
      b.textContent = `Sealed file: ${res.label}. `;
      hashOut.append(b, document.createTextNode('Now pick an edited copy (or re-pick the same file) and tap "Check File for Changes".'));
    });

    checkFileBtn.addEventListener('click', async () => {
      if (!lockedSeal) return;
      const res = await hashSelectedFile();
      if (!res) return;
      showCompare(res.hex === lockedSeal.hex, res.label, res.hex);
    });
  }

  if (sealTextBtn && checkTextBtn && hashInput && hashOut) {
    sealTextBtn.addEventListener('click', async () => {
      const txt = hashInput.value;
      if (!txt.trim()) {
        hashOut.className = 'result-box';
        hashOut.textContent = 'Type a short message or ad caption in Option A first.';
        return;
      }
      const hex = await sha256Hex(new TextEncoder().encode(txt));
      const preview = txt.length > 28 ? `${txt.slice(0, 28)}…` : txt;
      lockedSeal = { kind: 'text', label: `"${preview}" (${txt.length} chars)`, hex };
      updateLockedUI();
      hashOut.className = 'result-box is-ok';
      hashOut.innerHTML = '';
      const b = document.createElement('strong');
      b.textContent = `Sealed text (${txt.length} chars). `;
      hashOut.append(b, document.createTextNode('Now change even 1 letter in the box above and tap "Check Text for Changes" to see the tamper alert.'));
    });

    checkTextBtn.addEventListener('click', async () => {
      if (!lockedSeal) return;
      const txt = hashInput.value;
      if (!txt.trim()) {
        hashOut.className = 'result-box';
        hashOut.textContent = 'Type text in Option A to compare against your locked original.';
        return;
      }
      const hex = await sha256Hex(new TextEncoder().encode(txt));
      showCompare(hex === lockedSeal.hex, `current text (${txt.length} chars)`, hex);
    });
  }

  if (clearLockBtn && hashOut) {
    clearLockBtn.addEventListener('click', () => {
      lockedSeal = null;
      updateLockedUI();
      hashOut.className = 'result-box';
      hashOut.textContent = 'Lock cleared. Type text or pick a file, then tap Seal as Original.';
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
