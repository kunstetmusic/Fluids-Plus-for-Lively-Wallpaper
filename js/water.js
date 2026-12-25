/*
 * Water surface for the fluid simulation.
 *
 * The surface is part of the solver, not a picture on top of it. It is a line of
 * columns, each with a height and a vertical speed, that follows the wave equation:
 *
 *   fluid -> surface   whatever moves the fluid at the waterline (cursor, ghosts,
 *                      black holes, current) lifts or lowers the columns there
 *   surface -> fluid   a moving column drags the fluid below it, fading with depth,
 *                      so waves really carry the ink around
 *
 * Above the line there is no fluid: velocity and ink die out within moments. Ink has
 * weight and pulls the water along as it sinks or rises. Splashing water leaves foam,
 * which is ordinary ink and drifts with the flow. The light in the water is bent by
 * the real curvature of the waves.
 *
 * Where water is thrown up fast enough it breaks into spray: up to 4096 drops that fly
 * on the GPU, fall back and dent the surface where they land. Drops and body of water
 * are drawn as one liquid shape, so they stretch, tear off and merge again.
 *
 * A cursor that dives in pulls air down with it. The bubbles are carried by the flow,
 * climb back up and lift the surface a little where they burst. Air also comes out of the
 * ground in bursts (vents). Those columns of bubbles pull the water up with them. Vents also work
 * without water: then the whole screen counts as below the surface.
 *
 * Loaded before script.js, which calls stepWater() before each solver step and
 * drawWater() after drawing the ink. Heights are fractions of the screen height.
 */
'use strict';

let _waterMode = false;
let _waterLevel = 0.75;     // resting height of the surface
let _waveHeight = 0.4;      // 0-1, swell raised by the wind
let _inkWeight = 0.25;      // -1 (floats) to 1 (sinks)
let _spray = 0.5;           // 0-1, drops thrown up and air dragged down by the cursor
let _ventAmount = 0;        // 0-1

const WAVE_SPEED = 0.45;            // screen heights per second
const FOAM = 1;                     // how much splashing water turns white
const COLUMNS_PER_HEIGHT = 216;
const SPRAY_SIDE = 64;              // drops = side * side
const BUBBLE_SIDE = 32;             // bubbles = side * side
const BUBBLES_LAST = 40;            // seconds after a dive until all of them are surely gone
const LEVEL_WITHOUT_WATER = 1.05;
const WAVE_MAX_STEP = 0.0042;       // seconds; keeps the wave equation stable
let _levelNow = _waterLevel;        // eases towards _waterLevel
let _waterTime = 0;
let _waterGL = null;
let _surface = null;
let _drops = null;          // x (0-1), y, velocity in heights per second; y < -1 = unused
let _impact = null;         // push of landing drops, per column
let _blobs = null;          // drops drawn as soft discs
let _bubbles = null;        // like _drops; null while there are none
let _bubbleFade = 1;        // 1 = fully there; the last ones vanish once the slider is at zero
let _bubbleAge = 0;         // seconds since the cursor last let go of a bubble
let _bubbleNext = 0;        // number of the next bubble to use
let _air = 0;               // bubbles the cursor still drags along
let _rising = null;         // like _bubbles, but from the ground
let _risingFade = 1;
let _risingAge = 0;
let _risingNext = 0;
let _vents = [];            // open vents: x, width, seconds left and in all, bubbles per second, bubbles due
let _ventDue = 0;           // seconds until the next one opens
let _calm = null;           // stands in for the surface while there is no water: flat, just above the screen
let _diver = null;          // where the cursor was: x (0-1), y, time in seconds

function waterPropertyListener(name, val) {
    switch (name) {
        case 'waterMode': _waterMode = val; if (val) { _levelNow = _waterLevel; _surface = _drops = _bubbles = _rising = null; _air = _ventDue = 0; _vents = []; } break;
        case 'waterLevel': _waterLevel = val / 100; break;
        case 'waveHeight': _waveHeight = val / 100; break;
        case 'spray': _spray = val / 100; break;
        case 'vents': _ventAmount = val / 100; _ventDue = Math.min(_ventDue, _vents.length ? ventPause() : 0.2); break;     // shows at once what it does
        case 'inkWeight': _inkWeight = val / 100; break;
    }
}

// Seconds from one burst out of the ground to the next, on average
function ventPause() { return 11 * Math.pow(0.12, _ventAmount); }

// Reads the columns with a smooth (quadratic B-spline) filter: x = height, y = vertical speed.
const SURFACE_LOOKUP = `
    uniform sampler2D uSurface;
    uniform float columns, level;
    vec2 surfaceAt (float x) {
        float p = x * columns, i = floor(p), f = p - i;
        vec2 a = texture2D(uSurface, vec2((i - 0.5) / columns, 0.5)).xy;
        vec2 b = texture2D(uSurface, vec2((i + 0.5) / columns, 0.5)).xy;
        vec2 c = texture2D(uSurface, vec2((i + 1.5) / columns, 0.5)).xy;
        return a * 0.5 * (1.0 - f) * (1.0 - f) + b * (0.5 + f - f * f) + c * 0.5 * f * f;
    }
`;
const WATER_HEAD = `
    precision highp float;
    precision highp sampler2D;
    varying vec2 vUv;
`;

const WAVE_SHADER = WATER_HEAD + `
    uniform sampler2D uSurface, uVelocity, uImpact;
    uniform float columns, level, dt, time, wind, texelY, landing;
    void main () {
        float dx = 1.0 / columns;
        vec2 s = texture2D(uSurface, vUv).xy;
        float l = texture2D(uSurface, vUv - vec2(dx, 0.0)).x, r = texture2D(uSurface, vUv + vec2(dx, 0.0)).x;
        float lv = texture2D(uSurface, vUv - vec2(dx, 0.0)).y, rv = texture2D(uSurface, vUv + vec2(dx, 0.0)).y;
        float n = ${COLUMNS_PER_HEIGHT}.0, x = vUv.x * columns / n;

        // speed of the fluid just below the waterline
        float u = 0.5 * (texture2D(uVelocity, vec2(vUv.x, level + s.x - 0.012)).y
                       + texture2D(uVelocity, vec2(vUv.x, level + s.x - 0.035)).y) * texelY;

        float push = ${(WAVE_SPEED * WAVE_SPEED).toFixed(4)} * n * n * (l - 2.0 * s.x + r) - 1.2 * s.x;
        push += (clamp(u, -3.0, 3.0) - s.y) * 2.2;                  // follow the fluid
        push += n * n * 0.00035 * (lv - 2.0 * s.y + rv);            // surface tension calms ripples
        float gust = 0.6 + 0.4 * sin(time * 0.23);                  // wind raising the swell
        push += wind * gust * (sin(6.0 * x - 2.81 * time) + 0.8 * sin(10.5 * x - 4.79 * time + 1.7) + 0.6 * sin(19.0 * x + 8.60 * time));

        s.y += push * dt + landing * clamp(texture2D(uImpact, vUv).r, -0.12, 0.12);
        s.x += s.y * dt;
        gl_FragColor = vec4(clamp(s.x, -0.2, 0.2), clamp(s.y, -2.0, 2.0), 0.0, 1.0);
    }
`;
const WATER_VELOCITY_SHADER = WATER_HEAD + `
    uniform sampler2D uVelocity, uDye;
    uniform float dt, texelY, weight;
    ${SURFACE_LOOKUP}
    void main () {
        vec2 v = texture2D(uVelocity, vUv).xy, s = surfaceAt(vUv.x);
        float depth = level + s.x - vUv.y;
        if (depth > 0.0) {
            v.y = mix(v.y, s.y / texelY, exp(-depth * 9.0) * min(1.0, dt * 12.0));
            vec3 ink = texture2D(uDye, vUv).rgb;
            v.y -= weight * min(max(ink.r, max(ink.g, ink.b)), 1.5) * 0.9 / texelY * dt;
        } else v *= exp(-dt * 14.0 * smoothstep(0.0, 0.03, -depth));
        gl_FragColor = vec4(v, 0.0, 1.0);
    }
`;
const WATER_INK_SHADER = WATER_HEAD + `
    uniform sampler2D uDye;
    uniform float dt, foam;
    ${SURFACE_LOOKUP}
    void main () {
        vec4 ink = texture2D(uDye, vUv);
        vec2 s = surfaceAt(vUv.x);
        float depth = level + s.x - vUv.y;
        ink *= exp(-dt * 16.0 * smoothstep(0.0, 0.012, -depth));
        if (depth > 0.0) ink.rgb += vec3(0.85, 0.95, 1.0) * foam * 3.5 * dt * smoothstep(0.10, 0.45, abs(s.y)) * exp(-depth * 55.0);
        gl_FragColor = ink;
    }
`;

// ----- spray -----
const DROP_STEP_SHADER = WATER_HEAD + `
    uniform sampler2D uDrops, uVelocity;
    uniform float dt, time, aspect, texelY, spray, gale;
    ${SURFACE_LOOKUP}
    float hash (vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main () {
        vec4 p = texture2D(uDrops, vUv);        // x, y, velocity
        if (p.y > -1.0) {
            p.w -= 2.3 * dt;
            p.z += (gale - p.z) * 0.6 * dt;
            p.x += p.z / aspect * dt;
            p.y += p.w * dt;
            if (p.x < 0.0 || p.x > 1.0) p.y = -10.0;
            else if (p.w < 0.0 && p.y < level + surfaceAt(p.x).x - 0.004) p.y = -5.0;     // landed: counts for one step
        } else {
            vec2 seed = vUv + fract(time * vec2(0.731, 0.417));
            float x = hash(seed);
            vec2 s = surfaceAt(x);
            vec2 u = texture2D(uVelocity, vec2(x, level + s.x - 0.015)).xy * texelY;
            float force = min(max(s.y, u.y * 0.8), 1.6);
            p = vec4(x, -10.0, 0.0, 0.0);
            if (force > 0.26 && hash(seed + 3.1) < dt * spray * 45.0 * (force - 0.26)) {
                float speed = 0.12 + force * (0.45 + 0.75 * hash(seed + 7.7));
                p = vec4(x, level + s.x + 0.002, (hash(seed + 5.3) - 0.5) * speed * 0.9 + clamp(u.x, -1.0, 1.0) * 0.5, speed);
            }
        }
        gl_FragColor = p;
    }
`;
const LANDING_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute vec2 aDrop;
    uniform sampler2D uDrops;
    varying float vPush;
    void main () {
        vec4 p = texture2D(uDrops, aDrop);
        bool landed = p.y < -4.0 && p.y > -6.0;
        vPush = max(p.w, -1.5) * 0.02;
        gl_Position = landed ? vec4(p.x * 2.0 - 1.0, 0.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = 9.0;
    }
`;
const LANDING_FRAGMENT = `
    precision highp float;
    varying float vPush;
    // Dent in the middle, raised sides: the water is pushed aside, not removed
    void main () { gl_FragColor = vec4(abs(gl_PointCoord.x - 0.5) < 0.167 ? vPush : -0.5 * vPush, 0.0, 0.0, 1.0); }
`;
const BLOB_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute vec2 aDrop;
    uniform sampler2D uDrops;
    uniform float height;
    varying vec3 vShape;        // direction of flight, stretch
    void main () {
        vec4 p = texture2D(uDrops, aDrop);
        float pick = fract(sin(dot(aDrop, vec2(269.5, 183.3))) * 43758.5453), speed = length(p.zw);
        float radius = 0.0028 + 0.0110 * pick * pick * pick * pick;
        vShape = vec3(p.zw / max(speed, 0.001), 1.0 + min(speed, 1.6) * 0.8);
        gl_Position = p.y > -1.0 ? vec4(p.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = max(2.5, radius * 2.0 * height * vShape.z);
    }
`;
const BLOB_FRAGMENT = `
    precision highp float;
    varying vec3 vShape;
    void main () {
        vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
        q = vec2(dot(q, vShape.xy), dot(q, vec2(-vShape.y, vShape.x)) * vShape.z);
        float f = max(0.0, 1.0 - dot(q, q));
        gl_FragColor = vec4(f * f * 1.15, 0.0, 0.0, 1.0);
    }
`;

// ----- air bubbles -----
// Size of a bubble as a share of the screen height; many small ones, few big ones.
const BUBBLE_SIZE = `
    uniform float swell;        // bubbles from the ground are a bit larger
    float bubbleSize (vec2 id) {
        float pick = 0.7 * fract(sin(dot(id, vec2(269.5, 183.3))) * 43758.5453);     // up to 1.0 they looked too big
        return (0.0024 + 0.0130 * pick * pick * pick) * swell;
    }
`;
const BUBBLE_STEP_SHADER = WATER_HEAD + `
    uniform sampler2D uDrops, uVelocity;
    uniform float dt, time, aspect, texelY, first, count;        // numbers of the bubbles let go in this step
    uniform vec2 from, to, pull;            // way of the cursor in this step, and its speed
    ${SURFACE_LOOKUP}
    ${BUBBLE_SIZE}
    float hash (vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main () {
        vec4 p = texture2D(uDrops, vUv);        // x, y, velocity
        float size = bubbleSize(vUv);
        if (p.y > -1.0) {
            float own = hash(vUv);
            vec2 flow = texture2D(uVelocity, p.xy).xy * texelY;
            flow.y += 0.07 + 24.0 * size;       // big bubbles climb faster
            flow.x += sin(time * (5.0 + 5.0 * own) + own * 40.0) * (0.015 + 4.0 * size);
            p.zw += (flow - p.zw) * (1.0 - exp(-dt * 3.5));
            p.x += p.z / aspect * dt;
            p.y = max(p.y + p.w * dt, size);
            if (p.x < 0.0 || p.x > 1.0) p.y = -10.0;
            else if (p.y > level + surfaceAt(p.x).x - size) p = vec4(p.x, -5.0, 0.0, 30.0 * size);     // burst: counts for one step
        } else {
            p = vec4(0.0, -10.0, 0.0, 0.0);
            vec2 seed = vUv + fract(time * vec2(0.731, 0.417));
            float side = ${BUBBLE_SIDE}.0, number = floor(vUv.y * side) * side + floor(vUv.x * side);
            if (mod(number - first + side * side, side * side) < count) {
                float turn = 6.2832 * hash(seed + 3.1), away = hash(seed + 5.3);
                vec2 spread = vec2(cos(turn), sin(turn)) * away;
                p.xy = mix(from, to, hash(seed + 7.7)) + spread * 0.022 / vec2(aspect, 1.0);
                p.y = clamp(p.y, size, level + surfaceAt(p.x).x - size - 0.012);
                p.zw = pull * (0.15 + 0.45 * hash(seed + 9.1)) + spread * 0.12;
            }
        }
        gl_FragColor = p;
    }
`;
const BUBBLE_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute vec2 aDrop;
    uniform sampler2D uDrops;
    uniform float height, aspect;
    varying vec4 vPlace;        // centre, radius across and up
    ${BUBBLE_SIZE}
    void main () {
        vec4 p = texture2D(uDrops, aDrop);
        float radius = max(bubbleSize(aDrop), 1.5 / height);
        vPlace = vec4(p.xy, radius / aspect, radius);
        gl_Position = p.y > -1.0 ? vec4(p.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = radius * 2.0 * height + 1.0;
    }
`;
const BUBBLE_FRAGMENT = `
    precision highp float;
    precision highp sampler2D;
    uniform sampler2D uDye;
    uniform float height, light, level, fade;
    uniform vec3 shallow;
    varying vec4 vPlace;
    void main () {
        vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
        q.y *= 1.0 + min(0.25, vPlace.w * 25.0);                                // big bubbles are flatter
        float r = length(q), soft = 1.5 / (vPlace.w * height);
        float cover = 1.0 - smoothstep(1.0 - soft, 1.0, r);
        if (cover <= 0.0) discard;
        float sun = (0.35 + 0.65 * light) * (0.45 + 0.55 * exp(-max(level - vPlace.y, 0.0) * 1.7));
        vec3 ink = texture2D(uDye, vPlace.xy - q * vPlace.zw * 2.5).rgb;        // air bends the light: ink stands upside down
        float rim = smoothstep(0.45, 1.0, r);
        vec3 color = (shallow * 0.8 + 0.35) * rim * (0.55 + 0.45 * q.y) * sun + ink * 0.35 * (1.0 - rim);
        color += smoothstep(0.42, 0.10, length(q - vec2(-0.36, 0.42))) * 0.9 * sun;
        color += smoothstep(0.30, 0.10, length(q - vec2(0.34, -0.46))) * 0.25 * sun;
        gl_FragColor = vec4(color, 0.12 + 0.30 * rim) * cover * fade;
    }
`;

// Bubbles from the ground drag the water along
const LIFT_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute vec2 aDrop;
    uniform sampler2D uDrops;
    uniform float height;
    ${BUBBLE_SIZE}
    void main () {
        vec4 p = texture2D(uDrops, aDrop);
        gl_Position = p.y > -1.0 ? vec4(p.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = (0.012 + 3.0 * bubbleSize(aDrop)) * 2.0 * height;
    }
`;
const LIFT_FRAGMENT = `
    precision highp float;
    uniform float push;
    void main () { float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(0.0, push * exp(-4.0 * r * r) * smoothstep(1.0, 0.8, r), 0.0, 0.0); }
`;

// ----- picture -----
// Fine ripples on top of the calculated waves, stronger where the water moves
const RIPPLES = `
    float hash (vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise (vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
    }
    float ripples (float x, float speed) {
        float a = x * aspect;
        return (noise(vec2(a * 34.0 - time * 1.1, time * 0.7)) + noise(vec2(a * 71.0 + time * 1.6, time)) - 1.0) * (0.0012 + min(abs(speed), 0.6) * 0.012);
    }
`;

// The top of the water is seen at a shallow angle behind the front edge: 0 at the front edge, 1 at the far one.
const TOP_DEPTH = 0.055;            // its height on the screen
const WATER_TOP = `
    float slant (float q) { return vUv.x + q * 0.05 * min(1.0, (1.0 - vUv.x) * 6.0); }      // straight at the right side, where the columns end
    float towardsFarEdge () {
        float rise = vUv.y - level, q = 0.0;
        for (int i = 0; i < 4; i++) q = clamp((rise - surfaceAt(slant(q)).x * (1.0 - 0.45 * q)) / ${TOP_DEPTH}, 0.0, 1.2);
        return q;
    }
    float farEdge (float q) { return clamp((1.0 - q) * ${TOP_DEPTH} / texelY + 0.5, 0.0, 1.0); }      // 1 on the water, 0 behind it
`;

// How much a dark background is lit up by the ink in front of it, 0-0.75. Also used by shadeBackground().
const INK_LIGHT = `
    uniform sampler2D uGlow;
    uniform float gain;
    float inkLight () { return gain > 0.0 ? 0.75 * (1.0 - exp(-gain * max(texture2D(uGlow, vUv).r, 0.0))) : 0.0; }     // stays below full brightness, so no hard bright disc
    float grain () { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }     // hides steps in the soft falloff
`;
// Two background pictures: one above the water, one below. They move with the water level: the bottom of
// the upper one and the top of the lower one always meet at the far edge of the water, and its waves cut
// them apart. Where a wave reaches past the end of a picture, the picture goes on mirrored.
const LAYERS_SHADER = WATER_HEAD + `
    uniform sampler2D uAbove, uBelow, uAboveNight, uBelowNight;
    uniform float aspect, time, texelY, night, brightness;
    ${SURFACE_LOOKUP}
    ${RIPPLES}
    ${WATER_TOP}
    ${INK_LIGHT}
    void main () {
        vec2 s = surfaceAt(vUv.x);
        float depth = level + s.x + ripples(vUv.x, s.y) - vUv.y;
        float y = level + ${TOP_DEPTH} - vUv.y;         // downwards from where the pictures meet
        vec2 a = vec2(vUv.x, 1.0 + y), b = vec2(vUv.x, y / ${1 + TOP_DEPTH});
        // The night is a little darker than its pictures, so that ink has something to light up.
        // The picture brightness leaves the night sky alone.
        float unlit = 1.0 - inkLight(), dusk = 1.0 - 0.3 * night;
        float dimmed = 1.0 - (1.0 - dusk * brightness) * unlit, starlit = 1.0 - (1.0 - dusk) * unlit;
        vec3 above = mix(texture2D(uAbove, a).rgb * dimmed, texture2D(uAboveNight, a).rgb * starlit, night);
        vec3 below = mix(texture2D(uBelow, b).rgb, texture2D(uBelowNight, b).rgb, night) * dimmed;
        gl_FragColor = vec4(grain() + mix(above, below, max(clamp(depth / texelY + 0.5, 0.0, 1.0), farEdge(towardsFarEdge()))), 1.0);
    }
`;
const WATER_DISPLAY_SHADER = WATER_HEAD + `
    uniform sampler2D uDye, uBlobs;
    uniform float light, texelY, aspect, time, gale;
    uniform float dim;                  // brightness of the spray; the rest of the water keeps its own light
    uniform float layered;              // 1 = pictures above and below: clear water in front of the lower one
    uniform vec3 shallow, deep;
    ${SURFACE_LOOKUP}
    float bend (float x, float d) {     // curvature: crests focus the light, troughs spread it
        float e = (4.0 + d * 16.0) / columns, k = e * columns / ${COLUMNS_PER_HEIGHT}.0;
        return (surfaceAt(x - e).x - 2.0 * surfaceAt(x).x + surfaceAt(x + e).x) / (k * k);
    }
    ${RIPPLES}
    // Liquid shape: water where the value is above one half. Body and drops add up.
    float liquid (vec2 p) {
        vec2 s = surfaceAt(p.x);
        return clamp(0.5 + (level + s.x + ripples(p.x, s.y) - p.y) * 45.0, 0.0, 1.0) + texture2D(uBlobs, p).r;
    }

    // The water seen through the front pane, with rounded, shiny edges.
    vec4 front (vec2 s, float depth) {
        float value = liquid(vUv), e = 1.5 * texelY;
        vec2 g = vec2(liquid(vUv + vec2(e / aspect, 0.0)) - liquid(vUv - vec2(e / aspect, 0.0)),
                      liquid(vUv + vec2(0.0, e)) - liquid(vUv - vec2(0.0, e))) / (2.0 * e);
        float slope = length(g), cover = clamp((value - 0.5) / max(slope * texelY, 0.0001) + 0.5, 0.0, 1.0);
        if (cover <= 0.0) return vec4(0.0);
        float thick = smoothstep(0.45, 1.0, value), d = max(depth, 0.0);
        vec2 outward = -g / max(slope, 0.0001);
        vec3 n = normalize(vec3(-g * 0.018, 1.0));
        float air = smoothstep(0.004, 0.012, -depth);                       // spray: clearer than the deep water
        // the edge only catches the light in places, and wherever the water is moving
        float catching = 0.12 + 0.75 * smoothstep(0.45, 0.85, noise(vec2(vUv.x * aspect * 5.0 - time * 0.35, time * 0.22))) + min(1.0, abs(s.y) * 2.5);
        catching = mix(min(catching, 1.3), 1.3, air);

        // follow the slanted ray back to where it entered the water
        float focus = -d * 0.9 * bend(vUv.x + d * 0.30 / aspect, d); focus /= 1.0 + abs(focus);
        float beam = 1.0 + focus * (focus > 0.0 ? 2.2 : 0.85), reach = exp(-d * 1.7);
        float body = mix(mix(0.42, 0.78, 1.0 - exp(-d * 2.2)) * (1.0 - 0.65 * layered), 0.30, air);
        vec3 ink = texture2D(uDye, vUv - outward * (1.0 - thick) * 0.012).rgb;

        vec3 color = mix(shallow, deep, 1.0 - exp(-d * 2.6)) * body * (0.7 + 0.3 * light);
        color += (shallow + 0.12) * light * reach * beam * 0.42;            // beams in the water
        float shine = pow(max(dot(n, normalize(vec3(-0.45, 0.8, 0.5))), 0.0), 18.0);
        float rim = pow(1.0 - n.z, 1.5) * 1.4;
        float line = max(air, 1.0 - smoothstep(0.0007, 0.0021, d));         // a thin line on the water, full shine on the drops
        color += ((shallow * 0.5 + 0.5) * (shine * (0.35 + 0.65 * light) + rim * 0.55) * catching + (shallow * 0.6 + 0.4) * 0.12) * line;
        color *= mix(1.0, dim, air);
        color += ink * (0.30 + light * reach * beam * 0.55);                // beams on the ink
        return vec4(color, body) * cover;
    }

    ${WATER_TOP}
    vec4 top () {
        float q = towardsFarEdge();
        if (q >= 1.1) return vec4(0.0);
        float x = slant(q), e = 2.0 / columns;
        vec2 s = surfaceAt(x);
        float tilt = clamp((surfaceAt(x + e).x - surfaceAt(x - e).x) / (2.0 * e * columns / ${COLUMNS_PER_HEIGHT}.0), -0.35, 0.35);
        float a = (vUv.x - 0.5) * aspect * (1.0 + q * 0.35), chop = 0.35 + min(1.0, abs(s.y) * 2.5 + abs(gale) * 0.5) * 0.65;
        float ripple = noise(vec2(a * 20.0 + time * 0.5, q * 5.0 - time * 0.8)) + noise(vec2(a * 46.0 - time * 0.9, q * 10.0 + time * 0.6)) - 1.0;
        ripple *= chop;
        vec3 sky = mix(shallow, vec3(0.62, 0.82, 0.90), 0.55) * (0.35 + 0.65 * light);
        vec3 color = mix(shallow * 0.75, sky, clamp(0.12 + 0.45 * q + tilt * 0.7 + ripple * 0.55, 0.0, 1.0));
        float cover = mix(0.85 * (1.0 - smoothstep(0.70, 1.0, q)), 0.38 * farEdge(q), layered);       // the lower picture shows through
        color += vec3(0.85, 0.97, 1.0) * (1.0 + layered) * light * smoothstep(0.34, 0.60, ripple + tilt * 0.4);      // glints
        color += texture2D(uDye, vec2(vUv.x, level + surfaceAt(vUv.x).x - 0.012)).rgb * 0.45 * (1.0 - q);  // foam and ink shine through
        return vec4(color, 1.0) * cover;
    }
    void main () {
        vec2 s = surfaceAt(vUv.x);
        vec4 f = front(s, level + s.x - vUv.y);
        float solid = clamp(liquid(vUv) * 45.0 - 22.0, 0.0, 1.0);
        gl_FragColor = solid >= 1.0 ? f : f + top() * (1.0 - solid);
    }
`;

function buildWater() {
    const program = (source, vertex) => new Program(vertex ? compileShader(gl.VERTEX_SHADER, vertex) : baseVertexShader, compileShader(gl.FRAGMENT_SHADER, source));
    const landing = program(LANDING_FRAGMENT, LANDING_VERTEX), blob = program(BLOB_FRAGMENT, BLOB_VERTEX), bubble = program(BUBBLE_FRAGMENT, BUBBLE_VERTEX), lift = program(LIFT_FRAGMENT, LIFT_VERTEX);
    // One point per drop or bubble. Separate vertex arrays keep blit()'s quad bound on the default one.
    const spots = (side) => {
        const list = [], buffer = gl.createBuffer();
        for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) list.push((x + 0.5) / side, (y + 0.5) / side);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
        return buffer;
    };
    const drops = spots(SPRAY_SIDE), bubbles = spots(BUBBLE_SIDE);
    const points = (prog, buffer) => {
        const vao = gl.createVertexArray(), at = gl.getAttribLocation(prog.program, 'aDrop');
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        return vao;
    };
    return {
        wave: program(WAVE_SHADER), velocity: program(WATER_VELOCITY_SHADER),
        ink: program(WATER_INK_SHADER), display: program(WATER_DISPLAY_SHADER), layers: program(LAYERS_SHADER),
        drops: program(DROP_STEP_SHADER), landing, blob, landingPoints: points(landing, drops), blobPoints: points(blob, drops),
        bubbles: program(BUBBLE_STEP_SHADER), bubble, burstPoints: points(landing, bubbles), bubblePoints: points(bubble, bubbles), lift, liftPoints: points(lift, bubbles)
    };
}
// A texture for side * side drops or bubbles, all unused.
function createDrops(side) {
    const drops = createDoubleFBO(side, side, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
    gl.clearColor(0, -10, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, drops.read.fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
    return drops;
}
function waterProgramsReady() {
    if (!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)) return false;
    if (!_waterGL) _waterGL = buildWater();
    return true;
}
function waterReady() {
    if (!_waterMode || !waterProgramsReady()) return false;
    const columns = Math.max(64, Math.round(COLUMNS_PER_HEIGHT * canvas.width / canvas.height));
    if (!_surface || _surface.width !== columns) {
        _surface = createDoubleFBO(columns, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
        _impact = createFBO(columns, 1, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);
    }
    if (!_drops) _drops = createDrops(SPRAY_SIDE);
    const bw = Math.ceil(canvas.width / 2), bh = Math.ceil(canvas.height / 2);
    if (!_blobs || _blobs.width !== bw || _blobs.height !== bh)
        _blobs = createFBO(bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    return true;
}
function useWater(program, textures, values) {
    program.bind();
    Object.keys(textures).forEach((k, i) => gl.uniform1i(program.uniforms[k], textures[k].attach(i)));
    Object.keys(values).forEach((k) => gl.uniform1f(program.uniforms[k], values[k]));
}

// Side wind from the Environment settings, in heights per second.
function galeForce() { return _wind / 100; }

function clearTarget(target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.width, target.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
}

// Adds the drops to the target that is bound.
function addDrops(program, points, drops, values) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    useWater(program, { uDrops: drops.read }, values);
    drawPoints(points, drops);
}
function drawPoints(points, drops) {
    gl.bindVertexArray(points);
    gl.drawArrays(gl.POINTS, 0, drops.width * drops.height);
    gl.bindVertexArray(null);
}

// The faster the cursor dives through the surface, the more air it takes along.
// It loses that air on its way, most of it at once.
function stepBubbles(dt) {
    const before = _diver, now = performance.now() / 1000, aspect = canvas.width / canvas.height;
    const at = _diver = { x: _blackHoleCursorX, y: _blackHoleCursorY, time: now };
    let released = 0, pullX = 0, pullY = 0;
    if (before && at.y < _levelNow && _cursorBehavior !== 3) {
        const seconds = Math.max(now - before.time, 0.004);
        const vx = (at.x - before.x) * aspect / seconds, vy = (at.y - before.y) / seconds;
        if (now - before.time < 0.25 && before.y >= _levelNow) _air = 364 * _spray * Math.min(1, Math.max(0, 0.3 * Math.abs(vx) - vy - 0.15) / 4);
        const speed = Math.hypot(vx, vy), limit = Math.min(1, 1.8 / Math.max(speed, 0.001));
        pullX = vx * limit;
        pullY = vy * limit;
        released = Math.min(_air, Math.floor(_air * (1 - Math.exp(-dt * 7)) + Math.random()));
        _air = _air < 1 ? 0 : _air - released;
    } else _air = 0;

    if (released > 0) {
        if (!_bubbles) _bubbles = createDrops(BUBBLE_SIDE);
        _bubbleAge = 0;
    }
    if (!_bubbles) return;
    _bubbleFade = _spray ? 1 : _bubbleFade - dt / 0.6;
    if ((_bubbleAge += dt) > BUBBLES_LAST || _bubbleFade <= 0) { _bubbles = null; return; }
    moveBubbles(_bubbles, dt, _bubbleNext, released, before, at, pullX, pullY);
    _bubbleNext = (_bubbleNext + Math.ceil(released)) % (BUBBLE_SIDE * BUBBLE_SIDE);
}

function swellOf(bubbles) { return bubbles === _rising ? 1.5 : 1; }

// Lets go of some new bubbles between two places and moves all of them.
function moveBubbles(bubbles, dt, first, count, from, to, pullX, pullY) {
    const program = _waterGL.bubbles, surface = _waterMode ? _surface.read : _calm;
    gl.viewport(0, 0, BUBBLE_SIDE, BUBBLE_SIDE);
    useWater(program, { uDrops: bubbles.read, uSurface: surface, uVelocity: velocity.read },
        { columns: surface.width, level: _waterMode ? _levelNow : LEVEL_WITHOUT_WATER, texelY: velocity.texelSizeY, dt, time: _waterTime % 1000, aspect: canvas.width / canvas.height, first, count, swell: swellOf(bubbles) });
    gl.uniform2f(program.uniforms.from, from.x, from.y);
    gl.uniform2f(program.uniforms.to, to.x, to.y);
    gl.uniform2f(program.uniforms.pull, pullX, pullY);
    blit(bubbles.write.fbo);
    bubbles.swap();
}

// Now and then a vent opens somewhere in the ground, gushes and runs dry.
function stepVents(dt) {
    if (_ventAmount && (_ventDue -= dt) <= 0) {
        const lasts = 0.9 + 2.2 * Math.random();
        _vents.push({ x: 0.05 + 0.9 * Math.random(), width: 0.004 + 0.014 * Math.random(), left: lasts, lasts, rate: (35 + 80 * _ventAmount) * (0.6 + 0.8 * Math.random()), due: 1 });
        _ventDue = (0.4 + 1.2 * Math.random()) * ventPause();
        if (!_rising) _rising = createDrops(BUBBLE_SIDE);
        _risingAge = 0;
    }
    if (!_rising) return;
    _risingFade = _ventAmount ? 1 : _risingFade - dt / 0.6;
    if ((_risingAge += dt) > BUBBLES_LAST || _risingFade <= 0) { _rising = null; _vents = []; return; }
    _vents.forEach((vent) => {
        vent.left -= dt;
        vent.due += vent.rate * dt * Math.min(1, 3 * vent.left / vent.lasts) * (0.6 + 0.4 * Math.sin(vent.left * 9));       // in gulps, then it dies down
    });
    _vents = _vents.filter((vent) => vent.left > 0);
    // One vent per step is enough, the others catch up in the next ones
    const vent = _vents.reduce((most, one) => !most || one.due > most.due ? one : most, null);
    const count = vent ? Math.floor(vent.due) : 0, x = vent ? vent.x : 0, wide = vent ? vent.width : 0;
    if (count) vent.due -= count;
    moveBubbles(_rising, dt, _risingNext, count, { x: x - wide, y: 0 }, { x: x + wide, y: 0 }, 0, 0.3);
    _risingNext = (_risingNext + count) % (BUBBLE_SIDE * BUBBLE_SIDE);

    gl.viewport(0, 0, velocity.width, velocity.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.read.fbo);
    addDrops(_waterGL.lift, _waterGL.liftPoints, _rising, { height: velocity.height, swell: swellOf(_rising), push: 0.5 * dt * velocity.height });
    gl.disable(gl.BLEND);
}

function stepVentsWithoutWater(dt) {
    if (!(_ventAmount || _rising) || !waterProgramsReady()) return;
    if (!_calm) {
        _calm = createFBO(2, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
        clearTarget(_calm);
    }
    gl.disable(gl.BLEND);
    _waterTime += dt;
    stepVents(dt);
}

function stepWater(dt) {
    if (dt <= 0) return;
    if (!waterReady()) return stepVentsWithoutWater(dt);
    gl.disable(gl.BLEND);
    _levelNow += (_waterLevel - _levelNow) * Math.min(1, dt * 3);
    const w = _waterGL, columns = _surface.width, level = _levelNow, texelY = velocity.texelSizeY;

    const steps = Math.ceil(dt / WAVE_MAX_STEP);
    gl.viewport(0, 0, columns, 1);
    for (let i = 0; i < steps; i++) {
        _waterTime += dt / steps;
        useWater(w.wave, { uSurface: _surface.read, uVelocity: velocity.read, uImpact: _impact },
            { landing: i ? 0 : 1, columns, level, texelY, dt: dt / steps, time: _waterTime, wind: _waveHeight * 0.32 });
        blit(_surface.write.fbo);
        _surface.swap();
    }

    gl.viewport(0, 0, SPRAY_SIDE, SPRAY_SIDE);
    useWater(w.drops, { uDrops: _drops.read, uSurface: _surface.read, uVelocity: velocity.read },
        { columns, level, texelY, dt, time: _waterTime % 1000, aspect: canvas.width / canvas.height, spray: _spray, gale: galeForce() });
    blit(_drops.write.fbo);
    _drops.swap();
    stepBubbles(dt);
    stepVents(dt);
    clearTarget(_impact);
    addDrops(w.landing, w.landingPoints, _drops, {});
    [_bubbles, _rising].forEach((bubbles) => bubbles && addDrops(w.landing, w.burstPoints, bubbles, {}));
    gl.disable(gl.BLEND);

    gl.viewport(0, 0, velocity.width, velocity.height);
    useWater(w.velocity, { uVelocity: velocity.read, uSurface: _surface.read, uDye: dye.read },
        { columns, level, texelY, dt, weight: _inkWeight });
    blit(velocity.write.fbo);
    velocity.swap();

    [dye, ghostInk].forEach((layer, i) => {
        if (!layer) return;
        gl.viewport(0, 0, layer.width, layer.height);
        useWater(w.ink, { uDye: layer.read, uSurface: _surface.read }, { columns, level, dt, foam: i ? 0 : FOAM });
        blit(layer.write.fbo);
        layer.swap();
    });
}

// Draws the pictures above and below the water.
// glow = blurred ink that lights the pictures up, or null; gain = how strongly.
function drawLayers(layers, night, brightness, glow, gain, width, height) {
    const program = _waterGL.layers;
    useWater(program, { uAbove: layers.above, uBelow: layers.below, uAboveNight: layers.aboveNight || layers.above, uBelowNight: layers.belowNight || layers.below, uSurface: _surface.read, uGlow: glow || layers.above },
        { columns: _surface.width, level: _levelNow, texelY: 1 / height, aspect: width / height, time: _waterTime % 1000, night, brightness, gain: glow ? gain : 0 });
    gl.viewport(0, 0, width, height);
    blit(null);
}

// ink: the texture that was just drawn. layered: whether drawLayers() has drawn pictures behind the water.
function drawWater(ink, width, height, layered, night, brightness) {
    const wet = waterReady();
    if (!wet && !_rising) return;
    const w = _waterGL, base = getCurrentPalette()[0];      // the water takes on the first ink
    const top = HSVtoRGB(base.h, Math.min(base.s, 0.85), 0.42), low = HSVtoRGB(base.h, Math.min(base.s, 0.9), 0.09);
    const light = 0.1 + 0.6 * _bgBrightness / 100;      // the sun in the water follows Daylight; moonlight is left at night
    const lamp = 1 - 0.7 * night;                       // the water darkens along with the pictures
    [top, low].forEach((color) => { color.r *= lamp; color.g *= lamp; color.b *= lamp; });
    if (wet) {
        clearTarget(_blobs);
        addDrops(w.blob, w.blobPoints, _drops, { height: _blobs.height });
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.viewport(0, 0, width, height);
        useWater(w.display, { uDye: ink, uSurface: _surface.read, uBlobs: _blobs },
            { columns: _surface.width, level: _levelNow, light, texelY: 1 / height, aspect: width / height, time: _waterTime % 1000, gale: galeForce(), layered: layered ? 1 : 0, dim: brightness });
        gl.uniform3f(w.display.uniforms.shallow, top.r, top.g, top.b);
        gl.uniform3f(w.display.uniforms.deep, low.r, low.g, low.b);
        blit(null);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    [wet && _bubbles, _rising].forEach((bubbles) => {
        if (!bubbles) return;
        useWater(w.bubble, { uDrops: bubbles.read, uDye: ink }, { height, aspect: width / height, light, level: wet ? _levelNow : LEVEL_WITHOUT_WATER, swell: swellOf(bubbles), fade: bubbles === _rising ? _risingFade : _bubbleFade });
        gl.uniform3f(w.bubble.uniforms.shallow, top.r, top.g, top.b);
        drawPoints(w.bubblePoints, bubbles);
    });
}
