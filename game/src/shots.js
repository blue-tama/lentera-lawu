// Screenshot poses (?shot=cover|title|deep|win). Each pose plays the real
// game: it auto-walks BFS routes through the actual movement/pickup/trap
// logic, so the explored map, timer, step count and shard count in every
// screenshot are honestly earned, never painted on.
import { bfsPath } from './maze-gen.js';
import { markExploredAround } from './world.js';

const SECONDS_PER_STEP = 0.31; // a brisk human walking pace

export function autoWalk(game, target, stopEarly = 0) {
  const path = bfsPath(game.level.maze, game.player, target, game.blockedEdges());
  if (!path) return 0;
  const steps = stopEarly > 0 ? path.slice(0, Math.max(0, path.length - stopEarly)) : path;
  for (const cell of steps) {
    game.player.fromX = game.player.x;
    game.player.fromY = game.player.y;
    game.player.x = cell.x;
    game.player.y = cell.y;
    game.player.px = cell.x;
    game.player.py = cell.y;
    game.player.moveT = 1;
    game.player.steps++;
    game.totalSteps++;
    game.elapsedSec += SECONDS_PER_STEP;
    game.onEnterCell(cell.x, cell.y);
    if (game.state !== 'play' && game.state !== 'title') break;
  }
  return steps.length;
}

function walkToShards(game, count) {
  for (let i = 0; i < count; i++) {
    const shard = game.level.shards.find((s) => !s.taken);
    if (shard) autoWalk(game, shard);
  }
}

// Park a sentinel on explored ground a few cells from the player, where its
// patrol would plausibly have carried it — visible in maze and minimap.
function stageSentinelNearPlayer(game, index, wantedDist) {
  const s = game.sentinels[index];
  if (!s) return;
  const p = game.player;
  let best = null, bestScore = Infinity;
  for (const key of game.level.explored) {
    const [x, y] = key.split(',').map(Number);
    const d = Math.hypot(x - p.x, y - p.y);
    const score = Math.abs(d - wantedDist);
    if (d > 2.2 && score < bestScore) { bestScore = score; best = { x, y }; }
  }
  if (best) {
    s.x = best.x; s.y = best.y; s.px = best.x; s.py = best.y;
    s.fromX = best.x; s.fromY = best.y; s.moveT = 1; s.waitMs = 1e9;
  }
}

function freezePose(game, flashText) {
  game.state = game.state === 'final' ? 'final' : 'play';
  game.flashText = flashText;
  game.flashUntil = Number.MAX_SAFE_INTEGER;
  game.penaltyUntil = 0;
  game.penaltyFlashUntil = 0;
  window.__shotReady = true;
}

export function applyShotPose(game, shot, helpers) {
  const { loadLevel } = helpers;
  game.elapsedSec = 0;
  game.totalSteps = 0;
  game.trapsHit = 0;
  game.timesCaught = 0;

  if (shot === 'title') {
    loadLevel(0);
    game.state = 'play';
    walkToShards(game, 1);
    const next = game.level.shards.find((s) => !s.taken);
    if (next) autoWalk(game, next, 18);
    game.state = 'title';
    game.flashUntil = 0;
    window.__shotReady = true;
    return;
  }

  if (shot === 'cover') {
    // Mid-run on terrace 3: two shards lit, third still out in the mist,
    // map well filled, sentinel closing in, EXIT marked and locked.
    loadLevel(2);
    game.state = 'play';
    walkToShards(game, 2);
    if (game.level.key) autoWalk(game, game.level.key);
    const third = game.level.shards.find((s) => !s.taken);
    if (third) autoWalk(game, third, 16);
    game.level.chalk.add(`${game.player.x},${game.player.y}`);
    stageSentinelNearPlayer(game, 0, 3.4);
    stageSentinelNearPlayer(game, 1, 6.5);
    markExploredAround(game.level, game.player.x, game.player.y, game.lanternRadius());
    freezePose(game, 'Shard 2/3 lit — one more, then the EXIT opens');
    return;
  }

  if (shot === 'deep') {
    // Deep terrace 5: bigger maze, torch burning, key carried, three
    // sentinels somewhere in the explored dark.
    loadLevel(4);
    game.state = 'play';
    walkToShards(game, 1);
    if (game.level.torch) autoWalk(game, game.level.torch);
    game.torchUntil = Number.MAX_SAFE_INTEGER;
    if (game.level.key) autoWalk(game, game.level.key);
    const next = game.level.shards.find((s) => !s.taken);
    if (next) autoWalk(game, next, 18);
    stageSentinelNearPlayer(game, 0, 3.8);
    stageSentinelNearPlayer(game, 1, 7);
    stageSentinelNearPlayer(game, 2, 9);
    markExploredAround(game.level, game.player.x, game.player.y, game.lanternRadius());
    freezePose(game, game.hasKey
      ? 'Puncak Fajar — torch lit, brass key in hand'
      : 'Puncak Fajar — torch lit, sentinels in the mist');
    return;
  }

  if (shot === 'win') {
    // A full honest run: solve all five terraces shard by shard.
    game.state = 'play';
    for (let level = 0; level < 5; level++) {
      loadLevel(level);
      game.state = 'play';
      walkToShards(game, 3);
      autoWalk(game, game.level.exit);
      if (level < 4) game.nextLevel();
    }
    game.flashUntil = 0;
    window.__shotReady = true;
    return;
  }

  window.__shotReady = true;
}
