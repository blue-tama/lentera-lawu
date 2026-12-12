// All drawing: stone terraces under mountain mist, the lantern bearer's warm
// radius, a gold-green EXIT gate that reads from across the screen, and a HUD
// where TIME and STEPS are big enough to read in a shrunk screenshot.
import {
  VIEW_W, VIEW_H, HUD_H, PANEL_W, EXIT_COLOR, SHARD_COLOR, SENTINEL_COLOR,
  formatClock, HOW_TO_PLAY, starRating,
} from './config.js';
import { drawMinimap, roundRect } from './minimap.js';
import { shardsCollected } from './world.js';

export function mazeLayout(game) {
  const { cols, rows } = game.level.maze;
  const areaW = VIEW_W - PANEL_W - 48;
  const areaH = VIEW_H - HUD_H - 40;
  const cell = Math.floor(Math.min(areaW / cols, areaH / rows));
  const w = cell * cols, h = cell * rows;
  return { x: 24 + (areaW - w) / 2, y: HUD_H + 16 + (areaH - h) / 2, w, h, cell };
}

export function drawScene(ctx, game) {
  const theme = game.theme;
  drawBackdrop(ctx, game);
  drawMaze(ctx, game);
  drawActors(ctx, game);
  drawFog(ctx, game);
  drawParticles(ctx, game);
  drawHud(ctx, game);
  drawSidePanel(ctx, game);
  if (game.state === 'title') drawTitleOverlay(ctx, game);
  if (game.state === 'pause') drawCenterCard(ctx, game, 'PAUSED', ['P or click to keep walking']);
  if (game.showHelp && game.state !== 'title') drawHelpOverlay(ctx, game);
  if (game.state === 'levelwin') drawLevelWinOverlay(ctx, game);
  if (game.state === 'final') drawFinalOverlay(ctx, game);
  if (game.flashText && game.now < game.flashUntil) drawFlash(ctx, game);
}

function drawBackdrop(ctx, game) {
  const theme = game.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, theme.sky);
  grad.addColorStop(1, '#0a0810');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars and a far Lawu ridge silhouette behind the terrace.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % VIEW_W, y = (i * 97) % 300;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 80) {
    ctx.lineTo(x, VIEW_H - 60 - Math.abs(Math.sin(x * 0.011)) * 130);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  // Moon.
  ctx.fillStyle = theme.glow;
  ctx.beginPath(); ctx.arc(VIEW_W - PANEL_W - 90, 118, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = theme.sky;
  ctx.beginPath(); ctx.arc(VIEW_W - PANEL_W - 76, 108, 22, 0, Math.PI * 2); ctx.fill();
}

function drawMaze(ctx, game) {
  const theme = game.theme;
  const layout = mazeLayout(game);
  game.layout = layout;
  const { maze, explored } = game.level;
  const { cell } = layout;
  // Terrace slab.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, layout.x - 12, layout.y - 12, layout.w + 24, layout.h + 24, 14); ctx.fill();
  ctx.strokeStyle = theme.wallTop; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
  roundRect(ctx, layout.x - 12, layout.y - 12, layout.w + 24, layout.h + 24, 14); ctx.stroke();
  ctx.globalAlpha = 1;

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = layout.x + x * cell, py = layout.y + y * cell;
      const seen = explored.has(`${x},${y}`);
      ctx.fillStyle = seen ? ((x + y) % 2 ? theme.floor : theme.floorAlt) : 'rgba(16,14,24,0.92)';
      ctx.fillRect(px, py, cell, cell);
      if (seen && (x * 7 + y * 13) % 9 === 0) { // worn stone speckle
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(px + cell * 0.2, py + cell * 0.55, cell * 0.22, 2);
      }
    }
  }
  drawPickupsAndGates(ctx, game, layout);
  drawWalls(ctx, game, layout);
}

function drawWalls(ctx, game, layout) {
  const theme = game.theme;
  const { maze, explored } = game.level;
  const { cell } = layout;
  const thick = Math.max(3, cell * 0.2);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y * maze.cols + x];
      const seen = explored.has(`${x},${y}`);
      const px = layout.x + x * cell, py = layout.y + y * cell;
      ctx.fillStyle = seen ? theme.wall : 'rgba(24,20,34,0.95)';
      if (c.walls.n) ctx.fillRect(px - thick / 2, py - thick / 2, cell + thick, thick);
      if (c.walls.w) ctx.fillRect(px - thick / 2, py - thick / 2, thick, cell + thick);
      if (c.walls.e && x === maze.cols - 1) ctx.fillRect(px + cell - thick / 2, py - thick / 2, thick, cell + thick);
      if (c.walls.s && y === maze.rows - 1) ctx.fillRect(px - thick / 2, py + cell - thick / 2, cell + thick, thick);
      if (seen) { // lit stone cap so walls read instantly
        ctx.fillStyle = theme.wallTop;
        if (c.walls.n) ctx.fillRect(px - thick / 2, py - thick / 2, cell + thick, Math.max(1.6, thick * 0.38));
        if (c.walls.w) ctx.fillRect(px - thick / 2, py - thick / 2, Math.max(1.6, thick * 0.38), cell + thick);
      }
    }
  }
}

function cellCenter(layout, x, y) {
  return { x: layout.x + (x + 0.5) * layout.cell, y: layout.y + (y + 0.5) * layout.cell };
}

function drawPickupsAndGates(ctx, game, layout) {
  const level = game.level;
  const { cell } = layout;
  const t = game.now / 1000;
  // Chalk marks: white X on tried stone.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.6, cell * 0.07);
  for (const key of level.chalk) {
    const [x, y] = key.split(',').map(Number);
    const c = cellCenter(layout, x, y), r = cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(c.x - r, c.y - r); ctx.lineTo(c.x + r, c.y + r);
    ctx.moveTo(c.x + r, c.y - r); ctx.lineTo(c.x - r, c.y + r);
    ctx.stroke();
  }
  // Sprung mist traps stay marked as pale mist pools.
  for (const trap of level.traps) {
    if (!trap.sprung) continue;
    const c = cellCenter(layout, trap.x, trap.y);
    ctx.fillStyle = 'rgba(190,215,235,0.4)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, cell * 0.42, cell * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const shard of level.shards) {
    if (shard.taken || !level.explored.has(`${shard.x},${shard.y}`)) continue;
    drawShard(ctx, cellCenter(layout, shard.x, shard.y), cell, t);
  }
  if (level.key && !level.key.taken && level.explored.has(`${level.key.x},${level.key.y}`)) {
    drawBrassKey(ctx, cellCenter(layout, level.key.x, level.key.y), cell);
  }
  if (level.torch && !level.torch.taken && level.explored.has(`${level.torch.x},${level.torch.y}`)) {
    const c = cellCenter(layout, level.torch.x, level.torch.y);
    ctx.fillStyle = '#ff9d3e';
    ctx.beginPath(); ctx.arc(c.x, c.y - cell * 0.12, cell * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(c.x - 2, c.y, 4, cell * 0.3);
  }
  drawShortcutGate(ctx, game, layout);
  drawExitGate(ctx, game, layout);
}

function drawShard(ctx, c, cell, t) {
  const bob = Math.sin(t * 3 + c.x) * cell * 0.05;
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 2, c.x, c.y + bob, cell * 0.85);
  glow.addColorStop(0, 'rgba(255,210,62,0.55)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - cell, c.y - cell, cell * 2, cell * 2);
  ctx.fillStyle = SHARD_COLOR;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.34 + bob);
  ctx.lineTo(c.x + cell * 0.2, c.y + bob);
  ctx.lineTo(c.x, c.y + cell * 0.34 + bob);
  ctx.lineTo(c.x - cell * 0.2, c.y + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(c.x, c.y + bob, cell * 0.07, 0, Math.PI * 2); ctx.fill();
}

function drawBrassKey(ctx, c, cell) {
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = Math.max(2.4, cell * 0.1);
  ctx.beginPath(); ctx.arc(c.x - cell * 0.14, c.y, cell * 0.15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + cell * 0.3, c.y);
  ctx.moveTo(c.x + cell * 0.2, c.y); ctx.lineTo(c.x + cell * 0.2, c.y + cell * 0.14);
  ctx.moveTo(c.x + cell * 0.3, c.y); ctx.lineTo(c.x + cell * 0.3, c.y + cell * 0.18);
  ctx.stroke();
}

function drawShortcutGate(ctx, game, layout) {
  const s = game.level.shortcut;
  if (!s || game.level.shortcutOpen) return;
  if (!game.level.explored.has(`${s.ax},${s.ay}`) && !game.level.explored.has(`${s.bx},${s.by}`)) return;
  const a = cellCenter(layout, s.ax, s.ay), b = cellCenter(layout, s.bx, s.by);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const vertical = s.ax !== s.bx;
  ctx.fillStyle = '#3a2c18';
  if (vertical) ctx.fillRect(mx - 4, my - layout.cell * 0.5, 8, layout.cell);
  else ctx.fillRect(mx - layout.cell * 0.5, my - 4, layout.cell, 8);
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    if (vertical) { ctx.moveTo(mx, my + i * layout.cell * 0.3); ctx.lineTo(mx, my + i * layout.cell * 0.3 + 1); }
    else { ctx.moveTo(mx + i * layout.cell * 0.3, my); ctx.lineTo(mx + i * layout.cell * 0.3 + 1, my); }
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath(); ctx.arc(mx, my, Math.max(4, layout.cell * 0.14), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241806';
  ctx.beginPath(); ctx.arc(mx, my, Math.max(1.8, layout.cell * 0.055), 0, Math.PI * 2); ctx.fill();
}

// The way out: a glowing split-gate (candi bentar) with a big EXIT label and
// three shard sockets that fill as shards are collected. Always visible
// through the mist — worth finding, and findable.
function drawExitGate(ctx, game, layout) {
  const level = game.level;
  const c = cellCenter(layout, level.exit.x, level.exit.y);
  const cell = layout.cell;
  const open = level.exitOpen;
  const pulse = 0.75 + Math.sin(game.now / 300) * 0.25;
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cell * 1.9);
  glow.addColorStop(0, open ? `rgba(61,255,142,${0.5 * pulse})` : 'rgba(61,255,142,0.22)');
  glow.addColorStop(1, 'rgba(61,255,142,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - cell * 2, c.y - cell * 2, cell * 4, cell * 4);
  // Two stepped stone towers.
  ctx.fillStyle = open ? '#14532d' : '#1c2b22';
  for (const side of [-1, 1]) {
    const tx = c.x + side * cell * 0.3;
    for (let i = 0; i < 4; i++) {
      const w = cell * (0.34 - i * 0.055);
      ctx.fillRect(tx - w / 2, c.y + cell * 0.42 - (i + 1) * cell * 0.24, w, cell * 0.24);
    }
  }
  ctx.fillStyle = open ? EXIT_COLOR : 'rgba(61,255,142,0.45)';
  ctx.fillRect(c.x - cell * 0.09, c.y - cell * 0.5, cell * 0.18, cell * 0.92);
  // Shard sockets + label: above the gate, or below it on the top row so the
  // HUD never clips the way out.
  const got = shardsCollected(level);
  const labelBelow = level.exit.y < 2;
  for (let i = 0; i < 3; i++) {
    const sx = c.x + (i - 1) * cell * 0.34;
    const sy = labelBelow ? c.y + cell * 0.78 : c.y - cell * 0.72;
    ctx.fillStyle = i < got ? SHARD_COLOR : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - cell * 0.13); ctx.lineTo(sx + cell * 0.09, sy);
    ctx.lineTo(sx, sy + cell * 0.13); ctx.lineTo(sx - cell * 0.09, sy);
    ctx.closePath(); ctx.fill();
  }
  ctx.font = `800 ${Math.max(15, cell * 0.62)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT_COLOR;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 4;
  const labelY = labelBelow ? c.y + cell * 1.28 : c.y - cell * 0.95;
  const labelX = Math.max(layout.x + cell * 1.1, Math.min(layout.x + layout.w - cell * 1.1, c.x));
  ctx.strokeText('EXIT', labelX, labelY);
  ctx.fillText('EXIT', labelX, labelY);
}

function drawActors(ctx, game) {
  const layout = game.layout;
  for (const s of game.sentinels) {
    if (!game.level.explored.has(`${s.x},${s.y}`)) continue;
    drawSentinel(ctx, game, layout, s);
  }
  drawLanternBearer(ctx, game, layout);
}

function drawSentinel(ctx, game, layout, s) {
  const c = cellCenter(layout, s.px, s.py);
  const cell = layout.cell;
  const wob = Math.sin(game.now / 240 + s.phase) * cell * 0.04;
  ctx.fillStyle = 'rgba(10,6,16,0.92)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + wob, cell * 0.3, cell * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = SENTINEL_COLOR; ctx.globalAlpha = 0.65; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(c.x, c.y + wob, cell * 0.3, cell * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = SENTINEL_COLOR;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(c.x + side * cell * 0.11, c.y - cell * 0.14 + wob, Math.max(1.8, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternBearer(ctx, game, layout) {
  const p = game.player;
  const cell = layout.cell;
  const bump = p.bumpT > 0 ? Math.sin(p.bumpT * Math.PI) * 0.12 : 0;
  const c = cellCenter(layout, p.px + p.bumpDx * bump, p.py + p.bumpDy * bump);
  const bob = p.moveT < 1 ? Math.abs(Math.sin(p.moveT * Math.PI)) * cell * 0.05 : 0;
  // Cloak.
  ctx.fillStyle = '#7c2d3e';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.34 - bob);
  ctx.lineTo(c.x + cell * 0.26, c.y + cell * 0.4);
  ctx.lineTo(c.x - cell * 0.26, c.y + cell * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a63d52';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.34 - bob);
  ctx.lineTo(c.x + cell * 0.14, c.y + cell * 0.4);
  ctx.lineTo(c.x - cell * 0.05, c.y + cell * 0.4);
  ctx.closePath(); ctx.fill();
  // Head + headcloth.
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(c.x, c.y - cell * 0.3 - bob, cell * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = game.theme.accent;
  ctx.beginPath(); ctx.arc(c.x, c.y - cell * 0.36 - bob, cell * 0.16, Math.PI, Math.PI * 2); ctx.fill();
  // Lantern on a stick, swinging with the walk.
  const swing = Math.sin(game.now / 260) * cell * 0.05;
  const lx = c.x + p.facing * cell * 0.34, ly = c.y - cell * 0.05 + swing - bob;
  ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.beginPath(); ctx.moveTo(c.x, c.y - cell * 0.12 - bob); ctx.lineTo(lx, ly - cell * 0.16); ctx.stroke();
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 1.15);
  glow.addColorStop(0, 'rgba(255,205,110,0.85)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - cell * 1.2, ly - cell * 1.2, cell * 2.4, cell * 2.4);
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(lx - cell * 0.11, ly - cell * 0.15, cell * 0.22, cell * 0.3);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(lx - cell * 0.07, ly - cell * 0.1, cell * 0.14, cell * 0.2);
}

// Mist: dark beyond the lantern, translucent over explored ground, clear
// inside the radius. The exit glow punches through (drawn before, label after
// fog is avoided by keeping fog alpha modest over explored cells).
function drawFog(ctx, game) {
  const layout = game.layout;
  const { maze, explored } = game.level;
  const p = game.player;
  const radius = game.lanternRadius();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = Math.hypot(x - p.px, y - p.py);
      if (d <= radius * 0.72) continue;
      const seen = explored.has(`${x},${y}`);
      const fade = Math.min(1, (d - radius * 0.72) / (radius * 0.9));
      const alpha = seen ? fade * 0.2 : 0.3 + fade * 0.5;
      ctx.fillStyle = `rgba(10,10,20,${alpha.toFixed(3)})`;
      ctx.fillRect(layout.x + x * layout.cell, layout.y + y * layout.cell, layout.cell, layout.cell);
    }
  }
  // Drifting mist wisps.
  ctx.fillStyle = 'rgba(220,230,245,0.05)';
  for (let i = 0; i < 7; i++) {
    const wx = ((i * 311 + game.now * 0.012) % (layout.w + 240)) - 120 + layout.x;
    const wy = layout.y + ((i * 149) % Math.max(1, layout.h));
    ctx.beginPath(); ctx.ellipse(wx, wy, 130, 26, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (game.penaltyFlashUntil > game.now) {
    ctx.fillStyle = 'rgba(255,60,80,0.16)';
    ctx.fillRect(layout.x - 12, layout.y - 12, layout.w + 24, layout.h + 24);
  }
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    const age = (game.now - pt.born) / pt.life;
    if (age >= 1) continue;
    const layout = game.layout;
    const x = layout.x + (pt.x + pt.vx * age) * layout.cell;
    const y = layout.y + (pt.y + pt.vy * age) * layout.cell;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, layout.cell * 0.06 * (1 - age)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// HUD: TIME and STEPS huge (the run is timed and counted), level, shards, key.
function drawHud(ctx, game) {
  const theme = game.theme;
  ctx.fillStyle = 'rgba(5,4,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.ink;
  ctx.font = '800 25px Georgia, serif';
  ctx.fillText('LENTERA LAWU', 24, 33);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = theme.accent;
  ctx.fillText(`Level ${game.levelIndex + 1}/5 · ${game.level.spec.name}`, 24, 57);

  const stat = (x, label, value, color = theme.ink) => {
    ctx.textAlign = 'left';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillStyle = theme.accent;
    ctx.fillText(label, x, 24);
    ctx.font = '800 34px Georgia, serif';
    ctx.fillStyle = color;
    ctx.fillText(value, x, 60);
  };
  stat(330, 'TIME', formatClock(game.elapsedSec));
  stat(500, 'STEPS', String(game.totalSteps));
  stat(650, 'BEST', game.bestSec ? formatClock(game.bestSec) : '--:--');
  // Shard diamonds.
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = theme.accent;
  ctx.fillText('SHARDS', 800, 24);
  const got = shardsCollected(game.level);
  for (let i = 0; i < 3; i++) {
    const sx = 818 + i * 34, sy = 46;
    ctx.fillStyle = i < got ? SHARD_COLOR : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 15); ctx.lineTo(sx + 10, sy); ctx.lineTo(sx, sy + 15); ctx.lineTo(sx - 10, sy);
    ctx.closePath(); ctx.fill();
  }
  ctx.font = '800 20px Georgia, serif';
  ctx.fillStyle = theme.ink;
  ctx.fillText(`${got}/3`, 800 + 3 * 34, 54);
  if (game.hasKey) {
    ctx.fillStyle = '#e8b34b';
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText('KEY', 800 + 3 * 34 + 52, 54);
  }
  if (game.penaltyText && game.now < game.penaltyUntil) {
    ctx.font = '800 30px Georgia, serif';
    ctx.fillStyle = '#ff6b81';
    ctx.textAlign = 'right';
    ctx.fillText(game.penaltyText, VIEW_W - 24, 52);
    ctx.textAlign = 'left';
  }
}

function drawSidePanel(ctx, game) {
  const theme = game.theme;
  const panelX = VIEW_W - PANEL_W;
  ctx.fillStyle = 'rgba(5,4,10,0.55)';
  ctx.fillRect(panelX, HUD_H, PANEL_W, VIEW_H - HUD_H);
  ctx.fillStyle = theme.accent; ctx.globalAlpha = 0.6;
  ctx.fillRect(panelX, HUD_H, 2, VIEW_H - HUD_H);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.ink;
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText('Find 3 shards,', panelX + 20, HUD_H + 34);
  ctx.fillText('light the EXIT', panelX + 20, HUD_H + 58);
  const mapRect = drawMinimap(ctx, game);
  // Legend + controls under the map.
  const lx = panelX + 22;
  let ly = Math.max(512, mapRect.y + mapRect.h + 72);
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = theme.accent;
  ctx.fillText('LEGEND', lx, ly); ly += 24;
  const legend = [
    [SHARD_COLOR, 'lantern shard (need 3)'],
    [EXIT_COLOR, 'exit gate'],
    [SENTINEL_COLOR, 'shadow sentinel — avoid'],
    ['#e8b34b', 'brass key / shortcut gate'],
    ['#ffffff', 'your chalk mark'],
  ];
  ctx.font = '600 14.5px Georgia, serif';
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(lx + 6, ly - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme.ink;
    ctx.fillText(text, lx + 20, ly);
    ly += 23;
  }
  ly += 8;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('CONTROLS', lx, ly); ly += 23;
  ctx.fillStyle = theme.ink;
  ctx.font = '600 14.5px Georgia, serif';
  for (const line of ['WASD / arrows — walk', 'Click corridor — auto-walk',
    'C / right-click — chalk mark', 'P pause · R restart · M mute · H help']) {
    ctx.fillText(line, lx, ly); ly += 22;
  }
}

function drawFlash(ctx, game) {
  ctx.font = '700 21px Georgia, serif';
  const w = ctx.measureText(game.flashText).width + 44;
  const x = (VIEW_W - PANEL_W - w) / 2, y = VIEW_H - 58;
  ctx.fillStyle = 'rgba(5,4,10,0.82)';
  roundRect(ctx, x, y, w, 40, 10); ctx.fill();
  ctx.strokeStyle = game.theme.accent; ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, 40, 10); ctx.stroke();
  ctx.fillStyle = game.theme.ink;
  ctx.textAlign = 'center';
  ctx.fillText(game.flashText, x + w / 2, y + 27);
  ctx.textAlign = 'left';
}

function dimWhole(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4,3,9,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitleOverlay(ctx, game) {
  dimWhole(ctx, 0.55);
  const cx = (VIEW_W - PANEL_W) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = game.theme.glow;
  ctx.font = '800 74px Georgia, serif';
  ctx.fillText('LENTERA LAWU', cx, 208);
  ctx.font = 'italic 600 27px Georgia, serif';
  ctx.fillStyle = game.theme.accent;
  ctx.fillText('Labirin Kabut Cetho — five misty terraces, one lantern', cx, 248);
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = game.theme.ink;
  ctx.fillText('Collect 3 lantern shards on each terrace to light the EXIT gate.', cx, 292);
  ctx.fillText('Wrong turns cost time. Sentinels cost more.', cx, 320);
  // How-to card.
  const cardW = 560, cardX = cx - cardW / 2, cardY = 348;
  ctx.fillStyle = 'rgba(5,4,10,0.85)';
  roundRect(ctx, cardX, cardY, cardW, 252, 14); ctx.fill();
  ctx.strokeStyle = game.theme.accent; ctx.lineWidth = 1.6;
  roundRect(ctx, cardX, cardY, cardW, 252, 14); ctx.stroke();
  ctx.textAlign = 'left';
  let y = cardY + 38;
  for (const [key, what] of HOW_TO_PLAY) {
    ctx.font = '800 17px Georgia, serif';
    ctx.fillStyle = game.theme.accent;
    ctx.fillText(key, cardX + 28, y);
    ctx.font = '600 17px Georgia, serif';
    ctx.fillStyle = game.theme.ink;
    ctx.fillText(what, cardX + 252, y);
    y += 29;
  }
  ctx.textAlign = 'center';
  const pulse = 0.7 + Math.sin(game.now / 320) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.font = '800 27px Georgia, serif';
  ctx.fillStyle = EXIT_COLOR;
  ctx.fillText('Press ENTER or click to light the lantern', cx, 668);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawCenterCard(ctx, game, title, lines) {
  dimWhole(ctx, 0.55);
  const cx = (VIEW_W - PANEL_W) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = game.theme.glow;
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText(title, cx, 360);
  ctx.font = '600 21px Georgia, serif';
  ctx.fillStyle = game.theme.ink;
  lines.forEach((line, i) => ctx.fillText(line, cx, 404 + i * 30));
  ctx.textAlign = 'left';
}

function drawHelpOverlay(ctx, game) {
  dimWhole(ctx, 0.6);
  const cx = (VIEW_W - PANEL_W) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = game.theme.glow;
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('HOW TO PLAY', cx, 240);
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = game.theme.ink;
  HOW_TO_PLAY.forEach(([key, what], i) => {
    ctx.fillText(what ? `${key} — ${what}` : key, cx, 292 + i * 32);
  });
  ctx.fillText('H to close', cx, 292 + HOW_TO_PLAY.length * 32 + 16);
  ctx.textAlign = 'left';
}

function drawLevelWinOverlay(ctx, game) {
  dimWhole(ctx, 0.5);
  const cx = (VIEW_W - PANEL_W) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT_COLOR;
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText('TERRACE LIT!', cx, 320);
  ctx.fillStyle = game.theme.ink;
  ctx.font = '700 25px Georgia, serif';
  const s = game.lastLevelStats;
  if (s) {
    ctx.fillText(`${s.name} cleared in ${formatClock(s.seconds)} · ${s.steps} steps`, cx, 368);
    ctx.font = '600 20px Georgia, serif';
    ctx.fillText(`Mist traps ${s.traps} · caught ${s.caught}× · map ${s.exploredPct}% explored`, cx, 402);
  }
  ctx.font = '800 25px Georgia, serif';
  ctx.fillStyle = game.theme.glow;
  ctx.fillText(game.levelIndex >= 4 ? 'ENTER — dawn at the summit' : 'ENTER — climb to the next terrace', cx, 462);
  ctx.textAlign = 'left';
}

function drawFinalOverlay(ctx, game) {
  dimWhole(ctx, 0.58);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = game.theme.glow;
  ctx.font = '800 66px Georgia, serif';
  ctx.fillText('DAWN ON LAWU', cx, 196);
  ctx.font = 'italic 600 25px Georgia, serif';
  ctx.fillStyle = game.theme.accent;
  ctx.fillText('All five terraces lit — the mist lets go of the mountain', cx, 236);
  const stars = starRating(game.elapsedSec, game.trapsHit, game.timesCaught);
  ctx.font = '800 64px Georgia, serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? SHARD_COLOR : 'rgba(255,255,255,0.2)';
    ctx.fillText('★', cx + (i - 1) * 84, 330);
  }
  ctx.font = '700 27px Georgia, serif';
  ctx.fillStyle = game.theme.ink;
  const rows = [
    ['Total time', formatClock(game.elapsedSec)],
    ['Total steps', String(game.totalSteps)],
    ['Mist traps sprung', String(game.trapsHit)],
    ['Caught by sentinels', String(game.timesCaught)],
    ['Best run', game.bestSec ? formatClock(game.bestSec) : '—'],
  ];
  rows.forEach(([label, value], i) => {
    const y = 392 + i * 40;
    ctx.textAlign = 'right';
    ctx.fillStyle = game.theme.accent;
    ctx.fillText(label, cx - 24, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = game.theme.ink;
    ctx.fillText(value, cx + 24, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '800 26px Georgia, serif';
  ctx.fillStyle = EXIT_COLOR;
  ctx.fillText('ENTER — walk the terraces again', cx, 392 + rows.length * 40 + 36);
  ctx.textAlign = 'left';
}
