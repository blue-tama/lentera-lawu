// Seeded maze generation: recursive backtracker for the perfect maze, then
// "braiding" knocks down extra walls so loops exist — a wrong turn can be
// escaped, but every loop is also a corridor a sentinel can patrol.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function cellAt(maze, x, y) { return maze.cells[cellIndex(maze, x, y)]; }

function freshCell(x, y) {
  return { x, y, walls: { n: true, e: true, s: true, w: true }, visited: false };
}

export function generateMaze(cols, rows, seed, braidFraction) {
  const rng = mulberry32(seed);
  const maze = { cols, rows, cells: [] };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) maze.cells.push(freshCell(x, y));
  carvePerfectMaze(maze, rng);
  braidLoops(maze, rng, braidFraction);
  return maze;
}

function carvePerfectMaze(maze, rng) {
  const stack = [cellAt(maze, 0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: inBounds(maze, current.x + d.dx, current.y + d.dy)
        ? cellAt(maze, current.x + d.dx, current.y + d.dy) : null }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

function braidLoops(maze, rng, fraction) {
  const dead = deadEndCells(maze);
  for (const cell of dead) {
    if (rng() > fraction) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall]
      && inBounds(maze, cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell.walls[d.wall] = false;
    cellAt(maze, cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }
}

export function openNeighbours(maze, x, y, blockedEdges = null) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function edgeKey(x1, y1, x2, y2) {
  return x1 < x2 || (x1 === x2 && y1 < y2) ? `${x1},${y1}|${x2},${y2}` : `${x2},${y2}|${x1},${y1}`;
}

export function deadEndCells(maze) {
  return maze.cells.filter((c) => DIRS.filter((d) => !c.walls[d.wall]).length === 1);
}

// Breadth-first search over open corridors. One routine powers click-to-walk
// pathfinding, sentinel patrols, shard placement and the screenshot poses.
export function bfsDistances(maze, start, blockedEdges = null) {
  const dist = new Map();
  const queue = [start];
  dist.set(`${start.x},${start.y}`, 0);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(`${cur.x},${cur.y}`);
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = `${n.x},${n.y}`;
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(n); }
    }
  }
  return dist;
}

export function bfsPath(maze, start, goal, blockedEdges = null) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const prev = new Map();
  const queue = [start];
  prev.set(`${start.x},${start.y}`, null);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = `${n.x},${n.y}`;
      if (!prev.has(k)) { prev.set(k, cur); queue.push(n); }
    }
  }
  if (!prev.has(`${goal.x},${goal.y}`)) return null;
  const path = [];
  let cur = goal;
  while (cur && !(cur.x === start.x && cur.y === start.y)) {
    path.push({ x: cur.x, y: cur.y });
    cur = prev.get(`${cur.x},${cur.y}`);
  }
  return path.reverse();
}

export function farthestCell(maze, from, candidates, blockedEdges = null) {
  const dist = bfsDistances(maze, from, blockedEdges);
  let best = null, bestD = -1;
  for (const c of candidates) {
    const d = dist.get(`${c.x},${c.y}`) ?? -1;
    if (d > bestD) { bestD = d; best = c; }
  }
  return best;
}

export function shuffleWith(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
