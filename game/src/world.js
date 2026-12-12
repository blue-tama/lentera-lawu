// Builds one terrace: the maze plus everything placed inside it — three
// lantern shards in far dead-ends (collecting them changes your route), a
// brass key, one locked shortcut gate, a torch, mist traps in other
// dead-ends, and sentinel spawn points. Placement is seeded and spread out
// by BFS distance so no two prizes share a corner.
import { LEVELS, SHARDS_TO_OPEN_EXIT, levelSeed } from './config.js';
import {
  generateMaze, mulberry32, deadEndCells, bfsDistances, farthestCell,
  shuffleWith, edgeKey, cellAt, DIRS, inBounds,
} from './maze-gen.js';

export function buildLevel(levelIndex, baseSeed) {
  const spec = LEVELS[levelIndex];
  const seed = levelSeed(baseSeed, levelIndex);
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  const start = { x: 0, y: spec.rows - 1 };
  const distFromStart = bfsDistances(maze, start);
  const exit = farthestCell(maze, start,
    [{ x: spec.cols - 1, y: 0 }, { x: spec.cols - 1, y: spec.rows - 1 }, { x: 0, y: 0 }]);

  const used = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const take = (cell) => { if (cell) used.add(`${cell.x},${cell.y}`); return cell; };
  const free = (cell) => !used.has(`${cell.x},${cell.y}`);

  // Shards: far dead-ends, each far from the last pick, so the route bends.
  const deadEnds = deadEndCells(maze).filter(free);
  const shards = [];
  let anchor = start;
  for (let i = 0; i < SHARDS_TO_OPEN_EXIT; i++) {
    const pool = deadEnds.filter(free);
    const pick = farthestCell(maze, anchor, pool.length ? pool : maze.cells.filter(free));
    shards.push(take({ x: pick.x, y: pick.y, taken: false }));
    anchor = pick;
  }

  // Brass key + torch: mid-distance dead-ends or quiet corners.
  const midPool = shuffleWith(rng, deadEnds.filter(free)
    .filter((c) => (distFromStart.get(`${c.x},${c.y}`) ?? 0) > spec.cols * 0.5));
  const key = take(midPool[0] ? { x: midPool[0].x, y: midPool[0].y, taken: false } : null);
  const torch = take(midPool[1] ? { x: midPool[1].x, y: midPool[1].y, taken: false } : null);

  // Mist traps: remaining dead-ends, hidden until stepped in.
  const traps = shuffleWith(rng, deadEndCells(maze).filter(free))
    .slice(0, spec.traps)
    .map((c) => take({ x: c.x, y: c.y, sprung: false }));

  const shortcut = pickShortcutGate(maze, rng, start, exit);
  const sentinelSpawns = pickSentinelSpawns(maze, rng, spec, start, distFromStart);

  return {
    index: levelIndex, spec, maze, start, exit, shards, key, torch, traps,
    shortcut, sentinelSpawns,
    explored: new Set([`${exit.x},${exit.y}`]), chalk: new Set(),
    exitOpen: false, shortcutOpen: false,
  };
}

// A shortcut gate is a still-walled edge whose opening would shorten the
// start->exit route a lot. Locked until the brass key is carried to it.
function pickShortcutGate(maze, rng, start, exit) {
  const base = bfsDistances(maze, start).get(`${exit.x},${exit.y}`) ?? 0;
  const candidates = [];
  for (const cell of maze.cells) {
    for (const d of DIRS) {
      if (!cell.walls[d.wall]) continue;
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      if (!inBounds(maze, nx, ny)) continue;
      if (d.wall === 'w' || d.wall === 'n') continue; // each edge once
      const distA = bfsDistances(maze, start);
      const distB = bfsDistances(maze, exit);
      const via = Math.min(
        (distA.get(`${cell.x},${cell.y}`) ?? 999) + 1 + (distB.get(`${nx},${ny}`) ?? 999),
        (distA.get(`${nx},${ny}`) ?? 999) + 1 + (distB.get(`${cell.x},${cell.y}`) ?? 999));
      if (base - via >= 6) {
        candidates.push({ ax: cell.x, ay: cell.y, bx: nx, by: ny, saves: base - via });
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.saves - a.saves);
  return candidates[Math.floor(rng() * Math.min(5, candidates.length))];
}

function pickSentinelSpawns(maze, rng, spec, start, distFromStart) {
  const far = maze.cells.filter((c) =>
    (distFromStart.get(`${c.x},${c.y}`) ?? 0) > (spec.cols + spec.rows) * 0.55);
  const spawns = [];
  for (const cell of shuffleWith(rng, far)) {
    if (spawns.length >= spec.sentinels) break;
    if (spawns.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 6)) continue;
    spawns.push({ x: cell.x, y: cell.y });
  }
  while (spawns.length < spec.sentinels) {
    spawns.push({ x: spec.cols - 1, y: Math.floor(spec.rows / 2) });
  }
  return spawns;
}

// The map fills as you go: every cell inside the lantern radius is marked
// explored forever (that set is exactly what the minimap draws).
export function markExploredAround(level, cx, cy, lanternRadius) {
  const radius = Math.min(lanternRadius, 2.9); // map fills gradually, not all at once
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= level.maze.cols || y >= level.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) level.explored.add(`${x},${y}`);
    }
  }
}

export function exploredFraction(level) {
  return level.explored.size / (level.maze.cols * level.maze.rows);
}

// Edges pathfinding must not use: the shortcut while it is still locked.
export function lockedEdges(level) {
  if (!level.shortcut || level.shortcutOpen) return null;
  const s = level.shortcut;
  return new Set([edgeKey(s.ax, s.ay, s.bx, s.by)]);
}

export function openShortcut(level) {
  const s = level.shortcut;
  if (!s || level.shortcutOpen) return false;
  const a = cellAt(level.maze, s.ax, s.ay);
  const b = cellAt(level.maze, s.bx, s.by);
  for (const d of DIRS) {
    if (s.ax + d.dx === s.bx && s.ay + d.dy === s.by) {
      a.walls[d.wall] = false;
      b.walls[d.opposite] = false;
    }
  }
  level.shortcutOpen = true;
  return true;
}

export function shardsCollected(level) {
  return level.shards.filter((s) => s.taken).length;
}
