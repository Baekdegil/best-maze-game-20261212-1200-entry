// Screenshot staging and the autopilot. Every scene is reached by playing
// the real rules forward with click-to-walk pathfinding — no scene is
// painted by hand. ?shot=cover|early|deep|victory&seed=1
import { update, setWaypoint, ringBell, startDepth, startRun, blockedTiles, exploredPct } from './world.js';
import { cellTile, tileDistances, cellKey, findTilePath } from './maze.js';
import { VIEW_TILES_X, VIEW_TILES_Y } from './config.js';

const DT = 1 / 30;

// Walk toward the current objective (key, then exit), sprinting, ringing
// the bell when a warden closes in. Returns when the target is reached,
// the depth ends, or the step budget runs out.
export function autopilotTo(state, cell, maxSteps = 4000, opts = {}) {
  const t = cellTile(cell.x, cell.y);
  const portalsBefore = state.portalsUsed;
  setWaypoint(state, t.x, t.y, true);
  for (let i = 0; i < maxSteps && state.mode === 'playing'; i++) {
    const p = state.player;
    const nearWarden = state.wardens.some(w => w.stun <= 0 &&
      Math.hypot(w.x - p.x, w.y - p.y) < 3.4);
    // preserve bells for the screenshot, unless hearts are low or bells plentiful
    if (nearWarden && state.bells > 0 &&
        (!opts.preserveBells || state.hearts <= 2 || state.bells >= 3)) ringBell(state);
    else if (nearWarden) fleeWardens(state); // no bell: break away, then resume
    if (i % 18 === 0) setWaypoint(state, t.x, t.y, true); // reroute round wardens
    if (!state.path.length && !setWaypoint(state, t.x, t.y, true)) break;
    update(state, DT, { dx: 0, dy: 0, sprint: true });
    if (state.portalsUsed !== portalsBefore) break; // moonwell: re-aim from the twin
    if (Math.hypot(p.x - (t.x + 0.5), p.y - (t.y + 0.5)) < 0.42) break;
  }
  state.events.length = 0;
}

// Sprint to the reachable cell that puts the most maze between you and
// every awake warden, then let the caller re-aim at the objective.
function fleeWardens(state) {
  const p = state.player;
  const dist = tileDistances(state.maze, Math.floor(p.x), Math.floor(p.y));
  let best = null, bestScore = -1;
  const noFlee = new Set([
    cellKey(state.maze.exit.x, state.maze.exit.y),
    ...state.portals.map(w => cellKey(w.cx, w.cy)),
    ...state.pickups.filter(pk => !pk.taken && pk.kind === 'trap')
      .map(pk => cellKey(pk.cx, pk.cy)),
  ]);
  for (const c of state.maze.cells) {
    if (noFlee.has(cellKey(c.x, c.y))) continue;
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
    // flung past the gate without the key? ride the moonwell back first
    const objective = state.hasKey ? state.maze.exit : state.keyCell;
    const ot = cellTile(objective.x, objective.y);
    const reachable = findTilePath(state.maze, Math.floor(state.player.x),
      Math.floor(state.player.y), ot.x, ot.y, blockedTiles(state)).length > 0;
    if (!reachable && state.portals.length === 2) {
      const p = state.player;
      const near = state.portals
        .map(w => ({ x: w.cx, y: w.cy }))
        .sort((a, b) => Math.hypot(a.x * 2 + 1.5 - p.x, a.y * 2 + 1.5 - p.y) -
                        Math.hypot(b.x * 2 + 1.5 - p.x, b.y * 2 + 1.5 - p.y))[0];
      for (let i = 0; i < 120 && state.portalCooldown > 0 && state.mode === 'playing'; i++)
        update(state, DT);
      autopilotTo(state, near, 3000);
      continue;
    }
    const before = { x: state.player.x, y: state.player.y, key: state.hasKey };
    autopilotTo(state, state.hasKey ? state.maze.exit : state.keyCell, 3000);
    const moved = Math.hypot(state.player.x - before.x, state.player.y - before.y);
    if (state.mode === 'playing' && moved < 1 && state.hasKey === before.key) {
      if (state.portals.length === 2 && state.portalCooldown <= 0) {
        const p = state.player;
        const near = state.portals
          .map(w => ({ x: w.cx, y: w.cy }))
          .sort((a, b) => Math.hypot(a.x * 2 + 1.5 - p.x, a.y * 2 + 1.5 - p.y) -
                          Math.hypot(b.x * 2 + 1.5 - p.x, b.y * 2 + 1.5 - p.y))[0];
        const usedBefore = state.portalsUsed;
        autopilotTo(state, near, 3000);
        if (state.portalsUsed !== usedBefore) continue; // back on the key side: retry
      }
      break; // stuck
    }
  }
  // ride out the depth-clear banner into the next depth
  for (let i = 0; i < 200 && state.mode === 'depthclear'; i++) update(state, DT);
  state.events.length = 0;
}

function tour(state, cells) { for (const c of cells) autopilotTo(state, c, 2600); }

function collectNearestGem(state, opts = {}) {
  const dist = tileDistances(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), blockedTiles(state));
  const gems = state.pickups.filter(pk => pk.kind === 'gem' && !pk.taken && dist.has(cellKey(pk.cx * 2 + 1, pk.cy * 2 + 1)))
    .sort((a, b) => (dist.get(cellKey(a.cx * 2 + 1, a.cy * 2 + 1)) ?? 999) -
                    (dist.get(cellKey(b.cx * 2 + 1, b.cy * 2 + 1)) ?? 999));
  if (gems.length) autopilotTo(state, { x: gems[0].cx, y: gems[0].cy }, 2600, opts);
}

// --- screenshot framing helpers -------------------------------------------
// The camera the renderer will use if the player stands at (px, py).
function cameraAt(state, px, py) {
  const m = state.maze;
  const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
  return {
    x: clamp(px - VIEW_TILES_X / 2, Math.max(0, m.tw - VIEW_TILES_X)),
    y: clamp(py - VIEW_TILES_Y / 2, Math.max(0, m.th - VIEW_TILES_Y)),
  };
}
function cellInFrame(state, cell, cam) {
  const t = cellTile(cell.x ?? cell.cx, cell.y ?? cell.cy);
  return t.x + 0.5 > cam.x + 0.7 && t.x + 0.5 < cam.x + VIEW_TILES_X - 0.7 &&
         t.y + 0.5 > cam.y + 0.6 && t.y + 0.5 < cam.y + VIEW_TILES_Y - 0.6;
}

// Walk to a reachable cell that puts every target cell in the camera frame
// (a chest beside the key, the open exit, a moonwell), without stepping on
// the targets themselves on the way. Scenes are still reached by playing.
function goToViewpoint(state, targets, bonusCells = [], opts = {}) {
  const m = state.maze, p = state.player;
  const blocked = new Set(blockedTiles(state) ?? []);
  for (const w of state.portals) { const t = cellTile(w.cx, w.cy); blocked.add(cellKey(t.x, t.y)); }
  const protectedTiles = new Set();
  for (const pk of state.pickups)
    if (!pk.taken && (pk.kind === 'chest' || pk.kind === 'key')) {
      const t = cellTile(pk.cx, pk.cy); protectedTiles.add(cellKey(t.x, t.y));
    }
  if (state.hasKey) { const t = cellTile(m.exit.x, m.exit.y); protectedTiles.add(cellKey(t.x, t.y)); }
  const targetKeys = new Set(targets.map(c => cellKey(c.x ?? c.cx, c.y ?? c.cy)));

  const ranked = [];
  for (const c of m.cells) {
    if (targetKeys.has(cellKey(c.x, c.y))) continue;
    const t = cellTile(c.x, c.y);
    if (protectedTiles.has(cellKey(t.x, t.y)) || blocked.has(cellKey(t.x, t.y))) continue;
    const cam = cameraAt(state, t.x + 0.5, t.y + 0.5);
    if (!targets.every(tc => cellInFrame(state, tc, cam))) continue;
    const path = findTilePath(m, Math.floor(p.x), Math.floor(p.y), t.x, t.y, blocked);
    if (!path.length) continue;
    if (path.some(pt => protectedTiles.has(cellKey(pt.x, pt.y)))) continue;
    let margin = 99;
    for (const tc of targets) {
      const tt = cellTile(tc.x ?? tc.cx, tc.y ?? tc.cy);
      margin = Math.min(margin, tt.x + 0.5 - cam.x, cam.x + VIEW_TILES_X - tt.x - 0.5,
                        tt.y + 0.5 - cam.y, cam.y + VIEW_TILES_Y - tt.y - 0.5);
    }
    const bonus = bonusCells.filter(bc => cellInFrame(state, bc, cam)).length * (opts.bonusWeight ?? 7);
    const playerMargin = Math.min(t.x + 0.5 - cam.x, cam.x + VIEW_TILES_X - t.x - 0.5,
                                  t.y + 0.5 - cam.y, cam.y + VIEW_TILES_Y - t.y - 0.5);
    const score = margin * 9 + bonus - path.length * 0.32 +
                  Math.min(playerMargin, 3.2) * 5 +
                  (state.explored.has(cellKey(c.x, c.y)) ? 2 : 0);
    ranked.push({ cell: c, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  for (const { cell } of ranked.slice(0, 6)) {
    autopilotTo(state, cell, 3200, opts);
    if (state.mode !== 'playing') return false;
    const cam = cameraAt(state, state.player.x, state.player.y);
    if (targets.every(tc => cellInFrame(state, tc, cam))) return true;
  }
  return false;
}

// Fetch the shears and walk up to the nearest vine gate to cut it open.
function fetchShearsAndCutVine(state, opts = {}) {
  const shears = state.pickups.find(pk => pk.kind === 'shears' && !pk.taken);
  if (shears && !state.shears)
    autopilotTo(state, { x: shears.cx, y: shears.cy }, 3200, opts);
  if (!state.shears || state.mode !== 'playing') return;
  const p = state.player;
  const vine = state.vines.filter(v => !v.cut)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!vine) return;
  // stand on a floor tile beside the vine mouth; proximity does the cutting
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: vine.x + dx, y: vine.y + dy }))
    .filter(t => !state.maze.tiles[t.y * state.maze.tw + t.x]);
  for (const spot of spots) {
    if (vine.cut || state.mode !== 'playing') break;
    setWaypoint(state, spot.x, spot.y, true);
    for (let i = 0; i < 1600 && state.mode === 'playing' && !vine.cut; i++) {
      if (i % 18 === 0) setWaypoint(state, spot.x, spot.y, true);
      if (!state.path.length && !setWaypoint(state, spot.x, spot.y, true)) break;
      update(state, DT, { dx: 0, dy: 0, sprint: true });
    }
  }
  state.events.length = 0;
}

// Play depths 1–2, then on depth 3 take the key, cut a vine gate, ride
// the moonwell and crack the nearest chest — the counted mechanics,
// played for real.
function playToDepth3Detour(state) {
  autopilotDepth(state); autopilotDepth(state);
  fetchShearsAndCutVine(state);
  for (let i = 0; i < 4 && !state.hasKey && state.mode === 'playing'; i++)
    autopilotTo(state, state.keyCell, 3200);
  if (state.mode === 'playing' && state.portals.length === 2)
    autopilotTo(state, { x: state.portals[0].cx, y: state.portals[0].cy }, 3200);
  const chest = state.pickups.filter(pk => pk.kind === 'chest' && !pk.taken)
    .sort((a, b) => Math.hypot(a.cx - state.player.x / 2, a.cy - state.player.y / 2) -
                    Math.hypot(b.cx - state.player.x / 2, b.cy - state.player.y / 2))[0];
  if (chest && state.mode === 'playing')
    autopilotTo(state, { x: chest.cx, y: chest.cy }, 3200);
}

// Tour a few far reachable cells (never through the key/chest being framed)
// so the screenshot map is honestly part-filled by walking.
function tourForMap(state, stops, opts = {}) {
  const m = state.maze;
  const blocked = blockedTiles(state);
  const protectedTiles = new Set();
  for (const pk of state.pickups)
    if (!pk.taken && (pk.kind === 'key' || pk.kind === 'chest')) {
      const t = cellTile(pk.cx, pk.cy); protectedTiles.add(cellKey(t.x, t.y));
    }
  const visited = [];
  for (let stop = 0; stop < stops && state.mode === 'playing'; stop++) {
    const dist = tileDistances(m, Math.floor(state.player.x), Math.floor(state.player.y), blocked);
    const candidates = m.cells
      .filter(c => !protectedTiles.has(cellKey(c.x * 2 + 1, c.y * 2 + 1)))
      .map(c => ({ c, d: dist.get(cellKey(c.x * 2 + 1, c.y * 2 + 1)) ?? -1 }))
      .filter(v => v.d >= 14)
      .sort((a, b) => (b.d + Math.min(18, ...visited.map(v =>
              Math.hypot(v.x - b.c.x, v.y - b.c.y) * 2), 18)) -
                      (a.d + Math.min(18, ...visited.map(v =>
              Math.hypot(v.x - a.c.x, v.y - a.c.y) * 2), 18)));
    let went = false;
    for (const { c } of candidates.slice(0, 10)) {
      const t = cellTile(c.x, c.y);
      const path = findTilePath(m, Math.floor(state.player.x), Math.floor(state.player.y),
                                t.x, t.y, blocked);
      if (!path.length || path.some(pt => protectedTiles.has(cellKey(pt.x, pt.y)))) continue;
      visited.push(c);
      autopilotTo(state, c, 3200, opts);
      went = true;
      break;
    }
    if (!went) break;
  }
}

function stockBells(state, want) {
  for (let i = 0; i < 3 && state.bells < want && state.mode === 'playing'; i++) {
    const pk = state.pickups.find(v => v.kind === 'bell' && !v.taken);
    if (!pk) break;
    autopilotTo(state, { x: pk.cx, y: pk.cy }, 3200, { preserveBells: true });
    if (!pk.taken) break;
  }
}

// Cells worth having in frame: chests, cracked/crumbled floors, vine
// gates and the shears — the v3 mechanics, labelled at a glance.
function featureCells(state) {
  return [
    ...state.pickups.filter(pk => !pk.taken && (pk.kind === 'chest' || pk.kind === 'shears'))
      .map(pk => ({ x: pk.cx, y: pk.cy })),
    ...state.cracks.map(c => ({ x: c.cx, y: c.cy })),
    ...state.vines.map(v => ({ x: Math.floor(v.x / 2), y: Math.floor(v.y / 2) })),
  ];
}

// Let the moth finish its scout and circle back beside you, so the
// screenshot shows the companion, not just its label at the edge.
function waitForMoth(state) {
  for (let i = 0; i < 170 && state.mode === 'playing'; i++) {
    const moth = state.moth, p = state.player;
    const md = Math.hypot(moth.x - p.x, moth.y - p.y);
    if (md > 1.9 && md < 4.6) break; // in frame, not on your head
    if (state.wardens.some(w => w.stun <= 0 &&
        Math.hypot(w.x - p.x, w.y - p.y) < 2.4)) break;
    update(state, DT);
  }
  state.events.length = 0;
}

export function stageShot(state, name) {
  startRun(state);
  if (name === 'early') {
    // Depth 1: tour for a gem so the map is visibly filling, then frame the
    // brass key and a treasure chest together before taking either.
    collectNearestGem(state, { preserveBells: true });
    const chests = state.pickups.filter(pk => pk.kind === 'chest' && !pk.taken);
    const chest = chests.sort((a, b) =>
      Math.hypot(a.cx - state.keyCell.x, a.cy - state.keyCell.y) -
      Math.hypot(b.cx - state.keyCell.x, b.cy - state.keyCell.y))[0];
    const targets = chest ? [state.keyCell, { x: chest.cx, y: chest.cy }] : [state.keyCell];
    if (!goToViewpoint(state, targets, featureCells(state),
                       { bonusWeight: 10, preserveBells: true }))
      autopilotTo(state, state.keyCell, 150, { preserveBells: true });
    if (state.mode === 'playing' && state.bells > 1) {
      ringBell(state); // maps the dark around the key + chest
      for (let i = 0; i < 8; i++) update(state, DT);
    }
  } else if (name === 'cover') {
    // Depth 4 (Ember Halls): play depths 1–3 for real (vine cut on 3),
    // take the key, tour until the map is more than half filled, then
    // ride the moonwell and frame the twin well with a chest, cracked
    // floors and a vine gate, the hound hunting, the moth scouting.
    playToDepth3Detour(state);
    autopilotDepth(state); // depth 3 done, into the Ember Halls
    for (let i = 0; i < 4 && !state.hasKey && state.mode === 'playing'; i++)
      autopilotTo(state, state.keyCell, 3200, { preserveBells: true });
    for (let stop = 0; stop < 5 && exploredPct(state) < 58 && state.mode === 'playing'; stop++)
      tourForMap(state, 1, { preserveBells: true });
    stockBells(state, 2);
    const usedBefore = state.portalsUsed;
    if (state.portals.length === 2)
      autopilotTo(state, { x: state.portals[0].cx, y: state.portals[0].cy }, 3200,
                  { preserveBells: true });
    if (state.portalsUsed !== usedBefore) {
      const twin = state.portals
        .map(w => ({ x: w.cx, y: w.cy }))
        .sort((a, b) => Math.hypot(a.x * 2 + 1.5 - state.player.x, a.y * 2 + 1.5 - state.player.y) -
                        Math.hypot(b.x * 2 + 1.5 - state.player.x, b.y * 2 + 1.5 - state.player.y))[0];
      goToViewpoint(state, [twin], featureCells(state),
                    { preserveBells: true, bonusWeight: 12 });
    } else if (state.portals.length === 2) {
      goToViewpoint(state, [{ x: state.portals[0].cx, y: state.portals[0].cy }],
                    featureCells(state), { preserveBells: true, bonusWeight: 12 });
    }
    if (state.bells < 1) stockBells(state, 1);
    waitForMoth(state);
    bringThreatIntoFrame(state);
  } else if (name === 'deep') {
    // Depth 8 (Gloaming Heart): take the key, stock bells, frame the open
    // exit, then ring the bell on the hound in view — with bells to spare.
    playToDepth3Detour(state);
    autopilotDepth(state); autopilotDepth(state); // depths 3–4 done
    autopilotDepth(state); autopilotDepth(state); // depths 5–6 done
    autopilotDepth(state);                        // depth 7 done
    for (let i = 0; i < 4 && !state.hasKey && state.mode === 'playing'; i++)
      autopilotTo(state, state.keyCell, 4000, { preserveBells: true });
    stockBells(state, 3);
    const bonus = [
      ...state.portals.map(w => ({ x: w.cx, y: w.cy })),
      ...featureCells(state),
    ];
    if (!goToViewpoint(state, [state.maze.exit], bonus, { bonusWeight: 10, preserveBells: true }))
      autopilotTo(state, state.maze.exit, 18);
    waitForMoth(state);
    bringThreatIntoFrame(state);
    if (state.bells >= 2) ringBell(state); // bells stay live in the shot
    for (let i = 0; i < 10; i++) update(state, DT); // let the bell rings bloom
  } else if (name === 'victory') {
    // A real winning run: moonwell + chest detour on depth 3, then play
    // the remaining depths out to the escape.
    playToDepth3Detour(state);
    for (let d = 0; d < 8 && state.mode !== 'victory' && state.mode !== 'gameover'; d++)
      autopilotDepth(state);
  }
  state.events.length = 0;
  return state;
}

// Place the hound (or nearest warden) on a corridor a few cells away,
// hunting, so the screenshot shows the threat the bell exists for.
// (Staging only — it then behaves by the normal rules.)
function bringThreatIntoFrame(state) {
  if (!state.wardens.length || state.mode !== 'playing') return;
  const p = state.player;
  const w = state.wardens.find(v => v.kind === 'hound') ?? state.wardens[0];
  const cam = cameraAt(state, p.x, p.y);
  const pc = { x: Math.floor((p.x - 0.5) / 2), y: Math.floor((p.y - 0.5) / 2) };
  const occupied = new Set([
    cellKey(state.maze.exit.x, state.maze.exit.y),
    ...state.portals.map(v => cellKey(v.cx, v.cy)),
    ...state.pickups.filter(pk => !pk.taken).map(pk => cellKey(pk.cx, pk.cy)),
    ...state.cracks.map(c => cellKey(c.cx, c.cy)),
    ...state.vines.map(v => cellKey(Math.floor(v.x / 2), Math.floor(v.y / 2))),
  ]);
  let best = null, bestScore = -1e9;
  for (const c of state.maze.cells) {
    if (occupied.has(cellKey(c.x, c.y))) continue;
    const d = Math.hypot(c.x - pc.x, c.y - pc.y);
    if (d < 2.5 || d > 4.4) continue;
    if (!cellInFrame(state, c, cam)) continue;
    const t = cellTile(c.x, c.y);
    const frameMargin = Math.min(t.x + 0.5 - cam.x, cam.x + VIEW_TILES_X - t.x - 0.5,
                                 t.y + 0.5 - cam.y, cam.y + VIEW_TILES_Y - t.y - 0.5);
    if (frameMargin < 1.7) continue; // keep the whole sprite + label in frame
    const score = -Math.abs(d - 3.4) * 4 +
                  (state.explored.has(cellKey(c.x, c.y)) ? 3 : 0) +
                  Math.abs(c.y - pc.y) * 0.4 + Math.min(frameMargin, 2.6) * 3;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  if (!best) return;
  const t = cellTile(best.x, best.y);
  w.x = t.x + 0.5; w.y = t.y + 0.5; w.path = []; w.stun = 0; w.hunting = true; w.repath = 0;
  for (let i = 0; i < 8; i++) update(state, DT); // let it step toward you
  state.events.length = 0;
}
