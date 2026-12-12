// SPDX-License-Identifier: GPL-3.0-or-later
// Thunder Ridge Heroes for Windows and Android (a web page that runs offline).
// Copyright (C) 2026 carol. The story and games come from games.js and
// engine.js, the same files the Linux version uses.
(function () {
"use strict";

const KEY = "thunderRidgeHeroes";
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- saving
function loadStore() {
  try {
    const st = JSON.parse(localStorage.getItem(KEY));
    if (st && st.players) { st.settings = Object.assign({}, SETTINGS_DEFAULTS, st.settings || {}); return st; }
  } catch (e) { /* new store */ }
  const st = newStore();
  st.settings = Object.assign({}, SETTINGS_DEFAULTS);
  st.firstRun = true;
  return st;
}
function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full or blocked */ } }

const store = loadStore();
const settings = store.settings;
let session = null, lastCue = [], timerId = 0;

// ---------------------------------------------------------------- sound
const Sound = {
  ctx: null, cache: {}, music: null, song: null, musicGain: null, timers: [],
  ready() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return true;
  },
  buffer(name) {
    if (!this.cache[name]) {
      const data = name.startsWith("music_") ? makeMusic(name.slice(6)) : makeSound(name);
      const b = this.ctx.createBuffer(1, data.length, RATE);
      b.getChannelData(0).set(data);
      this.cache[name] = b;
    }
    return this.cache[name];
  },
  play(name, pan) {
    if (!settings.sounds || !this.ready()) return;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = this.buffer(name);
    gain.gain.value = settings.soundVolume / 100;
    let node = src;
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan || 0; src.connect(p); node = p; }
    node.connect(gain); gain.connect(this.ctx.destination);
    src.start();
  },
  playList(list) {
    this.cancel();
    for (const [name, pan, delay] of list) {
      if (!delay) this.play(name, pan);
      else this.timers.push(setTimeout(() => this.play(name, pan), delay));
    }
  },
  cancel() { this.timers.forEach(clearTimeout); this.timers = []; },
  playMusic(name) {
    if (this.song === name && this.music) return;
    this.stopMusic();
    this.song = name;
    if (!name || !settings.music || !this.ready()) return;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = this.buffer("music_" + name);
    src.loop = true;
    gain.gain.value = settings.musicVolume / 100;
    src.connect(gain); gain.connect(this.ctx.destination);
    src.start();
    this.music = src; this.musicGain = gain;
  },
  stopMusic() { if (this.music) { try { this.music.stop(); } catch (e) { /* stopped */ } this.music = null; } },
  refresh() { const s = this.song; this.stopMusic(); this.song = null; this.playMusic(s); },
};

// ---------------------------------------------------------------- speech
function say(text, force) {
  if (!settings.speak && !force) return;
  if (window.AppNative && AppNative.speak) { AppNative.speak(String(text), 1.0, true); return; }
  if (window.speechSynthesis) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.rate = 0.95;
    speechSynthesis.speak(u);
  }
}
function stopSpeech() {
  if (window.AppNative && AppNative.stop) AppNative.stop();
  else if (window.speechSynthesis) speechSynthesis.cancel();
}
function announce(text) { $("live").textContent = text; say(text, true); }

// ---------------------------------------------------------------- page parts
function applyLook(color) {
  document.body.classList.toggle("large", !!settings.large);
  document.body.classList.toggle("contrast", !!settings.contrast);
  if (color) document.documentElement.style.setProperty("--bg", color);
}
function page(title, art, text, inGame) {
  stopTimer();
  $("title").textContent = title;
  document.title = title + " - " + GAME_NAME;
  $("art").textContent = art || "";
  $("text").textContent = text;
  $("choices").innerHTML = "";
  $("form").hidden = true; $("form").innerHTML = "";
  $("again").hidden = !inGame; $("menu").hidden = !inGame;
}
function addChoice(label, fn, number) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = number ? number + ". " + label : label;
  b.addEventListener("click", () => { Sound.ready(); fn(); });
  $("choices").appendChild(b);
  return b;
}
function focusText() { setTimeout(() => $("text").focus(), 30); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c])); }

// ---------------------------------------------------------------- first run, sign in
function firstRun() {
  page(GAME_NAME, "⚡ 🦸 🐶", "Welcome to Thunder Ridge Heroes! Do you use a screen reader, like TalkBack, Narrator or NVDA?");
  addChoice("Yes, I use a screen reader. The game will not read aloud by itself.", () => { settings.speak = false; done(); }, 1);
  addChoice("No. Please read everything aloud.", () => { settings.speak = true; done(); }, 2);
  function done() { delete store.firstRun; saveStore(); signIn(); }
  focusText();
}
function signIn() {
  session = null;
  Sound.cancel();
  Sound.playMusic("menu");
  applyLook("#0d47a1");
  const keys = Object.keys(store.players).sort();
  page(GAME_NAME, "⚡ 🦸 🐶 🏎️ 🛻 🤖", "Who is playing? " + (keys.length ? "Pick your name, make a new player, or play as a guest." : "Make a new player so your story and stars are saved, or play as a guest."));
  let n = 1;
  for (const k of keys) {
    const p = fixProfile(store.players[k]);
    addChoice(p.name + (p.hash ? " (password)" : "") + ", " + totalStars(p) + " stars", () => pickPlayer(k), n++);
  }
  addChoice("New player", newPlayer, n++);
  addChoice("Play as a guest (not saved)", () => start(guestProfile(2)), n++);
  focusText();
  say($("text").textContent);
}
function showForm(title, html, onSubmit, submitLabel) {
  page(title, "", "");
  $("text").textContent = title;
  const f = $("form");
  f.innerHTML = "<form>" + html + "<p><button type='submit'>" + esc(submitLabel) + "</button> <button type='button' id='cancel'>Cancel</button></p></form>";
  f.hidden = false;
  const form = f.querySelector("form");
  form.addEventListener("submit", ev => { ev.preventDefault(); Sound.ready(); onSubmit(form); });
  f.querySelector("#cancel").addEventListener("click", () => (session ? render() : signIn()));
  const first = f.querySelector("input, select");
  setTimeout(() => (first || $("text")).focus(), 30);
}
function pickPlayer(key) {
  const p = store.players[key];
  if (!p.hash) { start(p); return; }
  showForm("Password for " + p.name, "<label>Password <input type='password' name='pw' autocomplete='current-password'></label>", form => {
    if (checkPassword(p, form.pw.value)) start(p);
    else { Sound.play("wrong", 0); announce("That password is not right. Try again."); form.pw.value = ""; form.pw.focus(); }
  }, "Sign in");
}
function newPlayer() {
  const levels = [1, 2, 3].map(l => "<label><input type='radio' name='level' value='" + l + "'" + (l === 2 ? " checked" : "") + "> " +
    esc(LEVELS[l].name + ", " + LEVELS[l].ages) + "</label>").join("");
  showForm("New player", "<label>Your hero name <input type='text' name='name' maxlength='30' autocomplete='nickname'></label>" +
    "<label>Password (you can leave this empty) <input type='password' name='pw' autocomplete='new-password'></label>" +
    "<fieldset><legend>Who is playing?</legend>" + levels + "</fieldset>", form => {
    const name = form.name.value.trim();
    if (!name) { announce("Please type a name."); form.name.focus(); return; }
    const key = playerKey(name);
    if (store.players[key]) { announce("There is already a player called " + name + ". Pick another name."); form.name.focus(); return; }
    const p = newProfile(name, form.pw.value, parseInt(form.level.value, 10));
    store.players[key] = p;
    saveStore();
    start(p);
  }, "Create player");
}

// ---------------------------------------------------------------- playing
function start(p) {
  if (!p.guest) store.last = playerKey(p.name);
  session = new Session(p, settings);
  session.onSave = () => { if (!p.guest) saveStore(); };
  saveStore();
  render();
}
function render() {
  const scr = session.screen();
  applyLook(scr.color);
  page(scr.title, scr.art, scr.text, scr.kind !== "home");
  scr.options.forEach((o, i) => addChoice(o.label, () => pickChoice(i), i + 1));
  Sound.playMusic(scr.music);
  Sound.playList(scr.sounds);
  lastCue = scr.cue.length ? scr.cue : scr.sounds;
  $("again").hidden = scr.kind !== "round";
  if (scr.timer) startTimer(scr.timer);
  focusText();
  say(scr.text + " " + scr.options.map((o, i) => (i + 1) + ", " + o.label).join(". "));
}
function pickChoice(i) {
  Sound.play("click", 0);
  const r = session.choose(i);
  if (r && r.action === "settings") { openSettings(); return; }
  if (r && r.action === "switch") { signIn(); return; }
  render();
}
function replay() { if (lastCue.length) Sound.playList(lastCue); }
function toMenu() { if (session) { session.back(); render(); } }
function help() {
  if (session) { session.go({ at: "howto" }); render(); return; }
  announce(HOW_TO_PLAY.join(" "));
}
function startTimer(secs) {
  let left = secs * 10;
  $("timer").hidden = false;
  $("timerText").textContent = secs + " seconds";
  timerId = setInterval(() => {
    left--;
    $("timerBar").value = Math.max(0, (left / (secs * 10)) * 100);
    if (left % 10 === 0) { $("timerText").textContent = left / 10 + " seconds"; if (left > 0 && left <= 30) Sound.play("tick", 0); }
    if (left <= 0) { stopTimer(); session.timeout(); render(); }
  }, 100);
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = 0; } $("timer").hidden = true; }

// ---------------------------------------------------------------- settings
function openSettings() {
  const p = session && session.p;
  const box = (name, label) => "<label><input type='checkbox' name='" + name + "'" + (settings[name] ? " checked" : "") + "> " + esc(label) + "</label>";
  const range = (name, label) => "<label>" + esc(label) + " <input type='range' min='0' max='100' step='5' name='" + name + "' value='" + settings[name] + "'></label>";
  const timer = ["No timer", "Relaxed timer (20 seconds)", "Fast timer (8 seconds)"].map((t, i) => "<option value='" + i + "'" + ((settings.timer | 0) === i ? " selected" : "") + ">" + t + "</option>").join("");
  let html = box("music", "Music") + range("musicVolume", "Music volume") + box("sounds", "Sound effects") + range("soundVolume", "Sound effects volume") +
    box("speak", "Read aloud (for players without a screen reader)") + box("listen", "Listen only: the words do not say where things are") +
    box("large", "Large text") + box("contrast", "High contrast") + "<label>Timer for answers <select name='timer'>" + timer + "</select></label>";
  if (p) {
    html += "<label>Level for " + esc(p.name) + " <select name='level'>" + [1, 2, 3].map(l => "<option value='" + l + "'" + (p.level === l ? " selected" : "") + ">" + esc(LEVELS[l].name + ", " + LEVELS[l].ages) + "</option>").join("") + "</select></label>";
    if (!p.guest) html += "<label>New password for " + esc(p.name) + " (leave empty to keep it; type a space to remove it) <input type='password' name='pw' autocomplete='new-password'></label>";
  }
  showForm("Settings", html, form => {
    for (const k of ["music", "sounds", "speak", "listen", "large", "contrast"]) settings[k] = form[k].checked;
    settings.musicVolume = +form.musicVolume.value; settings.soundVolume = +form.soundVolume.value; settings.timer = +form.timer.value;
    if (p) { p.level = +form.level.value; if (form.pw && form.pw.value) setPassword(p, form.pw.value.trim()); session.settings = settings; }
    saveStore(); Sound.refresh(); applyLook();
    if (session) render(); else signIn();
  }, "Save");
}

// ---------------------------------------------------------------- keys
document.addEventListener("keydown", ev => {
  const typing = ev.target && /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName);
  if (ev.key === "F1") { ev.preventDefault(); help(); return; }
  if (ev.key === "F2") { ev.preventDefault(); settings.speak = !settings.speak; saveStore(); announce("Reading aloud " + (settings.speak ? "on" : "off")); return; }
  if (ev.key === "F3") { ev.preventDefault(); settings.sounds = !settings.sounds; saveStore(); announce("Sound effects " + (settings.sounds ? "on" : "off")); return; }
  if (ev.key === "F4") { ev.preventDefault(); settings.music = !settings.music; saveStore(); Sound.refresh(); announce("Music " + (settings.music ? "on" : "off")); return; }
  if (typing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (ev.key === "Escape") { stopSpeech(); if (session && session.state.at !== "home") toMenu(); return; }
  if (ev.key === "r" || ev.key === "R") { replay(); return; }
  if (/^[0-9]$/.test(ev.key)) {
    const n = ev.key === "0" ? 10 : +ev.key;
    const kids = $("choices").children;
    if (n <= kids.length) { ev.preventDefault(); kids[n - 1].click(); }
  }
});
$("again").addEventListener("click", replay);
$("menu").addEventListener("click", toMenu);
$("help").addEventListener("click", help);
$("settings").addEventListener("click", openSettings);
document.addEventListener("pointerdown", () => Sound.ready(), { once: true });

// For the automatic test: ?selftest plays the whole story and writes the result.
function selfTest() {
  const out = [];
  const p = newProfile("Web Tester", "", 3);
  store.players[playerKey(p.name)] = p;
  settings.sounds = false; settings.music = false; settings.speak = false;
  start(p);
  $("choices").children[0].click();
  let guard = 0;
  while (!p.story.finished && guard++ < 500) {
    const kids = $("choices").children;
    if (session.state.at === "round") { kids[session.state.round.answer].click(); continue; }
    if (session.state.at === "opening" && kids.length === 3) { kids[0].click(); continue; }
    kids[0].click();
  }
  out.push(p.story.finished ? "ok story" : "FAIL story");
  out.push(totalStars(p) === 75 ? "ok stars" : "FAIL stars " + totalStars(p));
  out.push(JSON.parse(localStorage.getItem(KEY)).players["web tester"].story.finished ? "ok saved" : "FAIL saved");
  document.title = out.some(x => x.startsWith("FAIL")) ? "SELFTEST FAILED " + out.join(", ") : "SELFTEST PASSED";
  document.body.setAttribute("data-selftest", document.title);
}

if (/selftest/.test(location.search)) { localStorage.removeItem(KEY); selfTest(); }
else if (store.firstRun) firstRun();
else signIn();
})();
