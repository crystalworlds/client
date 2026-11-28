/*
 * kiosk.js -- Kiosk mode (27 Nov 2026).
 *
 * WHAT. A locked profile for arcade cabinets, living-room set-ups and guests: everyone can browse
 * and play every game, film and show as usual, while the things that change this browser's set-up
 * or its data are locked. It is a lock for supervised use, kept in the browser: not a security
 * feature, and nothing is sent anywhere.
 *
 * TURNING IT ON. Settings > Configurations > Kiosk > Kiosk mode (settings-config.js asks card() for
 * the row). Switching it on asks for an unlock PIN, typed twice. The PIN is kept in this browser
 * only (localStorage gnw.kiosk.v1: a random salt and the SHA-256 of salt and PIN), never in the vault.
 *
 * WHILE ON (html.cw-kiosk):
 *   - Settings never opens: openOverlay('vault-overlay') asks for the PIN instead, so every way in
 *     (the search bar's button, G S, the quick jump, links in messages) meets the same lock. The
 *     search bar's Settings button shows a lock and is named "Unlock kiosk mode".
 *   - Hidden: a film's or episode's Favourite and Mark played, the Continue cards' Remove (and the
 *     Delete key, the pad's X), the game drawer's My games section (status, completion, rating,
 *     favourite, owned, playthroughs and notes).
 *   - TV mode keys (shortcuts.js display.tv.*) say it is locked instead.
 *   - The play windows (play/shared/control-bar.js reads the same key): no Settings (Machine and
 *     engine), no Keys panel and no Swap A/B; saves can be made and loaded, not deleted or imported.
 *   - Still allowed: play, pause, saves (save and load), Reset, volume and mute, full screen, the
 *     Log, closing the play window.
 * UNLOCKING. The lock asks for the PIN; the right one turns kiosk mode off (the key is removed). The
 * PIN entry has its own number pad, so a mouse, a phone, a keyboard or a TV remote (arrows, OK,
 * digits, Back) can all type it.
 *
 * Loaded in <head>, so the lock is in place before anything draws; the wrappers go on at
 * DOMContentLoaded, after every other script. Sound: none.
 */
(function () {
  'use strict';
  if (window.CwKiosk) return;
  const BUILD = '2.3.1-kiosk';
  const KEY = 'gnw.kiosk.v1';
  const MIN = 4, MAX = 8;

  /* ------------------------------------------------------------ storage */
  function read() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.on && v.salt && v.hash ? v : null; } catch (e) { return null; } }
  const isOn = () => !!read();
  function paintRoot() { try { document.documentElement.classList.toggle('cw-kiosk', isOn()); } catch (e) {} }
  paintRoot();

  /* SHA-256 (FIPS 180-4), small and synchronous: crypto.subtle is missing on a plain-http address. */
  function sha256(str) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const bytes = Array.from(unescape(encodeURIComponent(String(str))), c => c.charCodeAt(0));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 255);
    let h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Array(64);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < bytes.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map(x => x | 0);
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  function randHex(n) {
    const a = new Uint8Array(n);
    try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }
  function turnOn(pin) {
    const salt = randHex(16);
    try { localStorage.setItem(KEY, JSON.stringify({ on: 1, salt, hash: sha256(salt + ':' + pin), at: Date.now() })); } catch (e) { return false; }
    changed();
    return isOn();
  }
  function pinIsRight(pin) { const s = read(); return !!s && sha256(s.salt + ':' + pin) === s.hash; }
  function turnOff() { try { localStorage.removeItem(KEY); } catch (e) {} changed(); return !isOn(); }

  const listeners = [];
  function changed() {
    paintRoot(); paintLock();
    try { if (window.GnwConfig && typeof window.GnwConfig.refresh === 'function') window.GnwConfig.refresh(); } catch (e) {}
    if (cardEl) { const i = cardEl.querySelector('input'); if (i) i.checked = isOn(); }
    listeners.forEach(f => { try { f(isOn()); } catch (e) {} });
  }
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) changed(); });

  function say(text, kind) {
    try { if (typeof window.cwNotify === 'function') { window.cwNotify(text, { id: 'cw-kiosk', kind: kind || 'info', duration: 4000 }); return; } } catch (e) {}
  }
  const locked = () => say('Locked while kiosk mode is on.');

  /* ------------------------------------------------------------ the look */
  const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  function css() {
    if (document.getElementById('cw-kiosk-css')) return;
    const st = document.createElement('style');
    st.id = 'cw-kiosk-css';
    st.textContent = `
      html.cw-kiosk .uv-actions, html.cw-kiosk [data-cr-remove], html.cw-kiosk .mg-sect { display: none !important; }
      .cwk-ov { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: flex-start; justify-content: center;
        overflow-y: auto; padding: 8vh 16px 24px; background: rgba(5, 8, 12, .75); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
      .cwk-box { width: 100%; max-width: 360px; background: linear-gradient(180deg, var(--bg-2, #1a212e), var(--bg-1, #11161f));
        border: 1px solid var(--line, #2a3242); border-radius: 22px; box-shadow: var(--shadow, 0 20px 60px rgba(0,0,0,.5));
        padding: 20px 20px 18px; color: var(--text, #e7ecf2); font-family: inherit; }
      .cwk-sub { font-size: 12px; color: var(--muted, #8a94a6); letter-spacing: .12em; text-transform: uppercase; }
      .cwk-title { margin: 2px 0 8px; font-size: 18px; font-weight: 800; }
      .cwk-text { margin: 0 0 12px; font-size: 13px; line-height: 1.5; color: var(--muted, #8a94a6); }
      .cwk-dots { display: flex; justify-content: center; gap: 10px; min-height: 22px; margin: 4px 0 6px; }
      .cwk-dots i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--muted, #8a94a6); }
      .cwk-dots i.on { background: var(--accent, #3ddc84); border-color: var(--accent, #3ddc84); }
      .cwk-msg { min-height: 18px; margin: 0 0 8px; text-align: center; font-size: 12.5px; color: var(--muted, #8a94a6); }
      .cwk-msg.bad { color: #f08a5d; }
      :root[data-theme="light"] .cwk-msg.bad { color: #a82020; }
      .cwk-pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .cwk-key, .cwk-act { font: inherit; font-size: 20px; font-weight: 700; min-height: 52px; border-radius: 12px; cursor: pointer;
        border: 1px solid var(--line, #2a3242); background: rgba(127,127,127,.08); color: var(--text, #e7ecf2); }
      .cwk-key.cwk-ok { background: var(--accent, #3ddc84); color: var(--accent-on, #06130b); border-color: transparent; font-size: 16px; }
      .cwk-key.cwk-clr { font-size: 14px; }
      .cwk-key:hover, .cwk-act:hover { border-color: var(--accent, #3ddc84); }
      .cwk-key:focus-visible, .cwk-act:focus-visible { outline: 3px solid var(--accent, #3ddc84); outline-offset: 2px; }
      .cwk-acts { display: flex; justify-content: center; margin-top: 12px; }
      .cwk-act { font-size: 14px; min-height: 44px; padding: 0 22px; }
      .cwk-shake { animation: cwk-shake .32s; }
      @keyframes cwk-shake { 0%,100% { transform: none; } 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } }
      @media (prefers-reduced-motion: reduce) { .cwk-shake { animation: none; } }
    `;
    (document.head || document.documentElement).appendChild(st);
  }
  css();

  /* The search bar's Settings button (emby.js draws it, and draws it again): a lock while on. */
  let gearHTML = null;
  function paintLock() {
    const b = document.getElementById('video-settings-btn'); if (!b) return;
    const on = isOn(), is = b.dataset.cwKiosk === '1';
    if (on && !is) {
      if (gearHTML == null) gearHTML = b.innerHTML;
      b.innerHTML = LOCK_SVG; b.dataset.cwKiosk = '1';
    } else if (!on && is) {
      if (gearHTML != null) b.innerHTML = gearHTML;
      delete b.dataset.cwKiosk;
    }
    const name = on ? 'Unlock kiosk mode' : 'Settings';
    if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
    if (on && b.title !== name) b.title = name;
    else if (!on && is) b.title = name;
  }

  /* ------------------------------------------------------------ the PIN window */
  let dlg = null;   // { el, mode, step, digits, first, done }
  const BACKS = new Set(['Escape', 'Esc', 'GoBack', 'BrowserBack', 'XF86Back']);
  const BACK_CODES = new Set([461, 10009, 4]);
  function open(mode, done) {
    if (dlg) close(false);
    css();
    const el = document.createElement('div');
    el.className = 'cwk-ov';
    el.id = 'cw-kiosk-dlg';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cwk-title');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'ok'];
    el.innerHTML = '<div class="cwk-box">' +
      '<div class="cwk-sub">Kiosk mode</div><h2 class="cwk-title" id="cwk-title"></h2><p class="cwk-text"></p>' +
      '<div class="cwk-dots" role="status" aria-live="polite"></div><p class="cwk-msg" aria-live="assertive"></p>' +
      '<div class="cwk-pad" role="group" aria-label="Number pad">' + keys.map(k =>
        '<button type="button" class="cwk-key' + (k === 'ok' ? ' cwk-ok' : k === 'clr' ? ' cwk-clr' : '') + '" data-k="' + k + '"' +
        (k === 'clr' ? ' aria-label="Delete the last digit">Delete' : k === 'ok' ? ' aria-label="OK">OK' : '>' + k) + '</button>').join('') + '</div>' +
      '<div class="cwk-acts"><button type="button" class="cwk-act" data-k="cancel">Cancel</button></div></div>';
    el.addEventListener('click', e => {
      if (e.target === el) { close(false); return; }
      const b = e.target.closest && e.target.closest('[data-k]'); if (!b) return;
      press(b.dataset.k);
    });
    dlg = { el, mode, step: 1, digits: '', first: '', done, from: document.activeElement };
    (document.body || document.documentElement).appendChild(el);
    words();
    setTimeout(() => { if (dlg && dlg.el === el) focusKey('1'); }, 0);
  }
  function words(msg, bad) {
    if (!dlg) return;
    const t = dlg.el.querySelector('.cwk-title'), p = dlg.el.querySelector('.cwk-text');
    if (dlg.mode === 'set') {
      t.textContent = dlg.step === 1 ? 'Choose an unlock PIN' : 'Enter the PIN again';
      p.textContent = dlg.step === 1
        ? 'Pick ' + MIN + ' to ' + MAX + ' digits. Kiosk mode locks Settings, controls and keys, and removing or changing anything. The PIN unlocks it. It is kept only in this browser.'
        : 'Type the same PIN once more, so we know it is the one you meant.';
    } else {
      t.textContent = 'Enter the unlock PIN';
      p.textContent = 'Kiosk mode is on. The right PIN turns it off and opens Settings again.';
    }
    dots();
    const m = dlg.el.querySelector('.cwk-msg');
    m.textContent = msg || ''; m.classList.toggle('bad', !!bad);
  }
  function dots() {
    const d = dlg.el.querySelector('.cwk-dots');
    const n = dlg.digits.length, shown = Math.max(MIN, Math.min(MAX, n));
    let h = ''; for (let i = 0; i < shown; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>';
    d.innerHTML = h;
    d.setAttribute('aria-label', n + (n === 1 ? ' digit' : ' digits') + ' entered');
  }
  function shake() { const b = dlg.el.querySelector('.cwk-box'); b.classList.remove('cwk-shake'); void b.offsetWidth; b.classList.add('cwk-shake'); }
  function press(k) {
    if (!dlg) return;
    if (k === 'cancel') { close(false); return; }
    if (k === 'clr') { dlg.digits = dlg.digits.slice(0, -1); dots(); return; }
    if (/^[0-9]$/.test(k)) { if (dlg.digits.length < MAX) { dlg.digits += k; dots(); } return; }
    if (k !== 'ok') return;
    const pin = dlg.digits;
    if (pin.length < MIN) { words('The PIN needs at least ' + MIN + ' digits.', true); shake(); return; }
    if (dlg.mode === 'set') {
      if (dlg.step === 1) { dlg.first = pin; dlg.digits = ''; dlg.step = 2; words(); return; }
      if (pin !== dlg.first) { dlg.digits = ''; dlg.first = ''; dlg.step = 1; words('The two PINs were not the same. Choose a PIN again.', true); shake(); return; }
      const ok = turnOn(pin);
      close(ok);
      if (ok) say('Kiosk mode is on. To turn it off, press the lock on the search bar and enter the PIN.', 'ok');
      else say('This browser could not keep the PIN, so kiosk mode is still off.', 'warn');
      return;
    }
    if (!pinIsRight(pin)) { dlg.digits = ''; words('That PIN is not right. Try again.', true); shake(); return; }
    turnOff();
    close(true);
    say('Kiosk mode is off. Settings are open again.', 'ok');
  }
  function close(result) {
    if (!dlg) return;
    const d = dlg; dlg = null;
    try { d.el.remove(); } catch (e) {}
    try { if (d.from && d.from.isConnected && d.from.focus) d.from.focus({ preventScroll: true }); } catch (e) {}
    try { if (d.done) d.done(!!result); } catch (e) {}
  }
  function focusKey(k) { const b = dlg && dlg.el.querySelector('[data-k="' + k + '"]'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }
  /* Arrow keys over the pad (3 x 4) and Cancel under it. */
  const GRID = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['clr', '0', 'ok'], ['cancel', 'cancel', 'cancel']];
  function move(dx, dy) {
    const a = document.activeElement, k = a && dlg.el.contains(a) && a.dataset ? a.dataset.k : null;
    if (!k) { focusKey('5'); return; }
    let y = GRID.findIndex(row => row.indexOf(k) >= 0), x = k === 'cancel' ? 1 : GRID[y].indexOf(k);
    y = Math.max(0, Math.min(GRID.length - 1, y + dy));
    x = Math.max(0, Math.min(2, x + dx));
    focusKey(GRID[y][x]);
  }
  /* While the window is open every key is its own: caught first (this file loads before the site's
     key handlers) and kept from the page under it. */
  function onKey(e) {
    if (!dlg) return;
    const k = e.key;
    let used = true;
    if (/^[0-9]$/.test(k)) { press(k); focusKey('ok'); }   // typed digits: Enter then means OK
    else if (k === 'Backspace' || k === 'Delete') press('clr');
    else if (BACKS.has(k) || BACK_CODES.has(e.keyCode)) close(false);
    else if (k === 'ArrowUp') move(0, -1);
    else if (k === 'ArrowDown') move(0, 1);
    else if (k === 'ArrowLeft') move(-1, 0);
    else if (k === 'ArrowRight') move(1, 0);
    else if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      const a = document.activeElement;
      if (a && dlg.el.contains(a) && a.dataset && a.dataset.k) press(a.dataset.k); else press('ok');
    } else if (k === 'Tab') {
      const all = Array.from(dlg.el.querySelectorAll('button'));
      const i = all.indexOf(document.activeElement);
      const n = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : (i < 0 || i >= all.length - 1 ? 0 : i + 1);
      try { all[n].focus({ preventScroll: true }); } catch (_) {}
    } else used = !(e.ctrlKey || e.altKey || e.metaKey);   // other keys go nowhere; browser shortcuts still work
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', e => { if (dlg) { e.stopImmediatePropagation(); if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); } }, true);

  const askUnlock = () => { if (!dlg) open('unlock'); };
  const askSet = done => open('set', done);

  /* ------------------------------------------------------------ the Configurations row */
  let cardEl = null;
  function card() {
    const on = isOn();
    if (cardEl) { const i = cardEl.querySelector('input'); if (i && i.checked !== on) i.checked = on; return cardEl; }
    const c = document.createElement('div');
    c.className = 'aw-card cfg-own';
    c.innerHTML = '<div class="aw-head"><span class="aw-name">Kiosk mode</span>' +
      '<label class="aw-switch"><input type="checkbox" id="cfg-kiosk"' + (on ? ' checked' : '') + ' aria-label="Kiosk mode"><span class="aw-slider"></span></label></div>' +
      '<p class="cfg-note">For an arcade cabinet, a living-room set-up or guests. Everyone can still browse and play every game, ' +
      'film and show, pause, save and load, reset, change the volume and go full screen. Settings, controls and keys, the Log, ' +
      'the play window’s Settings, and removing or changing anything (saves, the Continue row, My games, favourites) are locked. ' +
      'Switching it on asks for an unlock PIN, and the Settings button on the search bar becomes a lock: press it and enter the PIN ' +
      'to turn kiosk mode off. The PIN is kept only in this browser and is never sent anywhere.</p>';
    const inp = c.querySelector('input');
    inp.addEventListener('change', () => {
      if (!inp.checked) { if (isOn()) { inp.checked = true; askUnlock(); } return; }
      inp.checked = false;                     // on only once the PIN is set
      askSet(ok => {
        inp.checked = isOn();
        if (ok) { try { if (typeof window.closeOverlay === 'function') window.closeOverlay('vault-overlay'); } catch (e) {} }
        try { if (window.GnwConfig && typeof window.GnwConfig.refresh === 'function') window.GnwConfig.refresh(); } catch (e) {}
      });
    });
    cardEl = c;
    return c;
  }

  /* ------------------------------------------------------------ the gates */
  /* A press on a locked control (hidden by the CSS above, so this is the second line) or the Delete
     key on a Continue card: kept from the page, with a note. */
  const BLOCK = '.uv-actions, [data-cr-remove], .mg-sect';
  function gate(e) {
    if (!isOn() || dlg) return;
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (e.type === 'keydown' && !(e.key === 'Enter' || e.key === ' ' || e.key === 'Delete')) return;
    const hit = !!t.closest(BLOCK) || (e.type === 'keydown' && e.key === 'Delete' && !!t.closest('[data-cr-open]'));
    if (!hit) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'click' || e.type === 'keydown') locked();
  }
  ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown', 'change', 'input'].forEach(t => addEventListener(t, gate, { capture: true, passive: false }));

  function wrapAll() {
    /* Settings: the one door every way in goes through. */
    const oo = window.openOverlay;
    if (typeof oo === 'function' && !oo.__cwKiosk) {
      const w = function (id) { if (id === 'vault-overlay' && isOn()) { askUnlock(); return; } return oo.apply(this, arguments); };
      w.__cwKiosk = true; window.openOverlay = w;
    }
    /* And if Settings opens by another way all the same, it closes and the lock asks. */
    const v = document.getElementById('vault-overlay');
    if (v && !v.__cwKiosk) {
      v.__cwKiosk = true;
      new MutationObserver(() => {
        if (isOn() && v.classList.contains('open')) { try { window.closeOverlay ? window.closeOverlay('vault-overlay') : v.classList.remove('open'); } catch (e) { v.classList.remove('open'); } askUnlock(); }
      }).observe(v, { attributes: true, attributeFilter: ['class'] });
    }
    /* TV mode by key or the quick jump (shortcuts.js display.tv.*). */
    const K = window.GnwKeys;
    if (K && typeof K.setTv === 'function' && !K.setTv.__cwKiosk) {
      const st = K.setTv;
      const w = function () { if (isOn()) { locked(); return; } return st.apply(this, arguments); };
      w.__cwKiosk = true; K.setTv = w;
    }
    paintLock();
  }
  /* The search bar is drawn again from time to time: put the lock back on each new button. */
  let moT = 0;
  function watchBar() {
    if (!document.body) return;
    new MutationObserver(() => {
      if (moT) return;
      moT = requestAnimationFrame(() => { moT = 0; const b = document.getElementById('video-settings-btn'); if (b && (b.dataset.cwKiosk === '1') !== isOn()) paintLock(); else if (b && isOn() && b.getAttribute('aria-label') !== 'Unlock kiosk mode') paintLock(); });
    }).observe(document.body, { childList: true, subtree: true });
    /* Tooltips written over it later (shortcuts.js adds the key): the right name on the way in. */
    addEventListener('pointerover', e => { if (isOn() && e.target && e.target.closest && e.target.closest('#video-settings-btn')) paintLock(); }, true);
    addEventListener('focusin', e => { if (isOn() && e.target && e.target.id === 'video-settings-btn') paintLock(); }, true);
  }
  function boot() { wrapAll(); watchBar(); setTimeout(wrapAll, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.CwKiosk = { BUILD, KEY, isOn, card, askUnlock, askSet, onChange: f => { if (typeof f === 'function') listeners.push(f); } };
})();
