// SPDX-License-Identifier: GPL-3.0-or-later
// Thunder Ridge Heroes: every sound effect and every tune is made here, from
// plain waves and noise. Nothing is recorded or copied. Copyright (C) 2026 carol.
"use strict";

const RATE = 22050;

function newBuf(sec) { return new Float32Array(Math.max(1, Math.ceil(sec * RATE))); }
function env(i, n, a, r) {
  const t = i / RATE, len = n / RATE;
  if (t < a) return t / a;
  if (t > len - r) return Math.max(0, (len - t) / r);
  return 1;
}
function wave(type, ph) {
  const x = ph - Math.floor(ph);
  if (type === "square") return x < 0.5 ? 1 : -1;
  if (type === "saw") return 2 * x - 1;
  if (type === "tri") return x < 0.5 ? 4 * x - 1 : 3 - 4 * x;
  return Math.sin(2 * Math.PI * x);
}
// A tone that may slide from f0 to f1, mixed into b at time t (seconds).
function tone(b, t, dur, f0, f1, type, vol, a, r) {
  const start = Math.floor(t * RATE), n = Math.floor(dur * RATE);
  let ph = 0;
  for (let i = 0; i < n && start + i < b.length; i++) {
    const f = f0 + (f1 - f0) * (i / n);
    ph += f / RATE;
    b[start + i] += wave(type || "sine", ph) * vol * env(i, n, a == null ? 0.005 : a, r == null ? 0.05 : r);
  }
}
// Noise through a simple low-pass filter (cut 0..1, higher is brighter).
function noise(b, t, dur, vol, cut0, cut1, a, r, seed) {
  const start = Math.floor(t * RATE), n = Math.floor(dur * RATE);
  let s = seed || 12345, y = 0;
  for (let i = 0; i < n && start + i < b.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const w = (s / 0x3fffffff) - 1;
    const c = cut0 + ((cut1 == null ? cut0 : cut1) - cut0) * (i / n);
    y += c * (w - y);
    b[start + i] += y * vol * env(i, n, a == null ? 0.002 : a, r == null ? 0.05 : r);
  }
}
function finish(b, gain) {
  let peak = 0;
  for (let i = 0; i < b.length; i++) peak = Math.max(peak, Math.abs(b[i]));
  const k = peak > 0 ? (gain || 0.8) / Math.max(peak, 0.8) : 1;
  for (let i = 0; i < b.length; i++) b[i] = Math.max(-1, Math.min(1, b[i] * k));
  return b;
}

// ---------------------------------------------------------------- sounds
const SOUNDS = {
  click(b) { tone(b, 0, 0.04, 900, 700, "square", 0.3); },
  correct(b) { tone(b, 0, 0.1, 660, 660, "square", 0.35); tone(b, 0.1, 0.2, 990, 990, "square", 0.35); },
  wrong(b) { tone(b, 0, 0.18, 330, 300, "square", 0.35); tone(b, 0.18, 0.3, 250, 200, "square", 0.35); },
  star(b) { [880, 1175, 1568].forEach((f, i) => tone(b, i * 0.09, 0.25, f, f, "tri", 0.4)); },
  badge(b) { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(b, i * 0.12, 0.3, f, f, "square", 0.3)); },
  cheer(b) { noise(b, 0, 1.4, 0.6, 0.35, 0.2, 0.15, 0.6, 7); for (let i = 0; i < 10; i++) noise(b, 0.1 + i * 0.11, 0.06, 0.5, 0.8, 0.8, 0.002, 0.03, 50 + i); },
  timeout(b) { tone(b, 0, 0.5, 400, 150, "saw", 0.4); },
  tick(b) { tone(b, 0, 0.03, 1500, 1500, "square", 0.2); },
  whoosh(b) { noise(b, 0, 0.35, 0.9, 0.05, 0.5, 0.1, 0.15, 3); },
  whoosh_high(b) { noise(b, 0, 0.3, 0.9, 0.3, 0.9, 0.08, 0.12, 4); tone(b, 0, 0.3, 900, 1400, "sine", 0.15); },
  whoosh_low(b) { noise(b, 0, 0.4, 0.9, 0.08, 0.02, 0.1, 0.15, 5); tone(b, 0, 0.4, 120, 70, "sine", 0.3); },
  punch(b) { tone(b, 0, 0.15, 150, 50, "sine", 1); noise(b, 0, 0.08, 0.7, 0.4, 0.1, 0.001, 0.05, 6); },
  punch_air(b) { noise(b, 0, 0.18, 0.8, 0.2, 0.6, 0.05, 0.08, 8); tone(b, 0.15, 0.12, 140, 60, "sine", 0.6); },
  kick(b) { noise(b, 0, 0.22, 0.8, 0.1, 0.5, 0.08, 0.06, 9); tone(b, 0.2, 0.18, 120, 45, "sine", 1); },
  block(b) { tone(b, 0, 0.08, 1200, 900, "square", 0.5); noise(b, 0, 0.06, 0.6, 0.9, 0.5, 0.001, 0.04, 10); },
  grab(b) { noise(b, 0, 0.25, 0.6, 0.15, 0.15, 0.02, 0.1, 11); tone(b, 0.05, 0.15, 300, 200, "saw", 0.2); },
  bounce(b) { tone(b, 0, 0.14, 300, 600, "sine", 0.8, 0.002, 0.08); },
  bark_big(b) { for (let i = 0; i < 2; i++) { tone(b, i * 0.28, 0.16, 210, 140, "saw", 0.6, 0.01, 0.06); noise(b, i * 0.28, 0.14, 0.3, 0.2, 0.1, 0.01, 0.06, 12 + i); } },
  bark_small(b) { for (let i = 0; i < 3; i++) { tone(b, i * 0.16, 0.08, 900, 650, "saw", 0.5, 0.005, 0.04); } },
  run(b) { for (let i = 0; i < 6; i++) { tone(b, i * 0.13, 0.06, 100, 70, "sine", 0.7); noise(b, i * 0.13, 0.05, 0.3, 0.3, 0.1, 0.001, 0.03, 20 + i); } },
  engine_steady(b) { tone(b, 0, 1.2, 70, 72, "saw", 0.6, 0.1, 0.2); tone(b, 0, 1.2, 140, 145, "square", 0.15, 0.1, 0.2); },
  engine_up(b) { tone(b, 0, 1.3, 60, 220, "saw", 0.6, 0.1, 0.15); tone(b, 0, 1.3, 120, 440, "square", 0.12, 0.1, 0.15); },
  engine_down(b) { tone(b, 0, 1.3, 220, 60, "saw", 0.6, 0.1, 0.2); tone(b, 0, 1.3, 440, 120, "square", 0.12, 0.1, 0.2); },
  splat(b) { noise(b, 0, 0.35, 0.8, 0.15, 0.05, 0.01, 0.2, 21); tone(b, 0, 0.3, 200, 80, "sine", 0.4); },
  wrench(b) { for (let i = 0; i < 4; i++) tone(b, i * 0.08, 0.05, 2200, 1800, "square", 0.25); },
  brakes(b) { tone(b, 0, 0.7, 1800, 1500, "saw", 0.25, 0.02, 0.2); noise(b, 0, 0.7, 0.4, 0.6, 0.3, 0.02, 0.2, 22); },
  crunch(b) { noise(b, 0, 0.35, 1, 0.5, 0.1, 0.002, 0.2, 23); tone(b, 0, 0.25, 90, 40, "square", 0.4); },
  horn(b) { tone(b, 0, 0.6, 220, 220, "saw", 0.4, 0.02, 0.08); tone(b, 0, 0.6, 277, 277, "saw", 0.4, 0.02, 0.08); },
  honk(b) { tone(b, 0, 0.35, 160, 160, "saw", 0.6, 0.01, 0.05); tone(b, 0, 0.35, 200, 200, "square", 0.2, 0.01, 0.05); },
  beep(b) { tone(b, 0, 0.18, 1200, 1200, "square", 0.4, 0.005, 0.03); },
  boom(b) { noise(b, 0, 1.0, 1, 0.3, 0.02, 0.002, 0.7, 24); tone(b, 0, 0.8, 90, 30, "sine", 0.9); },
  dig(b) { for (let i = 0; i < 3; i++) noise(b, i * 0.15, 0.1, 0.6, 0.5, 0.2, 0.01, 0.05, 25 + i); },
  roar_low(b) { tone(b, 0, 0.9, 110, 75, "saw", 0.6, 0.1, 0.3); noise(b, 0, 0.9, 0.4, 0.12, 0.05, 0.1, 0.3, 26); },
  roar_high(b) { tone(b, 0, 0.6, 620, 480, "saw", 0.5, 0.05, 0.2); noise(b, 0, 0.6, 0.2, 0.5, 0.3, 0.05, 0.2, 27); },
  phone(b) { for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) tone(b, r * 0.6 + i * 0.05, 0.05, i % 2 ? 1000 : 1250, i % 2 ? 1000 : 1250, "sine", 0.4, 0.002, 0.01); },
  siren(b) { for (let i = 0; i < 2; i++) { tone(b, i * 0.6, 0.3, 700, 1000, "square", 0.25, 0.01, 0.01); tone(b, i * 0.6 + 0.3, 0.3, 1000, 700, "square", 0.25, 0.01, 0.01); } },
  alarm(b) { for (let i = 0; i < 4; i++) tone(b, i * 0.2, 0.12, 880, 880, "square", 0.3); },
  water(b) { noise(b, 0, 0.9, 0.8, 0.6, 0.4, 0.05, 0.3, 28); },
  fire(b) { noise(b, 0, 1.0, 0.4, 0.15, 0.15, 0.1, 0.2, 29); for (let i = 0; i < 9; i++) noise(b, (i * 0.37) % 1, 0.02, 0.8, 0.9, 0.9, 0.001, 0.01, 30 + i); },
  fire_high(b) { SOUNDS.fire(b); tone(b, 0, 1.0, 1400, 1500, "sine", 0.12, 0.1, 0.2); },
  ring(b) { tone(b, 0, 0.7, 1320, 1320, "sine", 0.5, 0.002, 0.6); tone(b, 0, 0.7, 1980, 1980, "sine", 0.2, 0.002, 0.5); },
  ring_high(b) { tone(b, 0, 0.7, 2350, 2350, "sine", 0.5, 0.002, 0.6); },
  ring_low(b) { tone(b, 0, 0.7, 440, 440, "sine", 0.6, 0.002, 0.6); tone(b, 0, 0.7, 660, 660, "sine", 0.2, 0.002, 0.5); },
  fall(b) { tone(b, 0, 1.0, 1800, 400, "sine", 0.5, 0.02, 0.1); },
  catch(b) { tone(b, 0, 0.1, 500, 800, "tri", 0.6); tone(b, 0.1, 0.15, 800, 1000, "tri", 0.5); },
  powerup(b) { tone(b, 0, 0.6, 300, 1500, "square", 0.3, 0.01, 0.1); },
  crack(b) { noise(b, 0, 0.25, 1, 0.9, 0.2, 0.001, 0.15, 31); tone(b, 0, 0.1, 400, 200, "square", 0.3); },
  knock(b) { tone(b, 0, 0.08, 260, 180, "sine", 0.9, 0.001, 0.05); noise(b, 0, 0.04, 0.4, 0.5, 0.2, 0.001, 0.03, 32); },
  laser(b) { tone(b, 0, 0.3, 1800, 200, "square", 0.35, 0.002, 0.05); },
  radar(b) { tone(b, 0, 0.12, 1000, 1000, "sine", 0.6, 0.002, 0.05); tone(b, 0.25, 0.12, 1000, 1000, "sine", 0.6, 0.002, 0.05); },
  robot(b) { [600, 900, 400, 1200].forEach((f, i) => tone(b, i * 0.09, 0.07, f, f, "square", 0.3)); },
  ping_near(b) { tone(b, 0, 0.25, 1500, 1500, "sine", 0.7, 0.002, 0.2); tone(b, 0.2, 0.25, 1500, 1500, "sine", 0.35, 0.002, 0.2); },
  ping_mid(b) { tone(b, 0, 0.25, 1500, 1500, "sine", 0.7, 0.002, 0.2); tone(b, 0.8, 0.25, 1500, 1500, "sine", 0.3, 0.002, 0.2); },
  ping_far(b) { tone(b, 0, 0.25, 1500, 1500, "sine", 0.7, 0.002, 0.2); tone(b, 1.6, 0.25, 1500, 1500, "sine", 0.2, 0.002, 0.2); },
  coin(b) { tone(b, 0, 0.07, 1976, 1976, "square", 0.3); tone(b, 0.07, 0.2, 2637, 2637, "square", 0.3); },
  chest(b) { tone(b, 0, 0.4, 300, 500, "saw", 0.3, 0.02, 0.1); SOUNDS.coin(b); },
  charge(b) { tone(b, 0, 0.9, 200, 1600, "saw", 0.35, 0.05, 0.05); },
  stomp(b) { tone(b, 0, 0.5, 70, 30, "sine", 1, 0.002, 0.3); noise(b, 0, 0.4, 0.6, 0.15, 0.05, 0.002, 0.3, 33); },
  claw(b) { for (let i = 0; i < 3; i++) tone(b, i * 0.07, 0.06, 2500, 1500, "saw", 0.3); noise(b, 0, 0.3, 0.4, 0.4, 0.8, 0.05, 0.1, 34); },
  steam(b) { noise(b, 0, 1.0, 0.8, 0.9, 0.6, 0.05, 0.4, 35); },
};
const SOUND_NAMES = Object.keys(SOUNDS);
const SOUND_LENGTH = { engine_steady: 1.3, engine_up: 1.4, engine_down: 1.4, boom: 1.1, cheer: 1.6, ping_far: 2.0, ping_mid: 1.2, fire: 1.1, fire_high: 1.1, water: 1.0, fall: 1.1, roar_low: 1.0, steam: 1.1, phone: 1.3, siren: 1.3 };
function makeSound(name) {
  const b = newBuf(SOUND_LENGTH[name] || 0.9);
  if (SOUNDS[name]) SOUNDS[name](b);
  return finish(b, 0.8);
}

// ---------------------------------------------------------------- music
// Tunes are written as scale steps, one per eighth note: 1 is the home note,
// 8 is one octave up, "." is a rest, "-" holds the note before.
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10], japan: [0, 1, 5, 7, 8, 12, 13], pent: [0, 2, 4, 7, 9, 12, 14],
};
const MUSIC = {
  menu: { bpm: 120, root: 60, scale: "major", lead: "square", drums: "k.h.s.h.k.k.s.h.",
    a: "1 3 5 - 6 5 3 - 4 6 8 - 7 5 . . 1 3 5 - 6 5 8 - 7 6 5 3 2 - . .",
    b: "8 7 6 5 6 - 5 . 4 5 6 - 5 3 . . 3 4 5 8 7 5 6 - 5 3 2 3 1 - . .",
    bass: "1 . 1 . 4 . 4 . 6 . 6 . 5 . 5 . 1 . 1 . 4 . 4 . 5 . 5 . 1 . 1 ." },
  camp: { bpm: 132, root: 62, scale: "mixo", lead: "square", drums: "k.s.k.s.k.s.kks.",
    a: "1 1 5 . 1 1 6 5 4 . 3 . 2 3 4 . 1 1 5 . 8 7 6 5 4 5 6 4 5 - . .",
    b: "5 5 8 . 7 6 5 . 6 6 9 . 8 7 6 . 5 4 3 . 4 5 6 . 5 - 4 3 1 - . .",
    bass: "1 . 5 . 1 . 5 . 4 . 1 . 4 . 5 . 1 . 5 . 6 . 4 . 4 . 5 . 1 . 5 ." },
  race: { bpm: 160, root: 57, scale: "minor", lead: "saw", drums: "khshkhshkhshkkss",
    a: "1 3 5 3 6 5 3 5 1 3 5 3 7 6 5 3 4 6 8 6 9 8 6 8 7 5 3 5 7 - 8 -",
    b: "8 . 8 7 6 . 5 . 6 . 6 5 4 . 3 . 4 5 6 8 7 6 5 3 2 3 4 5 1 - . .",
    bass: "1 1 1 1 1 1 1 1 6 6 6 6 6 6 6 6 4 4 4 4 4 4 4 4 5 5 5 5 5 5 5 5" },
  trucks: { bpm: 112, root: 52, scale: "minor", lead: "saw", drums: "k.s.kks.k.s.kkss",
    a: "1 - 3 1 4 - 3 1 5 - 4 3 1 - . . 1 - 3 1 4 - 6 5 4 3 1 3 1 - . .",
    b: "5 5 5 . 6 5 4 . 3 3 3 . 4 3 1 . 5 5 5 . 7 6 5 . 4 - 3 - 1 - . .",
    bass: "1 . 1 1 . 1 1 . 4 . 4 4 . 4 4 . 1 . 1 1 . 1 1 . 5 . 5 5 . 4 3 ." },
  dino: { bpm: 100, root: 55, scale: "pent", lead: "tri", drums: "k...s...k.k.s...",
    a: "1 . 2 3 5 . 3 . 6 5 3 2 1 - . . 3 . 5 6 7 . 6 5 3 . 2 3 1 - . .",
    b: "5 - 6 5 3 - 2 1 2 - 3 5 3 - . . 6 - 5 3 2 - 3 5 1 - - - . . . .",
    bass: "1 . . 1 5 . . . 6 . . 6 5 . . . 1 . . 1 5 . . . 4 . . 4 1 . . ." },
  fire: { bpm: 144, root: 60, scale: "minor", lead: "square", drums: "k.shk.shk.shkssh",
    a: "5 . 5 6 5 . 3 . 4 . 4 5 4 . 2 . 3 . 3 4 3 . 1 . 2 3 4 5 5 - . .",
    b: "8 . 7 . 6 . 5 . 6 . 5 . 4 . 3 . 4 . 5 . 6 . 7 . 8 - 7 - 8 - . .",
    bass: "1 . 1 . 1 . 1 . 7 . 7 . 7 . 7 . 6 . 6 . 6 . 6 . 5 . 5 . 5 . 5 ." },
  sky: { bpm: 126, root: 65, scale: "major", lead: "tri", drums: "k.h.s.hhk.h.s.h.",
    a: "1 5 8 - 7 5 6 - 5 3 4 5 6 - . . 4 6 9 - 8 6 7 - 6 5 4 3 5 - . .",
    b: "8 - 9 - 10 - 8 - 9 8 7 6 5 - . . 6 7 8 - 7 6 5 - 4 3 2 3 1 - . .",
    bass: "1 . 5 . 1 . 5 . 4 . 1 . 4 . 1 . 4 . 1 . 4 . 1 . 5 . 2 . 5 . 1 ." },
  dojo: { bpm: 96, root: 57, scale: "japan", lead: "tri", drums: "k.......s...k.s.",
    a: "1 . 2 . 3 - . . 4 3 2 . 1 - . . 3 . 4 . 5 - . . 4 . 3 2 1 - . .",
    b: "5 - 4 . 3 . 4 5 6 - . . 5 4 3 . 4 - 3 . 2 . 1 2 3 - 2 - 1 - . .",
    bass: "1 . . . 1 . . . 3 . . . 3 . . . 4 . . . 4 . . . 1 . . . 1 . . ." },
  space: { bpm: 118, root: 58, scale: "dorian", lead: "square", drums: "k.h.shh.k.h.shhh",
    a: "1 5 8 5 1 5 8 5 2 6 9 6 2 6 9 6 3 7 10 7 3 7 10 7 2 6 9 6 5 - . .",
    b: "8 - . 7 6 - . 5 4 - . 3 2 - . . 3 4 5 - 6 7 8 - 7 - 6 - 5 - . .",
    bass: "1 . . 1 . . 1 . 2 . . 2 . . 2 . 3 . . 3 . . 3 . 5 . . 5 . . 5 ." },
  sea: { bpm: 92, root: 53, scale: "major", lead: "tri", drums: "k...h...s...h...",
    a: "1 - 3 - 5 - 3 - 6 - 5 - 3 - . . 4 - 6 - 8 - 6 - 5 - - - . . . .",
    b: "8 - 7 - 6 - 5 - 6 - 5 - 4 - 3 - 4 - 3 - 2 - 3 - 1 - - - . . . .",
    bass: "1 . . . 5 . . . 6 . . . 3 . . . 4 . . . 1 . . . 5 . . . 1 . . ." },
  boss: { bpm: 150, root: 50, scale: "minor", lead: "saw", drums: "kkshkkshkkshksss",
    a: "1 1 2 1 3 . 1 . 1 1 2 1 4 . 3 . 1 1 2 1 5 . 4 . 3 . 2 . 7 - . .",
    b: "8 . 7 . 6 . 5 . 6 . 5 . 4 . 3 . 4 4 5 4 3 . 2 . 1 . 2 . 3 - . .",
    bass: "1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 6 6 6 6 6 6 6 6 7 7 7 7 7 7 7 7" },
  victory: { bpm: 136, root: 60, scale: "major", lead: "square", drums: "k.s.k.s.k.s.ksss",
    a: "1 . 1 . 1 . 5 - . . 6 - 5 - 8 - 7 . 6 . 5 . 6 - . . 7 - 8 - - -",
    b: "8 . 8 . 7 . 6 . 7 . 7 . 6 . 5 . 6 . 6 . 5 . 4 . 3 . 2 . 1 - - -",
    bass: "1 . 1 . 1 . 1 . 4 . 4 . 4 . 4 . 5 . 5 . 5 . 5 . 1 . 5 . 1 . . ." },
};
const MUSIC_NAMES = Object.keys(MUSIC);

function noteFreq(song, deg, octave) {
  const sc = SCALES[song.scale];
  const d = deg - 1, oct = Math.floor(d / 7), step = ((d % 7) + 7) % 7;
  const semis = sc[step] + 12 * (oct + (octave || 0));
  return 440 * Math.pow(2, (song.root + semis - 69) / 12);
}
function playLine(b, song, line, t0, step, type, vol, octave) {
  const toks = line.trim().split(/\s+/);
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk === "." || tk === "-") continue;
    let len = 1;
    while (i + len < toks.length && toks[i + len] === "-") len++;
    const f = noteFreq(song, parseInt(tk, 10), octave);
    tone(b, t0 + i * step, len * step * 0.95, f, f, type, vol, 0.01, Math.min(0.08, step * 0.4));
  }
}
function playDrums(b, pattern, t0, step, bars) {
  const sixteenth = step / 2;
  for (let bar = 0; bar < bars; bar++) {
    for (let i = 0; i < pattern.length; i++) {
      const t = t0 + (bar * pattern.length + i) * sixteenth, c = pattern[i];
      if (c === "k") { tone(b, t, 0.12, 130, 45, "sine", 0.7, 0.001, 0.08); }
      else if (c === "s") { noise(b, t, 0.1, 0.35, 0.6, 0.3, 0.001, 0.07, 100 + i); }
      else if (c === "h") { noise(b, t, 0.03, 0.12, 0.95, 0.95, 0.001, 0.02, 200 + i); }
    }
  }
}
function makeMusic(name) {
  const song = MUSIC[name] || MUSIC.menu;
  const step = 60 / song.bpm / 2;                 // one eighth note
  const len = song.a.trim().split(/\s+/).length;  // 32 eighths = 4 bars
  const total = step * len * 2;
  const b = newBuf(total + 0.05);
  playLine(b, song, song.a, 0, step, song.lead, 0.22, 0);
  playLine(b, song, song.b, step * len, step, song.lead, 0.22, 0);
  playLine(b, song, song.bass, 0, step, "tri", 0.3, -1);
  playLine(b, song, song.bass, step * len, step, "tri", 0.3, -1);
  playDrums(b, song.drums, 0, step, Math.round((len * 2) / 8));
  return finish(b, 0.7);
}

// 16-bit mono WAV file bytes, for players that want a file (Linux).
function wavBytes(samples) {
  const n = samples.length, out = new Uint8Array(44 + n * 2), v = new DataView(out.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return out;
}
