/*
 * play/host/log-drawer.mjs -- THE LOG (27 Nov 2026, the owner's design).
 *
 * The Control Bar's Log item (and the status line's "log" button) opens it; the same press, Back or
 * Escape, or its own close button closes it. It is open until it is closed or the play window closes.
 *
 * ON A DESK: a drawer that slides in from the right, the way the site's game and film drawers do (the
 * same curve, the same rounded left edge and shadow). In the site it lies in the play window's own
 * overlay, outside this frame, so the frame and the picture keep their size; the play window moves left
 * beside it as far as the screen has room. It shows live figures with gauges and graphs, only what a
 * browser can honestly measure:
 *   - the page's frame rate and frame times (this frame's animation frames);
 *   - the emulator's own speed (frames run a second against the console's rate; on the N64, the fields a
 *     second its module counts) and the frames given up to catch up;
 *   - the sound buffer (the queue the audio engine reports, against its target, and its underruns);
 *   - performance.memory (Chrome and Edge only: the page's JavaScript memory);
 *   - navigator.hardwareConcurrency (the processor cores the browser reports);
 *   - the graphics chip's name (WebGL's renderer, or WebGPU's adapter);
 *   - whether WebGPU, threads and SharedArrayBuffer are on;
 *   - what the core reports of itself (core.info).
 * Anything the browser does not report is said to be unavailable: there is no figure for the
 * computer's processor load or the graphics card's load, so none is shown.
 *
 * ON A PHONE (the small-screen rule of the status line: 900 px wide or 500 px tall or less): the text
 * only, as it was, over the whole screen, see-through and click-through (pointer-events: none), so it
 * never blocks a control. It shows only while the game is actually playing: not while it loads, is
 * paused, or a panel (Settings, Keys, Help) or a menu is open.
 *
 * IN FULL SCREEN (28 Nov 2026): both show as well. On a desk the drawer lies over the full-screen picture as
 * see-through glass, and the picture keeps its place and size; on a phone the text shows as it does outside.
 * The desk drawer starts below the Control Bar, so every bar button stays in reach (29 Nov 2026), and it steps
 * aside while one of the bar's menus or panels is open (they open in the game's frame, under the drawer).
 *
 * host.mjs gives the figures through `src` (getters only); this module never changes the game.
 */
const NS = 'http://www.w3.org/2000/svg';
const CSS_ID = 'cwLogDrawerCss', DRAWER_ID = 'cwLogDrawer', CSS_REV = '20261129a';
const GAP = 16;            // between the play window and the drawer, and the play window and the screen's left edge
const FT_N = 180;          // frame times kept (about 3 s at 60 Hz)
const HIST_N = 120;        // half-second samples kept (60 s)
const PAINT_MS = 500;      // the Log is drawn twice a second (it was five times a second: 27 Nov 2026)

const CSS = `
.cwlog{--lg-ink:var(--text,var(--ink,#e7ecf2));--lg-dim:var(--muted,var(--dim,#8a94a6));--lg-acc:var(--accent,#9bbc0f);--lg-line:var(--line,#2a3242);
  --lg-warn:#f0b429;--lg-bad:#ff5d5d;--lg-well:color-mix(in srgb,var(--lg-ink) 5%,transparent);
  position:fixed;top:0;right:0;bottom:0;z-index:5;width:clamp(320px,28vw,420px);max-width:100vw;box-sizing:border-box;
  display:flex;flex-direction:column;color:var(--lg-ink);
  background:linear-gradient(180deg,var(--bg-2,var(--panel,#1a212e)),var(--bg-1,var(--bg,#11161f)));
  border:1px solid var(--lg-line);border-right:0;border-radius:22px 0 0 22px;box-shadow:-22px 0 60px -20px rgba(0,0,0,.7);
  font:13px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  transform:translateX(105%);visibility:hidden;
  transition:transform var(--drawer-in,.82s) var(--drawer-ease,cubic-bezier(.3,0,.2,1)),visibility 0s linear var(--drawer-in,.82s);
  will-change:transform;}
.cwlog.cwlog-alone{z-index:100}
.cwlog.open{transform:translateX(0);visibility:visible;transition:transform var(--drawer-in,.82s) var(--drawer-ease,cubic-bezier(.3,0,.2,1)),visibility 0s}
.cwlog.cwlog-off{display:none}
.cwlog *{box-sizing:border-box}
.cwlog-head{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:16px 16px 12px 20px;border-bottom:1px solid var(--lg-line)}
.cwlog-head>div{flex:1 1 auto;min-width:0}
.cwlog-kick{font:600 11px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.18em;color:var(--lg-acc);text-transform:uppercase;display:flex;align-items:center;gap:8px}
.cwlog-dot{width:7px;height:7px;border-radius:50%;background:var(--lg-dim)}
.cwlog-live .cwlog-dot{background:var(--lg-acc);box-shadow:0 0 8px var(--lg-acc);animation:cwlog-pulse 1.6s ease-in-out infinite}
@keyframes cwlog-pulse{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.cwlog-live .cwlog-dot{animation:none}.cwlog,.cwlog.open{transition:none}}
.cwlog-title{font-weight:700;font-size:16px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cwlog-x{flex:0 0 auto;width:36px;height:36px;border-radius:50%;border:1px solid var(--lg-line);background:var(--lg-well);color:var(--lg-ink);font:400 20px/1 system-ui,sans-serif;cursor:pointer;display:grid;place-items:center}
.cwlog-x:hover,.cwlog-x:focus-visible{border-color:var(--lg-acc);outline:none}
.cwlog-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 16px calc(20px + env(safe-area-inset-bottom,0px)) 20px;display:flex;flex-direction:column;gap:14px}
.cwlog h3{margin:0 0 6px;font:600 10.5px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--lg-dim)}
.cwlog-gauges{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.cwlog-g{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0;padding:6px 2px 8px;border-radius:12px;background:var(--lg-well);border:1px solid color-mix(in srgb,var(--lg-line) 70%,transparent)}
.cwlog-g svg{width:100%;max-width:84px;height:auto;display:block;overflow:visible}
.cwlog-g .trk{fill:none;stroke:color-mix(in srgb,var(--lg-ink) 12%,transparent);stroke-width:7;stroke-linecap:round}
.cwlog-g .val{fill:none;stroke:var(--lg-acc);stroke-width:7;stroke-linecap:round;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--lg-acc) 70%,transparent))}
.cwlog-g.warn .val{stroke:var(--lg-warn);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--lg-warn) 70%,transparent))}
.cwlog-g.bad .val{stroke:var(--lg-bad);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--lg-bad) 70%,transparent))}
.cwlog-g.none .val{stroke:transparent;filter:none}
.cwlog-g .num{font:700 15px/1 ui-monospace,SFMono-Regular,Consolas,monospace;fill:var(--lg-ink);font-variant-numeric:tabular-nums}
.cwlog-g .unit{font:500 8.5px/1 ui-monospace,SFMono-Regular,Consolas,monospace;fill:var(--lg-dim);letter-spacing:.06em}
.cwlog-g b{display:block;font:600 11px/1.2 system-ui,sans-serif;margin-top:2px}
.cwlog-g small{display:block;font:10px/1.3 ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--lg-dim);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.cwlog-chart{border-radius:12px;background:var(--lg-well);border:1px solid color-mix(in srgb,var(--lg-line) 70%,transparent);padding:8px 10px 6px}
.cwlog-ch{display:flex;justify-content:space-between;gap:8px;align-items:baseline;margin-bottom:4px}
.cwlog-ch span:first-child{font:600 10.5px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--lg-dim)}
.cwlog-ch span:last-child{font:11px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--lg-ink);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cwlog-chart canvas{display:block;width:100%;height:58px}
.cwlog-chart .cwlog-na{font-size:12px;color:var(--lg-dim);padding:4px 0 6px}
.cwlog dl{margin:0;display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;font-size:12px}
.cwlog dt{color:var(--lg-dim)}
.cwlog dd{margin:0;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;word-break:break-word;font-variant-numeric:tabular-nums}
.cwlog dd.off{color:var(--lg-dim)}
.cwlog pre{margin:0;padding:8px 10px;border-radius:10px;background:var(--lg-well);border:1px solid color-mix(in srgb,var(--lg-line) 70%,transparent);
  font:11px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--lg-dim);white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text}
.cwlog pre.cwlog-text{max-height:260px;overflow:auto}
.cwlog-shift{transition:transform .26s cubic-bezier(.2,.7,.2,1),translate var(--drawer-in,.82s) var(--drawer-ease,cubic-bezier(.3,0,.2,1)) !important}
.cwlog.cwlog-glass{background:color-mix(in srgb,var(--bg-1,var(--bg,#11161f)) 52%,transparent);-webkit-backdrop-filter:blur(3px) saturate(1.1);backdrop-filter:blur(3px) saturate(1.1);border-color:color-mix(in srgb,var(--lg-line) 60%,transparent)}
.cwlog.cwlog-glass{border-radius:22px 0 0 22px;border-top:1px solid color-mix(in srgb,var(--lg-line) 60%,transparent)}
.cwlog.cwlog-aside{display:none}
.cwlog.cwlog-glass .cwlog-g,.cwlog.cwlog-glass .cwlog-chart,.cwlog.cwlog-glass pre{background:color-mix(in srgb,var(--bg-1,var(--bg,#11161f)) 30%,transparent)}
`;

/* FULL SCREEN ON A DESK (29 Nov 2026): the drawer's top is the Control Bar's bottom (in the page that holds the drawer),
   and a bar menu or panel open sends the drawer aside. 0 when the bar is not shown. */
function barBottom() {
  try {
    const bar = document.querySelector('.cb-bar');
    if (!bar || !bar.getClientRects().length) return 0;
    const r = bar.getBoundingClientRect(); if (!(r.height > 0)) return 0;
    let y = 0; try { const fe = window.frameElement; if (fe) y = fe.getBoundingClientRect().top; } catch (_) {}
    return Math.round(y + r.bottom + 10);
  } catch (_) { return 0; }
}
function barOpen() { try { const st = window.ControlBar && window.ControlBar.state; return !!(st && (st.menu || st.panel)); } catch (_) { return false; } }
const setT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const fmt = (v, d = 0) => (v == null || !isFinite(v) ? '-' : Number(v).toFixed(d));
const mb = b => (b / 1048576);

export function createLog(src) {
  let open = false, built = null, doc = null, win = null, alone = false;
  let paintT = 0, sampleT = 0, raf = 0, lastRaf = 0, modalEl = null, shiftOn = false, parentResize = null;
  const ft = [];                                   // frame times (ms)
  const hist = { speed: [], audio: [], mem: [], under: [] };
  let last = null;                                 // the previous half-second sample
  let gpu = null, gpuAsked = false;
  const layer = src.layer;                         // #hostLog: the phone's text layer, in this frame

  /* ------------------------------------------------------------ the phone's text layer */
  let lStatus = null, lLines = null;
  function phoneBuild() {
    if (lStatus) return;
    layer.textContent = '';
    lStatus = document.createElement('div'); lStatus.className = 'hl-status';
    lLines = document.createElement('div'); lLines.className = 'hl-lines';
    layer.append(lStatus, lLines);
  }
  let linesN = -1, linesLast = null, linesText = '';
  function text() {
    const r = src.readout(), L = src.lines();
    if (L.length !== linesN || L[L.length - 1] !== linesLast) { linesN = L.length; linesLast = L[L.length - 1]; linesText = L.join('\n'); }   // joined again only when a message came
    return { status: 'STATUS  ' + src.statusText() + (r ? '\n' + r : ''), lines: linesText };
  }
  function phonePaint() {
    const show = open && src.small() && src.playing();   // in full screen too (28 Nov 2026)
    layer.hidden = !show;
    if (!show) return;
    phoneBuild();
    const bar = document.querySelector('.cb-bar');
    const top = bar && bar.getClientRects().length ? Math.round(bar.getBoundingClientRect().bottom + 6) : 0;
    layer.style.setProperty('--hl-top', top + 'px');
    const t = text();
    if (lStatus.textContent !== t.status) lStatus.textContent = t.status;
    if (lLines.textContent !== t.lines) { lLines.textContent = t.lines; lLines.scrollTop = 1e9; }   // the newest lines (nothing can scroll it by hand: it takes no touches)
  }

  /* ------------------------------------------------------------ the desk drawer */
  function targetDoc() {
    const w = src.win();
    if (w) { try { if (w.ownerDocument && w.ownerDocument.body) return { doc: w.ownerDocument, win: w }; } catch (_) {} }
    return { doc: document, win: null };
  }
  function ensureCss(d) {
    let s = d.getElementById(CSS_ID);
    if (s && s.dataset.rev === CSS_REV) return;
    if (!s) { s = d.createElement('style'); s.id = CSS_ID; (d.head || d.documentElement).appendChild(s); }
    s.dataset.rev = CSS_REV; s.textContent = CSS;
  }
  function el(tag, cls, txt) { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function gauge(label) {
    const box = el('div', 'cwlog-g none');
    const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 84 70'); svg.setAttribute('aria-hidden', 'true');
    const arc = cls => { const c = doc.createElementNS(NS, 'circle'); c.setAttribute('cx', '42'); c.setAttribute('cy', '40'); c.setAttribute('r', '32'); c.setAttribute('pathLength', '100'); c.setAttribute('class', cls); c.setAttribute('transform', 'rotate(150 42 40)'); return c; };
    const trk = arc('trk'), val = arc('val');
    trk.setAttribute('stroke-dasharray', '66.667 100'); val.setAttribute('stroke-dasharray', '0 100');
    const num = doc.createElementNS(NS, 'text'); num.setAttribute('x', '42'); num.setAttribute('y', '44'); num.setAttribute('text-anchor', 'middle'); num.setAttribute('class', 'num');
    const unit = doc.createElementNS(NS, 'text'); unit.setAttribute('x', '42'); unit.setAttribute('y', '58'); unit.setAttribute('text-anchor', 'middle'); unit.setAttribute('class', 'unit');
    svg.append(trk, val, num, unit);
    const b = el('b', null, label), sm = el('small');
    box.append(svg, b, sm);
    const last = {};
    return { box, val, num, unit, sm, set(frac, n, u, small, state) {
      const f = frac == null ? 0 : Math.max(0, Math.min(1, frac));
      const da = (66.667 * f).toFixed(1) + ' 100', cls = 'cwlog-g ' + (state || 'ok'), ti = label + ': ' + n + ' ' + u + (small ? ', ' + small : '');
      if (da !== last.da) { val.setAttribute('stroke-dasharray', da); last.da = da; }
      if (num.textContent !== n) num.textContent = n;
      if (unit.textContent !== u) unit.textContent = u;
      if (sm.textContent !== small) sm.textContent = small;
      if (box.className !== cls) box.className = cls;
      if (box.title !== ti) box.title = ti;
    } };
  }
  function chart(label) {
    const box = el('div', 'cwlog-chart'), h = el('div', 'cwlog-ch'), a = el('span', null, label), v = el('span');
    const cv = el('canvas'); h.append(a, v); box.append(h, cv);
    const na = el('div', 'cwlog-na'); na.hidden = true; box.append(na);
    return { box, v, cv, na };
  }
  function row(dl, k) { const dt = el('dt', null, k), dd = el('dd'); dl.append(dt, dd); return dd; }
  function build() {
    ({ doc, win } = targetDoc());
    alone = !win;
    ensureCss(doc);
    const old = doc.getElementById(DRAWER_ID); if (old) old.remove();   // a frame that went without its pagehide
    const root = el('div', 'cwlog' + (alone ? ' cwlog-alone' : '')); root.id = DRAWER_ID;
    root.setAttribute('role', 'complementary'); root.setAttribute('aria-label', 'Log');
    const head = el('div', 'cwlog-head'), hd = el('div');
    const kick = el('div', 'cwlog-kick'); kick.append(el('span', 'cwlog-dot'), el('span', null, 'Log'));
    const title = el('div', 'cwlog-title');
    hd.append(kick, title);
    const x = el('button', 'cwlog-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close the Log'); x.title = 'Close the Log';
    head.append(hd, x);
    const body = el('div', 'cwlog-body');
    const gs = el('div', 'cwlog-gauges');
    const G = { speed: gauge('Game speed'), page: gauge('Page frames'), audio: gauge('Sound buffer'), mem: gauge('Page memory') };
    for (const k in G) gs.append(G[k].box);
    const C = { ft: chart('Frame times'), speed: chart('Game speed, last minute'), audio: chart('Sound buffer, last minute'), mem: chart('Page memory, last minute') };
    const mk = (h, dlCls) => { const s = el('div', 'cwlog-sec'); s.append(el('h3', null, h)); const dl = el('dl', dlCls); s.append(dl); return { s, dl }; };
    const brow = mk('This browser'), emu = mk('The emulator'), core = mk('What the core reports');
    const D = {
      cores: row(brow.dl, 'Processor cores'), gpu: row(brow.dl, 'Graphics chip'), webgpu: row(brow.dl, 'WebGPU'),
      threads: row(brow.dl, 'Threads'), sab: row(brow.dl, 'SharedArrayBuffer'), mem: row(brow.dl, 'Page memory'), sound: row(brow.dl, 'Sound'),
      sys: row(emu.dl, 'Console'), rate: row(emu.dl, 'Speed'), frames: row(emu.dl, 'Frames run'), dropped: row(emu.dl, 'Given up to catch up'), shown: row(emu.dl, 'Pictures shown'), under: row(emu.dl, 'Sound underruns'),
    };
    const st = el('div', 'cwlog-sec'); st.append(el('h3', null, 'Status')); const status = el('pre', 'cwlog-status'); st.append(status);
    const ms = el('div', 'cwlog-sec'); ms.append(el('h3', null, 'Messages')); const lines = el('pre', 'cwlog-text'); ms.append(lines);
    body.append(gs, C.ft.box, C.speed.box, C.audio.box, C.mem.box, brow.s, emu.s, core.s, st, ms);
    root.append(head, body);
    (win || doc.body).appendChild(root);
    /* The game keeps the keyboard: a press in the drawer does not take the focus from the play window's frame
       (only the messages can be selected, to copy them; letting go without a selection gives it back). */
    root.addEventListener('mousedown', e => { if (!(e.target && e.target.closest && e.target.closest('pre'))) e.preventDefault(); });
    root.addEventListener('mouseup', e => { if (e.target && e.target.closest && e.target.closest('pre')) { const s = doc.getSelection && doc.getSelection(); if (!s || s.isCollapsed) src.focusGame(); } });
    root.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); toggle(false); src.focusGame(); } });
    x.addEventListener('click', () => { toggle(false); src.focusGame(); });
    built = { root, title, G, C, D, coreDl: core.dl, coreRows: new Map(), status, lines, sz: new Map(), linesEnd: true, col: null, colAt: 0 };
    if (win) {
      parentResize = () => setTimeout(place, 200);   // after the site refits the window (host-bridge.js, 150 ms)
      try { doc.defaultView.addEventListener('resize', parentResize); } catch (_) {}
    }
  }
  function teardown() {
    open = false;
    stopLoops();
    try { if (modalEl) { modalEl.style.translate = ''; modalEl.classList.remove('cwlog-shift'); } } catch (_) {}
    modalEl = null; shiftOn = false;
    try { if (parentResize && doc) doc.defaultView.removeEventListener('resize', parentResize); } catch (_) {}
    try { if (built) built.root.remove(); } catch (_) {}
    try { const s = doc && doc !== document ? doc.getElementById(CSS_ID) : null; if (s) s.remove(); } catch (_) {}
    built = null;
  }

  /* The play window moves left beside the drawer, never off the screen's left edge: the frame keeps its size,
     so the picture does too. A screen too narrow for both lets the drawer lie over the window's right side. */
  function place() {
    if (!built || !win) return;
    const m = win.querySelector(':scope > .modal');
    if (!m) return;
    const want = open && !win.classList.contains('cb-full') && !src.small();
    if (!want) { unplace(); return; }
    modalEl = m;
    if (!shiftOn) { m.classList.add('cwlog-shift'); shiftOn = true; }
    /* Measured from the layout, not the box on screen: offsetLeft and offsetWidth leave out the move itself (and a
       move still sliding), so the shift never feeds on itself. The overlay is fixed at the screen's top left. */
    const left = m.offsetLeft, right = left + m.offsetWidth;
    const vw = doc.documentElement.clientWidth || doc.defaultView.innerWidth;
    const dw = built.root.offsetWidth || 380;
    const need = right + GAP - (vw - dw), room = Math.max(0, left - GAP);
    const shift = Math.max(0, Math.min(need, room));
    const tr = shift > 0.5 ? `${-Math.round(shift)}px 0` : '';
    if (m.style.translate !== tr) m.style.translate = tr;
    if (src.H) src.H.logShift = { shift: Math.round(shift), need: Math.round(need), room: Math.round(room) };
  }
  function unplace() {
    const m = modalEl; if (!m) return;
    m.style.translate = '';
    if (!open || !built) { setTimeout(() => { try { if (!open) m.classList.remove('cwlog-shift'); } catch (_) {} }, 900); shiftOn = false; modalEl = null; }
  }

  /* ------------------------------------------------------------ measuring */
  function rafLoop(t) {
    raf = requestAnimationFrame(rafLoop);
    if (lastRaf) { ft.push(t - lastRaf); if (ft.length > FT_N) ft.shift(); }
    lastRaf = t;
  }
  function pageFps() {
    let s = 0, n = 0;
    for (let i = ft.length - 1; i >= 0 && s < 1000; i--) { s += ft[i]; n++; }
    return s > 0 && n > 1 ? n * 1000 / s : null;
  }
  function memNow() { try { const m = performance.memory; return m && m.usedJSHeapSize ? { used: m.usedJSHeapSize, total: m.totalJSHeapSize, limit: m.jsHeapSizeLimit } : null; } catch (_) { return null; } }
  function sample() {
    const now = performance.now(), frames = src.framesRun(), a = src.audio();
    const s = { t: now, frames, under: a ? a.underruns || 0 : 0, run: null, rate: null };
    if (last && now - last.t > 50) {
      const run = (frames - last.frames) * 1000 / (now - last.t), tgt = src.targetFps(), n64 = src.fields(), playing = src.running();
      s.run = run; s.rate = n64 != null ? n64 : run;
      push(hist.speed, playing && tgt ? 100 * s.rate / tgt : null);
      push(hist.audio, a && playing ? a.queuedMs : null);
      push(hist.under, s.under > last.under ? 1 : 0);
      const m = memNow(); push(hist.mem, m ? mb(m.used) : null);
    }
    last = s;
  }
  const push = (a, v) => { a.push(v); if (a.length > HIST_N) a.shift(); };
  function startLoops() {
    if (!raf) { lastRaf = 0; raf = requestAnimationFrame(rafLoop); }
    if (!sampleT) { sample(); sampleT = setInterval(sample, 500); }
  }
  function stopLoops() {
    if (raf) cancelAnimationFrame(raf); raf = 0; lastRaf = 0;
    clearInterval(sampleT); sampleT = 0;
  }
  async function askGpu() {
    if (gpuAsked) return; gpuAsked = true;
    gpu = { webgl: null, webgpu: null, webgpuOn: !!navigator.gpu };
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        const v = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        gpu.webgl = { renderer: String(r || ''), vendor: String(v || '') };
        const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
    } catch (_) {}
    if (navigator.gpu) {
      try {
        const ad = await navigator.gpu.requestAdapter();
        if (ad) {
          let info = ad.info || null;
          if (!info && typeof ad.requestAdapterInfo === 'function') { try { info = await ad.requestAdapterInfo(); } catch (_) { info = null; } }
          gpu.webgpu = info ? { vendor: info.vendor || '', architecture: info.architecture || '', description: info.description || '', device: info.device || '' } : {};
        } else gpu.webgpu = false;
      } catch (_) { gpu.webgpu = false; }
    }
    if (built) paintDesk();
  }

  /* ------------------------------------------------------------ painting */
  function colours() {
    const cs = getComputedStyle(built.root), g = k => cs.getPropertyValue(k).trim();
    return { acc: g('--lg-acc') || '#9bbc0f', ink: g('--lg-ink') || '#e7ecf2', dim: g('--lg-dim') || '#8a94a6', line: g('--lg-line') || '#2a3242', warn: g('--lg-warn') || '#f0b429', bad: g('--lg-bad') || '#ff5d5d' };
  }
  function canvasFit(cv) {
    const dpr = (doc.defaultView && doc.defaultView.devicePixelRatio) || 1;
    const z = (built && built.sz.get(cv)) || { w: cv.clientWidth, h: cv.clientHeight };   // measured before any write (measure())
    const w = Math.max(10, Math.round(z.w * dpr)), h = Math.max(10, Math.round(z.h * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { x, w: w / dpr, h: h / dpr };
  }
  function guide(x, w, y, label, c) {
    x.strokeStyle = c.line; x.lineWidth = 1; x.setLineDash([3, 3]);
    x.beginPath(); x.moveTo(0, Math.round(y) + .5); x.lineTo(w, Math.round(y) + .5); x.stroke(); x.setLineDash([]);
    if (label) { x.fillStyle = c.dim; x.font = '9px ui-monospace,Consolas,monospace'; x.textAlign = 'left'; x.fillText(label, 2, Math.max(9, y - 2)); }
  }
  function lineChart(ch, data, max, guides, c, colourOf, ticks) {
    const { x, w, h } = canvasFit(ch.cv);
    const top = 4, bot = h - 2, Y = v => bot - (bot - top) * Math.max(0, Math.min(1, v / max));
    for (const [v, l] of guides) guide(x, w, Y(v), l, c);
    const step = w / (HIST_N - 1), off = HIST_N - data.length;
    if (ticks) { x.fillStyle = rgba(c.bad, .55); ticks.forEach((t, i) => { if (t) x.fillRect((off + i) * step - .5, top, 1, bot - top); }); }
    let seg = [];
    const flush = () => {
      if (seg.length > 1) {
        const col = colourOf(seg[seg.length - 1][1]);
        const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, rgba(col, .33)); g.addColorStop(1, rgba(col, 0));
        x.beginPath(); x.moveTo(seg[0][0], bot); for (const [px, v] of seg) x.lineTo(px, Y(v)); x.lineTo(seg[seg.length - 1][0], bot); x.closePath(); x.fillStyle = g; x.fill();
        x.beginPath(); seg.forEach(([px, v], i) => (i ? x.lineTo(px, Y(v)) : x.moveTo(px, Y(v)))); x.strokeStyle = col; x.lineWidth = 1.6; x.shadowColor = col; x.shadowBlur = 4; x.stroke(); x.shadowBlur = 0;
      }
      seg = [];
    };
    data.forEach((v, i) => { if (v == null) flush(); else seg.push([(off + i) * step, v]); });
    flush();
  }
  /* Any CSS colour as rgba() with the alpha given (the canvas reads the site's tokens, whatever form they take). */
  let cx0 = null;
  function rgba(col, al) {
    if (!cx0) cx0 = document.createElement('canvas').getContext('2d');
    cx0.fillStyle = '#000'; cx0.fillStyle = col; const v = String(cx0.fillStyle);
    let r = 0, g = 0, b = 0;
    if (v[0] === '#') { r = parseInt(v.slice(1, 3), 16); g = parseInt(v.slice(3, 5), 16); b = parseInt(v.slice(5, 7), 16); }
    else { const m = v.match(/[\d.]+/g) || []; r = +m[0] || 0; g = +m[1] || 0; b = +m[2] || 0; }
    return `rgba(${r},${g},${b},${al})`;
  }
  /* SPEED (27 Nov 2026): every figure a paint reads from the layout is read here, first, while the layout is still
     clean from the last drawn frame, so reading it costs next to nothing. The paint below only writes. Reading after a
     write made the browser lay the whole site out again, several times a paint. */
  function measure() {
    const B = built; if (!B) return;
    for (const k in B.C) { const cv = B.C[k].cv; if (!cv.hidden) B.sz.set(cv, { w: cv.clientWidth, h: cv.clientHeight }); }
    const L = B.lines; B.linesEnd = L.scrollTop + L.clientHeight >= L.scrollHeight - 4;
    if (!B.col || ++B.colAt >= 10) { B.col = colours(); B.colAt = 0; }   // the theme's colours, read again every few seconds
  }
  function paintDesk() {
    const B = built; if (!B) return;
    const c = B.col || (B.col = colours());
    const playing = src.running();
    B.root.classList.toggle('cwlog-live', playing);
    const t = src.title() || ''; if (B.title.textContent !== t) B.title.textContent = t;
    /* gauges */
    const tgt = src.targetFps(), sp = hist.speed.length ? hist.speed[hist.speed.length - 1] : null;
    const rate = last && last.rate != null ? last.rate : null, n64 = src.fields() != null;
    if (!playing || sp == null) B.G.speed.set(0, src.loading() ? '...' : 'II', src.loading() ? 'LOADING' : 'PAUSED', tgt ? `of ${fmt(tgt, tgt % 1 ? 2 : 0)} ${n64 ? 'fields' : 'frames'}/s` : '', 'none');
    else B.G.speed.set(sp / 100, fmt(sp, 0), '% SPEED', `${fmt(rate, 1)} of ${fmt(tgt, tgt % 1 ? 2 : 0)} ${n64 ? 'fields' : 'frames'}/s`, sp >= 95 ? 'ok' : sp >= 75 ? 'warn' : 'bad');
    const pf = pageFps(), avg = ft.length ? ft.reduce((a, b) => a + b, 0) / ft.length : null;
    if (pf == null) B.G.page.set(0, '-', 'FPS', 'no frames drawn', 'none');
    else B.G.page.set(pf / 60, fmt(pf, 0), 'FPS', `${fmt(avg, 1)} ms a frame`, pf >= 55 ? 'ok' : pf >= 40 ? 'warn' : 'bad');
    const a = src.audio();
    if (!a) B.G.audio.set(0, '-', 'NO SOUND', 'no sound engine', 'none');
    else if (a.muted || a.held || a.state !== 'running') B.G.audio.set(0, fmt(a.queuedMs), 'MS', a.muted ? 'muted' : a.held ? 'held' : a.state, 'none');
    else { const tm = a.targetMs || 100, q = a.queuedMs; B.G.audio.set(q / (2 * tm), fmt(q), 'MS', `target ${fmt(tm)} ms`, q < tm * 0.35 || q > tm * 2.5 ? 'bad' : q < tm * 0.6 || q > tm * 1.8 ? 'warn' : 'ok'); }
    const m = memNow();
    if (!m) B.G.mem.set(0, 'n/a', 'NOT SHOWN', 'Chrome and Edge only', 'none');
    else B.G.mem.set(m.used / m.limit, fmt(mb(m.used), 0), 'MB', `of ${fmt(mb(m.limit), 0)} MB`, m.used / m.limit < 0.7 ? 'ok' : m.used / m.limit < 0.9 ? 'warn' : 'bad');
    /* charts */
    {
      const ch = B.C.ft, { x, w, h } = canvasFit(ch.cv), max = 50, top = 4, bot = h - 2, Y = v => bot - (bot - top) * Math.min(1, v / max);
      guide(x, w, Y(1000 / 60), '16.7 ms', c); guide(x, w, Y(1000 / 30), '33.3 ms', c);
      const bw = w / FT_N, off = FT_N - ft.length;
      ft.forEach((v, i) => { x.fillStyle = v > 34 ? c.bad : v > 20 ? c.warn : c.acc; x.globalAlpha = .9; const y = Y(v); x.fillRect((off + i) * bw, y, Math.max(1, bw - .6), bot - y); });
      x.globalAlpha = 1;
      let mx = 0; for (const v of ft) if (v > mx) mx = v;
      setT(ch.v, ft.length ? `now ${fmt(ft[ft.length - 1], 1)} · worst ${fmt(mx, 1)} ms` : 'no frames drawn');
    }
    lineChart(B.C.speed, hist.speed, 125, [[100, '100%'], [50, '50%']], c, v => (v >= 95 ? c.acc : v >= 75 ? c.warn : c.bad));
    setT(B.C.speed.v, playing && sp != null ? `${fmt(sp, 1)}%` : src.loading() ? 'loading' : 'paused');
    const tm = a && a.targetMs ? a.targetMs : 100;
    lineChart(B.C.audio, hist.audio, tm * 2.5, [[tm, `target ${fmt(tm)} ms`]], c, () => c.acc, hist.under);
    setT(B.C.audio.v, a ? `${fmt(a.queuedMs)} ms · ${fmt(a.underruns || 0)} under` : 'no sound engine');
    if (m) { if (B.C.mem.cv.hidden) B.C.mem.cv.hidden = false; if (!B.C.mem.na.hidden) B.C.mem.na.hidden = true; let mx = 0; for (const v of hist.mem) if (v > mx) mx = v; lineChart(B.C.mem, hist.mem, Math.max(16, mx * 1.25), [], c, () => c.acc); setT(B.C.mem.v, `${fmt(mb(m.used), 1)} MB in use`); }
    else { if (!B.C.mem.cv.hidden) B.C.mem.cv.hidden = true; if (B.C.mem.na.hidden) B.C.mem.na.hidden = false; setT(B.C.mem.na, 'This browser does not report its memory (only Chrome and Edge do).'); setT(B.C.mem.v, 'not available'); }
    /* the browser */
    const D = B.D, put = (dd, v, off) => { if (dd.textContent !== v) dd.textContent = v; dd.classList.toggle('off', !!off); };
    const hc = navigator.hardwareConcurrency;
    put(D.cores, hc ? `${hc} (as the browser reports them)` : 'Not reported by this browser', !hc);
    if (!gpu) put(D.gpu, 'Asking the browser...', true);
    else {
      const wg = gpu.webgpu && (gpu.webgpu.description || [gpu.webgpu.vendor, gpu.webgpu.architecture].filter(Boolean).join(' '));
      const name = (gpu.webgl && gpu.webgl.renderer) || wg || '';
      put(D.gpu, name || 'Not reported by this browser', !name);
      put(D.webgpu, !gpu.webgpuOn ? 'Off: this browser has no WebGPU' : gpu.webgpu === false ? 'On, but no graphics adapter was given' : gpu.webgpu ? `On${[gpu.webgpu.vendor, gpu.webgpu.architecture].filter(Boolean).length ? ' (' + [gpu.webgpu.vendor, gpu.webgpu.architecture].filter(Boolean).join(', ') + ')' : ''}` : 'On', !gpu.webgpuOn || gpu.webgpu === false);
    }
    if (!gpu) put(D.webgpu, 'Asking the browser...', true);
    const iso = !!self.crossOriginIsolated, sab = typeof SharedArrayBuffer === 'function';
    put(D.threads, iso && sab ? 'On: this page is cross-origin isolated' : 'Off: this page is not cross-origin isolated', !(iso && sab));
    put(D.sab, sab ? 'Available' : 'Not available', !sab);
    put(D.mem, m ? `${fmt(mb(m.used), 1)} MB used, ${fmt(mb(m.total), 1)} MB held, limit ${fmt(mb(m.limit), 0)} MB (the page's JavaScript memory)` : 'Not reported by this browser (only Chrome and Edge report it)', !m);
    put(D.sound, a ? `${a.state}${a.transport ? ', ' + a.transport : ''}, ${a.rate ? fmt(a.rate) + ' Hz' : ''}${a.muted ? ', muted' : ''}` : 'No sound engine', !a);
    /* the emulator */
    const S = src.H ? src.H.stats : {};
    put(D.sys, src.sysLabel(), false);
    put(D.rate, src.speedText() + (rate != null && playing ? `, ${fmt(rate, 1)} ${n64 ? 'fields' : 'frames'} a second now` : ''), false);
    put(D.frames, fmt(S.frames), false);
    put(D.dropped, `${fmt(S.dropped)} frames`, false);
    put(D.shown, fmt(S.presented), false);
    put(D.under, a ? fmt(a.underruns || 0) : '-', !a);
    /* the core's own */
    const info = Object.assign({}, src.coreLoad() || {}, src.coreInfo() || {}), seen = new Set();
    if (info && typeof info === 'object') {
      let n = 0;
      for (const k of Object.keys(info)) {
        if (n >= 28) break;
        let v = info[k];
        if (Array.isArray(v)) { if (!v.every(e => e == null || typeof e !== 'object')) continue; v = v.join(', '); }
        else if (v == null || typeof v === 'object' || typeof v === 'function') continue;
        if (typeof v === 'number' && !Number.isInteger(v)) v = +v.toFixed(3);
        v = src.clean(String(v).replace(/[A-Za-z0-9+/=_-]{40,}/g, w => w.slice(0, 12) + '...')).slice(0, 120);   // a build id, shortened
        let dd = B.coreRows.get(k);
        if (!dd) { dd = row(B.coreDl, k); B.coreRows.set(k, dd); }
        put(dd, v, false); seen.add(k); n++;
      }
    }
    if (!seen.size) { let dd = B.coreRows.get(''); if (!dd) { dd = row(B.coreDl, 'core'); B.coreRows.set('', dd); } put(dd, 'This core reports nothing of itself', true); seen.add(''); }
    for (const [k, dd] of B.coreRows) if (!seen.has(k)) { const dt = dd.previousSibling; if (dt) dt.remove(); dd.remove(); B.coreRows.delete(k); }
    /* the text, as it was */
    const tx = text();
    if (B.status.textContent !== tx.status) B.status.textContent = tx.status;
    if (B.lines.textContent !== tx.lines) { const L = B.lines; L.textContent = tx.lines; if (B.linesEnd) L.scrollTop = 1e9; }
    /* FULL SCREEN (28 Nov 2026, the owner: the Log shows in full screen too): the drawer lies over the picture as see-through
       glass; the picture is not moved or resized (place() moves the window only outside full screen). */
    B.root.classList.toggle('cwlog-off', !!src.small());
    B.root.classList.toggle('cwlog-glass', !!src.full());
    B.root.classList.toggle('cwlog-aside', !!src.full() && barOpen());
    const top = src.full() ? barBottom() : 0, tv = top > 0 ? top + 'px' : '';
    if (B.root.style.top !== tv) B.root.style.top = tv;
  }
  function paint() {
    phonePaint();
    if (!open) return;
    if (src.small()) { if (built) { built.root.classList.add('cwlog-off'); unplace(); } stopLoops(); return; }
    if (!built) build();
    startLoops();
    measure();
    place();
    paintDesk();
  }

  /* ------------------------------------------------------------ open and close */
  function toggle(force) {
    const on = force === true ? true : force === false ? false : !open;
    if (on === open) { paint(); return open; }
    open = on;
    const w = src.win();
    try { if (w) w.__cwLogFrame = on ? window.frameElement : null; } catch (_) {}
    if (on) {
      clearInterval(paintT); paintT = setInterval(paint, PAINT_MS);
      if (!src.small()) { if (!built) build(); askGpu(); void built.root.offsetWidth; built.root.classList.remove('cwlog-off'); built.root.classList.add('open'); }
      paint();
    } else {
      clearInterval(paintT); paintT = 0;
      stopLoops();
      if (built) built.root.classList.remove('open');
      unplace();
      layer.hidden = true;
    }
    src.onState(open);
    return open;
  }
  /* A play window that reloads this page (a version picked in the drawer) keeps the Log open; a window closed and
     opened again has a new frame, so it starts closed. */
  function restore() {
    try { const w = src.win(); if (w && w.classList.contains('open') && w.__cwLogFrame && w.__cwLogFrame === window.frameElement) toggle(true); } catch (_) {}
  }
  addEventListener('pagehide', () => { clearInterval(paintT); paintT = 0; teardown(); });
  addEventListener('resize', () => { if (open) requestAnimationFrame(paint); });
  /* A press on the bar (a menu or panel opening or closing) is answered at once, not at the next half-second paint. */
  const soon = () => { if (open) setTimeout(paint, 0); };
  addEventListener('click', soon, true); addEventListener('keydown', soon, true); addEventListener('keyup', soon, true);
  return { toggle, isOpen: () => open, paint, restore, mode: () => (src.small() ? 'phone' : 'desk') };
}
