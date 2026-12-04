/* world.js — the star map: seeded generation, planets, home base, fuel cells.
   One job: describe the place. Nothing here draws the ship or the HUD. */
'use strict';

/* Deterministic RNG (mulberry32). Same seed, same map, every load. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

var WORLD = {
  width: 4200,
  height: 3200,
  seed: 20261204,
  oreGoal: 100,
  homeName: '归雁港',
};

/* Six places worth reaching. yield = ore mined per second while docked. */
var PLANETS = [
  { id: 'ember',   name: '烬土',   kind: '熔岩行星', x: 3350, y: 620,  r: 52, yield: 6, color: '#e25822', dark: '#7a1f08', glow: '#ff9a3c',
    desc: '岩浆河里漂着星尘矿，产量最高，但离母港最远。' },
  { id: 'frost',   name: '霜寂',   kind: '冰原行星', x: 720,  y: 540,  r: 46, yield: 4, color: '#a8d8f0', dark: '#3d6a8a', glow: '#d6f2ff',
    desc: '冰盖下封着古老的矿脉，扫描能看到微光。' },
  { id: 'verdant', name: '翠蔓',   kind: '丛林行星', x: 2850, y: 2350, r: 58, yield: 5, color: '#4caf6d', dark: '#14532a', glow: '#8fe6a8',
    desc: '藤蔓缠住坠落的陨星，矿藏藏在叶海深处。' },
  { id: 'dune',    name: '黄沙',   kind: '沙漠行星', x: 1150, y: 2650, r: 44, yield: 3, color: '#e0b34a', dark: '#8a6a1d', glow: '#ffe08a',
    desc: '沙丘会移动，矿脉只在风暴过后露头。' },
  { id: 'cloud',   name: '绛云',   kind: '气态巨行星', x: 3650, y: 2050, r: 84, yield: 7, color: '#9b6dd6', dark: '#4a2a7a', glow: '#c9a6ff',
    desc: '云层深处凝着最纯的星尘，环带里全是碎矿。', ring: true },
  { id: 'station', name: '残阳站', kind: '废弃空间站', x: 1950, y: 1150, r: 40, yield: 4, color: '#9aa7b8', dark: '#39424f', glow: '#ffd27a',
    desc: '百年前的补给站，货舱里还剩几箱星尘矿。', station: true },
];

/* Home base: refuel here, and jump home from here once the hold is full. */
var HOME = { x: 2100, y: 1600, r: 60, name: '归雁港', kind: '母港' };

/* Floating fuel cells: +30 fuel on pickup. Positions from the seeded RNG. */
function buildFuelCells() {
  var rnd = mulberry32(WORLD.seed + 77);
  var cells = [];
  for (var i = 0; i < 10; i++) {
    cells.push({
      x: 300 + rnd() * (WORLD.width - 600),
      y: 300 + rnd() * (WORLD.height - 600),
      taken: false,
      phase: rnd() * Math.PI * 2,
    });
  }
  return cells;
}

/* Background stars in three parallax layers, also seeded. */
function buildStars() {
  var rnd = mulberry32(WORLD.seed);
  var stars = [];
  for (var i = 0; i < 700; i++) {
    stars.push({
      x: rnd() * WORLD.width,
      y: rnd() * WORLD.height,
      layer: 1 + Math.floor(rnd() * 3),
      size: 0.6 + rnd() * 1.6,
      twinkle: rnd() * Math.PI * 2,
      warm: rnd() < 0.25,
    });
  }
  return stars;
}

/* Surface speckle for a planet, seeded by its own id so it never moves. */
function planetSpeckle(planet) {
  var seed = WORLD.seed;
  for (var i = 0; i < planet.id.length; i++) seed += planet.id.charCodeAt(i) * 131;
  var rnd = mulberry32(seed);
  var dots = [];
  for (var i = 0; i < 26; i++) {
    var a = rnd() * Math.PI * 2;
    var d = Math.sqrt(rnd()) * (planet.r - 8);
    dots.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: 2 + rnd() * (planet.r / 9) });
  }
  return dots;
}

function resetWorld() {
  for (var i = 0; i < PLANETS.length; i++) {
    PLANETS[i].scanned = false;
    PLANETS[i].discovered = false;
    PLANETS[i].landed = false;
    PLANETS[i].mined = 0;
    PLANETS[i].speckle = planetSpeckle(PLANETS[i]);
  }
  return { stars: buildStars(), cells: buildFuelCells() };
}

function nearestPlanet(x, y) {
  var best = null, bestD = Infinity;
  for (var i = 0; i < PLANETS.length; i++) {
    var p = PLANETS[i];
    var d = Math.hypot(p.x - x, p.y - y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, gap: bestD };
}

function distToHome(x, y) {
  return Math.hypot(HOME.x - x, HOME.y - y) - HOME.r;
}
