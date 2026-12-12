// Lentera Lawu — Labirin Kabut Cetho: shared tuning, level table and palettes.
// Five terraces climb Mount Lawu from dusk to dawn; each terrace is a bigger
// seeded maze with more mist, more sentinels and a tighter lantern radius.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HUD_H = 72;
export const PANEL_W = 332;          // right-hand map panel
export const SHARDS_TO_OPEN_EXIT = 3;
export const MIST_TRAP_PENALTY_SEC = 5;
export const SENTINEL_PENALTY_SEC = 10;
export const STEP_MS = 118;          // one cell of smooth tweened movement
export const SENTINEL_STEP_MS = 430; // sentinel patrol pace
export const TORCH_BONUS_SEC = 25;

export const LEVELS = [
  { name: 'Teras Senja',    cols: 15, rows: 11, braid: 0.10, sentinels: 1, traps: 2, lantern: 4.6 },
  { name: 'Tangga Batu',    cols: 19, rows: 13, braid: 0.12, sentinels: 1, traps: 3, lantern: 4.3 },
  { name: 'Pelataran Kabut',cols: 23, rows: 17, braid: 0.14, sentinels: 2, traps: 4, lantern: 4.0 },
  { name: 'Gerbang Arca',   cols: 27, rows: 19, braid: 0.15, sentinels: 2, traps: 5, lantern: 3.8 },
  { name: 'Puncak Fajar',   cols: 31, rows: 23, braid: 0.16, sentinels: 3, traps: 6, lantern: 3.6 },
];

// One palette per terrace: dusk amber -> indigo night -> teal -> violet -> dawn gold.
// Walls stay dark stone, corridors warm, the exit always glows gold-green so it
// can be found at a glance in every theme.
export const THEMES = [
  { sky: '#2b1a2e', floor: '#6b4238', floorAlt: '#75504a', wall: '#1d1420', wallTop: '#a8734f',
    mist: 'rgba(43,26,46,0.82)', accent: '#ffb454', glow: '#ffd98a', ink: '#ffe9c9' },
  { sky: '#141c33', floor: '#36466b', floorAlt: '#3e4f78', wall: '#0e1424', wallTop: '#7089bd',
    mist: 'rgba(20,28,51,0.84)', accent: '#7fd4ff', glow: '#c9f2ff', ink: '#e3f2ff' },
  { sky: '#0f2a2c', floor: '#2a5a58', floorAlt: '#316662', wall: '#0a1d1f', wallTop: '#63b3a6',
    mist: 'rgba(15,42,44,0.84)', accent: '#5ff2c8', glow: '#d2ffe9', ink: '#e2fff4' },
  { sky: '#241436', floor: '#4d3268', floorAlt: '#573a73', wall: '#180d26', wallTop: '#9a76c4',
    mist: 'rgba(36,20,54,0.85)', accent: '#ff8fd4', glow: '#ffd7ef', ink: '#ffe9f7' },
  { sky: '#33240f', floor: '#71582a', floorAlt: '#7d6330', wall: '#241806', wallTop: '#c9a24d',
    mist: 'rgba(51,36,15,0.82)', accent: '#ffd23e', glow: '#fff3b0', ink: '#fff6d8' },
];

export const EXIT_COLOR = '#3dff8e';
export const SHARD_COLOR = '#ffd23e';
export const SENTINEL_COLOR = '#ff4d6d';

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function levelSeed(baseSeed, levelIndex) {
  return (baseSeed * 2654435761 + (levelIndex + 1) * 40503) >>> 0;
}

// Star rating for the final screen: par time grows with maze area, and every
// mist trap or sentinel catch costs a little of the third star.
export function parSecondsForRun() {
  return LEVELS.reduce((sum, l) => sum + l.cols * l.rows * 0.55, 0);
}

export function starRating(totalSeconds, trapsHit, timesCaught) {
  const par = parSecondsForRun();
  const penalty = trapsHit * 12 + timesCaught * 20;
  if (totalSeconds + penalty <= par) return 3;
  if (totalSeconds + penalty <= par * 1.7) return 2;
  return 1;
}

export const HOW_TO_PLAY = [
  ['WASD / Arrows', 'walk the terraces'],
  ['Click a corridor', 'auto-walk there (pathfinds for you)'],
  ['C or right-click', 'chalk-mark a tried turning'],
  ['Collect 3 shards', 'the EXIT gate only opens lit'],
  ['Brass key', 'opens one shortcut gate'],
  ['Mist dead-ends', 'cost +5s — chalk them and move on'],
  ['Shadow sentinels', 'caught = back to checkpoint, +10s'],
  ['P pause · R restart · M mute · H help', ''],
];
