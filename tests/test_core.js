// Tests for the shared core: node tests/test_core.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const www = path.join(__dirname, "..", "www");
const code = ["games.js", "audio.js", "engine.js"].map(f => fs.readFileSync(path.join(www, f), "utf8")).join("\n;\n") +
  "\n;({ GAMES, GAME_ORDER, CHAPTERS, LEVELS, Session, newProfile, checkPassword, sha256, makeSound, makeMusic, SOUND_NAMES, MUSIC_NAMES, wavBytes, makeRng })";
const T = vm.runInNewContext(code, { console, Math, Date, unescape, encodeURIComponent, Float32Array, Uint8Array, DataView, Set });
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } };

// SHA-256 known answers
assert(T.sha256("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256 abc");
assert(T.sha256("") === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "sha256 empty");

// 25 games, every level, many rounds
assert(T.GAME_ORDER.length === 25, "25 games, got " + T.GAME_ORDER.length);
const sounds = new Set(T.SOUND_NAMES);
for (const id of T.GAME_ORDER) {
  const g = T.GAMES[id];
  assert(g && g.title && g.how && sounds.has(g.hit), "game " + id);
  for (let level = 1; level <= 3; level++) {
    const rng = T.makeRng(level * 1000 + id.length);
    for (let i = 0; i < 300; i++) {
      const r = g.round(rng, level, i);
      assert(Array.isArray(r.options) && r.options.length >= 2, id + " options " + JSON.stringify(r));
      assert(new Set(r.options).size === r.options.length, id + " duplicate options " + r.options);
      assert(r.answer >= 0 && r.answer < r.options.length, id + " answer index");
      assert(r.options.length <= T.LEVELS[level].options + 1, id + " too many options");
      assert(typeof r.text === "string" && r.text && typeof r.miss === "string", id + " text");
      for (const s of r.sounds) assert(sounds.has(s[0]), id + " unknown sound " + s[0]);
      assert(r.options.every(o => !/undefined|NaN/.test(o)) && !/undefined|NaN/.test(r.text + r.hint + r.miss), id + " bad words");
    }
  }
}

// Every sound and tune can be made
for (const n of T.SOUND_NAMES) { const s = T.makeSound(n); assert(s.length > 100 && s.every(x => Math.abs(x) <= 1), "sound " + n); }
for (const n of T.MUSIC_NAMES) { const m = T.makeMusic(n); assert(m.length > 22050 * 5, "music " + n); }
assert(T.wavBytes(T.makeSound("click")).length > 44, "wav");

// Play the whole story at each level, always answering right
for (let level = 1; level <= 3; level++) {
  const p = T.newProfile("Tester", "pw", level);
  assert(T.checkPassword(p, "pw") && !T.checkPassword(p, "no"), "password");
  const s = new T.Session(p, {}, 42 + level);
  let saves = 0; s.onSave = () => saves++;
  let guard = 0, seen = new Set();
  s.choose(0); // Start the story
  while (!p.story.finished && guard++ < 2000) {
    const scr = s.screen();
    seen.add(scr.kind);
    assert(scr.text && !/\{\w+\}|undefined/.test(scr.text), "screen text: " + scr.text);
    if (scr.kind === "round") { s.choose(s.state.round.answer); continue; }
    if (scr.kind === "opening" && scr.options.length === 3) { s.choose(1); continue; }
    s.choose(0);
  }
  assert(p.story.finished, "story finished at level " + level);
  assert(T.GAME_ORDER.every(id => p.best[id] === 3), "3 stars everywhere");
  assert(saves > 30, "saved often");
  for (const k of ["opening", "intro", "gameIntro", "round", "result", "outro", "ending"]) assert(seen.has(k), "saw " + k);
}
// Wrong answers and timeouts give no stars, and "Go on anyway" is offered
const p = T.newProfile("Kid", "", 1), s = new T.Session(p, { timer: 1 }, 7);
s.startGame("punch", "story");
assert(s.screen().timer === 30, "timer for little heroes");
while (s.state.at === "round") s.timeout();
assert(s.state.stars === 0 && s.screen().options.some(o => o.label === "Go on anyway"), "zero stars");
// Listen only hides the hint
const q = new T.Session(T.newProfile("Ears", "", 2), { listen: true }, 3);
q.startGame("punch", "free");
assert(!/left|right|middle/.test(q.screen().text), "listen only hides where: " + q.screen().text);
console.log("All core tests passed.");
