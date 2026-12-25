/*
 * What a click on the wallpaper does. Every look brings its own effect, and they can be mixed freely.
 *
 *   clickToCreateBlackHole   opens a black hole, see script.js
 *   confetti                 fires the cannons, see confetti.js
 *   clickGas                 lets swamp gas rise at the cursor, see swamp.js
 *   clickInk                 the cursor leaves ink only while the button is held, otherwise it just pushes
 *   clickTorch               switches the ink of the cursor on and off. While it is on, ink keeps
 *                            welling up at the cursor, even when the mouse rests
 *   clickSplash              a random splash somewhere on the screen
 *   clickStunt               ghosts fly a stunt
 *   clickGhosts              while the button is held, the ghosts line up behind the cursor like a rope
 *
 * Mouse events only take notes here. updateClicks() runs with every frame and does the work, because
 * nothing may draw outside of a frame. Whether the button is held follows from pressing and releasing alone,
 * not from what mouse moves say about it.
 *
 * Loaded before script.js. Lengths are fractions of the screen height, x runs from 0 to screenRatio().
 */
'use strict';

const _click = { clickGas: false, clickInk: false, clickTorch: false, clickSplash: false, clickStunt: false, clickGhosts: false };
let _presses = [];                  // places (0-1) that were pressed since the last frame
let _held = false;
let _heldFor = 0;                   // seconds since the button was pressed

function clickPropertyListener(name, val) {
    _click[name] = val;
    if (name === 'clickTorch' && !val) _torch = false;
    if (name === 'clickGhosts' && !val) releaseRope();
}

function pressAt(x, y) {
    if (_presses.length < 4) _presses.push({ x, y });
    _held = true;
    _heldFor = 0;
}
function releasePress() { _held = false; }

const SHORT_CLICK = 0.25;           // seconds; with both ghost effects on, a short click asks for a stunt and holding for the rope

function updateClicks(dt) {
    const both = _click.clickStunt && _click.clickGhosts;
    _presses.forEach((at) => {
        if (_confetti) fireConfetti();
        if (_click.clickGas) releaseGas(at.x, at.y, 7);
        if (_click.clickInk) dropInk(at);
        if (_click.clickSplash) multipleSplats(1);
        if (_click.clickTorch) { _torch = !_torch; _torchAt = null; }
        if (_click.clickStunt && !both) performStunt(at);
    });
    if (both && !_held && _heldFor > 0 && _heldFor < SHORT_CLICK) performStunt({ x: _blackHoleCursorX, y: _blackHoleCursorY });
    _presses = [];

    if (_held) {
        _heldFor += dt;
        if (_click.clickGas) holdGas(dt, _blackHoleCursorX, _blackHoleCursorY);
        if (_click.clickGhosts && (!both || _heldFor >= SHORT_CLICK)) pullRope(dt);
    } else {
        _heldFor = 0;
        releaseRope();
    }
    if (_torch) feedTorch(dt);
}

// How the cursor behaves right now: cursorBehavior, unless its ink waits for a click.
function cursorMode() {
    if (!_click.clickInk && !_click.clickTorch) return _cursorBehavior;
    if ((_click.clickInk && _held) || _torch) return 0;
    return _cursorBehavior === 3 ? 3 : 2;
}

// So that a click without moving shows something as well
function dropInk(at) {
    const c = getColorForContext('mouse');
    splat(at.x, at.y, 0, 0, { r: c.r * 5, g: c.g * 5, b: c.b * 5 });
}

// ----- the ink torch -----
// It only adds the ink that is missing at the cursor, so nothing piles up or flickers, and whatever flows
// away is there again at once. A soft, even push lets it rise like smoke, or sink where gravity pulls down.
let _torch = false;                 // true = the ink is on
let _torchAt = null;                // where the cursor was a frame ago
const TORCH_INK = 8;                // how bright it gets, compared with one stroke of the cursor
const TORCH_FLOW = 15;              // how quickly missing ink comes back, per second
const TORCH_PUSH = 300;             // per second, a stroke of the cursor has thousands

function feedTorch(dt) {
    const at = [_blackHoleCursorX, _blackHoleCursorY], c = getColorForContext('mouse');
    feedInk(_torchAt || at, at, { r: c.r * TORCH_INK, g: c.g * TORCH_INK, b: c.b * TORCH_INK }, 1 - Math.exp(-dt * TORCH_FLOW));
    splat(at[0], at[1], 0, (_gravity > 0 && !_flameMode ? -1 : 1) * TORCH_PUSH * dt, { r: 0, g: 0, b: 0 }, 0);
    _torchAt = at;
}

// ----- ghosts on a rope -----
// The rope is a row of knots, each pulled along by the one before; the first hangs on the cursor.
// Every ghost flies to its knot at its own pace. Once there it keeps up with the rope, however fast that is.
// Ghosts that don't move leave no ink, so the rope sways a little even when the mouse rests.
const KNOT_GAP = 0.075;
const ROPE_BRUSH = 0.4;             // ink of a ghost on the rope compared with a free one
let _rope = null;                   // { crew, knots }

function pullRope(dt) {
    const mouse = [_blackHoleCursorX * screenRatio(), _blackHoleCursorY];
    if (!_rope) _rope = { crew: [], knots: [], time: 0 };
    const r = _rope;
    r.time += dt;
    r.crew = r.crew.filter((g) => ghosts.includes(g) && g.stunt instanceof RopeFlight);
    const far = (g) => Math.hypot(g.currentPos.x * screenRatio() - mouse[0], g.currentPos.y - mouse[1]);
    ghosts.filter((g) => !r.crew.includes(g) && g.prevPos && g.presence() > 0).sort((a, b) => far(a) - far(b)).forEach((g) => {
        g.stunt = new RopeFlight(g, motionNow(g));
        r.crew.push(g);
    });
    // At first it lies towards where most of the ghosts come from
    if (!r.knots.length && r.crew.length) {
        const middle = [0, 1].map((k) => r.crew.reduce((sum, g) => sum + g.stunt.pos[k], 0) / r.crew.length);
        r.way = heading(mouse, Math.hypot(middle[0] - mouse[0], middle[1] - mouse[1]) > 0.02 ? middle : [screenRatio() / 2, 0.5001]);
    }
    let before = mouse;
    r.crew.forEach((g, i) => {
        const old = r.knots[i];
        if (!old) {
            const last = i > 1 ? heading(r.knots[i - 2], before) : r.way;
            r.knots[i] = i ? [before[0] + last[0] * KNOT_GAP, before[1] + last[1] * KNOT_GAP] : mouse;
        } else {
            const way = heading(before, old), gap = Math.min(i ? KNOT_GAP : 0, Math.hypot(old[0] - before[0], old[1] - before[1]));
            r.knots[i] = [before[0] + way[0] * gap, before[1] + way[1] * gap];
        }
        const along = i ? heading(r.knots[i], before) : [0, 0], sway = 0.022 * Math.min(1, i / 3) * Math.sin(r.time * 4.2 - i * 0.8);
        const circle = 0.014 * Math.max(0, 1 - i / 3);      // the first ones hover around the cursor
        g.stunt.goal = [r.knots[i][0] - along[1] * sway + circle * Math.cos(r.time * 5 + i * 2), r.knots[i][1] + along[0] * sway + circle * Math.sin(r.time * 5 + i * 2)];
        before = r.knots[i];
    });
}

function releaseRope() {
    if (!_rope) return;
    _rope.crew.forEach((g) => { if (g.stunt instanceof RopeFlight) g.stunt.letGo(); });
    _rope = null;
}

// Place and speed of a ghost at this moment, whatever it is doing.
function motionNow(ghost) {
    if (!ghost.stunt) return ghost.wanderAt(ghost.timeX, ghost.timeY);
    const flight = ghost.stunt, pos = flight.pos;
    if (!flight.legs || !flight.legs.length) return { pos, speed: flight.speed };
    const e = 0.02, t = Math.max(e, flight.time), a = flight.legs[0].at(t - e), b = flight.legs[0].at(t);
    return { pos, speed: [(b[0] - a[0]) / e, (b[1] - a[1]) / e] };
}

// Used by Ghost in place of a StuntFlight.
class RopeFlight {
    constructor(ghost, now) {
        this.ghost = ghost;
        this.pos = now.pos;
        this.speed = now.speed;
        this.goal = now.pos;
        this.own = Math.min(1.1, Math.max(0.3, 0.5 * Math.pow(ghost.pace() / 0.108, 0.85)));     // speed on the way there
        this.tied = 0;              // 0 = still on its way, 1 = part of the rope
        this.arrived = false;
        this.wait = -1;             // seconds left to stay where it was let go
        this.time = 0;
        this.home = null;           // the flight back into the wandering
        this.over = false;
        this.rest = 0;
    }

    letGo() {
        this.wait = between(1, 2);
        this.time = 0;
        this.goal = this.pos;
    }

    fly(dt) {
        this.time += dt;
        if (this.home) {
            const before = this.pos;
            this.pos = this.home.at(this.time);
            if (dt > 0) this.speed = this.pos.map((v, k) => (v - before[k]) / dt);
            this.rest = this.time - this.home.seconds;
            this.over = this.rest >= 0;
        } else if (this.wait >= 0) {        // hovers on the spot
            const a = this.time * 6;
            this.steer(dt, [this.goal[0] + 0.012 * Math.sin(a), this.goal[1] + 0.012 * Math.sin(a * 0.5)], 0.5, 6, 6);
            if ((this.wait -= dt) < 0) {
                this.home = glideHome(this.ghost, { pos: this.pos, speed: this.speed, push: [0, 0] }, stuntPace([this.ghost], 1));
                this.time = 0;
            }
        } else {
            if (Math.hypot(this.goal[0] - this.pos[0], this.goal[1] - this.pos[1]) < 0.06) this.arrived = true;
            if (this.arrived) this.tied = Math.min(1, this.tied + dt / 0.8);
            this.steer(dt, this.goal, this.own + (4 - this.own) * this.tied, 3 + 11 * this.tied, 3 + 19 * this.tied);
        }
        return { x: this.pos[0] / screenRatio(), y: this.pos[1] };
    }

    // Heads for a place: never faster than most, slower the closer it is, and without sudden turns.
    steer(dt, goal, most, pull, turn) {
        const way = [goal[0] - this.pos[0], goal[1] - this.pos[1]], wish = Math.min(pull, most / Math.max(1e-6, Math.hypot(way[0], way[1])));
        const part = 1 - Math.exp(-dt * turn);
        this.speed = this.speed.map((v, k) => v + (way[k] * wish - v) * part);
        this.pos = this.pos.map((v, k) => v + this.speed[k] * dt);
    }

    keepInk() { return 0; }
    // Many ghosts in one place would glow white, so each of them paints a thinner and fainter line.
    brush() { return this.home ? Math.min(1, ROPE_BRUSH + this.time / 1.5) : 1 + (ROPE_BRUSH - 1) * Math.max(this.tied, this.wait >= 0 ? 1 : 0); }
    clearsTrails() { return false; }
}
