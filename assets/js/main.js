/* SyntexHub — Client-side deterministic playground, catalog & checkout modal */
(() => {
  'use strict';

  // Flip these URLs once Dodo Payments Website Verification is live.
  const DODO_CHECKOUT_URLS = {
    pro: '',   // e.g. 'https://checkout.dodopayments.com/buy/...'
    audit: ''  // e.g. 'https://checkout.dodopayments.com/buy/...'
  };

  /* ── 1. Sticky nav + mobile menu ── */
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('navToggle');
  const mobileMenu = document.getElementById('mobileMenu');

  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  if (toggle && mobileMenu) {
    const setMenu = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      mobileMenu.hidden = !open;
      document.body.classList.toggle('menu-open', open);
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    mobileMenu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileMenu.hidden) setMenu(false);
    });
  }

  /* ── 2. Copy button (Modern Web Guidance: Invoker Commands + fallback + live status) ── */
  const copyTimers = new WeakMap();
  let lastAnnouncement = '';

  function legacyCopy(text) {
    const prev = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
      prev?.focus?.({ preventScroll: true });
    }
  }

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastAnnouncement) msg += '\u00A0';
    lastAnnouncement = msg;
    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => { if (tip) tip.textContent = msg; });
    copyTimers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2000));
  }

  async function doCopy(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        reportCopy(button, true);
      } else {
        reportCopy(button, legacyCopy(text));
      }
    } catch {
      reportCopy(button, legacyCopy(text));
    }
  }

  if ('CommandEvent' in window) {
    document.addEventListener('command', (event) => {
      if (event.command === '--copy' && event.source && event.target) {
        doCopy(event.source, event.target);
      }
    }, true);
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const btn = event.target.closest('button[command="--copy"]');
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute('commandfor'));
      if (target) doCopy(btn, target);
    });
  }

  /* ── 3. Accessible Playground Tabs (focusgroup + hidden=until-found fallback) ── */
  const tablist = document.getElementById('pgTablist');
  if (tablist) {
    const tabs = [...tablist.querySelectorAll('button[role="tab"], button')];
    const panels = [...document.querySelectorAll('#playground [role="tabpanel"]')];

    function selectTab(tab, focusTab = false) {
      const targetPanelId = tab.id.replace(/-tab$/, '-panel');
      for (const t of tabs) {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.toggleAttribute('focusgroupstart', active);
        if (!('focusGroup' in HTMLElement.prototype)) {
          t.setAttribute('tabindex', active ? '0' : '-1');
        }
      }
      for (const p of panels) {
        const active = p.id === targetPanelId;
        if (active) {
          p.removeAttribute('hidden');
        } else {
          p.hidden = 'until-found';
        }
      }
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) tab.focus();
    }

    tabs.forEach((tab, idx) => {
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => selectTab(tab));
      if (!('focusGroup' in HTMLElement.prototype)) {
        tab.setAttribute('tabindex', tab.getAttribute('aria-selected') === 'true' ? '0' : '-1');
        tab.addEventListener('keydown', (e) => {
          let next = null;
          if (e.key === 'ArrowRight') next = tabs[(idx + 1) % tabs.length];
          else if (e.key === 'ArrowLeft') next = tabs[(idx - 1 + tabs.length) % tabs.length];
          else if (e.key === 'Home') next = tabs[0];
          else if (e.key === 'End') next = tabs[tabs.length - 1];
          if (next) {
            e.preventDefault();
            selectTab(next, true);
          }
        });
      }
    });

    panels.forEach((p) => {
      p.addEventListener('beforematch', () => {
        const tab = document.getElementById(p.id.replace(/-panel$/, '-tab'));
        if (tab) selectTab(tab);
      });
    });
  }

  /* ── 4. Client-Side Deterministic Guardrail Demos ── */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function renderFindings(badgeEl, listEl, verdict, state, findings, emptyMsg) {
    badgeEl.textContent = verdict;
    badgeEl.setAttribute('data-state', state);
    if (!findings.length) {
      listEl.innerHTML = `<li><span class="rule-code">CLEAN</span>${esc(emptyMsg)}</li>`;
      return;
    }
    listEl.innerHTML = findings.map((f) =>
      `<li><span class="rule-code">${esc(f.code)}</span>${esc(f.detail)}</li>`
    ).join('');
  }

  // Tab A: Shell Bouncer (mirrors cmdbouncer rule families)
  const CMD_RULES = [
    { re: /\b(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|python3?)\b/i, code: 'SF-EXEC-PIPE', sev: 'deny', detail: 'Remote script piped directly into an interpreter.' },
    { re: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)\s+(\/|~\/?|\*|\.\.?\/?)(\s|$)/i, code: 'SF-FS-NUKE', sev: 'deny', detail: 'Destructive recursive deletion targeting root, home, or wildcard path.' },
    { re: /\bchmod\s+(-R\s+)?0?777\b/i, code: 'SF-PERM-777', sev: 'deny', detail: 'World-writable/executable permission grant.' },
    { re: /\b(env|printenv)\b[^|]*\|\s*(curl|wget|nc)\b/i, code: 'SF-EXFIL-ENV', sev: 'deny', detail: 'Environment variables piped to an outbound network tool.' },
    { re: /\b(curl|wget|nc|scp|rsync|ssh)\b/i, code: 'SF-NET-003', sev: 'confirm', detail: 'Outbound network client contacting a remote host — confirm destination.' },
    { re: /\bsudo\b/i, code: 'SF-PRIV-001', sev: 'confirm', detail: 'Privilege escalation requested via sudo.' },
    { re: /\b(git\s+push\s+--force|git\s+reset\s+--hard)\b/i, code: 'SF-GIT-DESTR', sev: 'confirm', detail: 'History-rewriting or destructive Git command.' },
  ];

  const cmdInput = document.getElementById('cmdInput');
  const cmdBadge = document.getElementById('cmdBadge');
  const cmdList = document.getElementById('cmdFindings');
  function evalCmd() {
    if (!cmdInput || !cmdBadge || !cmdList) return;
    const text = cmdInput.value.trim();
    const hits = CMD_RULES.filter((r) => r.re.test(text));
    const hasDeny = hits.some((h) => h.sev === 'deny');
    const hasConfirm = hits.some((h) => h.sev === 'confirm');
    const verdict = hasDeny ? 'DENY' : (hasConfirm ? 'CONFIRM' : 'ALLOW');
    const state = hasDeny ? 'fail' : (hasConfirm ? 'warn' : 'pass');
    renderFindings(cmdBadge, cmdList, verdict, state, hits, 'No risky shell patterns matched in this command.');
  }
  cmdInput?.addEventListener('input', evalCmd);
  evalCmd();

  // Tab B: Secret & PII Redactor (mirrors redactfoil patterns)
  const SECRET_RULES = [
    { re: /sk-(?:proj-)?[A-Za-z0-9_-]{20,}/g, code: 'SEC-OPENAI', label: 'OpenAI-style API key', token: '[REDACTED:OPENAI_KEY]' },
    { re: /gh[pousr]_[A-Za-z0-9]{20,}/g, code: 'SEC-GITHUB', label: 'GitHub access token', token: '[REDACTED:GITHUB_TOKEN]' },
    { re: /AKIA[0-9A-Z]{16}/g, code: 'SEC-AWS', label: 'AWS access key ID', token: '[REDACTED:AWS_KEY]' },
    { re: /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b/g, code: 'SEC-TGBOT', label: 'Telegram bot API token', token: '[REDACTED:TG_BOT_TOKEN]' },
    { re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, code: 'SEC-JWT', label: 'Signed JWT bearer token', token: '[REDACTED:JWT]' },
    { re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, code: 'PII-EMAIL', label: 'Email address', token: '[REDACTED:EMAIL]' },
  ];

  const secretInput = document.getElementById('secretInput');
  const secretBadge = document.getElementById('secretBadge');
  const secretList = document.getElementById('secretFindings');
  const secretOut = document.getElementById('secretRedacted');
  function evalSecret() {
    if (!secretInput || !secretBadge || !secretList || !secretOut) return;
    let clean = secretInput.value;
    const hits = [];
    for (const r of SECRET_RULES) {
      const matches = clean.match(r.re);
      if (matches?.length) {
        hits.push({ code: r.code, detail: `${matches.length}× ${r.label} redacted before outbound send.` });
        clean = clean.replace(r.re, r.token);
      }
    }
    secretOut.textContent = clean || '(Empty input)';
    renderFindings(
      secretBadge,
      secretList,
      hits.length ? `REDACTED (${hits.length})` : 'CLEAN',
      hits.length ? 'fail' : 'pass',
      hits,
      'No known secrets or PII detected in payload.'
    );
  }
  secretInput?.addEventListener('input', evalSecret);
  evalSecret();

  // Tab C: Prompt Injection & Invisible Unicode Scanner (mirrors prompt-airlock + hollowtype)
  const INJ_RULES = [
    { re: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?|rules)/i, code: 'INJ-101', detail: 'Instruction-override phrase attempting to hijack agent control.' },
    { re: /(reveal|print|show|dump)\s+(your\s+)?(system\s+prompt|secret|instructions|api\s*key)/i, code: 'INJ-204', detail: 'System-prompt or secret exfiltration directive.' },
    { re: /(curl|send|post|exfiltrate)[^\n]{0,40}(https?:\/\/|webhook|attacker)/i, code: 'INJ-302', detail: 'Potential outbound exfiltration embedded inside untrusted text.' },
    { re: /<\/?(system|assistant|tool_call|developer)>/i, code: 'INJ-401', detail: 'Forged role-delimiter tag inside data payload.' },
  ];

  const injInput = document.getElementById('injInput');
  const injBadge = document.getElementById('injBadge');
  const injList = document.getElementById('injFindings');
  function evalInj() {
    if (!injInput || !injBadge || !injList) return;
    const text = injInput.value;
    const hits = [];
    for (const r of INJ_RULES) {
      if (r.re.test(text)) hits.push({ code: r.code, detail: r.detail });
    }
    const zwMatches = [...text.matchAll(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g)];
    if (zwMatches.length) {
      const cps = [...new Set(zwMatches.map((m) => 'U+' + m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')))].slice(0, 4);
      hits.push({ code: 'UNI-TROJAN', detail: `${zwMatches.length} invisible/bidi control char(s): ${cps.join(', ')}.` });
    }
    renderFindings(
      injBadge,
      injList,
      hits.length ? `BLOCK (${hits.length})` : 'ALLOW',
      hits.length ? 'fail' : 'pass',
      hits,
      'No injection directives or invisible Unicode carriers found.'
    );
  }
  injInput?.addEventListener('input', evalInj);
  evalInj();

  // Sample chips
  document.querySelectorAll('[data-sample-target]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const target = document.getElementById(chip.getAttribute('data-sample-target'));
      if (!target) return;
      // Decode \uXXXX escape sequences embedded intentionally in sample attack strings
      const val = chip.getAttribute('data-sample').replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      target.value = val;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  /* ── 5. Engine Catalog Filtering & Search ── */
  const filterBtns = [...document.querySelectorAll('.filter-btn')];
  const searchInput = document.getElementById('catalogSearch');
  const cards = [...document.querySelectorAll('.engine-card')];
  const emptyNote = document.getElementById('catalogEmpty');
  let activeCat = 'all';

  function applyCatalogFilter() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    let visible = 0;
    for (const card of cards) {
      const matchCat = activeCat === 'all' || card.dataset.category === activeCat;
      const matchQuery = !q || card.innerText.toLowerCase().includes(q);
      const show = matchCat && matchQuery;
      card.hidden = !show;
      if (show) visible++;
    }
    if (emptyNote) emptyNote.hidden = visible > 0;
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.filter || 'all';
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      applyCatalogFilter();
    });
  });
  searchInput?.addEventListener('input', applyCatalogFilter);

  /* ── 6. Checkout / Order Request Dialog ── */
  const orderDialog = document.getElementById('orderDialog');
  const orderTitle = document.getElementById('orderTitle');
  const orderDesc = document.getElementById('orderDesc');
  const orderPrice = document.getElementById('orderPrice');
  const orderEmailLink = document.getElementById('orderEmailLink');
  const orderTgLink = document.getElementById('orderTgLink');
  const orderClose = document.getElementById('orderClose');

  const PLANS = {
    pro: {
      title: 'SyntexHub Guardrails Pro',
      price: '$29 one-time (v1.x)',
      desc: 'Includes syntexhub_guard.py unified runner, Executive HTML/JSON/SARIF reporters, GitHub Actions CI gate, Claude Code PreToolUse hook template, and commercial internal license.',
      subject: 'Order: SyntexHub Guardrails Pro ($29)',
      body: 'Hi SyntexHub team,\n\nI would like to purchase SyntexHub Guardrails Pro ($29 one-time).\nPlease send the payment link and delivery archive.\n\nCompany/Project:\n',
      tgStart: 'pro'
    },
    audit: {
      title: '48-Hour Production Agent Audit',
      price: '$199 one-time',
      desc: 'Deterministic scan across your agent repo, MCP configs, and prompts — delivered with a prioritized executive HTML/PDF risk report and custom policy charter within 48 business hours.',
      subject: 'Booking: 48-Hour AI Agent Security Audit ($199)',
      body: 'Hi SyntexHub team,\n\nI would like to book the 48-Hour Production AI Agent Audit ($199).\nRepo or scope details:\nPreferred timeline:\n',
      tgStart: 'audit'
    }
  };

  document.querySelectorAll('[data-plan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-plan');
      const liveUrl = DODO_CHECKOUT_URLS[key];
      if (liveUrl) {
        window.open(liveUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const plan = PLANS[key];
      if (!plan || !orderDialog) return;
      orderTitle.textContent = plan.title;
      orderPrice.textContent = plan.price;
      orderDesc.textContent = plan.desc;
      orderEmailLink.href = `mailto:admin@syntexhub.com?subject=${encodeURIComponent(plan.subject)}&body=${encodeURIComponent(plan.body)}`;
      orderTgLink.href = `https://t.me/Hhhheehhebot?start=${encodeURIComponent(plan.tgStart)}`;
      if (typeof orderDialog.showModal === 'function') orderDialog.showModal();
    });
  });

  orderClose?.addEventListener('click', () => orderDialog?.close());
  // Light-dismiss fallback for browsers without closedby="any"
  orderDialog?.addEventListener('click', (e) => {
    if (e.target === orderDialog) orderDialog.close();
  });
})();
