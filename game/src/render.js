// Drawing Lanterndeep: a lantern-lit maze viewport on the left, and on the
// right the map that fills as you explore, the compass to the key/exit and
// the objective. Big type throughout — every number reads at a glance.
import { VIEW_W, VIEW_H, TILE, VIEW_X, VIEW_Y, VIEW_TILES_X, VIEW_TILES_Y, DEPTHS, PAR_TOTAL } from './config.js';
import { exploredPct, fmtTime, playerCell, ACHIEVEMENTS } from './world.js';
import { cellKey, cellTile } from './maze.js';
import { hash2 } from './random.js';

export const PANEL_X = 888, PANEL_W = 368;
export const BELL_BTN = { x: PANEL_X + 20, y: 644, w: PANEL_W - 40, h: 52 };
export const START_BTN = { x: 264, y: 588, w: 360, h: 62 };
export const AGAIN_BTN = { x: 460, y: 640, w: 360, h: 62 };
export function buttonAt(state, x, y) {
  const hit = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (state.mode === 'title' && hit(START_BTN)) return 'start';
  if ((state.mode === 'victory' || state.mode === 'gameover') && hit(AGAIN_BTN)) return 'again';
  if (state.mode === 'playing' && hit(BELL_BTN)) return 'bell';
  return null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, colour, align = 'left', weight = 700, font = 'Arial, Helvetica, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function labelPill(ctx, s, x, y, bg, fg = '#14100a') {
  ctx.font = '800 13px Arial, Helvetica, sans-serif';
  const w = ctx.measureText(s).width + 16;
  // a label for a sprite outside the viewport would float detached: skip it
  if (x < VIEW_X + 6 || x > VIEW_X + 834 || y < VIEW_Y + 6 || y > VIEW_Y + 610) return;
  // keep the whole pill inside the maze viewport — no clipped labels
  x = Math.max(VIEW_X + w / 2 + 5, Math.min(VIEW_X + 840 - w / 2 - 5, x));
  y = Math.max(VIEW_Y + 14, Math.min(VIEW_Y + 616 - 14, y));
  ctx.fillStyle = bg; rr(ctx, x - w / 2, y - 11, w, 22, 11); ctx.fill();
  text(ctx, s, x, y + 1, 13, fg, 'center', 800);
}

export function draw(ctx, state) {
  const theme = DEPTHS[state.depth].theme;
  ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopHud(ctx, state, theme);
  drawMaze(ctx, state, theme);
  drawPanel(ctx, state, theme);
  ctx.fillStyle = theme.panel; rr(ctx, 16, 732, VIEW_W - 32, 54, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'WASD / arrows — move      Shift — sprint      Space — ring bell      Click a corridor — walk there      P — pause      M — mute      R — restart',
       VIEW_W / 2, 760, 16.5, '#e8dfc8', 'center', 600);
  if (state.toast && state.mode === 'playing') {
    ctx.font = '800 21px Arial, Helvetica, sans-serif';
    const w = ctx.measureText(state.toast.text).width + 44;
    ctx.fillStyle = 'rgba(12,10,6,0.88)'; rr(ctx, VIEW_X + 420 - w / 2, VIEW_Y + 14, w, 42, 12); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, state.toast.text, VIEW_X + 420, VIEW_Y + 36, 21, '#ffe9b0', 'center', 800);
  }
  if (state.achToast && state.mode === 'playing') {
    ctx.font = '800 19px Arial, Helvetica, sans-serif';
    const w = ctx.measureText(state.achToast.text).width + 44;
    ctx.fillStyle = 'rgba(46,32,4,0.92)'; rr(ctx, VIEW_X + 420 - w / 2, VIEW_Y + 556, w, 40, 12); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, state.achToast.text, VIEW_X + 420, VIEW_Y + 577, 19, '#ffd23e', 'center', 800);
  }
  if (state.mode === 'title') drawTitle(ctx, state, theme);
  if (state.mode === 'depthclear') drawDepthClear(ctx, state, theme);
  if (state.mode === 'victory' || state.mode === 'gameover') drawEnd(ctx, state, theme);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(5,5,10,0.62)'; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
    text(ctx, 'PAUSED', VIEW_X + 420, VIEW_Y + 290, 54, '#ffe9b0', 'center', 800);
    text(ctx, 'Press P to keep walking', VIEW_X + 420, VIEW_Y + 340, 22, '#ffffff', 'center', 600);
  }
}

function drawTopHud(ctx, state, theme) {
  ctx.fillStyle = theme.panel; rr(ctx, 16, 14, VIEW_W - 32, 76, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'LANTERNDEEP', 36, 38, 27, '#ffd98a', 'left', 800, 'Georgia, serif');
  text(ctx, `DEPTH ${state.depth + 1} / 8 — ${DEPTHS[state.depth].name.toUpperCase()}`, 36, 68, 16, theme.accent, 'left', 700);
  const stat = (x, label, value, colour = '#ffffff') => {
    text(ctx, label, x, 34, 13, '#b9ac8d', 'left', 800);
    text(ctx, value, x, 64, 30, colour, 'left', 800);
  };
  const low = state.timeLeft < 20 && state.mode === 'playing';
  stat(430, 'LANTERN OIL — TIME LEFT', fmtTime(state.timeLeft), low ? '#ff7a66' : '#ffffff');
  // oil bar
  const frac = Math.max(0, Math.min(1, state.timeLeft / DEPTHS[state.depth].time));
  ctx.fillStyle = '#2a2118'; rr(ctx, 430, 80, 190, 7, 3); ctx.fill();
  ctx.fillStyle = low ? '#ff7a66' : '#ffb35c'; rr(ctx, 430, 80, 190 * frac, 7, 3); ctx.fill();
  stat(660, 'STEPS', String(Math.floor(state.steps)));
  stat(790, 'SCORE', state.score.toLocaleString('en-GB'), '#ffe9b0');
  // hearts
  text(ctx, 'HEARTS', 940, 34, 13, '#b9ac8d', 'left', 800);
  for (let i = 0; i < 5; i++) drawHeart(ctx, 952 + i * 25, 64, 11, i < state.hearts ? '#ff5e6c' : '#4a3a3d');
  // key + bells
  text(ctx, 'KEY', 1080, 34, 13, '#b9ac8d', 'left', 800);
  drawKeyIcon(ctx, 1102, 64, 15, state.hasKey ? '#ffd23e' : '#5c5546');
  text(ctx, state.hasKey ? 'HELD' : '—', 1128, 64, 17, state.hasKey ? '#ffd23e' : '#8d8271', 'left', 800);
  text(ctx, 'BELLS', 1190, 34, 13, '#b9ac8d', 'left', 800);
  text(ctx, '× ' + state.bells, 1190, 64, 28, '#e3b8ff', 'left', 800);
}

function drawHeart(ctx, x, y, s, colour) {
  ctx.fillStyle = colour; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.25, y, x - s * 0.7, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.25, y, x, y + s * 0.85);
  ctx.fill();
}
function drawKeyIcon(ctx, x, y, s, colour) {
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(3, s / 4); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x - s * 0.55, y, s * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.1, y); ctx.lineTo(x + s * 1.05, y);
  ctx.moveTo(x + s * 0.65, y); ctx.lineTo(x + s * 0.65, y + s * 0.5);
  ctx.moveTo(x + s * 1.05, y); ctx.lineTo(x + s * 1.05, y + s * 0.62); ctx.stroke();
}

export function cameraOf(state) { return camera(state); }
function camera(state) {
  const m = state.maze;
  const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
  return {
    x: clamp(state.player.x - VIEW_TILES_X / 2, Math.max(0, m.tw - VIEW_TILES_X)),
    y: clamp(state.player.y - VIEW_TILES_Y / 2, Math.max(0, m.th - VIEW_TILES_Y)),
  };
}

function drawMaze(ctx, state, theme) {
  const m = state.maze, p = state.player;
  const cam = camera(state);
  const shakeX = state.shake > 0 ? Math.sin(state.time * 71) * state.shake * 14 : 0;
  const shakeY = state.shake > 0 ? Math.cos(state.time * 83) * state.shake * 10 : 0;
  const sx = tx => VIEW_X + (tx - cam.x) * TILE + shakeX;
  const sy = ty => VIEW_Y + (ty - cam.y) * TILE + shakeY;

  ctx.save();
  rr(ctx, VIEW_X, VIEW_Y, VIEW_TILES_X * TILE, VIEW_TILES_Y * TILE, 14); ctx.clip();
  ctx.fillStyle = theme.wallDark; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  const tx0 = Math.max(0, Math.floor(cam.x)), ty0 = Math.max(0, Math.floor(cam.y));
  const tx1 = Math.min(m.tw - 1, tx0 + VIEW_TILES_X + 1);
  const ty1 = Math.min(m.th - 1, ty0 + VIEW_TILES_Y + 1);
  const isWall = (tx, ty) => tx < 0 || ty < 0 || tx >= m.tw || ty >= m.th || m.tiles[ty * m.tw + tx];

  // Pass 1 — corridors: pale flagstone paths with grout, a warm lantern-lit
  // centre and a dark edge wherever a wall rises beside them, so the route
  // through the maze reads instantly against the dark stone.
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (isWall(tx, ty)) continue;
    const x = sx(tx), y = sy(ty);
    ctx.fillStyle = (tx + ty) % 2 ? theme.floorA : theme.floorB;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = theme.floorGlow; // warm centre of each flagstone
    ctx.beginPath(); ctx.ellipse(x + 28, y + 28, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(70,48,24,0.38)'; ctx.lineWidth = 2; // grout
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(70,48,24,0.20)'; ctx.lineWidth = 1.6; // slab seam
    ctx.beginPath();
    if (hash2(tx, ty, 31) < 0.5) { ctx.moveTo(x + 3, y + 28); ctx.lineTo(x + TILE - 3, y + 28); }
    else { ctx.moveTo(x + 28, y + 3); ctx.lineTo(x + 28, y + TILE - 3); }
    ctx.stroke();
    if (hash2(tx, ty, 21) < 0.12) { // worn fleck in the stone
      ctx.fillStyle = theme.accent; ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.arc(x + 13 + hash2(tx, ty, 3) * 30, y + 13 + hash2(ty, tx, 7) * 30, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // shadowed edge where a wall stands beside the path
    ctx.fillStyle = 'rgba(26,18,10,0.30)';
    if (isWall(tx, ty - 1)) ctx.fillRect(x, y, TILE, 8);
    if (isWall(tx, ty + 1)) ctx.fillRect(x, y + TILE - 8, TILE, 8);
    if (isWall(tx - 1, ty)) ctx.fillRect(x, y, 8, TILE);
    if (isWall(tx + 1, ty)) ctx.fillRect(x + TILE - 8, y, 8, TILE);
  }

  // Pass 2 — walls: raised stone blocks. Contiguous walls merge into one
  // plateau (bright top face), with a darker front face and a lit lip
  // wherever a corridor runs below, plus per-depth growth on the stone.
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (!isWall(tx, ty)) continue;
    const x = sx(tx), y = sy(ty);
    const nW = isWall(tx - 1, ty), nE = isWall(tx + 1, ty);
    const nN = isWall(tx, ty - 1), nS = isWall(tx, ty + 1);
    ctx.fillStyle = theme.wallFront; ctx.fillRect(x, y, TILE, TILE);
    const il = nW ? 0 : 5, ir = nE ? 0 : 5, it = nN ? 0 : 5, ib = nS ? 0 : 16;
    const tw2 = TILE - il - ir, th2 = TILE - it - ib;
    ctx.fillStyle = theme.wallTop; ctx.fillRect(x + il, y + it, tw2, th2); // top face
    ctx.fillStyle = theme.wall; ctx.globalAlpha = 0.55; // shaded lower top
    ctx.fillRect(x + il, y + it + th2 * 0.55, tw2, th2 * 0.45); ctx.globalAlpha = 1;
    if (!nN) { ctx.fillStyle = 'rgba(255,244,205,0.55)'; ctx.fillRect(x + il, y + it, tw2, 3.5); }
    if (!nW) { ctx.fillStyle = 'rgba(255,244,205,0.30)'; ctx.fillRect(x + il, y + it, 3.5, th2); }
    // brick seams on the top face
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + il + 2, y + it + th2 * 0.52); ctx.lineTo(x + il + tw2 - 2, y + it + th2 * 0.52);
    const seamX = x + il + tw2 * (0.3 + hash2(tx, ty, 41) * 0.4);
    ctx.moveTo(seamX, y + it + 2); ctx.lineTo(seamX, y + it + th2 * 0.52);
    ctx.stroke();
    if (!nS) { // corridor below: lit lip, dark front, shadow cast on the path
      ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.fillRect(x + il, y + TILE - ib - 3, tw2, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(x, y + TILE, TILE, 7);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath();
      const fx = x + 12 + hash2(tx, ty, 43) * 30;
      ctx.moveTo(fx, y + TILE - ib + 2); ctx.lineTo(fx, y + TILE - 2); ctx.stroke();
    }
    if (!nE) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + TILE - 5, y + it, 5, th2); }
    if (th2 > 22 && hash2(tx, ty, state.depth * 7 + 5) < 0.14)
      drawWallDecor(ctx, state, theme, x + il, y + it, tw2, th2, tx, ty);
  }

  // Lantern falloff: the far corners sink into gloom, never to black.
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const dist = Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y);
    const dim = Math.max(0, Math.min(0.52, (dist - 4.6) / 10));
    if (dim > 0.01) { ctx.fillStyle = `rgba(4,4,14,${dim})`; ctx.fillRect(sx(tx), sy(ty), TILE, TILE); }
  }

  // chalk trail: where you have already walked
  ctx.fillStyle = 'rgba(255,240,200,0.75)';
  for (const t of state.trail) {
    ctx.beginPath(); ctx.arc(sx(t.x), sy(t.y), 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // click-to-walk path
  if (state.path.length) {
    ctx.fillStyle = 'rgba(127,232,255,0.85)';
    for (const t of state.path) { ctx.beginPath(); ctx.arc(sx(t.x + 0.5), sy(t.y + 0.5), 4, 0, Math.PI * 2); ctx.fill(); }
  }

  for (const c of state.cracks) drawCrack(ctx, state, c, sx, sy);
  drawExit(ctx, state, theme, sx, sy);
  drawGate(ctx, state, sx, sy);
  for (const v of state.vines) drawVine(ctx, state, v, sx, sy);
  for (const w of state.portals) drawPortal(ctx, state, w, sx, sy);
  for (const pk of state.pickups) if (!pk.taken) drawPickup(ctx, state, pk, sx, sy);
  for (const w of state.wardens) drawWarden(ctx, state, w, sx(w.x), sy(w.y));
  drawPlayer(ctx, state, sx(p.x), sy(p.y));
  drawMoth(ctx, state, sx, sy);

  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 1.6));
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(sx(pt.x), sy(pt.y), 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.bellRingT > 0) {
    const r = (0.9 - state.bellRingT) * 420;
    ctx.strokeStyle = `rgba(227,184,255,${state.bellRingT})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), r * 0.72, 0, Math.PI * 2); ctx.stroke();
  }
  // lantern glow
  const glow = ctx.createRadialGradient(sx(p.x), sy(p.y), 20, sx(p.x), sy(p.y), 300);
  glow.addColorStop(0, 'rgba(255,205,110,0.30)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  // stronger vignette at the viewport edges — gloom, never black
  const vig = ctx.createRadialGradient(sx(p.x), sy(p.y), 190, sx(p.x), sy(p.y), 640);
  vig.addColorStop(0, 'rgba(3,3,12,0)'); vig.addColorStop(1, 'rgba(3,3,12,0.52)');
  ctx.fillStyle = vig; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  drawMotes(ctx, state, theme);
  drawObjectiveArrow(ctx, state, cam);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.4)'; ctx.lineWidth = 2.5;
  rr(ctx, VIEW_X, VIEW_Y, 840, 616, 14); ctx.stroke();
}

// Per-depth growth on the wall tops, placed by hash so it never flickers:
// moss tufts, water sheen, ember cracks, frost crystals, violet mushrooms.
function drawWallDecor(ctx, state, theme, x, y, w, h, tx, ty) {
  const cx = x + 10 + hash2(tx, ty, 9) * Math.max(8, w - 20);
  const cy = y + 9 + hash2(ty, tx, 4) * Math.max(6, h - 18);
  ctx.save();
  const biome = DEPTHS[state.depth].biome;
  if (biome === 'moss') { // moss tufts
    ctx.fillStyle = '#7fc46a';
    for (const [dx, dy, r] of [[0, 0, 7], [-8, 3, 5], [8, 3, 5.5], [2, -5, 4.5]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#a7e08b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 4, cy - 4);
      ctx.quadraticCurveTo(cx + i * 5, cy - 11, cx + i * 6.5, cy - 14); ctx.stroke();
    }
  } else if (biome === 'flood') { // water sheen pooling on the stone
    ctx.fillStyle = 'rgba(127,212,232,0.5)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(220,248,255,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 1);
    ctx.quadraticCurveTo(cx - 3, cy - 5, cx + 4, cy - 1);
    ctx.quadraticCurveTo(cx + 9, cy + 2, cx + 13, cy - 1); ctx.stroke();
  } else if (biome === 'vine') { // hanging vines + gallery flowers
    ctx.strokeStyle = '#4d8f3a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const dx of [-12, -3, 6, 14]) {
      ctx.beginPath(); ctx.moveTo(cx + dx, cy - 12);
      ctx.quadraticCurveTo(cx + dx + 5, cy, cx + dx - 2, cy + 12); ctx.stroke();
    }
    ctx.fillStyle = '#8fd46a';
    for (const [dx, dy] of [[-10, -4], [2, 4], [12, -6], [-4, 10]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, 6, 3.6, 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff9ecb';
    ctx.beginPath(); ctx.arc(cx + 7, cy + 6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(cx + 7, cy + 6, 1.7, 0, Math.PI * 2); ctx.fill();
  } else if (biome === 'ember') { // ember cracks
    ctx.strokeStyle = '#ff8a3c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.shadowColor = '#ff6a1e'; ctx.shadowBlur = 7;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 4);
    ctx.lineTo(cx - 6, cy - 3); ctx.lineTo(cx + 1, cy + 3); ctx.lineTo(cx + 8, cy - 5);
    ctx.lineTo(cx + 15, cy + 1); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(cx + 1, cy + 3, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (biome === 'frost') { // frost crystals
    ctx.fillStyle = 'rgba(230,250,255,0.92)';
    for (const [dx, hh, lean] of [[-7, 13, -3], [0, 19, 0], [7, 12, 3.5]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4, cy + 6); ctx.lineTo(cx + dx + lean, cy + 6 - hh);
      ctx.lineTo(cx + dx + 4, cy + 6); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#bdeef2';
    ctx.beginPath(); ctx.arc(cx, cy + 6, 3, 0, Math.PI * 2); ctx.fill();
  } else if (biome === 'moth') { // star inlay + crescent on the observatory stone
    ctx.fillStyle = '#ffe9a8';
    for (const [dx, dy, r] of [[-13, -6, 2.6], [2, -11, 3.4], [14, 2, 2.4], [-6, 8, 2.2], [10, 11, 2.8]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy - r * 2); ctx.lineTo(cx + dx + r * 0.55, cy + dy - r * 0.55);
      ctx.lineTo(cx + dx + r * 2, cy + dy); ctx.lineTo(cx + dx + r * 0.55, cy + dy + r * 0.55);
      ctx.lineTo(cx + dx, cy + dy + r * 2); ctx.lineTo(cx + dx - r * 0.55, cy + dy + r * 0.55);
      ctx.lineTo(cx + dx - r * 2, cy + dy); ctx.lineTo(cx + dx - r * 0.55, cy + dy - r * 0.55);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx + 1, cy + 1, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme.wallTop;
    ctx.beginPath(); ctx.arc(cx + 5, cy - 2, 7, 0, Math.PI * 2); ctx.fill();
  } else if (biome === 'crystal') { // teal crystal shards
    for (const [dx, hh, lean, col] of [[-9, 15, -4, '#8ff2e0'], [0, 22, 0, '#c8fff4'], [9, 13, 4, '#5fd8c8']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4.5, cy + 8); ctx.lineTo(cx + dx + lean, cy + 8 - hh);
      ctx.lineTo(cx + dx + 4.5, cy + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(10,60,60,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  } else { // violet mushrooms glowing in the gloaming
    for (const [dx, sc] of [[-8, 0.75], [3, 1], [12, 0.6]]) {
      ctx.fillStyle = '#e8dcf5'; ctx.fillRect(cx + dx - 2.2 * sc, cy - 2 * sc, 4.4 * sc, 8 * sc);
      ctx.fillStyle = '#a86fd6';
      ctx.beginPath(); ctx.arc(cx + dx, cy - 2 * sc, 8 * sc, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(cx + dx - 3 * sc, cy - 6 * sc, 1.7 * sc, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(227,184,255,0.55)';
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + 7, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Drifting motes / fireflies in the lantern light. Positions are a pure
// function of time and a per-mote hash, so the scene stays deterministic.
function drawMotes(ctx, state, theme) {
  for (let i = 0; i < 44; i++) {
    const h1 = hash2(i, 17, 3), h2 = hash2(i, 29, 8), h3 = hash2(i, 43, 5);
    const drift = state.time * (6 + h3 * 10) * (h2 < 0.5 ? 1 : -1);
    const x = VIEW_X + ((h1 * 840 + drift) % 840 + 840) % 840;
    const y = VIEW_Y + h2 * 616 + Math.sin(state.time * (0.6 + h3) + i * 1.7) * 16;
    const twinkle = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(state.time * (1.4 + h3 * 2) + i * 2.3));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = i % 3 === 0 ? theme.accent : '#ffe9b0';
    ctx.beginPath(); ctx.arc(x, y, 1.9 + h3 * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// A cracked floor: dark fissures across the flagstone. Cross it and it
// crumbles into a pit behind you — the way back is gone, find another.
function drawCrack(ctx, state, c, sx, sy) {
  const x = sx(c.cx * 2 + 1.5), y = sy(c.cy * 2 + 1.5);
  if (x < VIEW_X - 80 || x > VIEW_X + 920 || y < VIEW_Y - 80 || y > VIEW_Y + 700) return;
  if (c.state === 'collapsed') {
    ctx.fillStyle = '#14100c';
    ctx.beginPath(); ctx.ellipse(x, y, 27, 24, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5c4a30'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, 27, 24, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.beginPath(); ctx.ellipse(x, y + 3, 18, 15, 0.3, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'CRUMBLED!', x, y - 40, '#ffb35c');
    return;
  }
  ctx.strokeStyle = 'rgba(40,26,12,0.9)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  const fissures = [
    [[-24, -14], [-10, -4], [2, -12], [14, -2], [25, -10]],
    [[-18, 16], [-6, 6], [4, 14], [16, 5], [24, 13]],
    [[-4, -22], [1, -8], [-3, 4], [3, 20]],
  ];
  for (const line of fissures) {
    ctx.beginPath(); ctx.moveTo(x + line[0][0], y + line[0][1]);
    for (const [dx, dy] of line.slice(1)) ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,64,34,0.55)';
  for (const [dx, dy, r] of [[-14, 2, 4], [10, -16, 3.4], [18, 16, 4.4], [-20, -18, 3]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  labelPill(ctx, 'CRACKED FLOOR', x, y - 42, '#e8d8b0');
}

// A vine gate chokes a shortcut corridor. The shears cut it open (+100);
// without them you walk the long way round.
function drawVine(ctx, state, v, sx, sy) {
  const x = sx(v.x + 0.5), y = sy(v.y + 0.5);
  if (x < VIEW_X - 80 || x > VIEW_X + 920 || y < VIEW_Y - 80 || y > VIEW_Y + 700) return;
  if (v.cut) {
    ctx.strokeStyle = 'rgba(70,110,50,0.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [dx, dy] of [[-18, 14], [0, 20], [18, 12]]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y + dy);
      ctx.quadraticCurveTo(x + dx + 6, y + dy - 8, x + dx + 12, y + dy - 4); ctx.stroke();
    }
    labelPill(ctx, 'VINES CUT ✂', x, y - 38, '#b8e986');
    return;
  }
  ctx.fillStyle = 'rgba(24,44,18,0.88)';
  ctx.beginPath(); ctx.ellipse(x, y, 29, 29, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const sway = Math.sin(state.time * 1.6 + i * 1.9) * 3;
    ctx.strokeStyle = i % 2 ? '#4d8f3a' : '#67b34d'; ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(x - 24 + i * 8, y + 27);
    ctx.quadraticCurveTo(x - 30 + i * 9 + sway, y, x - 22 + i * 7.5, y - 27);
    ctx.stroke();
  }
  ctx.fillStyle = '#8fd46a'; // leaves
  for (let i = 0; i < 9; i++) {
    const lx = x - 22 + hash2(v.x * 9 + i, v.y, 3) * 44;
    const ly = y - 22 + hash2(v.x, v.y * 9 + i, 5) * 44;
    ctx.beginPath(); ctx.ellipse(lx, ly, 7, 4, hash2(i, v.x, 7) * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff9ecb'; // gallery flowers in the tangle
  for (let i = 0; i < 4; i++) {
    const fx = x - 16 + hash2(v.x + i * 3, v.y, 11) * 32;
    const fy = y - 16 + hash2(v.x, v.y + i * 3, 13) * 32;
    ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9ecb';
  }
  labelPill(ctx, state.shears ? 'VINE GATE — CUT IT ✂' : 'VINE GATE ✂', x, y - 44, '#b8e986');
}

// Your lantern moth: it flies ahead along the route to the key or exit,
// mapping every cell it passes, then circles back to your light.
function drawMoth(ctx, state, sx, sy) {
  const moth = state.moth;
  if (!moth) return;
  const x = sx(moth.x), y = sy(moth.y) + Math.sin(state.time * 5) * 4;
  if (x < VIEW_X - 70 || x > VIEW_X + 910 || y < VIEW_Y - 70 || y > VIEW_Y + 690) return;
  for (let i = 0; i < moth.trail.length; i += 3) { // sparkle trail
    const t = moth.trail[i];
    ctx.globalAlpha = 0.12 + 0.5 * i / Math.max(1, moth.trail.length);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(sx(t.x), sy(t.y), 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
  glow.addColorStop(0, 'rgba(255,233,168,0.65)'); glow.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - 52, y - 52, 104, 104);
  const flap = Math.sin(moth.flap) * 0.75;
  for (const side of [-1, 1]) { // big pale wings, gold-rimmed
    ctx.save(); ctx.translate(x, y); ctx.scale(side, 1); ctx.rotate(-0.5 - flap * 0.55);
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.ellipse(17, -6, 19, 10.5, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#e8b8d8';
    ctx.beginPath(); ctx.ellipse(20, -8, 7.5, 4.6, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5a1e'; // eyespot
    ctx.beginPath(); ctx.arc(24, -9, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(side, 1); ctx.rotate(0.35 + flap * 0.4);
    ctx.fillStyle = '#efe0c2';
    ctx.beginPath(); ctx.ellipse(13, 7, 13, 7.5, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#8a6a34'; // fuzzy body
  ctx.beginPath(); ctx.ellipse(x, y, 6.5, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8843e';
  ctx.beginPath(); ctx.arc(x, y - 11, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; // antennae
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(x + side * 3, y - 15);
    ctx.quadraticCurveTo(x + side * 11, y - 24, x + side * 15, y - 20); ctx.stroke();
  }
  ctx.fillStyle = '#2a1e08';
  ctx.beginPath(); ctx.arc(x - 2.6, y - 12, 1.9, 0, Math.PI * 2);
  ctx.arc(x + 2.6, y - 12, 1.9, 0, Math.PI * 2); ctx.fill();
  labelPill(ctx, 'LANTERN MOTH ✦ scouts', x, y - 40, '#ffe9a8');
}

// A moonwell: a swirling ring of moonlight set in the corridor floor.
// Step in and its twin across the maze spits you out.
function drawPortal(ctx, state, well, sx, sy) {
  const t = cellTile(well.cx, well.cy);
  const x = sx(t.x + 0.5), y = sy(t.y + 0.5);
  if (x < VIEW_X - 80 || x > VIEW_X + 920 || y < VIEW_Y - 80 || y > VIEW_Y + 700) return;
  const cooling = state.portalCooldown > 0;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 74);
  glow.addColorStop(0, cooling ? 'rgba(127,232,255,0.28)' : 'rgba(127,232,255,0.55)');
  glow.addColorStop(1, 'rgba(127,232,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - 74, y - 74, 148, 148);
  ctx.fillStyle = '#1c2f4a'; // dark pool inside the ring
  ctx.beginPath(); ctx.ellipse(x, y, 31, 23, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0e1a2c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, 34, 26, 0, 0, Math.PI * 2); ctx.stroke();
  const spin = state.time * (cooling ? 0.7 : 2.1);
  const arcs = [['#7fe8ff', 0], ['#e3b8ff', 2.1], ['#ffffff', 4.2]];
  ctx.lineCap = 'round';
  for (const [colour, off] of arcs) {
    ctx.strokeStyle = colour; ctx.lineWidth = 5.5;
    ctx.globalAlpha = cooling ? 0.45 : 0.95;
    ctx.beginPath();
    ctx.ellipse(x, y, 29, 21.5, 0, spin + off, spin + off + 1.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dff6ff'; // moon at the heart of the swirl
  ctx.beginPath(); ctx.arc(x, y - 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c2f4a';
  ctx.beginPath(); ctx.arc(x + 3.5, y - 4, 6, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) { // rising sparkles
    const a = state.time * 1.8 + i * 1.256;
    ctx.fillStyle = i % 2 ? '#e3b8ff' : '#7fe8ff';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 17 - 6 - (i % 3) * 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  labelPill(ctx, 'MOONWELL', x, y - 44, '#7fe8ff');
}

function drawObjectiveArrow(ctx, state, cam) {
  if (state.mode !== 'playing') return;
  const t = cellTile(state.objectiveCell.x, state.objectiveCell.y);
  const ox = t.x + 0.5, oy = t.y + 0.5;
  if (ox > cam.x + 0.6 && ox < cam.x + VIEW_TILES_X - 0.6 &&
      oy > cam.y + 0.6 && oy < cam.y + VIEW_TILES_Y - 0.6) return; // on screen already
  const px = VIEW_X + (state.player.x - cam.x) * TILE;
  const py = VIEW_Y + (state.player.y - cam.y) * TILE;
  const a = Math.atan2(oy - state.player.y, ox - state.player.x);
  const ex = Math.max(VIEW_X + 64, Math.min(VIEW_X + 776, px + Math.cos(a) * 380));
  const ey = Math.max(VIEW_Y + 54, Math.min(VIEW_Y + 562, py + Math.sin(a) * 270));
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
  ctx.fillStyle = state.hasKey ? '#ffd23e' : '#ffe9b0';
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -17); ctx.lineTo(-6, 0); ctx.lineTo(-14, 17);
  ctx.closePath(); ctx.fill(); ctx.restore();
  labelPill(ctx, state.hasKey ? 'EXIT →' : 'KEY →', ex, ey + 34, state.hasKey ? '#ffd23e' : '#ffe9b0');
}

function drawExit(ctx, state, theme, sx, sy) {
  const t = cellTile(state.maze.exit.x, state.maze.exit.y);
  const x = sx(t.x), y = sy(t.y);
  if (x < VIEW_X - 90 || x > VIEW_X + 900 || y < VIEW_Y - 90 || y > VIEW_Y + 680) return;
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(x + 28, y + 28, 4, x + 28, y + 28, 86);
  glow.addColorStop(0, `rgba(255,210,62,${0.55 * pulse})`); glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - 60, y - 60, 176, 176);
  ctx.fillStyle = '#8a5a14'; rr(ctx, x + 4, y - 6, 48, 66, 20); ctx.fill();
  ctx.fillStyle = state.hasKey ? '#ffd23e' : '#c98f1f'; rr(ctx, x + 10, y, 36, 56, 16); ctx.fill();
  ctx.strokeStyle = '#5c3d0c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 18, y + 8); ctx.lineTo(x + 18, y + 54);
  ctx.moveTo(x + 38, y + 8); ctx.lineTo(x + 38, y + 54); ctx.stroke();
  ctx.fillStyle = state.hasKey ? '#fff3b0' : '#8a5a14';
  ctx.fillRect(x + 26, y + 6, 4, 50);
  ctx.beginPath(); ctx.arc(x + 37, y + 30, 4.5, 0, Math.PI * 2); ctx.fill();
  if (!state.hasKey) { // padlock
    ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x + 28, y + 24, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3a2a08'; rr(ctx, x + 18, y + 24, 20, 17, 3); ctx.fill();
  }
  labelPill(ctx, state.hasKey ? 'EXIT — OPEN!' : 'EXIT', x + 28, y - 20, '#ffd23e');
}

function drawGate(ctx, state, sx, sy) {
  const g = state.gate, x = sx(g.x), y = sy(g.y);
  if (x < VIEW_X - 80 || x > VIEW_X + 900 || y < VIEW_Y - 80 || y > VIEW_Y + 680) return;
  ctx.fillStyle = '#241a10'; ctx.fillRect(x, y, TILE, TILE);
  const lift = g.open ? 40 : 0;
  ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x + 9 + i * 13, y + 4 - lift); ctx.lineTo(x + 9 + i * 13, y + 52 - lift); ctx.stroke();
  }
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + 2, y + 28 - lift); ctx.lineTo(x + 54, y + 28 - lift); ctx.stroke();
  labelPill(ctx, g.open ? 'GATE OPEN' : 'GATE', x + 28, y - 16, g.open ? '#a7e08b' : '#ffb35c');
}

function drawPickup(ctx, state, pk, sx, sy) {
  const t = cellTile(pk.cx, pk.cy);
  const x = sx(t.x + 0.5), y = sy(t.y + 0.5) + Math.sin(state.time * 3 + pk.cx) * 3;
  if (x < VIEW_X - 70 || x > VIEW_X + 910 || y < VIEW_Y - 70 || y > VIEW_Y + 690) return;
  if (pk.kind === 'key') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 58);
    glow.addColorStop(0, 'rgba(255,210,62,0.7)'); glow.addColorStop(1, 'rgba(255,210,62,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 58, y - 58, 116, 116);
    drawKeyIcon(ctx, x, y, 27, '#ffd23e');
    labelPill(ctx, 'BRASS KEY', x, y - 38, '#ffd23e');
  } else if (pk.kind === 'chest') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 62);
    glow.addColorStop(0, 'rgba(255,190,70,0.55)'); glow.addColorStop(1, 'rgba(255,190,70,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 62, y - 62, 124, 124);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + 23, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5426'; rr(ctx, x - 27, y - 4, 54, 27, 5); ctx.fill(); // body
    ctx.strokeStyle = 'rgba(50,28,8,0.7)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#a06832'; // domed lid
    ctx.beginPath(); ctx.ellipse(x, y - 4, 27, 17, 0, Math.PI, Math.PI * 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(50,28,8,0.45)'; ctx.lineWidth = 2; // plank seams
    ctx.beginPath();
    ctx.moveTo(x - 27, y + 8); ctx.lineTo(x + 27, y + 8);
    ctx.moveTo(x - 14, y - 19); ctx.lineTo(x - 14, y + 23);
    ctx.moveTo(x + 14, y - 19); ctx.lineTo(x + 14, y + 23); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; // gold rim + lock plate
    ctx.fillRect(x - 27, y - 7, 54, 5);
    rr(ctx, x - 8, y - 6, 16, 19, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,8,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7a4a08';
    ctx.beginPath(); ctx.arc(x, y + 1, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 1.6, y + 1, 3.2, 6);
    labelPill(ctx, 'CHEST +300', x, y - 42, '#ffd23e');
  } else if (pk.kind === 'gem') {
    ctx.fillStyle = '#4fc3e8';
    ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 15, y - 3); ctx.lineTo(x, y + 21);
    ctx.lineTo(x - 15, y - 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,50,70,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 8, y - 3); ctx.lineTo(x - 8, y - 3); ctx.closePath(); ctx.fill();
  } else if (pk.kind === 'oil') {
    ctx.fillStyle = '#ffb35c'; rr(ctx, x - 13, y - 9, 26, 30, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,8,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#8a5a14'; ctx.fillRect(x - 6, y - 20, 12, 12);
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y + 6, 7, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'OIL +14s', x, y - 34, '#ffb35c');
  } else if (pk.kind === 'bell') {
    ctx.fillStyle = '#c98fe8';
    ctx.beginPath(); ctx.arc(x, y - 2, 17, Math.PI, 0); ctx.lineTo(x + 20, y + 14); ctx.lineTo(x - 20, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,35,100,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#7a4a9e'; ctx.beginPath(); ctx.arc(x, y + 19, 6.5, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'BELL', x, y - 34, '#e3b8ff');
  } else if (pk.kind === 'heart') {
    drawHeart(ctx, x, y, 19, '#ff5e6c');
    labelPill(ctx, 'HEART', x, y - 36, '#ffb3ba');
  } else if (pk.kind === 'shears') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
    glow.addColorStop(0, 'rgba(184,233,134,0.6)'); glow.addColorStop(1, 'rgba(184,233,134,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 52, y - 52, 104, 104);
    ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = 5; ctx.lineCap = 'round'; // blades
    ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x + 17, y - 19);
    ctx.moveTo(x + 4, y + 2); ctx.lineTo(x - 17, y - 19); ctx.stroke();
    ctx.strokeStyle = '#c9452e'; ctx.lineWidth = 4.6; // handles
    ctx.beginPath(); ctx.arc(x - 11, y + 13, 7.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 11, y + 13, 7.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(x, y + 1, 4, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'SHEARS ✂ cut vines', x, y - 40, '#b8e986');
  } else if (pk.kind === 'trap') {
    ctx.fillStyle = '#39404d'; rr(ctx, x - 26, y + 9, 52, 14, 4); ctx.fill();
    ctx.fillStyle = '#e2ebf5';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(x - 22 + i * 11, y + 11); ctx.lineTo(x - 16.5 + i * 11, y - 16);
      ctx.lineTo(x - 11 + i * 11, y + 11); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30,38,50,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ff6b5e'; ctx.beginPath(); ctx.arc(x - 16.5, y - 15, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, state, x, y) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 5 : Math.sin(state.time * 2) * 1.8;
  ctx.fillStyle = 'rgba(255,220,140,0.30)'; // lantern halo behind the hero
  ctx.beginPath(); ctx.ellipse(x, y - 6, 40, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(x, y + 31, 25, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  if (p.invuln > 0 && Math.floor(state.time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#128a76'; // bright teal cloak, dark outline for silhouette
  ctx.beginPath(); ctx.moveTo(x, y - 42 - bob);
  ctx.quadraticCurveTo(x + 28, y - 12 - bob, x + 23, y + 31);
  ctx.lineTo(x - 23, y + 31);
  ctx.quadraticCurveTo(x - 28, y - 12 - bob, x, y - 42 - bob); ctx.fill();
  ctx.strokeStyle = 'rgba(6,40,34,0.75)'; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.fillStyle = '#0d6b5c'; // cloak shading + gold hem
  ctx.beginPath(); ctx.moveTo(x, y - 42 - bob);
  ctx.quadraticCurveTo(x + 28, y - 12 - bob, x + 23, y + 31); ctx.lineTo(x + 4, y + 31);
  ctx.quadraticCurveTo(x + 12, y - 14 - bob, x, y - 42 - bob); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x - 21, y + 27); ctx.lineTo(x + 21, y + 27); ctx.stroke();
  ctx.fillStyle = '#ffd98a'; // hood trim
  ctx.beginPath(); ctx.arc(x, y - 25 - bob, 17.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6cf9f';
  ctx.beginPath(); ctx.arc(x + p.dirX * 3.5, y - 22 - bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.arc(x + p.dirX * 6 - 5, y - 24 - bob, 2.8, 0, Math.PI * 2);
  ctx.arc(x + p.dirX * 6 + 5, y - 24 - bob, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86a3c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + p.dirX * 6, y - 16 - bob, 4.6, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#ff8a5c'; // scarf
  rr(ctx, x - 13, y - 9 - bob, 26, 8, 4); ctx.fill();
  ctx.fillStyle = '#e06a3a'; // scarf tail streaming behind
  ctx.beginPath(); ctx.moveTo(x - 12, y - 6 - bob);
  ctx.quadraticCurveTo(x - 26 - p.dirX * 6, y + 2 - bob, x - 22 - p.dirX * 6, y + 14 - bob);
  ctx.quadraticCurveTo(x - 13, y + 6 - bob, x - 10, y + 1 - bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5426'; // belt + brass buckle
  ctx.fillRect(x - 19, y + 12 - bob, 38, 6);
  ctx.fillStyle = '#ffd23e'; rr(ctx, x - 5, y + 11.5 - bob, 10, 7, 2); ctx.fill();
  ctx.fillStyle = '#a06832'; // backpack with a bedroll, peeking at the side
  rr(ctx, x - 30, y - 8 - bob, 13, 26, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(50,28,8,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c9452e'; rr(ctx, x - 31, y - 15 - bob, 15, 8, 4); ctx.fill();
  const step = p.moving ? Math.sin(p.walkPhase * 2) * 7 : 0; // boots
  ctx.fillStyle = '#4a3220';
  rr(ctx, x - 15 + step, y + 29, 13, 7, 3); ctx.fill();
  rr(ctx, x + 3 - step, y + 29, 13, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,120,0.75)'; // rosy cheeks
  ctx.beginPath(); ctx.arc(x + p.dirX * 6 - 8.5, y - 18 - bob, 3.4, 0, Math.PI * 2);
  ctx.arc(x + p.dirX * 6 + 8.5, y - 18 - bob, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4226'; // fringe of hair under the hood
  ctx.beginPath(); ctx.arc(x + p.dirX * 3.5, y - 30 - bob, 11.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(x + p.dirX * 3.5, y - 24 - bob, x - 11 + p.dirX * 3.5, y - 27 - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; // hood feather
  ctx.beginPath(); ctx.moveTo(x + 10, y - 40 - bob);
  ctx.quadraticCurveTo(x + 22, y - 52 - bob, x + 27, y - 46 - bob); ctx.stroke();
  ctx.fillStyle = '#ff9ecb';
  ctx.beginPath(); ctx.ellipse(x + 24, y - 48 - bob, 7, 3.6, 0.7, 0, Math.PI * 2); ctx.fill();
  // lantern held out toward the way you face
  const side = Math.abs(p.dirY) > 0.7 ? 24 : 0;
  const lx = x + p.dirX * 35 + side, ly = y + 5 + p.dirY * 14 - bob;
  ctx.strokeStyle = '#6b4d16'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(x + p.dirX * 15, y - 3 - bob); ctx.lineTo(lx, ly - 12); ctx.stroke();
  ctx.fillStyle = '#3a2c14'; rr(ctx, lx - 10.5, ly - 13, 21, 27, 5); ctx.fill();
  ctx.fillStyle = '#ffd23e'; rr(ctx, lx - 6.5, ly - 8, 13, 17, 3.5); ctx.fill();
  ctx.fillStyle = '#fff6cf'; rr(ctx, lx - 3, ly - 4, 6, 9, 2.5); ctx.fill();
  ctx.globalAlpha = 1;
  labelPill(ctx, 'YOU', x, y - 62 - bob, '#7fe8d8');
}

function drawWarden(ctx, state, w, x, y) {
  if (x < VIEW_X - 80 || x > VIEW_X + 920 || y < VIEW_Y - 80 || y > VIEW_Y + 700) return;
  if (w.kind === 'hound') { drawHound(ctx, state, w, x, y); return; }
  const bob = Math.abs(Math.sin(w.walkPhase)) * 4.5;
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(x, y + 34, 27, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d2a5e'; // tall violet cloak, bigger than you
  ctx.beginPath(); ctx.moveTo(x, y - 52 - bob);
  ctx.quadraticCurveTo(x + 30, y - 14 - bob, x + 25, y + 34);
  ctx.lineTo(x - 25, y + 34);
  ctx.quadraticCurveTo(x - 30, y - 14 - bob, x, y - 52 - bob); ctx.fill();
  ctx.strokeStyle = 'rgba(16,8,32,0.8)'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = '#a86fd6'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(x - 20, y + 31); ctx.lineTo(x + 20, y + 31); ctx.stroke();
  ctx.strokeStyle = '#2c1e47'; ctx.lineWidth = 6; ctx.lineCap = 'round'; // clawed arms
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 12 - bob); ctx.lineTo(x - 33, y + 12 - bob);
  ctx.moveTo(x + 20, y - 12 - bob); ctx.lineTo(x + 33, y + 12 - bob); ctx.stroke();
  ctx.fillStyle = '#f2ead8'; // pale mask
  ctx.beginPath(); ctx.ellipse(x + w.dirX * 3.5, y - 31 - bob, 14.5, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,45,90,0.6)'; ctx.lineWidth = 2.2; ctx.stroke();
  if (w.stun > 0) {
    ctx.strokeStyle = '#5c4a7a'; ctx.lineWidth = 3.2;
    for (const s of [-6.5, 6.5]) {
      ctx.beginPath();
      ctx.moveTo(x + s - 4.5, y - 38 - bob); ctx.lineTo(x + s + 4.5, y - 29 - bob);
      ctx.moveTo(x + s + 4.5, y - 38 - bob); ctx.lineTo(x + s - 4.5, y - 29 - bob); ctx.stroke();
    }
    labelPill(ctx, '✦ STUNNED ✦', x, y - 70 - bob, '#e3b8ff');
  } else {
    ctx.fillStyle = '#ff3b30'; // hunting eyes with a glow
    ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(x + w.dirX * 5 - 6, y - 34 - bob, 3.6, 0, Math.PI * 2);
    ctx.arc(x + w.dirX * 5 + 6, y - 34 - bob, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#5c4a7a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + w.dirX * 5, y - 19 - bob, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    if (w.hunting) labelPill(ctx, 'WARDEN!', x, y - 70 - bob, '#ff6b5e', '#2a0d0a');
  }
}

// The hound: a low quadruped that runs the corridors faster than any
// warden, ears flat, eyes lit. The bell still stops it cold.
function drawHound(ctx, state, w, x, y) {
  const flip = w.dirX < -0.1 ? -1 : 1;
  const run = w.stun > 0 ? 0 : Math.sin(w.walkPhase * 2.4);
  const bob = w.stun > 0 ? 0 : Math.abs(Math.sin(w.walkPhase * 2.4)) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(x, y + 27, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(flip, 1);
  ctx.strokeStyle = '#241a30'; ctx.lineWidth = 7; ctx.lineCap = 'round'; // legs
  for (const [lx, ph] of [[-20, 0], [-11, Math.PI], [14, Math.PI], [23, 0]]) {
    const swing = run * 8 * Math.cos(ph);
    ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx + swing, 27); ctx.stroke();
  }
  ctx.strokeStyle = '#33254a'; ctx.lineWidth = 6; // tail streaming behind
  ctx.beginPath(); ctx.moveTo(-30, -8);
  ctx.quadraticCurveTo(-46, -16 - run * 3, -52, -6 - run * 4); ctx.stroke();
  ctx.fillStyle = '#46336b'; // body
  ctx.beginPath(); ctx.ellipse(0, -2, 34, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86fd6'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#4d3872'; // back shading
  ctx.beginPath(); ctx.ellipse(-2, -10, 28, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6b5e'; rr(ctx, 16, -17, 9, 24, 4); ctx.fill(); // collar
  ctx.fillStyle = '#46336b'; // head + snout
  ctx.beginPath(); ctx.arc(31, -13, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86fd6'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(45, -7, 12, 7.5, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1229'; // nose + jaw
  ctx.beginPath(); ctx.arc(55, -10, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; // fangs
  for (const fx of [40, 48]) {
    ctx.beginPath(); ctx.moveTo(fx, -2); ctx.lineTo(fx + 3.4, -2); ctx.lineTo(fx + 1.7, 4.5);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2c1e47'; // ears flat back
  ctx.beginPath(); ctx.moveTo(24, -24); ctx.lineTo(10, -32); ctx.lineTo(20, -16);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -26); ctx.lineTo(24, -36); ctx.lineTo(34, -17);
  ctx.closePath(); ctx.fill();
  if (w.stun > 0) {
    ctx.strokeStyle = '#e3b8ff'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(29, -19); ctx.lineTo(37, -11); ctx.moveTo(37, -19); ctx.lineTo(29, -11);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffb35c'; // glowing hunting eyes
    ctx.shadowColor = '#ff8a3c'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(35, -16, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  if (w.stun > 0) labelPill(ctx, '✦ STUNNED ✦', x, y - 52 - bob, '#e3b8ff');
  else if (w.hunting) labelPill(ctx, 'HOUND!', x, y - 52 - bob, '#ff6b5e', '#2a0d0a');
  else labelPill(ctx, 'HOUND', x, y - 52 - bob, '#ffb35c');
}

function drawPanel(ctx, state, theme) {
  ctx.fillStyle = theme.panel; rr(ctx, PANEL_X, VIEW_Y, PANEL_W, 616, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const cx = PANEL_X + PANEL_W / 2;
  text(ctx, state.objective, cx, VIEW_Y + 30, 25, state.hasKey ? '#ffd23e' : '#ffe9b0', 'center', 800);

  // compass
  const pc = playerCell(state), oc = state.objectiveCell;
  const ang = Math.atan2(oc.y - pc.y, oc.x - pc.x);
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const dirName = dirs[Math.round(((ang * 180 / Math.PI) + 360) / 45) % 8];
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, PANEL_X + 20, VIEW_Y + 52, PANEL_W - 40, 58, 10); ctx.fill();
  ctx.save(); ctx.translate(PANEL_X + 58, VIEW_Y + 81); ctx.rotate(ang);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill(); ctx.restore();
  text(ctx, `${state.objectiveDist} steps ${dirName}`, PANEL_X + 96, VIEW_Y + 72, 24, '#ffffff', 'left', 800);
  text(ctx, `${state.hasKey ? 'to the exit' : 'gate + exit need it'} · par ${fmtTime(DEPTHS[state.depth].par)} · ${fmtTime(state.depthTime)}`,
       PANEL_X + 96, VIEW_Y + 97, 15, '#cbbf9e', 'left', 600);

  text(ctx, 'MAP — FILLS AS YOU GO', cx, VIEW_Y + 134, 18, theme.accent, 'center', 800);
  drawMinimap(ctx, state, theme);
  const pct = exploredPct(state);
  text(ctx, `Explored ${pct}%`, PANEL_X + 24, 462, 19, '#ffffff', 'left', 800);
  text(ctx, `${state.explored.size} / ${state.maze.cols * state.maze.rows} cells`, PANEL_X + PANEL_W - 24, 462, 16, '#cbbf9e', 'right', 600);
  ctx.fillStyle = '#141a24'; rr(ctx, PANEL_X + 24, 476, PANEL_W - 48, 12, 6); ctx.fill();
  ctx.fillStyle = theme.accent; rr(ctx, PANEL_X + 24, 476, (PANEL_W - 48) * pct / 100, 12, 6); ctx.fill();

  // legend
  const legend = [
    ['★', '#ffd23e', 'EXIT'], ['⚿', '#ffd23e', 'key'], ['▦', '#ffb35c', 'gate'],
    ['●', '#ff6b5e', 'warden'], ['▲', '#ffb35c', 'hound'], ['●', '#7fe8d8', 'you'],
    ['◎', '#7fe8ff', 'moonwell'], ['▣', '#ffd23e', 'chest +300'], ['◆', '#7fe8ff', 'gem +150'],
    ['✦', '#ffe9a8', 'moth scout'], ['✂', '#b8e986', 'vine gate'], ['✕', '#ffb35c', 'cracked'],
  ];
  legend.forEach(([glyph, colour, name], i) => {
    const x = PANEL_X + 30 + (i % 3) * 118, y = 506 + Math.floor(i / 3) * 26;
    text(ctx, glyph, x, y, 19, colour, 'left', 800);
    text(ctx, name, x + 24, y, 15.5, '#e8dfc8', 'left', 600);
  });
  // expedition journal strip: a stamp per depth cleared, achievements, seed
  const cleared = state.journal.filter(j => j.rank).length;
  text(ctx, 'JOURNAL', PANEL_X + 24, 612, 13, '#b9ac8d', 'left', 800);
  for (let i = 0; i < 8; i++) {
    const jx = PANEL_X + 92 + i * 17;
    ctx.fillStyle = i < cleared ? '#ffd23e' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(jx, 612, 7, 0, Math.PI * 2); ctx.fill();
    if (i < cleared) text(ctx, state.journal.filter(j => j.rank)[i].rank, jx, 613, 10, '#4a3208', 'center', 800);
  }
  text(ctx, `★${state.achievements.length}/${ACHIEVEMENTS.length} · #${state.seed}` +
            (state.shears ? ' · ✂' : ''),
       PANEL_X + PANEL_W - 24, 612, 15, '#ffe9a8', 'right', 700);
  // stamina + bell button
  text(ctx, 'SPRINT', PANEL_X + 24, 630, 13, '#b9ac8d', 'left', 800);
  ctx.fillStyle = '#141a24'; rr(ctx, PANEL_X + 92, 624, 150, 11, 5); ctx.fill();
  ctx.fillStyle = '#7fe8d8'; rr(ctx, PANEL_X + 92, 624, 150 * state.stamina, 11, 5); ctx.fill();
  text(ctx, `gems ◆ ${state.gems}`, PANEL_X + PANEL_W - 24, 630, 16, '#7fe8ff', 'right', 700);
  const canRing = state.mode === 'playing' && state.bells > 0;
  ctx.fillStyle = canRing ? '#5d4680' : '#332b40'; rr(ctx, BELL_BTN.x, BELL_BTN.y, BELL_BTN.w, BELL_BTN.h, 12); ctx.fill();
  ctx.strokeStyle = canRing ? '#e3b8ff' : '#554a66'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `RING THE BELL  (Space)   × ${state.bells}`, cx, BELL_BTN.y + 19, 20,
       canRing ? '#ffffff' : '#9a8fae', 'center', 800);
  text(ctx, 'stuns wardens + the hound · maps the dark', cx, BELL_BTN.y + 40, 14.5, '#cbbf9e', 'center', 600);
}

function drawMinimap(ctx, state, theme) {
  const m = state.maze;
  const areaX = PANEL_X + 24, areaY = VIEW_Y + 150, areaW = PANEL_W - 48, areaH = 188;
  const cell = Math.min(areaW / m.cols, areaH / m.rows);
  const ox = areaX + (areaW - cell * m.cols) / 2, oy = areaY + (areaH - cell * m.rows) / 2;
  ctx.fillStyle = '#0b0f18'; rr(ctx, areaX - 6, areaY - 6, areaW + 12, areaH + 12, 10); ctx.fill();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const px = ox + x * cell, py = oy + y * cell;
    if (!state.explored.has(cellKey(x, y))) {
      ctx.fillStyle = 'rgba(120,135,170,0.28)';
      ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, 1.8, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.fillStyle = theme.floorA; ctx.fillRect(px, py, cell, cell);
    const c = m.at(x, y);
    ctx.strokeStyle = theme.wallTop; ctx.lineWidth = Math.max(2.4, cell / 6); ctx.lineCap = 'round';
    ctx.beginPath();
    if (c.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls.S) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (c.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.walls.E) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }
  const mark = (cx, cy, drawFn) => drawFn(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell);
  // gate, once mapped
  const gateCell = { x: Math.floor(state.gate.x / 2), y: Math.floor(state.gate.y / 2) };
  if (state.explored.has(cellKey(gateCell.x, gateCell.y)) && !state.gate.open)
    mark(gateCell.x, gateCell.y, (x, y) => {
      ctx.fillStyle = '#ffb35c'; ctx.fillRect(x - cell / 3, y - 3, cell * 0.66, 6);
    });
  for (const pk of state.pickups) {
    if (pk.taken || !state.explored.has(cellKey(pk.cx, pk.cy))) continue;
    if (pk.kind === 'key') mark(pk.cx, pk.cy, (x, y) => drawKeyIcon(ctx, x, y, cell * 0.42, '#ffd23e'));
    else if (pk.kind === 'chest') mark(pk.cx, pk.cy, (x, y) => {
      ctx.fillStyle = '#ffd23e'; ctx.fillRect(x - cell * 0.34, y - cell * 0.26, cell * 0.68, cell * 0.52);
      ctx.fillStyle = '#7a4a08'; ctx.fillRect(x - 1.6, y - cell * 0.26, 3.2, cell * 0.52);
    });
    else if (pk.kind === 'shears') mark(pk.cx, pk.cy, (x, y) => {
      ctx.fillStyle = '#b8e986'; ctx.font = `800 ${Math.max(12, cell * 0.8)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✂', x, y + 1);
    });
    else if (pk.kind === 'gem') mark(pk.cx, pk.cy, (x, y) => {
      ctx.fillStyle = '#7fe8ff'; ctx.beginPath();
      ctx.moveTo(x, y - cell * 0.34); ctx.lineTo(x + cell * 0.26, y); ctx.lineTo(x, y + cell * 0.34);
      ctx.lineTo(x - cell * 0.26, y); ctx.closePath(); ctx.fill();
    });
  }
  for (const c of state.cracks) { // cracked / crumbled floors, once mapped
    if (!state.explored.has(cellKey(c.cx, c.cy))) continue;
    mark(c.cx, c.cy, (x, y) => {
      ctx.strokeStyle = c.state === 'collapsed' ? '#14100c' : '#ffb35c';
      ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      const r = Math.max(4, cell * 0.3);
      ctx.beginPath();
      ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
    });
  }
  for (const v of state.vines) { // vine gates, once a side is mapped
    const vc = { x: Math.floor(v.x / 2), y: Math.floor(v.y / 2) };
    if (!state.explored.has(cellKey(vc.x, vc.y))) continue;
    mark(vc.x, vc.y, (x, y) => {
      ctx.fillStyle = v.cut ? 'rgba(143,212,106,0.5)' : '#67b34d';
      ctx.beginPath(); ctx.arc(x, y, Math.max(4, cell * 0.3), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eaffea'; ctx.font = `800 ${Math.max(10, cell * 0.5)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✂', x, y + 1);
    });
  }
  for (const well of state.portals) { // moonwells, once mapped
    if (!state.explored.has(cellKey(well.cx, well.cy))) continue;
    mark(well.cx, well.cy, (x, y) => {
      ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(x, y, Math.max(4.5, cell * 0.34), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e3b8ff';
      ctx.beginPath(); ctx.arc(x, y, Math.max(2, cell * 0.15), 0, Math.PI * 2); ctx.fill();
    });
  }
  for (const w of state.wardens) {
    const wc = { x: Math.floor((w.x - 0.5) / 2), y: Math.floor((w.y - 0.5) / 2) };
    if (!state.explored.has(cellKey(wc.x, wc.y))) continue;
    mark(wc.x, wc.y, (x, y) => {
      if (w.kind === 'hound') { // orange triangle: faster than a warden dot
        ctx.fillStyle = w.stun > 0 ? '#e3b8ff' : '#ffb35c';
        const r = Math.max(5.5, cell * 0.4);
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8);
        ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = w.stun > 0 ? '#e3b8ff' : '#ff6b5e';
        ctx.beginPath(); ctx.arc(x, y, Math.max(4, cell * 0.3), 0, Math.PI * 2); ctx.fill();
      }
    });
  }
  // the exit is always marked — finding the way to it is the game
  mark(m.exit.x, m.exit.y, (x, y) => {
    ctx.fillStyle = '#ffd23e'; ctx.font = `800 ${Math.max(17, cell * 1.05)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', x, y + 1);
  });
  if (state.moth) { // the moth, scouting on the map too
    const mc = { x: Math.floor((state.moth.x - 0.5) / 2), y: Math.floor((state.moth.y - 0.5) / 2) };
    if (mc.x >= 0 && mc.y >= 0 && mc.x < m.cols && mc.y < m.rows)
      mark(mc.x, mc.y, (x, y) => {
        ctx.fillStyle = '#ffe9a8'; ctx.font = `800 ${Math.max(13, cell * 0.85)}px Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✦', x, y + 1);
      });
  }
  const pc = playerCell(state);
  mark(pc.x, pc.y, (x, y) => {
    ctx.fillStyle = '#7fe8d8'; ctx.beginPath(); ctx.arc(x, y, Math.max(4.5, cell * 0.32), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
  });
}

function drawTitle(ctx, state, theme) {
  ctx.fillStyle = 'rgba(6,8,14,0.66)'; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  const cx = VIEW_X + 420;
  text(ctx, 'LANTERNDEEP', cx, VIEW_Y + 92, 76, '#ffd98a', 'center', 800, 'Georgia, serif');
  text(ctx, 'Eight mazes down. One lantern, one moth. The wardens are listening.', cx, VIEW_Y + 146, 23, '#ffffff', 'center', 600);
  ctx.fillStyle = 'rgba(10,12,20,0.88)'; rr(ctx, cx - 330, VIEW_Y + 178, 660, 268, 16); ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();
  const lines = [
    ['Find the BRASS KEY, open the GATE, reach the golden EXIT ★', '#ffe9b0'],
    ['Your LANTERN MOTH scouts ahead and maps the route', '#ffe9a8'],
    ['MOONWELLS fling you across · CHESTS pay +300, oil or a bell', '#7fe8ff'],
    ['CRACKED floors crumble behind you · SHEARS cut VINE gates', '#b8e986'],
    ['From depth 3 a HOUND hunts faster — the bell stuns it too', '#ffb35c'],
    ['Eight realms, par ranks, a journal of stamps + achievements', '#e3b8ff'],
    [`WASD / click to walk · Shift sprints · daily seed #${state.seed}`, '#cbbf9e'],
  ];
  lines.forEach(([s2, c], i) => text(ctx, s2, cx, VIEW_Y + 212 + i * 35, 21, c, 'center', i === 0 ? 800 : 600));
  ctx.fillStyle = '#1f7a6d'; rr(ctx, START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h, 14); ctx.fill();
  ctx.strokeStyle = '#7fe8d8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'START THE RUN  (Space)', cx, START_BTN.y + 32, 26, '#ffffff', 'center', 800);
}

function drawDepthClear(ctx, state, theme) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)'; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  const cx = VIEW_X + 420;
  text(ctx, `DEPTH ${state.depth + 1} CLEARED!`, cx, VIEW_Y + 226, 58, '#ffd23e', 'center', 800, 'Georgia, serif');
  // rank badge for the depth just cleared, against its par time
  const rank = state.lastDepthRank || 'C';
  ctx.fillStyle = 'rgba(10,12,20,0.92)';
  ctx.beginPath(); ctx.arc(cx, VIEW_Y + 322, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rank === 'S' ? '#ffd23e' : theme.accent; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, rank, cx, VIEW_Y + 326, 64, rank === 'S' ? '#ffd23e' : '#ffffff', 'center', 800, 'Georgia, serif');
  text(ctx, `Rank ${rank} — ${fmtTime(state.depthTimes[state.depth] ?? state.depthTime)} (par ${fmtTime(DEPTHS[state.depth].par)})  ·  time bonus +${(state.clearBonus ?? 0).toLocaleString('en-GB')}`,
       cx, VIEW_Y + 404, 24, '#ffffff', 'center', 700);
  text(ctx, `Next: Depth ${state.depth + 2} — ${DEPTHS[state.depth + 1].name} (bigger, more wardens)`,
       cx, VIEW_Y + 442, 21, theme.accent, 'center', 600);
  text(ctx, `✦ journal stamped · achievements ★ ${state.achievements.length}/${ACHIEVEMENTS.length}`,
       cx, VIEW_Y + 476, 18, '#ffe9a8', 'center', 700);
}

function drawEnd(ctx, state, theme) {
  ctx.fillStyle = 'rgba(6,8,14,0.84)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2, won = state.mode === 'victory';
  text(ctx, won ? 'YOU ESCAPED THE DEEP!' : 'THE LANTERN DIES', cx, 92, 58,
       won ? '#ffd23e' : '#ff7a66', 'center', 800, 'Georgia, serif');
  text(ctx, state.endReason, cx, 136, 22, '#ffffff', 'center', 600);
  ctx.fillStyle = 'rgba(10,12,20,0.92)'; rr(ctx, cx - 430, 158, 860, 452, 18); ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();
  // the run rank, big and clear
  const rank = won ? (state.runRank || 'C') : '—';
  ctx.fillStyle = 'rgba(255,210,62,0.10)';
  ctx.beginPath(); ctx.arc(cx - 292, 282, 78, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rank === 'S' ? '#ffd23e' : theme.accent; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx - 292, 282, 78, 0, Math.PI * 2); ctx.stroke();
  text(ctx, won ? 'RUN RANK' : 'DEPTHS', cx - 292, 192, 19, '#cbbf9e', 'center', 800);
  text(ctx, rank, cx - 292, 288, 110, rank === 'S' ? '#ffd23e' : '#ffffff', 'center', 800, 'Georgia, serif');
  text(ctx, won ? `par ${fmtTime(PAR_TOTAL)} · run ${fmtTime(state.totalTime)}` : `${state.journal.filter(j => j.rank).length} / 8 cleared`,
       cx - 292, 384, 19, '#cbbf9e', 'center', 700);
  text(ctx, 'FINAL SCORE', cx - 150, 216, 22, '#ffd98a', 'left', 800);
  text(ctx, state.score.toLocaleString('en-GB'), cx - 150, 268, 58, '#ffd23e', 'left', 800);
  text(ctx, won ? 'S beats par with treasure to spare' : 'the deep keeps your lantern… this time',
       cx - 150, 312, 18, '#cbbf9e', 'left', 600);
  text(ctx, `seed #${state.seed} · same seed, same eight mazes`, cx - 150, 342, 17, '#8d9bb5', 'left', 600);
  ctx.strokeStyle = 'rgba(255,217,138,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 386, 404); ctx.lineTo(cx + 386, 404); ctx.stroke();
  const rows = [
    ['Depths cleared', `${state.journal.filter(j => j.rank).length} / 8`],
    ['Run time', fmtTime(state.totalTime)],
    ['Steps taken', String(Math.floor(state.steps))],
    ['Gems pocketed', String(state.gems)],
    ['Chests opened', String(state.chestsOpened)],
    ['Moonwells used', String(state.portalsUsed)],
    ['Vine gates cut', String(state.vinesCut)],
    ['Floors crumbled', String(state.floorsCrumbled)],
    ['Moth mapped', `${state.mothMapped} cells`],
    ['Wardens stunned', String(state.wardensStunned)],
    ['Keys found', String(state.keysFound)],
    ['Hearts left', String(Math.max(0, state.hearts))],
  ];
  rows.forEach(([k, v], i) => {
    const colX = cx - 386 + (i % 4) * 198, y = 430 + Math.floor(i / 4) * 30;
    text(ctx, k, colX, y, 15.5, '#cbbf9e', 'left', 600);
    text(ctx, v, colX + 178, y, 18, '#ffffff', 'right', 800);
  });
  // expedition journal: one stamp per depth, with its par rank
  text(ctx, 'EXPEDITION JOURNAL', cx - 386, 512, 15, '#b9ac8d', 'left', 800);
  const stamps = state.journal.filter(j => j.rank);
  DEPTHS.forEach((d, i) => {
    const jx = cx - 330 + i * 94, jy = 548;
    const stamp = stamps.find(j => j.depth === i + 1);
    ctx.fillStyle = stamp ? 'rgba(255,210,62,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.arc(jx, jy, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = stamp ? '#ffd23e' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, stamp ? stamp.rank : '·', jx, jy + 1, 26, stamp ? '#ffd23e' : '#5c6478', 'center', 800, 'Georgia, serif');
    text(ctx, d.name.replace(/^The /, '').split(' ')[0], jx, jy + 33, 13,
         stamp ? '#e8dfc8' : '#5c6478', 'center', 700);
  });
  const achNames = ACHIEVEMENTS.filter(a => state.achievements.includes(a[0])).map(a => a[1]);
  text(ctx, `★ Achievements ${state.achievements.length}/${ACHIEVEMENTS.length}` +
            (achNames.length ? ' — ' + achNames.join(' · ') : ''),
       cx, 598, 14.5, '#ffe9a8', 'center', 700);
  ctx.fillStyle = '#1f7a6d'; rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 14); ctx.fill();
  ctx.strokeStyle = '#7fe8d8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'PLAY AGAIN  (Space)', cx, AGAIN_BTN.y + 32, 26, '#ffffff', 'center', 800);
}
