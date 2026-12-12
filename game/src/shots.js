// Screenshot staging and the autopilot. Every scene is reached by playing
// the real rules forward with click-to-walk pathfinding — no scene is
// painted by hand. ?shot=cover|early|deep|victory&seed=1
import { update, setWaypoint, ringBell, startDepth, startRun } from './world.js';
import { cellTile, tileDistances, cellKey } from './maze.js';

const DT = 1 / 30;

// Walk toward the current objective (key, then exit), sprinting, ringing
// the bell when a warden closes in. Returns when the target is reached,
// the depth ends, or the step budget runs out.
export function autopilotTo(state, cell, maxSteps = 4000) {
  const t = cellTile(cell.x, cell.y);
  setWaypoint(state, t.x, t.y, true);
  for (let i = 0; i < maxSteps && state.mode === 'playing'; i++) {
    const p = state.player;
    const nearWarden = state.wardens.some(w => w.stun <= 0 &&
      Math.hypot(w.x - p.x, w.y - p.y) < 3.4);
    if (nearWarden && state.bells > 0) ringBell(state);
    else if (nearWarden) fleeWardens(state); // no bell: break away, then resume
    if (i % 18 === 0) setWaypoint(state, t.x, t.y, true); // reroute round wardens
    if (!state.path.length && !setWaypoint(state, t.x, t.y, true)) break;
    update(state, DT, { dx: 0, dy: 0, sprint: true });
    if (Math.hypot(p.x - (t.x + 0.5), p.y - (t.y + 0.5)) < 0.7) break;
  }
  state.events.length = 0;
}

// Sprint to the reachable cell that puts the most maze between you and
// every awake warden, then let the caller re-aim at the objective.
function fleeWardens(state) {
  const p = state.player;
  const dist = tileDistances(state.maze, Math.floor(p.x), Math.floor(p.y));
  let best = null, bestScore = -1;
  for (const c of state.maze.cells) {
    const t = cellTile(c.x, c.y);
    const d = dist.get(cellKey(t.x, t.y)) ?? 999;
    if (d < 6 || d > 22) continue;
    const wDist = Math.min(...state.wardens.filter(w => w.stun <= 0)
      .map(w => Math.hypot(w.x - (t.x + 0.5), w.y - (t.y + 0.5))), 99);
    const score = wDist - d * 0.35;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best) return;
  setWaypoint(state, best.x, best.y);
  for (let i = 0; i < 300 && state.mode === 'playing' && state.path.length; i++) {
    update(state, DT, { dx: 0, dy: 0, sprint: true });
    if (state.wardens.every(w => w.stun > 0 || Math.hypot(w.x - p.x, w.y - p.y) > 7)) break;
  }
  state.events.length = 0;
}

export function autopilotDepth(state) {
  const startDepth = state.depth;
  for (let attempt = 0; attempt < 16 && state.mode === 'playing' && state.depth === startDepth; attempt++) {
    const before = { x: state.player.x, y: state.player.y, key: state.hasKey };
    autopilotTo(state, state.hasKey ? state.maze.exit : state.keyCell, 3000);
    const moved = Math.hypot(state.player.x - before.x, state.player.y - before.y);
    if (state.mode === 'playing' && moved < 1 && state.hasKey === before.key) break; // stuck
  }
  // ride out the depth-clear banner into the next depth
  for (let i = 0; i < 200 && state.mode === 'depthclear'; i++) update(state, DT);
  state.events.length = 0;
}

function tour(state, cells) { for (const c of cells) autopilotTo(state, c, 2600); }

function collectNearestGem(state) {
  const gateBlock = state.gate.open ? null : new Set([cellKey(state.gate.x, state.gate.y)]);
  const dist = tileDistances(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), gateBlock);
  const gems = state.pickups.filter(pk => pk.kind === 'gem' && !pk.taken && dist.has(cellKey(pk.cx * 2 + 1, pk.cy * 2 + 1)))
    .sort((a, b) => (dist.get(cellKey(a.cx * 2 + 1, a.cy * 2 + 1)) ?? 999) -
                    (dist.get(cellKey(b.cx * 2 + 1, b.cy * 2 + 1)) ?? 999));
  if (gems.length) autopilotTo(state, { x: gems[0].cx, y: gems[0].cy }, 2600);
}

export function stageShot(state, name) {
  startRun(state);
  if (name !== 'early') collectNearestGem(state);
  if (name === 'early') {
    // Depth 1, halfway to the key: the map is visibly part-filled.
    autopilotTo(state, state.keyCell, 150);
  } else if (name === 'cover') {
    // Depth 3 (Ember Halls): play depths 1–2 for real, then hunt the key
    // with a warden in frame.
    autopilotDepth(state); autopilotDepth(state);
    autopilotTo(state, state.keyCell, 1050); // partway: map still filling
    bringWardenIntoFrame(state);
  } else if (name === 'deep') {
    // Depth 5 (Gloaming Heart): tour to fill most of the map, take the key,
    // then ring the bell on a warden in view.
    for (let d = 0; d < 4; d++) autopilotDepth(state);
    const m = state.maze;
    while (state.bells < 2) { // stock up on bells first (exit still locked)
      const bell = state.pickups.find(pk => pk.kind === 'bell' && !pk.taken);
      if (!bell) break;
      autopilotTo(state, { x: bell.cx, y: bell.cy }, 3000);
      if (!bell.taken) break;
    }
    for (let i = 0; i < 4 && !state.hasKey && state.mode === 'playing'; i++) autopilotTo(state, state.keyCell, 4000);
    autopilotTo(state, m.exit, 18); // partway to the exit, gate story live
    bringWardenIntoFrame(state);
    if (state.bells > 0) ringBell(state);
    for (let i = 0; i < 10; i++) update(state, DT); // let the bell rings bloom
  } else if (name === 'victory') {
    for (let d = 0; d < 5 && state.mode !== 'victory'; d++) autopilotDepth(state);
  }
  state.events.length = 0;
  return state;
}

// Place the nearest warden on a corridor a few cells away, hunting, so the
// screenshot shows the threat the bell exists for. (Staging only — the
// warden then behaves by the normal rules.)
function bringWardenIntoFrame(state) {
  if (!state.wardens.length) return;
  const p = state.player;
  const w = state.wardens[0];
  const sol = state.maze.solution;
  const pc = { x: Math.floor((p.x - 0.5) / 2), y: Math.floor((p.y - 0.5) / 2) };
  let best = null, bestD = 1e9;
  for (const c of sol) {
    const d = Math.hypot(c.x - pc.x, c.y - pc.y) + Math.abs(c.y - pc.y) * 0.9;
    if (d > 2.2 && d < 5.2 && d < bestD) { best = c; bestD = d; }
  }
  const cell = best ?? sol[Math.floor(sol.length / 2)];
  const t = cellTile(cell.x, cell.y);
  w.x = t.x + 0.5; w.y = t.y + 0.5; w.path = []; w.stun = 0; w.hunting = true; w.repath = 0;
  for (let i = 0; i < 14; i++) update(state, DT); // let it step toward you
  state.events.length = 0;
}
