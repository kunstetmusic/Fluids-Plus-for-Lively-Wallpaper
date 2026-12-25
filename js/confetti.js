/*
 * Confetti: two cannons in the lower corners fire at a click.
 *
 * The blast stirs the fluid, and the paper sails back down through it: every piece is carried by the flow,
 * so ghosts, splashes, the cursor and the wind whirl it around. The pieces are always silver.
 *
 * Loaded before script.js, which calls stepConfetti() before each solver step and drawConfetti() while drawing.
 * Lengths are fractions of the screen height. Uses useWater() and createDrops() of water.js
 * and pointCloud() of particles.js.
 */
'use strict';

let _confetti = false;

const CONFETTI_SIDE = 64;           // pieces = side * side
const CONFETTI_SHOT = 220;          // pieces per salvo, half of them from each corner
const CONFETTI_PAUSE = 0.3;         // least seconds between two salvos
const CONFETTI_LASTS = 24;          // seconds until the last piece is gone
let _confettiGL = null;
let _paper = null;                  // x (0-1), y, velocity in heights per second; y < -1 = unused
let _paperNext = 0;                 // number of the next piece to use
let _paperAge = 0;                  // seconds since the last salvo
let _paperFade = 1;
let _paperTime = 0;
let _shotsDue = 0;
let _shotAt = -1e9;

function setConfetti(on) { _confetti = on; }

function fireConfetti() {
    const now = performance.now() / 1000;
    if (now - _shotAt < CONFETTI_PAUSE) return;
    _shotsDue = 1;
    _shotAt = now;
}

const PAPER_HASH = `
    float hash (vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const PAPER_STEP_SHADER = `
    precision highp float;
    precision highp sampler2D;
    varying vec2 vUv;
    uniform sampler2D uDrops, uVelocity;
    uniform float dt, time, aspect, texelY, first, count;      // numbers of the pieces fired in this step
    ${PAPER_HASH}
    void main () {
        vec4 p = texture2D(uDrops, vUv);
        vec2 id = floor(vUv * ${CONFETTI_SIDE}.0);
        float number = id.y * ${CONFETTI_SIDE}.0 + id.x, all = ${CONFETTI_SIDE * CONFETTI_SIDE}.0;
        if (mod(number - first + all, all) < count) {
            vec2 seed = id + floor(fract(time) * 977.0);
            float right = mod(number, 2.0), power = 1.0 + 2.6 * hash(seed + 11.0);
            float angle = radians(38.0 + 38.0 * hash(seed + 23.0));
            p = vec4(right, 0.01 + 0.03 * hash(seed + 37.0), cos(angle) * power * (1.0 - 2.0 * right), sin(angle) * power);
        } else if (p.y > -1.0) {
            float own = hash(id + 5.0);
            vec2 flow = texture2D(uVelocity, clamp(p.xy, 0.0, 1.0)).xy * texelY;
            flow *= min(1.0, 1.5 / max(length(flow), 0.001));
            flow.y -= 0.10 + 0.09 * own;                                                    // paper sinks slowly
            flow.x += 0.10 * sin(time * (2.0 + 2.5 * own) + own * 40.0);                    // and swings from side to side
            p.zw += (flow - p.zw) * (1.0 - exp(-dt * (2.0 + 0.8 * own)));
            p.xy += p.zw / vec2(aspect, 1.0) * dt;
            if (p.y < -0.03 || p.x < -0.05 || p.x > 1.05) p = vec4(0.0, -10.0, 0.0, 0.0);
        }
        gl_FragColor = p;
    }
`;
const PAPER_VERTEX = `
    precision highp float;
    precision highp sampler2D;
    attribute vec2 aDrop;
    uniform sampler2D uDrops;
    uniform float height, time, light, fade;
    varying vec4 vColor;
    varying vec4 vTurn;         // direction, half length and half width of the piece as it is seen now
    ${PAPER_HASH}
    void main () {
        vec4 p = texture2D(uDrops, aDrop);
        vec2 id = floor(aDrop * ${CONFETTI_SIDE}.0);
        float own = hash(id + 5.0), size = 0.0042 + 0.0034 * hash(id + 71.0);
        float spin = time * (3.0 + 6.0 * own) + own * 50.0, face = cos(spin), angle = time * (own - 0.5) * 4.0 + own * 30.0;
        // Silver: dark when seen edge-on, lighter on one side; held flat it catches the light for a moment
        float shine = (0.52 + 0.16 * hash(id + 61.0) + (face > 0.0 ? 0.14 : 0.0)) * (0.35 + 0.65 * abs(face)) + 0.5 * pow(abs(face), 24.0);
        vec3 color = vec3(0.95, 0.98, 1.0) * min(shine, 1.0);
        vColor = vec4(color * light, 1.0) * fade;
        vTurn = vec4(cos(angle), sin(angle), 0.9, max(0.10, 0.6 * abs(face)));
        gl_Position = p.y > -1.0 ? vec4(p.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = max(3.0, size * 2.0 * height);
    }
`;
const PAPER_FRAGMENT = `
    precision highp float;
    varying vec4 vColor;
    varying vec4 vTurn;
    void main () {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        q = abs(vec2(dot(q, vTurn.xy), dot(q, vec2(-vTurn.y, vTurn.x))));
        vec2 inside = smoothstep(vec2(0.10), vec2(-0.10), q * vec2(0.78, 1.0) - vTurn.zw * vec2(0.78, 0.8));
        gl_FragColor = vColor * inside.x * inside.y;
    }
`;

function confettiReady() {
    if (!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)) return false;
    if (_confettiGL) return true;
    const program = (source, vertex) => new Program(vertex ? compileShader(gl.VERTEX_SHADER, vertex) : baseVertexShader, compileShader(gl.FRAGMENT_SHADER, source));
    _confettiGL = { step: program(PAPER_STEP_SHADER), paper: program(PAPER_FRAGMENT, PAPER_VERTEX) };
    const spots = [];
    for (let y = 0; y < CONFETTI_SIDE; y++) for (let x = 0; x < CONFETTI_SIDE; x++) spots.push((x + 0.5) / CONFETTI_SIDE, (y + 0.5) / CONFETTI_SIDE);
    _confettiGL.points = pointCloud(_confettiGL.paper, spots, [['aDrop', 2]]).points;
    return true;
}

function stepConfetti(dt) {
    if (!(_shotsDue || _paper) || dt <= 0 || !confettiReady()) return;
    gl.disable(gl.BLEND);
    let count = 0;
    if (_shotsDue && _confetti) {
        if (!_paper) _paper = createDrops(CONFETTI_SIDE);
        count = CONFETTI_SHOT;
        _paperAge = 0;
        [0, 1].forEach((right) => {         // the blast
            const c = getColorForContext('random_splat', 0, 4);
            splat(right ? 0.985 : 0.015, 0.03, right ? -1500 : 1500, 2300, c);
        });
    }
    _shotsDue = 0;
    if (!_paper) return;
    _paperFade = _confetti && _paperAge < CONFETTI_LASTS - 1 ? 1 : _paperFade - dt;
    if ((_paperAge += dt) > CONFETTI_LASTS || _paperFade <= 0) { _paper = null; _paperFade = 1; return; }
    _paperTime = (_paperTime + dt) % 1000;
    gl.viewport(0, 0, CONFETTI_SIDE, CONFETTI_SIDE);
    useWater(_confettiGL.step, { uDrops: _paper.read, uVelocity: velocity.read },
        { dt, time: _paperTime, aspect: canvas.width / canvas.height, texelY: velocity.texelSizeY, first: _paperNext, count });
    blit(_paper.write.fbo);
    _paper.swap();
    _paperNext = (_paperNext + count) % (CONFETTI_SIDE * CONFETTI_SIDE);
}

// In front of the ink, behind the dust.
function drawConfetti(width, height) {
    if (!_paper) return;
    const program = _confettiGL.paper;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, width, height);
    useWater(program, { uDrops: _paper.read }, { height, time: _paperTime, light: 0.6 + 0.4 * _bgBrightness / 100, fade: _paperFade });
    gl.bindVertexArray(_confettiGL.points);
    gl.drawArrays(gl.POINTS, 0, CONFETTI_SIDE * CONFETTI_SIDE);
    gl.bindVertexArray(null);
}
