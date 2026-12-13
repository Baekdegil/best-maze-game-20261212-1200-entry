// Lanterndeep tuning: canvas size, the eight depths and their palettes.
// Each depth is a bigger maze with more wardens, more traps and less slack:
// the run gets harder for a reason, not just longer. Palettes are built for
// contrast first: corridors are pale lantern-lit flagstone, walls are dark
// raised stone, so the route reads at a glance in every depth. Every depth
// is its own realm — moss, floodwater, vines, embers, frost, the moth
// observatory, crystal and the gloaming — with its own growth on the stone.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TILE = 56;                 // main-view tile size in pixels
export const VIEW_X = 24, VIEW_Y = 104; // main maze viewport origin
export const VIEW_TILES_X = 15, VIEW_TILES_Y = 11;

export const DEPTHS = [
  { name: 'The Mossy Gate',   biome: 'moss',    cols: 13, rows: 9,  wardens: 1, gems: 5, traps: 2, oils: 2, bells: 1, cracks: 3, vines: 1, time: 105, par: 24,
    theme: { floorA: '#c2c294', floorB: '#b3b586', floorGlow: 'rgba(255,224,150,0.30)',
             wall: '#33523c', wallTop: '#5d8a5e', wallFront: '#1d3325', wallDark: '#12241a',
             accent: '#a7e08b', glow: '#ffd98a', bg: '#0d1a12', panel: '#16281c' } },
  { name: 'The Flooded Vault', biome: 'flood',  cols: 15, rows: 11, wardens: 1, gems: 6, traps: 3, oils: 2, bells: 1, cracks: 4, vines: 2, time: 120, par: 30,
    theme: { floorA: '#aec9bd', floorB: '#9dbcae', floorGlow: 'rgba(255,230,160,0.28)',
             wall: '#2b526e', wallTop: '#5488a8', wallFront: '#18334a', wallDark: '#0e2233',
             accent: '#7fd4e8', glow: '#ffe3a1', bg: '#0a1620', panel: '#122634' } },
  { name: 'The Vine-Choked Gallery', biome: 'vine', cols: 15, rows: 11, wardens: 2, gems: 6, traps: 3, oils: 2, bells: 2, cracks: 4, vines: 3, time: 135, par: 33,
    theme: { floorA: '#c8c69a', floorB: '#b8b487', floorGlow: 'rgba(255,228,150,0.30)',
             wall: '#2e4a2a', wallTop: '#5f8f4a', wallFront: '#1c3019', wallDark: '#10200f',
             accent: '#b8e986', glow: '#ffd98a', bg: '#0c1a0e', panel: '#182a16' } },
  { name: 'The Ember Halls',  biome: 'ember',   cols: 17, rows: 11, wardens: 2, gems: 7, traps: 4, oils: 2, bells: 1, cracks: 5, vines: 2, time: 140, par: 37,
    theme: { floorA: '#dcb98c', floorB: '#cfab7c', floorGlow: 'rgba(255,214,140,0.30)',
             wall: '#66382a', wallTop: '#9c5f42', wallFront: '#3d2016', wallDark: '#28140d',
             accent: '#ffb35c', glow: '#ffd98a', bg: '#1c0f0b', panel: '#2c1a13' } },
  { name: 'The Frost Archive', biome: 'frost',  cols: 17, rows: 13, wardens: 2, gems: 8, traps: 5, oils: 3, bells: 2, cracks: 5, vines: 2, time: 155, par: 42,
    theme: { floorA: '#cfdee0', floorB: '#bccfd4', floorGlow: 'rgba(255,238,180,0.26)',
             wall: '#3c5d6e', wallTop: '#74a0b2', wallFront: '#243d4a', wallDark: '#162832',
             accent: '#bdeef2', glow: '#fff0b8', bg: '#0c1a20', panel: '#162a33' } },
  { name: 'The Moth Observatory', biome: 'moth', cols: 19, rows: 13, wardens: 2, gems: 8, traps: 5, oils: 3, bells: 2, cracks: 6, vines: 2, time: 165, par: 46,
    theme: { floorA: '#c3bcd6', floorB: '#b0a6c8', floorGlow: 'rgba(255,230,170,0.30)',
             wall: '#33356b', wallTop: '#5d61a8', wallFront: '#1f2148', wallDark: '#131430',
             accent: '#ffe9a8', glow: '#ffd98a', bg: '#0b0c22', panel: '#181a3a' } },
  { name: 'The Crystal Hollow', biome: 'crystal', cols: 19, rows: 13, wardens: 3, gems: 9, traps: 6, oils: 3, bells: 2, cracks: 6, vines: 2, time: 170, par: 48,
    theme: { floorA: '#b8d8d2', floorB: '#a2c8c0', floorGlow: 'rgba(255,234,170,0.28)',
             wall: '#24555c', wallTop: '#4d8f96', wallFront: '#15363c', wallDark: '#0c2428',
             accent: '#8ff2e0', glow: '#ffe3a1', bg: '#081a1c', panel: '#112c30' } },
  { name: 'The Gloaming Heart', biome: 'gloam', cols: 21, rows: 15, wardens: 3, gems: 10, traps: 7, oils: 3, bells: 2, cracks: 7, vines: 3, time: 190, par: 56,
    theme: { floorA: '#c9b4cf', floorB: '#b9a2c2', floorGlow: 'rgba(255,220,160,0.28)',
             wall: '#4b3868', wallTop: '#7d5fa8', wallFront: '#2e2145', wallDark: '#1d1430',
             accent: '#e3b8ff', glow: '#ffd98a', bg: '#130b20', panel: '#201436' } },
];

export const PLAYER_SPEED = 5.7;    // tiles per second
export const SPRINT_SPEED = 7.9;
export const WARDEN_SPEED = 2.6;    // +0.18 per depth (capped), +0.4 hunting
export const HOUND_SPEED_BONUS = 0.7;   // the hound (depth 3+) runs faster…
export const HOUND_HUNT_RADIUS = 10;    // …and smells your lantern further off
export const WARDEN_HUNT_RADIUS = 8.5;
export const OIL_SECONDS = 14;      // lantern oil pickup
export const GEM_SCORE = 150;
export const KEY_SCORE = 250;
export const CHEST_SCORE = 300;     // +10s oil or +1 bell, alternating
export const CHEST_OIL_SECONDS = 10;
export const VINE_SCORE = 100;      // cutting a vine gate opens a shortcut
export const PORTAL_COOLDOWN = 3;   // seconds before a moonwell can fire again
export const EXPLORE_SCORE = 5;     // per newly mapped cell: the map pays
export const MOTH_SPEED = 5.2;      // the lantern moth scouts ahead of you
export const PAR_TOTAL = DEPTHS.reduce((sum, d) => sum + d.par, 0);
