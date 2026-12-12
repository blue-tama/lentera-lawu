// Lentera Lawu — Labirin Kabut Cetho. Game state machine and main loop:
// title -> five terraces -> dawn. Each terrace: collect 3 lantern shards to
// light the EXIT gate, mind the mist traps and shadow sentinels, and let the
// map fill in as your lantern explores. Timed and step-counted throughout.
import {
  VIEW_W, VIEW_H, PANEL_W, THEMES, LEVELS, TORCH_BONUS_SEC,
  MIST_TRAP_PENALTY_SEC, SENTINEL_PENALTY_SEC,
} from './config.js';
import { buildLevel, markExploredAround, lockedEdges, openShortcut, shardsCollected, exploredFraction } from './world.js';
import { createPlayer, updatePlayer, teleportPlayer, feedHeldKeys } from './player.js';
import { createSentinels, updateSentinels, sentinelCaughtPlayer, nearestSentinelDistance, resetSentinels } from './sentinels.js';
import { drawScene, mazeLayout } from './render.js';
import { bindInput } from './input.js';
import { sfx, ensureAudio, startAmbience } from './audio.js';
import { applyShotPose } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

export const game = {
  view: { w: VIEW_W, h: VIEW_H, panelW: PANEL_W },
  state: 'title',
  showHelp: false,
  now: 0,
  levelIndex: 0,
  level: null,
  player: null,
  sentinels: [],
  theme: THEMES[0],
  layout: null,
  elapsedSec: 0,
  totalSteps: 0,
  trapsHit: 0,
  timesCaught: 0,
  hasKey: false,
  torchUntil: 0,
  ping: null,
  particles: [],
  flashText: '', flashUntil: 0,
  penaltyText: '', penaltyUntil: 0, penaltyFlashUntil: 0,
  lastLevelStats: null,
  levelStartSec: 0, levelStartSteps: 0, levelTraps: 0, levelCaught: 0,
  bestSec: readBest(),
  heldDirs: [],
  heartbeatAt: 0,
  exitWarnAt: 0,
};

function readBest() {
  try { return Number(localStorage.getItem('lentera-lawu-best')) || 0; } catch { return 0; }
}
function saveBest(sec) {
  try { localStorage.setItem('lentera-lawu-best', String(Math.floor(sec))); } catch { /* private mode */ }
}

game.lanternRadius = () => game.level.spec.lantern + (game.now < game.torchUntil ? 1.8 : 0);
game.blockedEdges = () => lockedEdges(game.level);
game.flash = (text) => { game.flashText = text; game.flashUntil = game.now + 2600; };
game.toggleHelp = () => { game.showHelp = !game.showHelp; };
game.togglePause = () => {
  if (game.state === 'play') game.state = 'pause';
  else if (game.state === 'pause') game.state = 'play';
};
game.cellAtPixel = (px, py) => {
  const layout = game.layout || mazeLayout(game);
  const x = Math.floor((px - layout.x) / layout.cell);
  const y = Math.floor((py - layout.y) / layout.cell);
  if (x < 0 || y < 0 || x >= game.level.maze.cols || y >= game.level.maze.rows) return null;
  return { x, y };
};

export function loadLevel(index) {
  game.levelIndex = index;
  game.level = buildLevel(index, baseSeed);
  game.theme = THEMES[index];
  game.player = createPlayer(game.level.start);
  game.sentinels = createSentinels(game.level, baseSeed + index);
  game.hasKey = false;
  game.torchUntil = 0;
  game.ping = null;
  game.levelStartSec = game.elapsedSec;
  game.levelStartSteps = game.totalSteps;
  game.levelTraps = 0;
  game.levelCaught = 0;
  markExploredAround(game.level, game.player.x, game.player.y, game.lanternRadius());
}

game.startRun = () => {
  ensureAudio(); startAmbience();
  game.elapsedSec = 0; game.totalSteps = 0;
  game.trapsHit = 0; game.timesCaught = 0;
  loadLevel(0);
  game.state = 'play';
  game.flash('Terrace 1 — find 3 shards, light the EXIT');
};

game.nextLevel = () => {
  if (game.levelIndex >= LEVELS.length - 1) { finishRun(); return; }
  loadLevel(game.levelIndex + 1);
  game.state = 'play';
  game.flash(`Terrace ${game.levelIndex + 1} — ${game.level.spec.name}`);
};

game.restartLevel = () => {
  loadLevel(game.levelIndex);
  game.state = 'play';
  game.flash('Terrace reset — the mist reshapes nothing, walk smarter');
};

function finishRun() {
  game.state = 'final';
  if (!game.bestSec || game.elapsedSec < game.bestSec) {
    game.bestSec = game.elapsedSec;
    saveBest(game.bestSec);
  }
  sfx.finalWin();
  burst(game.level.exit.x, game.level.exit.y, '#ffd23e', 40);
}

export function burst(cx, cy, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.4 + Math.random() * 1.1;
    game.particles.push({
      x: cx + 0.5, y: cy + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.4,
      color, born: game.now, life: 650 + Math.random() * 500,
    });
  }
}

function addPenalty(seconds, label) {
  game.elapsedSec += seconds;
  game.penaltyText = `+${seconds}s ${label}`;
  game.penaltyUntil = game.now + 2200;
  game.penaltyFlashUntil = game.now + 450;
}

// Everything that happens when the lantern bearer enters a cell.
game.onEnterCell = (x, y) => {
  const level = game.level;
  markExploredAround(level, x, y, game.lanternRadius());
  if (game.totalSteps % 2 === 0) sfx.step();

  for (const shard of level.shards) {
    if (!shard.taken && shard.x === x && shard.y === y) {
      shard.taken = true;
      game.player.checkpoint = { x, y };
      sfx.shard();
      burst(x, y, '#ffd23e', 22);
      const got = shardsCollected(level);
      if (got >= 3 && !level.exitOpen) {
        level.exitOpen = true;
        sfx.exitUnlocked();
        game.flash('All 3 shards lit — the EXIT gate is OPEN!');
      } else {
        game.flash(`Lantern shard ${got}/3 — checkpoint set here`);
      }
    }
  }
  if (level.key && !level.key.taken && level.key.x === x && level.key.y === y) {
    level.key.taken = true;
    game.hasKey = true;
    sfx.key();
    game.flash('Brass key! Walk to the barred shortcut gate to open it');
  }
  if (level.torch && !level.torch.taken && level.torch.x === x && level.torch.y === y) {
    level.torch.taken = true;
    game.torchUntil = game.now + TORCH_BONUS_SEC * 1000;
    sfx.torch();
    game.flash(`Torch lit — lantern radius up for ${TORCH_BONUS_SEC}s`);
    markExploredAround(level, x, y, game.lanternRadius());
  }
  for (const trap of level.traps) {
    if (!trap.sprung && trap.x === x && trap.y === y) {
      trap.sprung = true;
      game.trapsHit++; game.levelTraps++;
      addPenalty(MIST_TRAP_PENALTY_SEC, 'MIST');
      sfx.mistTrap();
      burst(x, y, '#cfe6f5', 20);
      game.flash('Mist trap! The dead-end costs you +5s — chalk it (C)');
    }
  }
  maybeOpenShortcut(x, y);
  if (x === level.exit.x && y === level.exit.y) {
    if (level.exitOpen) completeLevel();
    else if (game.now - game.exitWarnAt > 2500) {
      game.exitWarnAt = game.now;
      sfx.bump();
      game.flash(`EXIT is dark — ${3 - shardsCollected(level)} shard(s) still missing`);
    }
  }
};

function maybeOpenShortcut(x, y) {
  const s = game.level.shortcut;
  if (!s || game.level.shortcutOpen) return;
  const adjacent = (s.ax === x && s.ay === y) || (s.bx === x && s.by === y);
  if (!adjacent) return;
  if (game.hasKey) {
    openShortcut(game.level);
    game.hasKey = false;
    sfx.gateOpen();
    burst(x, y, '#e8b34b', 24);
    game.flash('Shortcut gate open — the route just changed');
  } else if (game.now - game.exitWarnAt > 2500) {
    game.exitWarnAt = game.now;
    game.flash('Barred shortcut — needs the brass key');
  }
}

function completeLevel() {
  game.lastLevelStats = {
    name: game.level.spec.name,
    seconds: game.elapsedSec - game.levelStartSec,
    steps: game.totalSteps - game.levelStartSteps,
    traps: game.levelTraps,
    caught: game.levelCaught,
    exploredPct: Math.round(exploredFraction(game.level) * 100),
  };
  burst(game.level.exit.x, game.level.exit.y, '#3dff8e', 36);
  if (game.levelIndex >= LEVELS.length - 1) { finishRun(); return; }
  game.state = 'levelwin';
  sfx.levelWin();
}

game.onBump = () => sfx.bump();

function checkCaught() {
  if (game.state !== 'play') return;
  if (!sentinelCaughtPlayer(game)) return;
  game.timesCaught++; game.levelCaught++;
  addPenalty(SENTINEL_PENALTY_SEC, 'CAUGHT');
  sfx.caught();
  burst(game.player.x, game.player.y, '#ff4d6d', 26);
  teleportPlayer(game, game.player.checkpoint.x, game.player.checkpoint.y);
  resetSentinels(game);
  markExploredAround(game.level, game.player.x, game.player.y, game.lanternRadius());
  game.flash('Caught by a sentinel! Back to checkpoint, +10s');
}

function updateHeartbeat() {
  if (game.state !== 'play') return;
  const dist = nearestSentinelDistance(game);
  if (dist > 5) return;
  const interval = 280 + dist * 130;
  if (game.now - game.heartbeatAt > interval) {
    game.heartbeatAt = game.now;
    sfx.heartbeat(1 - dist / 5);
  }
}

let lastFrame = performance.now();
function frame(nowMs) {
  const dt = Math.min(50, nowMs - lastFrame);
  lastFrame = nowMs;
  game.now = nowMs;
  if (game.state === 'play') {
    game.elapsedSec += dt / 1000;
    feedHeldKeys(game, game.heldDirs);
    updatePlayer(game, dt);
    updateSentinels(game, dt);
    checkCaught();
    updateHeartbeat();
  }
  game.particles = game.particles.filter((p) => nowMs - p.born < p.life);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

// Boot on terrace 1 behind the title; screenshot poses (?shot=) instead pose
// a real mid-run state by auto-walking the actual game logic.
loadLevel(0);
bindInput(game, canvas);
const shot = params.get('shot');
if (shot) applyShotPose(game, shot, { loadLevel, burst });
requestAnimationFrame(frame);
window.__lenteraLawu = game;
