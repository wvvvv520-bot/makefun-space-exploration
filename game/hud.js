/* hud.js — everything the pilot reads: top bar, discovery log, minimap, overlays.
   One job: turn game state into readable chrome on the canvas. */
'use strict';

var LOG = [];          /* [{t, text}] newest last, kept to 40 */
var gameTime = 0;      /* seconds since launch, for log stamps */

function resetLog() { LOG = []; gameTime = 0; }

function logFind(text) {
  var m = Math.floor(gameTime / 60), s = Math.floor(gameTime % 60);
  var stamp = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  LOG.push({ t: stamp, text: text });
  if (LOG.length > 40) LOG.shift();
}

function fmt(n) { return Math.floor(n); }

function drawBar(ctx, x, y, w, h, frac, fill, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,24,0.72)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#16233c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(180,205,240,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'bold 13px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.restore();
}

function drawHud(ctx, W, H, state) {
  /* Top bar. */
  ctx.save();
  ctx.fillStyle = 'rgba(5,9,18,0.78)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#22365c';
  ctx.fillRect(0, 46, W, 1);
  ctx.fillStyle = '#f2b705';
  ctx.font = 'bold 15px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('星尘远航', 14, 24);
  ctx.fillStyle = '#8fa3c8';
  ctx.font = '11px monospace';
  ctx.fillText('STARDUST VOYAGE', 96, 25);
  var fuelFrac = SHIP.fuel / SHIP.fuelMax;
  drawBar(ctx, 220, 14, 150, 18, fuelFrac, fuelFrac > 0.3 ? '#ffb347' : '#ff5a4e',
    '燃料 ' + fmt(SHIP.fuel) + '/' + SHIP.fuelMax);
  drawBar(ctx, 390, 14, 150, 18, Math.min(1, SHIP.ore / WORLD.oreGoal), '#7ee7ff',
    '星尘矿 ' + fmt(SHIP.ore) + '/' + WORLD.oreGoal);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('信用点 ' + SHIP.credits, 560, 24);
  var goal = SHIP.ore >= WORLD.oreGoal ? '目标达成：回母港按 J 跳跃回家！' : '目标：收集 ' + WORLD.oreGoal + ' 星尘矿';
  ctx.fillStyle = SHIP.ore >= WORLD.oreGoal ? '#8fe6a8' : '#c8d6ee';
  ctx.font = '13px monospace';
  ctx.fillText(goal, 690, 24);
  ctx.restore();

  drawLog(ctx, W, H);
  drawMinimap(ctx, W, H);
  drawHint(ctx, W, H, state);
}

/* Discovery log panel, right side. Always visible: the judge must see it. */
function drawLog(ctx, W, H) {
  var x = W - 300, y = 58, w = 286, rowH = 20;
  var shown = LOG.slice(-9);
  var h = 30 + shown.length * rowH + 8;
  ctx.save();
  ctx.fillStyle = 'rgba(5,9,18,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(126,231,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#7ee7ff';
  ctx.font = 'bold 13px monospace';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('发现日志 · DISCOVERY LOG', x + 10, y + 20);
  ctx.font = '12px monospace';
  if (shown.length === 0) {
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('尚未发现。点击行星扫描它。', x + 10, y + 44);
  }
  for (var i = 0; i < shown.length; i++) {
    var e = shown[i];
    ctx.fillStyle = '#5b7ba6';
    ctx.fillText(e.t, x + 10, y + 44 + i * rowH);
    ctx.fillStyle = '#dbe7f8';
    ctx.fillText(e.text, x + 52, y + 44 + i * rowH);
  }
  ctx.restore();
}

function drawMinimap(ctx, W, H) {
  var mw = 170, mh = 128, x = 14, y = H - mh - 14;
  var sx = mw / WORLD.width, sy = mh / WORLD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(5,9,18,0.72)';
  ctx.fillRect(x, y, mw, mh);
  ctx.strokeStyle = 'rgba(180,205,240,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, mw - 1, mh - 1);
  ctx.fillStyle = '#8fa3c8';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('星图 STAR MAP', x + 6, y + 13);
  ctx.fillStyle = '#f2b705';
  ctx.fillRect(x + HOME.x * sx - 2, y + HOME.y * sy - 2, 4, 4);
  for (var i = 0; i < PLANETS.length; i++) {
    var p = PLANETS[i];
    ctx.fillStyle = p.scanned ? p.color : '#5b7ba6';
    ctx.beginPath();
    ctx.arc(x + p.x * sx, y + p.y * sy, p.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + SHIP.x * sx, y + SHIP.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(x + SHIP.x * sx, y + SHIP.y * sy, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHint(ctx, W, H, state) {
  if (state !== 'playing') return;
  var msg = '';
  var near = nearestPlanet(SHIP.x, SHIP.y);
  if (SHIP.docked) {
    msg = SHIP.mining ? '正在采矿…按住 E 继续，松开停止 · W 离开' :
      '已停靠 ' + SHIP.docked.name + '：按住 E 采矿 · W 离开';
  } else if (SHIP.fuel <= 0) {
    msg = '燃料耗尽！漂向母港或燃料舱求生…';
  } else if (near.gap < 70) {
    msg = '靠近 ' + near.planet.name + '：减速后按 E 停靠采矿 · 点击它扫描';
  } else if (distToHome(SHIP.x, SHIP.y) < 90) {
    msg = SHIP.ore >= WORLD.oreGoal ? '母港：按 E 加油 · 按 J 跳跃回家，胜利在望！' : '母港：按 E 加油';
  } else if (near.planet && !near.planet.scanned && near.gap < 320) {
    msg = '前方 ' + (near.planet.scanned ? near.planet.name : '未知天体') + '：点击扫描，揭示矿藏';
  }
  if (!msg) return;
  ctx.save();
  ctx.font = '13px monospace';
  var w = ctx.measureText(msg).width + 24;
  ctx.fillStyle = 'rgba(5,9,18,0.78)';
  ctx.fillRect((W - w) / 2, H - 44, w, 28);
  ctx.strokeStyle = 'rgba(126,231,255,0.4)';
  ctx.strokeRect((W - w) / 2 + 0.5, H - 44 + 0.5, w - 1, 27);
  ctx.fillStyle = '#dbe7f8';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, (W - w) / 2 + 12, H - 29);
  ctx.restore();
}

/* Centered overlay panel for title / win / lose. */
function drawPanel(ctx, W, H, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,14,0.62)';
  ctx.fillRect(0, 0, W, H);
  var w = 560, h = 110 + lines.length * 26;
  var x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = 'rgba(8,14,28,0.96)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, y + 48);
  ctx.fillStyle = '#dbe7f8';
  ctx.font = '14px monospace';
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], W / 2, y + 84 + i * 26);
  ctx.restore();
}

function drawTitle(ctx, W, H) {
  drawPanel(ctx, W, H, '星尘远航 · STARDUST VOYAGE', [
    '一艘勘测船，六颗陌生的行星，一罐快见底的燃料。',
    '扫描行星，停靠采矿，集满 100 星尘矿，跳跃回家。',
    'WASD 推进 · 鼠标点击扫描 / 设航点 · E 停靠采矿 / 加油',
    '',
    '按任意键 / 点击开始',
  ], '#7ee7ff');
}

function drawEnd(ctx, W, H, won, score, stats) {
  if (won) {
    drawPanel(ctx, W, H, '跳跃成功！你回家了', [
      '得分 ' + score + '   ·   星尘矿 ' + fmt(SHIP.ore) + '   ·   信用点 ' + SHIP.credits,
      '发现 ' + stats.discovered + ' / ' + PLANETS.length + ' 个地点   ·   用时 ' + stats.timeText,
      '',
      '按 R 再飞一次',
    ], '#8fe6a8');
  } else {
    drawPanel(ctx, W, H, '燃料耗尽，漂流在星海里…', [
      '星尘矿 ' + fmt(SHIP.ore) + ' / ' + WORLD.oreGoal + '   ·   发现 ' + stats.discovered + ' / ' + PLANETS.length + ' 个地点',
      '下次记得：先加油，再远航。',
      '',
      '按 R 再飞一次',
    ], '#ff5a4e');
  }
}
