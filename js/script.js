/*
MIT License

Copyright (c) 2017 Pavel Dobryakov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

'use strict';

const canvas = document.getElementsByTagName('canvas')[0];
resizeCanvas();

let config = {
    SIM_RESOLUTION: 128,
    DYE_RESOLUTION: 1024,
    DENSITY_DISSIPATION: 1,
    VELOCITY_DISSIPATION: 0.2,
    PRESSURE: 0.8,
    PRESSURE_ITERATIONS: 20,
    CURL: 30,
    SPLAT_RADIUS: 0.25,
    SPLAT_FORCE: 10000,
    SHADING: true,
    PAUSED: false,
    BACK_COLOR: { r: 0, g: 0, b: 0 },
    TRANSPARENT: false,
    BLOOM_MODE: 0, // 0=Off, 1=Bloom, 2=Soft, 3=Glow
    BLOOM_ITERATIONS: 8,
    BLOOM_RESOLUTION: 256,
    BLOOM_INTENSITY: 0.8,
    BLOOM_THRESHOLD: 0.6,
    BLOOM_SOFT_KNEE: 0.7,
    GLOW_INTENSITY: 0.6, // only for BLOOM_MODE 3
    SUNRAYS: false,
    SUNRAYS_RESOLUTION: 196,
    SUNRAYS_WEIGHT: 1.0,
    SOUND_SENSITIVITY: 0.25,
    FREQ_RANGE: 40,
    FREQ_MULTI: 0.1
};

// The values as set in the menu. Drift moves the ones in config around them, see autoAnimateConfig()
let baseConfig = {
    DENSITY_DISSIPATION: 1,
    VELOCITY_DISSIPATION: 0.2,
    CURL: 30,
    SPLAT_RADIUS: 0.25
};

// ----- Looks -----
// What a look means when it doesn't mention one of these, so nothing lingers from the look before.
const LOOK_BASE = {
    simSpeed: 100, flameMode: false, waterMode: false, lookPicture: 0, inkLight: 60,
    ghostLife: 20, ghostTrail: 50, randomSplatRandom: false, pictureBrightness: 100,
    playful: true, veryPlayful: false, soundSensitivity: 25,
    waterLevel: 75, waveHeight: 40, inkWeight: 25, spray: 50,
    bgImgChk: true, mist: 0, swampGas: 0, vents: 0, stars: 0, dust: 30,
    enhancedMusic: false, fountainPower: 50, fountainRate: 50, splashPower: 50, splashRate: 50,
    confetti: false, clickGas: false, clickInk: false, clickTorch: false, clickSplash: false, clickStunt: false, clickGhosts: false,      // see clicks.js
    flameEmitterForce: 45, flameBuoyancy: 50, flameHeight: 50, smokeAmount: 45, smokeOpacity: 60, flameEmitterWidth: 70, flameBurstGap: 0
};

const PRESETS = {
    0: { // Default: the start values, also used by "Reset all"
        name: "Default",
        bgColor: "#162238",
        bgBrightness: 0,
        quality: 1,
        simResolution: 1,
        simSpeed: 100,
        densityDiffusion: 10,
        velocityDiffusion: 100,
        pressure: 10,
        vorticity: 20,
        splatRadius: 10,
        autoAnimateStrength: 1,
        randomSplats: false,
        randomSplatInterval: 5,
        musicSplats: false,
        audioDancingGhosts: false,
        audioFountainVisualizer: false,
        colorPalette: 0,
        customColor1: "#FF0000",
        customColor2: "#00FF00",
        customColor3: "#0000FF",
        paletteBrightness: 100,
        densityCapping: false,
        colorEffect: 1,
        effectSpeed: 50,
        shading: true,
        bloomEnable: 0,
        bloomIntensity: 15,
        bloomThreshold: 75,
        sunRaysEnable: true,
        sunRaysWeight: 40,
        ghostCount: 2,
        ghostBehavior: 1,
        ghostLife: 61,      // forever
        dust: 0,
        wind: 0,
        gravity: 10,
        weather: 10,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: true,
        blackHolePaletteSync: false,
        candleMode: false,
        cursorBehavior: 0,
        flameMode: false,
        flameEmitterForce: 45,
        flameBuoyancy: 50,
        flameHeight: 50,
        smokeAmount: 45,
        smokeOpacity: 60,
        flameEmitterWidth: 70,
        flameBurstGap: 0
    },
    1: { // Calm Ocean
        name: "Calm Ocean",
        waterMode: true,
        waterLevel: 75,
        waveHeight: 52,
        inkWeight: 25,
        spray: 50,
        lookPicture: 4,
        mist: 10,
        vents: 20,
        stars: 68,
        dust: 10,
        bgImgChk: true,
        bgColor: "#071821",
        bgBrightness: 25,
        pictureBrightness: 25,
        inkLight: 100,
        quality: 1,
        simResolution: 1,
        densityDiffusion: 17,
        velocityDiffusion: 324,
        pressure: 40,
        vorticity: 26,
        splatRadius: 25,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 3,
        randomSplatRandom: true,
        musicSplats: false,
        audioDancingGhosts: true,
        audioFountainVisualizer: false,
        colorPalette: 2, // Ocean
        paletteBrightness: 20,
        densityCapping: false,
        colorEffect: 1, // Fade
        effectSpeed: 55,
        shading: true,
        bloomEnable: 2, // Soft Bloom
        bloomIntensity: 20,
        bloomThreshold: 70,
        sunRaysEnable: true,
        sunRaysWeight: 35,
        ghostCount: 2,
        ghostBehavior: 2, // Chill
        wind: -10,
        gravity: 9,
        weather: 0,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        clickInk: true,
        blackHolePaletteSync: true,
        candleMode: false,
        cursorBehavior: 2
    },
    2: { // Firestorm
        name: "Firestorm",
        bgColor: "#2e0e09",
        bgImgChk: true,
        lookPicture: 3,
        bgBrightness: 60,
        quality: 1,
        simResolution: 1,
        simSpeed: 40,
        densityDiffusion: 40,
        velocityDiffusion: 100,
        pressure: 50,
        vorticity: 50,
        splatRadius: 10,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 2,
        musicSplats: true,
        audioDancingGhosts: true,
        audioFountainVisualizer: false,
        colorPalette: 3,
        paletteBrightness: 100,
        densityCapping: false,
        colorEffect: 0,
        effectSpeed: 50,
        shading: true,
        bloomEnable: 1,
        bloomIntensity: 15,
        bloomThreshold: 50,
        sunRaysEnable: true,
        sunRaysWeight: 40,
        ghostCount: 1,
        ghostBehavior: 0,
        wind: 0,
        gravity: 5,       // the gentlest fall the sun in the menu can set
        weather: 10,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        clickTorch: true,
        blackHolePaletteSync: false,
        candleMode: true,
        cursorBehavior: 0,
        flameMode: true,
        flameBuoyancy: 30,
        flameHeight: 30,
        smokeAmount: 50,
        smokeOpacity: 50,
        flameEmitterWidth: 32,      // as wide as the fireplace in the picture
        flameEmitterForce: 80,
        flameBurstGap: 0
    },
    3: { // Cosmic Void
        name: "Cosmic Void",
        bgColor: "#1d0f33",
        bgImgChk: true,
        lookPicture: 2,
        stars: 100,
        dust: 0,
        bgBrightness: 20,
        quality: 1,
        simResolution: 1,
        densityDiffusion: 12,
        velocityDiffusion: 400,
        pressure: 10,
        vorticity: 25,
        splatRadius: 20,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 3,
        musicSplats: true,
        audioDancingGhosts: true,
        audioFountainVisualizer: false,
        colorPalette: 10, // Cosmic
        paletteBrightness: 30,
        densityCapping: false,
        colorEffect: 1,
        effectSpeed: 50,
        shading: true,
        bloomEnable: 1, // Glow
        bloomIntensity: 10,
        bloomThreshold: 76,
        sunRaysEnable: true,
        sunRaysWeight: 60,
        ghostCount: 2,
        ghostBehavior: 2,
        wind: 0,
        gravity: 0,
        weather: 0,
        blackHoleSpawnRate: 3, // Normal
        clickToCreateBlackHole: true,
        blackHolePaletteSync: true,
        candleMode: false,
        ghostLife: 5,
        ghostTrail: 70,
        randomSplatRandom: true,
        inkLight: 50,
        cursorBehavior: 0
    },
    4: { // Synthwave Night
        name: "Synthwave Night",
        bgColor: "#411442",
        simSpeed: 200,
        bgImgChk: true,
        lookPicture: 6,
        bgBrightness: 10,
        quality: 1,
        simResolution: 1,
        densityDiffusion: 27,
        velocityDiffusion: 100,
        pressure: 12,
        vorticity: 45,
        splatRadius: 12,
        autoAnimateStrength: 0,
        randomSplats: false,
        randomSplatInterval: 5,
        musicSplats: false,
        audioDancingGhosts: true,
        audioFountainVisualizer: false,
        colorPalette: 6, // Synthwave
        paletteBrightness: 100,
        densityCapping: false,
        colorEffect: 2, // Hue Jump
        effectSpeed: 40,
        shading: true,
        bloomEnable: 1,
        bloomIntensity: 68,
        bloomThreshold: 48,
        sunRaysEnable: false,
        sunRaysWeight: 40,
        ghostCount: 5,
        ghostBehavior: 1, // Wandering
        wind: 0,
        gravity: 0,
        weather: 0,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        clickStunt: true,
        blackHolePaletteSync: true,
        candleMode: false,
        cursorBehavior: 0
    },
    5: { // Party Mode
        name: "Party Mode",
        bgColor: "#331247",
        lookPicture: 8,
        swampGas: 50,
        stars: 100,
        mist: 10,
        dust: 0,
        bgBrightness: 20,
        inkLight: 100,
        quality: 1,
        simResolution: 1,
        densityDiffusion: 40,
        velocityDiffusion: 398,
        pressure: 30,
        vorticity: 45,
        splatRadius: 10,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 2,
        musicSplats: true,
        splashPower: 100,
        splashRate: 20,
        audioDancingGhosts: true,
        audioFountainVisualizer: true,
        confetti: true,
        soundSensitivity: 46,
        colorPalette: 1, // Rainbow
        paletteBrightness: 25,
        densityCapping: false,
        colorEffect: 1, // Fade
        effectSpeed: 50,
        shading: true,
        bloomEnable: 1,
        bloomIntensity: 34,
        bloomThreshold: 100,
        sunRaysEnable: true,
        sunRaysWeight: 45,
        ghostCount: 4,
        ghostLife: 61, // forever
        playful: false,
        ghostBehavior: 1,
        wind: 0,
        gravity: 0,
        weather: 33,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        blackHolePaletteSync: true,
        candleMode: false,
        cursorBehavior: 0
    },
    6: { // Minimal Zen
        name: "Minimal Zen",
        bgColor: "#383a3d",
        bgImgChk: true,
        lookPicture: 5,
        bgBrightness: 15,
        inkLight: 100,
        simSpeed: 25,
        quality: 2,
        simResolution: 2,
        densityDiffusion: 15,
        velocityDiffusion: 250,
        pressure: 10,
        vorticity: 8,
        splatRadius: 25,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 1,
        musicSplats: false,
        audioDancingGhosts: false,
        audioFountainVisualizer: false,
        colorPalette: 11, // Monochrome
        paletteBrightness: 70,
        densityCapping: true,
        colorEffect: 0, // Static
        effectSpeed: 30,
        shading: false,
        bloomEnable: 0,
        bloomIntensity: 10,
        bloomThreshold: 90,
        sunRaysEnable: false,
        sunRaysWeight: 30,
        ghostCount: 1,
        ghostTrail: 10,
        ghostBehavior: 2, // Chill
        wind: 0,
        gravity: 0,
        weather: 0,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        clickSplash: true,
        blackHolePaletteSync: false,
        candleMode: false,
        cursorBehavior: 0
    },
    7: { // Toxic Swamp
        name: "Toxic Swamp",
        bgColor: "#1d470e",
        simSpeed: 60,
        ghostTrail: 10,
        lookPicture: 7,
        mist: 50,
        swampGas: 85,
        inkLight: 100,
        randomSplatRandom: true,
        ghostLife: 61,
        bgBrightness: 20,
        quality: 1,
        simResolution: 1,
        densityDiffusion: 28,
        velocityDiffusion: 0,
        pressure: 50,
        vorticity: 15,
        splatRadius: 10,
        autoAnimateStrength: 0,
        randomSplats: true,
        randomSplatInterval: 3,
        musicSplats: false,
        audioDancingGhosts: true,
        audioFountainVisualizer: false,
        colorPalette: 0, // Custom
        customColor1: "#b000e6",
        customColor2: "#63ff19",
        customColor3: "#29cc00",
        paletteBrightness: 20,
        densityCapping: false,
        colorEffect: 0, // Static
        effectSpeed: 48,
        shading: true,
        bloomEnable: 0,
        bloomIntensity: 23,
        bloomThreshold: 38,
        sunRaysEnable: true,
        sunRaysWeight: 60,
        ghostCount: 4,
        ghostBehavior: 1,
        wind: 0,
        gravity: 0,
        weather: 100,
        blackHoleSpawnRate: 0,
        clickToCreateBlackHole: false,
        clickGas: true,
        blackHolePaletteSync: true,
        candleMode: false,
        cursorBehavior: 2 // Push only
    }
};

// Goes through livelyPropertyListener(), so every change has its usual side effects.
function applyPreset(id) {
    if (!PRESETS[id]) return;
    const values = Object.assign({}, LOOK_BASE, PRESETS[id]);
    Object.keys(values).forEach((key) => { if (key !== 'name') livelyPropertyListener(key, values[key]); });
}

var randomSplatInterval = 5;     // seconds between two random splashes
var _randomSplatJitter = false;  // "Irregular timing": up to half the pause on top
var _splashLeft = 5;             // seconds until the next one

function splashPause() { return randomSplatInterval * (_randomSplatJitter ? 1 + Math.random() * 0.5 : 1); }

// Random splashes follow their own clock and never listen to the music.
// Counts real seconds, so a low frame rate doesn't stretch the pauses.
function updateRandomSplashes(seconds) {
    if (!_randomSplats || _isSleep) return;
    _splashLeft -= seconds;
    if (_splashLeft > 0) return;
    multipleSplats(1);
    _splashLeft = Math.max(0, _splashLeft + splashPause());
}

var _isSleep = false;

// ---------------------------------------------------------------------------
// Frame-loop health / injection budget
//
// Everything that injects dye MUST be frame-bound. Lively drives
// livelyAudioListener() in REAL TIME, but the simulation only advances (and dissipates) inside the requestAnimationFrame
// loop. When the wallpaper is occluded or unfocused - e.g. Lively starting at
// boot behind other windows - the browser throttles rAF down to a few fps while
// those real-time callbacks keep firing at full rate. Injection then massively
// outruns dissipation and the screen accumulates into a white blob (clicking
// restores focus, rAF returns to 60fps and it clears within seconds).
//
// So: real-time callbacks never draw. They only queue, the queue is bounded,
// and nothing is queued at all while the loop is stalled.
// ---------------------------------------------------------------------------
const SPLAT_QUEUE_MAX = 8;   // max queued bursts, so a stall can't burst later
const SPLAT_BURST_MAX = 25;  // max splats within a single queued burst
const SIM_STALL_MS = 250;    // no frame for this long => treat the sim as stalled
let _lastFrameTime = Date.now();

function isSimRunning() {
    return (Date.now() - _lastFrameTime) < SIM_STALL_MS;
}

// Queue a splat burst for the frame loop to emit. Never draws directly.
function queueSplats(amount, power = 1) {
    if (!isSimRunning()) return;                 // loop stalled - would only pile up
    if (splatStack.length >= SPLAT_QUEUE_MAX) return;
    // Clamp the burst size so a single audio spike can't dump hundreds of splats
    // into one frame (that alone can wash the screen out).
    splatStack.push({ amount: Math.max(1, Math.min(Math.round(amount * power), SPLAT_BURST_MAX)), power });
}

// Lively hides the page to pause the wallpaper.
document.addEventListener('visibilitychange', () => { _isSleep = document.hidden; });

let lastBass = 0;

// Dancing ghosts: a beat makes them dash for a moment
const GHOST_DASH_SECONDS = 0.2;
const GHOST_DASH_SPEED = 5;             // times the usual speed
let _audioGhostBoostTimer = 0;          // seconds left
let _audioGhostSpeedMultiplier = 1.0;

// Called by Lively with 128 loudness values, low notes first.
function livelyAudioListener(audioArray) {
    if (_enhancedMusic && !_isSleep) return hearMusic(audioArray);
    if (audioArray[0] === 0 || _isSleep) return;

    let bass = 0.0;
    for (let i = 0; i <= config.FREQ_RANGE; i++)
        bass += audioArray[i] * 2;
    bass /= (config.FREQ_RANGE * 2) * config.FREQ_MULTI;

    // Any rise of the bass counts as a beat
    const currentBassValue = Math.floor((bass * config.SOUND_SENSITIVITY) * 10);
    const beatStrength = currentBassValue - lastBass;
    if (beatStrength > 0) playBeat(beatStrength);
    lastBass = currentBassValue;
}

function triggerGhostDance() {
    _audioGhostBoostTimer = GHOST_DASH_SECONDS;
    _audioGhostSpeedMultiplier = GHOST_DASH_SPEED;
}

// ----- Fountains -----
let fountainParticles = [];

class FountainParticle {
    constructor(x, strength) {
        this.x = x;
        this.y = 0.01; // Start at bottom
        this.age = 0;
        this.lifetime = 0.1; // Very short lifetime - quick burst

        // The stronger the beat, the faster the jet
        const baseVelocity = 0.6;
        const strengthMultiplier = Math.min(strength * 0.3, 5.0);
        this.velocity = baseVelocity * (1.0 + strengthMultiplier) * (0.35 + 0.65 * _fountainPower);

        // Get color from palette
        const color = getColorForContext('random_splat', 0, 0.35 + 0.65 * _fountainPower);
        this.color = {
            r: color.r * 10.0,
            g: color.g * 10.0,
            b: color.b * 10.0
        };

        this.prevX = x;
        this.prevY = this.y;
    }

    update(dt) {
        this.age += dt;

        // Move upward with constant velocity (no gravity, no drift)
        this.y += this.velocity * dt * 2.5;

        return this.age < this.lifetime;
    }

    getPosition() {
        return {
            x: this.x,
            y: this.y,
            prevX: this.prevX,
            prevY: this.prevY
        };
    }

    updatePrevPosition() {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    getSplatForce() {
        // Splat force directly proportional to movement speed
        // Fast particles = thin trails (like mouse/ghosts)
        // Slow particles = thick trails
        const baseDx = (this.x - this.prevX) * canvas.width * 10;
        const baseDy = (this.y - this.prevY) * canvas.height * 10;

        // Minimal multiplier to maintain visibility, but let speed dominate
        const forceMultiplier = 0.5;

        return {
            dx: baseDx * forceMultiplier,
            dy: baseDy * forceMultiplier
        };
    }
}

// Called from the real-time audio callback, so it is bounded the same way as the
// splat queue: no spawning while the frame loop is stalled (the particles would
// otherwise pile up and all splat at once on the next frame), and a hard cap on
// how many can be alive at a time.
const FOUNTAIN_PARTICLE_MAX = 60;
function createFountainBurst(strength, x = Math.random()) {     // x: place on the ground
    if (!isSimRunning()) return;
    if (fountainParticles.length >= FOUNTAIN_PARTICLE_MAX) return;
    const particle = new FountainParticle(x, strength);
    fountainParticles.push(particle);
}

function updateFountainParticles(dt) {
    if (!_audioFountainVisualizer) {
        fountainParticles = [];
        return;
    }

    // Update all particles
    fountainParticles = fountainParticles.filter(particle => {
        const alive = particle.update(dt);

        if (alive) {
            // Create splat trail as particle moves
            const pos = particle.getPosition();
            const force = particle.getSplatForce();

            // Only create splat if there's movement
            const movement = Math.sqrt(force.dx * force.dx + force.dy * force.dy);
            const strokes = dt * STROKES_PER_SECOND, c = particle.color;
            if (movement > 0.4 * strokes) {
                splat(pos.x, pos.y, force.dx, force.dy, { r: c.r * strokes, g: c.g * strokes, b: c.b * strokes });
            }

            particle.updatePrevPosition();
        }

        return alive;
    });
}

// Ghosts, fountains and the cursor paint this many strokes per second. At other frame rates
// each stroke carries more or less ink, so a look doesn't depend on the screen.
const STROKES_PER_SECOND = 180;
const FLAME_EMITTER_POINTS = 7;
// While flames burn the canvas reaches this far below the screen (percent of its height),
// so the glowing spots where they start stay out of sight.
const FLAME_CELLAR = 7;
// Heat injected per second (before flicker/power). Emission is rate-based (scaled
// by dt) so it stays balanced with the dt-scaled dissipation/cooling regardless
// of frame rate or simSpeed - otherwise heat accumulates and the screen whitens.
const FLAME_HEAT_RATE = 50;

// Flame height is burning time times rising speed, so the slider drives both:
// how long the gas stays hot and how hard it is pushed upward.
function flameShape() {
    const h = _flameHeight;
    return {
        lift: 0.45 + 1.5 * h,                       // factor on buoyancy
        kick: 0.25 + 1.1 * h,                       // factor on the jet at the bottom
        burn: 0.22 * Math.pow(13, h)                // seconds until a flame has burnt out
    };
}

// Share of smoke lost per second: quick wisps above small flames, a little more time above tall ones.
function smokeFade() { return Math.min(3, Math.max(1.6, 3.5 / flameShape().burn)); }

// Ordinary ink leaves the alpha channel at 1; flames use that channel for smoke.
function clearSmoke() {
    gl.colorMask(false, false, false, true);
    gl.clearColor(0, 0, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye.read.fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
    gl.colorMask(true, true, true, true);
}

// Inject one flame puff at emitter point i. dt is the (sim-time) step this frame.
function emitFlamePoint(i, t, dt) {
    const points = FLAME_EMITTER_POINTS;
    const bandLeft = 0.5 - _flameEmitterWidth * 0.5;

    // Even spread across the emitter band, with per-point horizontal sway.
    const base = bandLeft + _flameEmitterWidth * ((i + 0.5) / points);
    const sway = (Math.sin(t * 7.0 + i * 1.7) + Math.sin(t * 3.3 + i * 4.1)) * 0.015;
    const x = base + sway;
    const y = 0.03 + Math.random() * 0.02; // just above the bottom edge

    // Flicker the base heat so the fire pulses instead of being a flat wall.
    const flick = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 11.0 + i * 2.3));

    // _flameEmitterForce scales BOTH the injected heat (density/brightness) and
    // the upward kick of the bottom flames. It is independent of the buoyancy
    // pass, so cursor and ghost fire are unaffected by this slider.
    // As the burst spacing widens, ease the power down so lone, far-apart bursts
    // stay gentle instead of erupting at full strength.
    const power = _flameEmitterForce * (1.0 - 0.6 * _flameBurstGap);
    // Rate-based heat (per second * dt) -> frame-rate / simSpeed independent.
    const heat = FLAME_HEAT_RATE * dt * flick * power;
    const color = { r: heat, g: heat, b: heat }; // neutral; ramp does the coloring

    // Velocity counts in grid cells, so scale by the grid to look the same on every Flow setting,
    // and by time, or a faster screen would blow the same fire apart.
    const kick = power * flameShape().kick * velocity.height / 256 * dt * 60;
    const dx = Math.sin(t * 5.0 + i) * 200 * kick;
    const dy = (500 + Math.random() * 350) * kick;

    // Hot splats carry no smoke directly (smoke is born from cooling).
    splat(x, y, dx, dy, color, 0.0);
}

// Flame emitter: inject neutral hot dye + upward velocity along a flickering band
// at the bottom of the screen. The blackbody display ramp turns the injected heat
// into fire colors; cooling later converts it into smoke.
//
// _flameBurstGap controls the cadence: 0 = continuous fire; higher
// values make each emitter point fire in short, independent bursts with random
// idle gaps of up to _flameBurstGap*15 seconds between them, and also ease the
// per-burst emitter power down so far-apart bursts stay gentle.
function updateFlameEmitter(dt) {
    if (!_flameMode) return;
    _flameTime += dt;

    const t = _flameTime;
    const points = FLAME_EMITTER_POINTS;
    const maxGap = _flameBurstGap * 15.0; // seconds (0 = continuous, up to 15s apart)

    // Continuous mode: every point fires every frame.
    if (maxGap <= 0.001) {
        for (let i = 0; i < points; i++) emitFlamePoint(i, t, dt);
        return;
    }

    // Burst mode: each point runs its own independent burst/idle schedule.
    if (!_flameEmitterState || _flameEmitterState.length !== points) {
        _flameEmitterState = [];
        for (let i = 0; i < points; i++) {
            // Stagger initial gaps so points don't all start together.
            _flameEmitterState[i] = { bursting: false, burstTimer: 0, gapTimer: Math.random() * maxGap };
        }
    }

    for (let i = 0; i < points; i++) {
        const s = _flameEmitterState[i];
        if (s.bursting) {
            emitFlamePoint(i, t, dt);
            s.burstTimer -= dt;
            if (s.burstTimer <= 0) {
                s.bursting = false;
                s.gapTimer = Math.random() * maxGap; // random independent idle time
            }
        } else {
            s.gapTimer -= dt;
            if (s.gapTimer <= 0) {
                s.bursting = true;
                s.burstTimer = 0.08 + Math.random() * 0.14; // short puff (~0.08-0.22s)
                emitFlamePoint(i, t, dt);
            }
        }
    }
}

// Splashes in random directions, at random places unless one is given.
function multipleSplats (amount, power = 1) {
    for (let i = 0; i < amount; i++) {
        const color = getColorForContext('random_splat', 0, power);

        color.r *= 10.0;
        color.g *= 10.0;
        color.b *= 10.0;

        const x = Math.random();
        const y = Math.random();

        let dx, dy;
        if (_candleMode) {
            // Candle Mode: Force upward movement only
            dx = 500 * (Math.random() - 0.5); // Small horizontal variation
            dy = 10000 * Math.random(); // Strong upward force
        } else {
            // Normal mode: Random directions
            dx = 1000 * (Math.random() - 0.5);
            dy = 1000 * (Math.random() - 0.5);
        }

        splat(x, y, dx * power, dy * power, color);
    }
}

/**
 * The color with which something paints right now.
 *
 * @param {string} context - 'mouse', 'ghost', or 'random_splat'
 * @param {number} timeOffset - for ghosts: place in the palette (0-1), so that each has a color of its own
 * @param {number} brightness - factor, e.g. to dim ghosts
 * @returns {object} r, g, b, scaled by 0.15
 */
function getColorForContext(context, timeOffset = 0, brightness = 1.0) {
    const palette = getCurrentPalette();

    let progress;

    if (_colorEffectMode === 0) {
        // STATIC MODE
        if (context === 'mouse') {
            progress = 0.0; // Always primary (first color)
        } else if (context === 'ghost') {
            progress = timeOffset;
        } else {
            // random_splat - ONLY exact palette colors (0.0, 0.5, 1.0)
            progress = Math.floor(Math.random() * 3) / 2;
        }
    } else {
        // FADE or HUE JUMP MODE
        if (context === 'random_splat') {
            // Random splat - random color from palette (can be any value 0-1)
            progress = Math.random();
        } else {
            // Mouse and Ghost - cycle through palette with timeOffset
            progress = (_globalColorTime + timeOffset) % 1.0;
        }
    }

    const hsvColor = getColorFromPalette(palette, progress);
    hsvColor.v *= brightness;

    const rgb = HSVtoRGB(hsvColor.h, hsvColor.s, hsvColor.v);
    return { r: rgb.r * 0.15, g: rgb.g * 0.15, b: rgb.b * 0.15 };
}

let _randomSplats = false;
let _musicSplats = false;
let _audioDancingGhosts = true;
let _audioFountainVisualizer = false;

let _candleMode = false;      // "Candlelight": ink from the cursor, ghosts and splashes rises

let _bgImageChk = false;
let _bgImagePath = "";
let _bgBrightness = 100; // 0-100, see shadeBackground()
let _pictureBrightness = 100; // 0-100, only for looks with pictures for day and night
let _autoAnimateSpeed = 0; // Multiplier for autoTime speed - initialized to "Off" (0 = disabled)
let _autoAnimateIntensity = 0; // Multiplier for animation amplitude - initialized to "Off" (0 = disabled)

function isVideoFile(filepath) {
    const ext = filepath.toLowerCase().split('.').pop();
    return ext === 'mp4' || ext === 'webm';
}

// Lively sends "folder\\file name.jpg"; spaces, brackets and # are allowed in there.
function backgroundUrl(filepath) {
    return filepath.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/[()']/g, escape);
}

// A look can bring its own picture. Saved settings and preset codes hold the position
// in this list, so only ever add at the end. layers names a file with two pictures, one for above
// and one for below the water; while the water is on, the waves cut them apart.
// The files lie in "looks", apart from the folder Lively copies people's own pictures to. The menu shows
// a 480 x 270 copy from "looks/small". New entries also belong in CREDITS.md.
const LOOK_PICTURES = [
    null,
    { file: 'Haunted Night.jpg', credit: 'KoolShooters / Pexels' },
    { file: 'Cosmic Void.jpg', credit: 'Renato Calsavara / Pexels' },
    { file: 'Firestorm.jpg', credit: 'cottonbro studio / Pexels' },
    { file: 'Calm Ocean.jpg', layers: 'Calm Ocean.js', credit: 'Jess Loiterton, InstaWalli, Kevin Clyde Berbano' },
    { file: 'Minimal Zen.jpg', credit: 'Labskiii / Pexels' },
    { file: 'Synthwave Night.jpg', credit: 'Merlin Lightpainting / Pexels' },
    { file: 'Toxic Swamp.jpg', credit: 'Ahmed / Pexels' },
    { file: 'Party Mode.jpg', credit: 'Anna Pou / Pexels' }
];
let _lookPicture = 0;       // 0 = the look has none
let _ownPicture = false;    // true: always keep the picture chosen in Lively

function currentPicture() {
    const look = usedLookPicture();
    return look ? 'looks/' + look.file : _bgImagePath;
}

// The entry of the look's picture, or null while the own one is shown.
function usedLookPicture() {
    return _ownPicture && _bgImagePath ? null : LOOK_PICTURES[_lookPicture];
}

// A video is either stretched to the exact size of the screen, like pictures are, or shown in its
// original size, pixel by pixel, in the middle. The background color shows around a video that is smaller than the screen.
let _stretchVideo = true;
let _bgColor = '#000000';

// The size of a centered video in CSS pixels, or null while it is stretched or not loaded yet.
function centeredSize(video) {
    if (_stretchVideo || !video.videoWidth) return null;
    const ratio = window.devicePixelRatio || 1;
    return { width: video.videoWidth / ratio, height: video.videoHeight / ratio };
}

function fitVideo() {
    const video = document.getElementById('background-video'), size = centeredSize(video);
    const ratio = window.devicePixelRatio || 1;
    const middle = (screenSize, videoSize) => Math.round((screenSize - videoSize) / 2 * ratio) / ratio + 'px';    // on whole pixels, so it stays sharp
    video.style.width = size ? size.width + 'px' : '100%';
    video.style.height = size ? size.height + 'px' : '100%';
    video.style.left = size ? middle(innerWidth, size.width) : '0';
    video.style.top = size ? middle(innerHeight, size.height) : '0';
    document.body.style.backgroundColor = size && video.style.display !== 'none' ? _bgColor : '';
}
['loadedmetadata', 'resize'].forEach((event) => document.getElementById('background-video').addEventListener(event, fitVideo));
window.addEventListener('resize', fitVideo);

let _shownBackground = null;
function updateBackground(filepath, enabled) {
    const wanted = enabled && filepath ? filepath : '';
    config.TRANSPARENT = wanted !== '';             // without a picture the background color fills the canvas
    if (wanted === _shownBackground) return;        // a running video shouldn't start over
    _shownBackground = wanted;
    const videoElement = document.getElementById('background-video');

    if (!enabled || !filepath) {
        // Hide both video and image background
        videoElement.style.display = 'none';
        videoElement.pause();
        videoElement.src = '';
        document.body.style.backgroundImage = 'none';
        fitVideo();
        return;
    }

    if (isVideoFile(filepath)) {
        // Show video background
        document.body.style.backgroundImage = 'none';
        videoElement.src = backgroundUrl(filepath);
        videoElement.style.display = 'block';
        videoElement.load();
        videoElement.play().catch(err => {
            console.warn('Video autoplay failed:', err);
        });
    } else {
        // Show image background
        videoElement.style.display = 'none';
        videoElement.pause();
        videoElement.src = '';
        document.body.style.backgroundImage = "url(" + backgroundUrl(filepath) + ")";
    }
    fitVideo();
}

// ----- Pictures above and below the water -----
// Without water, and until the layers are loaded, the page itself shows the look's single picture.
// Each side can have a second picture for the night; Daylight fades between the two.
let pictureLayers = null;   // { file, ready, above, below, aboveNight, belowNight }

function updateLayers() {
    const look = _bgImageChk && _waterMode ? usedLookPicture() : null;
    loadLayers(look && look.layers);
}

const LAYER_NAMES = ['above', 'below', 'aboveNight', 'belowNight'];
function freeLayers(layers) {
    LAYER_NAMES.forEach((name) => layers[name] && gl.deleteTexture(layers[name].texture));
}

function loadLayers(file) {
    if (pictureLayers && pictureLayers.file === file || !pictureLayers && !file) return;
    if (pictureLayers) freeLayers(pictureLayers);
    pictureLayers = file ? { file, ready: false } : null;
    if (!file) return;
    const script = document.createElement('script');
    script.src = 'looks/' + encodeURIComponent(file);
    script.onload = () => script.remove();
    document.head.appendChild(script);
}

// Called by the file with the layers. One picture at a time, so that no frame has to wait for all of them.
async function layersLoaded(data) {
    const layers = pictureLayers;
    if (!layers || layers.file !== data.file || layers.loading) return;
    layers.loading = true;
    try {
        for (const name of LAYER_NAMES) {
            if (!data[name]) continue;
            const image = new Image();
            image.src = data[name];
            await image.decode();
            if (pictureLayers !== layers) return;       // another look was chosen meanwhile
            layers[name] = createPictureTexture(image);
        }
        layers.ready = true;
    } catch (err) { console.warn('Picture layers failed to load:', err); }
}

// No larger than the screen needs, which saves a lot of graphics memory.
function createPictureTexture(image) {
    const width = Math.min(image.width, Math.max(gl.drawingBufferWidth, Math.round(screen.width * (window.devicePixelRatio || 1))));
    const scaled = document.createElement('canvas');
    scaled.width = width;
    scaled.height = Math.round(image.height * width / image.width);
    const paper = scaled.getContext('2d');
    paper.imageSmoothingQuality = 'high';
    paper.drawImage(image, 0, 0, scaled.width, scaled.height);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scaled);
    gl.generateMipmap(gl.TEXTURE_2D);
    return { texture, attach (id) { gl.activeTexture(gl.TEXTURE0 + id); gl.bindTexture(gl.TEXTURE_2D, texture); return id; } };
}

// Does the look bring pictures for day and night? Then Daylight fades between them, and
// their brightness is a setting of its own. For any other picture Daylight is the brightness.
function hasDayAndNight() {
    const look = _bgImageChk && _waterMode ? usedLookPicture() : null;
    return !!(look && look.layers);
}

// How dark the background is drawn, 0-1.
function backgroundShade() {
    if (!hasDayAndNight() || !layersShown()) return 1 - _bgBrightness / 100;
    return 1 - (1 - 0.3 * nightfall()) * _pictureBrightness / 100;     // night pictures are dark already; a little shade is left for the ink to light up
}

// How much of the night pictures shows: 0 at noon, 1 at night. Always 0 while there are none on screen.
function nightfall() {
    if (!layersShown() || !pictureLayers.aboveNight || !pictureLayers.belowNight) return 0;
    const day = Math.min(1, Math.max(0, _bgBrightness / 100));
    return 1 - day * day * (3 - 2 * day);
}

function layersShown() {
    return !!(pictureLayers && pictureLayers.ready && waterReady());
}

// Cursor System
let _cursorBehavior = 0; // 0=Ink, 2=Push only, 3=Off
let _clickToCreateBlackHole = false;
let _mouseDownBlackHole = null; // Tracks black hole being created on click
let _mouseDownTime = 0; // Time when mouse was pressed

// Live cursor position in world coords (0-1), updated on every mouse move.
// Used by released manual black holes to sluggishly follow the cursor.
let _blackHoleCursorX = 0.5;
let _blackHoleCursorY = 0.5;
// Follow tuning: pull toward the cursor and per-second velocity retention.
const BH_FOLLOW_ACCEL = 2.0;     // higher = chases harder
const BH_FOLLOW_FRICTION = 0.2;  // velocity kept per second (low = sluggish/heavy)

// Color Palette System with Global Time
let _colorPaletteMode = 0; // position in PALETTE_NAMES, 0 = the three colors of your own
let _customColors = [
    { h: 0, s: 1.0, v: 1.0 },     // Red
    { h: 0.333, s: 1.0, v: 1.0 }, // Green
    { h: 0.666, s: 1.0, v: 1.0 }  // Blue
];
let _paletteBrightness = 1.0; // 0-1 brightness multiplier for all colors
let _densityCapping = false; // "Keep colors rich": bright ink never turns white
const DENSITY_CAP_KNEE = 0.8; // brightness below which nothing is changed (0-1)
let _colorEffectMode = 1; // 0=Static, 1=Fade, 2=HueJump
let _effectSpeed = 10.0; // Seconds for one complete cycle

// Global color time system - synchronized for all contexts
let _globalColorTime = 0; // 0-1, cycles through palette colors over _effectSpeed seconds

// Predefined Palettes (HSV format: hue 0-1, saturation 0-1, value 0-1)
const COLOR_PALETTES = {
    rainbow: [
        { h: 0.0, s: 1.0, v: 1.0 },    // Red
        { h: 0.333, s: 1.0, v: 1.0 },  // Green
        { h: 0.666, s: 1.0, v: 1.0 }   // Blue
    ],
    ocean: [
        { h: 0.55, s: 0.8, v: 0.6 },  // Deep Blue
        { h: 0.52, s: 0.7, v: 0.7 },  // Cyan-Blue
        { h: 0.50, s: 0.6, v: 0.8 }   // Turquoise
    ],
    fire: [
        { h: 0.0, s: 1.0, v: 0.9 },   // Red
        { h: 0.08, s: 1.0, v: 1.0 },  // Orange
        { h: 0.15, s: 1.0, v: 1.0 }   // Yellow
    ],
    forest: [
        { h: 0.28, s: 0.7, v: 0.5 },  // Dark Green
        { h: 0.33, s: 0.6, v: 0.7 },  // Green
        { h: 0.12, s: 0.5, v: 0.6 }   // Olive
    ],
    sunset: [
        { h: 0.83, s: 0.7, v: 0.8 },  // Purple
        { h: 0.92, s: 0.8, v: 0.9 },  // Pink
        { h: 0.08, s: 0.9, v: 1.0 }   // Orange
    ],
    synthwave: [
        { h: 0.92, s: 0.9, v: 1.0 },  // Hot Pink
        { h: 0.75, s: 0.8, v: 0.9 },  // Purple
        { h: 0.55, s: 1.0, v: 1.0 }   // Cyan
    ],
    aurora: [
        { h: 0.42, s: 0.8, v: 0.7 },  // Green
        { h: 0.55, s: 0.7, v: 0.8 },  // Blue
        { h: 0.75, s: 0.6, v: 0.9 }   // Purple
    ],
    desert: [
        { h: 0.11, s: 0.75, v: 0.99 }, // Sand
        { h: 0.05, s: 0.65, v: 0.76 }, // Clay
        { h: 0.06, s: 0.45, v: 0.42 }  // Rock
    ],
    toxic: [
        { h: 0.25, s: 1.0, v: 0.9 },  // Lime
        { h: 0.28, s: 0.9, v: 1.0 },  // Yellow-Green
        { h: 0.30, s: 1.0, v: 0.8 }   // Neon Green
    ],
    cosmic: [
        { h: 0.75, s: 0.9, v: 0.5 },  // Deep Purple
        { h: 0.65, s: 0.8, v: 0.7 },  // Blue
        { h: 0.85, s: 0.7, v: 0.8 }   // Magenta
    ],
    monochrome: [
        { h: 0.0, s: 0.0, v: 0.9 },   // White
        { h: 0.0, s: 0.0, v: 0.6 },   // Light Gray
        { h: 0.0, s: 0.0, v: 0.3 }    // Dark Gray
    ]
};

const PALETTE_NAMES = ['custom', 'rainbow', 'ocean', 'fire', 'forest', 'sunset', 'synthwave',
                       'aurora', 'desert', 'toxic', 'cosmic', 'monochrome'];

function getCurrentPalette() {
    if (_colorPaletteMode === 0) return _customColors;
    return COLOR_PALETTES[PALETTE_NAMES[_colorPaletteMode]] || COLOR_PALETTES.rainbow;
}

// The current palette's 3 colors as hex strings, for the menu.
function fluidGetPaletteHex() {
    const hex = (n) => Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, '0');
    return getCurrentPalette().map((color) => {
        const c = HSVtoRGB(color.h, color.s, color.v);
        return '#' + hex(c.r) + hex(c.g) + hex(c.b);
    });
}
window.fluidGetPaletteHex = fluidGetPaletteHex;

function lerpHSV(hsv1, hsv2, t) {
    // Smooth interpolation between two HSV colors
    let h1 = hsv1.h;
    let h2 = hsv2.h;

    // Handle hue wrapping (shortest path around color wheel)
    let diff = h2 - h1;
    if (diff > 0.5) {
        h1 += 1.0;
    } else if (diff < -0.5) {
        h2 += 1.0;
    }

    let h = h1 + (h2 - h1) * t;
    if (h > 1.0) h -= 1.0;
    if (h < 0.0) h += 1.0;

    return {
        h: h,
        s: hsv1.s + (hsv2.s - hsv1.s) * t,
        v: hsv1.v + (hsv2.v - hsv1.v) * t
    };
}

function calculateShortestHueDistance(h1, h2) {
    // Calculate shortest distance between two hues on the color wheel (0-1)
    let diff = h2 - h1;

    // Find shortest path around the circle
    if (diff > 0.5) {
        // Shorter to go counter-clockwise
        diff = diff - 1.0;
    } else if (diff < -0.5) {
        // Shorter to go clockwise
        diff = diff + 1.0;
    }

    return Math.abs(diff);
}

function getColorFromPalette(palette, progress) {
    // STATIC MODE: Direct palette color mapping without interpolation
    if (_colorEffectMode === 0) {
        // Map progress (0.0, 0.5, 1.0) directly to palette indices (0, 1, 2)
        const paletteIndex = Math.round(progress * (palette.length - 1));
        const color = palette[paletteIndex % palette.length];

        return {
            h: color.h,
            s: color.s,
            v: color.v * _paletteBrightness * moodLight()
        };
    }

    // HUE JUMP MODE: exactly one of the palette's colors, each for the same time, nothing in between
    if (_colorEffectMode === 2) {
        const color = palette[Math.floor(progress * palette.length) % palette.length];
        return { h: color.h, s: color.s, v: color.v * _paletteBrightness * moodLight() };
    }

    // FADE MODE: Use hue-distance-based interpolation

    // Step 1: Calculate cumulative hue distances, so that every transition takes as long as it is far
    const distances = [0];
    for (let i = 0; i < palette.length; i++) {
        const nextIndex = (i + 1) % palette.length;
        const dist = calculateShortestHueDistance(palette[i].h, palette[nextIndex].h);
        distances.push(distances[distances.length - 1] + dist);
    }
    const totalDistance = distances[distances.length - 1];

    // Handle edge case: all colors are the same hue
    if (totalDistance === 0) {
        return {
            h: palette[0].h,
            s: palette[0].s,
            v: palette[0].v * _paletteBrightness * moodLight()
        };
    }

    // Step 2: Map progress to target distance on the hue wheel
    const targetDistance = progress * totalDistance;

    // Step 3: Find which segment we're in
    let segmentIndex = 0;
    for (let i = 0; i < distances.length - 1; i++) {
        if (targetDistance >= distances[i] && targetDistance <= distances[i + 1]) {
            segmentIndex = i;
            break;
        }
    }

    // Step 4: Calculate position within the segment (0-1)
    const segmentStart = distances[segmentIndex];
    const segmentEnd = distances[segmentIndex + 1];
    const segmentLength = segmentEnd - segmentStart;

    let t = 0;
    if (segmentLength > 0) {
        t = (targetDistance - segmentStart) / segmentLength;
    }

    // Step 5: Get the two colors for this segment
    const color1 = palette[segmentIndex % palette.length];
    const color2 = palette[(segmentIndex + 1) % palette.length];

    // Step 6: Interpolate between them
    let hsvColor = lerpHSV(color1, color2, t);

    // Apply brightness multiplier
    hsvColor.v = hsvColor.v * _paletteBrightness * moodLight();

    return hsvColor;
}

function updateGlobalColorTime(dt) {
    // Decay audio ghost boost timer
    if (_audioGhostBoostTimer > 0) {
        _audioGhostBoostTimer = Math.max(0, _audioGhostBoostTimer - dt);
        if (_audioGhostBoostTimer === 0) {
            _audioGhostSpeedMultiplier = 1.0; // Reset to normal speed
        }
    }

    // Static mode - no time progression
    if (_colorEffectMode === 0) {
        _globalColorTime = 0;
        return;
    }

    // Update global time: complete one cycle (0 to 1) in _effectSpeed seconds
    const speedMultiplier = moodColorPace() / _effectSpeed;
    _globalColorTime += dt * speedMultiplier;

    // Wrap around at 1.0
    if (_globalColorTime >= 1.0) {
        _globalColorTime -= 1.0;
    }
}

// Black Hole System
let blackHoles = [];
let blackHoleSpawnTimer = 0;
let nextBlackHoleSpawn = 10.0;
let _blackHoleSpawnRate = 0;
let _blackHoleMaxCount = 1;
let _blackHolePaletteSync = false;

function getSpawnIntervalFromRate() {
    switch(_blackHoleSpawnRate) {
        case 0: // Never
            return Infinity;
        case 1: // Rare
            return 40.0 + Math.random() * 50.0;
        case 2: // Normal
            return 20.0 + Math.random() * 30.0;
        case 3: // High
            return 5.0 + Math.random() * 15.0;
        case 4: // Chaos
            return 2 + Math.random() * 2.0;
        default:
            return 10.0;
    }
}

// Calculate stable and collapse phase durations for manual black holes based on size
// Small BH (size 0.01): stable = 3s
// Large BH (size 0.08): stable = 12s
// Collapse is always 5% of stable phase
function calculateManualBlackHolePhaseDurations(size) {
    const minSize = 0.01;
    const maxSize = 0.08;
    const minStable = 3.0;
    const maxStable = 12.0;

    // Linear interpolation between min and max stable time based on size
    const sizeRatio = (size - minSize) / (maxSize - minSize);
    const stablePhase = minStable + sizeRatio * (maxStable - minStable);
    const collapsePhase = stablePhase * 0.05;

    return { stablePhase, collapsePhase };
}

class BlackHole {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.age = 0;

        // Lifetime and phase calculations - only used for automatic black holes
        // Manual black holes recalculate phases on mouseup based on achieved size
        this.lifetime = 5.0 + Math.random() * 20.0;
        this.birthPhase = this.lifetime * 0.75;
        this.stablePhase = this.lifetime * 0.23;
        this.collapsePhase = this.lifetime * 0.05;
        this.totalLifetime = this.birthPhase + this.stablePhase + this.collapsePhase;

        this.initialSize = 0.02 + Math.random() * 0.06; // Random size for automatic black holes
        this.isManualCreation = false; // Track if created by mouse click

        // Cursor-follow state (only for released manual black holes)
        this.isFollower = false;
        this.vx = 0;
        this.vy = 0;
    }

    update(dt) {
        // Manual black hole - growth phase during mouse hold
        if (this.isManualCreation && _mouseDownBlackHole === this) {
            const holdTime = (Date.now() - _mouseDownTime) / 1000;
            const maxHoldTime = 15;
            const minSize = 0.001;
            const maxSize = 0.08;

            const clampedHoldTime = Math.min(holdTime, maxHoldTime);
            const sizeProgress = clampedHoldTime / maxHoldTime;

            // Update size during hold
            this.initialSize = minSize + sizeProgress * (maxSize - minSize);

            // Set virtual birth phase and age so getPhaseProgress() works correctly
            // This keeps the black hole in Phase 0 (Birth) with proper progress calculation
            this.birthPhase = 1.0; // Virtual birth phase duration
            this.age = sizeProgress; // Progress 0-1 based on hold time
            // Result: getPhaseProgress() = age / birthPhase = sizeProgress / 1.0 = sizeProgress
            // And: getSize() = initialSize * progress = initialSize * sizeProgress

            // Safety mechanism: Auto-finalize if max hold time reached
            if (holdTime >= maxHoldTime) {
                this.finalizeManualBlackHole();
            }

            return true;
        }

        // Normal aging for both automatic and released manual black holes
        this.age += dt;

        // Released manual black hole: sluggishly drift after the cursor during the
        // stable phase, easing to a stop as it approaches collapse (then implodes).
        if (this.isFollower && this.getPhase() === 1) {
            const progress = this.getPhaseProgress();        // 0..1 through stable
            const pull = BH_FOLLOW_ACCEL * (1 - progress);   // fades out -> comes to rest
            this.vx += (_blackHoleCursorX - this.x) * pull * dt;
            this.vy += (_blackHoleCursorY - this.y) * pull * dt;
            const keep = Math.pow(BH_FOLLOW_FRICTION, dt);   // heavy, frame-rate independent
            this.vx *= keep;
            this.vy *= keep;
            this.x += this.vx * dt;
            this.y += this.vy * dt;
        }

        return this.age < this.totalLifetime;
    }

    // Returns current phase: 0 = birth, 1 = stable, 2 = collapse
    getPhase() {
        if (this.age < this.birthPhase) {
            return 0; // Birth phase
        } else if (this.age < this.birthPhase + this.stablePhase) {
            return 1; // Stable phase
        } else {
            return 2; // Collapse phase
        }
    }

    // Get progress within current phase (0-1)
    getPhaseProgress() {
        const phase = this.getPhase();
        let progress;
        if (phase === 0) {
            progress = this.age / this.birthPhase;
        } else if (phase === 1) {
            progress = (this.age - this.birthPhase) / this.stablePhase;
        } else {
            progress = (this.age - this.birthPhase - this.stablePhase) / this.collapsePhase;
        }
        return Math.min(1, Math.max(0, progress));
    }

    // Pull on the fluid, with a dramatic jump at collapse
    getStrength() {
        const phase = this.getPhase();
        if (phase === 0) return 1 + this.initialSize * 100 * 0.2;                                                   // Birth: very weak
        if (phase === 1) return 3 + this.initialSize * 100 * this.initialSize * 100 * this.getPhaseProgress();      // Stable: slowly rising
        return this.initialSize * 10000000;                                                                         // Collapse
    }

    // Grows during birth, then stays, then collapses and bursts open again
    getSize() {
        const phase = this.getPhase();
        const progress = this.getPhaseProgress();
        if (phase === 0) {
            // While the mouse button is held, initialSize itself grows
            const held = this.isManualCreation && _mouseDownBlackHole === this;
            return held ? this.initialSize : this.initialSize * progress;
        }
        if (phase === 1) return Math.max(0.001, this.initialSize * Math.pow(Math.E, Math.pow(-1.2 * progress, 9)));
        return 0.001 + progress * this.initialSize * 0.5;
    }

    // Visual distortion intensity for collapse effects
    getDistortionIntensity() {
        const phase = this.getPhase();
        if (phase !== 2) return 0;

        const progress = this.getPhaseProgress();
        return progress * progress;
    }

    // How far the pull reaches, in screen heights: 0.2 for small holes to 2 for large ones
    getGravityRange() {
        const currentSize = this.getSize();
        const minSize = 0.01;
        const maxSize = 0.08;
        const minRange = 0.2;
        const maxRange = 2;

        // Linear interpolation based on current size
        const sizeRatio = Math.min(1.0, Math.max(0.0, (currentSize - minSize) / (maxSize - minSize)));
        return minRange + sizeRatio * (maxRange - minRange);
    }

    finalizeManualBlackHole() {
        // From growing to the stable phase: when the button is released or the hole has reached its full size
        if (!this.isManualCreation) return; // Already finalized

        const phases = calculateManualBlackHolePhaseDurations(this.initialSize);

        // Birth phase is instant (0) since we already grew during hold
        this.birthPhase = 0;
        this.stablePhase = phases.stablePhase;
        this.collapsePhase = phases.collapsePhase;
        this.totalLifetime = this.birthPhase + this.stablePhase + this.collapsePhase;

        // Start at beginning of stable phase (age = 0 since birthPhase = 0)
        this.age = 0;
        this.isManualCreation = false;

        // Enable sluggish cursor-following during the stable phase.
        this.isFollower = true;
        this.vx = 0;
        this.vy = 0;

        // Clear global reference if this was the active mouse-down black hole
        if (_mouseDownBlackHole === this) {
            _mouseDownBlackHole = null;
            _mouseDownTime = 0;
        }
    }
}

// ----- After an implosion -----
// A collapsing hole pulls so hard that the flow reaches the limits of its texture. The implosion itself is meant
// to look like that. But with a low velocity diffusion nothing would ever slow the flow down again, and a single
// broken number would spread over the whole screen. So broken numbers are removed as soon as the hole is gone,
// and the flow is braked for a few seconds.
const CALM_SECONDS = 10;
const CALM_FADE = 2;        // least velocity dissipation meanwhile
let _calming = 0;           // seconds left
let cureProgram = null;

function calmAfterImplosion() {
    _calming = CALM_SECONDS;
    if (!cureProgram) cureProgram = new Program(baseVertexShader, compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform sampler2D uSource;
        float sound (float v) { return abs(v) < 65505.0 ? v : 0.0; }        // neither infinite nor "not a number"
        void main () { vec4 v = texture2D(uSource, vUv); gl_FragColor = vec4(sound(v.r), sound(v.g), sound(v.b), sound(v.a)); }
    `));
    gl.disable(gl.BLEND);
    cureProgram.bind();
    [velocity, pressure, dye, ghostInk].forEach((layer) => {
        if (!layer) return;
        gl.viewport(0, 0, layer.width, layer.height);
        gl.uniform1i(cureProgram.uniforms.uSource, layer.read.attach(0));
        blit(layer.write.fbo);
        layer.swap();
    });
}

function velocityFade() {
    return _calming > 0 ? Math.max(config.VELOCITY_DISSIPATION, CALM_FADE * Math.min(1, _calming / 2)) : config.VELOCITY_DISSIPATION;
}

function updateBlackHoles(dt) {
    // Update existing black holes
    const left = blackHoles.filter(bh => bh.update(dt));
    if (left.length < blackHoles.length) calmAfterImplosion();
    blackHoles = left;

    // Spawn new black holes
    blackHoleSpawnTimer += dt;
    if (blackHoleSpawnTimer >= nextBlackHoleSpawn && blackHoles.length < _blackHoleMaxCount) {
        const x = Math.random();
        const y = Math.random();
        blackHoles.push(new BlackHole(x, y));
        blackHoleSpawnTimer = 0;
        nextBlackHoleSpawn = getSpawnIntervalFromRate();
    }
}

// Ghost System with Simplex Noise
let _ghostBehavior = 1; // 0=Busy, 1=Normal, 2=Chill
let _ghostCount = 3;
let ghosts = [];
let _ghostLife = 61;       // average seconds a ghost lives; above 60 it never dies
const GHOST_FADE_IN = 1.2, GHOST_DECAY = 3.0;      // seconds, shorter for short lives

// ----- Gravity and wind -----
let _wind = 0;             // -100 (left) to 100 (right)
let _gravity = 0;          // -100 (ink rises) to 100 (ink falls)
let _weather = 0;          // 0 (constant) to 2.5 (changing)
let _weatherTime = 0;

// ----- Flames: fire and smoke -----
// dye.rgb = heat/emission (HDR, colored by blackbody ramp at display time)
// dye.a   = smoke density (advected with the same velocity field)
let _flameMode = false;        // Master toggle for the realistic flame renderer
let _flameBuoyancy = 1.0;      // Upward force strength (0-2)
let _flameHeight = 0.5;        // 0-1, see flameShape()
let _smokeAmount = 0.5;        // Heat -> smoke conversion rate (0-1)
let _smokeOpacity = 0.6;       // Smoke render opacity (0-1)
let _flameEmitterWidth = 0.7;  // Width of the bottom emitter band (0-1, fraction of screen)
let _flameEmitterForce = 0.45; // Strength of the bottom emitter (heat + jet speed), independent of buoyancy
let _flameBurstGap = 0;        // 0 = continuous fire; >0 = random independent bursts, max gap = _flameBurstGap*15 sec (also eases emitter power down)
let _flameTime = 0;            // Timer for emitter/buoyancy flicker
let _flameEmitterState = null; // Per-emitter-point burst timers (independent scheduling)

// "Time" in the menu: scales the dt fed to the fluid solver, at no performance cost. 1.0 = normal speed.
let _simSpeed = 1.0;

// Simplex Noise 2D Implementation
class SimplexNoise {
    constructor(seed = 0) {
        // Permutation table
        const p = [];
        for (let i = 0; i < 256; i++) {
            p[i] = i;
        }
        // Shuffle based on seed
        let n, q;
        for (let i = 255; i > 0; i--) {
            n = Math.floor((seed + i) * (i + 1)) % (i + 1);
            q = p[i];
            p[i] = p[n];
            p[n] = q;
            seed = (seed + q) % 256;
        }
        // Extend to 512
        this.perm = new Uint8Array(512);
        this.permMod12 = new Uint8Array(512);
        for (let i = 0; i < 512; i++) {
            this.perm[i] = p[i & 255];
            this.permMod12[i] = this.perm[i] % 12;
        }

        // Gradients for 2D
        this.grad3 = new Float32Array([
            1, 1, 0,  -1, 1, 0,  1, -1, 0,  -1, -1, 0,
            1, 0, 1,  -1, 0, 1,  1, 0, -1,  -1, 0, -1,
            0, 1, 1,  0, -1, 1,  0, 1, -1,  0, -1, -1
        ]);

        this.F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
        this.G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
    }

    dot2D(g, x, y) {
        return g[0] * x + g[1] * y;
    }

    noise2D(xin, yin) {
        let n0, n1, n2;

        // Skew input space to determine which simplex cell we're in
        const s = (xin + yin) * this.F2;
        const i = Math.floor(xin + s);
        const j = Math.floor(yin + s);
        const t = (i + j) * this.G2;

        // Unskew cell origin back to (x,y) space
        const X0 = i - t;
        const Y0 = j - t;
        const x0 = xin - X0;
        const y0 = yin - Y0;

        // Determine which simplex we are in
        let i1, j1;
        if (x0 > y0) {
            i1 = 1; j1 = 0;
        } else {
            i1 = 0; j1 = 1;
        }

        // Offsets for middle corner in (x,y) unskewed coords
        const x1 = x0 - i1 + this.G2;
        const y1 = y0 - j1 + this.G2;
        const x2 = x0 - 1.0 + 2.0 * this.G2;
        const y2 = y0 - 1.0 + 2.0 * this.G2;

        // Work out hashed gradient indices
        const ii = i & 255;
        const jj = j & 255;
        const gi0 = this.permMod12[ii + this.perm[jj]] * 3;
        const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1]] * 3;
        const gi2 = this.permMod12[ii + 1 + this.perm[jj + 1]] * 3;

        // Calculate contribution from three corners
        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 < 0) {
            n0 = 0.0;
        } else {
            t0 *= t0;
            n0 = t0 * t0 * this.dot2D([this.grad3[gi0], this.grad3[gi0 + 1]], x0, y0);
        }

        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 < 0) {
            n1 = 0.0;
        } else {
            t1 *= t1;
            n1 = t1 * t1 * this.dot2D([this.grad3[gi1], this.grad3[gi1 + 1]], x1, y1);
        }

        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 < 0) {
            n2 = 0.0;
        } else {
            t2 *= t2;
            n2 = t2 * t2 * this.dot2D([this.grad3[gi2], this.grad3[gi2 + 1]], x2, y2);
        }

        // Add contributions and scale to [-1, 1]
        return 70.0 * (n0 + n1 + n2);
    }
}

class Ghost {
    // firstNight: ghosts that appear together start somewhere in the middle of their lives
    constructor(id, firstNight) {
        this.id = id;
        // Separate noise generators for X and Y to eliminate directional bias
        this.noiseX = new SimplexNoise(id * 1000 + Date.now());
        this.noiseY = new SimplexNoise(id * 2000 + Date.now() + 12345);
        // Independent time progression for X and Y
        this.timeX = Math.random() * 1000;
        this.timeY = Math.random() * 1000;

        // Individual behavior variation
        this.behaviorVariation = 0.8 + Math.random() * 1.5;

        // Neighbours start a third of the palette apart
        this.colorTimeOffset = (id % 3) * 0.333;

        this.color = this.getColor();
        this.prevPos = null;        // set by the first update, so a new ghost leaves no streak
        this.currentPos = { x: 0.5, y: 0.5 };

        this.age = 0;
        this.lifeVariation = 0.6 + Math.random() * 0.8;
        this.used = firstNight ? Math.random() * 0.8 : 0;   // share of the life already spent, 0 to 1
        this.decay = 0;             // seconds since the ghost began to fall apart
        this.absent = 0;            // seconds until the next ghost takes this place
        this.stunt = null;          // the stunt it is flying right now
    }

    lifetime() { return _ghostLife > 60 ? Infinity : _ghostLife * this.lifeVariation; }

    // 0 (gone) to 1 (fully there)
    presence() {
        if (this.absent > 0) return 0;
        const pace = Math.min(1, this.lifetime() / 12);
        return Math.min(1, this.age / (GHOST_FADE_IN * pace)) * Math.max(0, 1 - this.decay / (GHOST_DECAY * pace));
    }

    // Returns true once the ghost has vanished and its successor is due.
    live(dt) {
        if (this.absent > 0) return (this.absent -= dt) <= 0;
        this.age += dt;
        if (this.stunt) return false;       // nobody leaves in the middle of a stunt
        const length = this.lifetime(), decayTime = GHOST_DECAY * Math.min(1, length / 12);
        if (length === Infinity) this.decay = Math.max(0, this.decay - dt);
        else {
            // Counting a share instead of seconds keeps every ghost on its own clock,
            // also when the Lifetime slider moves.
            this.used = Math.min(1, this.used + dt / length);
            if (this.decay > 0 || (1 - this.used) * length <= decayTime) this.decay += dt;
        }
        if (this.decay >= decayTime) this.absent = 1 + Math.random() * 2;
        return false;
    }

    getColor() {
        // Calculate ghost brightness level based on ID
        // Ghost 0-2: 100%, Ghost 3-5: 75%, Ghost 6-8: 56.25%, etc.
        const brightnessLevel = Math.floor(this.id / 3);
        const ghostBrightness = 1.0 / Math.pow(1.33333, brightnessLevel);

        return getColorForContext('ghost', this.colorTimeOffset, ghostBrightness);
    }

    // How fast this ghost wanders through its noise: by temper, and a little different for each one.
    pace(temper = _ghostBehavior) { return [0.15, 0.07, 0.03][temper] * this.behaviorVariation; }

    // Place, speed and acceleration of the wandering at the given times, in screen heights.
    wanderAt(timeX, timeY) {
        const e = 0.004, w = screenRatio(), motion = (noise, time, rate, size) => {
            const [a, b, c] = [-e, 0, e].map((d) => 0.5 + 0.5 * noise.noise2D(time + d, 0));
            return [b * size, (c - a) / (2 * e) * rate * size, (a - 2 * b + c) / (e * e) * rate * rate * size];
        };
        const x = motion(this.noiseX, timeX, this.pace(), w), y = motion(this.noiseY, timeY, this.pace() * 1.17, 1);
        return { pos: [x[0], y[0]], speed: [x[1], y[1]], push: [x[2], y[2]] };
    }

    // Moves the ghost to a moment of its wandering that passes the given place at about the given speed,
    // so it can carry on from there. Across and up run on separate clocks, which makes a good match easy to find.
    resumeNear(pos, speed) {
        const best = [Infinity, Infinity], found = [0, 0];
        for (let k = 0; k < 400; k++) {
            const timeX = Math.random() * 1000, timeY = Math.random() * 1000, at = this.wanderAt(timeX, timeY);
            [timeX, timeY].forEach((time, a) => {
                const miss = Math.abs(at.pos[a] - pos[a]) + Math.abs(at.speed[a] - speed[a]);
                if (miss < best[a]) { best[a] = miss; found[a] = time; }
            });
        }
        [this.timeX, this.timeY] = found;
        return this.wanderAt(this.timeX, this.timeY);
    }

    update(dt) {
        this.color = this.getColor();       // follows the palette and its changes over time

        if (this.stunt) {
            const pos = this.stunt.fly(dt);
            if (!this.stunt.over) return this.moveTo(pos.x, pos.y, STUNT_FORCE);
            dt = this.stunt.rest;       // the flight ended within this step: wander for the rest of it
            this.stunt = null;
        }

        let speed = this.pace() * moodGhostPace();
        if (_audioDancingGhosts) speed *= _audioGhostSpeedMultiplier;

        // Advance time independently for X and Y with slightly different rates
        // This eliminates correlated movement patterns (wanderAt() uses the same rates)
        this.timeX += dt * speed;
        this.timeY += dt * speed * 1.17; // Different rate to decorrelate

        // Generate position using independent noise
        const noiseX = this.noiseX.noise2D(this.timeX, 0);
        const noiseY = this.noiseY.noise2D(this.timeY, 0);

        return this.moveTo(0.5 + noiseX * 0.5, 0.5 + noiseY * 0.5, 1);
    }

    moveTo(x, y, force) {
        this.currentPos.x = x;
        this.currentPos.y = y;

        if (!this.prevPos) this.prevPos = { x: this.currentPos.x, y: this.currentPos.y };

        // Calculate deltas for splat (similar to mouse movement)
        const dx = (this.currentPos.x - this.prevPos.x) * canvas.width;
        const dy = (this.currentPos.y - this.prevPos.y) * canvas.height;

        // Store for next frame
        this.prevPos.x = this.currentPos.x;
        this.prevPos.y = this.currentPos.y;

        return {
            x: this.currentPos.x,
            y: this.currentPos.y,
            dx: dx * Math.random() * 3 * force,
            dy: dy * Math.random() * 3 * force
        };
    }
}

// ----- Playful: every now and then one or more ghosts fly a stunt -----
// Places are counted in screen heights, x from 0 to screenRatio(), so circles stay round.
const STUNT_FORCE = 0.7;                    // a stunt stirs the ink less, which keeps its figure readable
const STUNT_PAUSE = [20, 120];              // seconds between two stunts
const STUNT_FIRST = 8;                      // seconds until the first one after switching on
const STUNT_OFTEN = 10;                     // Very playful: one starts every so many seconds
const MEETING = 0.28;                       // ghosts closer than this meet, in screen heights
const COMPANY = 0.55;                       // and whoever is this close may join a group
let _playful = true;
let _veryPlayful = false;
let _stuntWait = STUNT_PAUSE[0];            // seconds until a ghost flies a stunt on its own
let _meetWait = STUNT_PAUSE[0];             // seconds until ghosts that meet may fly one together
let _sociable = true;                       // whether they feel like it this time
let _lastStunt = '';
let _cursorMoved = -Infinity;               // when the mouse last moved, in ms

const TURN = Math.PI * 2;
const screenRatio = () => canvas.width / canvas.height;

// Every performance gets a place, a direction and a size of its own.
// crew: how many ghosts take part, at least and at most.
// path(u, i, n, s): place of ghost i of n, u runs from 0 to 1. Counted from the middle of the figure, flying to the right;
//   placeStunt() then moves, turns, mirrors and scales it.
// across: the figure runs from edge to edge of the screen, or from the meeting place to an edge if several take part.
//   s.length is the way between them, in screen heights.
// size: smallest and largest scale. tilt: how far it may be turned, in degrees; any direction without it.
// haste: speed compared with the usual pace of a stunt, see stuntPace().
// lag: seconds each ghost starts after the one before.
// still: seconds everybody waits right before and right after the figure, so that it stands alone:
//   ghosts that don't move leave no ink, and older trails quickly fade before they start.
const STUNTS = {
    // straight in, once around while drifting on a little, straight out
    loop: { crew: [1, 1], size: [0.65, 1.3], haste: 1.1, path(u) {
        const a = TURN * Math.min(1, Math.max(0, 2 * u - 0.5));
        const run = Math.min(0, 4 * u - 1) * 0.85 + Math.max(0, 4 * u - 3) * 0.85 + (a / TURN - 0.5) * 0.3;
        return [0.45 * run + 0.17 * Math.sin(a), -0.17 * Math.cos(a)];
    } },
    helix: { crew: [2, 2], across: true, size: [0.65, 1.3], haste: 1.15, path(u, i, n, s) {
        return [(u - 0.5) * s.length, 0.14 * Math.sin(u * TURN * 1.15 * s.length) * (i ? -1 : 1)];
    } },
    spiral: { crew: [1, 1], size: [0.55, 1], haste: 1.4, path(u, i, n, s) {
        const v = s.outward ? 1 - u : u, r = 0.42 - 0.38 * v, a = v * TURN * 2.75;
        return [r * Math.cos(a), r * Math.sin(a)];
    } },
    zigzag: { crew: [1, 1], across: true, size: [0.6, 1.25], haste: 1.2, path(u, i, n, s) {
        return [(u - 0.5) * s.length, 0.4 / Math.PI * Math.asin(0.95 * Math.sin(u * TURN * 1.4 * s.length))];
    } },
    infinity: { crew: [1, 1], size: [0.5, 1.1], haste: 1.25, path(u) {
        const a = TURN * (1.5 * u + 0.25), size = 0.5 / (1 + Math.sin(a) ** 2);
        return [size * Math.cos(a), 1.5 * size * Math.sin(a) * Math.cos(a)];
    } },
    // Two ghosts part at the notch and meet again at the tip. Hardly tilted, or nobody would see a heart.
    heart: { crew: [2, 2], size: [0.65, 1.25], tilt: 5, haste: 1.05, still: [1.5, 2], path(u, i) {
        const a = Math.PI * u, k = 0.021;
        const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        return [(i ? -1 : 1) * k * x, k * (y + 2.5)];
    } },
    // Hops along like a ball, lower every time. Down can be anywhere: ghosts don't care.
    bounce: { crew: [1, 1], across: true, size: [0.6, 1.1], haste: 1.2, path(u, i, n, s) {
        const t = u * 2 * s.length + 0.5;                      // hops; 0.5: starts at the top of the first one
        const height = 0.55 * Math.pow(0.8, t - 0.5), hop = Math.sin(Math.PI * t);
        return [(u - 0.5) * s.length, height * Math.sqrt(hop * hop + 0.012) - 0.2];     // the root rounds off the landing
    } },
    // Hand in hand in a circle that breathes, then everybody flies off.
    ring: { crew: [3, 6], size: [0.6, 1.3], haste: 1.1, path(u, i, n) {
        const a = TURN * (2.25 * u + i / n), r = 0.26 + 0.05 * Math.sin(u * TURN * 2);
        return [r * Math.cos(a), r * Math.sin(a)];
    } },
    // One leads, the others follow in single file.
    parade: { crew: [3, 6], across: true, size: [0.5, 1.15], haste: 1.1, lag: 0.8, path(u, i, n, s) {
        return [(u - 0.5) * s.length, 0.24 * Math.sin(u * TURN * 0.85 * s.length) + 0.025 * Math.sin(u * TURN * 2.6 * s.length)];
    } },
    // Stays near the mouse without ever touching it, until the mouse rests.
    follow: { crew: [1, 1], follow: true }
};

const between = (a, b) => a + Math.random() * (b - a);

// Draws place, direction and size until the figure fits on the screen, and returns path(u, i) in screen heights.
// crew: pos and speed of the ghosts. Of a few places that fit, the one that suits their flight best wins, and
// ghosts that have just met stay where they are. After many misses the best try so far has to do.
function placeStunt(stunt, crew) {
    const n = crew.length, middle = (key) => [0, 1].map((k) => crew.reduce((sum, c) => sum + c[key][k], 0) / n);
    const here = middle('pos'), together = n > 1, choice = together ? 20 : 6;
    const w = screenRatio(), short = Math.min(1, w);
    let best = null, bestCost = Infinity, fits = 0;
    for (let tries = 0; tries < (together ? 150 : 60) && fits < choice; tries++) {
        let angle = stunt.tilt ? between(-stunt.tilt, stunt.tilt) / 360 * TURN : between(0, TURN);
        if (stunt.across) angle = Math.atan2(Math.sin(angle), w * Math.cos(angle));      // as often sideways as up and down
        const cos = Math.cos(angle), sin = Math.sin(angle), mirror = !stunt.tilt && Math.random() < 0.5 ? -1 : 1;
        const size = between(stunt.size[0], stunt.size[1]) * short, s = { length: 0, outward: Math.random() < 0.5 };
        let x = between(0, w), y = between(0, 1);
        if (stunt.across && together) {
            // From a little ahead of the meeting place to the edge of the screen.
            const ahead = Math.min(Math.abs(((cos > 0 ? w : 0) - here[0]) / (cos || 1e-6)), Math.abs(((sin > 0 ? 1 : 0) - here[1]) / (sin || 1e-6)));
            s.length = ahead - 0.15;
            if (s.length < 0.7 * short) continue;
            x = here[0] + cos * (0.2 + s.length / 2);
            y = here[1] + sin * (0.2 + s.length / 2);
        } else if (stunt.across) {
            // The straight line through this point, from edge to edge and a little beyond.
            const ahead = Math.min(Math.abs(((cos > 0 ? w : 0) - x) / (cos || 1e-6)), Math.abs(((sin > 0 ? 1 : 0) - y) / (sin || 1e-6)));
            const behind = Math.min(Math.abs(((cos > 0 ? 0 : w) - x) / (cos || 1e-6)), Math.abs(((sin > 0 ? 0 : 1) - y) / (sin || 1e-6)));
            s.length = ahead + behind + 0.1;
            if (s.length < 0.95 * short) continue;      // only cuts a corner
            x += cos * (ahead - behind) / 2;
            y += sin * (ahead - behind) / 2;
        }
        const path = (u, i) => {
            const p = stunt.path(u, i, n, s), along = p[0] * (stunt.across ? 1 : size), side = p[1] * size * mirror;
            return [x + along * cos - side * sin, y + along * sin + side * cos];
        };
        let outside = 0;
        for (let i = 0; i < Math.min(n, 2); i++) for (let k = 0; k <= 40; k++) {
            if (stunt.across && ((k < 4 && !together) || k > 36)) continue;      // these ends belong off the screen
            const p = path(k / 40, i);
            outside += Math.max(0, 0.05 - p[0], p[0] - w + 0.05) + Math.max(0, 0.05 - p[1], p[1] - 0.95);
        }
        if (outside === 0) fits++;
        let cost = outside * 100;
        crew.forEach((c, i) => {        // far away, too close to turn, or a long way round: all of it costs
            const start = path(0, i), way = heading(c.pos, start), far = Math.hypot(start[0] - c.pos[0], start[1] - c.pos[1]);
            cost += (far * (together ? 2 : 1) + 4 * Math.max(0, 0.3 - far) + 0.35 * bend(c.speed, way) + 0.35 * bend(way, heading(start, path(0.01, i)))) / n;
        });
        if (cost < bestCost) { bestCost = cost; best = path; }
    }
    return best;
}

const heading = (from, to) => { const x = to[0] - from[0], y = to[1] - from[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
// Angle between two directions, 0 to PI.
const bend = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));

// A stunt has to look like something these ghosts would do. Measured over 5 hours of wandering, a ghost
// with normal temper flies at 0.17 screen heights per second, at times 0.37, and accelerates by 0.12 to 0.34,
// at most 0.8 per second. Other tempers and quicker ghosts scale with their own pace.
function stuntPace(crew, haste, temper) {
    const own = Math.pow(crew.reduce((sum, g) => sum + g.pace(temper), 0) / crew.length / 0.108, 0.85);
    return { speed: 0.32 * haste * own, turn: 0.75 * own * own, push: 0.22 * own * own };
}

// Flies along a figure the way a living thing would: slower in tight bends, never speeding up or braking hard.
// Every flight here has a length in seconds, and at(seconds) gives the place.
function flyFigure(path, pace, fromRest) {
    const steps = 400, points = [path(0)], way = [0], speed = [], time = [0];
    for (let k = 1; k <= steps; k++) {
        points.push(path(k / steps));
        way.push(way[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
    }
    for (let k = 0; k <= steps; k++) {
        const j = Math.min(steps - 1, Math.max(1, k)), turned = bend(heading(points[j - 1], points[j]), heading(points[j], points[j + 1]));
        const radius = (way[j + 1] - way[j - 1]) / 2 / Math.max(turned, 1e-5);
        speed.push(Math.max(0.03, Math.min(pace.speed, Math.sqrt(pace.turn * radius))));
    }
    if (fromRest) speed[0] = speed[steps] = 0.03;
    for (let k = 1; k <= steps; k++) speed[k] = Math.min(speed[k], Math.sqrt(speed[k - 1] ** 2 + 2 * pace.push * (way[k] - way[k - 1])));
    for (let k = steps - 1; k >= 0; k--) speed[k] = Math.min(speed[k], Math.sqrt(speed[k + 1] ** 2 + 2 * pace.push * (way[k + 1] - way[k])));
    for (let k = 1; k <= steps; k++) time.push(time[k - 1] + 2 * (way[k] - way[k - 1]) / (speed[k] + speed[k - 1]));

    return { seconds: time[steps], figure: true, at: (seconds) => {
        const now = Math.min(time[steps], Math.max(0, seconds));
        let lo = 0, hi = steps;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (time[mid] <= now) lo = mid; else hi = mid; }
        const t = now - time[lo], done = speed[lo] * t + (speed[hi] - speed[lo]) * t * t / (2 * (time[hi] - time[lo]));
        return path((lo + Math.min(1, done / (way[hi] - way[lo]))) / steps);
    } };
}

// Place, speed and acceleration of a flight at its start or end, to join another one to it without a jolt.
function motionAt(flight, atEnd) {
    const e = Math.min(0.03, flight.seconds / 4), t = atEnd ? flight.seconds : 0, dir = atEnd ? -1 : 1;
    const a = flight.at(t), b = flight.at(t + dir * e), c = flight.at(t + dir * 2 * e);
    return { pos: a, speed: [0, 1].map((k) => dir * (4 * b[k] - 3 * a[k] - c[k]) / (2 * e)), push: [0, 1].map((k) => (a[k] - 2 * b[k] + c[k]) / (e * e)) };
}

// Stays in one place.
const waitAt = (pos, seconds, clears) => ({ seconds, clears, still: true, at: () => pos });

const atRest = (pos) => ({ pos, speed: [0, 0], push: [0, 0] });

// The gentlest way from one motion to another that takes this long.
function glide(from, to, seconds) {
    const T = seconds, sides = [0, 1].map((k) => {
        const p = from.pos[k], v = from.speed[k] * T, a = from.push[k] * T * T / 2;
        const miss = to.pos[k] - p - v - a, missSpeed = to.speed[k] * T - v - 2 * a, missPush = to.push[k] * T * T / 2 - a;
        return [p, v, a, 10 * miss - 4 * missSpeed + missPush, -15 * miss + 7 * missSpeed - 2 * missPush, 6 * miss - 3 * missSpeed + missPush];
    });
    return { seconds, sides, at: (time) => {
        const u = Math.min(1, Math.max(0, time / T));
        return sides.map((c) => c[0] + u * (c[1] + u * (c[2] + u * (c[3] + u * (c[4] + u * c[5])))));
    } };
}

// How many seconds such a way needs to stay within the pace.
function glideTime(from, to, pace) {
    const most = (1.25 * pace.speed) ** 2, hardest = (0.8 * pace.turn) ** 2;
    let seconds = 0.8;
    for (; seconds < 12; seconds *= 1.12) {
        const { sides } = glide(from, to, seconds);
        let fine = true;
        for (let k = 1; k < 16 && fine; k++) {
            const u = k / 16;
            let speed = 0, push = 0;
            for (const c of sides) {
                speed += ((c[1] + u * (2 * c[2] + u * (3 * c[3] + u * (4 * c[4] + u * 5 * c[5])))) / seconds) ** 2;
                push += ((2 * c[2] + u * (6 * c[3] + u * (12 * c[4] + u * 20 * c[5]))) / (seconds * seconds)) ** 2;
            }
            fine = speed <= most && push <= hardest;
        }
        if (fine) break;
    }
    return seconds;
}

// From the end of a flight back into the wandering, at first in the direction dir.
function glideHome(ghost, end, pace, dir = heading([0, 0], end.speed)) {
    const w = screenRatio(), inside = (v, size) => Math.min(size - 0.2, Math.max(0.2, v));
    const goal = [inside(end.pos[0] + dir[0] * 0.5, w), inside(end.pos[1] + dir[1] * 0.5, 1)], on = heading(end.pos, goal);
    const home = ghost.resumeNear(goal, [on[0] * 0.5 * pace.speed, on[1] * 0.5 * pace.speed]);
    return glide(end, home, glideTime(end, home, pace));
}

// One ghost's part in a stunt: flights that join smoothly, from its wandering into the figure and back.
class StuntFlight {
    // now: place and speed of the ghost at this moment
    constructor(ghost, legs, now, pace) {
        this.ghost = ghost;
        this.legs = legs;           // empty while the ghost follows the mouse
        this.pace = pace;
        this.time = 0;
        this.over = false;
        this.rest = 0;              // seconds left of the step in which it was over
        this.pos = now.pos;
        this.speed = now.speed;
        this.patience = between(18, 30);                        // the rest is only for following the mouse
        this.distance = between(0.19, 0.28);
        this.circling = Math.random() < 0.5 ? -0.35 : 0.35;
    }

    fly(dt) {
        this.time += dt;
        if (this.legs.length) {
            while (this.legs.length > 1 && this.time >= this.legs[0].seconds) this.time -= this.legs.shift().seconds;
            this.pos = this.legs[0].at(this.time);
            this.rest = this.time - this.legs[0].seconds;
            this.over = this.legs.length === 1 && this.rest >= 0;
        } else {
            this.followCursor(dt);
            if (this.time >= this.patience || performance.now() - _cursorMoved > 6000) {
                this.legs = [glideHome(this.ghost, { pos: this.pos, speed: this.speed, push: [0, 0] }, this.pace)];
                this.time = 0;
            }
        }
        return { x: this.pos[0] / screenRatio(), y: this.pos[1] };
    }

    // How many seconds the ink painted now should last: until the whole figure can be seen for a moment.
    // Nothing extra on the way there and back. Following the mouse has no end in sight, so the trail just gets long.
    keepInk() {
        if (!this.legs.length) return 5;
        const [now, next] = this.legs;
        return now.figure ? now.seconds - this.time + (next.still ? next.seconds + 0.5 : 1.5) : 0;
    }

    // Whether older trails should make room for the figure.
    clearsTrails() { return this.legs.length > 0 && !!this.legs[0].clears; }

    // Heads for a spot that slowly circles the mouse, and backs off when the mouse comes closer.
    followCursor(dt) {
        const mouse = [_blackHoleCursorX * screenRatio(), _blackHoleCursorY];
        const from = Math.atan2(this.pos[1] - mouse[1], this.pos[0] - mouse[0]), angle = from + this.circling;
        const shy = Math.max(0, 0.18 - Math.hypot(this.pos[1] - mouse[1], this.pos[0] - mouse[0])) * 15;
        const distance = this.distance + 0.04 * Math.sin(this.time * 0.9);
        const spot = [mouse[0] + distance * Math.cos(angle), mouse[1] + distance * Math.sin(angle)];
        const wish = [Math.cos(from), Math.sin(from)].map((away, k) => (spot[k] - this.pos[k]) * 2.2 + away * shy - this.speed[k] * 2.4);
        const calm = Math.min(1, 2 * this.pace.turn / Math.hypot(wish[0], wish[1]));
        this.speed = [0, 1].map((k) => this.speed[k] + wish[k] * calm * dt);
        this.pos = [0, 1].map((k) => this.pos[k] + this.speed[k] * dt);
    }
}

function setPlayful(on) {
    if (on && !_playful) _stuntWait = _meetWait = STUNT_FIRST;
    _playful = on;
}
function setVeryPlayful(on) {
    if (on !== _veryPlayful) _stuntWait = on ? 1 : STUNT_PAUSE[0];
    _veryPlayful = on;
}

// Stunts for two or more only happen where ghosts run into each other. In between, single ghosts perform.
function updateStunts(dt) {
    if (!_playful) return;
    _stuntWait -= dt;
    _meetWait -= dt;
    const busy = ghosts.some((g) => g.stunt);
    if (_veryPlayful ? _stuntWait > 0 : busy || (_stuntWait > 0 && (_meetWait > 0 || !_sociable))) return;
    const idle = ghosts.filter((g) => !g.stunt && g.prevPos && g.presence() >= 1);
    const company = _veryPlayful && Math.random() < 0.4 ? null : meeting(idle);
    if (!idle.length || (!company && _stuntWait > 0)) return;

    const names = Object.keys(STUNTS).filter((name) => {
        const stunt = STUNTS[name];
        if (name === _lastStunt || (stunt.follow && (busy || performance.now() - _cursorMoved > 1500))) return false;
        return company ? stunt.crew[0] > 1 && stunt.crew[0] <= company.length : stunt.crew[0] === 1;
    });
    const name = names[Math.floor(Math.random() * names.length)], single = idle[Math.floor(Math.random() * idle.length)];
    startStunt(name, company ? company.slice(0, STUNTS[name].crew[1]) : [single]);
    _stuntWait = _veryPlayful ? STUNT_OFTEN : between(STUNT_PAUSE[0], STUNT_PAUSE[1]);
    _meetWait = between(STUNT_PAUSE[0], 0.6 * STUNT_PAUSE[1]);
    _sociable = Math.random() < 0.5;
}

// A click asks for a stunt right away, whether the ghosts are playful or not. Whoever is closest to it performs,
// or a few together if they are not too far apart. Those who are already flying one finish it first.
function performStunt(at) {
    const idle = ghosts.filter((g) => !g.stunt && g.prevPos && g.presence() > 0.5);
    if (!idle.length) return;
    const company = Math.random() < 0.5 ? meeting(idle, 2) : null;
    const names = Object.keys(STUNTS).filter((name) => {
        const crew = STUNTS[name].crew[0];
        return name !== _lastStunt && !STUNTS[name].follow && (company ? crew > 1 && crew <= company.length : crew === 1);
    });
    const far = (g) => Math.hypot((g.currentPos.x - at.x) * screenRatio(), g.currentPos.y - at.y);
    const name = names[Math.floor(Math.random() * names.length)], single = idle.reduce((a, b) => far(b) < far(a) ? b : a);
    if (name) startStunt(name, company ? company.slice(0, STUNTS[name].crew[1]) : [single], true);
}

// The two ghosts closest to each other, followed by the others nearby, or null if nobody meets.
// reach: how much further apart than usual they may be.
function meeting(idle, reach = 1) {
    const at = new Map(idle.map((g) => [g, [g.currentPos.x * screenRatio(), g.currentPos.y]]));
    const apart = (a, b) => Math.hypot(at.get(a)[0] - at.get(b)[0], at.get(a)[1] - at.get(b)[1]);
    let pair = null, closest = MEETING * reach;
    idle.forEach((a, i) => idle.slice(i + 1).forEach((b) => { if (apart(a, b) < closest) { closest = apart(a, b); pair = [a, b]; } }));
    if (!pair) return null;
    const near = (g) => Math.min(apart(g, pair[0]), apart(g, pair[1]));
    return pair.concat(idle.filter((g) => !pair.includes(g) && near(g) < COMPANY * reach).sort((a, b) => near(a) - near(b)));
}

// asked: somebody clicked for it. Then nobody dawdles: all head straight for the start and fly like restless ghosts.
function startStunt(name, crew, asked = false) {
    const stunt = STUNTS[name];
    _lastStunt = name;
    const pace = stuntPace(crew, stunt.haste || 1, asked ? 0 : _ghostBehavior);
    if (stunt.follow) { crew[0].stunt = new StuntFlight(crew[0], [], crew[0].wanderAt(crew[0].timeX, crew[0].timeY), pace); return; }

    const flights = crew.map((g) => ({ ghost: g, now: g.wanderAt(g.timeX, g.timeY) }));
    const placed = placeStunt(stunt, flights.map((f) => f.now));
    const parts = crew.map((_, i) => {
        const path = (u) => placed(u, i), start = path(0);
        // whoever is closest takes the place
        const way = (f) => Math.hypot(f.now.pos[0] - start[0], f.now.pos[1] - start[1]);
        const next = flights.reduce((a, b) => way(b) < way(a) ? b : a);
        flights.splice(flights.indexOf(next), 1);
        const figure = flyFigure(path, pace, stunt.still), begin = stunt.still ? atRest(start) : motionAt(figure, false);
        return { ghost: next.ghost, now: next.now, figure, begin, need: glideTime(next.now, begin, pace), wait: i * (stunt.lag || 0) };
    });

    // Everybody arrives together. Who has time to spare wanders on for a while.
    const arrival = Math.max(...parts.map((p) => p.need - p.wait));
    parts.forEach((p) => {
        const due = arrival + p.wait, g = p.ghost, { timeX, timeY } = g;       // glideHome() sets the clocks anew
        const wander = (d) => g.wanderAt(timeX + d * g.pace(), timeY + d * g.pace() * 1.17);
        let idle = 0;
        if (!asked) for (let d = 0.5; d < due && d + glideTime(wander(d), p.begin, pace) <= due; d += 0.5) idle = d;
        const legs = [{ seconds: idle, at: (d) => wander(d).pos }, glide(wander(idle), p.begin, due - idle), p.figure], end = motionAt(p.figure, true);
        if (stunt.still) {
            legs.splice(2, 0, waitAt(p.begin.pos, stunt.still[0], true));
            legs.push(waitAt(end.pos, stunt.still[1]), glideHome(g, atRest(end.pos), pace, heading([0, 0], end.speed)));
        } else legs.push(glideHome(g, end, pace));
        g.stunt = new StuntFlight(g, legs, p.now, pace);
    });
}

function initGhosts() {
    // Ghosts that are already out keep living when only the number changes.
    ghosts.length = Math.min(ghosts.length, Math.max(0, _ghostCount));
    for (let i = ghosts.length; i < _ghostCount; i++) ghosts.push(new Ghost(i, true));
}

function updateGhosts(dt) {
    if (_ghostCount <= 0 || ghosts.length === 0) return;
    updateStunts(dt);

    ghosts.forEach((ghost, i) => {
        if (ghost.live(dt)) ghost = ghosts[i] = new Ghost(i);
        if (ghost.absent > 0) return;
        const result = ghost.update(dt);

        // A ghost that hardly moves leaves no trail
        const movement = Math.sqrt(result.dx * result.dx + result.dy * result.dy);
        if (movement > 0.1 * dt * STROKES_PER_SECOND) {
            splatGhost(ghost, result, dt * STROKES_PER_SECOND);
        }
    });
}

// ----- Trail length -----
// Ghosts paint into an ink layer of their own, so their trails can fade slower or faster
// without changing anything else. While flames burn they use the shared ink instead,
// because it feeds the fire. The layer is dropped once its last trail has faded.
// Its alpha channel counts down the seconds for which the ink of a stunt lasts: it quickly calms down to a
// gentle glow, or bloom would turn the whole figure white, and stays there. Then it goes like any other trail.
const STUNT_FADE = 0.05;    // how fast that glow fades, per second
const STUNT_CALM = 2.5;     // how fast brighter ink gets there, at least
const STUNT_GLOW = 0.30;    // brightness of the glow
const STUNT_CLEAR = 3;      // how fast older trails make room for a figure, at least
let _ghostTrail = 50;
let ghostInk = null;
let ghostInkMix = null;
let ghostInkIdle = 0;       // seconds since a ghost last painted
let ghostInkKeep = 0;       // seconds the ink of the last stunt has left
let mixInkProgram = null;

function ghostInkLayer() {
    const f = ext.formatRGBA, type = ext.halfFloatTexType, filter = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;
    if (!ghostInk) ghostInk = createDoubleFBO(dye.width, dye.height, f.internalFormat, f.format, type, filter);
    if (ghostInk.width !== dye.width || ghostInk.height !== dye.height)
        ghostInk = resizeDoubleFBO(ghostInk, dye.width, dye.height, f.internalFormat, f.format, type, filter);
    if (!ghostInkMix || ghostInkMix.width !== dye.width || ghostInkMix.height !== dye.height)
        ghostInkMix = createFBO(dye.width, dye.height, f.internalFormat, f.format, type, filter);
    return ghostInk;
}

function mixGhostInk() {
    ghostInkLayer();
    if (!mixInkProgram) mixInkProgram = new Program(baseVertexShader, compileShader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        uniform sampler2D uDye;
        uniform sampler2D uGhosts;
        void main () { gl_FragColor = texture2D(uDye, vUv) + vec4(texture2D(uGhosts, vUv).rgb, 0.0); }
    `));
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, dye.width, dye.height);
    mixInkProgram.bind();
    gl.uniform1i(mixInkProgram.uniforms.uDye, dye.read.attach(0));
    gl.uniform1i(mixInkProgram.uniforms.uGhosts, ghostInk.read.attach(1));
    blit(ghostInkMix.fbo);
    return ghostInkMix;
}

function splatGhost(ghost, result, strokes) {
    // A ghost that appears or decays is fainter, thinner and stirs less.
    const presence = ghost.presence() * (ghost.stunt && ghost.stunt.brush ? ghost.stunt.brush() : 1);
    let dx = result.dx * presence;
    let dy = result.dy * presence;

    // Apply Candle Mode: force upward movement
    if (_candleMode) {
        const magnitude = Math.sqrt(dx * dx + dy * dy);
        if (magnitude > 0) {
            // Keep horizontal component small, force vertical to be upward
            dx = dx * 0.3; // Reduce horizontal movement
            dy = magnitude * 10; // Force upward
        }
    }

    gl.viewport(0, 0, velocity.width, velocity.height);
    splatProgram.bind();
    gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0));
    gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    gl.uniform2f(splatProgram.uniforms.point, result.x, result.y);
    gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0.0);
    gl.uniform1f(splatProgram.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100.0) * (0.15 + 0.85 * presence));
    blit(velocity.write.fbo);
    velocity.swap();

    const ink = _flameMode ? dye : ghostInkLayer(), program = _flameMode ? splatProgram : ghostSplatProgram;
    program.bind();
    gl.viewport(0, 0, dye.width, dye.height);
    gl.uniform1i(program.uniforms.uTarget, ink.read.attach(0));
    gl.uniform3f(program.uniforms.color, ghost.color.r * presence * strokes, ghost.color.g * presence * strokes, ghost.color.b * presence * strokes);
    if (_flameMode) gl.uniform1f(program.uniforms.splatAlpha, 0.0);     // no smoke
    else {
        const keep = ghost.stunt ? ghost.stunt.keepInk() * _simSpeed : 0;
        gl.uniform1f(program.uniforms.aspectRatio, canvas.width / canvas.height);
        gl.uniform2f(program.uniforms.point, result.x, result.y);
        gl.uniform1f(program.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100.0) * (0.15 + 0.85 * presence));
        gl.uniform1f(program.uniforms.keep, keep);
        ghostInkIdle = 0;
        ghostInkKeep = Math.max(ghostInkKeep, keep);
    }
    blit(ink.write.fbo);
    ink.swap();
}

// Every setting arrives here: from the menu, from a look, and the few that Lively itself offers.
function livelyPropertyListener(name, val) {
    switch (name) {
        case "preset":
            applyPreset(val);
            break;
        case "quality":
            switch (val) {
                case 0:
                    config.DYE_RESOLUTION = 2048;
                    break;
                case 1:
                    config.DYE_RESOLUTION = 1024;
                    break;
                case 2:
                    config.DYE_RESOLUTION = 512;
                    break;
                case 3:
                    config.DYE_RESOLUTION = 256;
                    break;
                case 4:
                    config.DYE_RESOLUTION = 128;
                    break;
            }
            initFramebuffers();
            break;
        case "simFps":
            _simFps = [30, 60, 120, 180][val] || 60;
            break;
        case "simResolution":
            switch (val) {
                case 0:
                    config.SIM_RESOLUTION = 512;
                    break;
                case 1:
                    config.SIM_RESOLUTION = 256;
                    break;
                case 2:
                    config.SIM_RESOLUTION = 128;
                    break;
                case 3:
                    config.SIM_RESOLUTION = 64;
                    break;
                case 4:
                    config.SIM_RESOLUTION = 32;
                    break;
            }
            initFramebuffers();
            break;
        case "densityDiffusion":
            config.DENSITY_DISSIPATION = val / 10;
            baseConfig.DENSITY_DISSIPATION = val / 10;
            break;
        case "velocityDiffusion":
            config.VELOCITY_DISSIPATION = val / 100;
            baseConfig.VELOCITY_DISSIPATION = val / 100;
            break;
        case "pressure":
            config.PRESSURE = val / 100;
            break;
        case "vorticity":
            config.CURL = val;
            baseConfig.CURL = val;
            break;
        case "splatRadius":
            config.SPLAT_RADIUS = val / 200;
            baseConfig.SPLAT_RADIUS = val / 200;
            break;
        case "shading":
            config.SHADING = val;
            updateKeywords();
            break;
        case "bloomEnable":
            config.BLOOM_MODE = val;
            updateKeywords();
            break;
        case "bloomIntensity":
            config.BLOOM_INTENSITY = val / 100;
            break;
        case "bloomThreshold":
            config.BLOOM_THRESHOLD = val / 100;
            break;
        case "sunRaysEnable":
            config.SUNRAYS = val;
            updateKeywords();
            break;
        case "sunRaysWeight":
            config.SUNRAYS_WEIGHT = val / 100;
            break;
        case "bgColor":
            const tmp = hexToRgb(val);
            config.BACK_COLOR.r = tmp.r;
            config.BACK_COLOR.g = tmp.g;
            config.BACK_COLOR.b = tmp.b;
            _bgColor = val;
            fitVideo();
            break;
        case "bgImgChk":
            _bgImageChk = val;
            updateBackground(currentPicture(), val);
            break;
        case "imgSelect":
            _bgImagePath = val;
            updateBackground(currentPicture(), _bgImageChk);
            break;
        case "lookPicture":
            _lookPicture = val;
            updateBackground(currentPicture(), _bgImageChk);
            break;
        case "ownPicture":
            _ownPicture = val;
            updateBackground(currentPicture(), _bgImageChk);
            break;
        case "stretchVideo":
            _stretchVideo = val;
            fitVideo();
            break;
        case "bgBrightness":
            _bgBrightness = val;
            break;
        case "pictureBrightness":
            _pictureBrightness = val;
            break;
        case "randomSplats":
            _randomSplats = val;
            break;
        case "audioDancingGhosts":
            _audioDancingGhosts = val;
            break;
        case "audioFountainVisualizer":
            _audioFountainVisualizer = val;
            break;
        case "blackHoleSpawnRate":
            _blackHoleSpawnRate = val;
            nextBlackHoleSpawn = getSpawnIntervalFromRate();
            // Set max count based on spawn rate: 1 except for Chaos
            _blackHoleMaxCount = (val === 4) ? 10 : 1;
            break;
        case "blackHolePaletteSync":
            _blackHolePaletteSync = val;
            break;
        case "autoAnimateStrength":
            // Set both speed and intensity based on dropdown selection
            switch (val) {
                case 0: // Off
                    _autoAnimateSpeed = 0;
                    _autoAnimateIntensity = 0;
                    break;
                case 1: // Subtle
                    _autoAnimateSpeed = 10.0 / 60.0; // Convert 60 seconds to speed multiplier
                    _autoAnimateIntensity = 30 / 30; // Convert intensity value to multiplier
                    break;
                case 2: // Normal
                    _autoAnimateSpeed = 10.0 / 30.0; // Convert 30 seconds to speed multiplier
                    _autoAnimateIntensity = 50 / 30; // Convert intensity value to multiplier
                    break;
                case 3: // Extreme
                    _autoAnimateSpeed = 10.0 / 10.0; // Convert 10 seconds to speed multiplier
                    _autoAnimateIntensity = 90 / 30; // Convert intensity value to multiplier
                    break;
            }
            break;
        case "randomSplatInterval":
            randomSplatInterval = val;
            _splashLeft = Math.min(_splashLeft, splashPause());
            break;
        case "randomSplatRandom":
            _randomSplatJitter = val;
            break;
        case "musicSplats":
            _musicSplats = val;
            break;
        case "ghostBehavior":
            _ghostBehavior = val;
            break;
        case "ghostLife":
            _ghostLife = val;
            break;
        case "inkLight":
            _inkLight = val;
            break;
        case "playful":
            setPlayful(val);
            break;
        case "veryPlayful":
            setVeryPlayful(val);
            break;
        case "ghostTrail":
            _ghostTrail = val;
            break;
        case "ghostCount":
            _ghostCount = val;
            initGhosts();
            break;
        case "colorPalette":
            _colorPaletteMode = val;
            break;
        case "customColor1":
        case "customColor2":
        case "customColor3":
            const custom = hexToRgb(val);
            if (custom) _customColors[name.slice(-1) - 1] = rgbToHSV(custom.r / 255, custom.g / 255, custom.b / 255);
            break;
        case "paletteBrightness":
            _paletteBrightness = val / 100.0; // Convert 0-100 to 0-1
            break;
        case "densityCapping":
            _densityCapping = val;
            break;
        case "colorEffect":
            _colorEffectMode = val;
            _globalColorTime = 0; // Reset time when changing effect
            break;
        case "effectSpeed":
            _effectSpeed = 61 - val; // Store in seconds
            break;
        case "cursorBehavior":
            _cursorBehavior = val === 1 ? 0 : val;      // 1 was a mode that is gone
            break;
        case "clickToCreateBlackHole":
            _clickToCreateBlackHole = val;
            break;
        case "wind":
            _wind = val;
            break;
        case "gravity":
            _gravity = val;
            break;
        case "weather":
            _weather = val / 40;
            break;
        case "candleMode":
            _candleMode = val;
            break;
        case "flameMode":
            if (val && !_flameMode && dye) clearSmoke();
            _flameMode = val;
            canvas.style.height = val ? 'calc(100% + ' + FLAME_CELLAR + 'vh)' : '';
            updateKeywords();
            break;
        case "flameBuoyancy":
            _flameBuoyancy = val / 50.0; // slider 0-100 -> 0-2
            break;
        case "flameHeight":
            _flameHeight = val / 100.0;
            break;
        case "smokeAmount":
            _smokeAmount = val / 100.0; // slider 0-100 -> 0-1
            break;
        case "smokeOpacity":
            _smokeOpacity = val / 100.0; // slider 0-100 -> 0-1
            break;
        case "flameEmitterWidth":
            _flameEmitterWidth = val / 100.0; // slider 0-100 -> 0-1
            break;
        case "flameEmitterForce":
            _flameEmitterForce = val / 100.0; // slider 0-150 -> 0-1.5
            break;
        case "flameBurstGap":
            _flameBurstGap = val / 100.0; // slider 0-100 -> 0-1 (max gap = value*15 sec; 0 = continuous; also lowers power)
            _flameEmitterState = null;    // reset per-point schedules when changed
            break;
        case "waterMode":
        case "waterLevel":
        case "waveHeight":
        case "inkWeight":
        case "spray":
        case "vents":
            waterPropertyListener(name, val);
            break;
        case "mist":
        case "swampGas":
            swampPropertyListener(name, val);
            break;
        case "dust":
        case "stars":
            particlesPropertyListener(name, val);
            break;
        case "enhancedMusic":
        case "fountainPower":
        case "fountainRate":
        case "splashPower":
        case "splashRate":
            musicPropertyListener(name, val);
            break;
        case "confetti":
            setConfetti(val);
            break;
        case "clickGas":
        case "clickInk":
        case "clickTorch":
        case "clickSplash":
        case "clickStunt":
        case "clickGhosts":
            clickPropertyListener(name, val);
            break;
        case "soundSensitivity":
            config.SOUND_SENSITIVITY = val / 100.0; // slider 0-100 -> 0-1 (25 = default)
            break;
        case "simSpeed":
            _simSpeed = val / 100.0; // slider 10-200 -> 0.1-2.0 (100 = normal)
            break;
    }
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function pointerPrototype () {
    this.id = -1;
    this.texcoordX = 0;
    this.texcoordY = 0;
    this.prevTexcoordX = 0;
    this.prevTexcoordY = 0;
    this.deltaX = 0;
    this.deltaY = 0;
    this.down = false;
    this.moved = false;
    this.color = [30, 0, 300];
}

let pointers = [];
let splatStack = [];
pointers.push(new pointerPrototype());

const { gl, ext } = getWebGLContext(canvas);

if (isMobile()) {
    config.DYE_RESOLUTION = 512;
}
if (!ext.supportLinearFiltering) {
    config.DYE_RESOLUTION = 512;
    config.SHADING = false;
    config.SUNRAYS = false;
}

function getWebGLContext (canvas) {
    const params = { alpha: true, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };

    let gl = canvas.getContext('webgl2', params);
    const isWebGL2 = !!gl;
    if (!isWebGL2)
        gl = canvas.getContext('webgl', params) || canvas.getContext('experimental-webgl', params);

    let halfFloat;
    let supportLinearFiltering;
    if (isWebGL2) {
        gl.getExtension('EXT_color_buffer_float');
        supportLinearFiltering = gl.getExtension('OES_texture_float_linear');
    } else {
        halfFloat = gl.getExtension('OES_texture_half_float');
        supportLinearFiltering = gl.getExtension('OES_texture_half_float_linear');
    }

    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    const halfFloatTexType = isWebGL2 ? gl.HALF_FLOAT : halfFloat.HALF_FLOAT_OES;
    let formatRGBA;
    let formatRG;
    let formatR;

    if (isWebGL2)
    {
        formatRGBA = getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, halfFloatTexType);
        formatRG = getSupportedFormat(gl, gl.RG16F, gl.RG, halfFloatTexType);
        formatR = getSupportedFormat(gl, gl.R16F, gl.RED, halfFloatTexType);
    }
    else
    {
        formatRGBA = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
        formatRG = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
        formatR = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
    }

    return {
        gl,
        ext: {
            formatRGBA,
            formatRG,
            formatR,
            halfFloatTexType,
            supportLinearFiltering
        }
    };
}

function getSupportedFormat (gl, internalFormat, format, type)
{
    if (!supportRenderTextureFormat(gl, internalFormat, format, type))
    {
        switch (internalFormat)
        {
            case gl.R16F:
                return getSupportedFormat(gl, gl.RG16F, gl.RG, type);
            case gl.RG16F:
                return getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, type);
            default:
                return null;
        }
    }

    return {
        internalFormat,
        format
    }
}

function supportRenderTextureFormat (gl, internalFormat, format, type) {
    let texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

    let fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    return status == gl.FRAMEBUFFER_COMPLETE;
}

function isMobile () {
    return /Mobi|Android/i.test(navigator.userAgent);
}

class Material {
    constructor (vertexShader, fragmentShaderSource) {
        this.vertexShader = vertexShader;
        this.fragmentShaderSource = fragmentShaderSource;
        this.programs = [];
        this.activeProgram = null;
        this.uniforms = [];
    }

    setKeywords (keywords) {
        let hash = 0;
        for (let i = 0; i < keywords.length; i++)
            hash += hashCode(keywords[i]);

        let program = this.programs[hash];
        if (program == null)
        {
            let fragmentShader = compileShader(gl.FRAGMENT_SHADER, this.fragmentShaderSource, keywords);
            program = createProgram(this.vertexShader, fragmentShader);
            this.programs[hash] = program;
        }

        if (program == this.activeProgram) return;

        this.uniforms = getUniforms(program);
        this.activeProgram = program;
    }

    bind () {
        gl.useProgram(this.activeProgram);
    }
}

class Program {
    constructor (vertexShader, fragmentShader) {
        this.uniforms = {};
        this.program = createProgram(vertexShader, fragmentShader);
        this.uniforms = getUniforms(this.program);
    }

    bind () {
        gl.useProgram(this.program);
    }
}

function createProgram (vertexShader, fragmentShader) {
    let program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw gl.getProgramInfoLog(program);

    return program;
}

function getUniforms (program) {
    let uniforms = [];
    let uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
        let uniformName = gl.getActiveUniform(program, i).name;
        uniforms[uniformName] = gl.getUniformLocation(program, uniformName);
    }
    return uniforms;
}

function compileShader (type, source, keywords) {
    source = addKeywords(source, keywords);

    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw gl.getShaderInfoLog(shader);

    return shader;
}

function addKeywords (source, keywords) {
    if (keywords == null) return source;
    let keywordsString = '';
    keywords.forEach(keyword => {
        keywordsString += '#define ' + keyword + '\n';
    });
    return keywordsString + source;
}

const baseVertexShader = compileShader(gl.VERTEX_SHADER, `
    precision highp float;

    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform vec2 texelSize;

    void main () {
        vUv = aPosition * 0.5 + 0.5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`);

const blurVertexShader = compileShader(gl.VERTEX_SHADER, `
    precision highp float;

    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    uniform vec2 texelSize;

    void main () {
        vUv = aPosition * 0.5 + 0.5;
        float offset = 1.33333333;
        vL = vUv - texelSize * offset;
        vR = vUv + texelSize * offset;
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`);

const blurShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    uniform sampler2D uTexture;

    void main () {
        vec4 sum = texture2D(uTexture, vUv) * 0.29411764;
        sum += texture2D(uTexture, vL) * 0.35294117;
        sum += texture2D(uTexture, vR) * 0.35294117;
        gl_FragColor = sum;
    }
`);

const copyShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    uniform sampler2D uTexture;

    void main () {
        gl_FragColor = texture2D(uTexture, vUv);
    }
`);

const clearShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    uniform sampler2D uTexture;
    uniform float value;

    void main () {
        gl_FragColor = value * texture2D(uTexture, vUv);
    }
`);

const colorShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;

    uniform vec4 color;

    void main () {
        gl_FragColor = color;
    }
`);

const displayShaderSource = `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uTexture;
    uniform sampler2D uBloom;
    uniform sampler2D uSunrays;
    uniform vec2 texelSize;
    uniform float glowIntensity;
    uniform float smokeOpacity;
    uniform float smokeDaylight;    // daylight on the smoke, the same that falls on the background
    uniform vec2 smokeTexel;
    uniform bool densityCap;        // roll highlights off from pure white
    uniform float densityCapKnee;   // brightness below which nothing is changed

    vec3 linearToGamma (vec3 color) {
        color = max(color, vec3(0));
        return max(1.055 * pow(color, vec3(0.416666667)) - 0.055, vec3(0));
    }

    // The gradients are so soft that 256 steps would show as rings. Half a step of noise hides them and stays invisible.
    float grain () { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }

    // Blackbody-style fire ramp: maps heat (HDR luminance) to fire colors,
    // dark red -> orange -> yellow -> white-hot, with HDR overdrive at the core.
    vec3 flameColor (float t) {
        t = max(t, 0.0);
        vec3 col = vec3(0.0);
        col = mix(col, vec3(0.5, 0.0, 0.0),  smoothstep(0.0, 0.18, t)); // dark red
        col = mix(col, vec3(1.0, 0.25, 0.0), smoothstep(0.18, 0.38, t)); // red-orange
        col = mix(col, vec3(1.0, 0.6, 0.05), smoothstep(0.38, 0.6, t));  // orange
        col = mix(col, vec3(1.0, 0.9, 0.4),  smoothstep(0.6, 0.9, t));   // yellow
        col = mix(col, vec3(1.0, 1.0, 0.95), smoothstep(0.9, 1.3, t));   // white-hot
        col *= 1.0 + smoothstep(1.0, 1.6, t) * 1.8; // HDR overdrive feeds bloom
        return col;
    }

    // Heat has no color of its own, so its bloom would be a grey fog. Tinted like the fire and kept low.
    vec3 fireGlow (vec3 bloom) {
        return max(bloom.r, max(bloom.g, bloom.b)) * vec3(0.6, 0.2, 0.04);
    }

    void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;

    #ifdef FLAME
        float flameHeat = max(c.r, max(c.g, c.b));
        c = flameColor(flameHeat);
    #endif

    #if defined(SHADING) && !defined(FLAME)
        vec3 lc = texture2D(uTexture, vL).rgb;
        vec3 rc = texture2D(uTexture, vR).rgb;
        vec3 tc = texture2D(uTexture, vT).rgb;
        vec3 bc = texture2D(uTexture, vB).rgb;

        float dx = length(rc) - length(lc);
        float dy = length(tc) - length(bc);

        vec3 n = normalize(vec3(dx, dy, length(texelSize)));
        vec3 l = vec3(0.0, 0.0, 1.0);

        float diffuse = clamp(dot(n, l) + 0.7, 0.7, 1.0);
        c *= diffuse;
    #endif

    #ifdef BLOOM
        vec3 bloom = texture2D(uBloom, vUv).rgb;
    #endif

    #ifdef BLOOM_SOFT
        vec3 bloom = texture2D(uBloom, vUv).rgb;

        // Only where there is already light, so that black stays black
        float originalLuminance = dot(c, vec3(0.299, 0.587, 0.114));
        bloom *= smoothstep(0.0, 0.3, originalLuminance);
    #endif

    #ifdef GLOW
        // Softer alternative to bloom - only glows bright areas
        vec3 glow = texture2D(uBloom, vUv).rgb;
        float glowLuminance = dot(glow, vec3(0.299, 0.587, 0.114));

        // Only apply glow to areas with significant brightness
        glow *= smoothstep(0.1, 0.5, glowLuminance) * glowIntensity;
    #ifdef FLAME
        glow = fireGlow(glow);
    #endif
        c += glow * 0.7 + grain();
    #endif

    #ifdef SUNRAYS
        float sunrays = texture2D(uSunrays, vUv).r;
    #ifdef FLAME
        sunrays = max(sunrays, smoothstep(0.2, 0.6, flameHeat));    // fire shines itself, rays never dull it
    #endif
        c *= sunrays;
    #if defined(BLOOM) || defined(BLOOM_SOFT)
        bloom *= sunrays;
    #endif
    #ifdef GLOW
        // Also apply sunrays to glow
        c *= sunrays;
    #endif
    #endif

    #ifdef BLOOM
        bloom = linearToGamma(bloom);
    #ifdef FLAME
        bloom = fireGlow(bloom);
    #endif
        c += bloom + grain();
    #endif

    #ifdef BLOOM_SOFT
        bloom = linearToGamma(bloom);
    #ifdef FLAME
        bloom = fireGlow(bloom);
    #endif

        c += bloom * 0.8 + grain();
    #endif

        // Density cap (display-only): hue-preserving highlight rolloff so bright,
        // overlapping colors never clamp to pure white. Colors below the knee are
        // untouched; brighter ones asymptote toward 1.0 without ever reaching it.
        // The simulation data is never modified, so the fluid keeps flowing.
        if (densityCap) {
            float L = max(c.r, max(c.g, c.b));
            if (L > densityCapKnee) {
                float range = 1.0 - densityCapKnee;
                float over = L - densityCapKnee;
                float Lp = densityCapKnee + range * (over / (over + range));
                c *= Lp / L;
            }
        }

    #ifdef FLAME
        // Smoke (dye alpha) over the bloomed fire: a lit, rolling volume that is
        // grey by itself and glows warm where fire burns underneath.
        float smoke = texture2D(uTexture, vUv).a;
        vec2 e = smokeTexel * 2.5;
        float sideways = texture2D(uTexture, vUv + vec2(e.x, 0.0)).a - texture2D(uTexture, vUv - vec2(e.x, 0.0)).a;
        float upward = texture2D(uTexture, vUv + vec2(0.0, e.y)).a - texture2D(uTexture, vUv - vec2(0.0, e.y)).a;
        vec3 n = normalize(vec3(-sideways, -upward, 1.0));
        float fireLight = 0.0;      // light from the fire below, gathered from a widening cone
        for (int i = 1; i <= 9; i++) {
            float k = float(i) / 9.0, side = fract(k * 5.4) - 0.5;
            vec3 h = texture2D(uTexture, vUv + vec2(side * 0.13 * k, 0.03 - 0.24 * k)).rgb;
            fireLight += min(max(h.r, max(h.g, h.b)), 1.0) * (1.0 - 0.7 * k);
        }
        fireLight *= 0.24;
        float smokeA = 1.0 - exp(-smoke * smokeOpacity * 3.2);
        smokeA *= 1.0 - 0.75 * smoothstep(0.25, 0.9, flameHeat);        // the hot core burns its smoke
        vec3 smokeColor = vec3(0.36, 0.35, 0.36) * (0.55 + 0.75 * max(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0));
        smokeColor *= smokeDaylight;    // smoke does not shine: by day it is grey, at night a dark veil
        smokeColor += vec3(0.75, 0.26, 0.06) * fireLight * (0.35 + 0.65 * max(-n.y, 0.0));
        float fireA = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0);
        c = c * (1.0 - smokeA * 0.8) + smokeColor * smokeA;
        float a = 1.0 - (1.0 - fireA) * (1.0 - smokeA);
        gl_FragColor = vec4(c, a);
    #else
        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, a);
    #endif
    }
`;

// 13 samples in five overlapping groups. A plain average of four lets small bright spots flicker and turns them into squares.
const SOFT_SHRINK = `
    precision highp float;
    precision highp sampler2D;
    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform vec2 cell;              // of the smaller picture
    vec3 take (float x, float y) { return read(texture2D(uTexture, vUv + vec2(x, y) * cell).rgb); }
    vec3 shrink () {
        vec3 inner = take(-0.5, -0.5) + take(0.5, -0.5) + take(-0.5, 0.5) + take(0.5, 0.5);
        vec3 cross = take(-1.0, 0.0) + take(1.0, 0.0) + take(0.0, -1.0) + take(0.0, 1.0);
        vec3 corners = take(-1.0, -1.0) + take(1.0, -1.0) + take(-1.0, 1.0) + take(1.0, 1.0);
        return inner * 0.125 + take(0.0, 0.0) * 0.125 + cross * 0.0625 + corners * 0.03125;
    }
`;
const bloomPrefilterShader = compileShader(gl.FRAGMENT_SHADER, SOFT_SHRINK.replace('    vec3 take', `
    uniform vec3 curve;
    uniform float threshold;
    // Only what is brighter than the threshold shines
    vec3 read (vec3 c) {
        c = max(c, 0.0);
        float br = max(c.r, max(c.g, c.b));
        float rq = clamp(br - curve.x, 0.0, curve.y);
        rq = curve.z * rq * rq;
        return c * max(rq, br - threshold) / max(br, 0.0001);
    }
    vec3 take`) + 'void main () { gl_FragColor = vec4(shrink(), 0.0); }');

const bloomShrinkShader = compileShader(gl.FRAGMENT_SHADER, SOFT_SHRINK.replace('read(', '(') + 'void main () { gl_FragColor = vec4(shrink(), 0.0); }');

const bloomGrowShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;
    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform vec2 cell;              // of the smaller picture
    uniform float strength;
    vec3 take (float x, float y) { return texture2D(uTexture, vUv + vec2(x, y) * cell).rgb; }
    void main () {
        vec3 sum = take(0.0, 0.0) * 4.0 + (take(-1.0, 0.0) + take(1.0, 0.0) + take(0.0, -1.0) + take(0.0, 1.0)) * 2.0;
        sum += take(-1.0, -1.0) + take(1.0, -1.0) + take(-1.0, 1.0) + take(1.0, 1.0);
        gl_FragColor = vec4(sum / 16.0 * strength, 0.0);
    }
`);

const sunraysMaskShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;

    void main () {
        vec4 c = texture2D(uTexture, vUv);
        float br = max(c.r, max(c.g, c.b));
        c.a = 1.0 - min(max(br * 20.0, 0.0), 0.8);
        gl_FragColor = c;
    }
`);

const sunraysShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float weight;

    #define ITERATIONS 16

    void main () {
        float Density = 0.3;
        float Decay = 0.95;
        float Exposure = 0.7;

        vec2 coord = vUv;
        vec2 dir = vUv - 0.5;

        dir *= 1.0 / float(ITERATIONS) * Density;
        float illuminationDecay = 1.0;

        float color = texture2D(uTexture, vUv).a;

        for (int i = 0; i < ITERATIONS; i++)
        {
            coord -= dir;
            float col = texture2D(uTexture, coord).a;
            color += col * illuminationDecay * weight;
            illuminationDecay *= Decay;
        }

        gl_FragColor = vec4(color * Exposure, 0.0, 0.0, 1.0);
    }
`);

const feedShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio, radius, part, opaque;
    uniform vec4 path;
    uniform vec3 color;

    void main () {
        vec2 stretch = vec2(aspectRatio, 1.0), way = (path.zw - path.xy) * stretch, p = (vUv - path.xy) * stretch;
        p -= way * clamp(dot(p, way) / max(dot(way, way), 1e-9), 0.0, 1.0);
        float falloff = exp(-dot(p, p) / radius);
        vec4 base = texture2D(uTarget, vUv);
        vec3 missing = color * falloff - base.rgb;
        // Ink that is already brighter gives way slowly, so the torch keeps its color
        vec3 ink = base.rgb + part * (max(missing, 0.0) + 0.2 * falloff * min(missing, 0.0));
        gl_FragColor = vec4(ink, mix(base.a, 1.0, opaque));
    }
`);

const splatShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio;
    uniform vec3 color;
    uniform vec2 point;
    uniform float radius;
    uniform float splatAlpha; // additive contribution to the alpha (smoke) channel

    void main () {
        vec2 p = vUv - point.xy;
        p.x *= aspectRatio;
        float falloff = exp(-dot(p, p) / radius);
        vec3 splat = falloff * color;
        vec4 base = texture2D(uTarget, vUv);

        vec3 result = base.xyz + splat;

        // (Density capping is applied at display time, not here - see the display
        //  shader - so the simulation data stays intact and keeps flowing.)

        // Alpha channel: ordinary ink (splatAlpha < 0) sets it to 1,
        // otherwise accumulate smoke density additively.
        float outAlpha = splatAlpha < 0.0 ? 1.0 : base.a + falloff * splatAlpha;
        gl_FragColor = vec4(result, outAlpha);
    }
`);

// Ghosts: adds ink and notes how long it should last, see "Trail length"
const ghostSplatShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio, radius, keep;
    uniform vec3 color;
    uniform vec2 point;

    void main () {
        vec2 p = vUv - point;
        p.x *= aspectRatio;
        float falloff = exp(-dot(p, p) / radius);
        vec4 base = texture2D(uTarget, vUv);
        gl_FragColor = vec4(base.rgb + falloff * color, max(base.a, keep * smoothstep(0.00001, 0.001, falloff)));
    }
`);

const blackHoleShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform float aspectRatio;
    uniform vec2 blackHolePos[10];
    uniform float blackHoleStrength[10];
    uniform float blackHoleRange[10];
    uniform int blackHoleCount;
    uniform float dt;

    void main () {
        vec2 velocity = texture2D(uVelocity, vUv).xy;

        for (int i = 0; i < 10; i++) {
            if (i >= blackHoleCount) break;

            vec2 diff = blackHolePos[i] - vUv;
            diff.x *= aspectRatio;

            float distance = length(diff);
            float range = blackHoleRange[i];
            if (distance < 0.0001 || distance > range) continue;

            // Inverse square falloff, softened near the middle
            float normalizedDist = distance / range;
            float forceMagnitude = blackHoleStrength[i] * (1.0 / (normalizedDist * normalizedDist + 0.1)) * 0.15;

            vec2 direction = normalize(diff);
            velocity += direction * forceMagnitude * dt * 120.0;
        }

        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);

const ADVECTION_SOURCE = `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 texelSize;
    uniform vec2 dyeTexelSize;
    uniform float dt;
    uniform float dissipation;
    uniform float smokeDissipation; // separate decay for the alpha (smoke) channel

    vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
        vec2 st = uv / tsize - 0.5;

        vec2 iuv = floor(st);
        vec2 fuv = fract(st);

        vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
        vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
        vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
        vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);

        return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
    }

#ifdef KEEPS_STUNTS
    uniform float speed;     // of the simulation
#endif

    void main () {
    #ifdef MANUAL_FILTERING
        vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
        vec4 result = bilerp(uSource, coord, dyeTexelSize);
    #else
        vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
        vec4 result = texture2D(uSource, coord);
    #endif
    #ifdef KEEPS_STUNTS
        // alpha = seconds left in which the ink hardly fades, the last one leads over to the usual fading
        float bright = smoothstep(${STUNT_GLOW.toFixed(2)}, ${(2 * STUNT_GLOW).toFixed(2)}, max(result.r, max(result.g, result.b)));
        float lasting = mix(min(dissipation, ${STUNT_FADE}), max(dissipation, ${STUNT_CALM.toFixed(1)}), bright);
        float fade = mix(dissipation, lasting, clamp(result.a / speed, 0.0, 1.0));
        gl_FragColor = vec4(result.rgb / (1.0 + fade * dt), max(result.a - dt, 0.0));
    #else
        float decay = 1.0 + dissipation * dt;
        float smokeDecay = 1.0 + smokeDissipation * dt;
        gl_FragColor = vec4(result.rgb / decay, result.a / smokeDecay);
    #endif
    }`;
const ADVECTION_KEYWORDS = ext.supportLinearFiltering ? [] : ['MANUAL_FILTERING'];
const advectionShader = compileShader(gl.FRAGMENT_SHADER, ADVECTION_SOURCE, ADVECTION_KEYWORDS);
const ghostAdvectionShader = compileShader(gl.FRAGMENT_SHADER, ADVECTION_SOURCE, ADVECTION_KEYWORDS.concat('KEEPS_STUNTS'));

const divergenceShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).x;
        float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y;
        float B = texture2D(uVelocity, vB).y;

        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) { L = -C.x; }
        if (vR.x > 1.0) { R = -C.x; }
        if (vT.y > 1.0) { T = -C.y; }
        if (vB.y < 0.0) { B = -C.y; }

        float div = 0.5 * (R - L + T - B);
        gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
    }
`);

const curlShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).y;
        float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x;
        float B = texture2D(uVelocity, vB).x;
        float vorticity = R - L - T + B;
        gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
    }
`);

const vorticityShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float curl;
    uniform float dt;

    void main () {
        float L = texture2D(uCurl, vL).x;
        float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x;
        float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;

        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001;
        force *= curl * C;
        force.y *= -1.0;

        vec2 vel = texture2D(uVelocity, vUv).xy;
        gl_FragColor = vec4(vel + force * dt, 0.0, 1.0);
    }
`);

const pressureShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        float C = texture2D(uPressure, vUv).x;
        float divergence = texture2D(uDivergence, vUv).x;
        float pressure = (L + R + B + T - divergence) * 0.25;
        gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
    }
`);

const gradientSubtractShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity.xy -= vec2(R - L, T - B);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);

const blit = (() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    return (destination) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, destination);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }
})();

let dye;
let velocity;
let divergence;
let curl;
let pressure;
let bloom;
let bloomFramebuffers = [];
let sunrays;
let sunraysTemp;

const blurProgram            = new Program(blurVertexShader, blurShader);
const copyProgram            = new Program(baseVertexShader, copyShader);
const clearProgram           = new Program(baseVertexShader, clearShader);
const colorProgram           = new Program(baseVertexShader, colorShader);
const bloomPrefilterProgram  = new Program(baseVertexShader, bloomPrefilterShader);
const bloomShrinkProgram     = new Program(baseVertexShader, bloomShrinkShader);
const bloomGrowProgram       = new Program(baseVertexShader, bloomGrowShader);
const sunraysMaskProgram     = new Program(baseVertexShader, sunraysMaskShader);
const sunraysProgram         = new Program(baseVertexShader, sunraysShader);
const splatProgram           = new Program(baseVertexShader, splatShader);
const feedProgram            = new Program(baseVertexShader, feedShader);
const ghostSplatProgram      = new Program(baseVertexShader, ghostSplatShader);
const blackHoleProgram       = new Program(baseVertexShader, blackHoleShader);
const gravityWindShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform vec2 force;
    uniform float dt;

    void main () {
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity += force * dt;
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);
const gravityWindProgram     = new Program(baseVertexShader, gravityWindShader);

// Flame buoyancy: hot dye (and, weaker, smoke) pushes the velocity field upward.
// Samples the dye texture so it must run while velocity.read is current.
const buoyancyShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uDye;
    uniform float dt;
    uniform float buoyancy;   // upward force per unit heat
    uniform float smokeLift;  // upward force per unit smoke
    uniform float ambient;    // gentle downward pull on cold cells
    uniform float time;       // for horizontal flicker

    void main () {
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        vec4 d = texture2D(uDye, vUv);
        float heat = min(max(d.r, max(d.g, d.b)), 1.5);
        float smoke = min(d.a, 1.5);

        // Upward force grows with heat; smoke keeps rising but weaker.
        float up = (heat * buoyancy + smoke * smokeLift) - ambient;
        velocity.y += up * dt;

        // Subtle horizontal flicker so the plume wavers instead of rising straight.
        float flick = sin(vUv.x * 30.0 + time * 3.0) + sin(vUv.x * 13.0 - time * 1.7);
        velocity.x += flick * heat * buoyancy * 0.15 * dt;

        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);
const buoyancyProgram        = new Program(baseVertexShader, buoyancyShader);

// Flame cooling: transfers heat (rgb) into smoke (alpha) and fades the heat,
// producing the fire -> smoke transition as the plume rises.
const coolingShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uDye;
    uniform float dt;
    uniform float burn;        // seconds until a flame has burnt out
    uniform float smokeAmount; // fraction of lost heat converted to smoke

    void main () {
        vec4 d = texture2D(uDye, vUv);
        float heat = max(d.r, max(d.g, d.b));

        // Hot gas loses heat in proportion, cool gas at a fixed rate. The fixed part
        // ends every flame after a while instead of leaving a long faint glow.
        float left = max(min(heat, 1.25) / (1.0 + 1.6 * dt / burn) - 0.55 * dt / burn, 0.0);
        vec3 rgb = d.rgb * (left / max(heat, 0.0001));

        // Smoke is born where the flame burns out, not in its white-hot core.
        float born = min(max(heat - left, 0.0), 0.6 * dt / burn) * smoothstep(1.3, 0.35, heat);
        float smoke = min(d.a + born * smokeAmount * 4.0, 3.0);

        gl_FragColor = vec4(rgb, smoke);
    }
`);
const coolingProgram         = new Program(baseVertexShader, coolingShader);

const advectionProgram       = new Program(baseVertexShader, advectionShader);
const ghostAdvectionProgram  = new Program(baseVertexShader, ghostAdvectionShader);
const divergenceProgram      = new Program(baseVertexShader, divergenceShader);
const curlProgram            = new Program(baseVertexShader, curlShader);
const vorticityProgram       = new Program(baseVertexShader, vorticityShader);
const pressureProgram        = new Program(baseVertexShader, pressureShader);
const gradientSubtractProgram = new Program(baseVertexShader, gradientSubtractShader);

const displayMaterial = new Material(baseVertexShader, displayShaderSource);

function initFramebuffers () {
    let simRes = getResolution(config.SIM_RESOLUTION);
    let dyeRes = getResolution(config.DYE_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const rgba    = ext.formatRGBA;
    const rg      = ext.formatRG;
    const r       = ext.formatR;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    if (dye == null)
        dye = createDoubleFBO(dyeRes.width, dyeRes.height, rgba.internalFormat, rgba.format, texType, filtering);
    else
        dye = resizeDoubleFBO(dye, dyeRes.width, dyeRes.height, rgba.internalFormat, rgba.format, texType, filtering);

    if (velocity == null)
        velocity = createDoubleFBO(simRes.width, simRes.height, rg.internalFormat, rg.format, texType, filtering);
    else
        velocity = resizeDoubleFBO(velocity, simRes.width, simRes.height, rg.internalFormat, rg.format, texType, filtering);

    divergence = createFBO      (simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
    curl       = createFBO      (simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
    pressure   = createDoubleFBO(simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);

    initBloomFramebuffers();
    initSunraysFramebuffers();
}

function initBloomFramebuffers () {
    let res = getResolution(config.BLOOM_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const rgba = ext.formatRGBA;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    bloom = createFBO(res.width, res.height, rgba.internalFormat, rgba.format, texType, filtering);

    bloomFramebuffers.length = 0;
    for (let i = 0; i < config.BLOOM_ITERATIONS; i++)
    {
        let width = res.width >> (i + 1);
        let height = res.height >> (i + 1);

        if (width < 2 || height < 2) break;

        let fbo = createFBO(width, height, rgba.internalFormat, rgba.format, texType, filtering);
        bloomFramebuffers.push(fbo);
    }
}

function initSunraysFramebuffers () {
    let res = getResolution(config.SUNRAYS_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const r = ext.formatR;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    sunrays     = createFBO(res.width, res.height, r.internalFormat, r.format, texType, filtering);
    sunraysTemp = createFBO(res.width, res.height, r.internalFormat, r.format, texType, filtering);
}

function createFBO (w, h, internalFormat, format, type, param) {
    gl.activeTexture(gl.TEXTURE0);
    let texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    let fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);

    let texelSizeX = 1.0 / w;
    let texelSizeY = 1.0 / h;

    return {
        texture,
        fbo,
        width: w,
        height: h,
        texelSizeX,
        texelSizeY,
        attach (id) {
            gl.activeTexture(gl.TEXTURE0 + id);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            return id;
        }
    };
}

function createDoubleFBO (w, h, internalFormat, format, type, param) {
    let fbo1 = createFBO(w, h, internalFormat, format, type, param);
    let fbo2 = createFBO(w, h, internalFormat, format, type, param);

    return {
        width: w,
        height: h,
        texelSizeX: fbo1.texelSizeX,
        texelSizeY: fbo1.texelSizeY,
        get read () {
            return fbo1;
        },
        set read (value) {
            fbo1 = value;
        },
        get write () {
            return fbo2;
        },
        set write (value) {
            fbo2 = value;
        },
        swap () {
            let temp = fbo1;
            fbo1 = fbo2;
            fbo2 = temp;
        }
    }
}

function resizeFBO (target, w, h, internalFormat, format, type, param) {
    let newFBO = createFBO(w, h, internalFormat, format, type, param);
    gl.disable(gl.BLEND);       // copy as is; blending would leave the alpha channel at 1
    copyProgram.bind();
    gl.uniform1i(copyProgram.uniforms.uTexture, target.attach(0));
    blit(newFBO.fbo);
    return newFBO;
}

function resizeDoubleFBO (target, w, h, internalFormat, format, type, param) {
    if (target.width == w && target.height == h)
        return target;
    target.read = resizeFBO(target.read, w, h, internalFormat, format, type, param);
    target.write = createFBO(w, h, internalFormat, format, type, param);
    target.width = w;
    target.height = h;
    target.texelSizeX = 1.0 / w;
    target.texelSizeY = 1.0 / h;
    return target;
}

function updateKeywords () {
    let displayKeywords = [];
    if (config.SHADING) displayKeywords.push("SHADING");
    if (config.BLOOM_MODE === 1) displayKeywords.push("BLOOM");
    if (config.BLOOM_MODE === 2) displayKeywords.push("BLOOM_SOFT");
    if (config.BLOOM_MODE === 3) displayKeywords.push("GLOW");
    if (config.SUNRAYS) displayKeywords.push("SUNRAYS");
    if (_flameMode) displayKeywords.push("FLAME");
    displayMaterial.setKeywords(displayKeywords);
}

updateKeywords();
initFramebuffers();

function updateGravityWind(dt) {
    if (_wind === 0 && _gravity === 0) return stepDust(dt, 0, 0);

    let gusts = 1, pull = 1;
    if (_weather > 0) {
        // A little change stays close to the steady force, a lot leaves only the gusts.
        const change = Math.min(1, _weather / 2.5);
        _weatherTime += dt;

        // Natural gusty wind: calm stretches broken by turbulent gusts, wilder with more change.
        const t = _weatherTime * (0.35 + _weather * 0.8);
        const a3 = 0.2 + 0.4 * _weather, a4 = 0.1 + 0.3 * _weather;
        const turbulence = (Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.7 + 1.3) * 0.3
                         + Math.sin(t * 3.1 + 4.1) * a3 + Math.sin(t * 6.7 + 2.3) * a4) / (0.9 + a3 + a4);
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * 0.2 + Math.sin(t * 0.09) * 2.5), 2.5 + _weather * 3.0);
        gusts = 1 - change + change * gust * (0.55 + 0.45 * turbulence);
        // Gravity slowly swings
        pull = 1 - change + change * Math.sin(_weatherTime * _weather / 10);
    }
    const forceX = _wind * gusts, forceY = -_gravity * pull;
    stepDust(dt, forceX, forceY);

    // Apply gravity/wind force to velocity field
    if (Math.abs(forceX) > 0.001 || Math.abs(forceY) > 0.001) {
        gl.viewport(0, 0, velocity.width, velocity.height);
        gravityWindProgram.bind();
        gl.uniform1i(gravityWindProgram.uniforms.uVelocity, velocity.read.attach(0));
        gl.uniform2f(gravityWindProgram.uniforms.force, forceX, forceY);
        gl.uniform1f(gravityWindProgram.uniforms.dt, dt);
        blit(velocity.write.fbo);
        velocity.swap();
    }
}

let lastUpdateTime = performance.now();
let _simFps = 60;           // frames per second, never more than the screen shows
let framesDrawn = 0;        // for the frame rate shown in the menu
let frameDue = 0;           // when the next frame is drawn
let autoTime = 0;
requestAnimationFrame(update);

function update (now) {
    requestAnimationFrame(update);
    // Skip screen refreshes the chosen frame rate doesn't need. The tolerance keeps
    // refreshes that come a touch early.
    if (now < frameDue - 1.5) return;
    frameDue = Math.max(frameDue + 1000 / _simFps, now);

    // Heartbeat for isSimRunning(): real-time callbacks (Lively audio)
    // use this to tell whether the frame loop is actually advancing.
    const seconds = (Date.now() - _lastFrameTime) / 1000;
    _lastFrameTime = Date.now();

    // render() leaves GL_BLEND on (ONE, ONE_MINUS_SRC_ALPHA) for the display
    // composite. Ghost/fountain splats that run before step() would
    // inherit that state. Because splatGhost() never sets splatAlpha, the
    // uniform stays at 0 (WebGL default), giving outAlpha = base.a = about 0.
    // With blend enabled that means:
    //     final = src * 1 + dye.write * (1 - 0) = src + dye.write
    // dye.write still holds the sunrays mask from the previous render pass,
    // so its brightness is added to EVERY pixel each frame: positive
    // feedback, exponential growth, white screen.
    // Disabling blend here ensures all splat operations before step()
    // behave like step() itself: shader-only blending via
    // uTarget, no hardware compositing.
    gl.disable(gl.BLEND);

    const dt = calcDeltaTime();
    if (resizeCanvas())
        initFramebuffers();
    updateColors();
    updateMusic(dt);
    updateGlobalColorTime(dt);
    autoAnimateConfig(dt);
    updateBlackHoles(dt);
    updateClicks(dt);
    updateGhosts(dt);
    updateRandomSplashes(seconds);
    updateFountainParticles(dt);
    updateGravityWind(dt);
    applyInputs(dt);
    if (!config.PAUSED) {
        // Time-scale the fluid solver for adjustable slow motion (no perf cost).
        // Never more than 1/60 s at once: longer steps tear the flow into sparks.
        const steps = Math.max(1, Math.ceil(dt * _simSpeed * 60 - 0.1)), simDt = dt * _simSpeed / steps;
        for (let i = 0; i < steps; i++) {
            updateFlameEmitter(simDt);
            stepWater(simDt);
            stepSwamp(simDt);
            stepConfetti(simDt);
            step(simDt);
        }
    }
    updateLayers();
    render();
    framesDrawn++;
}

function calcDeltaTime () {
    let now = performance.now();
    let dt = (now - lastUpdateTime) / 1000;
    dt = Math.min(dt, 0.04);    // below 25 frames per second it slows down instead of leaping
    lastUpdateTime = now;
    return dt;
}

function resizeCanvas () {
    let width = scaleByPixelRatio(canvas.clientWidth);
    let height = scaleByPixelRatio(canvas.clientHeight);
    if (canvas.width != width || canvas.height != height) {
        canvas.width = width;
        canvas.height = height;
        return true;
    }
    return false;
}

function autoAnimateConfig(dt) {
    if (_autoAnimateSpeed === 0) return; // If Off (speed = 0), skip animation

    autoTime += dt * 0.3 * _autoAnimateSpeed;

    config.DENSITY_DISSIPATION  = Math.max(0.1, baseConfig.DENSITY_DISSIPATION  + Math.sin(autoTime * 0.8) * 0.3 * _autoAnimateIntensity);
    config.VELOCITY_DISSIPATION = Math.max(0.01, Math.min(1.0, baseConfig.VELOCITY_DISSIPATION + Math.sin(autoTime * 0.6) * 0.1 * _autoAnimateIntensity));
    config.CURL                = Math.max(0, Math.min(100, baseConfig.CURL + Math.sin(autoTime * 0.9) * 15 * _autoAnimateIntensity));
    config.SPLAT_RADIUS        = Math.max(0.01, Math.min(0.25, baseConfig.SPLAT_RADIUS + Math.sin(autoTime * 0.4) * 0.02 * _autoAnimateIntensity));
}

// Live drift values (the ones autoAnimateConfig modulates), converted back into
// slider units, for the marks in the menu.
function fluidGetDriftState() {
    return {
        active: _autoAnimateSpeed > 0,
        values: {
            densityDiffusion: config.DENSITY_DISSIPATION * 10,
            velocityDiffusion: config.VELOCITY_DISSIPATION * 100,
            vorticity: config.CURL,
            splatRadius: config.SPLAT_RADIUS * 200
        }
    };
}
window.fluidGetDriftState = fluidGetDriftState;

function updateColors () {
    pointers.forEach(p => {
        p.color = getColorForContext('mouse');
    });
}

function applyInputs (dt) {
    // Drain one queued splat burst per frame (frame-bound), so a backlog can
    // never dump everything into a single frame.
    if (splatStack.length > 0) {
        const burst = splatStack.pop();
        multipleSplats(burst.amount, 0.25 + 0.75 * burst.power);
    }

    pointers.forEach(p => {
        if (p.moved) {
            p.moved = false;
            splatPointer(p, dt);
        }
    });
}

function step (dt) {
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, velocity.width, velocity.height);

    curlProgram.bind();
    gl.uniform2f(curlProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(curlProgram.uniforms.uVelocity, velocity.read.attach(0));
    blit(curl.fbo);

    vorticityProgram.bind();
    gl.uniform2f(vorticityProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(vorticityProgram.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(vorticityProgram.uniforms.uCurl, curl.attach(1));
    gl.uniform1f(vorticityProgram.uniforms.curl, config.CURL);
    gl.uniform1f(vorticityProgram.uniforms.dt, dt);
    blit(velocity.write.fbo);
    velocity.swap();

    // Flame buoyancy - hot dye and smoke push the velocity field upward
    if (_flameMode) {
        buoyancyProgram.bind();
        gl.uniform1i(buoyancyProgram.uniforms.uVelocity, velocity.read.attach(0));
        gl.uniform1i(buoyancyProgram.uniforms.uDye, dye.read.attach(1));
        gl.uniform1f(buoyancyProgram.uniforms.dt, dt);
        const lift = _flameBuoyancy * flameShape().lift * velocity.height / 256;
        gl.uniform1f(buoyancyProgram.uniforms.buoyancy, 160.0 * lift);
        gl.uniform1f(buoyancyProgram.uniforms.smokeLift, 40.0 * lift);
        gl.uniform1f(buoyancyProgram.uniforms.ambient, 0.5);
        gl.uniform1f(buoyancyProgram.uniforms.time, _flameTime);
        blit(velocity.write.fbo);
        velocity.swap();
    }

    // Apply black hole gravity
    if (blackHoles.length > 0) {
        blackHoleProgram.bind();
        gl.uniform1f(blackHoleProgram.uniforms.aspectRatio, canvas.width / canvas.height);
        gl.uniform1i(blackHoleProgram.uniforms.blackHoleCount, Math.min(blackHoles.length, 10));
        gl.uniform1f(blackHoleProgram.uniforms.dt, dt);

        for (let i = 0; i < Math.min(blackHoles.length, 10); i++) {
            gl.uniform2f(blackHoleProgram.uniforms['blackHolePos[' + i + ']'], blackHoles[i].x, blackHoles[i].y);
            gl.uniform1f(blackHoleProgram.uniforms['blackHoleStrength[' + i + ']'], blackHoles[i].getStrength());
            gl.uniform1f(blackHoleProgram.uniforms['blackHoleRange[' + i + ']'], blackHoles[i].getGravityRange());
        }

        gl.uniform1i(blackHoleProgram.uniforms.uVelocity, velocity.read.attach(0));
        blit(velocity.write.fbo);
        velocity.swap();
    }

    divergenceProgram.bind();
    gl.uniform2f(divergenceProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(divergenceProgram.uniforms.uVelocity, velocity.read.attach(0));
    blit(divergence.fbo);

    clearProgram.bind();
    gl.uniform1i(clearProgram.uniforms.uTexture, pressure.read.attach(0));
    gl.uniform1f(clearProgram.uniforms.value, config.PRESSURE);
    blit(pressure.write.fbo);
    pressure.swap();

    pressureProgram.bind();
    gl.uniform2f(pressureProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(pressureProgram.uniforms.uDivergence, divergence.attach(0));
    for (let i = 0; i < config.PRESSURE_ITERATIONS; i++) {
        gl.uniform1i(pressureProgram.uniforms.uPressure, pressure.read.attach(1));
        blit(pressure.write.fbo);
        pressure.swap();
    }

    gradientSubtractProgram.bind();
    gl.uniform2f(gradientSubtractProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(gradientSubtractProgram.uniforms.uPressure, pressure.read.attach(0));
    gl.uniform1i(gradientSubtractProgram.uniforms.uVelocity, velocity.read.attach(1));
    blit(velocity.write.fbo);
    velocity.swap();

    advectionProgram.bind();
    gl.uniform2f(advectionProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    if (!ext.supportLinearFiltering)
        gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    let velocityId = velocity.read.attach(0);
    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocityId);
    gl.uniform1i(advectionProgram.uniforms.uSource, velocityId);
    gl.uniform1f(advectionProgram.uniforms.dt, dt);
    gl.uniform1f(advectionProgram.uniforms.dissipation, velocityFade());
    gl.uniform1f(advectionProgram.uniforms.smokeDissipation, velocityFade());
    _calming -= dt;
    blit(velocity.write.fbo);
    velocity.swap();

    gl.viewport(0, 0, dye.width, dye.height);

    if (!ext.supportLinearFiltering)
        gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(advectionProgram.uniforms.uSource, dye.read.attach(1));
    // While flames burn, the cooling pass alone decides how long the heat lasts.
    // Smoke (alpha) thins out at its own, quick pace.
    gl.uniform1f(advectionProgram.uniforms.dissipation, _flameMode ? 0.0 : config.DENSITY_DISSIPATION);
    gl.uniform1f(advectionProgram.uniforms.smokeDissipation, _flameMode ? smokeFade() : config.DENSITY_DISSIPATION);
    blit(dye.write.fbo);
    dye.swap();

    // Ghost ink rides the same flow but fades at its own pace.
    if (ghostInk) {
        if (ghostInkKeep > 0) ghostInkKeep -= dt;
        else ghostInkIdle += dt;
        let fade = config.DENSITY_DISSIPATION * Math.pow(4, (50 - _ghostTrail) / 25);
        if (ghosts.some((g) => g.stunt && g.stunt.clearsTrails())) fade = Math.max(fade, STUNT_CLEAR / _simSpeed);      // ghosts keep to real time
        const program = ghostAdvectionProgram;
        program.bind();
        gl.uniform2f(program.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        if (!ext.supportLinearFiltering) gl.uniform2f(program.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
        gl.uniform1i(program.uniforms.uVelocity, velocity.read.attach(0));
        gl.uniform1i(program.uniforms.uSource, ghostInk.read.attach(1));
        gl.uniform1f(program.uniforms.dt, dt);
        gl.uniform1f(program.uniforms.dissipation, fade);
        gl.uniform1f(program.uniforms.speed, _simSpeed);
        blit(ghostInk.write.fbo);
        ghostInk.swap();
        if (ghostInkIdle > 8 / fade) ghostInk = null;
    }

    // Flame cooling - fade heat and convert it into rising smoke
    if (_flameMode) {
        coolingProgram.bind();
        gl.uniform1i(coolingProgram.uniforms.uDye, dye.read.attach(0));
        gl.uniform1f(coolingProgram.uniforms.dt, dt);
        gl.uniform1f(coolingProgram.uniforms.burn, flameShape().burn);
        gl.uniform1f(coolingProgram.uniforms.smokeAmount, _smokeAmount);
        blit(dye.write.fbo);
        dye.swap();
    }
}

// ----- Daylight and ink light on the background -----
// The picture lies behind the canvas, so it is dimmed by drawing translucent black over it.
// The background color is treated the same way.
// Where ink glows, less black is drawn: ghosts, splashes, flames and everything else light it up.
// A tiny, blurred copy of the ink is enough for that.
let _inkLight = 60;
let inkGlow = null, inkGlowTemp = null, lampProgram = null, shadeProgram = null;

function blurInkLight(ink) {
    const size = getResolution(54), f = ext.formatR, filter = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;
    if (!inkGlow || inkGlow.width !== size.width || inkGlow.height !== size.height) {
        inkGlow = createFBO(size.width, size.height, f.internalFormat, f.format, ext.halfFloatTexType, filter);
        inkGlowTemp = createFBO(size.width, size.height, f.internalFormat, f.format, ext.halfFloatTexType, filter);
    }
    if (!lampProgram) lampProgram = new Program(baseVertexShader, compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform sampler2D uInk;
        uniform vec2 cell;
        float ink (vec2 offset) { vec3 c = texture2D(uInk, vUv + offset * cell).rgb; return min(max(c.r, max(c.g, c.b)), 2.0); }
        void main () { gl_FragColor = vec4(0.25 * (ink(vec2(-0.25)) + ink(vec2(0.25)) + ink(vec2(-0.25, 0.25)) + ink(vec2(0.25, -0.25))), 0.0, 0.0, 1.0); }
    `));
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, size.width, size.height);
    lampProgram.bind();
    gl.uniform1i(lampProgram.uniforms.uInk, ink.attach(0));
    gl.uniform2f(lampProgram.uniforms.cell, inkGlow.texelSizeX, inkGlow.texelSizeY);
    blit(inkGlow.fbo);

    blurProgram.bind();
    [1, 2, 2, 2, 1].forEach((step) => {
        gl.uniform2f(blurProgram.uniforms.texelSize, inkGlow.texelSizeX * step, 0);
        gl.uniform1i(blurProgram.uniforms.uTexture, inkGlow.attach(0));
        blit(inkGlowTemp.fbo);
        gl.uniform2f(blurProgram.uniforms.texelSize, 0, inkGlow.texelSizeY * step);
        gl.uniform1i(blurProgram.uniforms.uTexture, inkGlowTemp.attach(0));
        blit(inkGlow.fbo);
    });
}

function inkLightGain() { return 9 * _inkLight / 100; }

function drawPictureLayers(ink, width, height) {
    if (!layersShown()) return;
    const lit = _inkLight > 0 && backgroundShade() > 0;
    if (lit) blurInkLight(ink);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawLayers(pictureLayers, nightfall(), _pictureBrightness / 100, lit ? inkGlow : null, inkLightGain(), width, height);
}

function shadeBackground(ink, width, height) {
    const dark = backgroundShade();
    if (dark <= 0 || layersShown()) return;     // the layers shade themselves
    const lit = _inkLight > 0;
    if (lit) blurInkLight(ink);
    if (!shadeProgram) shadeProgram = new Program(baseVertexShader, compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform float dark;
        ${INK_LIGHT}
        void main () {
            gl_FragColor = vec4(0.0, 0.0, 0.0, dark * (1.0 - inkLight()) + grain());
        }
    `));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    shadeProgram.bind();
    if (lit) gl.uniform1i(shadeProgram.uniforms.uGlow, inkGlow.attach(0));
    gl.uniform1f(shadeProgram.uniforms.dark, dark);
    gl.uniform1f(shadeProgram.uniforms.gain, lit ? inkLightGain() : 0);
    blit(null);
}

// Black holes leave a gap in the ink. This paints the background inside that gap black.
// It lies between background and ink and only reads the ink, so the flow never notices it.
let coverProgram = null;
function coverBehindHoles(width, height) {
    if (blackHoles.length === 0) return;
    if (!coverProgram) coverProgram = new Program(baseVertexShader, compileShader(gl.FRAGMENT_SHADER, `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform sampler2D uInk;
        uniform float aspectRatio;
        uniform vec4 holes[10];     // x, y, radius, strength
        void main () {
            vec3 c = texture2D(uInk, vUv).rgb;
            float gap = smoothstep(0.0, 0.05, -max(c.r, max(c.g, c.b))), near = 0.0;
            for (int i = 0; i < 10; i++) {
                vec2 d = vUv - holes[i].xy;
                d.x *= aspectRatio;
                near = max(near, holes[i].w * smoothstep(1.35, 1.0, length(d) / max(holes[i].z, 0.0001)));
            }
            gl_FragColor = vec4(0.0, 0.0, 0.0, gap * near);
        }
    `));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    coverProgram.bind();
    gl.uniform1i(coverProgram.uniforms.uInk, dye.read.attach(0));
    gl.uniform1f(coverProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    const holes = new Float32Array(40);
    blackHoles.slice(0, 10).forEach((hole, i) => {
        const collapse = hole.getPhase() === 2 ? hole.getPhaseProgress() : 0;
        // The gap reaches about 2.4 times the size of a hole. It fades out as the hole finishes imploding.
        holes.set([hole.x, hole.y, hole.getSize() * 2.6, Math.min(1, 3 * (1 - collapse))], i * 4);
    });
    gl.uniform4fv(coverProgram.uniforms['holes[0]'], holes);
    blit(null);
}

function render () {
    // Black holes are painted into the ink itself
    if (blackHoles.length > 0) {
        gl.viewport(0, 0, dye.width, dye.height);
        drawBlackHoles();
    }

    const ink = ghostInk ? mixGhostInk() : dye.read;

    if (config.BLOOM_MODE > 0)
        applyBloom(ink, bloom);
    if (config.SUNRAYS) {
        applySunrays(ink, dye.write, sunrays);
        blur(sunrays, sunraysTemp, 1);
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);

    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    gl.viewport(0, 0, width, height);

    // From back to front
    if (!config.TRANSPARENT) drawColor(normalizeColor(config.BACK_COLOR));
    drawPictureLayers(ink, width, height);
    shadeBackground(ink, width, height);
    drawStars(width, height);
    drawMist(ink, width, height);
    coverBehindHoles(width, height);
    drawDisplay(ink, width, height);
    drawGas(ink, width, height);
    drawWater(ink, width, height, layersShown(), nightfall(), layersShown() ? _pictureBrightness / 100 : Math.sqrt(_bgBrightness / 100));
    drawConfetti(width, height);
    drawDust(width, height);
}

function drawColor (color) {
    colorProgram.bind();
    gl.uniform4f(colorProgram.uniforms.color, color.r, color.g, color.b, 1);
    blit(null);
}

function drawDisplay (ink, width, height) {
    displayMaterial.bind();
    if (config.SHADING)
        gl.uniform2f(displayMaterial.uniforms.texelSize, 1.0 / width, 1.0 / height);
    gl.uniform1i(displayMaterial.uniforms.uTexture, ink.attach(0));

    if (config.BLOOM_MODE === 3)
        gl.uniform1f(displayMaterial.uniforms.glowIntensity, config.GLOW_INTENSITY);

    if (_flameMode) {
        gl.uniform1f(displayMaterial.uniforms.smokeOpacity, _smokeOpacity);
        gl.uniform1f(displayMaterial.uniforms.smokeDaylight, 0.08 + 0.92 * _bgBrightness / 100);
        gl.uniform2f(displayMaterial.uniforms.smokeTexel, dye.texelSizeX, dye.texelSizeY);
    }

    gl.uniform1i(displayMaterial.uniforms.densityCap, _densityCapping ? 1 : 0);
    gl.uniform1f(displayMaterial.uniforms.densityCapKnee, DENSITY_CAP_KNEE);

    if (config.BLOOM_MODE > 0)
        gl.uniform1i(displayMaterial.uniforms.uBloom, bloom.attach(1));
    if (config.SUNRAYS)
        gl.uniform1i(displayMaterial.uniforms.uSunrays, sunrays.attach(3));
    blit(null);
}

// Adds a soft round spot of light, or of darkness, to the ink.
function drawSpot(x, y, radius, r, g, b) {
    splatProgram.bind();
    gl.uniform1f(splatProgram.uniforms.splatAlpha, _flameMode ? 0.0 : -1.0);
    gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0));
    gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    gl.uniform2f(splatProgram.uniforms.point, x, y);
    gl.uniform1f(splatProgram.uniforms.radius, radius * radius);
    gl.uniform3f(splatProgram.uniforms.color, r, g, b);
    blit(dye.write.fbo);
    dye.swap();
}

function drawBlackHoles() {
    for (let i = 0; i < blackHoles.length; i++) {
        const bh = blackHoles[i];
        const currentSize = bh.getSize();
        const phase = bh.getPhase();
        const distortion = bh.getDistortionIntensity();

        // Phase-dependent colors
        let outerR, outerG, outerB, midR, midG, midB, innerR, innerG, innerB;

        if (_blackHolePaletteSync) {
            // Get colors from palette based on color effect mode and phase
            let phaseProgress;

            if (_colorEffectMode === 0) {
                // STATIC MODE: Use fixed colors based on black hole phase
                // Birth = Primary (0.0), Stable = Secondary (0.5), Collapse = Tertiary (1.0)
                if (phase === 0) {
                    phaseProgress = 0.0; // Primary
                } else if (phase === 1) {
                    phaseProgress = 0.5; // Secondary
                } else {
                    phaseProgress = 1.0; // Tertiary
                }
            } else {
                // FADE & HUE JUMP MODES: Use global color time for animation sync
                // Add phase-based offset so different phases show different parts of the cycle
                const phaseOffset = phase === 0 ? 0.0 : (phase === 1 ? 0.33 : 0.66);
                phaseProgress = (_globalColorTime + phaseOffset) % 1.0;
            }

            const phaseHSV = getColorFromPalette(getCurrentPalette(), phaseProgress);

            // Birth: 20%, Stable: 30%, Collapse: 100%
            if (phase === 0) {
                phaseHSV.v *= 0.2;
            } else if (phase === 1) {
                phaseHSV.v *= 0.3;
            }

            const phaseRGB = HSVtoRGB(phaseHSV.h, phaseHSV.s, phaseHSV.v);

            if (phase === 0) {
                // Birth - outer and inner use Primary, mid stays gray
                outerR = phaseRGB.r * 0.15; outerG = phaseRGB.g * 0.15; outerB = phaseRGB.b * 0.15;
                midR = 0.08; midG = 0.08; midB = 0.08;
                innerR = phaseRGB.r * 0.15; innerG = phaseRGB.g * 0.15; innerB = phaseRGB.b * 0.15;
            } else if (phase === 1) {
                // Stable - all rings use Secondary
                outerR = phaseRGB.r * 0.15; outerG = phaseRGB.g * 0.15; outerB = phaseRGB.b * 0.15;
                midR = phaseRGB.r * 0.1; midG = phaseRGB.g * 0.1; midB = phaseRGB.b * 0.1;
                innerR = phaseRGB.r * 0.3; innerG = phaseRGB.g * 0.3; innerB = phaseRGB.b * 0.3;
            } else {
                // Collapse - all rings use Tertiary (intense)
                outerR = phaseRGB.r * 0.4; outerG = phaseRGB.g * 0.4; outerB = phaseRGB.b * 0.4;
                midR = phaseRGB.r * 0.05; midG = phaseRGB.g * 0.05; midB = phaseRGB.b * 0.05;
                innerR = phaseRGB.r; innerG = phaseRGB.g; innerB = phaseRGB.b;
            }
        } else {
            // Colors of their own
            if (phase === 0) {
                // Birth
                outerR = 0.03; outerG = 0.05; outerB = 0.08;
                midR = 0.08; midG = 0.08; midB = 0.08;
                innerR = 0.03; innerG = 0.01; innerB = 0.1;
            } else if (phase === 1) {
                // Stable
                outerR = 0.03; outerG = 0.05; outerB = 0.08;
                midR = 0.01; midG = 0.008; midB = 0.035;
                innerR = 0.25; innerG = 0.05; innerB = 0.25;
            } else {
                // Collapse
                outerR = 0; outerG = 0; outerB = 0;
                midR = 0.1; midG = 0; midB = 0;
                innerR = 0.1; innerG = 0.1; innerB = 0;
            }
        }

        // Outer glow - expands during collapse
        const outerMult = phase === 2 ? (2.5 + distortion * 1.5) : 2.5;
        drawSpot(bh.x, bh.y, currentSize * outerMult, outerR * 0.5, outerG * 0.5, outerB * 0.5);

        // Mid ring - intensifies during collapse
        const midMult = phase === 2 ? (3 + distortion * 0.8) : 1.8;
        drawSpot(bh.x, bh.y, currentSize * midMult, midR * 0.5, midG * 0.5, midB * 0.5);

        // Inner accent - bright during collapse
        const innerMult = phase === 2 ? (1.3 + distortion * 0.5) : 1.3;
        drawSpot(bh.x, bh.y, currentSize * innerMult, innerR * 0.5, innerG * 0.5, innerB * 0.5);

        // Event horizon - even darker during collapse
        const darken = phase === 2 ? (-12.0 - distortion * 8.0) : -12.0;
        drawSpot(bh.x, bh.y, currentSize * 0.95, darken, darken, darken);

        // Collapse only: bright flashing core
        if (phase === 2 && distortion > 0.3)
            drawSpot(bh.x, bh.y, currentSize * 0.5, distortion, distortion * 0.3, distortion * 1.5);
    }
}

// Light that scatters in the eye or a lens: a bright core and a halo that gets fainter and fainter with distance.
// The bright parts are shrunk step by step. On the way back up each size is added to the next larger one,
// and the wider the halo, the weaker it is (BLOOM_REACH).
const BLOOM_REACH = 0.8;
function applyBloom (source, destination) {
    if (bloomFramebuffers.length < 2)
        return;

    gl.disable(gl.BLEND);
    let knee = config.BLOOM_THRESHOLD * config.BLOOM_SOFT_KNEE + 0.0001;
    const pass = (program, from, to, cell, strength) => {
        gl.uniform1i(program.uniforms.uTexture, from.attach(0));
        gl.uniform2f(program.uniforms.cell, cell.texelSizeX, cell.texelSizeY);
        gl.uniform1f(program.uniforms.strength, strength);
        gl.viewport(0, 0, to.width, to.height);
        blit(to.fbo);
    };
    bloomPrefilterProgram.bind();
    gl.uniform3f(bloomPrefilterProgram.uniforms.curve, config.BLOOM_THRESHOLD - knee, knee * 2, 0.25 / knee);
    gl.uniform1f(bloomPrefilterProgram.uniforms.threshold, config.BLOOM_THRESHOLD);
    pass(bloomPrefilterProgram, source, destination, destination);

    const sizes = bloomFramebuffers;
    bloomShrinkProgram.bind();
    sizes.forEach((size, i) => pass(bloomShrinkProgram, i ? sizes[i - 1] : destination, size, size));

    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.BLEND);
    bloomGrowProgram.bind();
    let total = 1;
    for (let i = sizes.length - 2; i >= 0; i--) {
        pass(bloomGrowProgram, sizes[i + 1], sizes[i], sizes[i + 1], BLOOM_REACH);
        total = 1 + BLOOM_REACH * total;
    }
    gl.disable(gl.BLEND);
    pass(bloomGrowProgram, sizes[0], destination, sizes[0], config.BLOOM_INTENSITY * sizes.length / total);     // as much light in all, whatever the reach
}

function applySunrays (source, mask, destination) {
    gl.disable(gl.BLEND);
    sunraysMaskProgram.bind();
    gl.uniform1i(sunraysMaskProgram.uniforms.uTexture, source.attach(0));
    gl.viewport(0, 0, mask.width, mask.height);
    blit(mask.fbo);

    sunraysProgram.bind();
    gl.uniform1f(sunraysProgram.uniforms.weight, config.SUNRAYS_WEIGHT);
    gl.uniform1i(sunraysProgram.uniforms.uTexture, mask.attach(0));
    gl.viewport(0, 0, destination.width, destination.height);
    blit(destination.fbo);
}

function blur (target, temp, iterations) {
    blurProgram.bind();
    for (let i = 0; i < iterations; i++) {
        gl.uniform2f(blurProgram.uniforms.texelSize, target.texelSizeX, 0.0);
        gl.uniform1i(blurProgram.uniforms.uTexture, target.attach(0));
        blit(temp.fbo);

        gl.uniform2f(blurProgram.uniforms.texelSize, 0.0, target.texelSizeY);
        gl.uniform1i(blurProgram.uniforms.uTexture, temp.attach(0));
        blit(target.fbo);
    }
}

function splatPointer (pointer, dt) {
    // Apply cursor behavior force modifications
    const mode = cursorMode();
    let forceMult = 1.0;
    if (mode === 2) { // Push only
        forceMult = 5000 / config.SPLAT_FORCE;
    } else if (mode === 3) { // Off
        forceMult = 0;
    }

    let dx = pointer.deltaX * config.SPLAT_FORCE * forceMult;
    let dy = pointer.deltaY * config.SPLAT_FORCE * forceMult;

    // Apply Candle Mode: force upward movement
    if (_candleMode && mode !== 3) { // Don't apply to "Off" mode
        const magnitude = Math.sqrt(dx * dx + dy * dy);
        if (magnitude > 0) {
            // Keep horizontal component small, force vertical to be upward
            dx = dx * 0.5; // Reduce horizontal movement
            dy = magnitude * 4; // Force upward
        }
    }

    // Push only and Off leave no ink
    let color = pointer.color;
    if (mode === 2 || mode === 3) {
        color = { r: 0, g: 0, b: 0 };
    }

    // Paint the whole way since the last frame, so a lower frame rate leaves the same line.
    const strokes = Math.max(1, Math.round(dt * STROKES_PER_SECOND));
    for (let i = 1; i <= strokes; i++) {
        const way = i / strokes;
        splat(pointer.prevTexcoordX + (pointer.texcoordX - pointer.prevTexcoordX) * way,
              pointer.prevTexcoordY + (pointer.texcoordY - pointer.prevTexcoordY) * way, dx / strokes, dy / strokes, color);
    }
}

// splatAlpha: contribution to the dye alpha (smoke) channel.
//   < 0  -> alpha is set to 1.0 (all ordinary ink)
//   >= 0 -> additively accumulate smoke density (used by the flame emitter)
function splat (x, y, dx, dy, color, splatAlpha = -1) {
    gl.viewport(0, 0, velocity.width, velocity.height);
    splatProgram.bind();
    gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0));
    gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    gl.uniform2f(splatProgram.uniforms.point, x, y);
    gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0.0);
    gl.uniform1f(splatProgram.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100.0));
    gl.uniform1f(splatProgram.uniforms.splatAlpha, -1.0); // velocity alpha is unused
    blit(velocity.write.fbo);
    velocity.swap();

    gl.viewport(0, 0, dye.width, dye.height);
    gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0));
    gl.uniform3f(splatProgram.uniforms.color, color.r, color.g, color.b);
    // In flame mode never force alpha to 1.0 (would stamp a smoke blob); leave
    // the smoke channel untouched for incidental splats (cursor, etc.).
    const dyeAlpha = (splatAlpha < 0 && _flameMode) ? 0.0 : splatAlpha;
    gl.uniform1f(splatProgram.uniforms.splatAlpha, dyeAlpha);
    blit(dye.write.fbo);
    dye.swap();
}

// Brings the ink between two places up to a color, by the given part of what is missing (0-1).
// Leaves the current alone, see the ink torch in clicks.js.
function feedInk (from, to, color, part) {
    gl.viewport(0, 0, dye.width, dye.height);
    feedProgram.bind();
    gl.uniform1i(feedProgram.uniforms.uTarget, dye.read.attach(0));
    gl.uniform1f(feedProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    gl.uniform4f(feedProgram.uniforms.path, from[0], from[1], to[0], to[1]);
    gl.uniform3f(feedProgram.uniforms.color, color.r, color.g, color.b);
    gl.uniform1f(feedProgram.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100.0));
    gl.uniform1f(feedProgram.uniforms.part, part);
    gl.uniform1f(feedProgram.uniforms.opaque, _flameMode ? 0.0 : 1.0);      // with flames, alpha is the smoke
    blit(dye.write.fbo);
    dye.swap();
}

function correctRadius (radius) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1)
        radius *= aspectRatio;
    return radius;
}

canvas.addEventListener('mousedown', e => {
    let posX = scaleByPixelRatio(e.offsetX);
    let posY = scaleByPixelRatio(e.offsetY);

    // Always handle normal pointer behavior for splats
    let pointer = pointers.find(p => p.id == -1);
    if (pointer == null)
        pointer = new pointerPrototype();
    updatePointerDownData(pointer, -1, posX, posY);

    const worldX = posX / canvas.width;
    const worldY = 1.0 - posY / canvas.height;
    _blackHoleCursorX = worldX;
    _blackHoleCursorY = worldY;
    if (e.button === 0) pressAt(worldX, worldY);        // the effects in clicks.js

    // Additionally handle black hole creation if enabled
    if (_clickToCreateBlackHole) {
        _mouseDownBlackHole = new BlackHole(worldX, worldY);
        _mouseDownBlackHole.isManualCreation = true;
        _mouseDownTime = Date.now();
        blackHoles.push(_mouseDownBlackHole);
    }
});

// A pointer only paints after it was pressed. On a wallpaper moving has to be enough,
// so at most once a second a move counts as a press.
let lastMove = -1;
function checkLastMove() {
    const currentMove = performance.now();
    if (currentMove - lastMove <= 1000) return false;
    lastMove = currentMove;
    return true;
}

canvas.addEventListener('mousemove', e => {
    _cursorMoved = performance.now();
    const posX = scaleByPixelRatio(e.offsetX);
    const posY = scaleByPixelRatio(e.offsetY);
    // Black holes and ghosts follow the cursor
    _blackHoleCursorX = posX / canvas.width;
    _blackHoleCursorY = 1.0 - posY / canvas.height;

    if (checkLastMove()) {
        let pointer = pointers.find(p => p.id == -1);
        if (pointer == null)
            pointer = new pointerPrototype();
        updatePointerDownData(pointer, -1, posX, posY);
    }

    const pointer = pointers[0];
    if (!pointer.down) return;
    updatePointerMoveData(pointer, posX, posY);
});

window.addEventListener('mouseup', () => {
    if (_clickToCreateBlackHole && _mouseDownBlackHole) {
        _mouseDownBlackHole.finalizeManualBlackHole();
    }

    releasePress();
    updatePointerUpData(pointers[0]);
});

// Safety: Also finalize black hole if mouse leaves canvas during creation
canvas.addEventListener('mouseleave', () => {
    if (_clickToCreateBlackHole && _mouseDownBlackHole) {
        _mouseDownBlackHole.finalizeManualBlackHole();
    }
});

canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    const touches = e.targetTouches;
    while (touches.length >= pointers.length)
        pointers.push(new pointerPrototype());
    for (let i = 0; i < touches.length; i++) {
        let posX = scaleByPixelRatio(touches[i].pageX);
        let posY = scaleByPixelRatio(touches[i].pageY);
        updatePointerDownData(pointers[i + 1], touches[i].identifier, posX, posY);
    }
});

canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    const touches = e.targetTouches;
    for (let i = 0; i < touches.length; i++) {
        let pointer = pointers[i + 1];
        if (!pointer.down) continue;
        let posX = scaleByPixelRatio(touches[i].pageX);
        let posY = scaleByPixelRatio(touches[i].pageY);
        updatePointerMoveData(pointer, posX, posY);
    }
}, false);

window.addEventListener('touchend', e => {
    const touches = e.changedTouches;
    for (let i = 0; i < touches.length; i++)
    {
        let pointer = pointers.find(p => p.id == touches[i].identifier);
        if (pointer == null) continue;
        updatePointerUpData(pointer);
    }
});

window.addEventListener('keydown', e => {
    if (e.code === 'KeyP')
        config.PAUSED = !config.PAUSED;
    if (e.key === ' ')
        queueSplats(parseInt(Math.random() * 20) + 5);
});

function updatePointerDownData (pointer, id, posX, posY) {
    pointer.id = id;
    pointer.down = true;
    pointer.moved = false;

    pointer.texcoordX = posX / canvas.width;
    pointer.texcoordY = 1.0 - posY / canvas.height;
    pointer.prevTexcoordX = pointer.texcoordX;
    pointer.prevTexcoordY = pointer.texcoordY;
    pointer.deltaX = 0;
    pointer.deltaY = 0;
    pointer.color = getColorForContext('mouse');
}

function updatePointerMoveData (pointer, posX, posY) {
    if (!pointer.moved) {       // otherwise the way so far still waits to be painted
        pointer.prevTexcoordX = pointer.texcoordX;
        pointer.prevTexcoordY = pointer.texcoordY;
    }

    pointer.texcoordX = posX / canvas.width;
    pointer.texcoordY = 1.0 - posY / canvas.height;
    pointer.deltaX = correctDeltaX(pointer.texcoordX - pointer.prevTexcoordX);
    pointer.deltaY = correctDeltaY(pointer.texcoordY - pointer.prevTexcoordY);
    pointer.moved = Math.abs(pointer.deltaX) > 0 || Math.abs(pointer.deltaY) > 0;
}

function updatePointerUpData (pointer) {
    pointer.down = false;
}

function correctDeltaX (delta) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio < 1) delta *= aspectRatio;
    return delta;
}

function correctDeltaY (delta) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1) delta /= aspectRatio;
    return delta;
}

function HSVtoRGB (h, s, v) {
    let r, g, b, i, f, p, q, t;
    i = Math.floor(h * 6);
    f = h * 6 - i;
    p = v * (1 - s);
    q = v * (1 - f * s);
    t = v * (1 - (1 - f) * s);

    switch (i % 6) {
        case 0: r = v, g = t, b = p; break;
        case 1: r = q, g = v, b = p; break;
        case 2: r = p, g = v, b = t; break;
        case 3: r = p, g = q, b = v; break;
        case 4: r = t, g = p, b = v; break;
        case 5: r = v, g = p, b = q; break;
    }

    return {
        r,
        g,
        b
    };
}

function rgbToHSV(r, g, b) {
    let max = Math.max(r, g, b);
    let min = Math.min(r, g, b);
    let h, s, v = max;

    let d = max - min;
    s = max == 0 ? 0 : d / max;

    if (max == min) {
        h = 0; // achromatic
    } else {
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }

    return { h, s, v };
}

function normalizeColor (input) {
    let output = {
        r: input.r / 255,
        g: input.g / 255,
        b: input.b / 255
    };
    return output;
}

function getResolution (resolution) {
    let aspectRatio = gl.drawingBufferWidth / gl.drawingBufferHeight;
    if (aspectRatio < 1)
        aspectRatio = 1.0 / aspectRatio;

    let min = Math.round(resolution);
    let max = Math.round(resolution * aspectRatio);

    if (gl.drawingBufferWidth > gl.drawingBufferHeight)
        return { width: max, height: min };
    else
        return { width: min, height: max };
}

function scaleByPixelRatio (input) {
    let pixelRatio = window.devicePixelRatio || 1;
    return Math.floor(input * pixelRatio);
}

function hashCode (s) {
    if (s.length == 0) return 0;
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
        hash = (hash << 5) - hash + s.charCodeAt(i);
        hash |= 0; // Convert to 32bit integer
    }
    return hash;
}
