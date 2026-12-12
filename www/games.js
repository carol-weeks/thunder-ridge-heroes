// SPDX-License-Identifier: GPL-3.0-or-later
// Thunder Ridge Heroes: the story and the 25 mini games.
// Copyright (C) 2026 carol. Shared by the Linux (GTK 3), Windows and Android
// versions. No screen code here: every round is plain data, so it can be
// shown, read by a screen reader, spoken and heard in the same way everywhere.
"use strict";

const GAME_NAME = "Thunder Ridge Heroes";
const VERSION = "1.0.0";

// ---------------------------------------------------------------- helpers
function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return function () {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
function rint(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function fill(text, ctx) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (ctx && ctx[k] != null ? ctx[k] : m));
}

// Levels: who is playing.
const LEVELS = [
  null,
  { id: 1, name: "Little Hero", ages: "ages 4 to 6", options: 3, rounds: 5 },
  { id: 2, name: "Hero", ages: "ages 7 to 11", options: 3, rounds: 6 },
  { id: 3, name: "Super Hero", ages: "ages 12 to adult", options: 4, rounds: 8 },
];

// Answer choices: the right one plus wrong ones, shuffled.
function choices(rng, right, wrong, count) {
  const others = shuffle(rng, wrong.filter(w => w !== right)).slice(0, count - 1);
  const options = shuffle(rng, [right].concat(others));
  return { options, answer: options.indexOf(right) };
}
function numberChoices(rng, right, count, min) {
  const set = new Set([right]);
  const spread = Math.max(2, Math.ceil(right / 4));
  let guard = 0;
  while (set.size < count && guard++ < 200) {
    const n = right + rint(rng, -spread, spread);
    if (n >= (min == null ? 0 : min)) set.add(n);
  }
  let n = right + 1;
  while (set.size < count) set.add(n++);
  const options = shuffle(rng, Array.from(set)).map(String);
  return { options, answer: options.indexOf(String(right)) };
}

// Left, middle, right. Little Heroes get only left and right.
const PLACES = [
  { key: "left", word: "on the left", short: "Left", pan: -0.85, cell: 0 },
  { key: "middle", word: "in the middle", short: "Middle", pan: 0, cell: 1 },
  { key: "right", word: "on the right", short: "Right", pan: 0.85, cell: 2 },
];
function places(level) { return level === 1 ? [PLACES[0], PLACES[2]] : PLACES; }
function row(cells) { return cells.join("  "); }
function placeRow(place, thing, empty) {
  const cells = [empty || "⬜", empty || "⬜", empty || "⬜"];
  cells[place.cell] = thing;
  return row(cells);
}
function seqWords(seq, names) { return seq.map(x => names[x]).join(", "); }
function seqChoices(rng, seq, kinds, names, count) {
  const right = seqWords(seq, names);
  const wrong = new Set();
  let guard = 0;
  while (wrong.size < count - 1 && guard++ < 300) {
    const s = seq.slice();
    const i = rint(rng, 0, s.length - 1);
    s[i] = pick(rng, kinds.filter(k => k !== s[i]));
    if (rng() < 0.3 && s.length > 2) { const j = rint(rng, 0, s.length - 1); [s[i], s[j]] = [s[j], s[i]]; }
    const w = seqWords(s, names);
    if (w !== right) wrong.add(w);
  }
  return choices(rng, right, Array.from(wrong), count);
}

// ---------------------------------------------------------------- the cast
const CAST = {
  tank: "Tank the bulldog",
  hollis: "Coach Hollis",
  dash: "Dash Delgado",
  gus: "Gus Gomez",
  pippa: "Doctor Pippa Stone",
  maria: "Chief Maria Lopez",
  vortex: "Major Vortex",
  kenji: "Sensei Kenji",
  zara: "Commander Zara",
  byte: "Byte the robot dog",
  reef: "Captain Reef",
  grimgear: "Baron Grimgear",
};

const POWERS = [
  { key: "speed", name: "Super Speed", says: "You zoom like lightning." },
  { key: "strength", name: "Super Strength", says: "You can lift a monster truck." },
  { key: "shield", name: "Force Shield", says: "Your shield glows bright blue." },
];

// ---------------------------------------------------------------- the story
const OPENING = [
  "Thunder Ridge is a busy little town at the foot of a giant mountain. On top of the mountain sits the Thunder Core, a glowing crystal. It powers every street light, every race track and every rescue truck in town.",
  "One stormy night, a huge iron walker stomps up the mountain. Inside it is Baron Grimgear, the grumpy robot builder. He grabs the Thunder Core and carries it away to his tower. All the lights in Thunder Ridge go out.",
  "Coach Hollis, who trained the greatest heroes of long ago, rings the old hero bell. Ding, dong! Only one new hero runs to the bell. It is you, {name}! Your loyal bulldog Tank runs right beside you, wagging his stubby tail.",
  "Coach Hollis smiles. \"Every hero needs a power, {name}. Which power is yours?\"",
];

const CHAPTERS = [
  {
    id: "camp", title: "Hero Training Camp", art: "🥊 🐶 🏃", music: "camp", color: "#2e7d32",
    intro: [
      "Hero Training Camp is a big field with punching bags, ropes and mud. Coach Hollis blows his whistle. \"Every hero starts here, {name}. Show me your moves!\"",
      "Tank barks and wags. He wants to train too.",
    ],
    games: ["punch", "fetch", "obstacle"],
    outro: "Coach Hollis pins a shiny badge on your shirt. \"That is the Rookie Badge, {name}! I heard Baron Grimgear's robots were seen at the Thunder Speedway. Go and help Dash Delgado!\"",
  },
  {
    id: "speedway", title: "Thunder Speedway", art: "🏎️ 🏁 🔧", music: "race", color: "#c62828",
    intro: [
      "Vroom! The Thunder Speedway roars with engines. The famous racer Dash Delgado waves from his red race car, the Red Rocket.",
      "\"{name}! Grimgear's robot racers are trying to win the Golden Wheel, the trophy that opens the tower gate. Ride with me and help me beat them!\"",
    ],
    games: ["race", "pitstop", "gearshift"],
    outro: "The Red Rocket crosses the finish line first! Dash hands you the Golden Wheel. \"Keep it safe, {name}. And watch out: Grimgear is building a giant robot truck at the Monster Truck Rally!\"",
  },
  {
    id: "trucks", title: "Monster Truck Mayhem", art: "🛻 💥 🚧", music: "trucks", color: "#6d4c41",
    intro: [
      "The ground shakes. Crunch! Bang! At the Monster Truck Rally, Gus Gomez sits high up in his giant truck, Big Boulder. Its tires are taller than a house.",
      "\"Grimgear's robot truck is smashing the stands, {name}! Hop in, and let us show that tin can how real monster trucks drive!\"",
    ],
    games: ["crush", "ramp", "mudpit"],
    outro: "Big Boulder flips the robot truck into the mud. The crowd cheers! Gus finds a map in the robot truck. \"It shows Dino Canyon, {name}. Grimgear is digging for something there!\"",
  },
  {
    id: "dino", title: "Dino Canyon", art: "🦖 🦴 🌋", music: "dino", color: "#ef6c00",
    intro: [
      "Dino Canyon is full of red rocks and old bones. Doctor Pippa Stone, the dinosaur scientist, waves her brush. \"Grimgear's drill robots are digging up my fossils to make robot dinosaurs!\"",
      "\"Help me find the real fossils first, {name}. And listen for the robot dinosaurs. They roar!\"",
    ],
    games: ["dinodig", "roarecho"],
    outro: "Doctor Pippa holds up a glowing stone. \"This is a piece of the old mountain. It shows the way to Grimgear's tower!\" Then the radio crackles: there is a fire in town!",
  },
  {
    id: "fire", title: "Fire Station 9", art: "🚒 🔥 🧯", music: "fire", color: "#b71c1c",
    intro: [
      "Wee-oo, wee-oo! Grimgear's spark robots are starting fires all over Thunder Ridge. Chief Maria Lopez jumps into Engine 9, the biggest fire truck in town.",
      "\"No lights means no alarms, {name}. We need every hero today. Grab a helmet!\"",
    ],
    games: ["sirens", "hose"],
    outro: "Every fire is out. Chief Maria gives Tank a little red fire helmet. He looks very proud. \"Thank you, {name}. Major Vortex is waiting for you up in the sky!\"",
  },
  {
    id: "sky", title: "Sky Patrol", art: "🦸 ☁️ ⚡", music: "sky", color: "#1565c0",
    intro: [
      "Whoosh! A superhero lands next to you in a flash of wind. It is Major Vortex, leader of the Sky Patrol. Her cape flaps in the breeze.",
      "\"Your {power} is strong, {name}. But Grimgear's flying drones are dropping things on the town. Let us train in the sky!\"",
    ],
    games: ["skypatrol", "catch", "powers"],
    outro: "\"You are a true superhero now, {name}!\" Major Vortex gives you a lightning badge. \"But a hero also needs a calm mind. Go to the Shadow Dojo and learn from Sensei Kenji.\"",
  },
  {
    id: "dojo", title: "Shadow Dojo", art: "🥋 🪵 🏯", music: "dojo", color: "#4a148c",
    intro: [
      "The Shadow Dojo is quiet. Only the wind chimes sing. Sensei Kenji bows. \"Grimgear's ninja robots are fast, {name}. Fighting is the last thing a hero does. First, you learn to block.\"",
      "Tank sits very still, like a tiny ninja.",
    ],
    games: ["block", "combo", "boards"],
    outro: "Sensei Kenji ties a black belt around your waist. \"Strong body, calm mind, kind heart. Now you are ready, {name}. The last pieces of the map are in space and under the sea.\"",
  },
  {
    id: "space", title: "Star Base Orion", art: "🚀 ☄️ 🤖", music: "space", color: "#1a237e",
    intro: [
      "Three, two, one, liftoff! A rocket takes you to Star Base Orion, high above the clouds. Commander Zara floats over to you with her robot dog, Byte. Beep boop, woof!",
      "\"Grimgear is throwing asteroids at our base, {name}! Blast them, and help Byte crack the robot code.\"",
    ],
    games: ["asteroid", "robotcode"],
    outro: "Byte and Tank sniff each other's noses. They are best friends now! Commander Zara shows you a picture from space: Grimgear's tower stands in the middle of Deep Blue Bay.",
  },
  {
    id: "sea", title: "Deep Blue Bay", art: "🌊 🐙 💰", music: "sea", color: "#006064",
    intro: [
      "Splash! Captain Reef takes you down in his yellow submarine, the Barnacle. Fish swim past the windows.",
      "\"Grimgear's tower has a secret tunnel under the water, {name}. Use the sonar to find the way, and grab the treasure he stole from the town!\"",
    ],
    games: ["sonar", "treasure"],
    outro: "The Barnacle finds the secret tunnel. And all your new friends are here: Coach Hollis, Dash, Gus, Doctor Pippa, Chief Maria, Major Vortex, Sensei Kenji, Commander Zara and Byte. \"Let us bring back the light!\"",
  },
  {
    id: "tower", title: "Grimgear's Tower", art: "🏰 ⚙️ 🤖", music: "boss", color: "#37474f",
    intro: [
      "Grimgear's tower is made of gears and iron. It clanks and hisses. Robot guard dogs bark behind three doors. Only one door is real.",
      "Tank puts his nose to the floor. Sniff, sniff. \"Woof!\" He wants to lead the way.",
    ],
    games: ["barkdetective", "showdown"],
    outro: "",
  },
];

const ENDING = [
  "The giant robot sits down with a clunk. Steam puffs out of its ears. The hatch opens, and out climbs Baron Grimgear. He looks small and sad.",
  "\"Nobody ever came to see my robots,\" he says. \"I thought if I took the Thunder Core, everyone would have to notice me.\"",
  "You think for a moment. Then you hold out your hand. \"Your robots are amazing, Baron. Come and build them for Thunder Ridge instead. Robots that help people!\"",
  "Grimgear smiles for the first time in years. Together you carry the Thunder Core back up the mountain. Click! The lights of Thunder Ridge shine again, brighter than ever.",
  "That night the whole town has a party. Dash does a victory lap, Big Boulder honks, Engine 9 sprays fireworks of water, and Byte and Tank chase the same ball. Coach Hollis rings the hero bell for you, {name}: the Hero of Thunder Ridge!",
];

// ---------------------------------------------------------------- the games
// Each game: id, title, chapter, music, hit (sound for a right answer), how
// (how to play) and round(rng, level, n) which returns one round:
//   text    what happens, said in words
//   hint    the words that give the answer away to listeners and readers;
//           left out when "listen with sound only" is on
//   sounds  list of [sound name, pan from -1 left to 1 right, delay in ms]
//   art     big picture for sighted players (emoji)
//   options the answer buttons, answer: the right index, miss: said on a miss
const GAMES = {};
function game(g) { GAMES[g.id] = g; }

// 1 ---- Punch Bag Power (fighting)
game({
  id: "punch", title: "Punch Bag Power", chapter: "camp", music: "camp", hit: "punch",
  how: "Coach Hollis holds up a pad. Listen: the whoosh comes from the side where the pad is. Punch that side.",
  round(rng, level) {
    const p = pick(rng, places(level));
    const opts = places(level).map(q => "Punch " + q.short.toLowerCase());
    return { text: "The pad pops up!", hint: "It is " + p.word + ".", sounds: [["whoosh", p.pan, 0]],
      art: placeRow(p, "🎯"), options: opts, answer: places(level).indexOf(p), miss: "The pad was " + p.word + "." };
  },
});

// 2 ---- Tank's Fetch (dogs, counting)
game({
  id: "fetch", title: "Tank's Fetch", chapter: "camp", music: "camp", hit: "bark_big",
  how: "You throw the ball and Tank chases it. Count how many times the ball bounces.",
  round(rng, level) {
    if (level === 3 && rng() < 0.5) {
      const balls = rint(rng, 2, 5), trips = rint(rng, 2, 5);
      const c = numberChoices(rng, balls * trips, 4, 1);
      return { text: "Tank carries " + balls + " balls in his mouth each trip. He runs " + trips + " trips. How many balls did he bring back?",
        hint: "", sounds: [["bark_big", 0, 0]], art: "🐶 " + "🎾".repeat(balls), options: c.options, answer: c.answer,
        miss: balls + " times " + trips + " is " + (balls * trips) + "." };
    }
    const n = level === 1 ? rint(rng, 1, 4) : rint(rng, 2, level === 2 ? 7 : 9);
    const c = numberChoices(rng, n, LEVELS[level].options, 1);
    const snd = [];
    for (let i = 0; i < n; i++) snd.push(["bounce", -0.6 + 1.2 * (i / Math.max(1, n - 1)), i * 420]);
    return { text: "You throw the ball. Boing! How many bounces?", hint: "It bounces " + n + " times.", sounds: snd,
      art: "🐶  " + "🎾".repeat(n), options: c.options, answer: c.answer, miss: "It bounced " + n + " times." };
  },
});

// 3 ---- Obstacle Dash
const OBSTACLES = [
  { what: "a tall wooden wall", act: "Climb", lvl: 1, art: "🧱" },
  { what: "a deep muddy hole", act: "Jump", lvl: 1, art: "🕳️" },
  { what: "a low bar, just above the ground", act: "Slide under", lvl: 1, art: "➖" },
  { what: "a wide river with a rope hanging over it", act: "Swing on the rope", lvl: 2, art: "🌊" },
  { what: "a row of tires on the ground", act: "Hop through the tires", lvl: 2, art: "🛞" },
  { what: "a net stretched low over the grass", act: "Crawl under", lvl: 3, art: "🕸️" },
  { what: "a narrow log over a ditch", act: "Balance across", lvl: 3, art: "🪵" },
];
game({
  id: "obstacle", title: "Obstacle Dash", chapter: "camp", music: "camp", hit: "whoosh",
  how: "Run the hero course. Coach Hollis tells you what is in front of you. Pick the right move.",
  round(rng, level) {
    const pool = OBSTACLES.filter(o => o.lvl <= level);
    const o = pick(rng, pool);
    const c = choices(rng, o.act, pool.map(p => p.act), LEVELS[level].options);
    return { text: "In front of you is " + o.what + ".", hint: "", sounds: [["run", 0, 0]], art: "🏃 " + o.art,
      options: c.options, answer: c.answer, miss: "For " + o.what + ", you " + o.act.toLowerCase() + "." };
  },
});

// 4 ---- Speedway Sprint (cars racing)
game({
  id: "race", title: "Speedway Sprint", chapter: "speedway", music: "race", hit: "engine_up",
  how: "You drive the Red Rocket. Listen for the robot car's engine: left, middle or right. Steer into a lane that is free.",
  round(rng, level) {
    const ps = places(level);
    const blocked = shuffle(rng, ps).slice(0, ps.length - 1);   // one free lane
    const free = ps.find(p => !blocked.includes(p));
    const things = blocked.map((b, i) => (i === 0 ? { p: b, name: "a robot car", icon: "🚙", snd: "engine_steady" }
      : { p: b, name: "an oil slick", icon: "🛢️", snd: "splat" }));
    const cells = ["⬜", "⬜", "⬜"];
    for (const t of things) cells[t.p.cell] = t.icon;
    const opts = ps.map(p => p.short + " lane");
    return { text: "Something is on the track ahead!", hint: things.map(t => t.name + " is " + t.p.word).join(", and ") + ".",
      sounds: things.map((t, i) => [t.snd, t.p.pan, i * 500]), art: row(cells) + "\n🏎️",
      options: opts, answer: ps.indexOf(free), miss: "The free lane was " + free.word + "." };
  },
});

// 5 ---- Pit Stop Crew
const PIT = [
  { what: "A tire is flat.", fix: "New tire", lvl: 1 },
  { what: "The fuel tank is empty.", fix: "Fuel", lvl: 1 },
  { what: "The windshield is covered in mud.", fix: "Sponge", lvl: 1 },
  { what: "A bolt on the wheel is loose.", fix: "Wrench", lvl: 2 },
  { what: "A headlight went dark.", fix: "New bulb", lvl: 2 },
  { what: "The engine is too hot and steaming.", fix: "Cool water", lvl: 3 },
  { what: "The driver is thirsty after a long race.", fix: "Water bottle", lvl: 3 },
];
game({
  id: "pitstop", title: "Pit Stop Crew", chapter: "speedway", music: "race", hit: "wrench",
  how: "The Red Rocket zooms into the pit. Dash shouts what is wrong. Grab the right thing to fix it, fast!",
  round(rng, level) {
    const pool = PIT.filter(o => o.lvl <= level);
    const o = pick(rng, pool);
    const c = choices(rng, o.fix, PIT.map(p => p.fix), LEVELS[level].options);
    return { text: "Screech! " + o.what, hint: "", sounds: [["brakes", 0, 0]], art: "🏎️ 🔧",
      options: c.options, answer: c.answer, miss: "That needed: " + o.fix + "." };
  },
});

// 6 ---- Gear Shift (listen to the engine)
game({
  id: "gearshift", title: "Gear Shift", chapter: "speedway", music: "race", hit: "engine_up",
  how: "Listen to the engine. If it roars higher and higher, shift up. If it sinks lower and lower, shift down. If it hums the same, keep the gear.",
  round(rng, level) {
    const kinds = [
      { snd: "engine_up", hint: "The engine roars higher and higher.", act: "Shift up", art: "⬆️" },
      { snd: "engine_down", hint: "The engine sinks lower and lower.", act: "Shift down", art: "⬇️" },
      { snd: "engine_steady", hint: "The engine hums the same.", act: "Keep the gear", art: "➡️" },
    ];
    const pool = level === 1 ? kinds.slice(0, 2) : kinds;
    const k = pick(rng, pool);
    return { text: "Listen to the engine!", hint: k.hint, sounds: [[k.snd, 0, 0]], art: "🏎️ " + k.art,
      options: pool.map(x => x.act), answer: pool.indexOf(k), miss: k.hint + " " + k.act + "." };
  },
});

// 7 ---- Car Crusher (monster trucks)
game({
  id: "crush", title: "Car Crusher", chapter: "trucks", music: "trucks", hit: "crunch",
  how: "Big Boulder drives over a row of old junk cars. Count the crunches!",
  round(rng, level) {
    if (level >= 2 && rng() < 0.4) {
      const a = rint(rng, 2, level === 2 ? 5 : 6), b = rint(rng, 2, level === 2 ? 4 : 6);
      const total = level === 2 ? a + b : a * b;
      const q = level === 2 ? "Big Boulder crushes " + a + " cars, then " + b + " more cars. How many in all?"
        : "Big Boulder crushes " + a + " rows with " + b + " cars in each row. How many cars?";
      const c = numberChoices(rng, total, LEVELS[level].options, 1);
      return { text: q, hint: "", sounds: [["horn", 0, 0]], art: "🛻 " + "🚗".repeat(Math.min(a, 8)),
        options: c.options, answer: c.answer, miss: "The answer was " + total + "." };
    }
    const n = level === 1 ? rint(rng, 1, 5) : rint(rng, 3, 9);
    const c = numberChoices(rng, n, LEVELS[level].options, 1);
    const snd = [];
    for (let i = 0; i < n; i++) snd.push(["crunch", -0.7 + 1.4 * (i / Math.max(1, n - 1)), i * 450]);
    return { text: "Big Boulder rolls over the cars. How many crunches?", hint: "There are " + n + " cars.",
      sounds: snd, art: "🛻 " + "🚗".repeat(n), options: c.options, answer: c.answer, miss: "There were " + n + " cars." };
  },
});

// 8 ---- Ramp Jump
game({
  id: "ramp", title: "Ramp Jump", chapter: "trucks", music: "trucks", hit: "boom",
  how: "Gus tells you how big the gap after the ramp is. Too slow and you fall short. Too fast and you crash. Pick the right speed.",
  round(rng, level) {
    if (level === 3 && rng() < 0.5) {
      const gear = rint(rng, 2, 6), gap = gear * 10;
      const c = numberChoices(rng, gear, 4, 1);
      return { text: "Big Boulder flies 10 meters for each gear. The gap is " + gap + " meters. Which gear do you pick?",
        hint: "", sounds: [["engine_steady", 0, 0]], art: "🛻 ↗️ " + "⬜".repeat(Math.min(gear, 6)) + " 🏁",
        options: c.options.map(o => "Gear " + o), answer: c.answer, miss: gap + " meters needs gear " + gear + "." };
    }
    const gaps = [
      { what: "a little ditch", speed: "Slow", art: "⬜" },
      { what: "a row of five buses", speed: "Medium", art: "🚌🚌🚌" },
      { what: "a giant canyon", speed: "Full speed", art: "🏜️🏜️🏜️🏜️" },
    ];
    const pool = level === 1 ? [gaps[0], gaps[2]] : gaps;
    const g = pick(rng, pool);
    return { text: "After the ramp there is " + g.what + ".", hint: "", sounds: [["engine_steady", 0, 0]],
      art: "🛻 ↗️ " + g.art + " 🏁", options: pool.map(x => x.speed), answer: pool.indexOf(g),
      miss: "For " + g.what + ", go " + g.speed.toLowerCase() + "." };
  },
});

// 9 ---- Mud Pit Escape (memory: horn patterns)
game({
  id: "mudpit", title: "Mud Pit Escape", chapter: "trucks", music: "trucks", hit: "horn",
  how: "Big Boulder is stuck in the mud! The tow truck honks a signal. Copy it: a low HONK or a high BEEP.",
  round(rng, level) {
    const len = level + 1;
    const seq = [];
    for (let i = 0; i < len; i++) seq.push(rng() < 0.5 ? "honk" : "beep");
    const names = { honk: "Honk", beep: "Beep" };
    const c = seqChoices(rng, seq, ["honk", "beep"], names, LEVELS[level].options);
    return { text: "Listen to the tow truck signal. Press R to hear it again.", hint: "It goes: " + seqWords(seq, names) + ".",
      sounds: seq.map((s, i) => [s, 0, i * 600]), art: "🛻 🟫🟫  " + seq.map(s => (s === "honk" ? "📯" : "🔔")).join(" "),
      options: c.options, answer: c.answer, miss: "The signal was: " + seqWords(seq, names) + "." };
  },
});

// 10 ---- Dino Dig
const DINOS = [
  { name: "Tyrannosaurus rex", easy: "giant teeth and tiny arms", hard: "a meat eater that walked on two huge legs and had very short arms", lvl: 1 },
  { name: "Triceratops", easy: "three horns on its face", hard: "a plant eater with a bony frill and three horns", lvl: 1 },
  { name: "Stegosaurus", easy: "big plates on its back", hard: "a plant eater with plates on its back and spikes on its tail", lvl: 1 },
  { name: "Brachiosaurus", easy: "a very, very long neck", hard: "a giant plant eater that ate leaves from the tops of tall trees", lvl: 1 },
  { name: "Ankylosaurus", easy: "armor like a tank and a club on its tail", hard: "an armored plant eater that swung a bony club on its tail", lvl: 2 },
  { name: "Velociraptor", easy: "a big curved claw on each foot", hard: "a small, fast hunter, about the size of a turkey, with feathers", lvl: 2 },
  { name: "Spinosaurus", easy: "a tall sail on its back", hard: "a huge hunter with a sail on its back that caught fish in rivers", lvl: 3 },
  { name: "Pachycephalosaurus", easy: "a thick dome on its head", hard: "a plant eater with a skull dome up to 25 centimeters thick", lvl: 3 },
];
game({
  id: "dinodig", title: "Dino Dig", chapter: "dino", music: "dino", hit: "dig",
  how: "You brush away the sand and find a fossil. Doctor Pippa gives you a clue. Which dinosaur is it?",
  round(rng, level) {
    const pool = DINOS.filter(d => d.lvl <= level);
    const d = pick(rng, pool);
    const c = choices(rng, d.name, pool.map(x => x.name), LEVELS[level].options);
    return { text: "Brush, brush! You found a dinosaur that had " + (level === 3 ? "this: " + d.hard : d.easy) + ".",
      hint: "", sounds: [["dig", 0, 0]], art: "🦴 🖌️ 🦕", options: c.options, answer: c.answer, miss: "That was a " + d.name + "." };
  },
});

// 11 ---- Roar Echo (memory: big and small roars)
game({
  id: "roarecho", title: "Roar Echo", chapter: "dino", music: "dino", hit: "roar_low",
  how: "Robot dinosaurs roar in the canyon. A big one roars LOW. A small one roars HIGH. Remember the order.",
  round(rng, level) {
    const len = level + 1;
    const seq = [];
    for (let i = 0; i < len; i++) seq.push(rng() < 0.5 ? "big" : "small");
    const names = { big: "Big", small: "Small" };
    const c = seqChoices(rng, seq, ["big", "small"], names, LEVELS[level].options);
    return { text: "Listen to the roars. Press R to hear them again.", hint: "The roars go: " + seqWords(seq, names) + ".",
      sounds: seq.map((s, i) => [s === "big" ? "roar_low" : "roar_high", (i % 2 ? 0.5 : -0.5), i * 900]),
      art: seq.map(s => (s === "big" ? "🦖" : "🦎")).join(" "), options: c.options, answer: c.answer,
      miss: "The roars were: " + seqWords(seq, names) + "." };
  },
});

// 12 ---- Siren Rush
const CALLS = [
  { what: "A house is on fire!", who: "Fire truck", lvl: 1 },
  { what: "Someone fell and hurt their leg.", who: "Ambulance", lvl: 1 },
  { what: "A robber took a bike!", who: "Police car", lvl: 1 },
  { what: "A kitten is stuck high up in a tree.", who: "Fire truck", lvl: 2 },
  { what: "A car broke down in the middle of the road.", who: "Tow truck", lvl: 2 },
  { what: "A boat is sinking in the bay.", who: "Rescue boat", lvl: 3 },
  { what: "A hiker is lost on top of the mountain.", who: "Rescue helicopter", lvl: 3 },
];
game({
  id: "sirens", title: "Siren Rush", chapter: "fire", music: "fire", hit: "siren",
  how: "The phone at Fire Station 9 rings. Listen to the call and send the right rescue vehicle.",
  round(rng, level) {
    const pool = CALLS.filter(o => o.lvl <= level);
    const o = pick(rng, pool);
    const all = Array.from(new Set(CALLS.filter(x => x.lvl <= Math.max(level, 2)).map(x => x.who)));
    const c = choices(rng, o.who, all, LEVELS[level].options);
    return { text: "Ring, ring! " + o.what, hint: "", sounds: [["phone", 0, 0]], art: "☎️ 🚨",
      options: c.options, answer: c.answer, miss: "Send the " + o.who.toLowerCase() + "." };
  },
});

// 13 ---- Hose Aim
game({
  id: "hose", title: "Hose Aim", chapter: "fire", music: "fire", hit: "water",
  how: "Listen for the crackling fire. Spray the water where the fire is: left, middle or right.",
  round(rng, level) {
    const ps = places(level).slice();
    const opts = ps.map(p => "Spray " + p.short.toLowerCase());
    let up = null;
    if (level === 3 && rng() < 0.3) up = true;
    if (level === 3) opts.push("Spray up high");
    if (up) return { text: "Crackle! The fire is above you.", hint: "It is up high, on the roof.", sounds: [["fire_high", 0, 0]],
      art: "🔥\n⬜  ⬜  ⬜", options: opts, answer: 3, miss: "The fire was up high on the roof." };
    const p = pick(rng, ps);
    return { text: "Crackle, crackle! Where is the fire?", hint: "It is " + p.word + ".", sounds: [["fire", p.pan, 0]],
      art: placeRow(p, "🔥"), options: opts, answer: ps.indexOf(p), miss: "The fire was " + p.word + "." };
  },
});

// 14 ---- Sky Patrol (superheroes: flying)
game({
  id: "skypatrol", title: "Sky Patrol", chapter: "sky", music: "sky", hit: "ring",
  how: "Fly through the golden rings. A ring on the left or right chimes from that side. A ring up high chimes HIGH. A ring down low chimes LOW.",
  round(rng, level) {
    const dirs = [
      { act: "Fly left", snd: "ring", pan: -0.85, hint: "The ring is on the left.", art: "⭕ 🦸  ⬜" },
      { act: "Fly right", snd: "ring", pan: 0.85, hint: "The ring is on the right.", art: "⬜  🦸 ⭕" },
      { act: "Fly up", snd: "ring_high", pan: 0, hint: "The ring is up high.", art: "⭕\n🦸" },
      { act: "Fly down", snd: "ring_low", pan: 0, hint: "The ring is down low.", art: "🦸\n⭕" },
    ];
    const pool = level === 1 ? dirs.slice(0, 2) : dirs;
    const d = pick(rng, pool);
    const c = choices(rng, d.act, pool.map(x => x.act), LEVELS[level].options);
    return { text: "Ding! A golden ring!", hint: d.hint, sounds: [[d.snd, d.pan, 0]], art: d.art,
      options: c.options, answer: c.answer, miss: d.hint };
  },
});

// 15 ---- Falling Catch
game({
  id: "catch", title: "Falling Catch", chapter: "sky", music: "sky", hit: "catch",
  how: "Grimgear's drones drop things from the sky. Listen to the whistle as it falls and fly to catch it.",
  round(rng, level) {
    const things = ["a little puppy", "a soccer ball", "a teddy bear", "a bag of apples", "a baby bird", "a garden gnome"];
    const t = pick(rng, things);
    const p = pick(rng, places(level));
    const opts = places(level).map(q => "Catch " + q.short.toLowerCase());
    return { text: "Wheee! Something is falling!", hint: "It is " + t + ", falling " + p.word + ".", sounds: [["fall", p.pan, 0]],
      art: placeRow(p, "⬇️") + "\n" + placeRow(p, "🦸"), options: opts, answer: places(level).indexOf(p),
      miss: "It was " + t + ", " + p.word + "." };
  },
});

// 16 ---- Power Pick (superpowers)
const POWER_JOBS = [
  { what: "A huge rock is blocking the road.", power: "Super strength", lvl: 1 },
  { what: "A runaway shopping cart is rolling far down the hill.", power: "Super speed", lvl: 1 },
  { what: "Robots are throwing sticky goo at the kids.", power: "Force shield", lvl: 1 },
  { what: "A kite is stuck at the top of a tall tower.", power: "Flying", lvl: 2 },
  { what: "A puddle of hot lava is creeping toward the park.", power: "Ice breath", lvl: 2 },
  { what: "Someone is trapped somewhere behind a brick wall.", power: "X-ray vision", lvl: 3 },
  { what: "Two robot spies are whispering a secret plan far away.", power: "Super hearing", lvl: 3 },
];
game({
  id: "powers", title: "Power Pick", chapter: "sky", music: "sky", hit: "powerup",
  how: "Major Vortex tells you about trouble in town. Pick the best superpower for the job.",
  round(rng, level) {
    const pool = POWER_JOBS.filter(o => o.lvl <= level);
    const o = pick(rng, pool);
    const c = choices(rng, o.power, POWER_JOBS.map(p => p.power), LEVELS[level].options);
    return { text: o.what, hint: "", sounds: [["alarm", 0, 0]], art: "🦸 ⚡ 🆘",
      options: c.options, answer: c.answer, miss: "The best power was " + o.power.toLowerCase() + "." };
  },
});

// 17 ---- Dojo Block (martial arts)
const ATTACKS = [
  { what: "A ninja robot swings a high kick at your head!", act: "Duck", snd: "whoosh_high", lvl: 1 },
  { what: "A ninja robot sweeps low at your feet!", act: "Jump", snd: "whoosh_low", lvl: 1 },
  { what: "A ninja robot throws a straight punch!", act: "Block", snd: "punch_air", lvl: 1 },
  { what: "A ninja robot tries to grab your arm!", act: "Spin away", snd: "grab", lvl: 2 },
  { what: "A ninja robot jumps down from above!", act: "Roll to the side", snd: "fall", lvl: 3 },
];
game({
  id: "block", title: "Dojo Block", chapter: "dojo", music: "dojo", hit: "block",
  how: "Sensei Kenji says: a hero defends first. Hear the attack and pick the right defense. A high whoosh is a kick, a low whoosh is a sweep.",
  round(rng, level) {
    const pool = ATTACKS.filter(o => o.lvl <= level);
    const o = pick(rng, pool);
    const c = choices(rng, o.act, pool.map(p => p.act), LEVELS[level].options);
    return { text: "Watch out!", hint: o.what, sounds: [[o.snd, 0, 0]], art: "🥋 🤖",
      options: c.options, answer: c.answer, miss: o.what + " The defense was: " + o.act.toLowerCase() + "." };
  },
});

// 18 ---- Combo Master (memory)
game({
  id: "combo", title: "Combo Master", chapter: "dojo", music: "dojo", hit: "kick",
  how: "Sensei Kenji shows you a combo. A punch goes THUD, a kick goes WHOOSH-THUD, a block goes CLACK. Remember it and copy it.",
  round(rng, level) {
    const len = level + 1;
    const kinds = ["punch", "kick", "block"];
    const seq = [];
    for (let i = 0; i < len; i++) seq.push(pick(rng, kinds));
    const names = { punch: "Punch", kick: "Kick", block: "Block" };
    const c = seqChoices(rng, seq, kinds, names, LEVELS[level].options);
    return { text: "Watch the combo. Press R to see and hear it again.", hint: "It goes: " + seqWords(seq, names) + ".",
      sounds: seq.map((s, i) => [s, 0, i * 700]), art: seq.map(s => ({ punch: "👊", kick: "🦶", block: "🛡️" }[s])).join(" "),
      options: c.options, answer: c.answer, miss: "The combo was: " + seqWords(seq, names) + "." };
  },
});

// 19 ---- Board Break
game({
  id: "boards", title: "Board Break", chapter: "dojo", music: "dojo", hit: "crack",
  how: "Sensei Kenji knocks on a stack of boards. Count the knocks to know how many boards you will break.",
  round(rng, level) {
    if (level >= 2 && rng() < 0.5) {
      const a = rint(rng, 2, level === 2 ? 6 : 5), b = rint(rng, 2, level === 2 ? 5 : 6);
      const total = level === 2 ? a + b : a * b;
      const q = level === 2 ? "You break " + a + " boards, then " + b + " more. How many in all?"
        : "There are " + a + " stacks with " + b + " boards in each. How many boards?";
      const c = numberChoices(rng, total, LEVELS[level].options, 1);
      return { text: q, hint: "", sounds: [["crack", 0, 0]], art: "🥋 " + "🪵".repeat(Math.min(a, 8)),
        options: c.options, answer: c.answer, miss: "The answer was " + total + "." };
    }
    const n = level === 1 ? rint(rng, 1, 5) : rint(rng, 3, 9);
    const c = numberChoices(rng, n, LEVELS[level].options, 1);
    const snd = [];
    for (let i = 0; i < n; i++) snd.push(["knock", 0, i * 380]);
    return { text: "Knock, knock! How many boards?", hint: "There are " + n + " boards.", sounds: snd,
      art: "🥋 " + "🪵".repeat(n), options: c.options, answer: c.answer, miss: "There were " + n + " boards." };
  },
});

// 20 ---- Asteroid Blaster (space)
game({
  id: "asteroid", title: "Asteroid Blaster", chapter: "space", music: "space", hit: "laser",
  how: "Asteroids fly at Star Base Orion. Each one beeps on the radar. Fire your laser to the side where it beeps.",
  round(rng, level) {
    const ps = places(level);
    const p = pick(rng, ps);
    return { text: "Beep, beep! An asteroid!", hint: "It is coming " + p.word + ".", sounds: [["radar", p.pan, 0]],
      art: placeRow(p, "☄️") + "\n🚀", options: ps.map(q => "Fire " + q.short.toLowerCase()), answer: ps.indexOf(p),
      miss: "The asteroid was " + p.word + "." };
  },
});

// 21 ---- Robot Code (patterns)
game({
  id: "robotcode", title: "Robot Code", chapter: "space", music: "space", hit: "robot",
  how: "Byte the robot dog beeps a number pattern. Find the number that comes next.",
  round(rng, level) {
    let seq, next, rule;
    if (level === 1) {
      const start = rint(rng, 1, 5);
      seq = [start, start + 1, start + 2]; next = start + 3; rule = "Count up by one.";
    } else if (level === 2) {
      const step = pick(rng, [2, 5, 10]), start = step * rint(rng, 0, 3);
      seq = [start, start + step, start + 2 * step, start + 3 * step]; next = start + 4 * step; rule = "Count by " + step + ".";
    } else {
      const k = rint(rng, 0, 2);
      if (k === 0) { const s = rint(rng, 1, 3); seq = [s, s * 2, s * 4, s * 8]; next = s * 16; rule = "Each number doubles."; }
      else if (k === 1) { const s = rint(rng, 1, 3); seq = [s * s, (s + 1) ** 2, (s + 2) ** 2, (s + 3) ** 2]; next = (s + 4) ** 2; rule = "They are square numbers."; }
      else { const s = rint(rng, 1, 5); seq = [s, s + 3, s + 2, s + 5, s + 4]; next = s + 7; rule = "Add 3, take away 1, again and again."; }
    }
    const c = numberChoices(rng, next, LEVELS[level].options, 0);
    return { text: "Byte beeps: " + seq.join(", ") + ", and then what?", hint: "", sounds: seq.map((n, i) => ["beep", 0, i * 300]),
      art: "🤖🐶 " + seq.join(" ") + " ❓", options: c.options, answer: c.answer, miss: rule + " The next number was " + next + "." };
  },
});

// 22 ---- Sonar Hunt (submarine)
game({
  id: "sonar", title: "Sonar Hunt", chapter: "sea", music: "sea", hit: "ping_near",
  how: "The sonar sends a PING. If the echo comes back right away, the thing is near. If the echo takes a long time, it is far away.",
  round(rng, level) {
    const kinds = [
      { snd: "ping_near", hint: "The echo comes back right away.", ans: "Near", art: "🟢🐙" },
      { snd: "ping_mid", hint: "The echo comes back after a little wait.", ans: "In the middle", art: "🟢 · · 🐙" },
      { snd: "ping_far", hint: "The echo takes a long time.", ans: "Far away", art: "🟢 · · · · · 🐙" },
    ];
    const pool = level === 1 ? [kinds[0], kinds[2]] : kinds;
    const k = pick(rng, pool);
    const things = ["a giant octopus", "a sunken ship", "a robot shark", "the secret tunnel"];
    const t = pick(rng, things);
    return { text: "Ping! The sonar found " + t + ". How far is it?", hint: k.hint, sounds: [[k.snd, 0, 0]], art: k.art,
      options: pool.map(x => x.ans), answer: pool.indexOf(k), miss: k.hint + " It was " + k.ans.toLowerCase() + "." };
  },
});

// 23 ---- Treasure Count
game({
  id: "treasure", title: "Treasure Count", chapter: "sea", music: "sea", hit: "coin",
  how: "You open the treasure chests that Grimgear stole. Count the coins as they clink.",
  round(rng, level) {
    if (level >= 2 && rng() < 0.5) {
      let a, b, total, q;
      if (level === 2) { a = rint(rng, 3, 9); b = rint(rng, 2, 9); total = a + b; q = "One chest has " + a + " gold coins and another has " + b + ". How many coins in all?"; }
      else if (rng() < 0.5) { a = rint(rng, 3, 9); b = rint(rng, 3, 9); total = a * b; q = "There are " + a + " chests with " + b + " coins in each. How many coins?"; }
      else { a = rint(rng, 20, 50); b = rint(rng, 5, 19); total = a - b; q = "The chest had " + a + " coins. A robot crab took " + b + ". How many are left?"; }
      const c = numberChoices(rng, total, LEVELS[level].options, 0);
      return { text: q, hint: "", sounds: [["chest", 0, 0]], art: "🧰 💰", options: c.options, answer: c.answer, miss: "The answer was " + total + "." };
    }
    const n = level === 1 ? rint(rng, 1, 5) : rint(rng, 3, 10);
    const c = numberChoices(rng, n, LEVELS[level].options, 1);
    const snd = [];
    for (let i = 0; i < n; i++) snd.push(["coin", 0, i * 330]);
    return { text: "Clink, clink! How many coins?", hint: "There are " + n + " coins.", sounds: snd,
      art: "🧰 " + "🪙".repeat(n), options: c.options, answer: c.answer, miss: "There were " + n + " coins." };
  },
});

// 24 ---- Bark Detective (dogs)
game({
  id: "barkdetective", title: "Bark Detective", chapter: "tower", music: "boss", hit: "bark_big",
  how: "Robot guard dogs bark behind the doors. The big robot dog with the LOW bark guards the real door. Little ones bark HIGH. Listen to where the low bark comes from.",
  round(rng, level) {
    const ps = places(level);
    const real = pick(rng, ps);
    const snd = ps.map((p, i) => [p === real ? "bark_big" : "bark_small", p.pan, i * 650]);
    return { text: "Woof! Yip! Which door is the real one?", hint: "The low, big bark is " + real.word + ".", sounds: snd,
      art: ps.map(p => (p === real ? "🚪🐕" : "🚪🐩")).join("  "), options: ps.map(p => p.short + " door"),
      answer: ps.indexOf(real), miss: "The big bark was " + real.word + "." };
  },
});

// 25 ---- Robot Showdown (boss battle)
game({
  id: "showdown", title: "Robot Showdown", chapter: "tower", music: "boss", hit: "boom",
  how: "Baron Grimgear attacks in his giant robot! Listen to each move. Dodge away from a laser, jump over a stomp, block the claw, and strike when the robot overheats.",
  round(rng, level, n) {
    const acts = ["Dodge left", "Dodge right", "Jump", "Block", "Strike"];
    const moves = [
      { text: "The robot charges its laser!", hint: "The laser is aiming on the left.", snd: "charge", pan: -0.85, ans: "Dodge right", art: "🔴⬅️ 🤖" },
      { text: "The robot charges its laser!", hint: "The laser is aiming on the right.", snd: "charge", pan: 0.85, ans: "Dodge left", art: "🤖 ➡️🔴" },
      { text: "The robot lifts its giant foot!", hint: "It is going to stomp.", snd: "stomp", pan: 0, ans: "Jump", art: "🦶🤖" },
      { text: "The robot swings its metal claw!", hint: "The claw is coming at you.", snd: "claw", pan: 0, ans: "Block", art: "🦾🤖" },
      { text: "The robot hisses and its chest glows red!", hint: "It is overheating. Now is your chance!", snd: "steam", pan: 0, ans: "Strike", art: "🤖♨️" },
    ];
    // Every few moves the robot overheats, so the hero can strike.
    const m = (n % 3 === 2) ? moves[4] : pick(rng, moves.slice(0, 4));
    const pool = level === 1 ? ["Dodge left", "Dodge right", "Jump", "Block", "Strike"].filter(a => a === m.ans || ["Jump", "Strike"].includes(a)) : acts;
    const c = choices(rng, m.ans, pool, LEVELS[level].options);
    return { text: m.text, hint: m.hint, sounds: [[m.snd, m.pan, 0]], art: m.art, options: c.options, answer: c.answer,
      miss: m.hint + " The move was: " + m.ans.toLowerCase() + "." };
  },
});

const GAME_ORDER = CHAPTERS.reduce((all, ch) => all.concat(ch.games), []);
