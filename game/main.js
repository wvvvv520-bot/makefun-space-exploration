/* main.js — Stardust Voyage: loop, input, rules, camera, world rendering.
   One job: run the game. World gen lives in world.js, the ship in ship.js,
   the chrome in hud.js, the blips in audio.js. */
'use strict';

var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');
var VW = 1280, VH = 720;

var state = 'title';       /* title | playing | win | lose */
var world = resetWorld();
var keys = {};
var mouse = { x: 0, y: 0 };
var elapsed = 0;           /* seconds in this run */
var driftTimer = 0;        /* seconds adrift with no fuel */
var mineTimer = 0;
var autopilot = false;     /* scene attract mode steers the ship */
var autoMineTimer = 0;
var score = 0;
var cam = { x: HOME.x - VW / 2, y: HOME.y - VH / 2 };

/* ---- scene presets (?scene=orbit|scan|surface|win): attract mode for shots ---- */
var params = new URLSearchParams(window.location.search);
var scene = params.get('scene') || '';

function presetLog(entries) {
  resetLog();
  for (var i = 0; i < entries.length; i++) {
    gameTime = 40 + i * 55;
    logFind(entries[i]);
  }
  gameTime = 40 + entries.length * 55;
}

function applyScene() {
  if (!scene) return;
  autopilot = true;
  state = 'playing';
  if (scene === 'orbit') {
    SHIP.x = 1700; SHIP.y = 1300; SHIP.vx = 90; SHIP.vy = 40;
    SHIP.fuel = 78; SHIP.ore = 34; SHIP.credits = 60;
    PLANETS[1].scanned = true; PLANETS[1].discovered = true;
    PLANETS[5].scanned = true; PLANETS[5].discovered = true;
    presetLog(['扫描 霜寂：冰盖下矿脉，产量 中', '发现 残阳站：废弃补给站，货舱有矿',
      '拾取燃料舱 +30 燃料', '停靠 霜寂：采矿 +18 星尘矿']);
  } else if (scene === 'scan') {
    var frost = PLANETS[1];
    SHIP.x = frost.x - 260; SHIP.y = frost.y + 120; SHIP.vx = 20; SHIP.vy = -10;
    SHIP.fuel = 64; SHIP.ore = 12; SHIP.credits = 25;
    frost.scanned = true; frost.discovered = true;
    SHIP.scanRing = { x: frost.x, y: frost.y, r: 30, max: 320 };
    presetLog(['扫描 霜寂：冰盖下矿脉，产量 中', '发现新地点：霜寂（冰原行星）',
      '拾取燃料舱 +30 燃料']);
  } else if (scene === 'surface') {
    var verd = PLANETS[2];
    SHIP.fuel = 52; SHIP.ore = 61; SHIP.credits = 85;
    verd.scanned = true; verd.discovered = true; verd.landed = true;
    PLANETS[1].scanned = true; PLANETS[1].discovered = true;
    SHIP.x = verd.x + verd.r + 26; SHIP.y = verd.y;
    dockAt(verd);
    SHIP.mining = true;
    presetLog(['扫描 翠蔓：叶海深处有矿，产量 中', '停靠 翠蔓：开始采矿',
      '扫描 霜寂：冰盖下矿脉，产量 中', '采矿 +23 星尘矿']);
  } else if (scene === 'win') {
    SHIP.x = HOME.x + 40; SHIP.y = HOME.y + HOME.r + 60;
    SHIP.fuel = 41; SHIP.ore = 100; SHIP.credits = 140;
    for (var i = 0; i < PLANETS.length; i++) { PLANETS[i].scanned = true; PLANETS[i].discovered = true; }
    presetLog(['扫描 烬土：岩浆河矿脉，产量 高', '扫描 绛云：云层深处矿脉，产量 高',
      '停靠 绛云：采矿 +31 星尘矿', '星尘矿已满 100/100，回母港跳跃回家！']);
    elapsed = 504; /* 8分24秒：一次像样的远航 */
    state = 'win';
    score = computeScore(true);
  }
  snapCamera();
}

function computeScore(won) {
  var discovered = 0;
  for (var i = 0; i < PLANETS.length; i++) if (PLANETS[i].discovered) discovered++;
  var s = Math.floor(SHIP.ore) * 10 + SHIP.credits + discovered * 50;
  if (won) s += 500 + Math.max(0, 900 - Math.floor(elapsed));
  return s;
}

function stats() {
  var discovered = 0;
  for (var i = 0; i < PLANETS.length; i++) if (PLANETS[i].discovered) discovered++;
  var m = Math.floor(elapsed / 60), s = Math.floor(elapsed % 60);
  return { discovered: discovered, timeText: m + '分' + (s < 10 ? '0' : '') + s + '秒' };
}

function resetGame() {
  world = resetWorld();
  resetShip();
  resetLog();
  elapsed = 0; driftTimer = 0; mineTimer = 0; score = 0;
  state = 'title';
  autopilot = false; autoMineTimer = 0;
  applyScene();
  snapCamera();
}

/* ---- input ---- */
window.addEventListener('keydown', function (e) {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  AudioFX.unlock();
  if (state === 'title') { state = 'playing'; logFind('从归雁港出发，星图已展开'); return; }
  if ((state === 'win' || state === 'lose') && e.key.toLowerCase() === 'r') { resetGame(); state = 'playing'; }
  if (state === 'playing' && e.key.toLowerCase() === 'j') tryJump();
});
window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('mousedown', function (e) {
  AudioFX.unlock();
  if (state === 'title') { state = 'playing'; logFind('从归雁港出发，星图已展开'); return; }
  if (state !== 'playing') return;
  var rect = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - rect.left) * (VW / rect.width);
  mouse.y = (e.clientY - rect.top) * (VH / rect.height);
  var wx = mouse.x + cam.x, wy = mouse.y + cam.y;
  clickAt(wx, wy);
});

function clickAt(wx, wy) {
  /* Clicked a planet? Scan it if close, else fly there and scan on arrival. */
  for (var i = 0; i < PLANETS.length; i++) {
    var p = PLANETS[i];
    if (Math.hypot(p.x - wx, p.y - wy) < p.r + 30) {
      autopilot = false;
      SHIP.waypoint = { x: p.x, y: p.y, scan: p };
      if (Math.hypot(p.x - SHIP.x, p.y - SHIP.y) - p.r < 380) scanPlanet(p);
      return;
    }
  }
  /* Clicked home? Fly back to refuel. */
  if (Math.hypot(HOME.x - wx, HOME.y - wy) < HOME.r + 30) {
    autopilot = false;
    SHIP.waypoint = { x: HOME.x, y: HOME.y + HOME.r + 60, home: true };
    return;
  }
  autopilot = false;
  SHIP.waypoint = { x: wx, y: wy };
}

function scanPlanet(p) {
  if (p.scanned) return;
  if (SHIP.fuel < 2) return;
  SHIP.fuel -= 2;
  SHIP.scanRing = { x: p.x, y: p.y, r: 10, max: 320 };
  p.scanned = true;
  if (!p.discovered) {
    p.discovered = true;
    SHIP.credits += 10;
    logFind('发现新地点：' + p.name + '（' + p.kind + '）');
    AudioFX.discover();
  }
  logFind('扫描 ' + p.name + '：' + p.desc.split('，')[0] + '，产量 ' +
    (p.yield >= 6 ? '高' : p.yield >= 4 ? '中' : '低'));
  AudioFX.scan();
}

function tryJump() {
  if (SHIP.ore < WORLD.oreGoal) { logFind('星尘矿不足 ' + WORLD.oreGoal + '，还差 ' + Math.ceil(WORLD.oreGoal - SHIP.ore)); return; }
  if (distToHome(SHIP.x, SHIP.y) > 120) { logFind('跳跃引擎需要回到母港附近'); return; }
  state = 'win';
  score = computeScore(true);
  AudioFX.win();
  logFind('跳跃回家！任务完成');
}

/* ---- rules, one fixed step ---- */
function step(dt) {
  gameTime += dt;
  elapsed += dt;
  var speed = Math.hypot(SHIP.vx, SHIP.vy);

  /* Keyboard thrust: WASD / arrows push in screen directions. */
  var ax = 0, ay = 0;
  if (keys['w'] || keys['arrowup']) ay -= 1;
  if (keys['s'] || keys['arrowdown']) ay += 1;
  if (keys['a'] || keys['arrowleft']) ax -= 1;
  if (keys['d'] || keys['arrowright']) ax += 1;
  if (ax || ay) {
    autopilot = false;
    var len = Math.hypot(ax, ay);
    applyThrust(ax / len, ay / len, dt);
  }

  /* Waypoint / autopilot steering. */
  var target = null;
  if (SHIP.waypoint) target = SHIP.waypoint;
  else if (autopilot) target = autoTarget();
  if (target && !SHIP.docked) {
    var st = steerTo(target.x, target.y);
    if (!st) {
      if (target.scan) { if (!target.scan.scanned) scanPlanet(target.scan); }
      SHIP.waypoint = null;
    } else if (st.dist > 90) {
      applyThrust(st.ax, st.ay, dt);
    } else if (speed > 90) {
      /* Brake as we close in. */
      applyThrust(-SHIP.vx / speed, -SHIP.vy / speed, dt);
    }
    /* Arrived at a planet: dock when slow and close. */
    if (target.scan && !SHIP.docked) {
      var gap = Math.hypot(target.scan.x - SHIP.x, target.scan.y - SHIP.y) - target.scan.r;
      if (gap < 46 && speed < 110) {
        dockAt(target.scan);
        if (!target.scan.landed) {
          target.scan.landed = true;
          SHIP.credits += 5;
          logFind('停靠 ' + target.scan.name + '：开始采矿');
          AudioFX.dock();
        }
        SHIP.waypoint = null;
      }
    }
  }

  /* Docked mining: hold E (or autopilot) to drill. */
  SHIP.mining = false;
  if (SHIP.docked) {
    if (keys['e'] || autopilot) {
      SHIP.mining = true;
      var gained = SHIP.docked.yield * dt;
      SHIP.ore += gained;
      SHIP.docked.mined += gained;
      mineTimer += dt;
      if (mineTimer > 1) {
        mineTimer = 0;
        AudioFX.mine();
        if (SHIP.ore >= WORLD.oreGoal) logFind('星尘矿已满 ' + WORLD.oreGoal + '/' + WORLD.oreGoal + '，回母港跳跃回家！');
      }
      if (autopilot) {
        autoMineTimer += dt;
        if (autoMineTimer > 4 || SHIP.ore >= WORLD.oreGoal) { autoMineTimer = 0; undock(); }
      }
    }
    if (keys['w'] || keys['arrowup']) undock();
  }

  /* Manual dock: E near a slow planet. */
  if (!SHIP.docked && keys['e']) {
    var near = nearestPlanet(SHIP.x, SHIP.y);
    if (near.gap < 46 && speed < 110) {
      dockAt(near.planet);
      if (!near.planet.landed) {
        near.planet.landed = true;
        SHIP.credits += 5;
        logFind('停靠 ' + near.planet.name + '：开始采矿');
        AudioFX.dock();
      }
    } else if (distToHome(SHIP.x, SHIP.y) < 90 && SHIP.fuel < SHIP.fuelMax) {
      SHIP.fuel = Math.min(SHIP.fuelMax, SHIP.fuel + 45 * dt);
      if (Math.random() < dt * 2) AudioFX.pickup();
    }
  }

  /* Fuel cells. */
  for (var i = 0; i < world.cells.length; i++) {
    var c = world.cells[i];
    if (!c.taken && Math.hypot(c.x - SHIP.x, c.y - SHIP.y) < 30) {
      c.taken = true;
      SHIP.fuel = Math.min(SHIP.fuelMax, SHIP.fuel + 30);
      SHIP.credits += 2;
      logFind('拾取燃料舱 +30 燃料');
      AudioFX.pickup();
    }
  }

  /* Out of fuel and adrift: the run ends. */
  if (SHIP.fuel <= 0 && !SHIP.docked && distToHome(SHIP.x, SHIP.y) > 90) {
    driftTimer += dt;
    if (speed < 25 && driftTimer > 3) {
      state = 'lose';
      score = computeScore(false);
      AudioFX.lose();
      logFind('燃料耗尽，飞船漂流在星海里…');
    }
  } else {
    driftTimer = 0;
  }

  stepShip(dt);
  /* Planets are solid: never fly through one. Push out, bleed speed. */
  if (!SHIP.docked) {
    for (var pi = 0; pi < PLANETS.length; pi++) {
      var pl = PLANETS[pi];
      var pdx = SHIP.x - pl.x, pdy = SHIP.y - pl.y;
      var pd = Math.hypot(pdx, pdy);
      var minD = pl.r + 14;
      if (pd < minD && pd > 0.01) {
        SHIP.x = pl.x + pdx / pd * minD;
        SHIP.y = pl.y + pdy / pd * minD;
        var vn = (SHIP.vx * pdx + SHIP.vy * pdy) / pd;
        if (vn < 0) { SHIP.vx -= vn * pdx / pd * 1.4; SHIP.vy -= vn * pdy / pd * 1.4; }
      }
    }
  }
  /* Camera follows the ship, clamped to the world. */
  var tx = SHIP.x - VW / 2, ty = SHIP.y - VH / 2;
  cam.x += (Math.max(0, Math.min(WORLD.width - VW, tx)) - cam.x) * Math.min(1, dt * 4);
  cam.y += (Math.max(0, Math.min(WORLD.height - VH, ty)) - cam.y) * Math.min(1, dt * 4);
}

function autoTarget() {
  /* Fly to the nearest unscanned planet; then the nearest one. */
  var best = null, bestD = Infinity;
  for (var i = 0; i < PLANETS.length; i++) {
    if (PLANETS[i].scanned) continue;
    var d = Math.hypot(PLANETS[i].x - SHIP.x, PLANETS[i].y - SHIP.y);
    if (d < bestD) { bestD = d; best = PLANETS[i]; }
  }
  if (!best) {
    for (var j = 0; j < PLANETS.length; j++) {
      var d2 = Math.hypot(PLANETS[j].x - SHIP.x, PLANETS[j].y - SHIP.y);
      if (d2 < bestD) { bestD = d2; best = PLANETS[j]; }
    }
  }
  return best ? { x: best.x, y: best.y, scan: best } : null;
}

/* ---- rendering ---- */
function snapCamera() {
  cam.x = Math.max(0, Math.min(WORLD.width - VW, SHIP.x - VW / 2));
  cam.y = Math.max(0, Math.min(WORLD.height - VH, SHIP.y - VH / 2));
}

function drawNebula(t) {
  var spots = [
    { x: 900, y: 700, r: 700, c: 'rgba(90,40,140,0.27)' },
    { x: 3200, y: 2400, r: 800, c: 'rgba(20,90,110,0.24)' },
    { x: 2100, y: 900, r: 550, c: 'rgba(140,60,40,0.17)' },
  ];
  for (var i = 0; i < spots.length; i++) {
    var s = spots[i];
    var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, s.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }
}

function drawStars(t) {
  for (var i = 0; i < world.stars.length; i++) {
    var s = world.stars[i];
    var px = s.x - cam.x * (0.2 + s.layer * 0.15);
    var py = s.y - cam.y * (0.2 + s.layer * 0.15);
    px = ((px % WORLD.width) + WORLD.width) % WORLD.width;
    py = ((py % WORLD.height) + WORLD.height) % WORLD.height;
    if (px < cam.x - 10 || px > cam.x + VW + 10 || py < cam.y - 10 || py > cam.y + VH + 10) continue;
    var tw = 0.65 + 0.35 * Math.sin(t * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (0.45 + s.layer * 0.2);
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#cfe4ff';
    ctx.fillRect(px, py, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.ring) {
    ctx.save();
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(201,166,255,0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r + 26, (p.r + 26) * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,166,255,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r + 40, (p.r + 40) * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  var g = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, p.r * 0.1, 0, 0, p.r);
  g.addColorStop(0, p.glow);
  g.addColorStop(0.45, p.color);
  g.addColorStop(1, p.dark);
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (var i = 0; i < p.speckle.length; i++) {
    var d = p.speckle[i];
    ctx.beginPath(); ctx.arc(d.dx, d.dy, d.r, 0, Math.PI * 2); ctx.fill();
  }
  if (p.station) {
    ctx.fillStyle = '#c8d2de';
    ctx.fillRect(-p.r * 0.7, -8, p.r * 1.4, 16);
    ctx.fillStyle = '#5b7ba6';
    ctx.fillRect(-p.r * 0.35, -22, 10, 44);
    ctx.fillRect(p.r * 0.2, -18, 8, 36);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = p.scanned ? 'rgba(126,231,255,0.5)' : 'rgba(120,140,175,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, p.r + 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  /* Label: name when scanned, mystery when not. */
  ctx.save();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  var label = p.scanned ? p.name + ' · ' + p.kind : '??? · 未知天体';
  var ly = p.y - p.r - 12;
  ctx.fillStyle = 'rgba(5,9,18,0.7)';
  var w = ctx.measureText(label).width + 12;
  ctx.fillRect(p.x - w / 2, ly - 14, w, 18);
  ctx.fillStyle = p.scanned ? '#e8f1ff' : '#8fa3c8';
  ctx.fillText(label, p.x, ly);
  if (p.scanned) {
    ctx.font = '11px monospace';
    ctx.fillStyle = '#7ee7ff';
    ctx.fillText('产量 ' + (p.yield >= 6 ? '高' : p.yield >= 4 ? '中' : '低') +
      ' · 已采 ' + Math.floor(p.mined), p.x, ly + 18);
  }
  ctx.restore();
}

function drawHome(ctx, t) {
  ctx.save();
  ctx.translate(HOME.x, HOME.y);
  var pulse = 1 + Math.sin(t * 2) * 0.06;
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = 'rgba(242,183,5,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, HOME.r + 14, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(242,183,5,0.3)';
  ctx.beginPath(); ctx.arc(0, 0, HOME.r + 26, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#1d2b4a';
  ctx.beginPath(); ctx.arc(0, 0, HOME.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#f2b705';
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a1224';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2b705';
  ctx.fillText('归雁港 · 母港', HOME.x, HOME.y - HOME.r - 12);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#c8d6ee';
  ctx.fillText('加油 · 跳跃回家', HOME.x, HOME.y + HOME.r + 20);
  ctx.restore();
}

function drawCells(ctx, t) {
  for (var i = 0; i < world.cells.length; i++) {
    var c = world.cells[i];
    if (c.taken) continue;
    var bob = Math.sin(t * 2 + c.phase) * 4;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(255,179,71,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-7, -9, 14, 18);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(-7, -3, 14, 4);
    ctx.strokeStyle = '#7a4a08';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-7, -9, 14, 18);
    ctx.restore();
  }
}

function render(t) {
  ctx.save();
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, VW, VH);
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  drawNebula(t);
  drawStars(t);
  drawHome(ctx, t);
  drawCells(ctx, t);
  for (var i = 0; i < PLANETS.length; i++) drawPlanet(ctx, PLANETS[i], t);
  drawShip(ctx, t);
  ctx.restore();
  drawHud(ctx, VW, VH, state);
  if (state === 'title') drawTitle(ctx, VW, VH);
  if (state === 'win') drawEnd(ctx, VW, VH, true, score, stats());
  if (state === 'lose') drawEnd(ctx, VW, VH, false, score, stats());
}

/* ---- fixed-timestep loop ---- */
var last = 0, acc = 0;
var STEP = 1 / 60;

function frame(ts) {
  requestAnimationFrame(frame);
  if (!last) last = ts;
  var dt = Math.min(0.1, (ts - last) / 1000);
  last = ts;
  if (state === 'playing') {
    acc += dt;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
  }
  render(ts / 1000);
}

resetGame();
requestAnimationFrame(frame);
