// The terrace map in the right panel: it fills in cell by cell as the lantern
// explores, and remembers shards, the key, chalk marks and sprung mist traps
// once seen. The EXIT is always marked — the puzzle is the route, not the
// destination. Clicking the map drops a ping the player can walk toward.
import { EXIT_COLOR, SHARD_COLOR, SENTINEL_COLOR, formatClock } from './config.js';
import { exploredFraction, shardsCollected } from './world.js';

export function minimapRect(game) {
  const { cols, rows } = game.level.maze;
  const panelX = game.view.w - game.view.panelW;
  const maxW = game.view.panelW - 36;
  const maxH = 300;
  const cell = Math.max(4, Math.floor(Math.min(maxW / cols, maxH / rows)));
  const w = cell * cols, h = cell * rows;
  return { x: panelX + (game.view.panelW - w) / 2, y: 176, w, h, cell };
}

export function drawMinimap(ctx, game) {
  const theme = game.theme;
  const rect = minimapRect(game);
  const { maze, explored } = game.level;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, rect.x - 10, rect.y - 34, rect.w + 20, rect.h + 62, 12); ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5;
  roundRect(ctx, rect.x - 10, rect.y - 34, rect.w + 20, rect.h + 62, 12); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.ink;
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', rect.x - 2, rect.y - 12);
  ctx.font = '600 14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  ctx.fillText(`${Math.round(exploredFraction(game.level) * 100)}% explored`, rect.x + rect.w + 2, rect.y - 12);

  // Unexplored stone is near-black; explored corridors light up warm.
  ctx.fillStyle = 'rgba(8,8,14,0.92)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!explored.has(`${x},${y}`)) continue;
      ctx.fillStyle = (x + y) % 2 ? theme.floor : theme.floorAlt;
      ctx.fillRect(rect.x + x * rect.cell, rect.y + y * rect.cell, rect.cell, rect.cell);
    }
  }
  drawMinimapWalls(ctx, game, rect);
  drawMinimapMarkers(ctx, game, rect);

  ctx.textAlign = 'left';
  ctx.font = '600 13.5px Georgia, serif';
  ctx.fillStyle = theme.ink;
  const footY = rect.y + rect.h + 22;
  ctx.fillText(`Shards ${shardsCollected(game.level)}/3`, rect.x - 2, footY);
  ctx.fillStyle = game.level.exitOpen ? EXIT_COLOR : '#ff9d5c';
  ctx.textAlign = 'right';
  ctx.fillText(game.level.exitOpen ? 'EXIT OPEN' : 'EXIT LOCKED', rect.x + rect.w + 2, footY);
  ctx.restore();
  return rect;
}

function drawMinimapWalls(ctx, game, rect) {
  const { maze, explored } = game.level;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = Math.max(1.4, rect.cell * 0.22);
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!explored.has(`${x},${y}`)) continue;
      const c = maze.cells[y * maze.cols + x];
      const px = rect.x + x * rect.cell, py = rect.y + y * rect.cell, s = rect.cell;
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
      if (c.walls.e) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
      if (c.walls.s) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    }
  }
  ctx.stroke();
}

function drawMinimapMarkers(ctx, game, rect) {
  const level = game.level;
  const dot = (x, y, color, r = 0.34) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(rect.x + (x + 0.5) * rect.cell, rect.y + (y + 0.5) * rect.cell,
      Math.max(2.2, rect.cell * r), 0, Math.PI * 2);
    ctx.fill();
  };
  for (const trap of level.traps) if (trap.sprung) dot(trap.x, trap.y, '#9db4c8', 0.3);
  for (const key of level.chalk) {
    const [x, y] = key.split(',').map(Number);
    dot(x, y, '#ffffff', 0.22);
  }
  for (const shard of level.shards) {
    if (!shard.taken && level.explored.has(`${shard.x},${shard.y}`)) dot(shard.x, shard.y, SHARD_COLOR, 0.4);
  }
  if (level.key && !level.key.taken && level.explored.has(`${level.key.x},${level.key.y}`)) {
    dot(level.key.x, level.key.y, '#e8b34b', 0.36);
  }
  if (game.ping) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rect.x + (game.ping.x + 0.5) * rect.cell, rect.y + (game.ping.y + 0.5) * rect.cell,
      rect.cell * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Exit: always marked, pulsing, labelled — findable from the first second.
  const ex = rect.x + (level.exit.x + 0.5) * rect.cell;
  const ey = rect.y + (level.exit.y + 0.5) * rect.cell;
  const pulse = 0.42 + Math.sin(game.now / 280) * 0.08;
  ctx.fillStyle = EXIT_COLOR;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(3, rect.cell * pulse), 0, Math.PI * 2); ctx.fill();
  ctx.font = `800 ${Math.max(11, rect.cell * 0.95)}px Georgia, serif`;
  ctx.textAlign = level.exit.x > level.maze.cols / 2 ? 'right' : 'left';
  ctx.fillStyle = EXIT_COLOR;
  ctx.fillText('EXIT', ex + (level.exit.x > level.maze.cols / 2 ? -rect.cell * 0.7 : rect.cell * 0.7), ey + 4);
  // Sentinels only show when inside the lantern's explored ground.
  for (const s of game.sentinels) {
    if (level.explored.has(`${s.x},${s.y}`)) dot(s.x, s.y, SENTINEL_COLOR, 0.36);
  }
  // Player: bright lantern dot with a white core.
  const p = game.player;
  dot(p.px, p.py, game.theme.accent, 0.48);
  dot(p.px, p.py, '#ffffff', 0.22);
}

export function minimapCellAt(game, px, py) {
  const rect = minimapRect(game);
  const x = Math.floor((px - rect.x) / rect.cell);
  const y = Math.floor((py - rect.y) / rect.cell);
  if (x < 0 || y < 0 || x >= game.level.maze.cols || y >= game.level.maze.rows) return null;
  return { x, y };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { formatClock };
