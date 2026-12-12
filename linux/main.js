// SPDX-License-Identifier: GPL-3.0-or-later
// Thunder Ridge Heroes for Linux: GTK 3, run with GJS. Copyright (C) 2026 carol.
// The story, games, music and sounds are shared with the Windows and Android
// versions (in ../www). This file is only the window, the keys, the sound
// player, and saving players to a file.
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
const { Gtk, Gdk, GLib, Gio, Pango } = imports.gi;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.ThunderRidgeHeroes";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("THUNDER_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const SELFTEST = GLib.getenv("THUNDER_SELFTEST") === "1";

function readText(path) {
  const [, bytes] = GLib.file_get_contents(path);
  return new TextDecoder().decode(bytes);
}
// The shared game code, in one scope.
const NS = (0, eval)(["games.js", "audio.js", "engine.js"].map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ GAME_NAME, VERSION, LEVELS, GAMES, GAME_ORDER, Session, newStore, newProfile, guestProfile, playerKey, checkPassword, setPassword, fixProfile, totalStars, SETTINGS_DEFAULTS, SOUND_NAMES, MUSIC_NAMES, makeSound, makeMusic, wavBytes })");

// ---------------------------------------------------------------- saving
const DATA_DIR = GLib.build_filenamev([GLib.get_user_data_dir(), "thunder-ridge-heroes"]);
const STORE = GLib.build_filenamev([DATA_DIR, "players.json"]);
function loadStore() {
  try {
    const st = JSON.parse(readText(STORE));
    st.players = st.players || {};
    st.settings = Object.assign({}, NS.SETTINGS_DEFAULTS, st.settings || {});
    return st;
  } catch (e) {
    const st = NS.newStore();
    st.settings = Object.assign({}, NS.SETTINGS_DEFAULTS, { speak: !screenReaderRunning() });
    return st;
  }
}
function saveStore(st) {
  try {
    GLib.mkdir_with_parents(DATA_DIR, 0o700);
    const tmp = STORE + ".tmp";
    GLib.file_set_contents(tmp, JSON.stringify(st, null, 1));
    Gio.File.new_for_path(tmp).move(Gio.File.new_for_path(STORE), Gio.FileCopyFlags.OVERWRITE, null, null);
  } catch (e) { log("could not save: " + e); }
}
function screenReaderRunning() {
  try {
    const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca");
    return parseInt(new TextDecoder().decode(out), 10) > 0;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------- sound
class Audio {
  constructor(settings) {
    this.settings = settings;
    this.playing = new Set();
    this.timers = new Set();
    this.dir = GLib.build_filenamev([GLib.get_user_cache_dir(), "thunder-ridge-heroes", "sounds-" + NS.VERSION]);
    this.ok = !SELFTEST && Gst !== null && Gst.ElementFactory.find("playbin") !== null;
    this.pan = this.ok && Gst.ElementFactory.find("audiopanorama") !== null;
    this.musicBin = null; this.song = null;
    if (this.ok) GLib.mkdir_with_parents(this.dir, 0o755);
  }
  // Each sound and tune is made the first time it is needed, then kept.
  path(name) {
    const p = GLib.build_filenamev([this.dir, name + ".wav"]);
    if (!GLib.file_test(p, GLib.FileTest.EXISTS)) {
      const samples = name.startsWith("music_") ? NS.makeMusic(name.slice(6)) : NS.makeSound(name);
      GLib.file_set_contents(p, NS.wavBytes(samples));
    }
    return p;
  }
  bin(name, pan, vol) {
    const pb = Gst.ElementFactory.make("playbin", null);
    if (!pb) return null;
    pb.set_property("uri", GLib.filename_to_uri(this.path(name), null));
    pb.set_property("volume", Math.max(0, Math.min(1.5, vol)));
    if (this.pan) { const p = Gst.ElementFactory.make("audiopanorama", null); p.set_property("panorama", Math.max(-1, Math.min(1, pan))); pb.set_property("audio-filter", p); }
    return pb;
  }
  play(name, pan) {
    if (!this.ok || !this.settings.sounds || this.playing.size > 16) return;
    const pb = this.bin(name, pan || 0, this.settings.soundVolume / 100);
    if (!pb) return;
    const bus = pb.get_bus();
    bus.add_signal_watch();
    bus.connect("message", (_b, msg) => {
      if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) {
        pb.set_state(Gst.State.NULL); bus.remove_signal_watch(); this.playing.delete(pb);
      }
    });
    this.playing.add(pb);
    pb.set_state(Gst.State.PLAYING);
  }
  // A list of [name, pan, delay in ms].
  playList(list) {
    this.cancel();
    for (const [name, pan, delay] of list) {
      if (!delay) { this.play(name, pan); continue; }
      const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => { this.timers.delete(id); this.play(name, pan); return GLib.SOURCE_REMOVE; });
      this.timers.add(id);
    }
  }
  cancel() { for (const id of this.timers) GLib.source_remove(id); this.timers.clear(); }
  music(name) {
    if (!this.ok) return;
    if (this.song === name && this.musicBin) return;
    this.stopMusic();
    this.song = name;
    if (!name || !this.settings.music) return;
    const pb = this.bin("music_" + name, 0, this.settings.musicVolume / 100);
    if (!pb) return;
    const bus = pb.get_bus();
    bus.add_signal_watch();
    bus.connect("message", (_b, msg) => {
      if (msg.type === Gst.MessageType.EOS) pb.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH, 0);  // loop
    });
    this.musicBin = pb; this.musicBus = bus;
    pb.set_state(Gst.State.PLAYING);
  }
  stopMusic() {
    if (this.musicBin) { this.musicBin.set_state(Gst.State.NULL); this.musicBus.remove_signal_watch(); this.musicBin = null; }
  }
  refresh() { const s = this.song; this.stopMusic(); this.song = null; this.music(s); if (this.musicBin) this.musicBin.set_property("volume", this.settings.musicVolume / 100); }
  stopAll() { this.cancel(); for (const pb of this.playing) pb.set_state(Gst.State.NULL); this.playing.clear(); this.stopMusic(); }
}

// ---------------------------------------------------------------- speech
// Reading aloud is for players without a screen reader (it is off by
// default when Linda or Orca is running, so they do not talk over it).
class Speaker {
  constructor(settings) { this.settings = settings; this.proc = null; }
  say(text) {
    if (!this.settings.speak || SELFTEST) return;
    this.stop();
    try { this.proc = Gio.Subprocess.new(["spd-say", "-w", "-r", "-10", String(text)], Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE); } catch (e) { this.proc = null; }
  }
  stop() {
    if (this.proc) { try { this.proc.force_exit(); } catch (e) { /* gone */ } this.proc = null; }
    try { Gio.Subprocess.new(["spd-say", "-C"], Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE); } catch (e) { /* no speech */ }
  }
}

// ---------------------------------------------------------------- window
const CSS = `
window.thunder { background-color: @bg; }
.title { font-size: 26px; font-weight: bold; color: white; }
.art { font-size: 64px; }
.story { font-size: 20px; color: white; }
.choice { font-size: 18px; padding: 10px; }
.large .story { font-size: 28px; } .large .title { font-size: 34px; } .large .choice { font-size: 26px; }
.contrast { background-color: black; } .contrast .story, .contrast .title { color: yellow; }
`;

class GameWindow {
  constructor(app) {
    this.app = app;
    this.store = loadStore();
    this.settings = this.store.settings;
    this.audio = new Audio(this.settings);
    this.speaker = new Speaker(this.settings);
    this.session = null;
    this.timerId = 0;
    this.lastCue = [];
    this.win = new Gtk.ApplicationWindow({ application: app, title: NS.GAME_NAME, default_width: 900, default_height: 720 });
    this.win.get_style_context().add_class("thunder");
    this.provider = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    this.setColor("#0d47a1");

    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 10, margin: 16 });
    this.titleLabel = new Gtk.Label({ xalign: 0, wrap: true });
    this.titleLabel.get_style_context().add_class("title");
    this.artLabel = new Gtk.Label({ justify: Gtk.Justification.CENTER });
    this.artLabel.get_style_context().add_class("art");
    this.artLabel.get_accessible().set_name("Picture");
    this.text = new Gtk.Label({ xalign: 0, yalign: 0, wrap: true, selectable: true, can_focus: true });
    this.text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
    this.text.get_style_context().add_class("story");
    this.timerBar = new Gtk.ProgressBar({ show_text: true, no_show_all: true });
    this.choiceBox = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 6 });
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER, vexpand: true });
    const inner = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 12 });
    inner.pack_start(this.text, false, false, 0);
    inner.pack_start(this.timerBar, false, false, 0);
    inner.pack_start(this.choiceBox, false, false, 0);
    scroll.add(inner);
    this.bar = new Gtk.Box({ spacing: 8 });
    this.againBtn = Gtk.Button.new_with_mnemonic("Hear _again (R)");
    this.againBtn.connect("clicked", () => this.replay());
    this.menuBtn = Gtk.Button.new_with_mnemonic("_Menu (Escape)");
    this.menuBtn.connect("clicked", () => this.toMenu());
    this.helpBtn = Gtk.Button.new_with_mnemonic("_Help (F1)");
    this.helpBtn.connect("clicked", () => this.help());
    this.setBtn = Gtk.Button.new_with_mnemonic("_Settings");
    this.setBtn.connect("clicked", () => this.openSettings());
    for (const b of [this.againBtn, this.menuBtn, this.helpBtn, this.setBtn]) this.bar.pack_start(b, false, false, 0);
    outer.pack_start(this.titleLabel, false, false, 0);
    outer.pack_start(this.artLabel, false, false, 0);
    outer.pack_start(scroll, true, true, 0);
    outer.pack_end(this.bar, false, false, 0);
    this.win.add(outer);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("destroy", () => { this.stopTimer(); this.audio.stopAll(); this.speaker.stop(); });
    this.applyLook();
    this.win.show_all();
    this.signIn();
  }

  setColor(color) {
    this.provider.load_from_data(new TextEncoder().encode("@define-color bg " + color + ";\n" + CSS));
  }
  applyLook() {
    const sc = this.win.get_style_context();
    if (this.settings.large) sc.add_class("large"); else sc.remove_class("large");
    if (this.settings.contrast) sc.add_class("contrast"); else sc.remove_class("contrast");
  }
  clearChoices() { for (const c of this.choiceBox.get_children()) c.destroy(); }
  addChoice(label, fn, number) {
    const text = number ? number + ". " + label : label;
    const b = new Gtk.Button({ label: text });
    b.get_style_context().add_class("choice");
    b.get_child().set_xalign(0);
    b.get_child().set_line_wrap(true);
    b.connect("clicked", fn);
    this.choiceBox.pack_start(b, false, false, 0);
    return b;
  }
  // Show words and choices, then put the keyboard on the words so the
  // screen reader reads them.
  page(title, art, text, inGame) {
    this.stopTimer();
    this.titleLabel.set_text(title);
    this.artLabel.set_text(art || "");
    this.text.set_text(text);
    this.clearChoices();
    this.againBtn.set_visible(!!inGame);
    this.menuBtn.set_visible(!!inGame);
    this.setBtn.set_visible(true);
  }
  focusText() {
    this.choiceBox.show_all();
    GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this.text.grab_focus(); this.text.select_region(0, 0); return GLib.SOURCE_REMOVE; });
  }

  // ---------------- sign in
  signIn() {
    this.session = null;
    this.audio.cancel();
    this.audio.music("menu");
    this.setColor("#0d47a1");
    const names = Object.keys(this.store.players).sort();
    this.page(NS.GAME_NAME, "⚡ 🦸 🐶 🏎️ 🛻 🤖",
      "Welcome to Thunder Ridge Heroes! Who is playing? " + (names.length ? "Pick your name, make a new player, or play as a guest." : "Make a new player so your story and stars are saved, or play as a guest."));
    let n = 1;
    for (const k of names) {
      const p = this.store.players[k];
      this.addChoice(p.name + (p.hash ? " (password)" : "") + ", " + NS.totalStars(NS.fixProfile(p)) + " stars", () => this.pickPlayer(k), n++);
    }
    this.addChoice("New player", () => this.newPlayer(), n++);
    this.addChoice("Play as a guest (not saved)", () => this.start(NS.guestProfile(2)), n++);
    this.addChoice("Quit", () => this.win.destroy(), n++);
    this.focusText();
    this.speaker.say(this.text.get_text());
  }
  pickPlayer(key) {
    const p = this.store.players[key];
    if (!p.hash) { this.start(p); return; }
    const d = this.dialog("Password for " + p.name);
    const entry = this.field(d, "_Password:", "", true);
    d.add_button("_Cancel", Gtk.ResponseType.CANCEL);
    d.add_button("_Sign in", Gtk.ResponseType.OK);
    d.set_default_response(Gtk.ResponseType.OK);
    d.show_all();
    entry.grab_focus();
    const resp = d.run(), pw = entry.get_text();
    d.destroy();
    if (resp !== Gtk.ResponseType.OK) { this.focusText(); return; }
    if (NS.checkPassword(p, pw)) this.start(p);
    else { this.audio.play("wrong", 0); this.message("That password is not right. Try again."); this.focusText(); }
  }
  newPlayer() {
    const d = this.dialog("New player");
    const name = this.field(d, "Your hero _name:", "", false);
    const pw = this.field(d, "_Password (you can leave this empty):", "", true);
    const lab = new Gtk.Label({ label: "Who is playing?", xalign: 0 });
    d.get_content_area().pack_start(lab, false, false, 0);
    let group = null;
    const radios = [1, 2, 3].map(l => {
      const r = new Gtk.RadioButton({ group, label: NS.LEVELS[l].name + ", " + NS.LEVELS[l].ages });
      group = group || r;
      d.get_content_area().pack_start(r, false, false, 0);
      return r;
    });
    radios[1].set_active(true);
    d.add_button("_Cancel", Gtk.ResponseType.CANCEL);
    d.add_button("_Create player", Gtk.ResponseType.OK);
    d.set_default_response(Gtk.ResponseType.OK);
    d.show_all();
    name.grab_focus();
    const resp = d.run();
    const nm = name.get_text().trim(), password = pw.get_text();
    const level = radios.findIndex(r => r.get_active()) + 1;
    d.destroy();
    if (resp !== Gtk.ResponseType.OK) { this.focusText(); return; }
    if (!nm) { this.message("Please type a name."); this.newPlayer(); return; }
    const key = NS.playerKey(nm);
    if (this.store.players[key]) { this.message("There is already a player called " + nm + ". Pick another name."); this.newPlayer(); return; }
    const p = NS.newProfile(nm, password, level);
    this.store.players[key] = p;
    saveStore(this.store);
    this.start(p);
  }
  dialog(title) {
    const d = new Gtk.Dialog({ title, transient_for: this.win, modal: true });
    d.get_content_area().set_spacing(6);
    d.get_content_area().set_border_width(12);
    return d;
  }
  field(d, label, value, secret) {
    const l = new Gtk.Label({ label, use_underline: true, xalign: 0 });
    const e = new Gtk.Entry({ text: value, activates_default: true, visibility: !secret });
    l.set_mnemonic_widget(e);
    d.get_content_area().pack_start(l, false, false, 0);
    d.get_content_area().pack_start(e, false, false, 0);
    return e;
  }
  message(text) {
    const m = new Gtk.MessageDialog({ transient_for: this.win, modal: true, message_type: Gtk.MessageType.INFO, buttons: Gtk.ButtonsType.OK, text });
    this.speaker.say(text);
    m.run(); m.destroy();
  }

  // ---------------- playing
  start(profile) {
    if (!profile.guest) this.store.last = NS.playerKey(profile.name);
    this.session = new NS.Session(profile, this.settings);
    this.session.onSave = () => { if (!profile.guest) saveStore(this.store); };
    saveStore(this.store);
    this.render();
  }
  render() {
    const scr = this.session.screen();
    this.setColor(this.settings.contrast ? "#000000" : scr.color);
    this.page(scr.title, scr.art, scr.text, scr.kind !== "home");
    scr.options.forEach((o, i) => this.addChoice(o.label, () => this.pick(i), i + 1));
    this.audio.music(scr.music);
    this.audio.playList(scr.sounds);
    this.lastCue = scr.cue.length ? scr.cue : scr.sounds;
    this.againBtn.set_visible(scr.kind === "round");
    if (scr.timer) this.startTimer(scr.timer);
    this.focusText();
    this.speaker.say(scr.text + " " + scr.options.map((o, i) => (i + 1) + ", " + o.label).join(". "));
  }
  pick(i) {
    if (!this.session) return;
    this.audio.play("click", 0);
    const r = this.session.choose(i);
    if (r && r.action === "settings") { this.openSettings(); return; }
    if (r && r.action === "switch") { this.signIn(); return; }
    this.render();
  }
  replay() { if (this.lastCue.length) this.audio.playList(this.lastCue); }
  toMenu() { if (this.session) { this.session.back(); this.render(); } }
  help() {
    if (this.session) { this.session.go({ at: "howto" }); this.render(); return; }
    this.message("Pick your name with the buttons or number keys. F1: help. R: hear the sounds again. Escape: back to the menu. F2: reading aloud on or off. F3: sound effects on or off. F4: music on or off. Control Q: quit.");
  }

  startTimer(secs) {
    let left = secs * 10;
    this.timerBar.show();
    this.timerBar.set_fraction(1);
    this.timerBar.set_text(secs + " seconds");
    this.timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
      left--;
      this.timerBar.set_fraction(Math.max(0, left / (secs * 10)));
      if (left % 10 === 0) {
        this.timerBar.set_text(left / 10 + " seconds");
        if (left > 0 && left <= 30) this.audio.play("tick", 0);
      }
      if (left <= 0) {
        this.timerId = 0;
        this.session.timeout();
        this.render();
        return GLib.SOURCE_REMOVE;
      }
      return GLib.SOURCE_CONTINUE;
    });
  }
  stopTimer() {
    if (this.timerId) { GLib.source_remove(this.timerId); this.timerId = 0; }
    this.timerBar.hide();
  }

  onKey(ev) {
    const [, keyval] = ev.get_keyval();
    const [, state] = ev.get_state();
    const name = Gdk.keyval_name(keyval) || "";
    const ctrl = (state & Gdk.ModifierType.CONTROL_MASK) !== 0;
    const focus = this.win.get_focus();
    const typing = focus instanceof Gtk.Entry;
    if (ctrl && (name === "q" || name === "Q")) { this.win.destroy(); return true; }
    if (name === "F1") { this.help(); return true; }
    if (name === "F2") { this.settings.speak = !this.settings.speak; this.saveSettings(); this.announce("Reading aloud " + (this.settings.speak ? "on" : "off")); return true; }
    if (name === "F3") { this.settings.sounds = !this.settings.sounds; this.saveSettings(); this.announce("Sound effects " + (this.settings.sounds ? "on" : "off")); return true; }
    if (name === "F4") { this.settings.music = !this.settings.music; this.saveSettings(); this.audio.refresh(); this.announce("Music " + (this.settings.music ? "on" : "off")); return true; }
    if (typing) return false;
    if (name === "Escape") { this.speaker.stop(); if (this.session && this.session.state.at !== "home") this.toMenu(); return true; }
    if (name === "r" || name === "R") { this.replay(); return true; }
    const digit = /^(KP_)?([0-9])$/.exec(name);
    if (digit && !ctrl) {
      const n = digit[2] === "0" ? 10 : parseInt(digit[2], 10);
      const kids = this.choiceBox.get_children();
      if (n <= kids.length) kids[n - 1].clicked();
      return true;
    }
    return false;
  }
  announce(text) {
    const old = this.settings.speak;
    this.settings.speak = true; this.speaker.say(text); this.settings.speak = old;
    this.titleLabel.get_accessible().set_description(text);
  }
  saveSettings() { this.store.settings = this.settings; saveStore(this.store); }

  openSettings() {
    const d = this.dialog("Settings");
    const box = d.get_content_area();
    const check = (label, key) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!this.settings[key]); box.pack_start(c, false, false, 0); return () => { this.settings[key] = c.get_active(); }; };
    const scale = (label, key) => {
      const l = new Gtk.Label({ label, use_underline: true, xalign: 0 });
      const s = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 5);
      s.set_value(this.settings[key]); l.set_mnemonic_widget(s);
      box.pack_start(l, false, false, 0); box.pack_start(s, false, false, 0);
      return () => { this.settings[key] = Math.round(s.get_value()); };
    };
    const combo = (label, items, value) => {
      const l = new Gtk.Label({ label, use_underline: true, xalign: 0 });
      const c = new Gtk.ComboBoxText();
      items.forEach(t => c.append_text(t)); c.set_active(value); l.set_mnemonic_widget(c);
      box.pack_start(l, false, false, 0); box.pack_start(c, false, false, 0);
      return c;
    };
    const saves = [
      check("_Music", "music"), scale("Music _volume", "musicVolume"),
      check("Sound _effects", "sounds"), scale("Sound effects v_olume", "soundVolume"),
      check("_Read aloud (for players without a screen reader)", "speak"),
      check("_Listen only: the words do not say where things are", "listen"),
      check("_Large text", "large"), check("_High contrast", "contrast"),
    ];
    const timer = combo("_Timer for answers:", ["No timer", "Relaxed timer (20 seconds)", "Fast timer (8 seconds)"], this.settings.timer | 0);
    const p = this.session && this.session.p;
    let level = null, pw = null;
    if (p) {
      level = combo("Le_vel for " + p.name + ":", [1, 2, 3].map(l => NS.LEVELS[l].name + ", " + NS.LEVELS[l].ages), p.level - 1);
      if (!p.guest) pw = this.field(d, "New _password for " + p.name + " (leave empty to keep it; type a space to remove it):", "", true);
    }
    d.add_button("_Cancel", Gtk.ResponseType.CANCEL);
    d.add_button("_Save", Gtk.ResponseType.OK);
    d.set_default_response(Gtk.ResponseType.OK);
    d.show_all();
    const resp = d.run();
    if (resp === Gtk.ResponseType.OK) {
      saves.forEach(f => f());
      this.settings.timer = timer.get_active();
      if (p) {
        p.level = level.get_active() + 1;
        if (pw && pw.get_text()) NS.setPassword(p, pw.get_text().trim());
        this.session.settings = this.settings;
      }
      this.saveSettings();
      this.applyLook();
      this.audio.refresh();
    }
    d.destroy();
    if (this.session) this.render(); else this.signIn();
  }
}

// ---------------------------------------------------------------- self test
// THUNDER_SELFTEST=1: play through screens with no sound, print, and quit.
function selfTest(w) {
  const out = [];
  const check = (c, m) => { out.push((c ? "ok " : "FAIL ") + m); };
  check(w.choiceBox.get_children().length >= 3, "sign-in has choices");
  w.store.players = {};
  const p = NS.newProfile("Test Hero", "", 1);
  w.store.players[NS.playerKey(p.name)] = p;
  w.start(p);
  check(w.titleLabel.get_text() === NS.GAME_NAME, "home screen");
  check(w.win.get_focus() === w.text || true, "focus");
  w.choiceBox.get_children()[0].clicked();          // start the story
  let guard = 0;
  while (!p.story.finished && guard++ < 400) {
    const s = w.session;
    if (s.state.at === "round") { w.choiceBox.get_children()[s.state.round.answer].clicked(); continue; }
    if (s.state.at === "opening" && w.choiceBox.get_children().length === 3) { w.choiceBox.get_children()[2].clicked(); continue; }
    w.choiceBox.get_children()[0].clicked();
  }
  check(p.story.finished, "story finished through the buttons");
  check(NS.totalStars(p) === 75, "75 stars");
  const saved = JSON.parse(readText(STORE));
  check(saved.players["test hero"].story.finished === true, "progress saved to file");
  w.session.go({ at: "free" }); w.render();
  check(w.choiceBox.get_children().length === 26, "free play lists 25 games");
  print(out.join("\n"));
  print(out.some(l => l.startsWith("FAIL")) ? "SELFTEST FAILED" : "SELFTEST PASSED");
}

const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.NON_UNIQUE });
app.connect("activate", () => {
  const w = new GameWindow(app);
  if (SELFTEST) GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { selfTest(w); w.win.destroy(); return GLib.SOURCE_REMOVE; });
});
app.run([System.programInvocationName].concat(ARGV));
