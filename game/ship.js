/* ship.js — the survey ship: inertia thrust physics, docking, mining, rendering.
   One job: how the ship moves and looks. The rules live in main.js. */
'use strict';

var SHIP = {
  x: HOME.x, y: HOME.y + HOME.r + 90,
  vx: 0, vy: 0, angle: -Math.PI / 2,
  thrust: 260,          /* px/s^2 of thrust */
  drag: 0.12,           /* gentle space drag per second */
  maxSpeed: 340,
  fuel: 100, fuelMax: 100,
  ore: 0, credits: 0,
  thrusting: false,
  docked: null,         /* planet object while docked, else null */
  mining: false,
  scanRing: null,       /* {x, y, r, max} while a scan pulse expands */
  waypoint: null,       /* {x, y} set by mouse click, autopilot steers to it */
  dead: false,
};

function resetShip() {
  SHIP.x = HOME.x; SHIP.y = HOME.y + HOME.r + 90;
  SHIP.vx = 0; SHIP.vy = 0; SHIP.angle = -Math.PI / 2;
  SHIP.fuel = 100; SHIP.ore = 0; SHIP.credits = 0;
  SHIP.thrusting = false; SHIP.docked = null; SHIP.mining = false;
  SHIP.scanRing = null; SHIP.waypoint = null; SHIP.dead = false;
}

/* Steer toward a point: returns {ax, ay} thrust direction, or null if there. */
function steerTo(tx, ty) {
  var dx = tx - SHIP.x, dy = ty - SHIP.y;
  var d = Math.hypot(dx, dy);
  if (d < 12) return null;
  return { ax: dx / d, ay: dy / d, dist: d };
}

function applyThrust(ax, ay, dt) {
  if (SHIP.fuel <= 0 || SHIP.docked) return;
  SHIP.vx += ax * SHIP.thrust * dt;
  SHIP.vy += ay * SHIP.thrust * dt;
  SHIP.fuel = Math.max(0, SHIP.fuel - 5.5 * dt);
  SHIP.thrusting = true;
  var speed = Math.hypot(SHIP.vx, SHIP.vy);
  if (speed > 0.5) SHIP.angle = Math.atan2(SHIP.vy, SHIP.vx);
}

function stepShip(dt) {
  if (SHIP.docked) {
    /* Parked on a surface: ride the planet, bleed speed. */
    SHIP.vx *= 0.8; SHIP.vy *= 0.8;
    SHIP.x = SHIP.docked.x + Math.cos(SHIP.dockedPark || 0) * (SHIP.docked.r + 26);
    SHIP.y = SHIP.docked.y + Math.sin(SHIP.dockedPark || 0) * (SHIP.docked.r + 26);
    return;
  }
  SHIP.thrusting = false;
  var damp = Math.pow(1 - SHIP.drag, dt * 60);
  SHIP.vx *= damp; SHIP.vy *= damp;
  var speed = Math.hypot(SHIP.vx, SHIP.vy);
  if (speed > SHIP.maxSpeed) {
    SHIP.vx = SHIP.vx / speed * SHIP.maxSpeed;
    SHIP.vy = SHIP.vy / speed * SHIP.maxSpeed;
  }
  SHIP.x += SHIP.vx * dt;
  SHIP.y += SHIP.vy * dt;
  /* Soft world edge: bounce back in, never lost. */
  if (SHIP.x < 40) { SHIP.x = 40; SHIP.vx = Math.abs(SHIP.vx) * 0.5; }
  if (SHIP.x > WORLD.width - 40) { SHIP.x = WORLD.width - 40; SHIP.vx = -Math.abs(SHIP.vx) * 0.5; }
  if (SHIP.y < 40) { SHIP.y = 40; SHIP.vy = Math.abs(SHIP.vy) * 0.5; }
  if (SHIP.y > WORLD.height - 40) { SHIP.y = WORLD.height - 40; SHIP.vy = -Math.abs(SHIP.vy) * 0.5; }
  if (SHIP.scanRing) {
    SHIP.scanRing.r += 420 * dt;
    if (SHIP.scanRing.r >= SHIP.scanRing.max) SHIP.scanRing = null;
  }
}

function dockAt(planet) {
  SHIP.docked = planet;
  SHIP.dockedPark = Math.atan2(SHIP.y - planet.y, SHIP.x - planet.x);
  SHIP.vx = 0; SHIP.vy = 0;
  SHIP.waypoint = null;
}

function undock() {
  if (!SHIP.docked) return;
  var a = SHIP.dockedPark || 0;
  SHIP.x = SHIP.docked.x + Math.cos(a) * (SHIP.docked.r + 34);
  SHIP.y = SHIP.docked.y + Math.sin(a) * (SHIP.docked.r + 34);
  SHIP.vx = Math.cos(a) * 40; SHIP.vy = Math.sin(a) * 40;
  SHIP.docked = null; SHIP.mining = false;
}

/* Draw the ship: a dart silhouette with a gold stripe, flame while thrusting. */
function drawShip(ctx, time) {
  ctx.save();
  ctx.translate(SHIP.x, SHIP.y);
  ctx.rotate(SHIP.angle + Math.PI / 2);
  if (SHIP.thrusting) {
    var flick = 14 + Math.sin(time * 40) * 5;
    ctx.beginPath();
    ctx.moveTo(-6, 12); ctx.lineTo(0, 12 + flick + 8); ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3, 12); ctx.lineTo(0, 12 + flick); ctx.lineTo(3, 12);
    ctx.closePath();
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, -18); ctx.lineTo(11, 12); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fillStyle = '#dfe8f5';
  ctx.fill();
  ctx.strokeStyle = '#5b7ba6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(5, 8); ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fillStyle = '#f2b705';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -2, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#7ee7ff';
  ctx.fill();
  ctx.restore();

  /* Mining beam while docked and drilling. */
  if (SHIP.mining && SHIP.docked) {
    var p = SHIP.docked;
    ctx.save();
    ctx.strokeStyle = 'rgba(242,183,5,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    ctx.moveTo(SHIP.x, SHIP.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
  }
  /* Scan pulse. */
  if (SHIP.scanRing) {
    var s = SHIP.scanRing;
    var a = Math.max(0, 1 - s.r / s.max);
    ctx.save();
    ctx.strokeStyle = 'rgba(126,231,255,' + (0.9 * a) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(126,231,255,' + (0.45 * a) + ')';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.92, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  /* Waypoint marker. */
  if (SHIP.waypoint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(143,231,168,0.9)';
    ctx.lineWidth = 2;
    var w = SHIP.waypoint, pulse = 6 + Math.sin(time * 5) * 2;
    ctx.beginPath(); ctx.arc(w.x, w.y, pulse + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w.x - pulse - 12, w.y); ctx.lineTo(w.x - pulse - 2, w.y);
    ctx.moveTo(w.x + pulse + 2, w.y); ctx.lineTo(w.x + pulse + 12, w.y);
    ctx.moveTo(w.x, w.y - pulse - 12); ctx.lineTo(w.x, w.y - pulse - 2);
    ctx.moveTo(w.x, w.y + pulse + 2); ctx.lineTo(w.x, w.y + pulse + 12);
    ctx.stroke();
    ctx.restore();
  }
}
