/*
 * Mist and swamp gas for the fluid simulation.
 *
 * The mist is a density of its own that rides the same flow as the ink. Cursor, ghosts and
 * black holes swirl it, tear holes into it, and it slowly closes them again. It is lit by
 * Daylight and by the ink close to it. Its banks wear the three colors of the palette, and the
 * flow stirs those colors along with the mist. Each gas bubble has one of the three as well.
 *
 * Gas bubbles come up from the depth, towards the viewer: tiny and dim at first, then larger,
 * clearer and more wobbly. The closer they are, the more the flow carries them and the more they
 * stir it. Most are small, and many come in little groups. At the surface, or as soon as a strong current hits them close to it, they burst
 * into ordinary ink. They live on the GPU, in a texture with one column per bubble.
 *
 * Gas released by a click rises at the cursor and grows three times as fast.
 *
 * Loaded before script.js, which calls stepSwamp() before each solver step and drawMist()
 * and drawGas() while drawing. Lengths are fractions of the screen height.
 */
'use strict';

let _mistAmount = 0;        // 0-1
let _gasAmount = 0;         // 0-1

const GAS_COUNT = 1280;             // most bubbles at a time
const GAS_GROUPS = 8;               // most groups that can set off in one step
const GAS_START = 0.28;             // way up at which a bubble sets off; any deeper it would be too small and dim to be seen
const GAS_LASTS = 14;               // seconds after the last bubble until all of them are surely gone
const MIST_ROWS = 400;
let _swampGL = null;
let _swampTime = Math.random() * 3000;     // different banks at every start
let _mist = null;           // density, place in the palette (0-1); null while there is none
let _swampColors = null;    // the palette as mist and bubbles wear it: 9 numbers
let _gas = null;            // row 0: x (0-1), y, velocity   row 1: size at the surface, way up (0 = deep, 1 = surface, below GAS_START = not there yet), seed, 1 = bursts in this step, 0.25 = from a click, grows faster
let _gasNext = 0;           // number of the next bubble to use
let _gasDue = 0;            // seconds until it sets off
let _gasFade = 1;           // 1 = fully there; the last ones vanish once the slider is at zero
let _gasLeaving = false;    // true while they do
let _gasClicked = null;     // bubbles a click releases in the next step: x (0-1), y, how many
let _gasHeld = 0;           // seconds until the next one while the button is held
let _gasIdle = 0;           // seconds since the last one did

function swampPropertyListener(name, val) {
    switch (name) {
        case 'mist': _mistAmount = val / 100; break;
        case 'swampGas':
            _gasDue = _gasIdle < 1 ? Math.min(_gasDue, gasGap(val / 100)) : 0;      // shows at once what it does
            if (val) _gasLeaving = false;
            else if (_gasAmount) _gasLeaving = true;
            _gasAmount = val / 100;
            break;
    }
}

// Seconds from one bubble to the next, on average: 8 at the lowest setting, 100 bubbles per second at the highest
function gasGap(amount) { return 8 * Math.pow(800, -Math.pow(amount, 1.4)); }

function releaseGas(x, y, count) {
    _gasClicked = { x, y, count };
    _gasHeld = 0.4;
}
function holdGas(dt, x, y) {
    if ((_gasHeld -= dt) > 0) return;
    releaseGas(x, y, 2);
    _gasHeld = 0.15;
}

const SWAMP_HEAD = `
    precision highp float;
    precision highp sampler2D;
    float hash (vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const MIST_NOISE = `
    float noise (vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float clouds (vec2 p) {
        float sum = 0.0, part = 0.5;
        for (int i = 0; i < 5; i++) { sum += part * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; part *= 0.5; }
        return sum;
    }
    // The mist as it settles when nothing disturbs it: banks that drift slowly, spread evenly over the screen
    float settled (vec2 uv, float aspect, float time) {
        vec2 p = vec2(uv.x * aspect * 3.0, uv.y * 4.6);
        vec2 bend = vec2(clouds(p + vec2(time * 0.021, 3.0)), clouds(p + vec2(9.0, -time * 0.017)));
        float bank = clouds(p + 2.6 * bend + vec2(-time * 0.028, time * 0.009));
        return 0.22 + 0.88 * smoothstep(0.32, 0.62, bank);
    }
    // Which color of the palette a bank has: 0 = first, 0.5 = second, 1 = third
    float tinted (vec2 uv, float aspect, float time) {
        vec2 p = vec2(uv.x * aspect, uv.y) * 1.7 + vec2(-time * 0.012, time * 0.007);
        return smoothstep(0.22, 0.78, 0.7 * noise(p + 40.0) + 0.3 * noise(p * 2.7 + 11.0));
    }
`;
const MIST_START_SHADER = SWAMP_HEAD + MIST_NOISE + `
    varying vec2 vUv;
    uniform float aspect, time;
    void main () { gl_FragColor = vec4(settled(vUv, aspect, time), tinted(vUv, aspect, time), 0.0, 1.0); }
`;
const MIST_STEP_SHADER = SWAMP_HEAD + MIST_NOISE + `
    varying vec2 vUv;
    uniform sampler2D uMist, uVelocity;
    uniform vec2 texel;             // of the velocity
    uniform float dt, aspect, time;
    void main () {
        vec2 flow = texture2D(uVelocity, vUv).xy * texel;
        // A breath of its own, so it never stands still. It turns without pressing anything together.
        vec2 p = vec2(vUv.x * aspect, vUv.y) * 2.2 + vec2(0.0, time * 0.03);
        float n = noise(p);
        vec2 breath = vec2(noise(p + vec2(0.0, 0.1)) - n, n - noise(p + vec2(0.1, 0.0))) * 0.22;
        float speed = length(flow * vec2(aspect, 1.0));
        flow *= min(1.0, 1.0 / max(speed, 0.001));              // the cursor is so fast that it would leave hard rings
        vec2 old = texture2D(uMist, vUv - dt * (flow + breath / vec2(aspect, 1.0))).rg;
        float mist = old.r, tint = old.g;
        float edge = min(min(vUv.x, 1.0 - vUv.x) * aspect, min(vUv.y, 1.0 - vUv.y));
        mist *= exp(-dt * 1.6 * smoothstep(0.12, 1.2, speed));                          // a strong current tears it open
        mist += (settled(vUv, aspect, time) - mist) * (1.0 - exp(-dt * (0.60 + 0.5 * smoothstep(0.16, 0.0, edge))));       // and it closes again, faster where new mist drifts in
        tint += (tinted(vUv, aspect, time) - tint) * (1.0 - exp(-dt * 0.25));
        gl_FragColor = vec4(mist, tint, 0.0, 1.0);
    }
`;
const MIST_SHADER = SWAMP_HEAD + `
    varying vec2 vUv;
    uniform sampler2D uMist;
    uniform float amount, day, aspect;
    uniform vec3 colors[3];
    ${INK_LIGHT}
    float mistAt (vec2 uv) { return texture2D(uMist, uv).r; }
    void main () {
        float mist = mistAt(vUv);
        // Light falls in from above: banks are bright on top and dark below
        float relief = 0.0;
        for (int i = 1; i <= 3; i++) relief += mist - mistAt(vUv + vec2(-0.010 / aspect, 0.022) * float(i));
        relief = clamp(relief * 0.55, -0.6, 0.9);
        float cover = 1.0 - exp(-2.1 * amount * mist);
        float lamp = inkLight();
        float tint = texture2D(uMist, vUv).g * 2.0;
        vec3 color = mix(mix(colors[0], colors[1], min(tint, 1.0)), colors[2], max(tint - 1.0, 0.0));
        vec3 light = color * (day * (0.75 + relief) + lamp * (0.75 + 0.6 * relief));
        gl_FragColor = vec4(light * cover + grain(), cover * 0.85);
    }
`;

// How large a bubble looks at a point of its way up
const GAS_VIEW = `
    float seen (float up) { return mix(0.18, 1.0, pow(max(up, 0.0), 1.6)); }
`;
const GAS_STEP_SHADER = SWAMP_HEAD + GAS_VIEW + `
    varying vec2 vUv;
    uniform sampler2D uGas, uVelocity;
    uniform vec2 texel;
    uniform float dt, aspect, time;
    uniform vec3 groups[${GAS_GROUPS}];           // bubbles that set off now: number of the first, how many, luck
    uniform vec4 clicked;                         // the same for a click: number of the first, how many, place
    void main () {
        vec4 way = texture2D(uGas, vec2(vUv.x, 0.25)), body = texture2D(uGas, vec2(vUv.x, 0.75));
        float number = floor(vUv.x * ${GAS_COUNT}.0);
        if (body.w > 0.5) way.y = -10.0, body.w = 0.0;          // has burst
        if (way.y > -1.0) {
            vec2 flow = texture2D(uVelocity, way.xy).xy * texel * vec2(aspect, 1.0);
            float speed = length(flow), up = max(body.y, 0.0), turn = time * (0.9 + body.z) + body.z * 40.0;
            flow *= up * up;                                    // the deep is calm
            flow += vec2(sin(turn), cos(turn * 0.77)) * 0.030 * seen(up);
            flow += (way.xy - 0.5) * vec2(aspect, 1.0) * 0.05 * up;         // what comes closer moves apart
            way.zw += (flow - way.zw) * (1.0 - exp(-dt * 2.5));
            way.xy += way.zw / vec2(aspect, 1.0) * dt;
            body.y = min(body.y + dt / (5.0 + 4.0 * body.z) * (body.w > 0.1 ? 3.0 : 1.0), 1.0);
            if (way.x < -0.1 || way.x > 1.1 || way.y < -0.1 || way.y > 1.1) way.y = -10.0;
            else if (body.y >= 1.0 || up > 0.45 && speed > 0.55) body.w = 1.0;
        }
        for (int i = 0; i < ${GAS_GROUPS}; i++) {
            float place = mod(number - groups[i].x + ${GAS_COUNT}.0, ${GAS_COUNT}.0);
            if (place < groups[i].y - 0.5 && !(way.y > -1.0)) {
                vec2 seed = vec2(groups[i].z * 91.7, number * 1.37), all = vec2(groups[i].z * 57.3, 8.1);
                float pick = hash(seed + 1.0), angle = 6.2832 * hash(seed + 2.0);
                body = vec4(0.0055 + 0.0205 * pick * pick * pick * pick, ${GAS_START}, hash(all + 3.0), 0.0);
                way = vec4(0.07 + 0.86 * hash(all + 4.0), 0.08 + 0.84 * hash(all + 5.0), 0.0, 0.0);
                if (place > 0.5) {                                  // the others follow the first: near it, a bit later, about as fast
                    body.x = 0.0055 + 0.0080 * pick * pick;
                    body.y -= 0.22 * hash(seed + 6.0);
                    body.z = fract(body.z + 0.14 * (hash(seed + 7.0) - 0.5) + 1.0);
                    way.xy += vec2(cos(angle) / aspect, sin(angle)) * (0.018 + 0.040 * hash(seed + 8.0));
                }
            }
        }
        float place = mod(number - clicked.x + ${GAS_COUNT}.0, ${GAS_COUNT}.0);
        if (place < clicked.y - 0.5 && !(way.y > -1.0)) {
            vec2 seed = vec2(fract(time * 0.37) * 91.7, number * 1.37);
            float pick = hash(seed + 1.0), angle = 6.2832 * hash(seed + 2.0);
            body = vec4(0.0110 + 0.0190 * pick * pick * pick, ${GAS_START} - 0.25 * hash(seed + 6.0) * min(place, 1.0), hash(seed + 7.0), 0.25);
            way = vec4(clicked.zw + vec2(cos(angle) / aspect, sin(angle)) * 0.07 * sqrt(hash(seed + 8.0)) * min(place, 1.0), 0.0, 0.0);
        }
        gl_FragColor = vUv.y < 0.5 ? way : body;
    }
`;
// One point per bubble, reach times as large as the bubble. bursting: 1 = only those that burst, 0 = only the others
const GAS_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute float aGas;
    uniform sampler2D uGas;
    uniform float height, reach, bursting;
    varying vec4 vPlace;            // centre, size, seed
    varying float vUp;              // way up
    ${GAS_VIEW}
    void main () {
        vec4 way = texture2D(uGas, vec2(aGas, 0.25)), body = texture2D(uGas, vec2(aGas, 0.75));
        float size = body.x * seen(body.y);
        vPlace = vec4(way.xy, size, body.z);
        vUp = max(body.y, 0.0);
        bool shown = way.y > -1.0 && body.y >= ${GAS_START} && (body.w > 0.5) == (bursting > 0.5);
        gl_Position = shown ? vec4(way.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = size * reach * 2.0 * height + 1.0;
    }
`;
const GAS_FLOW_FRAGMENT = SWAMP_HEAD + `
    varying vec4 vPlace;
    varying float vUp;
    uniform float stir, blast, time;
    void main () {
        vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
        float r = length(q), fade = exp(-5.0 * r * r) * smoothstep(1.0, 0.8, r);
        float turn = atan(q.y, q.x + 0.0001) + vPlace.w * 6.2832;
        // Rising, a bubble pushes the fluid aside in slowly turning lobes. A burst throws jets,
        // and each of them rolls up into two curls.
        vec2 lobes = q * cos(2.0 * turn + time * 1.3) * vUp * vUp;
        vec2 jets = q * (0.6 + 0.9 * cos(3.0 * turn) + 0.5 * cos(5.0 * turn + 1.0));
        gl_FragColor = vec4((lobes * stir + jets * blast) * 2.5 * fade, 0.0, 0.0);
    }
`;
const GAS_INK_FRAGMENT = SWAMP_HEAD + `
    varying vec4 vPlace;
    uniform vec3 inks[3];
    void main () {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = length(q), turn = atan(q.y, q.x + 0.0001) + vPlace.w * 6.2832;
        float ink = exp(-9.0 * r * r) + 0.55 * exp(-60.0 * (r - 0.42) * (r - 0.42)) * (0.6 + 0.4 * cos(3.0 * turn));     // gas and torn skin
        vec3 color = vPlace.w < 0.33 ? inks[0] : vPlace.w < 0.66 ? inks[1] : inks[2];
        gl_FragColor = vec4(color * ink * smoothstep(1.0, 0.75, r), 0.0);
    }
`;
const GAS_FRAGMENT = SWAMP_HEAD + `
    varying vec4 vPlace;
    varying float vUp;
    uniform sampler2D uInk;
    uniform vec3 inks[3], colors[3];
    uniform float height, aspect, day, reach, time, fade;
    void main () {
        vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0) * reach;
        float near = smoothstep(0.05, 0.75, vUp), ripe = smoothstep(0.86, 1.0, vUp);
        // The skin wobbles, most of all just before it bursts
        float a = atan(q.y, q.x + 0.0001), beat = time * (2.2 + vPlace.w) + vPlace.w * 40.0;
        float wobble = 0.55 * sin(2.0 * a + beat) + 0.30 * sin(3.0 * a - beat * 1.4) + 0.15 * sin(5.0 * a + beat * 2.1 + ripe * time * 9.0);
        q /= 1.0 + wobble * (0.05 + 0.07 * near + 0.05 * ripe);
        float r = length(q), soft = 1.5 / (vPlace.z * height) + 0.55 * (1.0 - near);        // blurred by the mist while it is deep
        float cover = 1.0 - smoothstep(1.0 - soft, 1.0, r);
        vec3 gas = vPlace.w < 0.33 ? inks[0] : vPlace.w < 0.66 ? inks[1] : inks[2];
        vec3 color = vPlace.w < 0.33 ? colors[0] : vPlace.w < 0.66 ? colors[1] : colors[2];
        vec2 size = vec2(vPlace.z / aspect, vPlace.z);
        vec3 behind = max(texture2D(uInk, vPlace.xy - q * size * 2.2).rgb, 0.0);        // bends the light: ink stands upside down
        vec3 around = max(texture2D(uInk, vPlace.xy + q * size * 1.6).rgb, 0.0);
        float rim = smoothstep(0.55, 1.0, r), body = sqrt(max(1.0 - r * r, 0.0));
        vec3 skin = (color * (0.35 + 0.9 * day) + around * 0.35) * rim * (0.65 + 0.35 * q.y);
        vec3 light = skin * near + behind * 0.30 * (1.0 - rim) * near + gas * (0.07 + 0.05 * near + 0.16 * ripe) * (0.35 + 0.65 * body);
        light += smoothstep(0.34, 0.08, length(q - vec2(-0.36, 0.42))) * (color + 0.25) * (0.35 + 0.65 * day) * near;
        float halo = exp(-4.8 * max(r - 1.0, 0.0)) * smoothstep(reach * 0.8, 1.0, r) * (1.0 - cover);
        float shown = smoothstep(${GAS_START}, ${GAS_START + 0.06}, vUp) * fade;
        gl_FragColor = vec4(light * cover + gas * halo * (0.02 + 0.09 * ripe), (0.10 + 0.30 * rim * near) * cover) * shown;
    }
`;

function buildSwamp() {
    const program = (source, vertex) => new Program(vertex ? compileShader(gl.VERTEX_SHADER, vertex) : baseVertexShader, compileShader(gl.FRAGMENT_SHADER, source));
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: GAS_COUNT }, (_, i) => (i + 0.5) / GAS_COUNT), gl.STATIC_DRAW);
    // Separate vertex arrays keep blit()'s quad bound on the default one.
    const dots = (source) => {
        const prog = program(source, GAS_VERTEX), at = gl.getAttribLocation(prog.program, 'aGas');
        prog.dots = gl.createVertexArray();
        gl.bindVertexArray(prog.dots);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        return prog;
    };
    return {
        mistStart: program(MIST_START_SHADER), mistStep: program(MIST_STEP_SHADER), mist: program(MIST_SHADER),
        gasStep: program(GAS_STEP_SHADER), gasFlow: dots(GAS_FLOW_FRAGMENT), gasInk: dots(GAS_INK_FRAGMENT), gas: dots(GAS_FRAGMENT)
    };
}

function swampReady() {
    if (!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)) return false;
    if (!_swampGL) _swampGL = buildSwamp();
    return true;
}

function drawGasDots(program) {
    gl.bindVertexArray(program.dots);
    gl.drawArrays(gl.POINTS, 0, GAS_COUNT);
    gl.bindVertexArray(null);
}

// Three colors of the palette. When its colors change over time, they move on together with the ink.
function swampPalette() {
    const palette = getCurrentPalette();
    return [0, 1, 2].map((i) => getColorFromPalette(palette, _colorEffectMode === 0 ? i / 2 : (_globalColorTime + i / 3) % 1));
}

// As bright as random splashes.
function setGasInks(program, strength) {
    gl.uniform3fv(program.uniforms['inks[0]'], swampPalette().flatMap((ink) => {
        const c = HSVtoRGB(ink.h, ink.s, ink.v);
        return [c.r * strength, c.g * strength, c.b * strength];
    }));
}

// Mist and the skin of the bubbles: a little paler than the ink. How bright they are is up to
// Daylight, not to Ink brightness. They fade to a new palette, but jump when the ink jumps.
function stepSwampColors(dt) {
    const goal = swampPalette().flatMap((ink) => {
        const c = HSVtoRGB(ink.h, ink.s * 0.85, 0.25 + 0.5 * ink.v / Math.max(_paletteBrightness, 0.01));
        return [c.r, c.g, c.b];
    });
    const part = _colorEffectMode === 2 ? 1 : 1 - Math.exp(-dt * 2);
    _swampColors = _swampColors ? _swampColors.map((c, i) => c + (goal[i] - c) * part) : goal;
}

function stepSwamp(dt) {
    if (!_mistAmount) _mist = null;
    if (!_mistAmount && !_gasAmount && !_gas && !_gasClicked || !swampReady()) { _swampColors = null; return; }
    _swampTime = (_swampTime + dt) % 5000;
    stepSwampColors(dt);
    if (_mistAmount) stepMist(dt);
    stepGas(dt);
}

function stepMist(dt) {
    const size = getResolution(MIST_ROWS), values = { aspect: canvas.width / canvas.height, time: _swampTime };
    if (!_mist || _mist.width !== size.width || _mist.height !== size.height) {
        _mist = createDoubleFBO(size.width, size.height, gl.RG16F, gl.RG, gl.HALF_FLOAT, gl.LINEAR);
        gl.viewport(0, 0, size.width, size.height);
        useWater(_swampGL.mistStart, {}, values);
        blit(_mist.read.fbo);
    }
    gl.viewport(0, 0, size.width, size.height);
    useWater(_swampGL.mistStep, { uMist: _mist.read, uVelocity: velocity.read }, Object.assign(values, { dt }));
    gl.uniform2f(_swampGL.mistStep.uniforms.texel, velocity.texelSizeX, velocity.texelSizeY);
    blit(_mist.write.fbo);
    _mist.swap();
}

function startGas() {
    _gas = createDoubleFBO(GAS_COUNT, 2, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, _gas.read.fbo);
    gl.clearColor(0, -10, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
}

function stepGas(dt) {
    const groups = new Float32Array(GAS_GROUPS * 3);
    _gasIdle += dt;
    if (_gasAmount) _gasDue -= dt;
    for (let i = 0; i < GAS_GROUPS && _gasAmount && _gasDue <= 0; i++) {
        if (!_gas) startGas();
        // A group makes up for its size with a longer pause. The rarer the gas, the rarer the groups.
        const size = Math.random() < 0.30 * Math.min(1, _gasAmount * 2) ? 3 + Math.floor(Math.random() * 5) : 1;
        groups.set([_gasNext, size, Math.random()], i * 3);
        _gasNext = (_gasNext + size) % GAS_COUNT;
        _gasDue += (0.5 + Math.random()) * size * gasGap(_gasAmount);
        _gasIdle = 0;
    }
    const clicked = [0, 0, 0, 0];
    if (_gasClicked) {
        if (!_gas) startGas();
        clicked.splice(0, 4, _gasNext, _gasClicked.count, _gasClicked.x, _gasClicked.y);
        _gasNext = (_gasNext + _gasClicked.count) % GAS_COUNT;
        _gasClicked = null;
        _gasIdle = 0;
    }
    if (!_gas) return;
    _gasFade = _gasLeaving ? _gasFade - dt / 0.6 : 1;
    if (_gasIdle > GAS_LASTS || _gasFade <= 0) { _gas = null; _gasLeaving = false; return; }
    const s = _swampGL, aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, GAS_COUNT, 2);
    useWater(s.gasStep, { uGas: _gas.read, uVelocity: velocity.read }, { dt, aspect, time: _swampTime });
    gl.uniform3fv(s.gasStep.uniforms['groups[0]'], groups);
    gl.uniform4f(s.gasStep.uniforms.clicked, ...clicked);
    gl.uniform2f(s.gasStep.uniforms.texel, velocity.texelSizeX, velocity.texelSizeY);
    blit(_gas.write.fbo);
    _gas.swap();

    // Both add to what is there: rising bubbles stir the fluid, bursting ones throw it aside
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const push = (bursting, reach, stir, blast) => {
        useWater(s.gasFlow, { uGas: _gas.read }, { height: velocity.height, bursting, reach, time: _swampTime, stir: stir * velocity.height, blast: blast * velocity.height });
        drawGasDots(s.gasFlow);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.read.fbo);
    gl.viewport(0, 0, velocity.width, velocity.height);
    push(0, 4, 1.1 * dt, 0);
    push(1, 6, 0, 0.55);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye.read.fbo);
    gl.viewport(0, 0, dye.width, dye.height);
    gl.colorMask(true, true, true, false);          // alpha is the smoke of the flames
    useWater(s.gasInk, { uGas: _gas.read }, { height: dye.height, bursting: 1, reach: 3 });
    setGasInks(s.gasInk, 2.2);
    drawGasDots(s.gasInk);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
}

function swampDaylight() { return 0.08 + 0.72 * Math.sqrt(_bgBrightness / 100); }

// Behind the ink, in front of the background.
function drawMist(ink, width, height) {
    if (!_mist) return;
    const lit = _inkLight > 0;
    if (lit) blurInkLight(ink);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    useWater(_swampGL.mist, lit ? { uMist: _mist.read, uGlow: inkGlow } : { uMist: _mist.read },
        { amount: _mistAmount, day: swampDaylight(), aspect: width / height, gain: lit ? inkLightGain() : 0 });
    gl.uniform3fv(_swampGL.mist.uniforms['colors[0]'], _swampColors);
    blit(null);
}

// In front of the ink, which shines through the bubbles.
function drawGas(ink, width, height) {
    if (!_gas) return;
    const program = _swampGL.gas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    useWater(program, { uGas: _gas.read, uInk: ink }, { height, aspect: width / height, day: swampDaylight(), time: _swampTime, bursting: 0, reach: 2.5, fade: _gasFade });
    gl.uniform3fv(program.uniforms['colors[0]'], _swampColors);
    setGasInks(program, 1);
    drawGasDots(program);
}
