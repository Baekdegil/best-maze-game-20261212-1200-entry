// Drawing Lanterndeep: a lantern-lit maze viewport on the left, and on the
// right the map that fills as you explore, the compass to the key/exit and
// the objective. Big type throughout — every number reads at a glance.
import { VIEW_W, VIEW_H, TILE, VIEW_X, VIEW_Y, VIEW_TILES_X, VIEW_TILES_Y, DEPTHS } from './config.js';
import { exploredPct, fmtTime, playerCell } from './world.js';
import { cellKey, cellTile } from './maze.js';
import { hash2 } from './random.js';

export const PANEL_X = 888, PANEL_W = 368;
export const BELL_BTN = { x: PANEL_X + 20, y: 648, w: PANEL_W - 40, h: 52 };
export const START_BTN = { x: 264, y: 588, w: 360, h: 62 };
export const AGAIN_BTN = { x: 460, y: 612, w: 360, h: 62 };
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
  text(ctx, `DEPTH ${state.depth + 1} / 5 — ${DEPTHS[state.depth].name.toUpperCase()}`, 36, 68, 16, theme.accent, 'left', 700);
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
  for (let ty = ty0; ty <= Math.min(m.th - 1, ty0 + VIEW_TILES_Y + 1); ty++)
    for (let tx = tx0; tx <= Math.min(m.tw - 1, tx0 + VIEW_TILES_X + 1); tx++) {
      const x = sx(tx), y = sy(ty), wall = m.tiles[ty * m.tw + tx];
      if (wall) {
        ctx.fillStyle = theme.wall; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = theme.wallTop; ctx.fillRect(x + 3, y + 3, TILE - 6, 13);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + TILE - 9, TILE, 9);
        ctx.fillRect(x + ((tx + ty) % 2 ? 8 : 30), y + 24, 18, 3); // brick seam
        if (hash2(tx, ty, state.depth) < 0.16) { // moss / frost / ember flecks
          ctx.fillStyle = theme.accent; ctx.globalAlpha = 0.5;
          ctx.beginPath(); ctx.arc(x + 12 + hash2(tx, ty, 9) * 32, y + 30 + hash2(ty, tx, 4) * 18, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else {
        ctx.fillStyle = (tx + ty) % 2 ? theme.floorA : theme.floorB;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(255,230,180,0.20)'; // lantern-lit paving: corridors read as paths
        rr(ctx, x + 5, y + 5, TILE - 10, TILE - 10, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        if (hash2(tx, ty, 21) < 0.1) { // worn flagstone fleck
          ctx.fillStyle = theme.accent; ctx.globalAlpha = 0.35;
          ctx.beginPath(); ctx.arc(x + 14 + hash2(tx, ty, 3) * 28, y + 14 + hash2(ty, tx, 7) * 28, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      // lantern falloff: the far corners sink into gloom, never to black
      const dist = Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y);
      const dim = Math.max(0, Math.min(0.48, (dist - 5.2) / 11));
      if (dim > 0.01) { ctx.fillStyle = `rgba(4,4,12,${dim})`; ctx.fillRect(x, y, TILE, TILE); }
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

  drawExit(ctx, state, theme, sx, sy);
  drawGate(ctx, state, sx, sy);
  for (const pk of state.pickups) if (!pk.taken) drawPickup(ctx, state, pk, sx, sy);
  for (const w of state.wardens) drawWarden(ctx, state, w, sx(w.x), sy(w.y));
  drawPlayer(ctx, state, sx(p.x), sy(p.y));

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
  drawObjectiveArrow(ctx, state, cam);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.4)'; ctx.lineWidth = 2.5;
  rr(ctx, VIEW_X, VIEW_Y, 840, 616, 14); ctx.stroke();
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
  if (x < VIEW_X - 60 || x > VIEW_X + 900 || y < VIEW_Y - 60 || y > VIEW_Y + 680) return;
  if (pk.kind === 'key') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
    glow.addColorStop(0, 'rgba(255,210,62,0.65)'); glow.addColorStop(1, 'rgba(255,210,62,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 52, y - 52, 104, 104);
    drawKeyIcon(ctx, x, y, 24, '#ffd23e');
    labelPill(ctx, 'BRASS KEY', x, y - 34, '#ffd23e');
  } else if (pk.kind === 'gem') {
    ctx.fillStyle = '#7fe8ff';
    ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.lineTo(x + 13, y - 3); ctx.lineTo(x, y + 18);
    ctx.lineTo(x - 13, y - 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.lineTo(x + 7, y - 3); ctx.lineTo(x - 7, y - 3); ctx.closePath(); ctx.fill();
  } else if (pk.kind === 'oil') {
    ctx.fillStyle = '#ffb35c'; rr(ctx, x - 11, y - 8, 22, 26, 7); ctx.fill();
    ctx.fillStyle = '#8a5a14'; ctx.fillRect(x - 5, y - 17, 10, 10);
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y + 5, 6, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'OIL +14s', x, y - 30, '#ffb35c');
  } else if (pk.kind === 'bell') {
    ctx.fillStyle = '#e3b8ff';
    ctx.beginPath(); ctx.arc(x, y - 2, 15, Math.PI, 0); ctx.lineTo(x + 17, y + 12); ctx.lineTo(x - 17, y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a9e'; ctx.beginPath(); ctx.arc(x, y + 16, 5.5, 0, Math.PI * 2); ctx.fill();
    labelPill(ctx, 'BELL', x, y - 30, '#e3b8ff');
  } else if (pk.kind === 'heart') {
    drawHeart(ctx, x, y, 16, '#ff5e6c');
    labelPill(ctx, 'HEART', x, y - 32, '#ffb3ba');
  } else if (pk.kind === 'trap') {
    ctx.fillStyle = '#39404d'; rr(ctx, x - 24, y + 8, 48, 13, 4); ctx.fill();
    ctx.fillStyle = '#c7d2e0';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(x - 20 + i * 10, y + 10); ctx.lineTo(x - 15 + i * 10, y - 14);
      ctx.lineTo(x - 10 + i * 10, y + 10); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff6b5e'; ctx.beginPath(); ctx.arc(x - 15, y - 13, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, state, x, y) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 4 : Math.sin(state.time * 2) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + 24, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (p.invuln > 0 && Math.floor(state.time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#1f7a6d'; // teal cloak
  ctx.beginPath(); ctx.moveTo(x, y - 30 - bob);
  ctx.quadraticCurveTo(x + 21, y - 8 - bob, x + 17, y + 24);
  ctx.lineTo(x - 17, y + 24);
  ctx.quadraticCurveTo(x - 21, y - 8 - bob, x, y - 30 - bob); ctx.fill();
  ctx.fillStyle = '#ffd98a'; // hood trim
  ctx.beginPath(); ctx.arc(x, y - 17 - bob, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x + p.dirX * 3, y - 15 - bob, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.arc(x + p.dirX * 5 - 4, y - 16 - bob, 2.2, 0, Math.PI * 2);
  ctx.arc(x + p.dirX * 5 + 4, y - 16 - bob, 2.2, 0, Math.PI * 2); ctx.fill();
  // lantern held out toward the way you face
  const lx = x + p.dirX * 26, ly = y + 4 + p.dirY * 12 - bob;
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(x + p.dirX * 12, y - 2 - bob); ctx.lineTo(lx, ly - 9); ctx.stroke();
  ctx.fillStyle = '#3a2c14'; rr(ctx, lx - 8, ly - 10, 16, 21, 4); ctx.fill();
  ctx.fillStyle = '#ffd23e'; rr(ctx, lx - 5, ly - 6, 10, 13, 3); ctx.fill();
  ctx.globalAlpha = 1;
  labelPill(ctx, 'YOU', x, y - 48 - bob, '#7fe8d8');
}

function drawWarden(ctx, state, w, x, y) {
  if (x < VIEW_X - 70 || x > VIEW_X + 910 || y < VIEW_Y - 70 || y > VIEW_Y + 690) return;
  const bob = Math.abs(Math.sin(w.walkPhase)) * 3.5;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(x, y + 26, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2140'; // tall violet cloak
  ctx.beginPath(); ctx.moveTo(x, y - 38 - bob);
  ctx.quadraticCurveTo(x + 23, y - 10 - bob, x + 19, y + 26);
  ctx.lineTo(x - 19, y + 26);
  ctx.quadraticCurveTo(x - 23, y - 10 - bob, x, y - 38 - bob); ctx.fill();
  ctx.strokeStyle = '#8a6bb3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 15, y + 24); ctx.lineTo(x + 15, y + 24); ctx.stroke();
  ctx.fillStyle = '#e8e0d0'; // pale mask
  ctx.beginPath(); ctx.ellipse(x + w.dirX * 3, y - 22 - bob, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
  if (w.stun > 0) {
    ctx.strokeStyle = '#5c4a7a'; ctx.lineWidth = 2.6;
    for (const s of [-5, 5]) {
      ctx.beginPath();
      ctx.moveTo(x + s - 3.5, y - 27 - bob); ctx.lineTo(x + s + 3.5, y - 20 - bob);
      ctx.moveTo(x + s + 3.5, y - 27 - bob); ctx.lineTo(x + s - 3.5, y - 20 - bob); ctx.stroke();
    }
    labelPill(ctx, '✦ STUNNED ✦', x, y - 54 - bob, '#e3b8ff');
  } else {
    ctx.fillStyle = '#ff3b30'; // hunting eyes
    ctx.beginPath(); ctx.arc(x + w.dirX * 4 - 4.5, y - 24 - bob, 2.8, 0, Math.PI * 2);
    ctx.arc(x + w.dirX * 4 + 4.5, y - 24 - bob, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5c4a7a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + w.dirX * 4, y - 12 - bob, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    if (w.hunting) labelPill(ctx, 'WARDEN!', x, y - 54 - bob, '#ff6b5e', '#2a0d0a');
  }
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
  text(ctx, state.hasKey ? 'to the golden exit' : 'the gate and exit need it',
       PANEL_X + 96, VIEW_Y + 97, 15, '#cbbf9e', 'left', 600);

  text(ctx, 'MAP — FILLS AS YOU GO', cx, VIEW_Y + 138, 18, theme.accent, 'center', 800);
  drawMinimap(ctx, state, theme);
  const pct = exploredPct(state);
  text(ctx, `Explored ${pct}%`, PANEL_X + 24, 528, 19, '#ffffff', 'left', 800);
  text(ctx, `${state.explored.size} / ${state.maze.cols * state.maze.rows} cells`, PANEL_X + PANEL_W - 24, 528, 16, '#cbbf9e', 'right', 600);
  ctx.fillStyle = '#141a24'; rr(ctx, PANEL_X + 24, 542, PANEL_W - 48, 12, 6); ctx.fill();
  ctx.fillStyle = theme.accent; rr(ctx, PANEL_X + 24, 542, (PANEL_W - 48) * pct / 100, 12, 6); ctx.fill();

  // legend
  const legend = [
    ['★', '#ffd23e', 'EXIT'], ['⚿', '#ffd23e', 'key'], ['▦', '#ffb35c', 'gate'],
    ['●', '#ff6b5e', 'warden'], ['◆', '#7fe8ff', 'gem +150'], ['●', '#7fe8d8', 'you'],
  ];
  legend.forEach(([glyph, colour, name], i) => {
    const x = PANEL_X + 30 + (i % 3) * 118, y = 580 + Math.floor(i / 3) * 29;
    text(ctx, glyph, x, y, 19, colour, 'left', 800);
    text(ctx, name, x + 24, y, 15.5, '#e8dfc8', 'left', 600);
  });
  // stamina + bell button
  text(ctx, 'SPRINT', PANEL_X + 24, 632, 13, '#b9ac8d', 'left', 800);
  ctx.fillStyle = '#141a24'; rr(ctx, PANEL_X + 92, 626, 150, 11, 5); ctx.fill();
  ctx.fillStyle = '#7fe8d8'; rr(ctx, PANEL_X + 92, 626, 150 * state.stamina, 11, 5); ctx.fill();
  text(ctx, `gems ◆ ${state.gems}`, PANEL_X + PANEL_W - 24, 632, 16, '#7fe8ff', 'right', 700);
  const canRing = state.mode === 'playing' && state.bells > 0;
  ctx.fillStyle = canRing ? '#5d4680' : '#332b40'; rr(ctx, BELL_BTN.x, BELL_BTN.y, BELL_BTN.w, BELL_BTN.h, 12); ctx.fill();
  ctx.strokeStyle = canRing ? '#e3b8ff' : '#554a66'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `RING THE BELL  (Space)   × ${state.bells}`, cx, BELL_BTN.y + 19, 20,
       canRing ? '#ffffff' : '#9a8fae', 'center', 800);
  text(ctx, 'stuns wardens · maps the dark around you', cx, BELL_BTN.y + 40, 14.5, '#cbbf9e', 'center', 600);
}

function drawMinimap(ctx, state, theme) {
  const m = state.maze;
  const areaX = PANEL_X + 24, areaY = VIEW_Y + 156, areaW = PANEL_W - 48, areaH = 246;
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
    else if (pk.kind === 'gem') mark(pk.cx, pk.cy, (x, y) => {
      ctx.fillStyle = '#7fe8ff'; ctx.beginPath();
      ctx.moveTo(x, y - cell * 0.34); ctx.lineTo(x + cell * 0.26, y); ctx.lineTo(x, y + cell * 0.34);
      ctx.lineTo(x - cell * 0.26, y); ctx.closePath(); ctx.fill();
    });
  }
  for (const w of state.wardens) {
    const wc = { x: Math.floor((w.x - 0.5) / 2), y: Math.floor((w.y - 0.5) / 2) };
    if (!state.explored.has(cellKey(wc.x, wc.y))) continue;
    mark(wc.x, wc.y, (x, y) => {
      ctx.fillStyle = w.stun > 0 ? '#e3b8ff' : '#ff6b5e';
      ctx.beginPath(); ctx.arc(x, y, Math.max(4, cell * 0.3), 0, Math.PI * 2); ctx.fill();
    });
  }
  // the exit is always marked — finding the way to it is the game
  mark(m.exit.x, m.exit.y, (x, y) => {
    ctx.fillStyle = '#ffd23e'; ctx.font = `800 ${Math.max(17, cell * 1.05)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', x, y + 1);
  });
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
  text(ctx, 'Five mazes down. One lantern. The wardens are listening.', cx, VIEW_Y + 146, 23, '#ffffff', 'center', 600);
  ctx.fillStyle = 'rgba(10,12,20,0.88)'; rr(ctx, cx - 330, VIEW_Y + 182, 660, 252, 16); ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();
  const lines = [
    ['Find the BRASS KEY, open the GATE, reach the golden EXIT ★', '#ffe9b0'],
    ['Your MAP fills in as you walk — explored cells pay score', '#ffffff'],
    ['The lantern oil is your clock: grab OIL flasks for +14s', '#ffffff'],
    ['Ring the BELL (Space) to stun wardens and map the dark', '#e3b8ff'],
    ['Gems +150 · time bonus per depth · hearts refill below', '#7fe8ff'],
    ['WASD / arrows or click a corridor · Shift sprints', '#cbbf9e'],
  ];
  lines.forEach(([s, c], i) => text(ctx, s, cx, VIEW_Y + 222 + i * 38, 21, c, 'center', i === 0 ? 800 : 600));
  ctx.fillStyle = '#1f7a6d'; rr(ctx, START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h, 14); ctx.fill();
  ctx.strokeStyle = '#7fe8d8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'START THE RUN  (Space)', cx, START_BTN.y + 32, 26, '#ffffff', 'center', 800);
}

function drawDepthClear(ctx, state, theme) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)'; ctx.fillRect(VIEW_X, VIEW_Y, 840, 616);
  const cx = VIEW_X + 420;
  text(ctx, `DEPTH ${state.depth + 1} CLEARED!`, cx, VIEW_Y + 250, 58, '#ffd23e', 'center', 800, 'Georgia, serif');
  text(ctx, `${DEPTHS[state.depth].name}  ·  time bonus +${(state.clearBonus ?? 0).toLocaleString('en-GB')}`,
       cx, VIEW_Y + 308, 24, '#ffffff', 'center', 700);
  text(ctx, `Next: Depth ${state.depth + 2} — ${DEPTHS[state.depth + 1].name} (bigger, more wardens)`,
       cx, VIEW_Y + 348, 21, theme.accent, 'center', 600);
}

function drawEnd(ctx, state, theme) {
  ctx.fillStyle = 'rgba(6,8,14,0.84)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2, won = state.mode === 'victory';
  text(ctx, won ? 'YOU ESCAPED THE DEEP!' : 'THE LANTERN DIES', cx, 128, 62,
       won ? '#ffd23e' : '#ff7a66', 'center', 800, 'Georgia, serif');
  text(ctx, state.endReason, cx, 178, 23, '#ffffff', 'center', 600);
  ctx.fillStyle = 'rgba(10,12,20,0.9)'; rr(ctx, cx - 360, 216, 720, 356, 18); ctx.fill();
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();
  const rows = [
    ['Depths cleared', won ? '5 / 5' : `${state.depth} / 5`],
    ['Run time', fmtTime(state.totalTime)],
    ['Steps taken', String(Math.floor(state.steps))],
    ['Gems pocketed', String(state.gems)],
    ['Keys found', String(state.keysFound)],
    ['Wardens stunned', String(state.wardensStunned)],
    ['Hearts left', String(Math.max(0, state.hearts))],
  ];
  rows.forEach(([k, v], i) => {
    const y = 262 + i * 40;
    text(ctx, k, cx - 300, y, 22, '#cbbf9e', 'left', 600);
    text(ctx, v, cx + 300, y, 24, '#ffffff', 'right', 800);
  });
  ctx.strokeStyle = 'rgba(255,217,138,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 300, 522); ctx.lineTo(cx + 300, 522); ctx.stroke();
  text(ctx, 'FINAL SCORE', cx - 300, 546, 22, '#ffd98a', 'left', 800);
  text(ctx, state.score.toLocaleString('en-GB'), cx + 300, 546, 34, '#ffd23e', 'right', 800);
  ctx.fillStyle = '#1f7a6d'; rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 14); ctx.fill();
  ctx.strokeStyle = '#7fe8d8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'PLAY AGAIN  (Space)', cx, AGAIN_BTN.y + 32, 26, '#ffffff', 'center', 800);
}
