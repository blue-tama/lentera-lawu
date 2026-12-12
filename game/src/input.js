// Keyboard and mouse, both first-class: WASD/arrows walk, clicking a corridor
// pathfinds and auto-walks there, right-click (or C) chalks a turning, and
// clicking the minimap drops a ping. P/R/M/H are pause/restart/mute/help.
import { tryQueueStep, queuePath, toggleChalkMark } from './player.js';
import { bfsPath } from './maze-gen.js';
import { minimapRect } from './minimap.js';
import { sfx, ensureAudio, setMuted, isMuted } from './audio.js';

const KEY_DIRS = {
  ArrowUp: 'n', KeyW: 'n', ArrowRight: 'e', KeyD: 'e',
  ArrowDown: 's', KeyS: 's', ArrowLeft: 'w', KeyA: 'w',
};

export function bindInput(game, canvas) {
  const held = [];
  game.heldDirs = held;

  window.addEventListener('keydown', (event) => {
    ensureAudio();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(KEY_DIRS[event.code])) held.push(KEY_DIRS[event.code]);
      if (game.state === 'play') tryQueueStep(game, KEY_DIRS[event.code]);
      return;
    }
    handleActionKey(game, event.code);
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const pos = canvasPosition(canvas, event);
    if (event.button === 2) { chalkHere(game); return; }
    handleClick(game, pos);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function handleActionKey(game, code) {
  if (code === 'KeyM') { setMuted(!isMuted()); game.flash(isMuted() ? 'Sound off' : 'Sound on'); return; }
  if (code === 'KeyH') { game.toggleHelp(); return; }
  if (game.state === 'title' && (code === 'Enter' || code === 'Space')) { game.startRun(); return; }
  if (game.state === 'levelwin' && (code === 'Enter' || code === 'Space')) { game.nextLevel(); return; }
  if (game.state === 'final' && (code === 'Enter' || code === 'KeyR')) { game.startRun(); return; }
  if (code === 'KeyP' || code === 'Escape') { game.togglePause(); return; }
  if (code === 'KeyR' && (game.state === 'play' || game.state === 'pause')) { game.restartLevel(); return; }
  if (code === 'KeyC' && game.state === 'play') chalkHere(game);
}

function chalkHere(game) {
  if (game.state !== 'play') return;
  const marked = toggleChalkMark(game);
  sfx.chalk();
  game.flash(marked ? 'Chalk mark left' : 'Chalk mark wiped');
}

export function canvasPosition(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

// A click either starts the run, walks to a corridor cell (BFS through open
// passages, respecting the locked shortcut), or pings the minimap.
export function handleClick(game, pos) {
  if (game.state === 'title') { game.startRun(); return; }
  if (game.state === 'levelwin') { game.nextLevel(); return; }
  if (game.state === 'final') { game.startRun(); return; }
  if (game.state === 'pause') { game.togglePause(); return; }
  if (game.state !== 'play') return;

  const mapCell = minimapCellAtSafe(game, pos);
  if (mapCell) {
    game.ping = mapCell;
    game.flash('Ping marked on the map — click the corridor to walk');
    sfx.chalk();
    return;
  }
  const cell = game.cellAtPixel(pos.x, pos.y);
  if (!cell) return;
  const path = bfsPath(game.level.maze, game.player, cell, game.blockedEdges());
  if (path && path.length) {
    queuePath(game, path);
    game.ping = cell;
  } else if (cell.x === game.player.x && cell.y === game.player.y) {
    chalkHere(game);
  } else {
    game.flash('No open route there yet');
    sfx.bump();
  }
}

function minimapCellAtSafe(game, pos) {
  const rect = minimapRect(game);
  if (pos.x < rect.x || pos.y < rect.y || pos.x > rect.x + rect.w || pos.y > rect.y + rect.h) return null;
  const x = Math.floor((pos.x - rect.x) / rect.cell);
  const y = Math.floor((pos.y - rect.y) / rect.cell);
  return { x, y };
}
