/*
 * Small things that bring a scene to life: floating dust and twinkling stars.
 *
 * Dust floats between the viewer and the ink. It takes no notice of either the flow or the ink's light:
 * that way it reads as a layer of its own and gives the scene depth. What is closer moves faster.
 * Only wind and gravity from the Environment settings carry it along.
 *
 * Stars lie behind the ink and are not touched by it either. Where the picture shows a starry sky,
 * its own stars twinkle, otherwise there is a sky full of them.
 *
 * Loaded before script.js, which calls stepDust() with every frame and drawStars() and drawDust() while drawing.
 * Lengths are fractions of the screen height.
 */
'use strict';

let _dustAmount = 0;        // 0-1
let _starAmount = 0;        // 0-1

const DUST_COUNT = 1600;    // most specks of dust
const STAR_COUNT = 1000;
const LOOK_STARS = {};      // stars of the pictures: see looks/Cosmic Void stars.js
const DUST_WIND = 0.4;      // screen heights per second that the closest dust flies at full wind
let _particlesGL = null;
let _dustSpeed = [0, 0];    // what wind and gravity do to the closest dust, and how far they have carried it
let _dustWay = [0, 0];
let _stars = null;          // buffer with the stars of the sky that is shown
let _starSky;               // the picture they belong to, null = none

function particlesPropertyListener(name, val) {
    switch (name) {
        case 'dust': _dustAmount = val / 100; break;
        case 'stars': _starAmount = val / 100; break;
    }
}

const PARTICLES_HEAD = `
    precision highp float;
    precision highp sampler2D;
    float hash (vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

// ----- dust -----
// Every speck fades in, drifts for a while and fades out again, then it starts somewhere else.
// Where it is follows from the time alone.
const DUST_VERTEX = PARTICLES_HEAD + `
    attribute float aNumber;
    uniform float height, aspect, time, amount, day, wayX, wayY;
    varying vec3 vLight;
    varying float vSoft;
    float random (float n) { return hash(vec2(aNumber * 0.37 + 4.0, n * 7.3)); }
    void main () {
        float span = 9.0 + 9.0 * random(1.0), lives = time / span + random(2.0), life = fract(lives), near = random(3.0);
        float shown = smoothstep(0.0, 0.18, life) * smoothstep(1.0, 0.80, life) * step(random(4.0), amount);
        float again = 20.0 + mod(floor(lives), 97.0);
        vec2 p = vec2(random(again), random(again + 100.0)) * 1.1 - 0.05;
        // Swaying, sinking a little, and a faint breeze that turns slowly and moves everything alike
        float pace = 0.007 * (0.4 + near), sway = 0.10 + 0.15 * near, turn = time * sway + 6.2832 * random(5.0);
        vec2 drift = vec2(-cos(turn) - 0.22 * cos(turn * 2.3 + 1.0), 1.25 * sin(turn * 0.8)) * pace / sway;
        drift.y -= 0.35 * pace * life * span;
        drift += vec2(sin(time * 0.05), 0.35 * sin(time * 0.037 + 1.0)) * 0.12 * near * near;
        // Ten depths, so that 11 is a whole number of screens for all of them, see stepDust()
        p += drift / vec2(aspect, 1.0) + vec2(wayX, wayY) * (3.0 + floor(near * 7.99)) / 10.0;
        p = mod(p + 0.05, 1.1) - 0.05;
        // Sharp in the middle distance, large and blurred close by
        float blur = smoothstep(0.80, 1.0, near), size = 0.00045 + 0.00055 * near + 0.0030 * blur * blur;
        if (size * height < 0.75) shown = 0.0;      // too small to be seen on this screen
        // A flake turns and catches the light now and then
        float glint = pow(0.5 + 0.5 * sin(time * (0.7 + 1.6 * random(6.0)) + 40.0 * near), 6.0);
        vLight = vec3(1.0, 0.96, 0.88) * (0.10 + 0.28 * day) * shown * (0.55 + 1.3 * glint) * mix(1.0, 0.09, blur);
        vSoft = mix(0.15, 0.75, blur);
        gl_Position = shown > 0.0 ? vec4(p * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0, 9.0, 0.0, 1.0);
        gl_PointSize = size * 2.0 * height * 1.6;
    }
`;
const DUST_FRAGMENT = `
    precision highp float;
    varying vec3 vLight;
    varying float vSoft;
    void main () {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        gl_FragColor = vec4(vLight * mix(exp(-4.5 * r * r), 1.0, vSoft) * smoothstep(1.0, 0.8, r), 0.0);
    }
`;

// ----- stars -----
const STAR_VERTEX = PARTICLES_HEAD + `
    attribute vec4 aStar;           // x, y, brightness, number
    attribute vec3 aColor;
    uniform float height, time, amount, day, ground;
    varying vec3 vLight;
    varying float vSpikes;
    void main () {
        float seed = hash(vec2(aStar.w, 7.0)) * 100.0, mag = aStar.z;
        // Air makes a star flicker: several rhythms that never repeat, each color a little apart
        float beat = time * (1.0 + 0.7 * hash(vec2(seed, 1.0)));
        vec3 apart = vec3(0.0, 0.35, 0.7);
        vec3 flicker = sin(beat * 2.1 + seed + apart) + 0.7 * sin(beat * 5.3 + seed * 1.7 + apart * 2.0) + 0.5 * sin(beat * 9.7 + seed * 2.9 + apart * 3.0);
        flicker = exp(0.55 * flicker - 0.5);
        float flash = pow(max(sin(time * (0.13 + 0.17 * hash(vec2(seed, 2.0))) + seed), 0.0), 60.0) * mag;      // once in a while one sparkles
        float awake = step(hash(vec2(aStar.w, 3.0)), 0.25 + 0.75 * amount) * step(ground, aStar.y);
        vLight = aColor * (flicker * mag * mag * 0.75 + flash * 1.6) * awake * (0.25 + 0.75 * amount) * (1.0 - 0.65 * day);
        vSpikes = clamp(flash * 1.5 + 0.5 * mag * mag * (flicker.g - 1.2), 0.0, 1.0);
        gl_Position = vec4(aStar.xy * 2.0 - 1.0, 0.0, 1.0);
        gl_PointSize = (0.0075 + 0.020 * mag * mag) * height;
    }
`;
const STAR_FRAGMENT = `
    precision highp float;
    varying vec3 vLight;
    varying float vSpikes;
    void main () {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = length(q), core = exp(-70.0 * r * r) + 0.10 * exp(-9.0 * r * r);
        float spikes = (exp(-900.0 * q.x * q.x) * exp(-5.0 * abs(q.y)) + exp(-900.0 * q.y * q.y) * exp(-5.0 * abs(q.x))) * 0.35 * vSpikes;
        gl_FragColor = vec4((vLight * (core + spikes) + max(vLight - 0.8, 0.0) * core * 0.5) * smoothstep(1.0, 0.7, r), 0.0);
    }
`;

function particlesReady() {
    if (!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)) return false;
    if (_particlesGL) return true;
    const program = (source, vertex) => new Program(vertex ? compileShader(gl.VERTEX_SHADER, vertex) : baseVertexShader, compileShader(gl.FRAGMENT_SHADER, source));
    _particlesGL = { dust: program(DUST_FRAGMENT, DUST_VERTEX), stars: program(STAR_FRAGMENT, STAR_VERTEX) };
    _particlesGL.dustPoints = pointCloud(_particlesGL.dust, Array.from({ length: DUST_COUNT }, (_, i) => i), [['aNumber', 1]]);
    return true;
}

// Separate vertex arrays keep blit()'s quad bound on the default one.
function pointCloud(program, numbers, layout) {
    const cloud = { points: gl.createVertexArray(), buffer: gl.createBuffer() }, stride = 4 * layout.reduce((sum, part) => sum + part[1], 0);
    gl.bindVertexArray(cloud.points);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.STATIC_DRAW);
    let offset = 0;
    layout.forEach(([name, size]) => {
        const at = gl.getAttribLocation(program.program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
        offset += size * 4;
    });
    gl.bindVertexArray(null);
    return cloud;
}

// wind to the right, lift upwards: -100 to 100
function stepDust(dt, wind, lift) {
    [wind, lift].forEach((force, k) => {
        _dustSpeed[k] += (force / 100 * DUST_WIND - _dustSpeed[k]) * (1 - Math.exp(-1.5 * dt));     // light, but not weightless
        _dustWay[k] = (_dustWay[k] + _dustSpeed[k] * dt / (k ? 1 : canvas.width / canvas.height)) % 11;
    });
}

// In front of everything.
function drawDust(width, height) {
    if (!_dustAmount || !particlesReady()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.viewport(0, 0, width, height);
    useWater(_particlesGL.dust, {}, { height, aspect: width / height, time: performance.now() / 1000 % 5000, amount: _dustAmount, day: Math.sqrt(_bgBrightness / 100), wayX: _dustWay[0], wayY: _dustWay[1] });
    gl.bindVertexArray(_particlesGL.dustPoints.points);
    gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
    gl.bindVertexArray(null);
}

// x, y, brightness, number and color of every star: from the picture, or scattered at random, few bright and many faint
function starsOf(picture) {
    const list = [];
    if (picture) {
        const data = atob(LOOK_STARS[picture]), at = (i) => data.charCodeAt(i);
        for (let i = 0; i < data.length; i += 8) list.push((at(i) * 256 + at(i + 1)) / 65535, (at(i + 2) * 256 + at(i + 3)) / 65535, at(i + 4) / 255, i / 8, at(i + 5) / 255, at(i + 6) / 255, at(i + 7) / 255);
    } else for (let i = 0; i < STAR_COUNT; i++) {
        const warm = Math.random(), color = warm < 0.2 ? [1, 0.80, 0.62] : warm < 0.5 ? [1, 0.95, 0.88] : [0.78, 0.86, 1];
        list.push(Math.random(), Math.random(), 0.38 + 0.62 * Math.pow(Math.random(), 7), i, ...color);
    }
    return list;
}

// Behind the ink. In water only the part of the sky above it.
function drawStars(width, height) {
    if (!_starAmount || !particlesReady()) return;
    const look = _bgImageChk ? usedLookPicture() : null, sky = look && LOOK_STARS[look.file] ? look.file : null;
    if (!_stars || _starSky !== sky) {
        if (_stars) { gl.deleteBuffer(_stars.buffer); gl.deleteVertexArray(_stars.points); }
        const list = starsOf(sky);
        _stars = pointCloud(_particlesGL.stars, list, [['aStar', 4], ['aColor', 3]]);
        _stars.count = list.length / 7;
        _starSky = sky;
    }
    const program = _particlesGL.stars;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.viewport(0, 0, width, height);
    useWater(program, {}, { height, time: performance.now() / 1000 % 5000, amount: _starAmount, day: _bgBrightness / 100, ground: _waterMode ? _levelNow : -1 });
    gl.bindVertexArray(_stars.points);
    gl.drawArrays(gl.POINTS, 0, _stars.count);
    gl.bindVertexArray(null);
}
