// Shadow sentinels patrol between far waypoints along real corridors. They
// are slower than the player but cut corners through loops, so a greedy route
// past a sentinel is a gamble: caught means back to the checkpoint, +10s.
import { SENTINEL_STEP_MS } from './config.js';
import { bfsPath, mulberry32 } from './maze-gen.js';

export function createSentinels(level, seed) {
  const rng = mulberry32(seed ^ 0x51ab);
  return level.sentinelSpawns.map((spawn, i) => ({
    x: spawn.x, y: spawn.y, px: spawn.x, py: spawn.y,
    fromX: spawn.x, fromY: spawn.y, moveT: 1,
    path: [], waitMs: i * 700, rng,
    phase: rng() * Math.PI * 2,
  }));
}

function pickWaypoint(game, sentinel) {
  const { maze } = game.level;
  for (let tries = 0; tries < 12; tries++) {
    const x = Math.floor(sentinel.rng() * maze.cols);
    const y = Math.floor(sentinel.rng() * maze.rows);
    const dist = Math.abs(x - sentinel.x) + Math.abs(y - sentinel.y);
    if (dist < maze.cols * 0.45) continue;
    // Sentinels drift toward the player's half of the maze, never camp spawn.
    const path = bfsPath(maze, sentinel, { x, y }, game.blockedEdges());
    if (path && path.length > 5) return path;
  }
  return [];
}

export function updateSentinels(game, dtMs) {
  for (const s of game.sentinels) {
    if (s.waitMs > 0) { s.waitMs -= dtMs; continue; }
    if (s.moveT >= 1) {
      if (!s.path.length) s.path = pickWaypoint(game, s);
      const next = s.path.shift();
      if (!next) continue;
      s.fromX = s.x; s.fromY = s.y;
      s.x = next.x; s.y = next.y;
      s.moveT = 0;
    }
    s.moveT = Math.min(1, s.moveT + dtMs / SENTINEL_STEP_MS);
    const t = s.moveT;
    s.px = s.fromX + (s.x - s.fromX) * t;
    s.py = s.fromY + (s.y - s.fromY) * t;
  }
}

// Caught when sharing a cell, or when crossing paths head-on in a corridor.
export function sentinelCaughtPlayer(game) {
  const p = game.player;
  for (const s of game.sentinels) {
    if (s.x === p.x && s.y === p.y) return s;
    if (s.x === p.fromX && s.y === p.fromY && p.x === s.fromX && p.y === s.fromY
      && p.moveT < 1 && s.moveT < 1) return s;
  }
  return null;
}

export function nearestSentinelDistance(game) {
  const p = game.player;
  let best = Infinity;
  for (const s of game.sentinels) {
    best = Math.min(best, Math.hypot(s.px - p.px, s.py - p.py));
  }
  return best;
}

// After a catch, sentinels return to their spawns and wait, so the walk back
// from the checkpoint is tense but never an instant second catch.
export function resetSentinels(game) {
  game.sentinels.forEach((s, i) => {
    const spawn = game.level.sentinelSpawns[i];
    s.x = spawn.x; s.y = spawn.y; s.px = spawn.x; s.py = spawn.y;
    s.fromX = spawn.x; s.fromY = spawn.y;
    s.moveT = 1; s.path = []; s.waitMs = 1600 + i * 600;
  });
}
