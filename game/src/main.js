// Lanterndeep boot and the one loop. No seed means the daily seed;
// ?seed=N replays the same eight mazes,
// ?shot=cover|early|deep|victory stages a screenshot scene by playing the
// real rules, ?test=1 plays a full scripted run and reports PASS/FAIL.
import { VIEW_W, VIEW_H, TILE, VIEW_X, VIEW_Y } from './config.js';
import { createRun, startRun, update, setWaypoint, ringBell } from './world.js';
import { createInput } from './input.js';
import { draw, buttonAt, cameraOf } from './render.js';
import { stageShot, autopilotDepth } from './shots.js';
import { ensureAudio, playEvent, footstep, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const now = new Date();
const dailySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
const seed = Number(params.get('seed') ?? dailySeed) || dailySeed;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const status = document.getElementById('status');

const state = createRun(seed);
const shot = params.get('shot');
if (shot) stageShot(state, shot);

let stepAcc = 0;
function drainEvents() {
  for (const e of state.events) playEvent(e);
  state.events.length = 0;
  status.textContent = `${state.objective}. Depth ${state.depth + 1} of 8, score ${state.score}.`;
}

const input = createInput(canvas, VIEW_W, VIEW_H,
  key => {
    ensureAudio();
    if (key === 'm') { status.textContent = toggleMute() ? 'Muted' : 'Sound on'; return; }
    if (state.mode === 'title' && (key === ' ' || key === 'enter')) startRun(state);
    else if ((state.mode === 'victory' || state.mode === 'gameover') && (key === ' ' || key === 'enter')) startRun(state);
    else if (key === 'p' && (state.mode === 'playing' || state.mode === 'paused'))
      state.mode = state.mode === 'playing' ? 'paused' : 'playing';
    else if (key === 'r' && state.mode !== 'title') startRun(state);
    else if (key === ' ' && state.mode === 'playing') ringBell(state);
    drainEvents();
  },
  (x, y) => {
    ensureAudio();
    const btn = buttonAt(state, x, y);
    if (btn === 'start' || btn === 'again') startRun(state);
    else if (btn === 'bell') ringBell(state);
    else if (state.mode === 'playing' &&
             x >= VIEW_X && x < VIEW_X + 840 && y >= VIEW_Y && y < VIEW_Y + 616) {
      const cam = cameraOf(state);
      const tx = Math.floor(cam.x + (x - VIEW_X) / TILE);
      const ty = Math.floor(cam.y + (y - VIEW_Y) / TILE);
      setWaypoint(state, tx, ty); // click a corridor and walk there
    }
    drainEvents();
  });

if (params.get('test')) {
  // A full scripted run through the real rules: all eight depths.
  startRun(state);
  const log = [];
  for (let d = 0; d < 8 && state.mode !== 'victory' && state.mode !== 'gameover'; d++) {
    autopilotDepth(state);
    log.push(`depth ${d + 1}: mode=${state.mode} score=${state.score} hearts=${state.hearts}`);
  }
  const pass = state.mode === 'victory';
  window.__test = { pass, mode: state.mode, score: state.score, steps: Math.floor(state.steps),
                    time: Math.round(state.totalTime), gems: state.gems, log };
  document.title = `Lanterndeep test ${pass ? 'PASS' : 'FAIL'} score=${state.score}`;
  status.textContent = window.__test.log.join('; ');
  console.log('TEST', JSON.stringify(window.__test));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    const dir = input.direction();
    update(state, dt, dir);
    if (state.player?.moving && state.mode === 'playing') {
      stepAcc += dt;
      if (stepAcc > (dir.sprint ? 0.24 : 0.34)) { stepAcc = 0; footstep(dir.sprint); }
    }
    drainEvents();
  }
  draw(ctx, state);
  requestAnimationFrame(frame);
}
draw(ctx, state);
requestAnimationFrame(frame);
window.__state = state;
