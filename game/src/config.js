// Lanterndeep tuning: canvas size, the five depths and their palettes.
// Each depth is a bigger maze with more wardens, more traps and less slack:
// the run gets harder for a reason, not just longer.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TILE = 56;                 // main-view tile size in pixels
export const VIEW_X = 24, VIEW_Y = 104; // main maze viewport origin
export const VIEW_TILES_X = 15, VIEW_TILES_Y = 11;

export const DEPTHS = [
  { name: 'The Mossy Gate',   cols: 13, rows: 9,  wardens: 1, gems: 5, traps: 2, oils: 2, bells: 1, time: 100,
    theme: { floorA: '#2e4a3a', floorB: '#27402f', wall: '#4a6b52', wallTop: '#6f9a72', wallDark: '#1d2f24',
             accent: '#a7e08b', glow: '#ffd98a', bg: '#0d1a12', panel: '#16281c' } },
  { name: 'The Flooded Vault', cols: 15, rows: 11, wardens: 1, gems: 6, traps: 3, oils: 2, bells: 1, time: 115,
    theme: { floorA: '#24455c', floorB: '#1d3a4f', wall: '#3d647f', wallTop: '#5f93b3', wallDark: '#12242f',
             accent: '#7fd4e8', glow: '#ffe3a1', bg: '#0a1620', panel: '#122634' } },
  { name: 'The Ember Halls',  cols: 17, rows: 11, wardens: 2, gems: 7, traps: 4, oils: 2, bells: 1, time: 125,
    theme: { floorA: '#54302a', floorB: '#472822', wall: '#7a4636', wallTop: '#a86a4a', wallDark: '#2c1712',
             accent: '#ffb35c', glow: '#ffd98a', bg: '#1c0f0b', panel: '#2c1a13' } },
  { name: 'The Frost Archive', cols: 19, rows: 13, wardens: 2, gems: 8, traps: 5, oils: 3, bells: 2, time: 140,
    theme: { floorA: '#33505e', floorB: '#2a434f', wall: '#5b7d8c', wallTop: '#93b8c4', wallDark: '#182a32',
             accent: '#bdeef2', glow: '#fff0b8', bg: '#0c1a20', panel: '#162a33' } },
  { name: 'The Gloaming Heart', cols: 21, rows: 13, wardens: 3, gems: 9, traps: 6, oils: 3, bells: 2, time: 155,
    theme: { floorA: '#3d2d55', floorB: '#33254a', wall: '#5d4680', wallTop: '#8a6bb3', wallDark: '#1e1430',
             accent: '#e3b8ff', glow: '#ffd98a', bg: '#130b20', panel: '#201436' } },
];

export const PLAYER_SPEED = 5.7;    // tiles per second
export const SPRINT_SPEED = 7.9;
export const WARDEN_SPEED = 2.75;   // +0.22 per depth, +0.45 when hunting
export const OIL_SECONDS = 14;      // lantern oil pickup
export const GEM_SCORE = 150;
export const KEY_SCORE = 250;
export const EXPLORE_SCORE = 5;     // per newly mapped cell: the map pays
