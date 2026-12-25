/*
 * In-wallpaper menu: one tab per theme, styled like a video game settings screen.
 *
 * The menu only writes values into the simulation, through the global
 * livelyPropertyListener() in script.js. Themes are not exclusive: every tab edits
 * the same shared settings, so flames, ghosts and black holes can all run at once.
 *
 * Input: Lively forwards only mouse move / down / up, so there are no native
 * widgets here and nothing depends on the wheel or the keyboard.
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'fluidMenu';

    // ===== settings ==========================================================
    // Start values. LOOK_BASE and PRESETS[0] in script.js cover everything a look can hold.
    const state = Object.assign({}, LOOK_BASE, PRESETS[0], {
        ownPicture: false, stretchVideo: true, menuCorner: 0, simFps: 1
    });
    delete state.name;
    const DEFAULTS = Object.assign({}, state);
    const views = [];           // redraw functions of the controls on screen
    let ownChange = false;      // true while this menu is the one changing something
    const set = (key, val) => {
        const outer = ownChange;
        ownChange = true;
        try { window.livelyPropertyListener(key, val); } finally { ownChange = outer; }
    };
    // Only these are up to Lively. It also keeps old copies of a wallpaper's settings and sends
    // them at every start; without this filter they would overwrite what was set in the menu.
    const FROM_LIVELY = ['menuCorner', 'imgSelect', 'presetCode'];

    let saveTimer = 0;
    function save() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try { const kept = Object.assign({}, state); delete kept.menuCorner;      // that one belongs to Lively
                localStorage.setItem(STORAGE_KEY, JSON.stringify(kept)); } catch (e) { /* storage blocked */ }
        }, 300);
    }

    // Lively repeats its stored values at every start, so only a value that differs from
    // the last one counts as something the user just did.
    let waiting = [];           // arrived before the menu was ready
    function fromLively(key, val) {
        if (!root) { waiting.push([key, val]); return; }
        let last = null;
        try { last = localStorage.getItem(STORAGE_KEY + '.' + key); localStorage.setItem(STORAGE_KEY + '.' + key, val || ''); } catch (e) { /* storage blocked */ }
        if (last === (val || '')) return;
        if (key === 'imgSelect' && last !== null) { set('bgImgChk', true); set('ownPicture', true); }    // a new picture should also be visible
        if (key === 'presetCode' && val) importCode(val);
    }

    // ===== undo ==============================================================
    // Remembers all settings before a look, a reset or an imported code replaces them.
    const HISTORY_MAX = 10;
    let past = [], future = [];
    const snapshot = () => { const s = Object.assign({}, state); delete s.menuCorner; return s; };
    // Settings kept or shared before there were click effects don't mention them
    const NO_CLICKS = { clickGas: false, clickInk: false, clickTorch: false, clickSplash: false, clickStunt: false, clickGhosts: false };
    const restore = (s) => { s = Object.assign({}, NO_CLICKS, s); Object.keys(s).forEach((k) => { if (k in DEFAULTS) set(k, within(k, s[k])); }); };
    const START = Object.assign({}, DEFAULTS); delete START.menuCorner; delete START.simFps;    // both belong to the computer, not to a look
    const resetAll = () => restore(START);      // the look "Default" and "Reset all" are the same thing
    function keepHistory() {
        try { localStorage.setItem(STORAGE_KEY + 'History', JSON.stringify({ past, future })); } catch (e) { /* storage blocked */ }
        refresh();
    }
    function replaceAll(change) {
        past = past.concat(snapshot()).slice(-HISTORY_MAX); future = [];
        change(); keepHistory();
    }
    function undo() { if (past.length) { future.push(snapshot()); restore(past.pop()); keepHistory(); } }
    function redo() { if (future.length) { past.push(snapshot()); restore(future.pop()); keepHistory(); } }

    // ===== settings as a code ================================================
    // FLUIDS1.<settings as base64>.<checksum>. Codes may come from strangers, so nothing
    // is taken over unless name, type and range are right.
    const CODE_HEAD = 'FLUIDS1';
    const LIMITS = {
        simFps: [0, 3, 1], simSpeed: [10, 200], densityDiffusion: [0, 40], velocityDiffusion: [0, 400], pressure: [0, 100], vorticity: [0, 50],
        splatRadius: [.5, 50], autoAnimateStrength: [0, 3, 1], randomSplatInterval: [.1, 60], colorPalette: [0, 11, 1], paletteBrightness: [0, 100],
        colorEffect: [0, 2, 1], effectSpeed: [1, 60], bloomEnable: [0, 3, 1], bloomIntensity: [1, 100], bloomThreshold: [0, 100],
        sunRaysWeight: [30, 100], ghostCount: [0, 10, 1], ghostBehavior: [0, 2, 1], ghostTrail: [0, 100], ghostLife: [5, 61], inkLight: [0, 100], bgBrightness: [0, 100], pictureBrightness: [0, 100], lookPicture: [0, LOOK_PICTURES.length - 1, 1],
        wind: [-100, 100], gravity: [-100, 100], weather: [0, 100], blackHoleSpawnRate: [0, 4, 1], cursorBehavior: [0, 3, 1],
        flameEmitterForce: [0, 150], flameBuoyancy: [0, 100], flameHeight: [0, 100], smokeAmount: [0, 100], smokeOpacity: [0, 100],
        flameEmitterWidth: [0, 100], flameBurstGap: [0, 100], soundSensitivity: [0, 100],
        fountainPower: [0, 100], fountainRate: [0, 100], splashPower: [0, 100], splashRate: [0, 100],
        waterLevel: [15, 100], waveHeight: [0, 100], inkWeight: [-100, 100], spray: [0, 100], mist: [0, 100], swampGas: [0, 100], vents: [0, 100], stars: [0, 100], dust: [0, 100]
    };
    const within = (k, v) => { if (k === 'cursorBehavior' && v === 1) return 0; const limit = LIMITS[k]; return limit && typeof v === 'number' ? clamp(limit[2] ? Math.round(v) : v, limit[0], limit[1]) : v; };
    // These belong to a computer, not to a look.
    const NOT_SHARED = ['menuCorner', 'quality', 'simResolution', 'simFps', 'bgImgChk', 'ownPicture', 'stretchVideo'];
    function checksum(text) { let n = 7; for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 1679616; return n.toString(36); }
    function exportCode() {
        const s = {}; Object.keys(DEFAULTS).forEach((k) => { if (!NOT_SHARED.includes(k)) s[k] = state[k]; });
        const body = btoa(JSON.stringify(s)).replace(/=+$/, '');
        return CODE_HEAD + '.' + body + '.' + checksum(body);
    }
    function readCode(text) {
        const [head, body, sum] = String(text).replace(/\s+/g, '').split('.');
        if (head !== CODE_HEAD || !body || checksum(body) !== sum) return null;
        let raw; try { raw = JSON.parse(atob(body)); } catch (e) { return null; }
        const s = {};
        Object.keys(DEFAULTS).forEach((k) => {
            if (!raw || NOT_SHARED.includes(k) || !Object.prototype.hasOwnProperty.call(raw, k) || typeof raw[k] !== typeof DEFAULTS[k]) return;
            const v = raw[k];
            if (typeof v === 'boolean' || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))) s[k] = v;
            else if (typeof v === 'number' && LIMITS[k]) s[k] = within(k, v);
        });
        return Object.keys(s).length ? s : null;
    }
    let codeNote = '';
    function sayCode(text) { codeNote = text; refresh(); }
    function importCode(text) {
        const s = readCode(text);
        if (!s) return sayCode('That is not a complete preset code.');
        replaceAll(() => restore(s));
        sayCode('Preset loaded. Undo brings your old settings back.');
    }
    function copyCode() {
        const code = exportCode(), done = () => sayCode('Code copied. Paste it anywhere to keep or share it.');
        const oldWay = () => {
            const area = el('textarea', '', document.body); area.value = code; area.style.cssText = 'position:fixed;left:-99em';
            area.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* refused */ }
            area.remove();
            if (ok) done(); else sayCode('Copying is blocked here.');
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, oldWay); else oldWay();
    }
    function pasteCode() {
        const blocked = () => sayCode('The clipboard is blocked here. Paste the code into \u201cPreset code\u201d in Lively instead.');
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(importCode, blocked); else blocked();
    }

    // Every change passes through here, whether it comes from the menu, a preset or Lively.
    function wrapListener() {
        const apply = window.livelyPropertyListener;
        window.livelyPropertyListener = function (key, val) {
            // fluidDraft: set by a test page that changes settings from outside the menu
            if (!ownChange && !window.fluidDraft && !FROM_LIVELY.includes(key)) return;
            if (key !== 'presetCode') apply(key, val);
            if (!ownChange && (key === 'imgSelect' || key === 'presetCode')) fromLively(key, val);
            if (key in DEFAULTS) { state[key] = val; save(); }
            if (key === 'menuCorner') placeMenu();
            refresh();
        };
    }
    let refreshQueued = false;
    function refresh() {
        if (refreshQueued) return;
        refreshQueued = true;
        requestAnimationFrame(() => { refreshQueued = false; views.forEach((v) => v()); });
    }

    // ===== small helpers =====================================================
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const TAU = Math.PI * 2;
    function el(tag, cls, parent, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        if (parent) parent.appendChild(e);
        return e;
    }
    const ICONS = {
        flame: '<path d="M12.5 1.5c.8 4.2 6 6.3 6 12.3a6.5 6.5 0 0 1-13 0c0-3.2 2-4.6 2.6-7.6 1.5.9 2.2 2 2.5 3.3 1.4-2 2-4.8 1.9-8z"/>',
        ghost: '<path fill-rule="evenodd" d="M4.5 21.5V10a7.5 7.5 0 0 1 15 0v11.5L17 19.4l-2.5 2.1-2.5-2.1-2.5 2.1L7 19.4zM9.3 8.5a1.4 1.9 0 1 0 .01 0zm5.4 0a1.4 1.9 0 1 0 .01 0z"/>',
        fish: '<path fill-rule="evenodd" d="M1.5 12.5C5 6 11.5 5.5 16 9.8L22.5 6v12L16 14.7C11.5 19 5 18.5 1.5 12.5zM7 10a1.2 1.2 0 1 0 .01 0z"/>',
        bubble: '<path fill-rule="evenodd" d="M12 3a9 9 0 1 0 .01 0zm0 2a7 7 0 1 1-.01 0zM8.5 7.5a2 2 0 1 0 .01 0z"/>',
        planet: '<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="11" ry="3.6" transform="rotate(-24 12 12)" fill="none" stroke="currentColor" stroke-width="1.6"/>',
        particles: '<circle cx="8.5" cy="14.5" r="6"/><circle cx="17.8" cy="8" r="3.7"/><circle cx="9.5" cy="4.2" r="2"/><circle cx="19" cy="17.5" r="2.3"/>',
        wind: '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M2 9h11.5a3.2 3.2 0 1 0-3-4.3M2 13.5h17a2.8 2.8 0 1 1-2.6 3.8M2 18h8.5a2.3 2.3 0 1 1-2.1 3.2"/>',
        note: '<path d="M8.5 17.5V4.5l11-2.5v13.5h-2V6.8l-7 1.6v9.1z"/><ellipse cx="7.3" cy="18" rx="3.3" ry="2.7"/><ellipse cx="16.3" cy="16" rx="3.3" ry="2.7"/>',
        drop: '<path d="M12 1.5c3.5 5 7 8.3 7 13a7 7 0 0 1-14 0c0-4.7 3.5-8 7-13z"/>',
        knob: '<rect x="7" y="3" width="10" height="18" rx="3"/>',
        palette: '<path fill-rule="evenodd" d="M12 2.5a10 9.5 0 0 0 0 19c2 0 2.6-1.3 2-2.7-.8-2 .3-3.3 2.3-3.3h2.7c2 0 3-1.3 3-3.5 0-5.3-4.5-9.5-10-9.5zM6.5 10a1.6 1.6 0 1 0 .01 0zm3.3-4.3a1.6 1.6 0 1 0 .01 0zm5 0a1.6 1.6 0 1 0 .01 0zm3.2 4a1.6 1.6 0 1 0 .01 0z"/>',
        picture: '<path fill-rule="evenodd" d="M4 3.5h16A2 2 0 0 1 22 5.5v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM4.2 17.8h15.6l-5-7.3-3.7 5-2.3-2.7zM8 6.7a1.8 1.8 0 1 0 .01 0z"/>',
        warn: '<path fill-rule="evenodd" d="M12 2.5 23 21.5H1zM10.9 9.5h2.2l-.4 6h-1.4zm1.1 7.2a1.2 1.2 0 1 0 .01 0z"/>',
        cursor: '<path d="M5 2v18.2l4.6-4.1 3.1 6.4 3.3-1.6-3.1-6.2 6.3-.6z"/>',
        gear: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="3.22 3.22"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="currentColor" stroke-width="3.4"/>'
    };
    const icon = (name) => '<svg viewBox="0 0 24 24" fill="currentColor">' + ICONS[name] + '</svg>';

    // One drag at a time, tracked on the window so it survives leaving the control.
    let drag = null;
    function onDrag(target, fn) {
        target.addEventListener('mousedown', (e) => {
            const move = (ev) => {
                const r = target.getBoundingClientRect();
                fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1), ev === e);
            };
            drag = move; move(e); e.preventDefault();
        });
    }
    function onPress(target, fn) { target.addEventListener('mousedown', (e) => { e.preventDefault(); fn(e); }); }

    // ===== controls ==========================================================
    // slider('key', 'Label', min, max, { ends: ['low', 'high'], show: v => text })
    // Drift moves these four on its own; their sliders show the live value as a second mark.
    const DRIFTING = ['densityDiffusion', 'velocityDiffusion', 'vorticity', 'splatRadius'];
    let driftMarks = [];
    function moveDriftMarks() {
        const drift = window.fluidGetDriftState();
        driftMarks.forEach((d) => {
            d.live.style.display = drift.active ? '' : 'none';
            d.live.style.left = clamp((drift.values[d.key] - d.min) / (d.max - d.min), 0, 1) * 100 + '%';
        });
    }
    const slider = (key, label, min, max, o) => (box) => {
        o = o || {};
        const head = el('div', 'c-label', box); el('span', '', head, label); const num = el('b', '', head);
        const track = el('div', 'c-track', box), fill = el('div', 'c-fill', track), thumb = el('div', 'c-thumb', track);
        thumb.innerHTML = icon(theme.thumb);
        if (DRIFTING.includes(key)) { const live = el('div', 'c-live', track); driftMarks.push({ live, key, min, max }); }
        if (o.ends) { const n = el('div', 'c-ends', box); el('span', '', n, o.ends[0]); el('span', '', n, o.ends[1]); }
        const step = o.step || 1;
        onDrag(track, (x) => set(key, Math.round((min + x * (max - min)) / step) * step));
        views.push(() => {
            const p = clamp((state[key] - min) / (max - min), 0, 1) * 100 + '%';
            fill.style.width = p; thumb.style.left = p;
            num.textContent = o.show ? o.show(state[key]) : Math.round(state[key] * 10) / 10;
        });
    };
    const toggle = (key, label, note) => switchOf(label, () => !!state[key], (v) => set(key, v), note);
    const switchOf = (label, get, put, note) => (box) => {
        const s = el('div', 'c-switch', box), i = el('i', '', s); i.innerHTML = icon(theme.thumb);
        const t = el('span', '', s, label); if (note) el('small', '', t, note);
        onPress(s, () => put(!get()));
        views.push(() => s.classList.toggle('on', get()));
    };
    const choice = (key, label, items) => (box) => {
        if (label) el('div', 'c-label', box, label);
        const seg = el('div', 'c-seg', box);
        const cells = items.map((name, i) => { const c = el('span', '', seg, name); onPress(c, () => set(key, i)); return c; });
        views.push(() => cells.forEach((c, i) => c.classList.toggle('on', state[key] === i)));
    };

    const PALETTES = ['Custom', 'Rainbow', 'Ocean', 'Fire', 'Forest', 'Sunset', 'Synthwave', 'Aurora', 'Desert', 'Toxic', 'Cosmic', 'Mono'];
    const hsvCss = (c) => { const p = HSVtoRGB(c.h, c.s, c.v); return 'rgb(' + [p.r, p.g, p.b].map((n) => Math.round(n * 255)) + ')'; };
    const palettes = (label) => (box) => {
        if (label) el('div', 'c-label', box, label);
        const grid = el('div', 'c-pals', box);
        // Rainbow goes last: next to Custom the two are easily mixed up.
        const cells = PALETTES.map((_, i) => i).filter((i) => i !== 1).concat(1).map((i) => {
            const name = PALETTES[i], c = el('div', 'c-pal', grid), swatch = el('u', '', c); el('span', '', c, name);
            onPress(c, () => set('colorPalette', i));
            return { c, swatch, i };
        });
        views.push(() => cells.forEach(({ c, swatch, i }) => {
            const cols = i ? COLOR_PALETTES[PALETTE_NAMES[i]].map(hsvCss) : [1, 2, 3].map((n) => state['customColor' + n]);
            swatch.style.background = 'linear-gradient(100deg,' + cols.join() + ')';
            c.classList.toggle('on', state.colorPalette === i);
        }));
    };

    const toHex = (h, s, v) => { const c = HSVtoRGB(h, s, v); return '#' + [c.r, c.g, c.b].map((n) => Math.round(n * 255).toString(16).padStart(2, '0')).join(''); };
    const colors = (label, keys, onlyIf) => (box) => {
        el('div', 'c-label', box, label);
        const row = el('div', 'c-colors', box), mix = el('div', 'c-mix', box);
        let cur = keys[0];
        const hsv = {};
        const read = (k) => {
            const c = hexToRgb(state[k]);
            // from black, start at 75 / 75 so that the first touch of Hue already shows
            if (state[k] === '#000000' && !(hsv[k] && hsv[k].v === 0)) return { h: 0, s: .75, v: .75 };
            // keep hue and saturation while the color is black or grey
            if (!hsv[k] || toHex(hsv[k].h, hsv[k].s, hsv[k].v) !== state[k].toLowerCase()) hsv[k] = rgbToHSV(c.r / 255, c.g / 255, c.b / 255);
            return hsv[k];
        };
        const cells = keys.map((k) => { const c = el('div', 'c-color', row); onPress(c, () => { cur = k; refresh(); }); return c; });
        const bars = [['h', 'Hue'], ['s', 'Saturation'], ['v', 'Brightness']].map(([p, name]) => {
            const d = el('div', '', mix); el('div', 'c-label', d, name);
            const track = el('div', 'c-track', d), thumb = el('div', 'c-thumb', track); thumb.innerHTML = icon(theme.thumb);
            onDrag(track, (x) => {
                const c = Object.assign({}, read(cur)); c[p] = Math.min(x, p === 'h' ? .999 : 1);
                hsv[cur] = c; set(cur, toHex(c.h, c.s, c.v));
            });
            return { p, thumb };
        });
        views.push(() => {
            if (onlyIf) box.style.display = onlyIf() ? '' : 'none';
            cells.forEach((c, i) => { c.style.background = state[keys[i]]; c.classList.toggle('on', keys.length > 1 && keys[i] === cur); });
            const c = read(cur);
            bars.forEach((b) => { b.thumb.style.left = c[b.p] * 100 + '%'; });
        });
    };
    let lastGhosts = 2;
    const ghostSwitch = switchOf('Haunting', () => state.ghostCount > 0, (v) => {
        if (!v) lastGhosts = state.ghostCount;
        set('ghostCount', v ? lastGhosts : 0);
    });
    // Facts only: the cost follows from the grid sizes, the frame rate is measured here.
    let fps = 0, counted = 0, countedFrom = 0;
    function countFrames(now) {
        if (now - countedFrom >= 1000) { fps = Math.round((framesDrawn - counted) * 1000 / (now - countedFrom)); counted = framesDrawn; countedFrom = now; if (open && theme.id === 'system') refresh(); }
        requestAnimationFrame(countFrames);
    }
    requestAnimationFrame(countFrames);
    const perfNote = (box) => {
        box.classList.add('m-wide', 'm-warn');
        el('i', '', box).innerHTML = icon('warn'); const text = el('span', '', box);
        views.push(() => {
            const heavy = state.quality === 0 || state.simResolution === 0;
            box.classList.toggle('heavy', heavy);
            text.textContent = 'Higher settings lead to more power consumption and higher CPU/GPU load. Each step up in ink or flow calculates 4 times as many cells.' + (fps ? ' Measured right now: ' + fps + ' frames per second.' : '');
        });
    };
    // Scenes: the background picture itself, in the shape of the screen. Press it to switch it on or off.
    function pictureField(box) {
        const field = el('div', 'm-picture', box), bar = el('div', 'm-picbar');
        field.style.aspectRatio = innerWidth + ' / ' + innerHeight;
        let shown = null, media = null, found = false;
        const empty = el('div', 'm-picempty', field, 'No picture yet');
        field.appendChild(bar);
        const stretch = el('div', 'm-stretch', box);         // only for videos
        toggle('stretchVideo', 'Stretch to fit')(stretch);
        el('p', 'm-note', box, 'Your own picture can only be changed in Lively: open Customize for this wallpaper and pick a file under “Background picture or video”.');
        const name = el('div', 'm-picname', bar); el('b', '', name, 'Background picture or video'); const file = el('small', '', name);
        switchOf('', () => state.bgImgChk && found, () => {})(el('div', '', bar));
        onPress(field, () => { if (found) set('bgImgChk', !state.bgImgChk); });
        // Only when the look brings a picture and there is one of your own to choose between
        const source = el('div', 'c-seg m-picsource', field);
        const sources = ['From the look', 'My own'].map((label, i) => { const s = el('span', '', source, label); onPress(s, (e) => { e.stopPropagation(); set('ownPicture', i === 1); }); return s; });
        views.push(() => {
            source.style.display = state.lookPicture && _bgImagePath ? '' : 'none';
            sources.forEach((s, i) => s.classList.toggle('on', state.ownPicture === (i === 1)));
            if (currentPicture() !== shown) {
                shown = currentPicture(); found = false; if (media) media.remove(); media = null;
                if (shown) {
                    const mine = media = document.createElement(isVideoFile(shown) ? 'video' : 'img');
                    const ready = () => { if (media === mine) { found = true; refresh(); } };
                    if (mine.tagName === 'VIDEO') { mine.muted = true; mine.preload = 'auto'; mine.onloadeddata = ready; }   // a still is enough here
                    else mine.onload = ready;
                    mine.src = backgroundUrl(shown); field.prepend(mine);
                }
            }
            if (media) { media.style.display = found ? '' : 'none'; media.style.filter = 'brightness(' + (1 - .6 * backgroundShade()) + ')'; }
            const video = found && media.tagName === 'VIDEO', size = video && centeredSize(media);
            if (video) { media.style.width = size ? size.width / innerWidth * 100 + '%' : ''; media.style.height = size ? size.height / innerHeight * 100 + '%' : ''; }
            stretch.style.display = video ? '' : 'none';
            field.style.backgroundColor = size ? state.bgColor : '';
            empty.style.display = found ? 'none' : '';
            const look = usedLookPicture();
            file.textContent = !found ? '' : (look && look.credit ? 'Photo: ' + look.credit : shown.split(/[\\/]/).pop()) + (state.bgImgChk ? '' : ' (off)');
            field.classList.toggle('off', !state.bgImgChk);
        });
    }
    // Scenes: every complete look as a card with its picture, or its colors where it has none.
    function sceneCards(box) {
        el('div', 'c-label', box, 'Complete looks');
        const grid = el('div', 'm-scenes', box);
        LOOKS.forEach((look) => {
            const card = el('div', 'c-scene', grid), stage = el('u', '', card); el('span', '', card, look.name);
            const picture = LOOK_PICTURES[look.values.lookPicture];
            if (picture) stage.style.backgroundImage = 'url(' + backgroundUrl('looks/small/' + picture.file) + ')';
            else {
                const palette = COLOR_PALETTES[PALETTE_NAMES[look.values.colorPalette]];
                const inks = palette ? palette.map(hsvCss) : [1, 2, 3].map((n) => look.values['customColor' + n] || state['customColor' + n]);
                stage.style.background = inks.slice(0, 3).map((ink, i) => 'radial-gradient(circle at ' + [22, 52, 80][i] + '% ' + [62, 34, 66][i] + '%, ' + ink + ', transparent 38%)').join(',') + ',' + look.values.bgColor;
            }
            onPress(card, () => replaceAll(look.load));
            views.push(() => card.classList.toggle('on', Object.keys(look.values).every((k) => !(k in state) || PER_COMPUTER.includes(k) || state[k] === look.values[k])));
        });
    }
    const PER_COMPUTER = ['quality', 'simResolution', 'simFps'];
    const trio = (...fns) => (box) => { box.classList.add('m-wide', 'm-trio'); fns.forEach((f) => f(el('div', '', box))); };
    const wide = (fn) => (box) => { box.classList.add('m-wide'); fn(box); };

    // ===== hero widgets: one hands-on instrument per theme ===================
    // hero({ hint, draw(ctx, w, h, t), press(x, y, first) })   x, y are 0..1

    // Flames: grab the fire. Up / down sets its height, sideways its width.
    const FLAME_TOP = .06, FLAME_BASE = .93;
    // Like the real fire, every flame bursts on its own after a random pause, only a bit quicker.
    // The pause grows with the number of flames, so a wide fire does not burst more often than a narrow one.
    const BURST_TIME = .55;     // seconds from the first spark until the flame is gone
    const bursts = [];
    let burstClock = 0;
    function flameBursts(count, t) {
        const dt = clamp(t - burstClock, 0, .1), longest = state.flameBurstGap / 100 * 1.6 * count;
        burstClock = t;
        for (let i = 0; i < count; i++) {
            const b = bursts[i] || (bursts[i] = { age: 9, pause: Math.random() * longest });
            b.age += dt;
            if (b.age < BURST_TIME) continue;
            b.pause = Math.min(b.pause, longest) - dt;
            if (b.pause <= 0) { b.age = 0; b.pause = Math.random() * longest; }
        }
    }
    const hearth = {
        hint: 'Grab the fire. Pull it up to make it taller, sideways to make it wider.',
        press(x, y) {
            if (!state.flameMode) set('flameMode', true);
            set('flameHeight', Math.round(clamp((.8 - y) / (.8 - FLAME_TOP), 0, 1) * 100));
            set('flameEmitterWidth', Math.round(clamp(Math.abs(x - .5) * 2 / .86, 0, 1) * 100));
        },
        draw(c, w, h, t) {
            const on = state.flameMode, half = w * .43 * Math.max(.05, state.flameEmitterWidth / 100), base = h * FLAME_BASE;
            const top = h * (FLAME_TOP + (.8 - FLAME_TOP) * (1 - state.flameHeight / 100));
            c.fillStyle = '#2a120a'; c.fillRect(0, base, w, h);
            // unlit range of the grate
            c.fillStyle = 'rgba(255,170,90,.25)'; c.fillRect(w * .07, base - 2, w * .86, 3);
            const n = Math.max(3, Math.round(half / h * 7)), step = half * 2 / n, constant = !on || !state.flameBurstGap;
            if (!constant) flameBursts(n, t);
            const layers = on ? [['#8f1a06', 1, 0], ['#e8480c', .8, 2], ['#ff9a1f', .55, 4], ['#ffe9a8', .28, 6]] : [['#4a3a36', 1, 0]];
            layers.forEach(([col, k, seed]) => {
                c.fillStyle = col; c.beginPath(); c.moveTo(w / 2 - half, base);
                for (let i = 0; i < n; i++) {
                    const x0 = w / 2 - half + i * step, mid = (i + .5) / n * 2 - 1;
                    const lick = .8 + (on ? .2 * Math.sin(t * (5 + i % 3) + i * 2.1 + seed) : 0);
                    // a burst shoots up and dies down, in between only embers glow
                    const age = constant ? 0 : bursts[i].age / BURST_TIME;
                    const gust = constant ? 1 : .07 + .93 * (age < .2 ? Math.sin(age / .2 * Math.PI / 2) : Math.pow(Math.max(0, 1 - (age - .2) / .8), 1.6));
                    const y = base - (base - top) * k * gust * lick * (1 - .55 * mid * mid);
                    const tip = x0 + step * (.5 + (on ? .18 * Math.sin(t * 3 + i + seed) : 0));
                    c.bezierCurveTo(x0 - step * .12, base - (base - y) * .45, tip - step * .05, y + (base - y) * .35, tip, y);
                    c.bezierCurveTo(tip + step * .1, y + (base - y) * .4, x0 + step * 1.12, base - (base - y) * .4, x0 + step, base);
                }
                c.fill();
            });
            c.setLineDash([h * .02, h * .03]); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,190,130,.55)';
            c.beginPath(); c.moveTo(w / 2, top); c.lineTo(w / 2 + half, top); c.lineTo(w / 2 + half, base); c.stroke(); c.setLineDash([]);
            handle(c, w / 2 + half, top, h);
        }
    };

    // Ghosts: a night yard with ten places. Press one to set how many haunt it.
    const yard = {
        hint: 'Press a spot to call that many ghosts. Press the last ghost to send it away. The candles show how long each one has left.',
        press(x, y, first) {
            const n = clamp(Math.ceil(x * 10), 1, 10);
            const v = first && n === state.ghostCount ? n - 1 : n;
            if (first || drag.moved !== undefined && v !== drag.moved) { if (v !== state.ghostCount) set('ghostCount', v); }
            if (drag) drag.moved = n;
        },
        draw(c, w, h, t) {
            const speed = [3.6, 1.8, .7][state.ghostBehavior], cell = w / 10;
            c.fillStyle = 'rgba(214,240,255,.16)'; c.beginPath(); c.arc(w * .84, h * .24, h * .15, 0, TAU); c.fill();
            c.fillStyle = 'rgba(8,14,26,.75)'; c.beginPath(); c.moveTo(0, h);
            for (let i = 0; i <= 40; i++) c.lineTo(i / 40 * w, h * (.86 + .03 * Math.sin(i * .5)));
            c.lineTo(w, h); c.fill();
            for (let i = 0; i < 10; i++) {
                const x = (i + .5) * cell, r = cell * .4, here = i < state.ghostCount;
                c.fillStyle = 'rgba(160,190,205,.28)'; c.beginPath();
                c.moveTo(x - r * .6, h * .87); c.lineTo(x - r * .6, h * .76); c.arc(x, h * .76, r * .6, Math.PI, 0); c.lineTo(x + r * .6, h * .87); c.fill();
                const g = ghosts[i], there = here && g ? g.presence() : 0;
                if (here && g) {        // a candle on the grave burns down with the ghost's life
                    const left = g.absent > 0 ? 0 : g.lifetime() === Infinity ? 1 : 1 - g.used, tall = r * (.12 + .6 * left), foot = h * .87;
                    c.fillStyle = '#efe6cf'; c.fillRect(x - r * .11, foot - tall, r * .22, tall);
                    if (there > 0) { c.fillStyle = 'rgba(255,196,92,' + (.35 + .65 * there) + ')'; c.beginPath(); c.ellipse(x, foot - tall - r * .2, r * .1, r * (.2 + .03 * Math.sin(t * 9 + i)), 0, 0, TAU); c.fill(); }
                }
                if (there <= 0) continue;
                c.globalAlpha = there;
                const y = h * (.45 + .07 * ((i * 7) % 3 - 1)) + Math.sin(t * speed + i * 1.9) * h * .05;
                c.fillStyle = 'rgba(214,255,238,.92)'; c.beginPath(); c.moveTo(x - r, y + r * 1.5); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 1.5);
                for (let k = 0; k < 4; k++) c.quadraticCurveTo(x + r - (k + .5) * r / 2, y + r * (1.5 + .5 * Math.sin(t * speed * 1.6 + k * 1.6 + i)), x + r - (k + 1) * r / 2, y + r * 1.5);
                c.fill();
                c.fillStyle = '#10202a'; const sleepy = state.ghostBehavior === 2;
                [-.35, .35].forEach((d) => { c.beginPath(); c.ellipse(x + d * r, y - r * .05, r * .15, r * (sleepy ? .05 : .22), 0, 0, TAU); c.fill(); });
                c.globalAlpha = 1;
            }
        }
    };

    // Underwater: one bubble on the waterline. Up / down is the level, sideways the waves.
    const specks = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() }));
    const TANK = 60, tank = Array.from({ length: TANK }, () => ({ y: 0, v: 0 }));
    const WATER_LOW = 15;
    const bubble = {
        hint: 'Move the bubble: up and down for the water level, left and right for calm or rough waves.',
        time: 0, last: 0,
        lineAt: () => .1 + (100 - state.waterLevel) / (100 - WATER_LOW) * .74,
        press(x, y, first) {
            const line = this.lineAt(), n = Math.round(x * (TANK - 1));
            set('waterLevel', Math.round(clamp(100 - (y - .1) / .74 * (100 - WATER_LOW), WATER_LOW, 100)));
            set('waveHeight', Math.round(clamp((x - .09) / .82, 0, 1) * 100));
            if (!first) tank.forEach((c, i) => { c.v += (line - this.lineAt()) * 6 * Math.exp(-((i - n) * (i - n)) / 10); });
        },
        ripple(dt, t) {
            for (let s = 0; s < 3; s++) {
                tank.forEach((c, i) => {
                    const l = tank[Math.max(0, i - 1)].y, n = tank[Math.min(TANK - 1, i + 1)].y;
                    c.v += ((l - 2 * c.y + n) * 420 - c.y * 2 - c.v * 1.1 + state.waveHeight * .005 * Math.sin(i * .32 - t * 6.5)) * dt / 3;
                });
                tank.forEach((c) => { c.y = clamp(c.y + c.v * dt / 3, -.1, .1); });
            }
        },
        draw(c, w, h, t) {
            const dt = Math.min(.05, t - this.time); this.time = t; this.ripple(dt, t);
            const top = this.lineAt() * h;
            const wave = (x) => { const p = clamp(x / w, 0, 1) * (TANK - 1), i = Math.min(TANK - 2, Math.floor(p)); return top - (tank[i].y * (1 - p + i) + tank[i + 1].y * (p - i)) * h; };
            const outline = (dy) => { for (let x = 0; x <= w + 1; x += w / 60) c.lineTo(x, wave(x + dy * .6) - dy); };
            c.globalAlpha = state.waterMode ? 1 : .45;
            c.fillStyle = 'rgba(150,235,235,.30)'; c.beginPath(); c.moveTo(0, h); outline(h * .05); c.lineTo(w, h); c.fill();      // top of the water
            const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#1c8f9c'); g.addColorStop(1, '#06344a');
            c.fillStyle = g; c.beginPath(); c.moveTo(0, h); outline(0); c.lineTo(w, h); c.fill();
            c.save(); c.clip();
            for (let i = 0; i < 5; i++) {
                const x = w * (.1 + i * .22) + Math.sin(t * .4 + i) * w * .03;
                c.fillStyle = 'rgba(190,255,250,' + (.01 + state.bgBrightness / 900) + ')';
                c.beginPath(); c.moveTo(x, top - h * .1); c.lineTo(x + w * .07, top - h * .1); c.lineTo(x - w * .04, h); c.lineTo(x - w * .2, h); c.fill();
            }
            c.fillStyle = 'rgba(210,255,250,.6)';
            specks.forEach((s) => { s.y = (s.y + .012 * dt * s.r + 1) % 1; c.beginPath(); c.arc((s.x + .01 * Math.sin(t + s.r * 9)) * w, s.y * h, s.r * h * .007, 0, TAU); c.fill(); });
            c.restore();
            c.beginPath(); outline(0); c.strokeStyle = '#e6feff'; c.lineWidth = h * .012; c.stroke();
            const x = w * (.09 + .82 * state.waveHeight / 100), y = clamp(wave(x), h * .1, h * .88), r = h * .085;
            c.strokeStyle = 'rgba(223,252,255,.4)'; c.lineWidth = h * .008; c.setLineDash([h * .02, h * .03]);
            c.beginPath(); c.moveTo(x, h * .03); c.lineTo(x, h * .97); c.stroke(); c.setLineDash([]);
            c.strokeStyle = '#e6feff'; c.lineWidth = h * .018; c.fillStyle = 'rgba(10,80,95,.85)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = '#e6feff'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .2, 0, TAU); c.fill();
            c.globalAlpha = 1;
        }
    };

    // Particles: five portholes, each with a little world of its own. The ring around it shows how much there is.
    const seeds = Array.from({ length: 60 }, () => ({ a: Math.random(), b: Math.random(), c: Math.random(), d: Math.random() }));
    const disc = (c, x, y, r, col, alpha) => { c.globalAlpha = alpha; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    const ring = (c, x, y, r, col, alpha, thick) => { c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = thick; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
    // Each draws into a circle around 0, 0 with the radius 1; k = amount 0-1
    const WORLDS = [
        { key: 'swampGas', at: [.19, .27], col: '#d3f26a', back: '#141c04', draw(c, k, t, col) {        // out of the depth, towards you
            seeds.slice(0, Math.ceil(k * 34)).forEach((s) => {
                const up = (t * (.16 + .12 * s.c) + s.d) % 1, near = .15 + .85 * up * up, far = Math.sqrt(s.b) * .95, x = Math.cos(s.a * TAU) * far * near, y = Math.sin(s.a * TAU) * far * near, r = (.05 + .13 * s.c * s.c) * near;
                disc(c, x, y, r, col, .2 * up); ring(c, x, y, r, col, .2 + .7 * up, .018); disc(c, x - r * .35, y - r * .35, r * .2, '#fff', .8 * up);
            });
        } },
        { key: 'vents', at: [.5, .27], col: '#8fe9ff', back: '#03222e', draw(c, k, t, col) {            // columns from the ground, in bursts
            seeds.slice(0, 48).forEach((s, i) => {
                const vent = i % 3, turn = t * .22 + vent * .37, burst = Math.floor(turn), y = 1.05 - ((turn % 1) * 3.4 - s.b * 1.1);
                if (k < .02 || i / 48 > .3 + .7 * k || vent && k < vent * .33 || y > 1) return;
                const x = Math.sin(burst * 2.4 + vent * 2.1) * .55 + (s.a - .5) * (.12 + .16 * (1 - y)) + Math.sin(t * 5 + s.c * 30) * .02;
                ring(c, x, y, .02 + .045 * s.c * s.c, col, .85, .02);
            });
        } },
        { key: 'stars', at: [.81, .27], col: '#dfe3ff', back: '#0a0820', draw(c, k, t, col) {
            seeds.forEach((s, i) => {
                const far = Math.sqrt(s.a) * .95, x = Math.cos(s.b * TAU) * far, y = Math.sin(s.b * TAU) * far, on = i / 60 < .15 + .85 * k && k > 0;
                const beat = on ? .55 + .45 * Math.sin(t * (2 + 4 * s.c) + s.d * 40) * Math.sin(t * 1.3 + s.c * 20) : .3, r = (.012 + .03 * s.d * s.d * s.d) * (on ? .8 + .5 * beat : .8);
                disc(c, x, y, r * 2.6, col, .12 * beat); disc(c, x, y, r, i % 4 ? col : '#ffdcb8', beat);
            });
        } },
        { key: 'dust', at: [.345, .73], col: '#ffdfa6', back: '#1d1408', draw(c, k, t, col) {           // a sunbeam that dust drifts through
            c.globalAlpha = .13; c.fillStyle = col; c.beginPath(); c.moveTo(-.5, -1); c.lineTo(.1, -1); c.lineTo(1, .7); c.lineTo(.4, 1.2); c.fill();
            seeds.slice(0, Math.ceil(k * 60)).forEach((s) => {
                const x = ((s.a + t * .02 * (s.c - .3) + 10) % 1) * 2 - 1 + .06 * Math.sin(t * .7 + s.d * 20), y = ((s.b + t * .015 * (.4 + s.d)) % 1) * 2 - 1, lit = x * .85 - y * .75 < .55 && x * .85 - y * .75 > -.25 ? 1 : .35;
                const close = s.c > .85; disc(c, x, y, close ? .07 : .012 + .016 * s.c, col, lit * (close ? .16 : .45 + .45 * Math.sin(t * 2 * s.d + s.a * 30)));
            });
        } },
        { key: 'mist', at: [.655, .73], col: '#c4dcc8', back: '#0b1712', draw(c, k, t, col) {
            seeds.slice(0, 14).forEach((s) => {
                const x = ((s.a + t * .02 * (.5 + s.c)) % 1) * 3 - 1.5, y = s.b * 2 - 1, r = .5 + .4 * s.d, g = c.createRadialGradient(x, y, 0, x, y, r);
                g.addColorStop(0, col); g.addColorStop(1, 'rgba(196,220,200,0)'); c.globalAlpha = .32 * k; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
            });
        } }
    ];
    const portholes = {
        hint: 'Five little worlds. Drag up or down inside one for more or less of it.',
        held: null, size: .18,                 // radius as a share of the height
        press(x, y, first) {
            if (first) this.held = WORLDS.reduce((a, b) => Math.hypot(b.at[0] - x, b.at[1] - y) < Math.hypot(a.at[0] - x, a.at[1] - y) ? b : a);
            const v = Math.round(clamp((this.held.at[1] + this.size * .85 - y) / (this.size * 1.7), 0, 1) * 100);
            set(this.held.key, v < 4 ? 0 : v);
        },
        draw(c, w, h, t) {
            const r = h * this.size;
            WORLDS.forEach((world) => {
                const k = state[world.key] / 100, x = world.at[0] * w, y = world.at[1] * h;
                c.save(); c.translate(x, y); c.scale(r, r);
                c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fillStyle = world.back; c.fill();
                c.save(); c.clip(); world.draw(c, k, t, world.col); c.restore();
                ring(c, 0, 0, 1.07, world.col, .22, .05);
                if (k) { c.globalAlpha = 1; c.strokeStyle = world.col; c.lineWidth = .07; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 1.07, Math.PI / 2, Math.PI / 2 + TAU * Math.min(k, .9999)); c.stroke(); }
                c.restore();
            });
            c.globalAlpha = 1;
        }
    };

    // Cursor: ten small stages, one for each thing the mouse can do. Press one to switch it on or off.
    // Each draws into a box from -1 to 1; u runs from 0 to 1 again and again.
    const line = (c, points, col, alpha, thick) => { c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = thick; c.lineCap = c.lineJoin = 'round'; c.beginPath(); points.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); };
    const spook = (c, x, y, r, alpha) => { disc(c, x, y, r, '#c4f5dd', alpha); c.fillRect(x - r, y, 2 * r, r * 1.1); [-.4, .4].forEach((d) => disc(c, x + d * r, y, r * .18, '#10202a', alpha)); };
    // The first two are about moving the mouse and exclude each other; with neither, moving does nothing.
    // Ink that waits for a click only pushes until then, so "Push only" is lit as well.
    const inkWaits = () => state.clickInk || state.clickTorch;
    const CLICKS = [
        { name: 'Ink', note: 'Moving the mouse paints', on: () => state.cursorBehavior === 0 && !inkWaits(),
            press(on) { set('cursorBehavior', on ? 3 : 0); set('clickInk', false); set('clickTorch', false); },
            draw(c, u, t) {
                const cols = getCurrentPalette().map(hsvCss), at = (v) => [1.05 * Math.sin(v * 1.1), .5 * Math.sin(v * 2.2 + .6)];
                for (let i = 26; i >= 0; i--) { const p = at(t * 1.5 - i * .055); disc(c, p[0], p[1], .2 - .005 * i, cols[Math.floor(i / 9) % 3], .5 * (1 - i / 27)); }
            } },
        { name: 'Push only', note: 'Moves the ink, adds none', on: () => state.cursorBehavior === 2 || state.cursorBehavior === 0 && inkWaits(),
            press(on) { set('cursorBehavior', on ? 3 : 2); },
            draw(c, u) {
                const x = -2 + 4 * u;
                for (let i = 0; i < 11; i++) for (let k = 0; k < 5; k++) {
                    const px = -1.5 + i * .3, py = -.64 + k * .32, near = Math.exp(-((px - x) ** 2 + py * py) * 5), way = py || .08;
                    disc(c, px + .22 * near, py + Math.sign(way) * .3 * near, .045 + .04 * near, '#9fd0ff', .4 + .6 * near);
                }
            } },
        { key: 'clickInk', still: .7, name: 'Ink on press', note: 'Else it only pushes', draw(c, u) {
            const at = (v) => [-.85 + 1.5 * v, .32 * Math.sin(v * 7) - .1], trail = [];
            for (let v = 0; v < Math.min(u * 1.3, 1); v += .02) trail.push(at(v));
            if (trail.length > 1) { line(c, trail, '#3fd0e0', .35 * Math.min(1, (1 - u) * 6), .3); line(c, trail, '#a6f4f2', .9 * Math.min(1, (1 - u) * 6), .12); }
        } },
        { key: 'clickTorch', still: .35, name: 'Toggle ink', note: 'Click on, click off', draw(c, u, t) {
            const lit = clamp(Math.min(u, .7 - u) * 12, 0, 1), g = c.createRadialGradient(0, 0, 0, 0, 0, .8);
            [[0, '#fff0b8'], [.25, '#ffc04a'], [.55, 'rgba(240,92,16,.7)'], [1, 'rgba(200,40,8,0)']].forEach((s) => g.addColorStop(s[0], s[1]));
            c.globalAlpha = lit; c.fillStyle = g; c.fillRect(-.8, -.8, 1.6, 1.6);
        } },
        { key: 'clickToCreateBlackHole', name: 'Black hole', note: 'Hold to grow it', draw(c, u, t) {
            const r = .1 + .3 * Math.min(1, u * 1.6);
            c.globalAlpha = 1; c.save(); c.rotate(-.35); c.scale(1, .36); disc(c, 0, 0, r * 2.1, '#8a6bff', .55); disc(c, 0, 0, r * 1.6, '#ffb469', .9); c.restore();
            disc(c, 0, 0, r, '#000', 1); ring(c, 0, 0, r, '#ffe2b8', .9, .04);
        } },
        { key: 'confetti', name: 'Confetti', note: 'Fires both cannons', draw(c, u) {
            seeds.slice(0, 44).forEach((s, i) => {
                const side = i % 2 ? 1 : -1, x = side * (1.35 - (1.5 * s.a + .2) * (1 - Math.exp(-u * 6))), y = .95 - (1.2 + .8 * s.b) * (1 - Math.exp(-u * 7)) + u * u * 1.6;
                c.save(); c.translate(x, y); c.rotate(s.c * 6 + u * 9 * (s.d - .5)); c.globalAlpha = 1; c.fillStyle = s.d > .5 ? '#eef3f8' : '#9aa7b6'; c.fillRect(-.05, -.03, .1, .06 * Math.abs(Math.cos(u * 12 + s.a * 9)) + .01); c.restore();
            });
        } },
        { key: 'clickGas', name: 'Gas bubbles', note: 'Hold for more', draw(c, u) {
            seeds.slice(0, 9).forEach((s) => {
                const up = u * 1.35 - s.d * .3; if (up <= 0 || up > 1) return;
                const far = (.15 + .55 * Math.sqrt(s.b)) * (.4 + up), x = Math.cos(s.a * TAU) * far, y = Math.sin(s.a * TAU) * far, r = (.07 + .2 * s.c) * (.15 + .85 * up * up);
                disc(c, x, y, r, '#b8ea3c', .25); ring(c, x, y, r, '#d3f26a', .4 + .6 * up, .035); disc(c, x - r * .35, y - r * .35, r * .2, '#fff', .9);
            });
        } },
        { key: 'clickSplash', name: 'Splash', note: 'Somewhere on the screen', draw(c, u, t, turn) {
            const cols = getCurrentPalette().map(hsvCss), grow = 1 - Math.exp(-u * 9), fade = Math.min(1, (1 - u) * 2);
            c.save(); c.translate(1.1 * Math.sin(turn * 2.4), .3 * Math.sin(turn * 1.7 + 1)); c.scale(.72, .72);
            seeds.slice(0, 9).forEach((s, i) => { const a = i / 9 * TAU + turn * 1.7, far = (.2 + .45 * frac(s.a + turn * .37)) * grow; disc(c, Math.cos(a) * far, Math.sin(a) * far, (.07 + .13 * s.b) * (1 - .4 * u), cols[turn % 3], .85 * fade); });
            disc(c, 0, 0, .3 * grow, cols[turn % 3], .9 * fade); c.restore();
        } },
        { key: 'clickGhosts', name: 'Ghost rope', note: 'Hold to lead them', draw(c, u, t) {
            const at = (v) => [.62 * Math.cos(v), .5 * Math.sin(v * 2) - .08], hand = t * .9;
            for (let i = 4; i >= 0; i--) { const p = at(hand - .28 * (i + 1)); spook(c, p[0], p[1] + .04 * Math.sin(t * 5 - i), .13, .92 - i * .12); }
        } },
        { key: 'clickStunt', still: .75, name: 'Ghost stunt', note: 'They show a trick', draw(c, u) {
            const at = (v) => { const a = TAU * clamp(v * 1.8 - .4, 0, 1); return [-.95 + 1.9 * v + .3 * Math.sin(a), .22 - .36 * (1 - Math.cos(a))]; }, trail = [];
            for (let v = 0; v < u; v += .02) trail.push(at(v));
            if (trail.length > 1) line(c, trail, '#ff6fd8', .75 * Math.min(1, (1 - u) * 6), .07);
            const p = at(u); spook(c, p[0], p[1], .14, .95);
        } }
    ];
    const clickBoard = {
        gap: .018,
        press(x, y, first) {
            if (!first) return;
            const c = CLICKS[Math.min(4, Math.floor(y * 5)) * 2 + Math.min(1, Math.floor(x * 2))];
            if (c.key) set(c.key, !state[c.key]); else c.press(c.on());
        },
        draw(c, w, h, t) {
            const gap = w * this.gap, bw = (w - gap) / 2, bh = (h - 4 * gap) / 5, em = bh / 9.2;
            CLICKS.forEach((click, i) => {
                const x = (i % 2) * (bw + gap), y = Math.floor(i / 2) * (bh + gap), on = click.key ? !!state[click.key] : click.on(), pace = t / 3.2 + i * .37;
                c.save(); c.beginPath(); c.roundRect(x, y, bw, bh, em * .5); c.fillStyle = on ? 'rgba(47,98,217,.42)' : 'rgba(255,255,255,.06)'; c.fill(); c.clip();
                c.save(); c.beginPath(); c.rect(x, y, bw, bh * .7); c.clip(); c.translate(x + bw / 2, y + bh * .36); c.scale(bh * .36, bh * .36);
                if (!on) c.filter = 'grayscale(1) brightness(.6)';
                click.draw(c, on ? pace % 1 : click.still || .3, on ? t : i, Math.floor(pace)); c.restore();
                c.globalAlpha = 1; c.textAlign = 'center';
                c.fillStyle = on ? '#fff' : 'rgba(255,255,255,.72)'; c.font = '600 ' + em * 1.12 + 'px "Barlow Semi Condensed",sans-serif'; c.fillText(click.name, x + bw / 2, y + bh - em * 1.75);
                c.fillStyle = 'rgba(255,255,255,.72)'; c.font = '500 ' + em * .95 + 'px "Barlow Semi Condensed",sans-serif'; c.fillText(click.note, x + bw / 2, y + bh - em * .6);
                c.restore();
                if (on) { c.beginPath(); c.roundRect(x + 1.5, y + 1.5, bw - 3, bh - 3, em * .5); c.lineWidth = em * .16; c.strokeStyle = '#a9c8ff'; c.stroke(); }
            });
        }
    };

    // Environment: the kite flies in the wind, the sun behind it pulls the ink up or lets it fall.
    const straws = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() }));
    const kite = {
        hint: 'Pull the kite sideways for wind. Pull the sun up and the ink rises, pull it down and the ink falls.',
        time: 0, sway: 0, held: '',
        KITE: .37, SUN: .83, MID: .42,          // where both rest: no wind, no gravity
        press(x, y, first) {
            if (first) this.held = x > .7 && x > this.KITE + state.wind / 100 * .29 + .08 ? 'sun' : 'kite';
            const still = (v) => Math.abs(v) < 5 ? 0 : Math.round(v);
            if (this.held === 'sun') set('gravity', still(clamp((y - this.MID) / .3, -1, 1) * 100));
            else set('wind', still(clamp((x - this.KITE) / .29, -1, 1) * 100));
        },
        draw(c, w, h, t) {
            const vx = state.wind / 100, vy = state.gravity / 100, pace = state.simSpeed / 100, dt = Math.min(.05, t - this.time) * pace; this.time = t; this.sway += dt;
            const gust = state.weather > 0 ? .65 + .35 * Math.sin(this.sway * (.6 + state.weather / 25)) : 1;
            const hill = (base, amp, k, o) => { c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 40; i++) c.lineTo(i / 40 * w, h * (base + amp * Math.sin(i * k + o))); c.lineTo(w, h); c.fill(); };
            // the sun on its rail: chevrons flow the way the ink is pulled
            const sx = w * this.SUN, sy = h * (this.MID + vy * .3), sr = h * .085, day = state.bgBrightness / 100, shine = Math.min(w - sx, sr * (1.5 + 1.9 * day)), warm = 'rgba(255,' + Math.round(196 - vy * 60) + ',' + Math.round(100 - vy * 50) + ',';
            const halo = c.createRadialGradient(sx, sy, sr * .6, sx, sy, shine);
            halo.addColorStop(0, warm + (.12 + .7 * day).toFixed(2) + ')'); halo.addColorStop(1, warm + '0)');
            c.fillStyle = halo; c.fillRect(sx - shine, sy - shine, shine * 2, shine * 2);
            c.lineCap = c.lineJoin = 'round'; c.lineWidth = h * .009;
            [-1, 1].forEach((dir) => {
                const pull = Math.max(0, vy * dir);
                for (let i = 0; i < 3; i++) {
                    const flow = pull ? frac(this.sway * (.5 + pull) + i / 3) : (i + .5) / 3;
                    const y = h * this.MID + dir * h * (pull ? .03 + .32 * flow : .13 + .22 * flow), a = pull ? Math.sin(flow * Math.PI) : .35 - i * .09;
                    if (Math.abs(y - sy) < sr * 1.35) continue;
                    c.strokeStyle = warm + a.toFixed(2) + ')'; c.beginPath(); c.moveTo(sx - h * .028, y - dir * h * .02); c.lineTo(sx, y); c.lineTo(sx + h * .028, y - dir * h * .02); c.stroke();
                }
            });
            c.strokeStyle = 'rgba(255,240,205,.45)'; c.lineWidth = h * .006;
            [-1, 1].forEach((dir) => { c.beginPath(); c.moveTo(sx + dir * sr * 1.35, h * this.MID); c.lineTo(sx + dir * sr * 1.85, h * this.MID); c.stroke(); });
            c.fillStyle = warm + '1)'; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
            c.fillStyle = 'rgba(255,250,225,' + (.75 * day).toFixed(2) + ')'; c.beginPath(); c.arc(sx, sy, sr * .8, 0, TAU); c.fill();
            c.fillStyle = '#7a5b22'; hill(.80, .035, .16, 1); c.fillStyle = '#4b3814'; hill(.89, .03, .23, 3);
            c.strokeStyle = 'rgba(255,240,205,.4)'; c.lineCap = 'round';
            straws.forEach((s) => {
                s.x = (s.x + vx * gust * dt * .7 * s.r + 1) % 1; s.y = (s.y + (vy * gust * .6 * s.r + .004) * dt + 1) % 1;
                c.lineWidth = s.r * h * .006; c.beginPath(); c.moveTo(s.x * w, s.y * h * .8);
                c.lineTo(s.x * w - vx * gust * w * .045 * s.r + .1, s.y * h * .8 - vy * gust * h * .05 * s.r); c.stroke();
            });
            c.strokeStyle = '#d9b45a'; c.lineWidth = h * .009;
            for (let i = 0; i < 46; i++) {
                const x = (i + .5) / 46 * w, tall = h * (.07 + .05 * frac(i * .618)), lean = (vx * gust * .9 + .12 * Math.sin(this.sway * 2 + i * .5)) * tall;
                c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x, h - tall * .6, x + lean, h - tall); c.stroke();
            }
            const x = w * (this.KITE + vx * .29), y = h * (this.MID - .1 + .1 * vx * vx) + Math.sin(this.sway * 1.7) * h * .012, r = h * .1, foot = w * this.KITE, tip = vx * .6 + .08 * Math.sin(this.sway * 2.3);
            c.strokeStyle = 'rgba(255,248,230,.75)'; c.lineWidth = h * .006; c.beginPath(); c.moveTo(foot, h * .92); c.quadraticCurveTo(foot + (x - foot) * .3, y + (h * .92 - y) * .35, x, y); c.stroke();
            c.save(); c.translate(x, y); c.rotate(tip);
            [['#e5533c', 0, -1.15, .8, 0], ['#f7b733', .8, 0, 0, 1.35], ['#f7f0dc', 0, 1.35, -.8, 0], ['#3f7fb5', -.8, 0, 0, -1.15]].forEach((k) => { c.fillStyle = k[0]; c.beginPath(); c.moveTo(0, 0); c.lineTo(k[1] * r, k[2] * r); c.lineTo(k[3] * r, k[4] * r); c.fill(); });
            c.strokeStyle = '#e5533c'; c.lineWidth = h * .01; c.beginPath(); c.moveTo(0, 1.35 * r);
            for (let i = 1; i < 9; i++) c.lineTo(Math.sin(this.sway * 4 - i * .8) * r * .16 - vx * i * r * .12, (1.35 + i * .16) * r); c.stroke(); c.restore();
            // Daylight: without it dusk falls over everything drawn so far
            c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(14,16,40,' + (.62 * (1 - day)).toFixed(2) + ')'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
        }
    };

    // Space: put the black hole on an orbit. Closer to the star means more of them.
    const ORBITS = ['Never', 'Rare', 'Normal', 'High', 'Chaos'];
    const orbit = {
        hint: 'Put the black hole on an orbit. The closer to the star, the more often one opens.',
        radius: (i, w) => w * (.47 - i * .088),
        press(x, y) {
            const r = Math.hypot(x - .5, (y - .5) / .42 * this.ratio);
            const i = clamp(Math.round((.47 - r) / .088), 0, 4);
            if (i !== state.blackHoleSpawnRate) set('blackHoleSpawnRate', i);
        },
        ratio: 1,
        draw(c, w, h, t) {
            this.ratio = h / w; const cx = w / 2, cy = h / 2, sq = .42;
            const g = c.createRadialGradient(cx, cy, 0, cx, cy, h * .3); g.addColorStop(0, '#fff6d8'); g.addColorStop(.2, '#ffce73'); g.addColorStop(1, 'rgba(255,160,60,0)');
            for (let i = 0; i < 5; i++) {
                const r = this.radius(i, w), on = i === state.blackHoleSpawnRate;
                c.strokeStyle = on ? '#cfc2ff' : 'rgba(207,194,255,.3)'; c.lineWidth = on ? 2.5 : 1.2;
                c.beginPath(); c.ellipse(cx, cy, r, r * sq, 0, 0, TAU); c.stroke();
            }
            c.fillStyle = g; c.beginPath(); c.arc(cx, cy, h * .3, 0, TAU); c.fill();
            const i = state.blackHoleSpawnRate, a = i ? t * (.25 + i * .22) : 2.4, r = this.radius(i, w);
            const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * sq, s = h * .075;
            c.save(); c.translate(x, y); c.rotate(-.4);
            c.fillStyle = i ? '#ff9d4d' : '#6d6590'; c.beginPath(); c.ellipse(0, 0, s * 1.9, s * .62, 0, 0, TAU); c.fill();
            c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
            c.strokeStyle = i ? '#ffe2b8' : '#6d6590'; c.lineWidth = s * .16; c.stroke(); c.restore();
            c.fillStyle = '#efeaff'; c.font = '600 ' + h * .085 + 'px "Barlow Semi Condensed",sans-serif'; c.textAlign = 'left';
            c.fillText('Black holes: ' + ORBITS[i], h * .06, h * .95);
        }
    };

    // Music: the live spectrum, scaled by sensitivity. Drag up to hear quieter sounds.
    const spectrum = new Float32Array(24);
    let heardAt = -1e9;
    function hookAudio() {
        const listen = window.livelyAudioListener;
        window.livelyAudioListener = function (data) {
            listen(data);
            const span = config.FREQ_RANGE + 1;
            let sum = 0;
            for (let i = 0; i < 24; i++) {
                const v = data[Math.floor(i / 24 * span)] || 0; sum += v;
                spectrum[i] = Math.max(spectrum[i], v);
            }
            if (sum > .001) heardAt = performance.now();
        };
    }
    const equalizer = {
        hint: 'The line is the threshold. Up high only loud beats count, down low the quietest ones do.',
        press(x, y) { set('soundSensitivity', Math.round(clamp((y - .08) / .84, 0, 1) * 100)); },
        draw(c, w, h, t) {
            const quiet = performance.now() - heardAt > 1500, gain = .4 + state.soundSensitivity / 25;
            const y = h * (.08 + .84 * state.soundSensitivity / 100);
            const bw = w / 24, rows = 12, rh = h * .9 / rows;
            for (let i = 0; i < 24; i++) {
                const v = quiet ? .05 + .04 * Math.sin(t * 2 + i * .5) : clamp(spectrum[i] * gain, 0, 1);
                const lit = Math.max(1, Math.round(v * rows));
                for (let k = 0; k < rows; k++) {
                    c.fillStyle = k < lit ? (h - (k + 1) * rh < y ? (k > 8 ? '#fff27a' : '#ff4fa8') : '#37e6ff') : 'rgba(255,255,255,.07)';
                    c.fillRect(i * bw + bw * .14, h - (k + 1) * rh, bw * .72, rh * .68);
                }
            }
            c.fillStyle = '#fff'; c.fillRect(0, y - 1.5, w, 3); handle(c, w / 2, y, h);
            c.font = '600 ' + h * .085 + 'px "Barlow Semi Condensed",sans-serif'; c.textAlign = 'left';
            if (quiet) c.fillText('Waiting for music', h * .06, h * .14);
        }
    };
    function handle(c, x, y, h) {
        c.beginPath(); c.arc(x, y, h * .055, 0, TAU); c.fillStyle = '#fff'; c.fill();
        c.lineWidth = h * .02; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke();
    }

    // Colors: three inks on a wheel. Angle is hue, distance from the middle is saturation.
    const INKS = ['customColor1', 'customColor2', 'customColor3'];
    const wheel = {
        hint: 'Drag the three dots around the wheel to mix your own inks. Any palette below is a starting point.',
        ratio: 2, grab: 0, face: null,
        cx() { return Math.max(.235, .5 / this.ratio); },     // the whole wheel stays inside, however narrow the panel
        spot(c) { const a = c.h * TAU, r = c.s * .43; return [this.cx() + Math.cos(a) * r / this.ratio, .5 + Math.sin(a) * r]; },
        press(x, y, first) {
            const cur = getCurrentPalette();
            if (first) {
                this.grab = -1;
                if ((x - this.cx()) * this.ratio > .53) return;
                const d = cur.map((c) => { const p = this.spot(c); return Math.hypot((x - p[0]) * this.ratio, y - p[1]); });
                this.grab = d.indexOf(Math.min(...d));
            } else if (this.grab < 0) return;
            const dx = (x - this.cx()) * this.ratio, dy = y - .5;
            const h = frac(Math.atan2(dy, dx) / TAU + 1), s = clamp(Math.hypot(dx, dy) / .43, 0, 1), v = Math.max(.25, cur[this.grab].v);
            if (state.colorPalette !== 0) {       // start from the palette that was on screen
                const hex = window.fluidGetPaletteHex();
                INKS.forEach((k, i) => set(k, hex[i])); set('colorPalette', 0);
            }
            set(INKS[this.grab], toHex(Math.min(h, .999), s, v));
        },
        draw(c, w, h, t) {
            this.ratio = w / h; const cx = w * this.cx(), cy = h / 2, R = h * .46, cur = getCurrentPalette(), cols = cur.map(hsvCss);
            if (!this.face || this.face.width !== Math.round(R * 2)) {
                const f = this.face = document.createElement('canvas'), n = f.width = f.height = Math.round(R * 2), g = f.getContext('2d');
                const hue = g.createConicGradient(0, n / 2, n / 2); for (let i = 0; i <= 12; i++) hue.addColorStop(i / 12, 'hsl(' + i * 30 + ' 100% 50%)');
                g.fillStyle = hue; g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, TAU); g.fill();
                const white = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); white.addColorStop(0, '#fff'); white.addColorStop(1, 'rgba(255,255,255,0)');
                g.fillStyle = white; g.fill();
            }
            c.drawImage(this.face, cx - R, cy - R);
            const pts = cur.map((k) => { const p = this.spot(k); return [p[0] * w, p[1] * h]; });
            pts.forEach((p, i) => { c.beginPath(); c.arc(p[0], p[1], h * .06, 0, TAU); c.fillStyle = cols[i]; c.fill(); c.lineWidth = h * .022; c.strokeStyle = '#fff'; c.stroke(); });
            // the inks as they behave right now: still, fading or jumping. Always clear of the wheel.
            const offsets = _colorEffectMode === 0 ? [0, .5, 1] : [0, 1 / 3, 2 / 3];
            const live = offsets.map((o) => { const k = getColorForContext('ghost', o); return 'rgb(' + [k.r, k.g, k.b].map((n) => Math.round(n / .15 * 255)) + ')'; });
            const from = w * .52, room = w - from, r = Math.min(h * .125, room / 7.5);
            live.forEach((col, i) => {
                const x = from + room * (i + .5) / 3, y = h * .19;
                c.fillStyle = col; c.beginPath();
                for (let k = 0; k <= 48; k++) { const a = k / 48 * TAU, q = r * (1 + .1 * Math.sin(a * 3 + t * .8 + i * 2) + .06 * Math.sin(a * 5 - t * 1.1 + i)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
                c.fill();
            });
        }
    };

    // Ink: a dish of it. Sideways is swirl, up is how long the ink stays.
    const dish = {
        hint: 'Stir the ink. Right for more swirl, up to let the ink stay longer.',
        press(x, y) { set('vorticity', Math.round(clamp((x - .06) / .88, 0, 1) * 50)); set('densityDiffusion', Math.round(clamp((y - .1) / .8, 0, 1) * 40)); },
        draw(c, w, h, t) {
            const cur = state.vorticity / 50, stay = 1 - state.densityDiffusion / 40, cx = w / 2, cy = h / 2;
            const cols = getCurrentPalette().map(hsvCss);
            c.lineCap = 'round';
            for (let a = 0; a < 6; a++) {
                c.strokeStyle = cols[a % 3]; const len = 26 + stay * 60;
                for (let i = 0; i < len; i += 2) {
                    const k = i / 86, ang = a / 6 * TAU + k * (.6 + cur * 7) + t * (.15 + cur * .5), r = k * w * .52;
                    const ang2 = a / 6 * TAU + (i + 2.4) / 86 * (.6 + cur * 7) + t * (.15 + cur * .5), r2 = (i + 2.4) / 86 * w * .52;
                    c.globalAlpha = 1 - i / len; c.lineWidth = h * (.13 - .09 * i / len);
                    c.beginPath(); c.moveTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * .5); c.lineTo(cx + Math.cos(ang2) * r2, cy + Math.sin(ang2) * r2 * .5); c.stroke();
                }
            }
            c.globalAlpha = 1;
            const drift = window.fluidGetDriftState();
            if (drift.active) {     // where Drift has carried the two values
                c.beginPath(); c.arc(w * (.06 + .88 * clamp(drift.values.vorticity / 50, 0, 1)), h * (.1 + .8 * clamp(drift.values.densityDiffusion / 40, 0, 1)), h * .038, 0, TAU);
                c.lineWidth = h * .02; c.strokeStyle = '#ffd84a'; c.stroke();
            }
            handle(c, w * (.06 + .88 * cur), h * (.1 + .8 * (1 - stay)), h);
        }
    };

    // ===== themes ============================================================
    const pct = (v) => Math.round(v) + '%';
    const sec = (v) => (Math.round(v * 10) / 10) + ' s';
    // One slider on screen at a time: with pictures for day and night the brightness is apart from Daylight.
    const pictureBrightness = (key, dayAndNight) => wide((box) => {
        slider(key, 'Background brightness', 0, 100)(box);
        views.push(() => { box.style.display = state.bgImgChk && hasDayAndNight() === dayAndNight ? '' : 'none'; });
    });
    const lightNote = wide((box) => {
        el('p', 'm-note', box, 'At full daylight the ink has nothing to light up. Turn Daylight down in Environment.');
        views.push(() => { box.style.display = backgroundShade() <= 0 ? '' : 'none'; });
    });
    const presetCode = wide((box) => {
        el('div', 'c-label', box, 'Your settings as a preset code');
        const row = el('div', 'm-foot', box);
        onPress(el('div', 'c-btn', row, 'Export: copy code'), copyCode);
        onPress(el('div', 'c-btn', row, 'Import: paste code'), pasteCode);
        const note = el('p', 'm-note', box); codeNote = '';
        views.push(() => { note.textContent = codeNote || 'Contains the whole look, but not quality or your picture.'; });
    });
    // Look of the Ghosts tab; the other themes load a preset from script.js.
    const HAUNTED = Object.assign({}, LOOK_BASE, PRESETS[0], {
        colorPalette: 7, ghostCount: 10, ghostBehavior: 1, ghostLife: 10, audioDancingGhosts: true,
        vorticity: 25, densityDiffusion: 20, velocityDiffusion: 140, splatRadius: 14, autoAnimateStrength: 2, bloomEnable: 3, bloomIntensity: 30, bloomThreshold: 20,
        wind: 0, gravity: 0, sunRaysEnable: false, blackHoleSpawnRate: 0, blackHolePaletteSync: true, cursorBehavior: 2, clickToCreateBlackHole: false, clickGhosts: true, bgColor: '#100c16',
        bgImgChk: true, lookPicture: 1, bgBrightness: 10, inkLight: 10, mist: 25, stars: 5, dust: 5      // the picture is barely there until a ghost lights it up
    });
    const LOOKS = Object.keys(PRESETS).map((id) => ({ name: PRESETS[id].name, values: Object.assign({}, LOOK_BASE, PRESETS[id]), load: () => set('preset', +id) }));
    Object.assign(LOOKS[0], { values: START, load: resetAll });
    LOOKS.splice(4, 0, { name: 'Haunted Night', values: HAUNTED, load: () => Object.keys(HAUNTED).forEach((k) => { if (k !== 'name') set(k, HAUNTED[k]); }) });
    const THEMES = [
        {
            id: 'colors', tab: 'Colors', title: 'Colors', icon: 'palette', thumb: 'drop', hero: wheel, inHero: (box) => {
                choice('colorEffect', 'Color change', ['Static', 'Fade', 'Hue jump'])(el('div', '', box));
                const tempo = el('div', '', box); slider('effectSpeed', 'Color tempo', 1, 60)(tempo);
                views.push(() => tempo.classList.toggle('m-idle', state.colorEffect === 0));
            },
            css: { acc: '#eef3c4', hot: '#5a9b45', dot: 'transparent', line: 'rgba(226,244,200,.2)', round: '.55em', face: '"Caveat Brush",cursive', 'face-size': '4.4em' },
            bg: ['rgba(26,62,36,.6)', 'rgba(8,24,17,.92)'], live: () => false,
            controls: [
                wide(palettes('Palettes')),
                wide(colors('Your own three inks', ['customColor1', 'customColor2', 'customColor3'], () => state.colorPalette === 0)),
                slider('paletteBrightness', 'Ink brightness', 0, 100),
                toggle('densityCapping', 'Keep colors rich', 'Bright ink never turns white')
            ]
        },
        {
            id: 'classic', tab: 'Ink', title: 'Ink', icon: 'drop', thumb: 'drop', hero: dish, preset: 0,
            css: { acc: '#f3f0ea', hot: '#7d8794', dot: '#f3f0ea', line: 'rgba(243,240,234,.18)', round: '.6em', face: '"Unica One",sans-serif', 'face-size': '3.8em' },
            bg: ['rgba(44,46,54,.55)', 'rgba(14,15,19,.9)'], live: () => state.autoAnimateStrength > 0,
            controls: [
                trio(slider('splatRadius', 'Brush size', .5, 50, { step: .5, show: (v) => Math.round(v * 2) }), slider('velocityDiffusion', 'Drag', 0, 400, { show: (v) => pct(v / 4) }), slider('pressure', 'Pressure', 0, 100)),
                trio(toggle('randomSplats', 'Random splashes'), toggle('randomSplatRandom', 'Irregular timing'), slider('randomSplatInterval', 'Splash every', .1, 10, { step: .1, show: sec })),
                wide((box) => {
                    choice('autoAnimateStrength', 'Drift', ['Off', 'Subtle', 'Normal', 'Extreme'])(box);
                    el('p', 'm-note', box, 'Lets the fluid change its nature by itself: swirl, ink life, brush size and drag slowly wander around your settings. The yellow marks show where they are right now.');
                })
            ]
        },
        {
            id: 'environment', tab: 'Environment', title: 'Environment', icon: 'wind', thumb: 'drop', hero: kite,
            css: { acc: '#ffdf8e', hot: '#c98a1f', dot: '#ffcf5c', line: 'rgba(255,223,142,.2)', round: '.8em', face: '"Amatic SC",cursive', 'face-size': '5em' },
            bg: ['rgba(92,68,22,.55)', 'rgba(28,21,8,.92)'], live: () => state.wind !== 0 || state.gravity !== 0 || state.simSpeed !== 100,
            controls: [
                wide(slider('weather', 'Weather', 0, 100, { ends: ['Constant', 'Changing'] })),
                wide(slider('simSpeed', 'Time', 10, 200, { ends: ['Slow', 'Fast'], show: pct })),
                wide(slider('bgBrightness', 'Daylight', 0, 100, { ends: ['Night', 'Day'] })),
                wide(slider('inkLight', 'Ink light', 0, 100, { ends: ['No light', 'Lanterns'] })),
                lightNote
            ]
        },
        {
            id: 'ghosts', tab: 'Ghosts', title: 'Ghosts', icon: 'ghost', thumb: 'ghost', hero: yard, look: HAUNTED,
            css: { acc: '#c4f5dd', hot: '#3f8f86', dot: '#c4f5dd', line: 'rgba(196,245,221,.2)', round: '1.2em', face: '"Griffy",serif', 'face-size': '4.2em' },
            bg: ['rgba(24,44,66,.58)', 'rgba(9,14,28,.9)'], live: () => state.ghostCount > 0, master: ghostSwitch,
            controls: [
                wide(choice('ghostBehavior', 'Temper', ['Restless', 'Wandering', 'Sleepy'])),
                wide(slider('ghostLife', 'Lifetime', 5, 61, { ends: ['Brief visit', 'Never leaves'], show: (v) => v > 60 ? 'Forever' : 'about ' + v + ' s' })),
                wide(slider('ghostTrail', 'Trail length', 0, 100, { ends: ['Short puff', 'Long veil'] })),
                wide(slider('inkLight', 'Ink light', 0, 100, { ends: ['No light', 'Lanterns'] })),
                lightNote,
                wide(toggle('audioDancingGhosts', 'Dance to the music', 'Ghosts dash on every beat')),
                switchOf('Playful', () => state.playful, (v) => { set('playful', v); if (!v) set('veryPlayful', false); }),
                switchOf('Very playful', () => state.veryPlayful, (v) => { set('veryPlayful', v); if (v) set('playful', true); }),
                wide((box) => { const n = el('p', 'm-note', box, 'While flames burn, ghosts feed the fire instead. Trail length has no effect then.'); views.push(() => { n.style.display = state.flameMode ? '' : 'none'; }); })
            ]
        },
        {
            id: 'space', tab: 'Space', title: 'Space', icon: 'planet', thumb: 'planet', hero: orbit, preset: 3,
            css: { acc: '#cfc2ff', hot: '#5b43c9', dot: '#a08bff', line: 'rgba(207,194,255,.2)', round: '.7em', face: '"Michroma",sans-serif', 'face-size': '2.7em' },
            bg: ['rgba(30,20,66,.55)', 'rgba(6,5,18,.92)'], live: () => state.blackHoleSpawnRate > 0 || state.clickToCreateBlackHole,
            controls: [
                toggle('clickToCreateBlackHole', 'Open by hand', 'Press the desktop, hold to grow'),
                toggle('blackHolePaletteSync', 'Match the palette', 'Accretion ring in your colors'),
                wide(choice('bloomEnable', 'Sunlight', ['Off', 'Bloom', 'Soft', 'Glow'])),
                slider('bloomIntensity', 'Brightness', 1, 100, { ends: ['Faint', 'Supernova'] }),
                slider('bloomThreshold', 'Only bright areas', 0, 100, { ends: ['Everything', 'Brightest'] })
            ]
        },
        {
            id: 'flames', tab: 'Flames', title: 'Flames', icon: 'flame', thumb: 'flame', hero: hearth, preset: 2,
            css: { acc: '#ff9a3d', hot: '#c8340a', dot: '#ff7a1a', line: 'rgba(255,170,110,.24)', round: '.25em', face: '"Grenze Gotisch",serif', 'face-size': '4.6em' },
            bg: ['rgba(64,14,4,.62)', 'rgba(22,6,3,.9)'], live: () => state.flameMode,
            master: toggle('flameMode', 'Burning'),
            // stored as the longest pause between two bursts: 0 = constant fire
            top: slider('flameBurstGap', 'Flame frequency', 100, 0, { show: (v) => 100 - v, ends: ['Rare bursts', 'Constant fire'] }),
            controls: [
                slider('flameEmitterForce', 'Power', 0, 150, { ends: ['Glow', 'Blaze'] }),
                slider('flameBuoyancy', 'Heat rise', 0, 100, { ends: ['Lazy', 'Rushing'] }),
                slider('smokeAmount', 'Smoke', 0, 100, { ends: ['Clean burn', 'Damp wood'] }),
                slider('smokeOpacity', 'Smoke density', 0, 100, { ends: ['Haze', 'Thick'] }),
                wide(toggle('candleMode', 'Candlelight', 'Ink from the cursor and the ghosts rises like a candle flame'))
            ]
        },
        {
            id: 'underwater', tab: 'Underwater', title: 'Underwater', icon: 'fish', thumb: 'bubble', hero: bubble, preset: 1,
            css: { acc: '#8ff0ee', hot: '#0f8ea3', dot: '#4fd8e6', line: 'rgba(143,240,238,.22)', round: '2em', face: '"Comfortaa",sans-serif', 'face-size': '2.5em' },
            bg: ['rgba(3,78,96,.55)', 'rgba(1,24,40,.9)'], live: () => state.waterMode, master: toggle('waterMode', 'Submerged'),
            controls: [
                slider('spray', 'Surface splash', 0, 100, { ends: ['None', 'Wild'] }),      // drops above, air bubbles below
                slider('inkWeight', 'Ink weight', -100, 100, { ends: ['Floats', 'Sinks'] }),
                wide(slider('bgBrightness', 'Daytime', 0, 100, { ends: ['Night', 'Day'] })),
                pictureBrightness('pictureBrightness', true),       // otherwise it is the same as Daytime
                slider('stars', 'Stars', 0, 100, { ends: ['None', 'Sparkling'] }),
                slider('vents', 'Bubbles', 0, 100, { ends: ['None', 'Fizzing'] })
            ]
        },
        {
            id: 'particles', tab: 'Particles', title: 'Particles', icon: 'particles', thumb: 'bubble', hero: portholes, preset: 7,
            css: { acc: '#d3f26a', hot: '#5f8f12', dot: '#b8ea3c', line: 'rgba(211,242,106,.2)', round: '1.4em', face: '"Codystar",sans-serif', 'face-size': '3.9em' },
            bg: ['rgba(38,52,10,.6)', 'rgba(11,16,4,.92)'], live: () => state.swampGas > 0 || state.stars > 0 || state.vents > 0,
            controls: [
                slider('swampGas', 'Swamp gas', 0, 100, { ends: ['None', 'Bubbling'] }),
                slider('vents', 'Bubble bursts', 0, 100, { ends: ['None', 'Fizzing'] }),
                slider('stars', 'Twinkling stars', 0, 100, { ends: ['None', 'Sparkling'] }),
                slider('dust', 'Floating dust', 0, 100, { ends: ['Clear', 'Dusty'] }),
                wide(slider('mist', 'Mist', 0, 100, { ends: ['Clear', 'Thick'] }))
            ]
        },
        {
            id: 'music', tab: 'Music', title: 'Music', icon: 'note', thumb: 'knob', hero: equalizer, preset: 5,
            css: { acc: '#ff6fb8', hot: '#b3186b', dot: '#ff4fa8', line: 'rgba(255,111,184,.22)', round: '.15em', face: '"Monoton",sans-serif', 'face-size': '3.7em' },
            bg: ['rgba(60,8,58,.55)', 'rgba(16,4,26,.92)'], live: () => state.audioDancingGhosts || state.audioFountainVisualizer || state.musicSplats,
            controls: [
                wide(toggle('enhancedMusic', 'Beat Detection Mode', 'Tries to find and match the beat')),
                toggle('audioFountainVisualizer', 'Fountains', 'Jets on the beat'),
                toggle('musicSplats', 'Ink bursts', 'Splashes on the beat'),
                slider('fountainPower', 'Jet height', 0, 100, { ends: ['Low', 'Sky-high'] }),
                slider('splashPower', 'Burst size', 0, 100, { ends: ['Small', 'Huge'] }),
                slider('fountainRate', 'Jets', 0, 100, { ends: ['Few', 'Many'] }),
                slider('splashRate', 'Bursts', 0, 100, { ends: ['Few', 'Many'] }),
                toggle('audioDancingGhosts', 'Dancing ghosts', 'Needs at least one ghost')
            ]
        },
        {
            id: 'cursor', tab: 'Cursor', title: 'Cursor', icon: 'cursor', thumb: 'knob', hero: clickBoard,
            css: { acc: '#a9c8ff', hot: '#2f62d9', dot: '#7fb0ff', line: 'rgba(169,200,255,.2)', round: '.2em', face: '"Pixelify Sans",sans-serif', 'face-size': '4em' },
            bg: ['rgba(14,32,84,.58)', 'rgba(5,10,30,.92)'], live: () => CLICKS.some((c) => state[c.key]),
            top: (box) => el('p', 'm-note', box, 'Choose what moving and clicking your mouse does.'),
            controls: [
                wide((box) => {
                    const n = el('p', 'm-note', box, 'Ghost rope and Ghost stunt need at least one ghost.');
                    views.push(() => { box.style.display = !state.ghostCount && (state.clickGhosts || state.clickStunt) ? '' : 'none'; });
                })
            ]
        },
        {
            id: 'scenes', tab: 'Scenes', title: 'Scenes', icon: 'picture', thumb: 'knob',
            css: { acc: '#f6cf8e', hot: '#a8433b', dot: 'transparent', line: 'rgba(246,207,142,.2)', round: '.4em', face: '"Limelight",serif', 'face-size': '3.6em' },
            bg: ['rgba(74,16,24,.6)', 'rgba(24,8,12,.92)'], live: () => false, top: pictureField,
            controls: [
                pictureBrightness('bgBrightness', false),
                pictureBrightness('pictureBrightness', true),
                wide(colors('Background color', ['bgColor'], () => !state.bgImgChk)),
                wide(sceneCards),
                presetCode
            ]
        },
        {
            id: 'system', tab: 'System', title: 'System', icon: 'gear', thumb: 'knob',
            css: { acc: '#dfe6ee', hot: '#4c6a8a', dot: 'transparent', line: 'rgba(223,230,238,.18)', round: '.35em', face: '"Barlow Semi Condensed",sans-serif', 'face-size': '3em' },
            bg: ['rgba(26,32,40,.6)', 'rgba(12,15,20,.92)'], live: () => false,
            controls: [
                wide(choice('quality', 'Ink quality', ['Ultra', 'High', 'Medium', 'Low', 'Lowest'])),
                wide(choice('simResolution', 'Flow detail', ['512', '256', '128', '64', '32'])),
                wide(choice('simFps', 'Frames per second', ['30', '60', '120', '180'])),
                perfNote,
                wide(toggle('shading', 'Relief shading')),
                presetCode
            ]
        }
    ];
    let theme = THEMES.find((t) => t.id === 'system');      // the tab that the first press of the gear shows

    // ===== panel =============================================================
    let root, button, panel, skin, page, tabs, heroCanvas = null, open = false;

    function build() {
        root = el('div', '', document.body); root.id = 'menu';
        button = el('div', 'm-button', root); button.innerHTML = icon('gear'); button.title = 'Menu';
        onPress(button, () => setOpen(true));
        panel = el('div', 'm-panel', root);
        skin = el('canvas', 'm-skin', panel);
        const inner = el('div', 'm-inner', panel);
        const bar = el('div', 'm-tabs', inner);
        tabs = THEMES.map((t) => {
            const b = el('div', 'm-tab', bar); b.innerHTML = icon(t.icon); el('span', '', b, t.tab);
            b.style.setProperty('--dot', t.css.dot);
            onPress(b, () => show(t));
            return b;
        });
        const x = el('div', 'm-close', bar, '✕'); x.title = 'Close'; onPress(x, () => setOpen(false));
        page = el('div', 'm-page', inner);

        window.addEventListener('mousemove', (e) => {
            if (drag) drag(e);
            const r = button.getBoundingClientRect(), near = Math.max(r.width * 4, 160);
            button.classList.toggle('near', Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < near);
        }, true);
        window.addEventListener('mouseup', () => { drag = null; }, true);
        window.addEventListener('paste', (e) => {
            if (open && ['system', 'scenes'].includes(theme.id) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) importCode(e.clipboardData.getData('text'));
        });
        window.addEventListener('keydown', (e) => {
            if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
            const k = e.key.toLowerCase(), i = THEMES.indexOf(theme), n = THEMES.length;
            if (k === 'm') setOpen(!open);
            else if (open && k === 'escape') setOpen(false);
            else if (open && k === 'q') show(THEMES[(i + n - 1) % n]);
            else if (open && k === 'e') show(THEMES[(i + 1) % n]);
        });
        placeMenu(); show(theme);
        button.classList.add('near');       // visible until the mouse first moves away
    }

    function placeMenu() {
        if (!root) return;
        root.dataset.corner = state.menuCorner;
        root.classList.toggle('left', state.menuCorner % 2 === 1);
    }

    // Complete looks replace everything, so the way back is always right next to them.
    function lookRow(t, row) {
        const look = LOOKS.find((l) => t.look ? l.values === t.look : t.preset != null && l.name === PRESETS[t.preset].name);
        if (look) onPress(el('div', 'c-btn', row, 'Load the full look: ' + look.name), () => replaceAll(look.load));
        else if (t.id === 'system') onPress(el('div', 'c-btn', row, 'Reset all'), () => replaceAll(resetAll));
        const back = el('div', 'c-btn', row, 'Undo'), again = el('div', 'c-btn', row, 'Redo');
        onPress(back, undo); onPress(again, redo);
        views.push(() => { back.classList.toggle('m-idle', !past.length); again.style.display = future.length ? '' : 'none'; });
    }

    function show(t) {
        theme = t; driftMarks = []; root.className = root.className.replace(/ ?t-\w+/, '') + ' t-' + t.id; views.length = 0; page.textContent = ''; page.scrollTop = 0; heroCanvas = null;
        Object.keys(t.css).forEach((k) => root.style.setProperty('--' + k, t.css[k]));
        const head = el('div', 'm-head', page); el('h2', 'm-title', head, t.title);
        if (t.master) t.master(el('div', '', head));
        if (t.id === 'system' || t.id === 'scenes') lookRow(t, el('div', 'm-foot', head));
        else if (t.preset != null || t.look) lookRow(t, el('div', 'm-foot', page));
        if (t.top) t.top(el('div', '', page));
        if (t.hero) {
            const hero = el('div', 'm-hero', page); heroCanvas = el('canvas', '', hero);
            onDrag(hero, (x, y, first) => t.hero.press(x, y, first));
            if (t.inHero) {
                const box = el('div', 'm-inhero', hero); t.inHero(box);
                box.addEventListener('mousedown', (e) => e.stopPropagation());
            }
            if (t.hero.hint) el('p', 'm-hint', page, t.hero.hint);
        }
        const grid = el('div', 'm-grid', page);
        t.controls.forEach((c) => c(el('div', '', grid)));
        views.push(() => tabs.forEach((b, i) => {
            b.classList.toggle('on', THEMES[i] === theme); b.classList.toggle('live', !!THEMES[i].live());
        }));
        motes.forEach((m) => { m.y = Math.random(); });
        refresh();
    }

    function setOpen(v) { open = v; root.classList.toggle('open', v); if (v) requestAnimationFrame(paint); }

    // ===== panel skin: living edge, tinted glass and drifting motes ==========
    // Edge depth in em (0 = panel reaches its full width) at height y (em) and time t.
    const frac = (n) => n - Math.floor(n);
    const EDGES = {
        colors: (y, t) => 2 + .45 * Math.sin(y * .21 + t * .25) + .25 * Math.sin(y * .47 - t * .18),
        flames: (y, t) => { const a = frac(y / 7.3 + t * .22), b = frac(y / 4.1 + t * .37 + .4); return 2.9 - 2 * a * a * a - .9 * b * b; },
        ghosts: (y, t) => 2.7 - 1.9 * Math.pow(Math.abs(Math.sin(y * .34 + .25 * Math.sin(t * .6 + y * .1))), .6),
        underwater: (y, t) => 1.7 + Math.sin(y * .28 + t * .9) + .5 * Math.sin(y * .61 - t * .6),
        space: (y, t, h) => 3 - 2.7 * Math.sqrt(Math.max(0, 1 - Math.pow((y / h - .5) * 1.9, 2))),
        environment: (y, t) => 1.8 + .8 * Math.sin(y * .12 - t * .35) + .35 * Math.sin(y * .33 - t * .8),
        music: (y, t, h) => { const n = 23 - Math.floor(y / h * 23.99); return 2.9 - 2.5 * clamp(spectrum[n] * (.4 + state.soundSensitivity / 25) + .12 + .08 * Math.sin(t * 2 + n), 0, 1); },
        classic: (y, t) => 1.9 + .7 * Math.sin(y * .17 + t * .3) + .5 * Math.sin(y * .43 - t * .2),
        particles: (y, t) => { const bump = (size, o, deep) => { const k = 2 * frac(y / size + o) - 1; return deep * Math.sqrt(1 - k * k); }; return 2.9 - Math.max(bump(5.3, t * .012, 1.9), bump(3.1, .4 - t * .02, 1.2)); },
        cursor: (y, t) => 2.8 - .55 * Math.floor(4 * (.5 + .5 * Math.sin(Math.floor(y / 1.6) * .55 + Math.floor(t * 2) * .12))),      // pixel steps
        scenes: (y) => 2.8 - 1.1 * Math.pow(Math.abs(Math.sin(y * .5)), .5),      // folds of a curtain
        system: () => 2.6
    };
    const motes = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), s: .3 + Math.random() * .7, p: Math.random() * TAU }));
    const MOTES = {      // [color, size in em, rise per second, sway, hollow]
        colors: ['rgba(240,250,200,.45)', .12, .012, .05],
        flames: ['rgba(255,150,60,.75)', .16, .11, .02], ghosts: ['rgba(196,245,221,.09)', 2.6, .008, .05],
        underwater: ['rgba(170,250,250,.4)', .42, .05, .015, true], space: ['rgba(230,224,255,.8)', .1, 0, 0],
        environment: ['rgba(255,232,170,.5)', .13, .006, .12],
        particles: ['rgba(211,242,106,.5)', .2, .02, .04],
        classic: ['rgba(255,255,255,.07)', 1.6, -.012, .02]
    };
    let lastPaint = 0;
    function fit(canvas, k) {
        const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const c = canvas.getContext('2d'); c.clearRect(0, 0, w, h); return [c, w, h];
    }
    function paint(now) {
        if (!open) return;
        requestAnimationFrame(paint);
        if (now - lastPaint < 30) return;       // about 30 fps is enough for the menu
        const dt = Math.min(.1, (now - lastPaint) / 1000), t = now / 1000; lastPaint = now;
        moveDriftMarks();
        for (let i = 0; i < 24; i++) spectrum[i] *= Math.exp(-dt * 6);

        const [c, w, h] = fit(skin, 1), em = parseFloat(getComputedStyle(root).fontSize), hem = h / em;
        const edge = EDGES[theme.id];
        const shape = (dx, dt2) => {
            c.beginPath(); c.moveTo(w, 0);
            const step = theme.id === 'music' ? h / 240 : theme.id === 'cursor' ? 1 : 4;
            for (let y = 0; y <= h + step; y += step) c.lineTo((edge(y / em, t + dt2, hem) + dx) * em, y);
            c.lineTo(w, h); c.fill();
        };
        c.fillStyle = theme.bg[0];
        if (theme.id !== 'system') shape(-.3, 1.7);
        const g = c.createLinearGradient(0, 0, w * .55, 0); g.addColorStop(0, theme.bg[0]); g.addColorStop(1, theme.bg[1]);
        c.fillStyle = g; shape(.6, 0);
        const m = MOTES[theme.id];
        if (m) {
            c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.strokeStyle = m[0]; c.lineWidth = em * .08;
            motes.forEach((p) => {
                p.y = (p.y - m[2] * p.s * dt + 1) % 1;
                c.globalAlpha = theme.id === 'space' ? .3 + .7 * Math.abs(Math.sin(t * .7 + p.p)) : 1;
                c.beginPath(); c.arc((p.x + m[3] * Math.sin(t * .8 + p.p)) * w, p.y * h, m[1] * p.s * em, 0, TAU);
                if (m[4]) c.stroke(); else c.fill();
            });
            c.restore();
        }
        if (heroCanvas) { const [hc, hw, hh] = fit(heroCanvas, Math.min(2, window.devicePixelRatio || 1)); theme.hero.draw(hc, hw, hh, t); }
    }

    // ===== start =============================================================
    function init() {
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
            Object.keys(stored).forEach((k) => { if (k in DEFAULTS && k !== 'menuCorner' && typeof stored[k] === typeof DEFAULTS[k]) state[k] = within(k, stored[k]); });
        } catch (e) { /* first start, or storage blocked */ }
        try { const h = JSON.parse(localStorage.getItem(STORAGE_KEY + 'History')); past = h.past; future = h.future; } catch (e) { /* nothing kept */ }
        build(); hookAudio();
        Object.keys(state).forEach((k) => set(k, state[k]));
        waiting.forEach((w) => fromLively(w[0], w[1])); waiting = [];
        // For a test page around the wallpaper
        window.fluidMenu = { state, open: () => setOpen(true), themeId: () => theme.id, show: (id) => show(THEMES.find((t) => t.id === id)) };
        window.dispatchEvent(new Event('fluidmenuready'));
    }
    wrapListener();     // right away, so the button corner sent by Lively is never missed
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
    else setTimeout(init, 0);
})();
