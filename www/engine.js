// SPDX-License-Identifier: GPL-3.0-or-later
// Thunder Ridge Heroes: players, saving, and the flow of the whole game.
// Copyright (C) 2026 carol. The screens on Linux, Windows and Android all ask
// this engine what to show, and tell it which choice was picked.
"use strict";

// ---------------------------------------------------------------- SHA-256
// For optional player passwords. Same result on every computer and phone.
function sha256(text) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const bytes = Array.from(unescape(encodeURIComponent(String(text))), c => c.charCodeAt(0));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 0xff);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const W = new Array(64);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

// ---------------------------------------------------------------- players
// The store is one object: { last, players: { key: profile } }. Linux keeps it
// in a file, Windows and Android in the browser's local storage.
function playerKey(name) { return String(name).trim().toLowerCase(); }
function newStore() { return { version: 1, last: null, players: {} }; }
function newProfile(name, password, level) {
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return {
    name: String(name).trim().slice(0, 30), level: [1, 2, 3].includes(level) ? level : 2,
    salt, hash: password ? sha256(salt + ":" + password) : "",
    story: { stage: "opening", page: 0, chapter: 0, game: 0, power: null, finished: false },
    best: {}, created: Date.now(), guest: false,
  };
}
function guestProfile(level) { const p = newProfile("Guest", "", level || 2); p.guest = true; return p; }
function checkPassword(p, password) { return !p.hash || sha256(p.salt + ":" + (password || "")) === p.hash; }
function setPassword(p, password) { p.hash = password ? sha256(p.salt + ":" + password) : ""; }
function fixProfile(p) {
  if (!p.story) p.story = {};
  const s = p.story;
  if (!["opening", "power", "intro", "outro", "ending", "games"].includes(s.stage)) s.stage = "opening";
  s.page = s.page | 0; s.chapter = Math.min(CHAPTERS.length - 1, Math.max(0, s.chapter | 0)); s.game = Math.max(0, s.game | 0);
  if (!p.best || typeof p.best !== "object") p.best = {};
  if (![1, 2, 3].includes(p.level)) p.level = 2;
  return p;
}
function totalStars(p) { return GAME_ORDER.reduce((n, id) => n + (p.best[id] || 0), 0); }

const SETTINGS_DEFAULTS = { music: true, musicVolume: 40, sounds: true, soundVolume: 90, speak: false,
  listen: false, timer: 0, large: false, contrast: false };

const HOW_TO_PLAY = [
  "How to play Thunder Ridge Heroes.",
  "Help the new hero and Tank the bulldog win back the Thunder Core from Baron Grimgear. There are 10 chapters and 25 mini games: fighting, racing, monster trucks, dinosaurs, fire trucks, superheroes, ninjas, space, the deep sea, dogs and a giant robot.",
  "Every game works with sound alone, with pictures alone, or with both. Sounds come from the left or the right, so wear headphones if you can. Press R, or the Hear again button, to hear the sounds again.",
  "Pick an answer with the buttons, or press its number key. Escape goes back to the menu. F1 shows this help. On a phone, tap the buttons.",
  "Each game gives up to 3 stars. Your story and your stars are saved by themselves, after every step.",
  "Levels: Little Hero for ages 4 to 6, Hero for ages 7 to 11, and Super Hero for ages 12 to adults. Change the level in Settings.",
  "Settings can also turn music, sound effects and reading aloud on or off, add a timer for a real challenge, or turn on Listen only, where the words do not tell you where things are, so you must use your ears.",
];

// ---------------------------------------------------------------- the flow
// A screen: { title, art, color, music, text, options: [{label, go}],
//             sounds: [[name, pan, delayMs]], cue (sounds that R repeats),
//             timer (seconds, 0 for none), kind }
class Session {
  constructor(profile, settings, seed) {
    this.p = fixProfile(profile);
    this.settings = Object.assign({}, SETTINGS_DEFAULTS, settings || {});
    this.rng = makeRng(seed || (Date.now() ^ 0x5bd1e995));
    this.state = { at: "home" };
    this.notice = "";
  }
  ctx() {
    const pw = POWERS.find(x => x.key === this.p.story.power);
    return { name: this.p.name, power: pw ? pw.name.toLowerCase() : "power" };
  }
  t(text) { return fill(text, this.ctx()); }

  // ---------- building screens
  screen() {
    const s = this.state;
    const scr = this["show_" + s.at](s);
    scr.kind = scr.kind || s.at;
    scr.sounds = scr.sounds || [];
    scr.cue = scr.cue || [];
    scr.timer = scr.timer || 0;
    scr.color = scr.color || "#263238";
    if (this.notice) { scr.text = this.notice + " " + scr.text; this.notice = ""; }
    return scr;
  }
  show_home() {
    const st = this.p.story, opts = [];
    const begun = !(st.stage === "opening" && st.page === 0) || st.finished;
    if (st.finished) opts.push({ label: "Play the story again", go: () => this.restartStory() });
    else opts.push({ label: begun ? "Continue the story" : "Start the story", go: () => this.resumeStory() });
    if (begun && !st.finished) opts.push({ label: "Start the story over", go: () => this.restartStory() });
    opts.push({ label: "Play any mini game", go: () => this.go({ at: "free" }) });
    opts.push({ label: "My scores", go: () => this.go({ at: "scores" }) });
    opts.push({ label: "How to play", go: () => this.go({ at: "howto" }) });
    opts.push({ label: "Settings", go: () => ({ action: "settings" }) });
    opts.push({ label: this.p.guest ? "Sign in or make a player" : "Switch player", go: () => ({ action: "switch" }) });
    const where = st.finished ? "You finished the story. You are the Hero of Thunder Ridge!"
      : begun ? "You are in chapter " + (st.chapter + 1) + " of " + CHAPTERS.length + ": " + CHAPTERS[st.chapter].title + "." : "A new adventure is waiting.";
    return { title: GAME_NAME, art: "⚡ 🦸 🐶 🏎️ 🛻 🤖", music: "menu", color: "#0d47a1",
      text: "Welcome, " + this.p.name + "! " + where + " You have " + totalStars(this.p) + " of " + GAME_ORDER.length * 3 + " stars. Level: " + LEVELS[this.p.level].name + ".",
      options: opts };
  }
  show_opening(s) {
    const page = this.p.story.page;
    const last = page >= OPENING.length - 1;
    if (!last) return { title: "The Story Begins", art: "⛰️ 💎 ⚡", music: "menu", color: "#283593",
      text: this.t(OPENING[page]), options: [{ label: "Next", go: () => { this.p.story.page++; this.save(); return this.go({ at: "opening" }); } }] };
    return { title: "Choose Your Power", art: "⚡ 💪 🛡️", music: "menu", color: "#283593", text: this.t(OPENING[page]),
      options: POWERS.map(pw => ({ label: pw.name, go: () => {
        this.p.story.power = pw.key; this.p.story.stage = "intro"; this.p.story.chapter = 0; this.p.story.game = 0;
        this.notice = pw.says + " Tank barks: Woof! Woof!"; this.save(); return this.go({ at: "intro" });
      } })) };
  }
  show_intro() {
    const ch = CHAPTERS[this.p.story.chapter];
    const g = GAMES[ch.games[this.p.story.game] || ch.games[0]];
    return { title: "Chapter " + (this.p.story.chapter + 1) + ": " + ch.title, art: ch.art, music: ch.music, color: ch.color,
      text: ch.intro.map(x => this.t(x)).join(" "),
      options: [{ label: "Start: " + g.title, go: () => { this.p.story.stage = "games"; this.save(); return this.go({ at: "gameIntro", id: g.id, mode: "story" }); } },
        { label: "Back to the menu", go: () => this.go({ at: "home" }) }] };
  }
  show_gameIntro(s) {
    const g = GAMES[s.id], ch = CHAPTERS.find(c => c.id === g.chapter);
    const best = this.p.best[g.id] || 0;
    return { title: g.title, art: ch.art, music: g.music, color: ch.color,
      text: this.t(g.how) + " There are " + LEVELS[this.p.level].rounds + " rounds." + (best ? " Your best: " + best + " of 3 stars." : ""),
      options: [{ label: "Play " + g.title, go: () => this.startGame(g.id, s.mode) },
        { label: s.mode === "story" ? "Back to the menu" : "Back to the game list", go: () => this.go({ at: s.mode === "story" ? "home" : "free" }) }] };
  }
  show_round(s) {
    const g = GAMES[s.id], ch = CHAPTERS.find(c => c.id === g.chapter), r = s.round;
    const head = (s.feedback ? s.feedback + " " : "") + "Round " + (s.n + 1) + " of " + s.total + ". ";
    const text = head + this.t(r.text) + (!this.settings.listen && r.hint ? " " + this.t(r.hint) : "");
    const lead = s.feedbackSounds || [];
    const delay = lead.length ? 700 : 0;
    const cue = r.sounds.map(x => [x[0], x[1], x[2]]);
    const secs = [0, 20, 8][this.settings.timer | 0] || 0;
    return { title: g.title + " (" + s.right + " right)", art: r.art, music: g.music, color: ch.color, text,
      options: r.options.map((label, i) => ({ label, go: () => this.answer(i) })),
      sounds: lead.concat(cue.map(x => [x[0], x[1], x[2] + delay])), cue,
      timer: secs ? Math.round(secs * (this.p.level === 1 ? 1.5 : 1)) : 0, kind: "round" };
  }
  show_result(s) {
    const g = GAMES[s.id], ch = CHAPTERS.find(c => c.id === g.chapter);
    const stars = s.stars, best = this.p.best[g.id] || 0;
    const words = stars === 3 ? "Amazing! A perfect hero!" : stars === 2 ? "Great job, hero!" : stars === 1 ? "Good try! You earned a star." : "Oh no, no stars this time. Heroes never give up!";
    const opts = [];
    if (s.mode === "story") {
      if (stars > 0) opts.push({ label: "Go on with the story", go: () => this.nextInStory() });
      opts.push({ label: "Play again", go: () => this.startGame(g.id, "story") });
      if (stars === 0) opts.push({ label: "Go on anyway", go: () => this.nextInStory() });
    } else {
      opts.push({ label: "Play again", go: () => this.startGame(g.id, "free") });
      opts.push({ label: "Back to the game list", go: () => this.go({ at: "free" }) });
    }
    opts.push({ label: "Back to the menu", go: () => this.go({ at: "home" }) });
    return { title: g.title + ": " + stars + (stars === 1 ? " star" : " stars"), art: "⭐".repeat(stars) || "💪", music: "victory", color: ch.color,
      text: (s.feedback ? s.feedback + " " : "") + "You got " + s.right + " of " + s.total + " right. " + words + " " + stars + " of 3 stars." + (stars > s.oldBest && s.oldBest > 0 ? " That is a new best!" : "") + (best ? " Your best is " + best + " stars." : ""),
      options: opts, sounds: (s.feedbackSounds || []).concat(stars ? [["star", 0, 800]] : [["wrong", 0, 800]]) };
  }
  show_outro() {
    const ch = CHAPTERS[this.p.story.chapter];
    const last = this.p.story.chapter >= CHAPTERS.length - 1;
    return { title: ch.title + ": Chapter Complete!", art: "🏅 " + ch.art, music: "victory", color: ch.color,
      text: this.t(ch.outro || ""), sounds: [["badge", 0, 0]],
      options: [{ label: last ? "See the ending" : "Next chapter", go: () => this.afterOutro() },
        { label: "Back to the menu", go: () => this.go({ at: "home" }) }] };
  }
  show_ending() {
    const page = this.p.story.page;
    const last = page >= ENDING.length - 1;
    return { title: last ? "The Hero of Thunder Ridge" : "The End of the Story", art: last ? "🎉 🏆 🦸 🐶 🎆" : "🤖 💎 ⛰️", music: "victory", color: "#f9a825",
      text: this.t(ENDING[page]), sounds: last ? [["cheer", 0, 0]] : [],
      options: [last ? { label: "Back to the menu", go: () => { this.p.story.finished = true; this.save(); return this.go({ at: "home" }); } }
        : { label: "Next", go: () => { this.p.story.page++; this.save(); return this.go({ at: "ending" }); } }] };
  }
  show_free() {
    const opts = GAME_ORDER.map(id => {
      const g = GAMES[id], b = this.p.best[id] || 0;
      return { label: g.title + ", " + (b ? b + (b === 1 ? " star" : " stars") : "not played yet"), go: () => this.go({ at: "gameIntro", id, mode: "free" }) };
    });
    opts.push({ label: "Back to the menu", go: () => this.go({ at: "home" }) });
    return { title: "Play Any Mini Game", art: "🎮", music: "menu", color: "#1b5e20",
      text: "Pick one of the " + GAME_ORDER.length + " mini games. You have " + totalStars(this.p) + " of " + GAME_ORDER.length * 3 + " stars.", options: opts };
  }
  show_scores() {
    const lines = CHAPTERS.map((ch, i) => "Chapter " + (i + 1) + ", " + ch.title + ": " +
      ch.games.map(id => GAMES[id].title + " " + (this.p.best[id] || 0)).join(", ") + ".");
    const st = this.p.story;
    const story = st.finished ? "You finished the whole story!" : "Story: chapter " + (st.chapter + 1) + " of " + CHAPTERS.length + ".";
    return { title: "My Scores", art: "🏆", music: "menu", color: "#4e342e",
      text: this.p.name + ", you have " + totalStars(this.p) + " of " + GAME_ORDER.length * 3 + " stars. " + story + " Stars for each game, out of 3: " + lines.join(" "),
      options: [{ label: "Back to the menu", go: () => this.go({ at: "home" }) }] };
  }
  show_howto() {
    return { title: "How to Play", art: "❓ 🎧 ⭐", music: "menu", color: "#37474f", text: HOW_TO_PLAY.join(" "),
      options: [{ label: "Back to the menu", go: () => this.go({ at: "home" }) }] };
  }

  // ---------- moving around
  go(state) { this.state = state; return null; }
  save() { if (this.onSave) this.onSave(this.p); }
  choose(i) {
    const scr = this.screen();
    const opt = scr.options[i];
    if (!opt) return null;
    return opt.go() || null;
  }
  back() { return this.go({ at: "home" }); }
  resumeStory() {
    const st = this.p.story;
    if (st.stage === "opening" || st.stage === "power") return this.go({ at: "opening" });
    if (st.stage === "games") {
      const ch = CHAPTERS[st.chapter];
      if (st.game >= ch.games.length) { st.stage = "outro"; return this.go({ at: "outro" }); }
      return this.go({ at: "gameIntro", id: ch.games[st.game], mode: "story" });
    }
    if (st.stage === "outro") return this.go({ at: "outro" });
    if (st.stage === "ending") return this.go({ at: "ending" });
    return this.go({ at: "intro" });
  }
  restartStory() {
    this.p.story = { stage: "opening", page: 0, chapter: 0, game: 0, power: null, finished: this.p.story.finished };
    this.p.story.finished = false;
    this.save();
    return this.go({ at: "opening" });
  }
  startGame(id, mode) {
    const s = { at: "round", id, mode, n: 0, right: 0, total: LEVELS[this.p.level].rounds, feedback: "", feedbackSounds: [] };
    s.round = GAMES[id].round(this.rng, this.p.level, 0);
    return this.go(s);
  }
  answer(i) {
    const s = this.state, g = GAMES[s.id], r = s.round;
    const ok = i === r.answer;
    if (ok) { s.right++; s.feedback = pick(this.rng, ["Yes!", "Great!", "Awesome!", "Nice one!", "Super!", "Bullseye!"]); s.feedbackSounds = [["correct", 0, 0], [g.hit, 0, 150]]; }
    else if (i === -1) { s.feedback = "Too slow! " + this.t(r.miss); s.feedbackSounds = [["timeout", 0, 0]]; }
    else { s.feedback = "Not quite. " + this.t(r.miss); s.feedbackSounds = [["wrong", 0, 0]]; }
    s.n++;
    if (s.n >= s.total) return this.finishGame();
    s.round = g.round(this.rng, this.p.level, s.n);
    return null;
  }
  timeout() { if (this.state.at === "round") this.answer(-1); return null; }
  finishGame() {
    const s = this.state;
    const ratio = s.right / s.total;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;
    const oldBest = this.p.best[s.id] || 0;
    if (stars > oldBest) this.p.best[s.id] = stars;
    this.save();
    return this.go({ at: "result", id: s.id, mode: s.mode, right: s.right, total: s.total, stars, oldBest,
      feedback: s.feedback, feedbackSounds: s.feedbackSounds });
  }
  nextInStory() {
    const st = this.p.story, ch = CHAPTERS[st.chapter];
    st.game++;
    if (st.game < ch.games.length) { st.stage = "games"; this.save(); return this.go({ at: "gameIntro", id: ch.games[st.game], mode: "story" }); }
    if (st.chapter >= CHAPTERS.length - 1) { st.stage = "ending"; st.page = 0; this.save(); return this.go({ at: "ending" }); }
    st.stage = "outro"; this.save();
    return this.go({ at: "outro" });
  }
  afterOutro() {
    const st = this.p.story;
    if (st.chapter >= CHAPTERS.length - 1) { st.stage = "ending"; st.page = 0; this.save(); return this.go({ at: "ending" }); }
    st.chapter++; st.game = 0; st.stage = "intro"; this.save();
    return this.go({ at: "intro" });
  }
}
