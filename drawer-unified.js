/*
 * drawer-unified.js -- ONE game drawer for every system (phase 7 of the unified
 * UI work, docs/UNIFIED-BUILD-PLAN.md section 5; design input
 * docs/DRAWER-INVENTORY.md). Written 2026-10-14.
 *
 * The aim, 2026-10-11: "standardise every system's game drawer to the Game Boy
 * drawer's look, with ONE code base. Optional sections shown only when relevant."
 *
 * THE SWITCH. On by default since 2026-10-14; ?drawer=default (or old) on the site's URL
 * turns it off for the tab (sessionStorage 'cw.drawer.flag'), ?drawer=unified back on. With it
 * off, nothing here runs and every old builder in index.html (openDevice,
 * openGBDevice, openNESDevice, openAtariDevice, openPMDevice) is untouched.
 * With it on, those five names are wrapped (they are global function
 * declarations, so every caller, inline onclick or internal, reaches the
 * wrapper), and every drawer is built by build() below.
 *
 * ONE SHAPE (the Game Boy drawer's), top to bottom:
 *   header       system or series name, a dot, the release month and year
 *   tabs         the title, Hardware, then Emulation when the system has it
 *   hero         the console (or the unit's photograph), desktop only
 *   strip        the old image viewer's thumbnails, every size: 2D box art, 3D box art, photos
 *                and stills, the manual; each opens the old lightbox (D-pad, A, B on a TV)
 *   pills        series (always a link to that shelf on Media), model, genre, date, Play, Manual
 *   title row    the name, then the Game & Watch edition picker and rarity badge where they apply
 *   game details gamemeta.js's block (descriptions, publisher, ratings, the review score)
 *   body         About / Overview / Gameplay / Legacy / Additional Info / From the Promo / Releases, each only when held
 *   sidebar      Variants (variants.js), Facts (game rows first, then the machine's),
 *                My games (mygames.js, 21 Nov 2026: play time over every version and device, status,
 *                completion, favourite, rating, lengths, playthroughs, the diary; Play time without it),
 *                Achievements (retroachievements.js, 21 Nov 2026: read only, when connected and the game has a set),
 *                Built-in Games, the status panel (the green panel, always last)
 * PER-SYSTEM DIFFERENCES ARE DATA ONLY: the PROFILES table and profileOf().
 *
 * DESIGN DECISIONS IT CARRIES:
 *   - narrow screens (1400 px and under): no console picture (no hero, no inline live
 *     demo, no stage); the picture strip still shows, as one compact row on a phone;
 *   - the drawer always opens at the top (openOverlay's gnwDrawerToTop, and again here);
 *   - the version menu's Translations, Hacks and Other copies submenus, 50 at a
 *     time (variants.js), drivable by D-pad, A, B and a remote: B in an open
 *     submenu closes that submenu first (the keydown below);
 *   - review score "4.5/5 (N ratings)", linked, after the age rating (gamemeta.js);
 *   - one shell colour per game per load: the tile's (CwUnifiedHost.shellFor);
 *   - Enter, OK and A act once per press (keys.js, site-wide);
 *   - Play closes the drawer before the game opens (each system's launcher);
 *   - sound starts from the drawer's Play press: the shared AudioContext is woken
 *     inside that press when the play host's audio engine is on the page.
 *
 * WHAT A GAME DOES NOT KNOW IS LEFT OUT, NOT DASHED. Developer, Genre and Players
 * are written as "-" placeholders so gamemeta.js fills them from the built-in
 * metadata (its fillPlaceholders, which then keeps them out of its own block);
 * once its lookup has answered, any placeholder still empty is hidden.
 *
 * SOUND: none of its own; a drawer is silent (the sound rule).
 */
(function () {
  'use strict';
  if (window.CwDrawer) return;

  const BUILD = '20261121-boxsite';
  /* THE UNIFIED DRAWER IS THE ONLY DRAWER (2026-10-15: no two versions, no URL switch).
     The ?drawer= switch and its sessionStorage key are gone. */
  try { sessionStorage.removeItem('cw.drawer.flag'); } catch (_) {}
  const on = () => true;

  /* ------------------------------------------------------------ helpers */
  /* index.html's top-level const/let names are visible to this classic script by
     name but are not properties of window, so each is read through its own getter. */
  const LEX = {
    formatMonthYear: () => typeof formatMonthYear !== 'undefined' ? formatMonthYear : undefined,
    formatDateFull: () => typeof formatDateFull !== 'undefined' ? formatDateFull : undefined,
    seriesById: () => typeof seriesById !== 'undefined' ? seriesById : undefined,
    ALL_DEVICES: () => typeof ALL_DEVICES !== 'undefined' ? ALL_DEVICES : undefined,
    GENRES: () => typeof GENRES !== 'undefined' ? GENRES : undefined,
    CUSTOM_RELEASED: () => typeof CUSTOM_RELEASED !== 'undefined' ? CUSTOM_RELEASED : undefined,
    NES_CONSOLE_LABEL: () => typeof NES_CONSOLE_LABEL !== 'undefined' ? NES_CONSOLE_LABEL : undefined,
    ATARI_SYSTEMS: () => typeof ATARI_SYSTEMS !== 'undefined' ? ATARI_SYSTEMS : undefined,
    GNW_EMULATED_GAMES: () => typeof GNW_EMULATED_GAMES !== 'undefined' ? GNW_EMULATED_GAMES : undefined,
    TFT_TWIN_UNITS: () => typeof TFT_TWIN_UNITS !== 'undefined' ? TFT_TWIN_UNITS : undefined,
    TJ_ID: () => typeof TJ_ID !== 'undefined' ? TJ_ID : undefined,
    STATIC_PREVIEW_IDS: () => typeof STATIC_PREVIEW_IDS !== 'undefined' ? STATIC_PREVIEW_IDS : undefined,
    GAME_SLUGS: () => typeof GAME_SLUGS !== 'undefined' ? GAME_SLUGS : undefined,
    BROKEN_IMG_KEYS: () => typeof BROKEN_IMG_KEYS !== 'undefined' ? BROKEN_IMG_KEYS : undefined,
    _imgArchivePending: () => typeof _imgArchivePending !== 'undefined' ? _imgArchivePending : undefined,
    BOX_ART_IMAGES: () => typeof BOX_ART_IMAGES !== 'undefined' ? BOX_ART_IMAGES : undefined,
    MANUAL_BOOKLETS: () => typeof MANUAL_BOOKLETS !== 'undefined' ? MANUAL_BOOKLETS : undefined,
    MANUALS: () => typeof MANUALS !== 'undefined' ? MANUALS : undefined,
    GBC_SHELLS: () => typeof GBC_SHELLS !== 'undefined' ? GBC_SHELLS : undefined,
    _pmFileAvailable: () => typeof _pmFileAvailable !== 'undefined' ? _pmFileAvailable : undefined,
  };
  const g = name => { try { if (LEX[name]) return LEX[name](); return window[name]; } catch (_) { return undefined; } };
  const fn = name => { const f = g(name); return typeof f === 'function' ? f : null; };
  const call = (name, ...a) => { const f = fn(name); try { return f ? f(...a) : undefined; } catch (e) { console.warn('[drawer] ' + name + ' failed', e); return undefined; } };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const attr = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
  const unknown = v => v == null || v === '' || v === '\u2014' || v === '-' || (Array.isArray(v) && !v.length);
  const PH = '-';   // the placeholder gamemeta.js recognises (its DASH accepts a hyphen)
  const monthYear = s => { const f = g('formatMonthYear'); const v = s && f ? f(s) : ''; return unknown(v) ? '' : v; };
  const narrow = () => window.matchMedia('(max-width: 1400px)').matches;

  const RESUME_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M10 9l5 3-5 3z"/></svg>';
  const PLAY_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="11" x2="10" y2="11"/><line x1="8" y1="9" x2="8" y2="13"/><line x1="15" y1="12" x2="15.01" y2="12"/><line x1="18" y1="10" x2="18.01" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258C21.166 6.83 19.51 5 17.32 5z"/></svg>';
  /* The open book (2026-10-17), the same shape as the tiles' badge (manual_booklet.js CW_OPEN_BOOK_SVG). */
  const BOOK_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2z"/><path d="M22 4.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7z"/></svg>';

  /* ------------------------------------------------------------ the data: one row per system */
  /* kind     'cart' a cartridge (or disk) the visitor supplies or the catalogue holds;
              'unit' a Game & Watch family unit (G&W, the colour twins, Tetris Jr.)
     fit      hero sizing: portrait cut-outs by height, landscape photographs contained
     emu      the Emulation tab's builder, or none
     machine  the machine's own Facts rows, after the game's */
  const PROFILES = {
    gb: {
      kind: 'cart', fit: 'auto 88%', system: d => d.sgb ? 'SUPER GAME BOY' : d.system === 'gbc' ? 'GAME BOY COLOR' : 'GAME BOY',
      playable: d => !!call('gbPlayable', d), play: 'openGbPlay', playTitle: 'Play on the Game Boy emulator',
      emu: d => d.system === 'gbc' ? call('gbcEmulationTabHTML', d) : call('gbEmulationTabHTML', d),
      machine: d => ({ Cartridge: d.cartridge, Features: (d.features && d.features.length) ? d.features.join(', ') : null }),
      regions: 'gbRegionsHTML', shell: 'gb',
    },
    nes: {
      kind: 'cart', fit: 'contain', system: d => ({ nes: 'NES', famicom: 'FAMICOM', fds: 'FAMICOM DISK SYSTEM' })[d.nesConsole || 'nes'] || 'NES',
      playable: d => !!call('nesPlayable', d), play: 'openNesPlay', playTitle: 'Play on the NES emulator',
      emu: d => (call('nesEmulationTabHTML', d) || '') + (call('nesBuildSpecEmulationTabHTML', d) || ''),
      machine: d => {
        const L = g('NES_CONSOLE_LABEL') || {};
        const disk = d.nesConsole === 'fds';
        const mapper = (d.mapper !== null && d.mapper !== undefined) ? (d.mapperName ? d.mapper + ' (' + d.mapperName + ')' : String(d.mapper)) : null;
        const o = { Console: L[d.nesConsole || 'nes'] };
        if (disk) o.Disk = d.cartridge; else { o.Cartridge = d.cartridge; o.Mapper = mapper; }
        o['Controller ports'] = 'Up to 2: both controller ports are wired';
        o.File = d.fullName;
        return o;
      },
      present: d => d.nesConsole === 'fds' ? 'DISK PRESENT' : 'CARTRIDGE PRESENT',
    },
    atari: {
      kind: 'cart', fit: 'contain', system: d => d.n64Disk ? 'NINTENDO 64DD' : (atariOf(d).label || 'ATARI').toUpperCase(),   // a 64DD disk (26 Nov 2026)
      playable: d => !!call('atariPlayable', d), play: 'openAtariPlay', playTitle: d => 'Play on the ' + (atariOf(d).label || 'Atari') + ' emulator',
      /* The Atari build guides (2026-10-18: "put the Atari emulation pages on the site"):
         atari*-emulation-tab.js, generated from the Atari emulation documents. */
      /* A system whose Emulation tab is switched off for now (index.html ATARI_SYSTEMS emulationTab: false, the
         Nintendo 64 from 23 Nov 2026) has no tab: '' leaves out its button and its content. */
      emu: d => (window.cwEmulationTabShown && !window.cwEmulationTabShown(d.catalogue) ? '' : atariOf(d).family === 'n64' ? call('n64EmulationTabHTML', d) : atariOf(d).family === 'snes' ? call('snesEmulationTabHTML', d) : atariOf(d).family === 'sega8' ? call('sega8EmulationTabHTML', d) : call('atariEmulationTabHTML', d)),   // the Sega 8-bit guide (20 Nov 2026); the Nintendo 64 tab (22 Nov 2026, n64-emulation-tab.js)
      machine: d => (d.builtIn   /* a game built into the console's start-up firmware (21 Nov 2026): no cartridge */
        ? { Machine: d.builtIn.console, Cartridge: 'None', 'Start-up firmware': d.bytes ? d.bytes.toLocaleString('en-AU') + ' bytes' : 'Yes',
            'Controller ports': atariOf(d).players, File: d.fullName }
        : d.n64Disk   /* a 64DD disk (26 Nov 2026): a disk in the drive, not a cartridge, as the Disk System's */
        ? { Machine: atariOf(d).label + ' with the 64DD disk drive', Disk: d.bytes ? d.bytes.toLocaleString('en-AU') + ' bytes' : '64DD disk',
            'Controller ports': atariOf(d).players, File: d.fullName }
        : { Machine: atariOf(d).label, Cartridge: d.bytes ? d.bytes.toLocaleString('en-AU') + ' bytes, ' + d.cartridge : d.cartridge,
            'Controller ports': atariOf(d).players, File: d.fullName }),
      present: d => (d.builtIn ? 'FIRMWARE PRESENT' : d.n64Disk ? 'DISK PRESENT' : 'CARTRIDGE PRESENT'),
      notYet: d => !!call('atariCartAvailable', d),
    },
    pm: {
      kind: 'cart', fit: 'auto 82%', system: () => 'POK\u00c9MON MINI',
      playable: d => !!call('pmPlayable', d), play: 'openPmPlay', playTitle: 'Play the Pok\u00e9mon mini emulator',
      emu: d => call('pmEmulationTabHTML', d),
      machine: d => ({ Cartridge: d.cartridge, Features: (d.features && d.features.length) ? d.features.join(', ') : null }),
      regions: 'pmRegionsHTML', shell: 'pm', stageNote: true,
    },
    unit: {
      kind: 'unit', fit: null, system: () => 'GAME & WATCH',
      playable: d => unitBuiltIn(d), play: 'openPlay',
      playable2: d => !!((g('GAME_SLUGS') || {})[d.id]),
      playTitle: d => unitBuiltIn(d) ? 'Play the built-in emulator' : 'Play on RetroFab (opens in new tab)',
      emu: d => (fn('gnwChipEmulationTabHTML') && call('gnwChipEmulationTabHTML', d)) || call('emulationTabHTML', d),
      machine: null,
    },
  };
  function atariOf(d) { const A = g('ATARI_SYSTEMS') || {}; return A[d.catalogue] || {}; }
  function unitBuiltIn(d) {
    const E = g('GNW_EMULATED_GAMES') || {}, T = g('TFT_TWIN_UNITS') || {};
    return !!(E[d.id] || T[d.id] || d.id === g('TJ_ID'));
  }
  function profileOf(d) {
    const c = d && d.catalogue;
    if (c === 'game-boy') return PROFILES.gb;
    if (c === 'nes') return PROFILES.nes;
    if (c === 'pokemon-mini') return PROFILES.pm;
    if (c && (g('ATARI_SYSTEMS') || {})[c]) return PROFILES.atari;
    if (!c) return PROFILES.unit;
    return null;   // a catalogue this drawer does not know: the old builder keeps it
  }
  const val = (p, k, d) => typeof p[k] === 'function' ? p[k](d) : p[k];

  /* ------------------------------------------------------------ parts */
  function heroKeyOf(d, p) {
    let k = call('heroImgKey', d) || null;
    // The home consoles' drawer shows the full photograph, the tile the TV with its controller (22 Oct; index.html STAGE_FULL_ART).
    if (k) k = call('stageArtKey', k) || k;
    // One shell colour per game per load: the colour its tile wears (its group's first member).
    try {
      const H = window.CwUnifiedHost;
      if (k && p.shell && H && typeof H.shellFor === 'function') {
        const isShell = p.shell === 'gb' ? (g('GBC_SHELLS') || []).indexOf(k) >= 0 : (k === call('pmConsoleKey', d));
        if (isShell) k = H.shellFor(p.shell, d) || k;
      }
    } catch (_) {}
    return k;
  }
  let _builtSpec = null;
  function heroHTML(d, p, k) {
    _builtSpec = null;
    const missingBox = msg => `<div class="device-modal-img missing"><div style="height:100%;display:flex;align-items:center;justify-content:center;color:#2a3242;letter-spacing:.2em;text-transform:uppercase;font-size:13px;text-align:center;padding:0 24px;">${esc(msg)}</div></div>`;
    if (p.kind === 'unit') {
      const broken = k && g('BROKEN_IMG_KEYS') && g('BROKEN_IMG_KEYS').has(k);
      const src = (k && !broken) ? call('imgSrc', k) : '';
      const missing = !k || broken || (!src && !g('_imgArchivePending'));
      const BA = g('BOX_ART_IMAGES') || {};
      const noBox = call('effectiveViewMode', d) === 'boxart' && !BA[call('_artId', d)];
      if (missing) return missingBox(noBox ? 'Box art not yet added for this device' : 'No image available');
      const keys = call('lightboxKeys', d) || [];
      const idx = Math.max(0, keys.indexOf(k));
      const data = src ? ` data-hero-src="${esc(src)}" data-hero-key="${esc(k)}"` : '';
      return `<div class="device-modal-img"${data} style="${src ? `background-image:url('${attr(src)}')` : ''}" onclick="openLightbox('${attr(d.id)}', ${idx})"></div>`;
    }
    /* IMAGE 1 (21 Nov 2026, the drawer design section 3): the console switched on, the game's tile clip on
       its screen (liveSpec above); the Super Game Boy's television photograph is switched on too, which
       ends the 26 Oct "drawer picture is off" rule. A click opens the viewer at this same picture. */
    const spec = liveSpec(d, p, k);
    _builtSpec = spec;
    if (!spec) return missingBox(d.name);
    return `<div class="device-modal-img ud-live-hero" data-ud-live="${esc(d.id)}" title="Open the pictures">${liveHTML(spec)}</div>`;
  }
  /* ------------------------------------------------------------ the picture strip (2026-10-14)
     "the design of the old image viewer and how the thumbnails show on the drawer": the old
     .gallery-strip / .gallery-thumb and the old lightbox (showLightbox), reused, not redesigned.
     Every drawer, every screen size: the game's 2D box art, its 3D box art, then the photos and
     stills the system has (Game & Watch artwork stills, the colour units' photographs), then the
     manual where there is one. On narrow screens only the big console picture stays hidden.
     COVERS: the same R2 buckets and the same order the Media tiles use (emby.js GB_ART_BASE,
     GBC_ART_BASE, NES_ART_SHELVES, PM_ART_BASE; mirrored here because they are private there),
     then the system's generic cover, as the tiles (13 Nov 2026: no second source; every cover is in
     our own buckets). A picture that does not load is simply not in the strip. */
  const COVERS = {
    gb:  { '2d': 'https://pub-7bac68f21888416fb5ee42bfaf371e77.r2.dev', '3d': 'https://pub-ddda4c6d7b424e05992d8ebc8154278a.r2.dev' },
    gbc: { '2d': 'https://pub-ab3708bbc6714c41a7e8d73418133064.r2.dev', '3d': 'https://pub-eedf2c3c07734780add44aa475a609de.r2.dev' },
    /* The Super Game Boy shelf: no buckets of its own (28 Oct); its covers are the Game Boy / Color ones. */
    nes:     { '2d': 'https://pub-fa0fac80b3c14d358007e922389cdcd0.r2.dev', '3d': '' },
    famicom: { '2d': 'https://pub-ddbcec209bb34b41807958a690510c73.r2.dev', '3d': 'https://pub-ce9818fd0ef2497bae61cbfd113a9c43.r2.dev' },
    fds:     { '2d': 'https://pub-e2f49984356242a2a8d1093ec71767ce.r2.dev', '3d': '' },
    pm:  { '2d': 'https://pub-eee982432b794252aea6267b28610d68.r2.dev', '3d': 'https://pub-b7ce84cc08af4c94a360b8f95ea6c99e.r2.dev' },
    a2600: { '2d': 'https://pub-5a6bb80d82784ad39e3c174bef3c277f.r2.dev' /* atari2600-covers-2d (2026-10-17) */,
             '3d': 'https://pub-667eebbf0bf94d14b005d8f4245ae206.r2.dev' /* atari2600-covers-3d (2026-10-18) */ },
    a5200: { '2d': 'https://pub-c75c6bbea160407d91b051774522eb4c.r2.dev' /* atari5200-covers-2d (2026-10-18) */,
             '3d': 'https://pub-af3e3e656d58465892e228468ebea0ac.r2.dev' /* atari5200-covers-3d */ },
    a7800: { '2d': 'https://pub-0e40e9ded6d040ffb50e8e6c90a7c6f4.r2.dev' /* atari7800-covers-2d (2026-10-18) */,
             '3d': 'https://pub-1879504402bc44fe84720eeb9497317d.r2.dev' /* atari7800-covers-3d */ },
    alynx: { '2d': 'https://pub-6a52666460d64b4a8b732cfc2d1ca0ee.r2.dev' /* atarilynx-covers-2d (2026-10-18) */,
             '3d': 'https://pub-bd2be751db6e4b27a33dfd21fccff2ab.r2.dev' /* atarilynx-covers-3d */ },
    /* The Sega 8-bit family (20 Nov 2026): 2D covers only (no 3D buckets), named like the Atari art by the tile's
       variant-group representative ('<prefix>-x' + 12 hex), the prefix picking the console's bucket. */
    sg1000: { '2d': 'https://pub-172174e21b8847c49b4205c2358adda6.r2.dev' /* sg1000-covers-2d */, '3d': '' },
    sms:    { '2d': 'https://pub-62873088d8c44a32954ea1ec5c2a36d2.r2.dev' /* sms-covers-2d */, '3d': '' },
    gg:     { '2d': 'https://pub-67d416b00308450382d33c630f9b75c1.r2.dev' /* gg-covers-2d */, '3d': '' },
    /* The Nintendo 64 (22 Nov 2026): named by the tile id, as the Sega art; 2D covers only (no 3D bucket). */
    n64:    { '2d': 'https://pub-84001b5c96714c34898dbe219cfe5055.r2.dev' /* n64-covers-2d */, '3d': '' },
    snes:   { '2d': 'https://pub-fb9d36bc6e4444f9a39418933369b83f.r2.dev' /* snes-covers-2d (23 Nov 2026) */, '3d': '' },
    /* The 64DD (26 Nov 2026: its own system on disk and in R2, as the Disk System): a disk's art is in the 64DD's own
       buckets, under the same n64-x names (artBucket below picks them for a disk; N64 cartridges keep n64). */
    n64dd:  { '2d': 'https://pub-48c8443d1dd844279db16c2fae1f52ef.r2.dev' /* 64dd-covers-2d */, '3d': '' },
  };
  /* GAME MAPS (2026-10-23): bucket site-images, maps/<shelf>/<cover key>-map.jpg (Game Boy:
     the cartridge's SHA-1, as its covers). NO LIST: the drawer asks directly; a 404 means no map. */
  const MAPS = 'https://pub-cdfcabf7a7fd40d5a0e9cb551d68599e.r2.dev';
  const GB_SHA1_KEY = 'gnw.gb.cartSha1.v1', GB_MISS_KEY = 'gnw.gb.artMiss.v5';   /* v5 13 Nov 2026: the back-up source's pictures uploaded into gb/gbc; v4 28 Oct: SGB pictures copied into gb/gbc */   // shared with emby.js's tiles (v2/v3 2026-10-21: new covers uploaded)
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const missed = new Set();   // url -> failed this page load
  function probe(url) {
    if (!url) return Promise.resolve(null);
    if (/^data:/.test(url)) return Promise.resolve(url);
    if (missed.has(url)) return Promise.resolve(null);
    return new Promise(res => {
      const im = new Image(); let done = false;
      const end = ok => { if (done) return; done = true; if (!ok) missed.add(url); res(ok ? url : null); };
      im.referrerPolicy = 'no-referrer';
      im.onload = () => end(im.naturalWidth > 0); im.onerror = () => end(false);
      setTimeout(() => end(false), 8000);
      im.src = url;
    });
  }
  async function firstOf(urls) { for (const u of urls) { const ok = await probe(u); if (ok) return ok; } return null; }
  async function gbSha1(d) {
    const map = lsGet(GB_SHA1_KEY);
    const id = d.sgbOf || d.id;   // the Super Game Boy shelf: its Game Boy copy's hash
    if (map[id]) return map[id];
    try {
      const f = fn('_gbFetchCart'); if (!f || !(window.crypto && crypto.subtle)) return null;
      const bytes = await f(String(id).slice(3)); if (!bytes || !bytes.length) return null;
      const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', bytes)), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      map[id] = hex; lsSet(GB_SHA1_KEY, map); return hex;
    } catch (_) { return null; }
  }
  /* CHEATS IN THE DRAWER (2026-10-26: shown like the variants list, COLLAPSED by
     default). The tile's own cheats file (the same key as its clip and covers, so the tile's
     representative version), read through play/host/cheats.mjs. A closed "Cheats (N)" section in the
     sidebar; inside, one closed group per provider, each cheat's name and code. Cheats are switched on
     from the Cheats button while the game plays. CHEAT_SYSTEMS: the consoles whose installed player
     runs cheats (the others join when their cheat build is installed), so the drawer never offers
     what the player cannot run. A 404 shows nothing. */
  const CHEAT_SYSTEMS = new Set(['gnw', 'nes', 'gb', 'atari', 'pm']);   // NES, Game Boy and Atari cheat builds installed 28 Oct 2026; Pokemon mini (our own cheats, served core unchanged) 28 Oct
  const CHEATS_MJS = './play/host/cheats.mjs?v=2.3.1-ddmove';
  async function cheatPlaces(d, p) {
    if (p === PROFILES.gb) {
      const sha = await gbSha1(d); if (!sha) return [];
      const order = (d.series === 'game-boy-color' || d.system === 'gbc') ? ['gbc', 'gb'] : ['gb', 'gbc'];   // sgb-cheats: every file is also in gb/gbc (28 Oct)
      return order.map(bucket => ({ bucket, key: sha }));
    }
    if (p === PROFILES.nes) {
      const key = nesCoverId(d); if (!/^nes-x[0-9a-f]{12}$/.test(key)) return [];
      return (d.system === 'fds' ? ['fds', 'nes', 'famicom'] : ['nes', 'famicom', 'fds']).map(bucket => ({ bucket, key }));
    }
    if (p === PROFILES.atari) {
      const id = atariArtId(d); if (!id) return [];
      const bucket = { a2600: 'atari2600', a5200: 'atari5200', a7800: 'atari7800', alynx: 'atarilynx', sg1000: 'sg1000', sms: 'sms', gg: 'gg', n64: 'n64', snes: 'snes', n64dd: 'n64dd' }[artBucket(d, id)];   // Sega: 20 Nov 2026; n64-cheats: 22 Nov 2026; 64dd-cheats: 26 Nov 2026
      return bucket ? [{ bucket, key: id }] : [];
    }
    if (p.kind === 'unit' && (g('GNW_EMULATED_GAMES') || {})[d.id]) return [{ bucket: 'gnw', key: d.id }];
    if (p === PROFILES.pm) {                       // 28 Oct 2026: the tile's own file, 'pm-x' + 12 hex of its SHA-256
      const files = await call('ensurePmFiles'), b64 = files && files[d.id];
      if (!b64 || !(window.crypto && crypto.subtle)) return [];
      const u8 = call('_pmB64ToU8', b64); if (!u8) return [];
      const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', u8)).subarray(0, 6), b => b.toString(16).padStart(2, '0')).join('');
      return [{ bucket: 'pm', key: 'pm-x' + hex }];
    }
    return [];
  }
  function fillCheats(modal, d, p) {
    const sys = p === PROFILES.gb ? 'gb' : p === PROFILES.nes ? 'nes' : p === PROFILES.atari ? 'atari' : p === PROFILES.pm ? 'pm' : p.kind === 'unit' ? 'gnw' : null;
    if (!sys || !CHEAT_SYSTEMS.has(sys)) return;
    import(CHEATS_MJS).then(M => cheatPlaces(d, p).then(M.findCheats)).then(doc => {
      if (!doc || !Array.isArray(doc.providers) || !modal.isConnected || modal.dataset.udId !== d.id) return;
      const inner = modal.querySelector('.sidebar-inner'); if (!inner || inner.querySelector('.ud-cheats')) return;
      const n = doc.providers.reduce((k, x) => k + (x.cheats || []).length, 0); if (!n) return;
      const code = c => (c.codes || []).map(k => k.s).filter(Boolean).join(' + ');
      const groups = doc.providers.filter(x => (x.cheats || []).length).map(x => `<details class="ud-ch-p"><summary>${esc(x.name)} (${x.cheats.length})</summary><ul>` +
        x.cheats.map(c => `<li><span>${esc(c.name)}</span>${code(c) ? `<small>${esc(code(c))}</small>` : ''}${c.note ? `<small>${esc(c.note)}</small>` : ''}</li>`).join('') + '</ul></details>').join('');
      const credit = (doc.credit || []).map(c => c.text).filter(Boolean).join(' ');
      const s = document.createElement('section');
      s.className = 'sect ud-cheats';
      s.innerHTML = `<details><summary class="sect-h">Cheats (${n})</summary><p class="ud-ch-how">Switch them on from the Cheats button while the game plays. Cheats never count towards play time.</p>${groups}${credit ? `<p class="ud-ch-credit">${esc(credit)}</p>` : ''}</details>`;
      const facts = inner.querySelector('.sect');
      if (facts && facts.nextSibling) inner.insertBefore(s, facts.nextSibling); else inner.appendChild(s);
      if (!document.getElementById('ud-cheats-css')) {
        const st = document.createElement('style'); st.id = 'ud-cheats-css';
        st.textContent = '.ud-cheats summary{cursor:pointer}.ud-cheats>details>summary.sect-h{display:list-item}.ud-ch-p{margin:6px 0 0 4px}.ud-ch-p ul{list-style:none;margin:4px 0 0;padding:0}' +
          '.ud-ch-p li{padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06)}.ud-ch-p li small,.ud-cheats small{display:block;font-size:11px;opacity:.7;overflow-wrap:anywhere}' +
          '.ud-ch-how,.ud-ch-credit{font-size:12px;opacity:.8;margin:6px 0}';
        document.head.appendChild(st);
      }
    }).catch(() => {});
  }
  function nesCoverId(d) {
    try { const r = window.Variants && Variants.repOf('nes', d.id); if (r) return 'nes-x' + String(r).slice(0, 12); } catch (_) {}
    return d.id;
  }
  /* The URLs to try for one cover, in the tiles' order. mode '2d' | '3d'. */
  async function coverUrls(d, p, mode) {
    const src = k => k ? call('imgSrc', k) : '';
    const ba = mode === '2d' ? (g('BOX_ART_IMAGES') || {}) : (LEX_BA3D() || {});
    const own = src(ba[call('_artId', d)]);
    if (p.kind === 'unit') return [own];
    const out = [];
    if (p === PROFILES.pm) {
      const id = d.pmVariantOf || d.id, b = COVERS.pm[mode] + '/' + id + '.png';
      if (mode === '2d') out.push(b, own); else out.push(own, b);
    } else if (p === PROFILES.gb) {
      const sha = await gbSha1(d);
      const shelf = (d.series === 'game-boy-color' || d.system === 'gbc') ? 'gbc' : 'gb';
      /* The Super Game Boy shelf (28 Oct): the cartridge's own Game Boy bucket, then the other one
         (miss key 'alt:<mode>:<SHA1>', as the tiles); the sgb-covers buckets are no longer read. */
      const tries = d.sgb ? [['', COVERS[shelf][mode]], ['alt:', COVERS[shelf === 'gb' ? 'gbc' : 'gb'][mode]]] : [['', COVERS[shelf][mode]]];
      for (const [pre, base] of tries) {
        if (!sha || !base) continue;
        const key = pre + (mode === '2d' ? 'boxart' : 'boxart3d') + ':' + sha;
        if (!lsGet(GB_MISS_KEY)[key]) {
          const u = base + '/' + sha + '.png';
          const ok = await probe(u);
          if (ok) return [ok];
          const m = lsGet(GB_MISS_KEY); m[key] = 1; lsSet(GB_MISS_KEY, m);
        }
      }
    } else if (p === PROFILES.nes) {
      const id = nesCoverId(d), ownShelf = d.nesConsole || 'nes';
      for (const s of [ownShelf, 'nes', 'famicom', 'fds']) { const b = COVERS[s] && COVERS[s][mode]; if (b && !out.includes(b + '/' + id + '.png')) out.push(b + '/' + id + '.png'); }
    } else if (p === PROFILES.atari) {
      const id = atariArtId(d), b = id && COVERS[artBucket(d, id)] && COVERS[artBucket(d, id)][mode];
      if (b) out.push(b + '/' + id + '.png');
    }
    /* THE LAST SOURCE (21 Oct): the system's generic box, generic.png in its 2D bucket, as
       the tiles show it (emby.js paintGenericArt); the strip then always shows what the tile shows.
       No generic 3D box. */
    if (mode === '2d') { const gs = genericShelf(d, p), gb = gs && COVERS[gs] && COVERS[gs]['2d']; if (gb) out.push(gb + '/generic.png'); }
    return out.filter(Boolean);
  }
  function genericShelf(d, p) {
    if (p === PROFILES.pm) return 'pm';
    if (p === PROFILES.gb) return (d.series === 'game-boy-color' || d.system === 'gbc') ? 'gbc' : 'gb';
    if (p === PROFILES.nes) return d.nesConsole || 'nes';
    if (p === PROFILES.atari) { const id = atariArtId(d); return id ? artBucket(d, id) : null; }
    return null;
  }
  function LEX_BA3D() { return typeof BOX_ART_3D_IMAGES !== 'undefined' ? BOX_ART_3D_IMAGES : undefined; }   // eslint-disable-line no-undef

  /* ------------------------------------------------------------ the marquee (2026-10-17)
     "Marquees for games, like the TV shows and movies have." The film's clear logo shows in the
     media player's title overlay (embytitle.js: text first, the logo replaces it once it loads, a
     failure keeps the text); a game's marquee does the same in the drawer's title row. Named by
     the key its 2D cover uses (WASM_Source/cover-art/marquees.py): Game Boy and Color by the
     cartridge's SHA-1, the NES family (NES, Famicom, Disk System, one bucket) by the tile's id.
     NO LIST: the drawer asks <bucket>/<key>.png directly, a 404 leaves the text title and is
     remembered for this page load only (probe's `missed`), so an upload shows on the next load.
     Systems without a bucket yet (Atari, Pokemon mini) ask nothing. */
  const MARQUEE = {
    gb:  'https://pub-0130de099e404a4aacf7fe94c05427a8.r2.dev',   // gb-marquee
    gbc: 'https://pub-d5ebd69e5bd24ee1abcb8a0b13b0b6d1.r2.dev',   // gbc-marquee
    nes: 'https://pub-b5733387d05e4e68851635d3f17925e4.r2.dev',   // nes-marquee (NES, Famicom, Disk System)
    a2600: 'https://pub-55f90e282c424635b6bc5e513ba92b25.r2.dev', // atari2600-marquee (2026-10-17)
    a5200: 'https://pub-45aeb460c42f4714909c889f7d4ac278.r2.dev', // atari5200-marquee (2026-10-18)
    a7800: 'https://pub-fa8459afca964d62bb1a27fdd4c6b864.r2.dev', // atari7800-marquee (2026-10-18)
    alynx: 'https://pub-439768261e8b43949da7b5625ac85a6c.r2.dev', // atarilynx-marquee (2026-10-18)
    sg1000: 'https://pub-8ff4076b965a499380eed679ccab1212.r2.dev', // sg1000-marquee (2026-11-20)
    sms: 'https://pub-d107f63080834f9186894744fce47811.r2.dev',    // sms-marquee (2026-11-20)
    gg: 'https://pub-47024a14b8f2459294088d81666b0df9.r2.dev',     // gg-marquee (2026-11-20)
    n64: 'https://pub-a9ffa893b42944859b07bd2747d85eb0.r2.dev',    // n64-marquee (2026-11-22)
    snes: 'https://pub-f69c69f498794038a9f3fe1a3931dea0.r2.dev',   // snes-marquee (2026-11-23)
    n64dd: 'https://pub-b185642ce5334704bce9242e825c7c0d.r2.dev',  // 64dd-marquee (2026-11-26: the 64DD's disks)
  };
  /* Atari art (atari-art.py) is named by the tile's clip id: the variant group's
     representative (atarivideo.js clipId). The id's prefix (a2600, a5200, a7800, alynx) picks
     the machine's buckets (all four have covers and a marquee since 2026-10-18). */
  /* The Sega 8-bit family (20 Nov 2026) is named the same way: its tables are sg1000, mastersystem, gamegear
     (variants.js), its prefixes sg1000, sms, gg. */
  const SEGA8_TABLE = { sg1000: 'sg1000', sms: 'mastersystem', gg: 'gamegear', n64: 'n64', snes: 'snes' };   // snes: 23 Nov 2026   // the Nintendo 64's table is n64 (22 Nov 2026)
  const artShelf = id => (/^([a-z0-9]+)-x[0-9a-f]{12}$/.exec(id || '') || [])[1] || null;   // the id's prefix: picks the buckets
  /* The buckets for this game (26 Nov 2026): a 64DD disk (index.html n64Disk) keeps its n64-x name but its art is in the
     64DD's own buckets (n64dd), as the Disk System's is in fds; every other game, its id's prefix. */
  const artBucket = (d, id) => { const s = artShelf(id); return s === 'n64' && d && d.n64Disk ? 'n64dd' : s; };
  function atariArtId(d) {
    const own = String(d && d.id || '');
    const seg = /^(sg1000|sms|gg|n64|snes)-x[0-9a-f]{12}$/.exec(own);
    if (seg) {
      try { const r = window.Variants && Variants.repOf(SEGA8_TABLE[seg[1]], own); if (r) return seg[1] + '-x' + String(r).slice(0, 12); } catch (_) {}
      return own;
    }
    if (!/^(a2600|a5200|a7800|alynx)-x[0-9a-f]{12}$/.test(own)) return null;
    try { const c = window.ATARIVIDEO && ATARIVIDEO.clipId ? ATARIVIDEO.clipId(own) : own; return c || own; } catch (_) { return own; }
  }
  async function marqueeUrls(d, p) {
    if (p === PROFILES.gb) {
      const sha = await gbSha1(d); if (!sha) return [];
      const own = (d.series === 'game-boy-color' || d.system === 'gbc') ? 'gbc' : 'gb';
      return [MARQUEE[own], MARQUEE[own === 'gb' ? 'gbc' : 'gb']].map(b => b + '/' + sha + '.png');   // Super Game Boy too (sgb-marquee no longer read, 28 Oct)
    }
    if (p === PROFILES.nes) return [MARQUEE.nes + '/' + nesCoverId(d) + '.png'];
    /* ?v= (28 Oct): the 2600, 5200, 7800 and Lynx marquees were replaced under the same names; the tag keeps a browser from showing a cached old logo. */
    if (p === PROFILES.atari) { const id = atariArtId(d), b = id && MARQUEE[artBucket(d, id)]; return b ? [b + '/' + id + '.png' + (/^a(2600|5200|7800|lynx)-/.test(id) ? '?v=20261028' : '')] : []; }
    return [];
  }
  function fillMarquee(modal, d, p) {
    marqueeUrls(d, p).then(firstOf).then(url => {
      if (!url || !modal.isConnected || modal.dataset.udId !== d.id) return;
      const h = modal.querySelector('.drawer-title-row h2');
      if (!h) return;
      const img = new Image();
      img.className = 'ud-marquee'; img.alt = d.name || ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.onload = () => { if (!h.isConnected || modal.dataset.udId !== d.id) return; h.textContent = ''; h.appendChild(img); h.classList.add('ud-has-marquee'); };
      img.onerror = () => {};   // keep the text title
      img.src = url;
    }).catch(() => {});
  }

  /* ------------------------------------------------------------ IMAGE 1: THE CONSOLE SWITCHED ON (21 Nov 2026)
     The drawer design (section 3): the drawer's pictures start with the console switched on, the game's
     tile clip playing on its screen, muted. It is the big picture on a desktop and the first picture of
     the strip and the viewer everywhere; it opens and zooms with the same one click as box art. Its
     screen is the rectangle the tiles use, read from the one declaration in the screen stylesheets (a
     hidden card with the picture's own marks: data-photo="full" picks the full photographs' blocks), so
     no number is copied here. The clip is exactly the tile's (GBVIDEO.clipUrls, NESVIDEO.urlFor and its
     Disk System start-up clip, ATARIVIDEO.urlFor, SGB.clipUrls), from its start, looped, never trimmed;
     a clip shorter than two minutes holds its last frame until the two-minute mark, as on the tiles.
     ONE clip element for the drawer, carrying none of the tiles' marks, so the tile scripts never count
     or hold it; muted by property and attribute, never routed to sound. No clip (or no clip for this
     system, Pokemon mini): the console switched off, today's picture. Game & Watch units are unchanged. */
  const LIVE = { v: null, id: null, spec: null, where: null, urls: null, seq: 0, relT: 0, missing: new Set() };
  function liveKind(d, p) {
    if (p === PROFILES.gb) return d.sgb ? 'sgb' : 'gb';
    if (p === PROFILES.nes) return 'nes';
    if (p === PROFILES.atari) return 'tv';
    if (p === PROFILES.pm) return 'pm';
    return null;
  }
  let _probeHost = null;
  function probeHost() {
    if (_probeHost && _probeHost.isConnected) return _probeHost;
    const h = document.createElement('div');
    h.setAttribute('aria-hidden', 'true');
    h.style.cssText = 'position:fixed;left:-4000px;top:0;width:1000px;height:1000px;visibility:hidden;pointer-events:none;overflow:hidden';
    document.body.appendChild(h);
    return (_probeHost = h);
  }
  function screenOf(kind, attrs) {
    const host = probeHost();
    try {
      if (kind === 'sgb') {
        host.innerHTML = '<div class="sgb-emu" style="position:absolute;left:0;top:0;width:1000px;height:1000px;transform:none"><div class="sgb-scr"></div></div>';
        const s = host.querySelector('.sgb-scr'), pc = n => (n / 10).toFixed(3) + '%';
        return { l: pc(s.offsetLeft), t: pc(s.offsetTop), w: pc(s.offsetWidth), h: pc(s.offsetHeight), bg: getComputedStyle(s).backgroundColor || '#000', radius: '', z: 1 };
      }
      const el = document.createElement('div');
      el.className = 'device-card';
      Object.keys(attrs).forEach(k => el.setAttribute('data-' + k, attrs[k]));
      host.appendChild(el);
      const cs = getComputedStyle(el), v = n => cs.getPropertyValue(n).trim();
      const pre = kind === 'nes' ? '--nes-scr-' : (kind === 'tv' && v('--at-scr-l')) ? '--at-scr-' : '--gb-scr-';
      const r = { l: v(pre + 'l'), t: v(pre + 't'), w: v(pre + 'w'), h: v(pre + 'h'), bg: v(pre + 'bg') || v('--gb-scr-bg') || '#000', radius: v(pre + 'radius'), z: +(v('--gb-scr-z') || 1) };
      return r.l && r.w && r.h ? r : null;
    } catch (_) { return null; } finally { host.innerHTML = ''; }
  }
  /* The clip's own picture size, for the smooth-when-shrunk drawing (GBVIDEO.fitScale), as the tiles give it. */
  const NAT = { gb: [160, 144], sgb: [256, 224], nes: [256, 240], tv: [320, 228], sega: [256, 218], n64: [320, 237], snes: [256, 224] };   // n64: the N64 clips (22 Nov 2026)
  function liveSpec(d, p, heroKey) {
    const kind = liveKind(d, p);
    if (!kind) return null;
    const art = kind === 'sgb' ? (window.SGB && typeof SGB.drawUrl === 'function' ? SGB.drawUrl() : '') : (heroKey ? call('imgSrc', heroKey) : '');
    if (!art) return null;
    const attrs = {};
    if (kind === 'gb') {
      attrs.system = d.system || 'gb';
      if (/AtomicPurple/i.test(heroKey || '')) attrs.art = 'cgb-atomic';
      else if (/Pokemon.*\.svg$/i.test(heroKey || '')) attrs.art = 'cgb-pokemon';
      else if (heroKey === d.img && d.art) attrs.art = d.art;
    } else if (kind === 'nes') { attrs.photo = 'full'; attrs.system = 'nes'; attrs['nes-console'] = d.nesConsole || 'nes'; }
    else if (kind === 'tv') { attrs.photo = 'full'; attrs.system = d.system || ''; if (d.catalogue === 'atarilynx' && d.lynxTurn) attrs['lynx-turn'] = String(d.lynxTurn); if (d.art) attrs.art = d.art; }   // d.art: the Pikachu Nintendo 64 (22 Nov 2026)
    const sega = kind === 'tv' && /^(sg1000|mastersystem|gamegear)$/.test(d.system || '');
    const scr = kind === 'pm' ? null : screenOf(kind, attrs);
    return { id: d.id, d, p, kind, art, attrs, scr, sega, clips: kind !== 'pm' && !!scr, nat: NAT[sega ? 'sega' : (kind === 'tv' && d.system === 'n64') ? 'n64' : (kind === 'tv' && (d.system === 'snes' || d.system === 'sufami')) ? 'snes' : kind] || [256, 240], fit: kind === 'gb' ? 0.88 : kind === 'pm' ? 0.82 : 1 };
  }
  function liveHTML(spec, extra) {
    const s = spec.scr;
    const rect = s ? `left:${s.l};top:${s.t};width:${s.w};height:${s.h};${s.radius ? 'border-radius:' + s.radius + ';' : ''}` : '';
    return `<div class="cw-live${extra ? ' ' + extra : ''}" data-live-kind="${spec.kind}"${spec.attrs['lynx-turn'] === '1' ? ' data-turn="180"' : ''}>` +
      (s ? `<div class="cw-live-scr" style="${rect}background:${esc(s.bg)}"></div><div class="cw-live-slot${s.z >= 5 ? ' cw-front' : ''}" style="${rect}"></div>` : '') +
      `<img class="cw-live-art" src="${esc(spec.art)}" alt="" draggable="false" decoding="async"></div>`;
  }
  /* Fit a .cw-live box inside its host (contain), its own picture's proportions. */
  function fitLive(host, box, frac) {
    const art = box.querySelector('.cw-live-art');
    const go = () => {
      if (!art.naturalWidth || !host.isConnected) return;
      const W = host.clientWidth, H = host.clientHeight * (frac || 1);
      if (!W || !H) return;
      const a = art.naturalWidth / art.naturalHeight, w = Math.min(W, H * a), h = w / a;
      box.style.width = w.toFixed(1) + 'px'; box.style.height = h.toFixed(1) + 'px';
      box.classList.add('cw-sized');
    };
    if (art.complete) go(); else art.addEventListener('load', go, { once: true });
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(go); ro.observe(host); box.__ro = ro; }
  }
  /* The addresses the tile would play for this game, in its order. */
  function waitVariants() {
    return new Promise(res => {
      const t = setTimeout(done, 20000);
      function done() { clearTimeout(t); window.removeEventListener('gnw-variants', done); res(); }
      window.addEventListener('gnw-variants', done);
    });
  }
  function liveUrls(spec) {
    const d = spec.d;
    if (!spec.clips) return Promise.resolve({ urls: [] });
    if (spec.kind === 'sgb') return (window.SGB && SGB.clipUrls ? SGB.clipUrls(d.id) : Promise.resolve([])).then(urls => ({ urls }));
    if (spec.kind === 'gb') return gbSha1(d).then(sha => (window.GBVIDEO && GBVIDEO.clipUrls ? GBVIDEO.clipUrls(d.id, sha) : [])).then(urls => ({ urls: urls || [] }));
    if (spec.kind === 'nes') {
      const N = window.NESVIDEO; if (!N) return Promise.resolve({ urls: [] });
      const wrap = document.createElement('div');
      wrap.setAttribute('data-nes', d.id); wrap.setAttribute('data-nes-console', d.nesConsole || 'nes');
      const once = () => { const u = N.urlFor(d.id, wrap); return u ? { urls: [u], boot: (N.isFds(wrap) && N.bootUrl) ? N.bootUrl() : null } : null; };
      const now = once();
      if (now || (N.clipId && N.clipId(d.id) !== undefined)) return Promise.resolve(now || { urls: [] });
      return waitVariants().then(() => once() || { urls: [] });
    }
    if (spec.kind === 'tv') {
      const A = window.ATARIVIDEO; if (!A) return Promise.resolve({ urls: [] });
      const once = () => { let u = null; try { u = A.urlFor(d.id); } catch (_) {} return u ? { urls: [u] } : null; };
      const now = once();
      let pending = false; try { pending = A.clipId(d.id) === undefined; } catch (_) {}
      if (now || !pending) return Promise.resolve(now || { urls: [] });
      return waitVariants().then(() => once() || { urls: [] });
    }
    return Promise.resolve({ urls: [] });
  }
  function liveVideo(spec) {
    const v = document.createElement('video');
    v.className = 'cw-live-vid';
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1');
    v.disablePictureInPicture = true; v.preload = 'auto';
    v.addEventListener('volumechange', () => { if (!v.muted) v.muted = true; });
    if (window.GBVIDEO && GBVIDEO.fitScale) { try { GBVIDEO.fitScale(v, spec.nat[0], spec.nat[1]); } catch (_) {} }
    return v;
  }
  function slotOf(where) {
    if (where === 'viewer') return document.querySelector('#lightbox-overlay .lb-live-host .cw-live-slot');
    return document.querySelector('#device-modal .ud-live-hero .cw-live-slot');
  }
  function playV(v) { try { const r = v.play(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
  /* Start (or move) the drawer's clip into the hero or the viewer. */
  function liveTo(where) {
    const spec = LIVE.spec;
    if (!spec || !spec.clips || LIVE.missing.has(spec.id)) return;
    const slot = slotOf(where);
    if (!slot) return;
    clearTimeout(LIVE.relT);
    LIVE.where = where;
    if (LIVE.id === spec.id && (LIVE.v || LIVE.pending)) {
      if (LIVE.v) {
        if (LIVE.v.parentNode !== slot) slot.appendChild(LIVE.v);
        if (LIVE.v._shown) slot.classList.add('on');
        if (!document.hidden) playV(LIVE.v);
      }
      return;
    }
    liveRelease();
    const seq = ++LIVE.seq, id = spec.id;
    LIVE.id = id; LIVE.where = where; LIVE.pending = true;
    liveUrls(spec).then(r => {
      if (seq !== LIVE.seq || !LIVE.spec || LIVE.spec.id !== id) return;
      LIVE.pending = false;
      const urls = (r && r.urls || []).slice();
      if (!urls.length) { LIVE.missing.add(id); return; }
      const v = liveVideo(spec);
      LIVE.v = v; LIVE.urls = urls;
      let t0 = 0, hold = 0, boot = r.boot || null, inBoot = !!boot, gi = 0;
      const short = () => isFinite(v.duration) && v.duration < 119;
      const shown = () => { if (LIVE.v !== v) return; v._shown = true; if (v.parentNode && v.parentNode.classList) v.parentNode.classList.add('on'); };
      const paint = () => { if (typeof v.requestVideoFrameCallback === 'function') v.requestVideoFrameCallback(shown); else v.addEventListener('loadeddata', shown, { once: true }); };
      const startGame = () => { inBoot = false; v.loop = true; v.src = urls[gi]; paint(); playV(v); };
      v.addEventListener('loadedmetadata', () => { if (inBoot) { v.loop = false; return; } if (short()) v.loop = false; });
      v.addEventListener('playing', () => { if (!t0) t0 = Date.now(); });
      v.addEventListener('ended', () => {
        if (inBoot) { startGame(); return; }
        clearTimeout(hold);
        const again = () => { if (LIVE.v !== v) return; t0 = Date.now(); if (boot) { inBoot = true; v.loop = false; v.src = boot; playV(v); } else { try { v.currentTime = 0; } catch (_) {} playV(v); } };
        if (!short()) { again(); return; }
        hold = setTimeout(again, Math.max(0, 120000 - (Date.now() - (t0 || Date.now()))));
      });
      v._hold = () => clearTimeout(hold);
      v.addEventListener('error', () => {
        if (LIVE.v !== v) return;
        if (inBoot) { boot = null; startGame(); return; }   // no start-up clip for this firmware: the game alone
        gi++;
        if (gi < urls.length) { v.src = urls[gi]; paint(); playV(v); return; }
        LIVE.missing.add(id); liveRelease();             // no clip: the console switched off
      });
      const s = slotOf(LIVE.where);
      if (s) s.appendChild(v);
      v.src = inBoot ? boot : urls[0];
      if (inBoot) v.loop = false;
      paint();
      if (!document.hidden && s) playV(v);
    }).catch(() => { LIVE.pending = false; });
  }
  function livePause() { if (LIVE.v) { try { LIVE.v.pause(); } catch (_) {} } }
  function liveRelease() {
    clearTimeout(LIVE.relT);
    const v = LIVE.v;
    LIVE.v = null; LIVE.urls = null; LIVE.where = null; LIVE.pending = false; LIVE.id = null; LIVE.seq++;
    if (!v) return;
    try { if (v._hold) v._hold(); v.pause(); v.removeAttribute('src'); v.load(); } catch (_) {}
    const s = v.parentNode; if (s && s.classList) s.classList.remove('on');
    try { v.remove(); } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => {
    const v = LIVE.v; if (!v) return;
    if (document.hidden) livePause();
    else if (LIVE.where === 'hero' || (LIVE.where === 'viewer' && viewerOnLive())) playV(v);
  });
  /* The drawer closing: the clip plays on through the slide-out, then is released (as the slide-in's
     emulator was); another game's drawer releases it at once. */
  function watchDrawerClose() {
    const dov = document.getElementById('device-overlay');
    if (!dov || dov.__udLive) return;
    dov.__udLive = true;
    new MutationObserver(() => {
      if (dov.classList.contains('open') || !(LIVE.v || LIVE.pending)) return;
      const id = LIVE.id;
      const out = (parseFloat(getComputedStyle(dov).getPropertyValue('--drawer-out')) || 1.4) * 1000 + 300;
      clearTimeout(LIVE.relT);
      LIVE.relT = setTimeout(() => { if (!dov.classList.contains('open') && LIVE.id === id) { liveRelease(); LIVE.spec = null; } }, out);
    }).observe(dov, { attributes: true, attributeFilter: ['class'] });
  }

  /* ------------------------------------------------------------ the viewer's image 1 */
  function lbState() { try { return typeof lightboxState !== 'undefined' ? lightboxState : null; } catch (_) { return null; } }   // eslint-disable-line no-undef
  function viewerOnLive() {
    const ov = document.getElementById('lightbox-overlay'), st = lbState();
    const m = st && st.meta && st.meta[st.idx];
    return !!(ov && ov.classList.contains('open') && m && m.live && LIVE.spec && m.live === LIVE.spec.id);
  }
  /* Called by index.html whenever the viewer's picture, size or zoom changes (window.cwLightboxLive). */
  function viewerSync() {
    const ov = document.getElementById('lightbox-overlay'), st = lbState();
    if (!ov) return;
    const wrap = ov.querySelector('.lb-stage-wrap'), img = document.getElementById('lightbox-img');
    const m = st && st.meta && st.meta[st.idx];
    let host = wrap && wrap.querySelector(':scope > .lb-live-host');
    const on = !!(m && m.live && LIVE.spec && m.live === LIVE.spec.id && wrap && img);
    if (!on) {
      if (host) host.remove();
      ov.classList.remove('lb-live-on');
      if (LIVE.where === 'viewer') livePause();
      return;
    }
    if (!host || host.dataset.live !== LIVE.spec.id) {
      if (host) host.remove();
      host = document.createElement('div');
      host.className = 'lb-live-host'; host.dataset.live = LIVE.spec.id; host.setAttribute('aria-hidden', 'true');
      host.innerHTML = liveHTML(LIVE.spec);
      wrap.appendChild(host);
    }
    ov.classList.add('lb-live-on');
    const box = host.firstElementChild;
    if (ov.classList.contains('zoomed')) {
      const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1, W = window.innerWidth, H = window.innerHeight;
      const s = Math.min(W / nw, H / nh), w = nw * s, h = nh * s;
      host.style.cssText = `left:${((W - w) / 2).toFixed(1)}px;top:${((H - h) / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`;
    } else host.style.cssText = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px`;
    box.style.width = '100%'; box.style.height = '100%'; box.classList.add('cw-sized');
    liveTo('viewer');
  }
  document.addEventListener('load', e => { if (e.target && e.target.id === 'lightbox-img') viewerSync(); }, true);
  const BACKS_LB = new Set(['Escape', 'Esc', 'Backspace', 'GoBack', 'BrowserBack', 'XF86Back']);
  function watchViewer() {
    const ov = document.getElementById('lightbox-overlay');
    if (!ov || ov.__udLive) return;
    ov.__udLive = true;
    let was = ov.classList.contains('open');
    new MutationObserver(() => {
      const now = ov.classList.contains('open');
      if (now && !was) setTimeout(viewerSync, 0);
      if (!now && was) {
        const host = ov.querySelector('.lb-live-host'); if (host) host.remove();
        ov.classList.remove('lb-live-on');
        const dov = document.getElementById('device-overlay');
        if ((LIVE.v || LIVE.pending) && dov && dov.classList.contains('open') && slotOf('hero') && !narrow()) liveTo('hero');
        else liveRelease();
      }
      was = now;
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    /* Enter or OK on the picture zooms (the picture takes focus, with the site's focus ring); Back or
       Escape leaves zoom before closing; a sideways swipe moves, by the Home banner's rule. */
    const img = document.getElementById('lightbox-img');
    if (img && !img.hasAttribute('tabindex')) {
      img.setAttribute('tabindex', '0'); img.setAttribute('role', 'button'); img.setAttribute('aria-label', 'Zoom the picture');
      img.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) call('toggleLightboxZoom', e);
      });
    }
    const wrap = ov.querySelector('.lb-stage-wrap');
    if (wrap && !wrap.__udSwipe) {
      wrap.__udSwipe = true;
      let sx = 0, sy = 0, tr = false;
      wrap.addEventListener('touchstart', e => { if (e.touches.length !== 1) { tr = false; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; tr = true; }, { passive: true });
      wrap.addEventListener('touchend', e => {
        if (!tr) return; tr = false;
        const t = e.changedTouches && e.changedTouches[0]; if (!t) return;
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        const st = lbState(); if (!st || !st.keys || st.keys.length < 2) return;
        call('lightboxNav', dx < 0 ? 1 : -1);
      }, { passive: true });
    }
  }
  window.addEventListener('keydown', e => {
    if (!(BACKS_LB.has(e.key) || e.keyCode === 10009 || e.keyCode === 461)) return;
    const ov = document.getElementById('lightbox-overlay');
    if (!ov || !ov.classList.contains('open') || !ov.classList.contains('zoomed')) return;
    if (e.key === 'Backspace' && document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) call('toggleLightboxZoom', e);
  }, true);
  /* The big picture opens the viewer at image 1 of the strip's own list. */
  function heroOpen(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const modal = document.getElementById('device-modal'), strip = modal && modal.querySelector('[data-ud-strip]');
    let list = (strip && strip.__ud) || [];
    if (!list.some(x => x.live) && LIVE.spec) list = [{ slot: -1, url: LIVE.spec.art, label: 'Console', live: LIVE.spec.id, contain: true }].concat(list);
    const pics = list.filter(x => !x.manual);
    if (!pics.length) return;
    call('showLightbox', pics.map(x => x.url), 0, pics.map(metaOf));
  }
  const metaOf = x => (x.generic ? { shelf: x.gshelf, id: x.gid } : x.live ? { live: x.live } : null);

  /* ------------------------------------------------------------ the case beside the drawer (21 Nov 2026)
     Every game but a Game & Watch unit: its box in 3D (case3d.js), the front its 2D cover in the strip's
     order (ending with the system's generic box and its type word), the spine its picture from the
     system's spine bucket, named like its covers (no list: a 404 falls back), else drawn from the cover
     and the title. */
  const SPINE_BUCKETS = {
    gb: 'https://pub-b691726dbc724cedb7dbed5a3abefbc6.r2.dev',      // gb-covers-spine
    gbc: 'https://pub-75f930015a9d4b6db612821554522c94.r2.dev',     // gbc-covers-spine
    nes: 'https://pub-5510f48daff34a15966cd8d28e01c3e3.r2.dev',     // nes-covers-spine
    famicom: 'https://pub-b3d54e8e26b64e5b827693db8853692e.r2.dev', // famicom-covers-spine
    fds: 'https://pub-28d4f99b3d40438e8d6b1532b04fa18b.r2.dev',     // fds-covers-spine
    a2600: 'https://pub-d9fdc004bc434a60bc5a68ba4ed277bb.r2.dev',   // atari2600-covers-spine
    a5200: 'https://pub-eace320b87da403d81219a6f210e367c.r2.dev',   // atari5200-covers-spine
    a7800: 'https://pub-cf71a5561b12496790405e4201aa1eee.r2.dev',   // atari7800-covers-spine
    alynx: 'https://pub-57768826ed454ca2916d3fb00a129247.r2.dev',   // atarilynx-covers-spine
    pm: 'https://pub-a549cc690be941219933cc4ae1e87613.r2.dev',      // pm-covers-spine
    sg1000: 'https://pub-0606e2156d264b7980b69f639c587afc.r2.dev',  // sg1000-covers-spine
    sms: 'https://pub-257576469bcc417a88cb4733fdfab9b9.r2.dev',     // sms-covers-spine
    gg: 'https://pub-ec8fd806c23d4ffa8f5deb8612cdbf5f.r2.dev',      // gg-covers-spine
    n64: 'https://pub-ee58826d4efe4327b1071cd878b7a97c.r2.dev',     // n64-covers-spine (22 Nov 2026)
    snes: 'https://pub-bfd5b0e0df6b47c8afacb7387a15d3b2.r2.dev',    // snes-covers-spine (23 Nov 2026)
    n64dd: 'https://pub-a7f40a791b9a43ac8bfb25fd2f0c51a8.r2.dev',   // 64dd-covers-spine (26 Nov 2026: the 64DD's disks)
  };
  async function spineUrls(d, p) {
    if (p === PROFILES.gb) {
      const sha = await gbSha1(d); if (!sha) return [];
      const shelf = (d.series === 'game-boy-color' || d.system === 'gbc') ? 'gbc' : 'gb';
      return [SPINE_BUCKETS[shelf], SPINE_BUCKETS[shelf === 'gb' ? 'gbc' : 'gb']].map(b => b + '/' + sha + '.png');
    }
    if (p === PROFILES.nes) {
      const id = nesCoverId(d), own = d.nesConsole || 'nes', out = [];
      for (const s of [own, 'nes', 'famicom', 'fds']) { const u = SPINE_BUCKETS[s] && SPINE_BUCKETS[s] + '/' + id + '.png'; if (u && !out.includes(u)) out.push(u); }
      return out;
    }
    if (p === PROFILES.atari) { const id = atariArtId(d), b = id && SPINE_BUCKETS[artBucket(d, id)]; return b ? [b + '/' + id + '.png'] : []; }
    if (p === PROFILES.pm) return [SPINE_BUCKETS.pm + '/' + (d.pmVariantOf || d.id) + '.png'];
    return [];
  }
  /* The case's front and spine addresses for the last few games, kept with their answers once they arrive, so a drawer
     opened after its tile was hovered or clicked hands the case its pictures at once (22 Nov 2026). */
  const _artMemo = new Map();   // id -> { front: Promise, frontV, spines: Promise, spinesV, done }
  function artFor(d, p) {
    let m = _artMemo.get(d.id);
    if (m) { _artMemo.delete(d.id); _artMemo.set(d.id, m); return m; }
    m = {};
    m.front = coverUrls(d, p, '2d').then(firstOf).catch(() => null)
      .then(url => (url ? { url, generic: /\/generic\.png$/.test(url) ? { shelf: genericShelf(d, p), id: d.id } : null } : null));
    m.spines = spineUrls(d, p).catch(() => []);
    m.front.then(v => { m.frontV = v; m.frontDone = true; });
    m.spines.then(v => { m.spinesV = v; m.spinesDone = true; });
    _artMemo.set(d.id, m);
    while (_artMemo.size > 12) _artMemo.delete(_artMemo.keys().next().value);
    return m;
  }
  function frontCover(d, p) { return artFor(d, p).front.then(v => (v ? v.url : null)); }
  /* THE BOX FOLLOWS THE COVER SHOWN (21 Nov 2026). Covers, spines and clips are the variant group's
     representative's, so its console (NES / Famicom / Disk System) and its region (a Japanese box or a western
     one) choose the box too: the Japanese version of a game whose tile is the US release shows the US box. */
  function shownDevice(d, p) {
    const V = window.Variants;
    /* the group's representative file (the table's R row), when it is in the library */
    let rep = null;
    try { if (V && typeof V.members === 'function') rep = (V.members(d) || []).find(x => { const e = V.info(x); return e && String(e.flags || '').indexOf('R') >= 0; }) || null; } catch (_) { rep = null; }
    if (rep && rep.catalogue === d.catalogue) return rep;
    /* not in the library: its region and shelf from the table, under the key its cover is named by */
    try {
      let rid = null, shelf = null;
      if (p === PROFILES.nes) { rid = nesCoverId(d); const r = V && V.repRow ? V.repRow('nes', d.id) : null; shelf = r && r.shelf; }
      else if (p === PROFILES.atari) rid = atariArtId(d);
      else if (p === PROFILES.gb && V && V.repOf) { const r = V.repOf('gb', d.sgbOf || d.id); if (r) rid = 'gb-x' + String(r).slice(0, 12); }
      if (!rid || rid === d.id || !V || typeof V.regionOf !== 'function') return d;
      const words = V.regionOf({ id: rid, catalogue: d.catalogue });
      if (!words || !words.length) return d;
      const nice = w => ({ japan: 'Japan', korea: 'Korea' })[w] || w;
      return Object.assign({}, d, { id: rid, fullName: '', name: d.name, regions: words.map(w => ({ region: nice(w) })),
        nesConsole: (shelf === 'famicom' || shelf === 'fds' || shelf === 'nes') ? shelf : d.nesConsole });
    } catch (_) { return d; }
  }
  function caseIntent(el) {
    if (!window.CwCase || !CwCase.wanted() || narrow()) return;
    const id = el && el.getAttribute('data-id'); if (!id) return;
    const d = (g('ALL_DEVICES') || []).find(x => x.id === id), p = d && profileOf(d);
    if (!p || p.kind === 'unit') return;
    const m = artFor(d, p);
    CwCase.prefetch({ front: m.front, spines: m.spines });
  }
  let _intentT = 0, _intentEl = null;
  document.addEventListener('pointerover', e => {
    const el = e.target && e.target.closest && e.target.closest('.device-card[data-id]');
    if (!el || el === _intentEl || el.closest('#device-stage')) return;
    _intentEl = el; clearTimeout(_intentT);
    _intentT = setTimeout(() => { if (_intentEl === el) caseIntent(el); }, 140);   // resting on it, not passing over
  }, { passive: true });
  document.addEventListener('focusin', e => { const el = e.target && e.target.closest && e.target.closest('.device-card[data-id]'); if (el && !el.closest('#device-stage')) caseIntent(el); });
  document.addEventListener('click', e => { const el = e.target && e.target.closest && e.target.closest('.device-card[data-id]'); if (el && !el.closest('#device-stage')) caseIntent(el); }, true);   // before the drawer builds
  function showCase(d, p) {
    const st = document.getElementById('device-stage');
    if (!st || !window.CwCase) return false;
    const m = artFor(d, p);
    const key = p === PROFILES.atari ? atariArtId(d) : p === PROFILES.nes ? nesCoverId(d) : p === PROFILES.pm ? (d.pmVariantOf || d.id) : d.id;
    CwCase.showGame(st, shownDevice(d, p), { title: d.name || '', key, front: m.front, spines: m.spines,
      frontNow: m.frontDone ? m.frontV : null, spinesNow: m.spinesDone ? m.spinesV : null, spineFill: (p === PROFILES.nes && d.nesConsole === 'fds') ? '#e8ecee' : null,
      onClose: () => call('closeOverlay', 'device-overlay') });
    return true;
  }

  function stripShell(color) { return `<div class="gallery-strip ud-gallery" data-ud-strip style="--c:${color}" hidden></div>`; }
  function fillStrip(modal, d, p) {
    const strip = modal.querySelector('[data-ud-strip]');
    if (!strip) return;
    const items = [];   // { slot, url, label, manual }
    const paint = () => {
      if (!strip.isConnected || modal.dataset.udId !== d.id) return;
      items.sort((a, b) => a.slot - b.slot);
      const seen = new Set(), list = items.filter(it => !seen.has(it.url) && seen.add(it.url));
      const had = strip.contains(document.activeElement) ? +document.activeElement.dataset.udI : -1;
      strip.innerHTML = list.map((it, i) =>
        `<button type="button" class="gallery-thumb ud-thumb${it.contain ? ' ud-contain' : ''}" data-ud-i="${i}" style="background-image:url('${attr(it.url)}')" aria-label="${esc(it.label)}, ${i + 1} of ${list.length}" title="${esc(it.label)}"><span class="thumb-idx">${i + 1}</span>${it.mark ? '<span class="ud-live-mark" aria-hidden="true">Live</span>' : ''}</button>`).join('');
      strip.hidden = !list.length;
      strip.__ud = list;
      if (had >= 0) { const b = strip.querySelector('[data-ud-i="' + Math.min(had, list.length - 1) + '"]'); if (b) b.focus({ preventScroll: true }); }
      // the type word on a generic box (21 Oct), as the tile draws it
      list.forEach((it, i) => {
        if (!it.generic || typeof window.cwGenericLabel !== 'function') return;
        const b = strip.querySelector('[data-ud-i="' + i + '"]');
        if (b) requestAnimationFrame(() => { if (strip.__ud !== list || !b.isConnected) return; try { window.cwGenericLabel(b, genericShelf(d, p), d.id, 0); } catch (_) {} });   // a later paint renumbers the buttons: the word goes only on this paint's box (23 Nov 2026)
      });
    };
    // Image 1, the console (21 Nov 2026): known now. A system with clips carries the Live mark.
    const ls = LIVE.spec && LIVE.spec.id === d.id ? LIVE.spec : null;
    if (ls) items.push({ slot: -1, url: ls.art, label: ls.clips ? 'Console, switched on' : 'Console', live: ls.clips ? ls.id : null, mark: ls.clips, contain: true });
    // Photos and stills the system holds (the units), then the manual: known now.
    if (p.kind === 'unit') {
      (call('getDeviceImages', d) || []).forEach((k, i) => {
        const u = call('imgSrc', k);
        if (u) items.push({ slot: 10 + i, url: u, label: /^gnwart-/.test(k) ? 'Artwork' : 'Photo', contain: /^gnwart-/.test(k) });
      });
      const MB = g('MANUAL_BOOKLETS') || {}, M = g('MANUALS') || {};
      const mk = (MB[d.id] && MB[d.id][0] && MB[d.id][0].key) || (M[d.id] || [])[0];
      // The booklet's front cover from the gnw-manual bucket (2026-10-17), else the old archive key.
      const mu = (fn('cwManualThumb') && call('cwManualThumb', d.id)) || (mk ? call('imgSrc', mk) : '');
      if (mu) items.push({ slot: 99, url: mu, label: 'Manual', manual: true, contain: true });
    }
    paint();
    // The two covers, as they resolve.
    [['2d', 0, 'Box art'], ['3d', 1, '3D box art']].forEach(([mode, slot, label]) => {
      coverUrls(d, p, mode).then(firstOf).then(url => { if (url) { const gen = /\/generic\.png$/.test(url); items.push({ slot, url, label, contain: true, generic: gen, gshelf: gen ? genericShelf(d, p) : null, gid: d.id }); paint(); } }).catch(() => {});
    });
    // A 64DD disk's own disk (26 Nov 2026): its picture after the covers (index.html N64_DD_DISKS; none for a disk with no picture).
    if (d.n64DiskArt) { const u = call('imgSrc', d.n64DiskArt); if (u) { items.push({ slot: 2, url: u, label: 'Disk', contain: true }); paint(); } }
    // The game's map (23 Oct): a picture in the strip, opened larger like the covers.
    if (p === PROFILES.gb) {
      gbSha1(d).then(sha => sha ? probe(MAPS + '/maps/gb/' + sha + '-map.jpg') : null)
        .then(url => { if (url) { items.push({ slot: 2, url, label: 'Map', contain: true }); paint(); } }).catch(() => {});
    }
  }
  function stripClick(e) {
    const b = e.target.closest && e.target.closest('.ud-thumb');
    if (!b) return;
    const strip = b.closest('[data-ud-strip]'), list = (strip && strip.__ud) || [];
    const it = list[+b.dataset.udI]; if (!it) return;
    e.preventDefault(); e.stopPropagation();
    const id = document.getElementById('device-modal').dataset.udId;
    if (it.manual) { call('openManual', id, e); return; }
    const pics = list.filter(x => !x.manual);
    /* A generic box carries its type word into the viewer too (25 Oct: the large picture
       showed the box without it); index.html draws it with window.cwGenericLabel, as the tile does. */
    call('showLightbox', pics.map(x => x.url), pics.indexOf(it), pics.map(metaOf));
  }
  function seriesPill(d, s, p) {
    // Every series pill is a link to its shelf on Media (the per-system pages are gone,
    // so the NES and Atari "nowhere to route to" reason no longer holds).
    const go = p.kind === 'unit' && fn('routeToMediaSeries')
      ? `routeToMediaSeries('${attr(s.id)}')`
      : `routeToMediaSystems(mediaSystemsForSeries('${attr(s.id)}'))`;
    /* THE SHORT NAME OFF A PC (21 Nov 2026: "on smaller screens, the ones that are not a PC, it should
       just say 'NES' as the text is otherwise too long"). html.cw-small (settings-ui.js: 760 px wide or
       500 px tall or less, or a handheld) shows the system's short name from SERIES; the full name stays
       the pill's name for a screen reader and its tooltip. Measured on a 360 px phone, only the NES pill
       was too long (205 px); Famicom Disk System (146 px) and the rest fit, so they keep their names. */
    const sn = SHORT_ON_SMALL.has(s.id) && s.short && s.short !== s.name
      ? `<span class="ud-sp-full">${esc(s.name)}</span><span class="ud-sp-short" aria-hidden="true">${esc(s.short)}</span>` : '';
    return `<span class="pill series-pill" role="link" tabindex="0"${sn ? ` aria-label="${esc(s.name)}" title="${esc(s.name)}"` : ''} onclick="closeOverlay('device-overlay');${go}" onkeydown="if(event.key==='Enter'){event.preventDefault();this.click()}" style="cursor:pointer">${sn || esc(s.name)}</span>`;
  }
  const SHORT_ON_SMALL = new Set(['nes']);
  function playButton(d, p) {
    const can = val(p, 'playable', d) || (p.playable2 && p.playable2(d));
    if (!can) return '';
    const t = val(p, 'playTitle', d);
    /* RESUME PLAY (8 Nov 2026): left of Play Now!, shown only once fillResume finds this game's auto save
       (the Continue row's record of THIS id, the game on the box: an auto save made on another version is
       that version's, and never shown here). It resumes that save exactly as its Continue card does. */
    return `<button class="resume-play" data-ud-resume="${esc(d.id)}" hidden onclick="if(window.ContinueRow)ContinueRow.openGame('${attr(d.id)}')" title="Resume from the auto save made when you last closed this game" aria-label="Resume play">${RESUME_SVG}<span>Resume play</span></button>` +
      `<button class="play-now" data-ud-play="${esc(d.id)}" onclick="${p.play}('${attr(d.id)}', event)" title="${esc(t)}" aria-label="Play">${PLAY_SVG}<span>Play Now!</span></button>`;
  }
  function manualButton(d) {
    const MB = g('MANUAL_BOOKLETS') || {}, M = g('MANUALS') || {};
    // Every system (2026-10-17): manual_booklet.js knows which games have a manual.
    if (!(MB[d.id] || M[d.id]) && !(fn('cwHasManual') && call('cwHasManual', d))) return '';
    return `<button class="manual-btn" onclick="openManual('${attr(d.id)}', event)" title="View the instruction manual" aria-label="View manual">${BOOK_SVG}<span>Manual</span></button>`;
  }
  /* Releases: region, then month and year, then the serial when there is one (gbRegionsHTML and
     pmRegionsHTML's rows), but an unknown date or serial is said in words or left out, never dashed. */
  function regionsHTML(d) {
    const rows = (d.regions || []).map(r => {
      const when = monthYear(r.date) || 'Date not known';
      const ser = unknown(r.serial) ? '' : ` · <span style="font-variant-numeric:tabular-nums">${esc(r.serial)}</span>`;
      return `<div class="row"><span class="k">${esc(r.region)}</span><span class="v">${esc(when)}${ser}</span></div>`;
    }).join('');
    return `<div class="factbox">${rows}</div>`;
  }
  /* AN EVALUATION PREVIEW (23 Nov 2026): one short line just above the title (the game details go under the title), for a system index.html marks so
     (ATARI_SYSTEMS preview, window.cwSysPreview: the Nintendo 64). */
  function previewLine(d) {
    if (!(window.cwSysPreview && window.cwSysPreview(d.catalogue))) return '';
    const label = atariOf(d).label || 'This console';
    return `<p class="cw-preview-line">${window.CW_PREVIEW_TAG || ''}The ${esc(label)} is new here and still being tuned.</p>`;
  }
  function sect(title, html) { return `<section class="sect"><h3 class="sect-h">${title}</h3>${html}</section>`; }
  function para(title, text) { return unknown(text) ? '' : sect(title, `<p>${text}</p>`); }   // curated HTML, as the old drawers print it
  function row(k, v, ph) {
    if (unknown(v) && !ph) return '';
    return `<div class="row"${unknown(v) ? ' data-ud-ph="1"' : ''}><span class="k">${esc(k)}</span><span class="v">${unknown(v) ? PH : esc(v)}</span></div>`;
  }
  function factsHTML(d, p) {
    if (p.kind === 'unit') {
      // The unit's curated rows, as its old drawer merged them (genre, its facts, the full release date).
      const G = g('GENRES') || {}, CR = g('CUSTOM_RELEASED');
      const rel = (CR && CR.has(d.id) && d.facts && d.facts.Released) ? d.facts.Released : (call('formatDateFull', d.released) || '');
      const merged = Object.assign({}, G[d.id] ? { Genre: G[d.id] } : {}, d.facts || {}, unknown(rel) ? {} : { Released: rel });
      // Curated values are site HTML already (the old drawer printed them raw).
      return Object.entries(merged).filter(([, v]) => !unknown(v)).map(([k, v]) => `<div class="row"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`).join('');
    }
    // The game's rows first (placeholders gamemeta.js fills), then the machine's.
    const gamePlayers = (p === PROFILES.nes || p === PROFILES.atari) ? null : d.players;
    let html = row('Developer', d.developer, true) + row('Genre', d.genre, true) + row('Players', gamePlayers, true);
    const m = p.machine ? p.machine(d) : {};
    for (const k of Object.keys(m)) html += row(k, m[k], false);
    return html;
  }
  function statusHTML(d, p, s) {
    const G = g('GENRES') || {};
    const genre = p.kind === 'unit' ? G[d.id] : d.genre;
    const rel = p.kind === 'unit'
      ? ((g('CUSTOM_RELEASED') && g('CUSTOM_RELEASED').has(d.id) && d.facts && d.facts.Released) ? d.facts.Released : call('formatDateFull', d.released))
      : monthYear(d.released);
    const playable = val(p, 'playable', d);
    let status = 'ARCHIVED';
    if (playable) status = p.kind === 'unit' ? 'READY TO PLAY' : (p.present ? p.present(d) : 'CARTRIDGE PRESENT');
    else if (p.notYet && p.notYet(d)) status = 'NO EMULATOR YET';
    const line = (k, v, opt) => (opt && unknown(v)) ? '' : `<div class="status-row"${opt ? ' data-ud-opt="1"' : ''}><span class="status-k">&gt; ${k}:</span><span class="status-v">${unknown(v) ? '' : esc(String(v).toUpperCase())}</span></div>`;
    return `<div class="status-panel">` +
      line('GAME', d.name) +
      line('SYSTEM', val(p, 'system', d)) +
      (d.model ? line('MODEL', d.model) : '') +
      `<div class="status-row" data-ud-st="GENRE"><span class="status-k">&gt; GENRE:</span><span class="status-v">${unknown(genre) ? '' : esc(String(genre).toUpperCase())}</span></div>` +
      `<div class="status-row" data-ud-st="RELEASE"><span class="status-k">&gt; RELEASE:</span><span class="status-v">${unknown(rel) ? '' : esc(String(rel).toUpperCase())}</span></div>` +
      `<div class="status-row"><span class="status-k">&gt; STATUS:</span><span class="status-v">${status}<span class="status-cursor">_</span></span></div>` +
      `</div>`;
  }

  /* ------------------------------------------------------------ the builder */
  function build(d) {
    const p = profileOf(d);
    const s = (fn('seriesById') && call('seriesById', d.series)) || { id: d.series || '', name: d.series || '', color: 'var(--accent)' };
    const color = s.color || 'var(--accent)';
    const date = monthYear(d.released);
    let emu = p.emu ? p.emu(d) : '';
    /* The test cartridges that don't start a game, after the tab's opening panel
       (2026-10-22; emulation-test-carts.js). */
    if (emu && fn('testCartsSectionHTML')) {
      const tc = call('testCartsSectionHTML', d) || '', at = emu.indexOf('</section>');
      if (tc) emu = at >= 0 ? emu.slice(0, at + 10) + tc + emu.slice(at + 10) : tc + emu;
    }
    const heroKey = heroKeyOf(d, p);
    const isUnit = p.kind === 'unit';
    const games = (d.games || []).map(x => `<div class="game-item"><span class="badge-g">\u25b8</span><div><b>${x.name}</b>: <span style="color:var(--muted)">${x.desc}</span></div></div>`).join('');
    const regions = p.regions && d.regions && d.regions.length ? regionsHTML(d) : '';
    const extras = isUnit ? (call('variantDropdownHTML', d) || '') + (call('rarityDrawerBadgeHTML', d) || '') : '';

    /* NO TITLE BAR (2026-10-17): "the top of the slide out window (title bar) can
       basically be removed freeing up more room for content. If you move the close box to the same
       level as the tabs there is no point for the text as it's all in other places below it." The
       name is the first tab, the title row and the status panel; the series and date are the pills.
       The close box ends the tab row (focus order: tabs, then close); the row is the sticky top.
       The dialog keeps the game's name as its aria-label (open()). */
    return `
    <div class="drawer-tabs ud-tabs" style="--c:${color}">
      <button type="button" class="drawer-tab active" data-tab="device" onclick="switchDrawerTab(this,'device')">${esc(d.name)}</button>
      ${d.id === 'prototype-tetris-jr' ? '' : `<button type="button" class="drawer-tab" data-tab="hardware" onclick="switchDrawerTab(this,'hardware')">Hardware</button>`}
      ${emu ? `<button type="button" class="drawer-tab" data-tab="emulation" onclick="switchDrawerTab(this,'emulation')">Emulation</button>` : ''}
      <button type="button" class="modal-close ud-tabs-close" onclick="closeOverlay('device-overlay')" aria-label="Close" title="Close">\u00d7</button>
    </div>
    <div class="drawer-tab-content active" data-tab-content="device">
    <div class="device-modal-grid">
      <div class="drawer-left">
        ${heroHTML(d, p, heroKey)}
        ${stripShell(color)}
        <div class="device-modal-body" style="--c:${color}">
          <div class="pill-row">
            ${seriesPill(d, s, p)}
            ${isUnit && d.model ? `<span class="pill model">${esc(d.model)}</span>` : ''}
            ${!isUnit ? (unknown(d.genre) ? '<span class="pill" data-ud-fill="genre" style="display:none"></span>' : `<span class="pill">${esc(d.genre)}</span>`) : ''}
            ${date ? `<span class="pill">${esc(date)}</span>` : '<span class="pill" data-ud-fill="date" style="display:none"></span>'}
            ${playButton(d, p)}
            ${manualButton(d)}
            <span class="ud-icons">${(window.CwMyGames && window.CwMyGames.favButtonHTML(d)) || ''}</span>
          </div>
          ${previewLine(d)}
          <div class="drawer-title-row">
            <h2>${esc(d.name)}</h2>
            ${extras ? `<div class="drawer-title-extras">${extras}</div>` : ''}
          </div>
          ${para('About', d.description)}
          ${para('Overview', d.overview)}
          ${para('Gameplay', d.gameplay)}
          ${para('Legacy &amp; Significance', d.legacy)}
          ${para('Additional Info', d.additional)}
          ${para('From the Promo', d.promo)}
          ${regions ? sect('Releases', regions) : ''}
        </div>
      </div>
      <aside class="drawer-sidebar" style="--c:${color}">
        <div class="sidebar-inner">
          ${sect('Facts', `<div class="factbox">${factsHTML(d, p)}</div>`)}
          ${(window.CwMyGames && window.CwMyGames.drawerHTML(d)) || call('playTimeSectionHTML', d) || ''}
          ${(window.CwRA && window.CwRA.drawerSlotHTML(d)) || ''}
          ${games ? sect('Built-in Games', `<div class="games-list">${games}</div>`) : ''}
          ${statusHTML(d, p, s)}
        </div>
      </aside>
    </div>
    </div>
    <div class="drawer-tab-content" data-tab-content="hardware">${call('hardwareTabHTML', d) || ''}</div>
    ${emu ? `<div class="drawer-tab-content" data-tab-content="emulation">${emu}</div>` : ''}`;
  }

  /* After gamemeta.js has answered: fill the genre and date pills and the header
     date it has no slot for, then hide every placeholder still empty. */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function settle(modal, d, rec) {
    if (!modal.isConnected || modal.dataset.udId !== d.id) return;
    const r = rec || {};
    const my = r.y ? (r.mo ? MONTHS[r.mo - 1] + ' ' + r.y : String(r.y)) : '';
    const gp = modal.querySelector('[data-ud-fill="genre"]');
    if (gp && r.g) { gp.textContent = r.g; gp.style.display = ''; }
    const dp = modal.querySelector('[data-ud-fill="date"]');
    if (dp && my) { dp.textContent = my; dp.style.display = ''; }
    const sub = modal.querySelector('.modal-sub[data-ud-sub]');
    if (sub && my && sub.textContent.indexOf('\u00b7') < 0) sub.textContent = sub.dataset.udSub + ' \u00b7 ' + my;
    modal.querySelectorAll('.factbox .row[data-ud-ph]').forEach(rw => {
      const v = rw.querySelector('.v');
      if (v && /^\s*[\u2014-]?\s*$/.test(v.textContent)) rw.style.display = 'none';
    });
    modal.querySelectorAll('.status-row[data-ud-st]').forEach(rw => {
      const v = rw.querySelector('.status-v');
      if (v && !v.textContent.trim()) {
        const k = rw.dataset.udSt;
        const fill = k === 'GENRE' ? r.g : my;
        if (fill) v.textContent = String(fill).toUpperCase(); else rw.style.display = 'none';
      }
    });
  }

  /* ------------------------------------------------------------ opening */
  function open(d, opts) {
    const p = profileOf(d);
    const modal = document.getElementById('device-modal');
    if (!p || !modal) return false;
    try { if (!(opts && opts.refresh)) call('pauseCollectionTiles'); } catch (_) {}
    try { _setOpenId(d.id); } catch (_) {}

    // Desktop: the left stage, as each old builder chose it. Narrow: details only (by design).
    // Over a play window (18 Nov 2026, the marquee opens it): never a device or box on the left.
    const thin = narrow();
    let stage = false;
    if (!thin && !(opts && opts.noStage) && !overPlay()) {
      if (p.kind === 'unit') {
        const E = g('GNW_EMULATED_GAMES') || {}, SP = g('STATIC_PREVIEW_IDS'), T = g('TFT_TWIN_UNITS') || {};
        const live = (!!E[d.id] && !(SP && SP.has(d.id))) || !!T[d.id] || d.id === g('TJ_ID');
        stage = live || (!!(SP && SP.has(d.id)) && !!d.img);
      } else stage = !!d.img;
    }
    document.body.classList.toggle('no-demo-device', !stage);

    /* Image 1's clip follows the game on the box: another game's drawer lets the last one go at once. */
    if (LIVE.id && LIVE.id !== d.id) liveRelease();
    modal.innerHTML = build(d);
    LIVE.spec = _builtSpec || (p.kind !== 'unit' ? liveSpec(d, p, heroKeyOf(d, p)) : null);
    modal.dataset.udId = d.id;
    modal.setAttribute('aria-label', d.name || 'Game');   // no title bar any more: the dialog still names its game
    modal.classList.add('ud-drawer');
    modal.classList.remove('leaving');
    void modal.offsetWidth;   // commit the closed transform so the slide-in plays (openDevice's note)
    call('openOverlay', 'device-overlay');
    /* THE SLIDE-IN (21 Nov 2026): the game's box in 3D for every system but the Game & Watch units, which
       keep their live unit. A refresh of the same drawer (a content probe adding Play) leaves it in place. */
    if (stage) {
      const ds = document.getElementById('device-stage'), same = ds && ds.classList.contains('open') && ds.dataset.caseFor === d.id && opts && opts.refresh;
      if (p.kind === 'unit') { if (ds) delete ds.dataset.caseFor; call('showDeviceStage', d.id); }
      else if (!same) { if (showCase(d, p)) ds.dataset.caseFor = d.id; }
    }
    { const hero = modal.querySelector('.ud-live-hero');
      if (hero && LIVE.spec) { fitLive(hero, hero.firstElementChild, LIVE.spec.fit); if (!thin) liveTo('hero'); } }
    fillStrip(modal, d, p);
    fillMarquee(modal, d, p);
    fillCheats(modal, d, p);
    fillResume(modal, d);
    fillRemove(modal, d);
    fillUnknown(modal, d);
    if (window.CwRA) { try { window.CwRA.fillDrawer(modal, d); } catch (_) {} }   // RetroAchievements, read only (21 Nov 2026)
    call('probeModalImage');
    call('hwMountSegMaps', modal);

    // Built-in game details (gamemeta.js), then the placeholders it could not fill are hidden.
    const GM = window.GameMeta;
    if (GM && typeof GM.decorateDrawer === 'function') {
      try { GM.decorateDrawer(d); } catch (_) {}
      Promise.resolve(GM.lookup ? GM.lookup(d) : null).catch(() => null)
        .then(hit => setTimeout(() => settle(modal, d, hit && hit.shelf !== 'gnw' ? hit.rec : null), 0));
    } else settle(modal, d, null);

    toTop(modal);
    requestAnimationFrame(() => toTop(modal));
    if (window.cwRouteNow ? cwRouteNow() !== '/device/' + d.id : location.hash.replace(/^#/, '') !== '/device/' + d.id) history.pushState({ cwLayer: 1 }, '', window.cwRouteHref ? cwRouteHref('/device/' + d.id) : '#/device/' + d.id);   // real addresses (22 Oct); marked as the page's own entry
    return true;
  }
  /* Resume play shows when this game (this id) has an auto save in the Continue row's store. */
  function fillResume(modal, d) {
    const b = modal.querySelector('[data-ud-resume]'), CR = window.ContinueRow;
    if (!b || !CR || typeof CR.list !== 'function') return;
    /* The version Play opens (9 Nov 2026: a preferred region can make that another version than the tile's):
       its own auto save, as saves stay per file. With no region set it is the tile's own id, as before. */
    let pid = d.id;
    try { if (window.Variants && Variants.region && Variants.region() && Variants.preferred) pid = Variants.preferred(d.id) || d.id; } catch (_) {}
    Promise.resolve(CR.list()).then(list => {
      if (modal.dataset.udId !== d.id || !b.isConnected) return;
      const rec = (list || []).find(r => r && r.id === pid && !r.hidden && r.state != null);
      if (!rec) return;
      if (pid !== d.id) { b.removeAttribute('onclick'); b.dataset.udResume = pid; b.onclick = e => { e.preventDefault(); if (window.ContinueRow) ContinueRow.openGame(pid); }; }
      b.hidden = false;
      if (rec.ts) try { b.title = 'Resume from the auto save of ' + new Date(rec.ts).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (_) {}
    }).catch(() => {});
  }
  /* REMOVE FROM THIS DEVICE (29 Nov 2026): a trash button right of Save in this browser (left of the heart when
     that button is not there), shown only when this game's own file is kept in this browser by the content pack
     (Settings, Media and content; firmware/site/content_pack.js holds). It asks first with the site's own dialog,
     then takes only that game's file out of the stored pack (remove) and asks every game list again, as opening or
     closing a pack does: the tile goes unless a game server or the site's own lists still give the game. Saves,
     My games and the game servers' games are never touched. Kiosk mode locks it (hidden, and refused if pressed). */
  const TRASH_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7"/><path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg>';
  const REMOVE_LABEL = 'Remove from this device';
  const kioskOn = () => { try { return !!(window.CwKiosk && window.CwKiosk.isOn()); } catch (_) { return false; } };
  const packHolds = id => { try { const P = window.__GNW_PACK; return !!(P && P.holds && P.holds(id)); } catch (_) { return false; } };
  function fillRemove(modal, d) {
    const P = window.__GNW_PACK;
    if (!P || typeof P.holds !== 'function') return;
    Promise.resolve(P.ready).then(() => {
      if (modal.dataset.udId !== d.id || !modal.isConnected || !packHolds(d.id)) return;
      const box = modal.querySelector('.device-modal-body .pill-row .ud-icons');
      if (!box || box.querySelector('.ud-trash')) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ud-trash'; b.dataset.udRemove = d.id;
      b.title = REMOVE_LABEL; b.setAttribute('aria-label', REMOVE_LABEL); b.innerHTML = TRASH_SVG;
      const save = box.querySelector('.mg-savepill');
      box.insertBefore(b, save ? save.nextSibling : box.firstChild);
    }).catch(() => {});
  }
  let _removing = false;
  async function removeFromDevice(id) {
    if (kioskOn()) { try { if (window.cwNotify) window.cwNotify('Locked while kiosk mode is on.', { id: 'cw-kiosk', kind: 'info', duration: 4000 }); } catch (_) {} return; }
    const P = window.__GNW_PACK;
    if (_removing || !P || typeof P.remove !== 'function' || !packHolds(id)) return;
    const d0 = (g('ALL_DEVICES') || []).find(x => x.id === id), title = (d0 && d0.name) || 'this game';
    if (!fn('confirmModal')) return;
    const yes = await call('confirmModal', { sub: REMOVE_LABEL, title: 'Remove ' + title + ' from this device?', body: 'Your saves stay.', confirmLabel: 'Remove', danger: true });
    if (!yes || kioskOn()) return;
    _removing = true;
    try {
      if (!(await P.remove(id))) return;
      if (fn('reloadAllGameContent')) await call('reloadAllGameContent');
      const modal = document.getElementById('device-modal');
      if (modal && modal.dataset.udId === id) {
        const d = (g('ALL_DEVICES') || []).find(x => x.id === id);
        if (d) open(d, { refresh: true });   // still given by a game server or the site's own lists: the drawer stays, without the button
        else call('closeOverlay', 'device-overlay');
      }
      call('toast', 'Removed ' + title + ' from this device.', 'success');
    } catch (e) { console.warn('[drawer] remove', e); }
    finally { _removing = false; }
  }
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#device-modal .ud-trash[data-ud-remove]');
    if (!b) return;
    e.preventDefault();
    removeFromDevice(b.dataset.udRemove);
  });

  /* A GAME WE HAVE NOT TESTED (9 Nov 2026: visitors can email us what the file is and
     where they found it; we never ask for the file, and the notice says nothing about sending it). A file whose fingerprint
     no table holds (emby.js cwUnknownGame) shows its type's pill (Unknown since 10 Nov; a Pokemon mini file named as
     homebrew stays Homebrew), and a short notice under its name
     with the site's contact address, the footer's own link copied, shown the way the footer shows it. The notice
     never speaks of files. Asked again as each version table lands, while this drawer stays open on this game. */
  function fillUnknown(modal, d) {
    const show = () => {
      if (modal.dataset.udId !== d.id || !modal.isConnected || modal.querySelector('.ud-unknown')) return true;
      if (!(window.cwUnknownGame && window.cwUnknownGame(d))) return false;
      const body = modal.querySelector('.device-modal-body'), title = body && body.querySelector('.drawer-title-row');
      if (!title) return true;
      const pills = body.querySelector('.pill-row');
      if (pills && !pills.querySelector('.ud-hb')) {
        const pl = document.createElement('span'), first = pills.querySelector('.pill');
        pl.className = 'pill ud-hb'; let w = 'Unknown'; try { if (window.cwGameTypeLabel) w = cwGameTypeLabel(d.id) || w; } catch (_) {} pl.textContent = w;
        pills.insertBefore(pl, first ? first.nextSibling : pills.firstChild);
      }
      const s = document.createElement('section');
      s.className = 'sect ud-unknown'; s.setAttribute('role', 'note');
      s.innerHTML = '<h3 class="sect-h">Not tested yet</h3><p>We have not tested this game yet. To help us add it, email us what it is and where you found it: <span class="ud-mail"></span>.</p>';
      const own = document.querySelector('footer .contact-email');
      const a = own ? own.cloneNode(true) : document.createElement('a');
      if (!own) { a.href = '#'; a.className = 'contact-email'; a.setAttribute('data-u', 'info'); a.setAttribute('data-d', 'crystalworlds.media'); a.setAttribute('onclick', 'composeContactEmail(event)'); a.title = 'Click to open your email client';
        a.innerHTML = '<span class="contact-user">info</span><span class="contact-at"> [at] </span><span class="contact-domain">crystalworlds.media</span>'; }
      a.removeAttribute('id');
      s.querySelector('.ud-mail').replaceWith(a);
      title.after(s);
      return true;
    };
    if (show()) return;
    /* Only a content-addressed file the tables have not placed yet can still turn out to be one; asked for a minute at most. */
    try { if (!/-x[0-9a-f]{12}$/.test(d.id) || !window.Variants || Variants.info(d)) return; } catch (_) { return; }
    const again = () => { if (show() || modal.dataset.udId !== d.id) window.removeEventListener('gnw-variants', again); };
    window.addEventListener('gnw-variants', again);
    setTimeout(() => window.removeEventListener('gnw-variants', again), 60000);
  }
  function toTop(modal) {
    try { if (window.gnwDrawerToTop) window.gnwDrawerToTop(document.getElementById('device-overlay')); else modal.scrollTop = 0; } catch (_) {}
  }
  // _openDeviceId is a top-level `let` in index.html: reachable by name from this classic script.
  function _setOpenId(id) { _openDeviceId = id; }   // eslint-disable-line no-undef

  /* ------------------------------------------------------------ the wrap (switch on only) */
  const BUILDERS = ['openGBDevice', 'openNESDevice', 'openAtariDevice', 'openPMDevice'];
  function wrap() {
    if (!on()) return;
    const od = window.openDevice;
    if (typeof od === 'function' && !od.__ud) {
      const w = function (id) {
        let d = null;
        try { d = (g('ALL_DEVICES') || []).find(x => x.id === id) || null; } catch (_) {}
        if (d && profileOf(d) && open(d)) return;
        return od.apply(this, arguments);
      };
      w.__ud = true; w.__orig = od; window.openDevice = w;
    }
    // The content probes re-open an open drawer through these names to add its Play button.
    for (const name of BUILDERS) {
      const f = window[name];
      if (typeof f !== 'function' || f.__ud) continue;
      const w = function (d) { if (d && profileOf(d) && open(d, { refresh: true })) return; return f.apply(this, arguments); };
      w.__ud = true; w.__orig = f; window[name] = w;
    }
  }

  /* ------------------------------------------------------------ keys: B steps out of a version submenu */
  const BACKS = new Set(['Escape', 'Esc', 'Backspace', 'GoBack', 'BrowserBack', 'XF86Back']);
  window.addEventListener('keydown', e => {
    if (!on()) return;
    if (!(BACKS.has(e.key) || e.keyCode === 10009 || e.keyCode === 461)) return;
    const ov = document.getElementById('device-overlay');
    if (!ov || !ov.classList.contains('open')) return;
    const a = document.activeElement;
    if (!a || !ov.contains(a) || (e.key === 'Backspace' && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    const list = a.closest('.vr-subl:not([hidden])');
    const disc = list ? ov.querySelector('[data-vr-disc="' + list.dataset.vrSubl + '"]') : (a.matches('.vr-disc[aria-expanded="true"]') ? a : null);
    if (!disc) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    disc.click();          // variants.js closes the submenu
    disc.focus({ preventScroll: false });
  }, true);

  /* ------------------------------------------------------------ sound from the Play press */
  /* The host's audio engine (play/host/cw-audio.js) is on the page only while the play host
     is switched on; its own capture listener already wakes it on this press. Waking it here
     too, inside the same press, keeps the drawer's Play right whatever the order of listeners. */
  function wakeSound() {
    try { const A = window.CwPlayAudio; if (A) { A.wake(true); A.reserve(30000); } } catch (_) {}
  }
  document.addEventListener('click', e => {
    if (!on()) return;
    if (e.target && e.target.closest && e.target.closest('#device-modal .ud-thumb')) { stripClick(e); return; }
    const b = e.target && e.target.closest && e.target.closest('#device-modal .play-now, #device-modal .resume-play, #device-modal .vr-item[data-vr-play]');
    if (b) { wakeSound(); liveRelease(); if (_fromPlay) _fromPlay.leaving = true; }   // a new game takes the play window: nothing resumes under it; image 1's clip is let go first
    if (e.target && e.target.closest && e.target.closest('#device-modal .ud-live-hero')) heroOpen(e);
  }, true);

  /* ------------------------------------------------------------ styles */
  function styles() {
    if (document.getElementById('ud-styles')) return;
    const st = document.createElement('style');
    st.id = 'ud-styles';
    st.textContent = `
      /* Narrow screens: details only, no console picture (by design). */
      @media (max-width: 1400px) {
        #device-modal.ud-drawer .drawer-left > .device-modal-img,
        #device-modal.ud-drawer .drawer-left > .device-modal-demo { display: none !important; }
      }
      /* The system pill's short name off a PC (21 Nov 2026; seriesPill). */
      #device-modal .series-pill .ud-sp-short { display: none; }
      html.cw-small #device-modal .series-pill .ud-sp-full { display: none; }
      html.cw-small #device-modal .series-pill .ud-sp-short { display: inline; }
      /* The picture strip: the old viewer's thumbnails, as buttons so a remote and a pad reach them. */
      #device-modal.ud-drawer .ud-gallery[hidden] { display: none; }
      /* Resume play (8 Nov 2026): Play's shape, outlined, left of it; the pair sits at the row's end. */
      #device-modal .device-modal-body .pill-row .resume-play { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px 7px 11px;
        background: transparent; color: var(--text); border: 2px solid var(--accent-3); border-radius: 999px; font: inherit; font-size: 12px; font-weight: 800; letter-spacing: .04em; cursor: pointer; transition: all .15s; }
      #device-modal .device-modal-body .pill-row .resume-play[hidden] { display: none; }
      #device-modal .device-modal-body .pill-row .resume-play:not([hidden]) + .play-now { margin-left: 0; }
      #device-modal .device-modal-body .pill-row .resume-play:hover,
      #device-modal .device-modal-body .pill-row .resume-play:focus-visible { background: rgba(93,200,240,.16); transform: translateY(-1px); }
      #device-modal .device-modal-body .pill-row .resume-play svg { display: block; }
      /* The icon buttons right of Manual (29 Nov 2026): Save in this browser, Remove from this device and the heart,
         in one group. Wide screens: the group is not a box of its own (display: contents), so each button sits in the
         row as before. Small screens: the group takes a line of its own under the row, its buttons on the right, so
         the heart never wraps alone. */
      #device-modal .device-modal-body .pill-row .ud-icons { display: contents; }
      #device-modal .device-modal-body .pill-row .ud-icons:empty { display: none; }
      #device-modal .device-modal-body .pill-row .ud-icons > * { margin-left: 8px; }
      #device-modal .device-modal-body .pill-row .ud-icons > :first-child { margin-left: auto; }
      #device-modal .device-modal-body .pill-row .play-now + .ud-icons > :first-child,
      #device-modal .device-modal-body .pill-row .manual-btn + .ud-icons > :first-child { margin-left: 8px; }
      @media (max-width: 760px) {
        #device-modal .device-modal-body .pill-row .ud-icons { display: flex; flex: 1 0 100%; justify-content: flex-end; align-items: center; gap: 8px; }
        #device-modal .device-modal-body .pill-row .ud-icons > *,
        #device-modal .device-modal-body .pill-row .play-now + .ud-icons > :first-child,
        #device-modal .device-modal-body .pill-row .manual-btn + .ud-icons > :first-child { margin-left: 0; }
      }
      /* Remove from this device: the heart's round shape and focus ring, in the site's warning red. */
      #device-modal .device-modal-body .pill-row .ud-trash { width: 36px; height: 36px; padding: 0; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
        background: rgba(255,255,255,.04); border: 1px solid var(--line); color: #ff8a8a; cursor: pointer; transition: all .15s; font: inherit; }
      :root[data-theme="light"] #device-modal .device-modal-body .pill-row .ud-trash { color: #a8231b; background: #fff; border-color: rgba(0,0,0,.18); }
      #device-modal .device-modal-body .pill-row .ud-trash svg { width: 18px; height: 18px; display: block; }
      #device-modal .device-modal-body .pill-row .ud-trash svg path { fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
      #device-modal .device-modal-body .pill-row .ud-trash:hover,
      #device-modal .device-modal-body .pill-row .ud-trash:focus-visible { outline: none; border-color: currentColor; box-shadow: 0 0 0 2px rgba(240,80,80,.45); transform: translateY(-1px); }
      #device-modal .device-modal-body .pill-row .ud-trash:active { transform: translateY(0) scale(.94); }
      html.cw-kiosk #device-modal .ud-trash { display: none !important; }
      #device-modal.ud-drawer .ud-thumb { padding: 0; margin: 0; font: inherit; color: inherit; -webkit-appearance: none; appearance: none; width: 100%; }
      #device-modal.ud-drawer .ud-thumb.ud-contain { background-size: contain; background-repeat: no-repeat; }
      #device-modal.ud-drawer .ud-thumb:focus-visible { outline: none; }
      /* Phones: one compact row that scrolls sideways, above the details. */
      @media (max-width: 860px) {
        #device-modal.ud-drawer .ud-gallery { display: flex; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; padding: 10px 14px 12px; }
        #device-modal.ud-drawer .ud-thumb { flex: 0 0 92px; width: 92px; }
      }
      #device-modal.ud-drawer .series-pill:focus-visible { outline: 2px solid var(--c, var(--accent)); outline-offset: 2px; }
      /* The game's marquee (clear logo) in the title row, as the media player shows a film's logo
         (embytitle.js): same soft shadow so a white logo stays readable on the light theme. */
      #device-modal.ud-drawer .drawer-title-row h2.ud-has-marquee { line-height: 0; }
      #device-modal.ud-drawer .ud-marquee { display: block; width: auto; height: auto; max-width: min(100%, 420px); max-height: 110px;
        object-fit: contain; filter: drop-shadow(0 1px 3px rgba(0,0,0,.55)) drop-shadow(0 0 1px rgba(0,0,0,.45)); }
      @media (max-width: 560px) { #device-modal.ud-drawer .ud-marquee { max-width: 80vw; max-height: 80px; } }
      /* NO DEVICE, NO WAIT (2026-10-17): "when closing the slide out drawer on a phone
         (that has no device that is animating) it should close right away as there is no device to
         animate it leaving." open() marks body.no-demo-device whenever no stage shows (every phone
         drawer, and any title without one). Then the close has no hold: only the slide (.7 s, see below), and the backdrop
         goes with it (--drawer-out is redefined on the overlay only, so closeOverlay's scrollbar timer
         and the film drawer keep theirs). With a device on the left, the device-synced 1.4 s exit stays.
         Regressed by the 2026-10-10 change (uibugs #16) that gave every game drawer the film drawer's
         hold-then-slide, stage or not. */
      /* Corrected the same day ("It was slow to start, not slow to close, so please change the
         close speed back. I did notice it starts to close right away."): the slide keeps the old
         speed, the second half of the 1.4 s close (.7 s, the same easing), and only the hold is gone. */
      body.no-demo-device #device-overlay { --drawer-out: .7s; }
      body.no-demo-device #device-overlay .modal.leaving { animation-name: device-drawer-hide-fast; }
      /* No title bar (see NO TITLE BAR above): the tab row is the drawer's sticky top and ends with the close box.
         The tabs give way (the name tab shortens with an ellipsis), so the close box never leaves the row. */
      #device-modal.ud-drawer .ud-tabs { position: sticky; top: 0; z-index: 3; align-items: center; flex-wrap: nowrap; min-width: 0;
        padding-right: 12px; background: linear-gradient(180deg, rgba(26,33,46,.97), rgba(26,33,46,.9));
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
      :root[data-theme="light"] #device-modal.ud-drawer .ud-tabs { background: linear-gradient(180deg, rgba(248,249,251,.97), rgba(248,249,251,.9)); }      #device-modal.ud-drawer .ud-tabs .drawer-tab { flex: 0 0 auto; white-space: nowrap; }
      #device-modal.ud-drawer .ud-tabs .drawer-tab[data-tab="device"] { flex: 0 1 auto; min-width: 3em; overflow: hidden; text-overflow: ellipsis; }
      #device-modal.ud-drawer .ud-tabs-close { margin-left: auto; flex: 0 0 auto; }
      @media (max-width: 560px) {
        #device-modal.ud-drawer .ud-tabs { padding-left: 8px; padding-right: 8px; gap: 0; }
        #device-modal.ud-drawer .ud-tabs .drawer-tab { padding-left: 10px; padding-right: 10px; }
      }
      /* The play window's head with a marquee: logo and year only, at the two lines' own height. */
      .overlay .modal-head.ud-pm-on .modal-sub, .overlay .modal-head.ud-pm-on .modal-title { display: none !important; }
      .overlay .modal-head .ud-pm-row { display: flex; align-items: center; gap: 12px; min-width: 0; }
      .overlay .modal-head .ud-pm-logo { display: block; width: auto; height: 100%; max-width: min(60vw, 360px); object-fit: contain;
        filter: drop-shadow(0 1px 3px rgba(0,0,0,.55)) drop-shadow(0 0 1px rgba(0,0,0,.45)); }
      .overlay .modal-head .ud-pm-year { font-size: 15px; font-weight: 800; color: var(--muted); white-space: nowrap; }
      /* The Evaluation preview tag beside the logo (23 Nov 2026): the logo gives it room; on a phone the year steps aside. */
      .overlay .modal-head .ud-pm-row .cw-preview-tag { flex: 0 0 auto; margin-left: 0; }
      .overlay .modal-head .ud-pm-row:has(.cw-preview-tag) .ud-pm-logo { max-width: min(42vw, 300px); }
      @media (max-width: 560px) { .overlay .modal-head .ud-pm-row:has(.cw-preview-tag) .ud-pm-year { display: none; } }
      /* The head's marquee (or its two lines) opens the game's drawer (18 Nov 2026). */
      .overlay .modal-head .ud-pm-go { cursor: pointer; border-radius: 8px; outline: none; min-width: 0; transition: opacity .15s; }
      .overlay .modal-head .ud-pm-go:hover { opacity: .85; }
      .overlay .modal-head .ud-pm-go:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
      /* The drawer over a play window: the window steps one place down while the drawer is up. */
      .overlay.ud-under-drawer { z-index: 99 !important; }
      /* IMAGE 1 (21 Nov 2026): the console with its clip on the screen, laid out by the screen rectangle the
         tiles use; the picture's glass falls on the game, as on a real screen. */
      #device-modal .ud-live-hero { display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden; background-image: none; }
      .cw-live { position: relative; flex: none; visibility: hidden; }
      .cw-live.cw-sized { visibility: visible; }
      .cw-live > .cw-live-art { position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: 2; pointer-events: none; -webkit-user-drag: none; }
      .cw-live[data-turn="180"] > .cw-live-art { transform: rotate(180deg); }
      .cw-live > .cw-live-scr { position: absolute; z-index: 0; }
      .cw-live > .cw-live-slot { position: absolute; z-index: 1; overflow: hidden; opacity: 0; transition: opacity .3s ease; }
      .cw-live > .cw-live-slot.cw-front { z-index: 3; }
      .cw-live > .cw-live-slot.on { opacity: 1; }
      .cw-live-slot > video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: fill; display: block; background: #000; }
      #device-modal.ud-drawer .ud-thumb { position: relative; }
      #device-modal.ud-drawer .ud-thumb .ud-live-mark { position: absolute; left: 6px; bottom: 6px; padding: 2px 7px; border-radius: 999px; font-size: 10px; line-height: 1.3;
        font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #fff; background: rgba(10,14,20,.8); pointer-events: none; }
      #lightbox-overlay .lb-live-host { position: absolute; pointer-events: none; z-index: 1; transform: translateY(10px) scale(.985); transition: transform .28s cubic-bezier(.2,.7,.2,1); }
      #lightbox-overlay.open .lb-live-host { transform: none; }
      #lightbox-overlay.zoomed .lb-live-host { position: fixed; transform: none; }
      #lightbox-overlay .lb-live-host > .cw-live { width: 100%; height: 100%; }
      #lightbox-overlay.lb-live-on #lightbox-img { opacity: 0; }
      #lightbox-img:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
      /* A game we have not tested (9 Nov 2026): the notice, and the contact address as the footer shows it. */
      #device-modal .ud-unknown { border: 1px solid rgba(var(--accent-rgb),.35); border-radius: 12px; padding: 12px 14px; background: rgba(var(--accent-rgb),.06); }
      #device-modal .ud-unknown p { margin: 0; color: var(--text); line-height: 1.55; }
      #device-modal .ud-unknown .contact-email { color: var(--accent); text-decoration: none; font-family: ui-monospace, Consolas, monospace; white-space: nowrap;
        padding: 1px 6px; border-radius: 5px; background: rgba(var(--accent-rgb),.08); border: 1px solid rgba(var(--accent-rgb),.25); transition: background .15s, border-color .15s; }
      #device-modal .ud-unknown .contact-email:hover, #device-modal .ud-unknown .contact-email:focus-visible { background: rgba(var(--accent-rgb),.16); border-color: rgba(var(--accent-rgb),.45); }
      #device-modal .ud-unknown .contact-email:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      #device-modal .ud-unknown .contact-at { color: color-mix(in srgb, var(--muted) 65%, #ffffff); font-style: italic; }   /* the muted grey read 4.2:1 on the green ground */
      :root[data-theme="light"] #device-modal .ud-unknown .contact-email { color: var(--accent-ink); }
      :root[data-theme="light"] #device-modal .ud-unknown .contact-at { color: var(--muted-ink, var(--muted)); }
    `;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------ the marquee in the play window (2026-10-17)
     "The marquee should show on the title bar of the play window as well. Right now it says System
     then under that the game and year. I think we should have that as the fallback but show marquee
     and year only." The window's two lines stay as they are until the marquee has loaded (same key,
     same bucket, same silent 404 as the drawer); then the head shows the logo and the year only, the
     logo sized to the height the two lines had so the head never grows. The two lines are hidden, not
     removed, and come back on the next open or when there is no marquee. Watches the play overlays'
     class (an open window) so nothing in index.html or the play host is edited. */
  const PLAY_OVERLAYS = ['gb-play-overlay', 'nes-play-overlay', 'atari-play-overlay'];
  let _playMarqSeq = 0;
  function playOpenId() { try { return typeof _openPlayDeviceId !== 'undefined' ? _openPlayDeviceId : null; } catch (_) { return null; } }   // eslint-disable-line no-undef
  function playMarqueeReset(ov) {
    const head = ov && ov.querySelector('.modal-head'); if (!head) return;
    head.classList.remove('ud-pm-on');
    head.querySelectorAll('.ud-pm-row').forEach(n => n.remove());
    const box = head.firstElementChild;
    if (box && box.classList.contains('ud-pm-go')) {
      box.classList.remove('ud-pm-go');
      ['role', 'tabindex', 'aria-label', 'title'].forEach(a => box.removeAttribute(a));
    }
  }

  /* ------------------------------------------------------------ the marquee opens the drawer (18 Nov 2026)
     "During game play when the user clicks on the marquee it will pause the game and show the
     slide-out drawer, however it will not show the device or box that slides out from the left."
     Closing the drawer resumes the game. The head's first box (the marquee once it has loaded, the
     two lines before that or when there is none) is a button: a click, or Enter / Space with the
     focus on it. The game is paused through the window's own pause, the one the Back pause menu
     uses (play-keys.js gnwPlayKeys.pause, true only when this call changed it), so a game the player
     had paused is never resumed by us. The drawer is the one a tile opens, built the same way, with
     no stage on the left; the play window steps one place down under it while it is up. When the
     drawer closes the game resumes, unless something from the drawer has taken the play window
     (Play, Resume play or another version: they launch a new game, and nothing resumes under it),
     the window has closed, or the frame now holds another page. */
  let _fromPlay = null, _underT = 0;   // { ov, f, doc, id, paused, leaving }
  function overPlay() { return !!(_fromPlay && _fromPlay.ov.classList.contains('open')); }
  const playFrameOf = ov => (ov ? ov.querySelector('iframe') : null);
  function playKeysOf(f) { try { return (f && f.contentWindow && f.contentWindow.gnwPlayKeys) || null; } catch (_) { return null; } }
  function frameDoc(f) { try { return f ? f.contentDocument : null; } catch (_) { return null; } }
  function drawerFromPlay(ov) {
    if (!ov || !ov.classList.contains('open') || _fromPlay) return false;
    const dov = document.getElementById('device-overlay');
    if (!dov || dov.classList.contains('open')) return false;
    const id = playOpenId();
    const d = id && (g('ALL_DEVICES') || []).find(x => x.id === id);
    if (!d || !profileOf(d)) return false;
    const f = playFrameOf(ov), k = playKeysOf(f);
    let paused = false;
    try { paused = !!(k && k.pause(true)); } catch (_) { paused = false; }
    _fromPlay = { ov, f, doc: frameDoc(f), id, paused, leaving: false };
    clearTimeout(_underT);
    ov.classList.add('ud-under-drawer');
    let ok = false;
    try { ok = open(d, { noStage: true }); } catch (e) { console.warn('[drawer] could not open over the play window', e); }
    if (!ok) endFromPlay(true);
    return ok;
  }
  function endFromPlay(now) {
    const s = _fromPlay; if (!s) return;
    _fromPlay = null;
    const ov = s.ov, dov = document.getElementById('device-overlay');
    /* The window comes back up once the drawer has slid away (its own --drawer-out). */
    const out = now ? 0 : (parseFloat(getComputedStyle(dov || document.documentElement).getPropertyValue('--drawer-out')) || 0.7) * 1000 + 60;
    clearTimeout(_underT);
    _underT = setTimeout(() => { if (!_fromPlay) ov.classList.remove('ud-under-drawer'); }, out);
    setTimeout(() => {
      if (s.leaving || !ov.classList.contains('open') || playOpenId() !== s.id || !s.f || !s.f.isConnected || frameDoc(s.f) !== s.doc) return;
      if (s.paused) { const k = playKeysOf(s.f); try { if (k) k.pause(false); } catch (_) {} }
      try { if (window._playFocusGame) window._playFocusGame(ov); } catch (_) {}
    }, 0);
  }
  function watchDrawerForPlay() {
    const dov = document.getElementById('device-overlay');
    if (!dov || dov.__udFromPlay) return;
    dov.__udFromPlay = true;
    new MutationObserver(() => {
      if (!_fromPlay || dov.classList.contains('open')) return;
      /* Closed by its x, Escape or a click beside it: the drawer's own Back entry is given back
         here. Over a play window (a layer that already holds an entry of its own) index.html's
         _ovSync would only rewrite it to the page's address, leaving a Back press that does
         nothing (measured: closed once by its x, the drawer opened again from the marquee did not
         close on the next Back). Closed by Back, the entry is already gone and nothing is done. */
      try {
        /* global _ovRoutedDrop, _ovSelfPop */
        if (history.state && history.state.cwLayer && typeof _ovRoutedDrop !== 'undefined' && _ovRoutedDrop) {
          _ovRoutedDrop = null; _ovSelfPop++; history.back();   // eslint-disable-line no-global-assign
        }
      } catch (_) {}
      endFromPlay(false);
    }).observe(dov, { attributes: true, attributeFilter: ['class'] });
  }
  function playGoable(ov, box, d) {
    if (!box || box.classList.contains('ud-pm-go')) return;
    box.classList.add('ud-pm-go');
    box.setAttribute('role', 'button');
    box.setAttribute('tabindex', '0');
    box.setAttribute('aria-label', 'About ' + (d.name || 'this game') + ': pauses the game');
    box.title = 'About this game';
    if (box.__udGo) return;
    box.__udGo = true;
    box.addEventListener('click', e => { if (!box.classList.contains('ud-pm-go')) return; e.preventDefault(); e.stopPropagation(); drawerFromPlay(ov); });
    box.addEventListener('keydown', e => {
      if (!box.classList.contains('ud-pm-go') || e.target !== box) return;
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) drawerFromPlay(ov);
    });
  }
  async function playYear(d) {
    const y = String(d.released || '').slice(0, 4);
    if (/^\d{4}$/.test(y)) return y;
    try { const GM = window.GameMeta; const hit = GM && GM.lookup ? await GM.lookup(d) : null; if (hit && hit.rec && hit.rec.y) return String(hit.rec.y); } catch (_) {}
    return '';
  }
  function playMarquee(ov) {
    const seq = ++_playMarqSeq;
    playMarqueeReset(ov);
    const id = playOpenId();
    const d = id && (g('ALL_DEVICES') || []).find(x => x.id === id);
    const p = d && profileOf(d);
    if (!p || (p !== PROFILES.gb && p !== PROFILES.nes && p !== PROFILES.atari)) return;
    const head = ov.querySelector('.modal-head'), box = head && head.firstElementChild;
    if (!box || box.classList.contains('modal-close')) return;
    playGoable(ov, box, d);   // the two lines open the drawer too, until (and unless) the marquee replaces them
    const live = () => seq === _playMarqSeq && ov.classList.contains('open') && playOpenId() === id;
    const yearP = playYear(d);   // may wait for the metadata on first use: never holds the logo back
    /* No 8 s give-up here (probe's): while a game boots on a busy machine the logo can take longer,
       and a timeout would mark it missing for the whole page load (seen once, CPU at 100%). */
    const load = u => new Promise(res => { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => res(im.naturalWidth > 0 ? u : null); im.onerror = () => res(null); im.src = u; });
    marqueeUrls(d, p).then(async us => { for (const u of us) { if (await load(u)) return u; } return null; }).then(url => {
      if (!url || !live()) return;
      const h = Math.max(24, Math.round(box.getBoundingClientRect().height)) || 40;   // the two lines' height, before the swap
      const img = new Image();
      img.className = 'ud-pm-logo'; img.alt = d.name || ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (!live()) return;
        const row = document.createElement('div');
        row.className = 'ud-pm-row'; row.style.height = h + 'px';
        img.style.maxHeight = h + 'px';
        row.appendChild(img);
        if (window.cwSysPreview && window.cwSysPreview(d.catalogue)) row.insertAdjacentHTML('beforeend', window.CW_PREVIEW_TAG || '');   // an evaluation preview (23 Nov 2026): the tag stays beside the logo
        box.appendChild(row);
        head.classList.add('ud-pm-on');
        yearP.then(year => {
          if (!year || !live() || !row.isConnected) return;
          const s = document.createElement('span'); s.className = 'ud-pm-year'; s.textContent = year; row.insertBefore(s, row.querySelector('.cw-preview-tag'));
        }).catch(() => {});
      };
      img.onerror = () => {};   // keep the two lines
      img.src = url;
    }).catch(() => {});
  }
  function watchPlayOverlays() {
    for (const oid of PLAY_OVERLAYS) {
      const ov = document.getElementById(oid);
      if (!ov || ov.__udPm) continue;
      ov.__udPm = true;
      let was = ov.classList.contains('open');
      new MutationObserver(() => {
        const now = ov.classList.contains('open');
        if (now && !was) setTimeout(() => playMarquee(ov), 0);   // after the opener has written its title
        if (!now && was) { _playMarqSeq++; playMarqueeReset(ov); if (!_fromPlay || _fromPlay.ov !== ov) ov.classList.remove('ud-under-drawer'); }
        was = now;
      }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function wire() { styles(); wrap(); watchPlayOverlays(); watchDrawerForPlay(); watchDrawerClose(); watchViewer(); }
  window.cwLightboxLive = () => { try { viewerSync(); } catch (e) { console.warn('[drawer] viewer', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true }); else wire();
  // index.html's own script runs before DOMContentLoaded; wrap as soon as the names exist too.
  wrap();

  /* The Play time widget's picture (8 Nov 2026, widgets-extra.js): the game's marquee (its logo),
     else its box art in the tiles' order, ending with the generic box; null when none loads. */
  async function widgetArt(id) {
    const d = (g('ALL_DEVICES') || []).find(x => x.id === id), p = d && profileOf(d);
    if (!p) return null;
    const logo = await marqueeUrls(d, p).then(firstOf).catch(() => null);
    if (logo) return { url: logo, kind: 'logo' };
    const box = await coverUrls(d, p, '2d').then(firstOf).catch(() => null);
    return box ? { url: box, kind: 'box' } : null;
  }

  /* A test knob (as NESVIDEO.setBase): give a system's cover and spine buckets another origin. */
  function setArtBase(shelf, covers, spines) { if (COVERS[shelf] && covers != null) COVERS[shelf]['2d'] = covers; if (spines != null) SPINE_BUCKETS[shelf] = spines; _artMemo.clear(); }
  /* What image 1 is doing, for the test pages. */
  function liveInfo() {
    const v = LIVE.v;
    return { id: LIVE.id, where: LIVE.where, pending: !!LIVE.pending, kind: LIVE.spec && LIVE.spec.kind, scr: LIVE.spec && LIVE.spec.scr,
      src: v ? (v.currentSrc || v.src) : null, paused: v ? v.paused : null, muted: v ? v.muted : null, t: v ? v.currentTime : null, rs: v ? v.readyState : null,
      clips: document.querySelectorAll('video.cw-live-vid').length, missing: [...LIVE.missing] };
  }
  window.CwDrawer = { BUILD, on, profileOf, build, open: id => { const d = (g('ALL_DEVICES') || []).find(x => x.id === id); return d ? open(d) : false; }, PROFILES, widgetArt, liveInfo,
    shownDevice: id => { const d = (g('ALL_DEVICES') || []).find(x => x.id === id), p = d && profileOf(d); return p ? shownDevice(d, p) : null; },
    setArtBase,
    spineUrls: id => { const d = (g('ALL_DEVICES') || []).find(x => x.id === id), p = d && profileOf(d); return p ? spineUrls(d, p) : Promise.resolve([]); } };

  /* COLLAPSIBLE SECTIONS (23 Nov 2026): Variants, My games and Achievements open by default and can be folded
     away, like Cheats (which stays folded by default). A section's header button toggles it; the choice is kept
     per kind on this device, and survives the section redrawing itself. */
  (function collapsibleSections() {
    const KEY = 'cw.drawer.closed';
    const closedKinds = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; } };
    const saveKinds = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (_) {} };
    const apply = (btn) => {
      const sec = btn.closest('.sect'); if (!sec) return;
      const closed = closedKinds().indexOf(btn.dataset.sectKind) >= 0;
      sec.classList.toggle('sect-closed', closed);
      btn.setAttribute('aria-expanded', closed ? 'false' : 'true');
    };
    const applyAll = (root) => { if (root && root.querySelectorAll) root.querySelectorAll('.sect-tog[data-sect-kind]').forEach(apply); };
    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest && e.target.closest('.sect-tog[data-sect-kind]');
      if (!btn) return;
      const k = btn.dataset.sectKind, list = closedKinds().filter(x => x !== k);
      if (btn.getAttribute('aria-expanded') === 'true') list.push(k);
      saveKinds(list);
      applyAll(btn.closest('#device-modal') || document);
    });
    const st = document.createElement('style');
    st.textContent = '.sect-tog{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;width:100%;box-sizing:border-box}' +
      '.sect-tog::before{content:"";width:0;height:0;border-left:5px solid currentColor;border-top:4px solid transparent;border-bottom:4px solid transparent;transform:rotate(90deg);transition:transform .15s;opacity:.7}' +
      '.sect-tog[aria-expanded="false"]::before{transform:none}.sect-tog:focus-visible{outline:2px solid var(--accent,#7c9cff);outline-offset:2px;border-radius:4px}' +
      '.sect.sect-closed>:not(.sect-h){display:none!important}';
    document.head.appendChild(st);
    /* only the drawer is watched, so the wall's tiles cost nothing */
    const watch = () => {
      const modal = document.getElementById('device-modal');
      if (!modal) return setTimeout(watch, 500);
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('.sect-tog[data-sect-kind]')) apply(n); else applyAll(n); } })
        .observe(modal, { childList: true, subtree: true });
      applyAll(modal);
    };
    watch();
  })();
})();
