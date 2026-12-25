/*
 * What happens to the music: beats set off fountains, ink bursts and dancing ghosts.
 *
 * Normally every rise of the bass counts as a beat, see livelyAudioListener() in script.js.
 * "Beat Detection Mode" listens more closely. Lively only sends 128 loudness values now and then, too few to
 * know the rhythm, so it doesn't pretend to. It follows three simpler things:
 *   mood     how much is going on, slowly: ink brightness, color changes and the pace of the ghosts follow it
 *   accents  only hits that stand out set something off, with a short pause in between
 *   drop     when the bass comes back after a calm passage there is one big effect
 * Everything is measured against the loudest of the last while, so the volume doesn't matter.
 *
 * Loaded before script.js. hearMusic() runs whenever Lively sends sound and never draws,
 * updateMusic() runs with every frame.
 */
'use strict';

let _enhancedMusic = false;
let _fountainPower = 1;     // 0-2, 1 = as strong as the beat asks for
let _fountainRate = 1;      // jets per beat
let _splashPower = 1;
let _splashRate = 1;        // bursts per beat
let _jetsDue = 0;           // shares of a jet or burst that are still to come
let _burstsDue = 0;

const ACCENT_PAUSE = 0.3;   // least seconds between two accents
const CALM_LASTS = 2.5;     // seconds with little bass that make a calm passage
const DROP_PAUSE = 12;      // least seconds between two drops
const SILENT_AFTER = 1.5;   // seconds without sound until the mood goes back to normal

const _heard = {
    at: -1e9, sound: -1e9,          // last message, last one with sound, in seconds
    loud: 0, loudest: 0,            // loudness now, and the most of the last while
    bass: 0, bassTop: 0,            // the same for the bass
    flow: 0, flowTop: 0,            // bass over about a second: is it playing at all?
    jump: 0,                        // the biggest sudden rise of the last while
    calm: 0, calmAt: -1e9,          // how long the bass has been away, and when it last was for long enough
    accent: -1e9, drop: -1e9
};
let _mood = 0.5;            // 0 (calm) to 1 (wild), 0.5 = as set in the menu
let _dropDue = false;

function musicPropertyListener(name, val) {
    // The middle of a slider is one per beat, left of it some beats are left out, to the right come up to four.
    const rate = (v) => v <= 50 ? Math.max(0.05, (v / 50) ** 2) : 1 + (v - 50) / 50 * 3;
    switch (name) {
        case 'enhancedMusic': _enhancedMusic = val; _mood = 0.5; _dropDue = false; break;
        case 'fountainPower': _fountainPower = val / 50; break;
        case 'fountainRate': _fountainRate = rate(val); break;
        case 'splashPower': _splashPower = val / 50; break;
        case 'splashRate': _splashRate = rate(val); break;
    }
}

// Sets off everything that is switched on. Typical strengths are 1 to 6.
function playBeat(strength) {
    if (_audioDancingGhosts) triggerGhostDance();
    if (_audioFountainVisualizer) for (_jetsDue += _fountainRate; _jetsDue >= 1; _jetsDue--) createFountainBurst(strength);
    if (_musicSplats) for (_burstsDue += _splashRate; _burstsDue >= 1; _burstsDue--) queueSplats(strength, _splashPower);
}

// Factors on what the menu says. The middle of the mood changes nothing.
const moodFactor = (calm, wild) => _mood < 0.5 ? calm + (1 - calm) * _mood * 2 : 1 + (wild - 1) * (_mood - 0.5) * 2;
function moodLight() { return moodFactor(0.45, 1.35); }
function moodColorPace() { return moodFactor(0.35, 2.2); }
function moodGhostPace() { return moodFactor(0.45, 1.7); }

function hearMusic(data) {
    const h = _heard, now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, now - h.at));
    h.at = now;
    const mean = (from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += data[i] || 0; return sum / (to - from); };
    const near = (value, goal, seconds) => value + (goal - value) * (1 - Math.exp(-dt / seconds));
    const top = (value, most, seconds) => Math.max(value, most * Math.exp(-dt / seconds));
    const bass = mean(0, 10), loud = (bass + mean(10, 50) + mean(50, 128)) / 3;
    if (loud < 0.0005) return;
    if (now - h.sound > SILENT_AFTER) { h.calm = 0; h.calmAt = -1e9; }      // a new song is no drop
    h.sound = now;

    h.loud = near(h.loud, loud, 0.5);
    h.loudest = top(h.loud, h.loudest, 40);
    const wild = Math.min(1, Math.max(0, (h.loud / h.loudest - 0.2) / 0.65));
    _mood = near(_mood, wild, wild > _mood ? 1 : 2.5);

    const jump = bass - h.bass;                         // compared with a moment ago
    h.bass = near(h.bass, bass, 0.1);
    h.bassTop = top(bass, h.bassTop, 30);
    h.flow = near(h.flow, bass, 0.8);
    h.flowTop = top(h.flow, h.flowTop, 30);
    h.jump = top(jump, h.jump, 6);

    // The threshold in the menu: how close to the biggest jumps a hit has to come.
    const needed = Math.max(0.1 * h.bassTop, h.jump * (0.9 - 0.75 * config.SOUND_SENSITIVITY));
    const drop = now - h.calmAt < 1.5 && bass > 0.6 * h.bassTop && now - h.drop > DROP_PAUSE;      // the first hit may be a small one
    if (jump >= needed && (drop || now - h.accent > ACCENT_PAUSE)) {
        h.accent = now;
        if (drop) { h.drop = now; _dropDue = true; _mood = 1; }
        playBeat(1 + Math.round(5 * Math.min(1, jump / h.bassTop)));
    }
    if (h.flow < 0.4 * h.flowTop) h.calm += dt;
    else h.calm = 0;
    if (h.calm > CALM_LASTS) h.calmAt = now;
}

function updateMusic(dt) {
    if (!_enhancedMusic) return;
    if (performance.now() / 1000 - _heard.sound > SILENT_AFTER) _mood += (0.5 - _mood) * (1 - Math.exp(-dt / 2));
    if (_dropDue) { _dropDue = false; playDrop(); }
}

// A ring of ink bursts open in the middle, and jets shoot up along the whole ground.
function playDrop() {
    const aspect = canvas.width / canvas.height, parts = 18, turn = Math.random() * 6.2832;
    for (let i = 0; i < parts; i++) {
        const a = turn + i / parts * 6.2832, c = getColorForContext('random_splat', 0, 24);
        splat(0.5 + 0.15 * Math.cos(a) / aspect, 0.5 + 0.15 * Math.sin(a), 900 * Math.cos(a), 900 * Math.sin(a), c);
    }
    if (_audioFountainVisualizer) for (let i = 0; i < 9; i++) createFountainBurst(9, (i + 0.5) / 9);
}
