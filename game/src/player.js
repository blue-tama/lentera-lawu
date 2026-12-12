// The lantern bearer: smooth tweened grid movement with an input queue, so a
// held key flows cell to cell and a tapped turn is never dropped. Click-to-
// walk feeds the same queue with a BFS path, so both controls feel identical.
import { STEP_MS } from './config.js';
import { cellAt, DIRS } from './maze-gen.js';

export function createPlayer(start) {
  return {
    x: start.x, y: start.y,          // logical cell
    px: start.x, py: start.y,        // render position (cells, fractional)
    fromX: start.x, fromY: start.y,
    moveT: 1,                        // 0..1 progress of current step
    queue: [],                       // pending {x,y} cells
    facing: 1,                       // 1 right, -1 left
    bumpT: 0, bumpDx: 0, bumpDy: 0,
    steps: 0,
    checkpoint: { x: start.x, y: start.y },
  };
}

const DIR_BY_NAME = { n: DIRS[0], e: DIRS[1], s: DIRS[2], w: DIRS[3] };

export function tryQueueStep(game, dirName) {
  const player = game.player;
  const tail = player.queue.length ? player.queue[player.queue.length - 1] : player;
  const d = DIR_BY_NAME[dirName];
  const cell = cellAt(game.level.maze, tail.x, tail.y);
  if (cell.walls[d.wall] && !isShortcutEdge(game, tail.x, tail.y, tail.x + d.dx, tail.y + d.dy)) {
    if (!player.queue.length && player.moveT >= 1) {
      player.bumpT = 1; player.bumpDx = d.dx; player.bumpDy = d.dy;
      game.onBump?.();
    }
    return false;
  }
  if (player.queue.length < 6) {
    player.queue.push({ x: tail.x + d.dx, y: tail.y + d.dy });
    if (d.dx) player.facing = d.dx;
  }
  return true;
}

export function queuePath(game, path) {
  if (!path) return;
  game.player.queue = path.slice(0, 400);
}

export function isShortcutEdge(game, x1, y1, x2, y2) {
  const s = game.level.shortcut;
  if (!s) return false;
  return (s.ax === x1 && s.ay === y1 && s.bx === x2 && s.by === y2)
    || (s.ax === x2 && s.ay === y2 && s.bx === x1 && s.by === y1);
}

// Advances the tween; calls game.onEnterCell(x, y) each time a new cell is
// reached (pickups, traps, exit and exploration all hang off that hook).
export function updatePlayer(game, dtMs) {
  const player = game.player;
  if (player.bumpT > 0) player.bumpT = Math.max(0, player.bumpT - dtMs / 160);
  if (player.moveT >= 1) {
    const next = player.queue.shift();
    if (!next) { player.px = player.x; player.py = player.y; return; }
    // A queued step may have become illegal (shortcut still locked, sentinel
    // reset): drop the queue rather than walk through a wall.
    if (!canStep(game, player.x, player.y, next.x, next.y)) { player.queue = []; return; }
    player.fromX = player.x; player.fromY = player.y;
    player.x = next.x; player.y = next.y;
    player.moveT = 0;
    player.steps++;
    game.totalSteps++;
    if (next.x !== player.fromX) player.facing = Math.sign(next.x - player.fromX);
    game.onEnterCell?.(next.x, next.y);
  }
  player.moveT = Math.min(1, player.moveT + dtMs / STEP_MS);
  const t = easeOutQuad(player.moveT);
  player.px = player.fromX + (player.x - player.fromX) * t;
  player.py = player.fromY + (player.y - player.fromY) * t;
}

export function canStep(game, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const d = DIRS.find((dir) => dir.dx === dx && dir.dy === dy);
  const cell = cellAt(game.level.maze, x1, y1);
  if (!cell.walls[d.wall]) return true;
  return game.level.shortcutOpen && isShortcutEdge(game, x1, y1, x2, y2);
}

function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }

export function teleportPlayer(game, x, y) {
  const p = game.player;
  p.x = x; p.y = y; p.px = x; p.py = y; p.fromX = x; p.fromY = y;
  p.moveT = 1; p.queue = [];
}

// Chalk marks: the player's own memory on the stone. Toggle on the current
// cell; marks show in the maze and on the minimap, so a tried dead-end is
// never paid for twice.
export function toggleChalkMark(game) {
  const key = `${game.player.x},${game.player.y}`;
  if (game.level.chalk.has(key)) game.level.chalk.delete(key);
  else game.level.chalk.add(key);
  return game.level.chalk.has(key);
}

// Held-key polling feeds the queue once per frame; the queue absorbs the
// rhythm so movement stays smooth at any frame rate.
export function feedHeldKeys(game, heldDirs) {
  if (!heldDirs.length) return;
  if (game.player.queue.length >= 2) return;
  tryQueueStep(game, heldDirs[heldDirs.length - 1]);
}
