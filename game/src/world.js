// Lanterndeep rules: a timed run down eight mazes. Pure logic, no DOM —
// the browser loop, the screenshot staging and the node checks all drive
// this same update(). Find the brass key, open the gate, reach the golden
// exit before the lantern oil (the clock) runs out. Wardens patrol and
// hunt — from depth 3 one of them is a faster hound; the bell stuns them
// and maps the dark around you. Moonwell portals (depth 2+) fling you
// across the maze, treasure chests pay out in dead ends, your lantern
// moth scouts ahead and maps what it passes, cracked floors crumble
// behind you, vine gates want the shears, and every depth has a par time
// feeding the S/A/B/C run rank, the expedition journal and achievements.
import { DEPTHS, PLAYER_SPEED, SPRINT_SPEED, WARDEN_SPEED, HOUND_SPEED_BONUS,
         HOUND_HUNT_RADIUS, WARDEN_HUNT_RADIUS, OIL_SECONDS, GEM_SCORE,
         KEY_SCORE, CHEST_SCORE, CHEST_OIL_SECONDS, PORTAL_COOLDOWN,
         EXPLORE_SCORE, PAR_TOTAL, VINE_SCORE, MOTH_SPEED } from './config.js';
import { makeRng, shuffle } from './random.js';
import { generateMaze, findTilePath, tileDistances, farCells, cellKey, cellTile } from './maze.js';

export function createRun(seed = 1) {
  const state = {
    seed, rng: makeRng(seed * 2654435761),
    mode: 'title', depth: 0, score: 0, steps: 0, totalTime: 0,
    hearts: 3, bells: 2, gems: 0, keysFound: 0, wardensStunned: 0,
    chestsOpened: 0, portalsUsed: 0, depthTime: 0, depthTimes: [],
    vinesCut: 0, floorsCrumbled: 0, mothMapped: 0, shears: false,
    journal: [], achievements: [], achToast: null, heartsAtDepthStart: 3,
    crumbleToasted: false,
    lastDepthRank: '', runRank: '',
    time: 0, events: [], toast: null, clearTimer: 0, endReason: '',
    maze: null, player: null, wardens: [], pickups: [], gate: null,
    portals: [], portalCooldown: 0, cracks: [], vines: [], moth: null,
    hasKey: false, explored: new Set(), trail: [], particles: [],
    timeLeft: 0, objective: '', objectiveDist: 0, objectiveCell: null,
    bellRingT: 0, shake: 0, waypoint: null, path: [], stamina: 1,
  };
  startDepth(state, 0);
  return state;
}

export function startRun(state) {
  const fresh = createRun(state.seed);
  Object.assign(state, fresh, { mode: 'playing' });
  setToast(state, 'Find the brass key — follow the compass');
  state.events.push('start');
}

export function startDepth(state, depth) {
  const cfg = DEPTHS[depth];
  state.depth = depth;
  const maze = generateMaze(state.rng, cfg.cols, cfg.rows);
  state.maze = maze;
  const startT = cellTile(maze.start.x, maze.start.y);
  const exitT = cellTile(maze.exit.x, maze.exit.y);
  state.player = { x: startT.x + 0.5, y: startT.y + 0.5, dirX: 1, dirY: 0,
                   invuln: 0, slow: 0, moving: false, walkPhase: 0 };
  state.hasKey = false;
  state.timeLeft = cfg.time;
  state.explored = new Set();
  state.trail = [];
  state.path = []; state.waypoint = null;
  state.stamina = 1;
  state.depthTime = 0;
  state.portalCooldown = 0;
  state.portals = [];
  state.cracks = [];
  state.vines = [];
  state.shears = false;
  state.crumbleToasted = false;
  state.heartsAtDepthStart = state.hearts;
  state.moth = { x: startT.x + 1.3, y: startT.y + 0.5, tx: startT.x + 1.3,
                 ty: startT.y + 0.5, repath: 0, flap: 0, trail: [] };

  // The gate bars a corridor on the solution route, about 60% of the way.
  const sol = maze.solution;
  const gi = Math.max(1, Math.min(sol.length - 2, Math.floor(sol.length * 0.6)));
  const a = cellTile(sol[gi].x, sol[gi].y), b = cellTile(sol[gi + 1].x, sol[gi + 1].y);
  state.gate = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, open: false };

  // The key hides in a far dead end reachable without passing the gate.
  const gateBlock = new Set([cellKey(state.gate.x, state.gate.y)]);
  const reach = tileDistances(maze, startT.x, startT.y, gateBlock);
  const taken = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const keyCands = maze.deadEnds
    .map(c => ({ c, d: reach.get(cellKey(c.x * 2 + 1, c.y * 2 + 1)) ?? -1 }))
    .filter(k => k.d > 8).sort((p, q) => q.d - p.d);
  const keyCell = keyCands.length
    ? keyCands[Math.floor(state.rng() * Math.min(3, keyCands.length))].c
    : sol[Math.floor(sol.length / 3)];
  taken.add(cellKey(keyCell.x, keyCell.y));
  state.pickups = [{ kind: 'key', cx: keyCell.x, cy: keyCell.y, taken: false }];
  state.keyCell = keyCell;

  // Treasure chests hide in dead ends: one rewards the key hunt on the near
  // side of the gate, the other waits far off the route. +300, and
  // alternately +10s of oil or +1 bell when cracked open.
  const distFromStart = tileDistances(maze, startT.x, startT.y);
  const startDist = c => distFromStart.get(cellKey(c.x * 2 + 1, c.y * 2 + 1)) ?? -1;
  const preGateDist = c => reach.get(cellKey(c.x * 2 + 1, c.y * 2 + 1)) ?? -1;
  const euclid = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const chestCells = [];
  const pickChest = scoreFn => {
    let pool = shuffle(state.rng, maze.deadEnds.filter(c => !taken.has(cellKey(c.x, c.y))));
    if (!pool.length)
      pool = shuffle(state.rng, maze.cells.filter(c =>
        !taken.has(cellKey(c.x, c.y)) && startDist(c) >= 12));
    pool.sort((a, b) => scoreFn(b) - scoreFn(a));
    const cell = pool[0];
    if (cell) {
      taken.add(cellKey(cell.x, cell.y));
      chestCells.push(cell);
      state.pickups.push({ kind: 'chest', cx: cell.x, cy: cell.y, taken: false });
    }
  };
  pickChest(c => (preGateDist(c) > 8 ? 40 : 0) + Math.min(startDist(c), 24) - euclid(c, keyCell) * 4);
  pickChest(c => Math.min(startDist(c), 34) +
                 (chestCells.length ? euclid(c, chestCells[0]) * 2.5 : 0));

  // A moonwell pair from depth 2: one well on the key side of the gate, its
  // twin as far across the maze as the stone allows (usually past the gate —
  // the exit still wants the key). Step in and you are flung to the twin.
  if (depth >= 1) {
    const onSolution = new Set(sol.map(c => cellKey(c.x, c.y)));
    const wellScore = c => Math.min(startDist(c), 36) +
      (maze.deadEnds.includes(c) ? 10 : 0) + (onSolution.has(cellKey(c.x, c.y)) ? -14 : 0);
    const poolA = shuffle(state.rng, maze.cells.filter(c =>
      !taken.has(cellKey(c.x, c.y)) && startDist(c) >= 12));
    poolA.sort((a, b) => (wellScore(b) + (preGateDist(b) > 8 ? 12 : 0)) -
                         (wellScore(a) + (preGateDist(a) > 8 ? 12 : 0)));
    const wellA = poolA[Math.floor(state.rng() * Math.min(3, poolA.length))];
    if (wellA) {
      taken.add(cellKey(wellA.x, wellA.y));
      const aT = cellTile(wellA.x, wellA.y);
      const distFromA = tileDistances(maze, aT.x, aT.y);
      const poolB = shuffle(state.rng, maze.cells.filter(c =>
        !taken.has(cellKey(c.x, c.y)) && startDist(c) >= 12));
      poolB.sort((a, b) =>
        ((distFromA.get(cellKey(b.x * 2 + 1, b.y * 2 + 1)) ?? 0) + wellScore(b) +
         (preGateDist(b) < 0 ? 10 : 0)) -
        ((distFromA.get(cellKey(a.x * 2 + 1, a.y * 2 + 1)) ?? 0) + wellScore(a) +
         (preGateDist(a) < 0 ? 10 : 0)));
      const wellB = poolB[Math.floor(state.rng() * Math.min(3, poolB.length))];
      if (wellB) {
        taken.add(cellKey(wellB.x, wellB.y));
        state.portals = [{ cx: wellA.x, cy: wellA.y }, { cx: wellB.x, cy: wellB.y }];
      }
    }
  }

  const place = (kind, count, minTiles) => {
    for (const c of farCells(state.rng, maze, startT, minTiles, count, taken)) {
      taken.add(cellKey(c.x, c.y));
      state.pickups.push({ kind, cx: c.x, cy: c.y, taken: false });
    }
  };
  // A couple of treasures sit on the key side of the gate, so the hunt for
  // the key pays too; the rest wait beyond it.
  const preGate = shuffle(state.rng, maze.cells.filter(c =>
    !taken.has(cellKey(c.x, c.y)) &&
    (reach.get(cellKey(c.x * 2 + 1, c.y * 2 + 1)) ?? 0) > 10));
  preGate.sort((a, b) => (maze.deadEnds.includes(b) ? 1 : 0) - (maze.deadEnds.includes(a) ? 1 : 0));
  for (const c of preGate.slice(0, 2)) {
    taken.add(cellKey(c.x, c.y));
    state.pickups.push({ kind: 'gem', cx: c.x, cy: c.y, taken: false });
  }
  place('gem', Math.max(0, cfg.gems - 2), 10);
  place('oil', cfg.oils, 8);
  place('bell', cfg.bells, 12);
  place('heart', 1, 14);
  // Traps sit on ordinary corridors, not in treasure dead ends.
  const trapPool = shuffle(state.rng, maze.cells.filter(c =>
    !taken.has(cellKey(c.x, c.y)) && !maze.deadEnds.includes(c)));
  for (const c of trapPool.slice(0, cfg.traps)) {
    taken.add(cellKey(c.x, c.y));
    state.pickups.push({ kind: 'trap', cx: c.x, cy: c.y, taken: false });
  }

  // Shears hide on the key side of the gate; vine gates choke shortcut
  // corridors elsewhere. A vine only ever blocks a corridor the maze can
  // spare (every cell stays reachable with all vines shut and the gate
  // open), so cutting one is a shortcut, never a requirement.
  const shearsPool = shuffle(state.rng, maze.cells.filter(c =>
    !taken.has(cellKey(c.x, c.y)) && preGateDist(c) > 8));
  if (shearsPool.length) {
    const sc = shearsPool[0];
    taken.add(cellKey(sc.x, sc.y));
    state.pickups.push({ kind: 'shears', cx: sc.x, cy: sc.y, taken: false });
  }
  const solEdges = new Set();
  for (let i = 0; i + 1 < sol.length; i++) {
    const ea = cellTile(sol[i].x, sol[i].y), eb = cellTile(sol[i + 1].x, sol[i + 1].y);
    solEdges.add(cellKey((ea.x + eb.x) / 2, (ea.y + eb.y) / 2));
  }
  const mouths = [];
  for (const c of maze.cells) for (const d of [{ dx: 1, dy: 0 }, { dx: 0, dy: 1 }]) {
    const n = maze.at(c.x + d.dx, c.y + d.dy);
    if (!n) continue;
    const t = cellTile(c.x, c.y);
    const mx = t.x + d.dx, my = t.y + d.dy;
    if (maze.tiles[my * maze.tw + mx]) continue;              // wall, no corridor
    if (solEdges.has(cellKey(mx, my))) continue;              // never the solution
    if (mx === state.gate.x && my === state.gate.y) continue;
    mouths.push({ x: mx, y: my });
  }
  shuffle(state.rng, mouths);
  for (const mth of mouths) {
    if (state.vines.length >= cfg.vines) break;
    const blocked = new Set(state.vines.map(v => cellKey(v.x, v.y)));
    blocked.add(cellKey(mth.x, mth.y));
    const dist = tileDistances(maze, startT.x, startT.y, blocked);
    const allCells = maze.cells.every(c => {
      const t = cellTile(c.x, c.y);
      return dist.has(cellKey(t.x, t.y));
    });
    // …and the key and shears must stay reachable before the gate opens:
    // a vine may never seal off the only pre-gate route to either.
    const preGateBlocked = new Set(blocked);
    preGateBlocked.add(cellKey(state.gate.x, state.gate.y));
    const preGate = tileDistances(maze, startT.x, startT.y, preGateBlocked);
    const keyT = cellTile(keyCell.x, keyCell.y);
    const shearsPk = state.pickups.find(pk => pk.kind === 'shears');
    const shearsOk = !shearsPk ||
      preGate.has(cellKey(shearsPk.cx * 2 + 1, shearsPk.cy * 2 + 1));
    if (allCells && shearsOk && preGate.has(cellKey(keyT.x, keyT.y)))
      state.vines.push({ x: mth.x, y: mth.y, cut: false });
  }

  // Cracked floors: off the solution route, never under a pickup, portal
  // or the key. Crossing one collapses it behind you (see update) — but
  // only when the key and exit stay reachable, so a depth can never be
  // made unsolvable by a crumble.
  const crackPool = shuffle(state.rng, maze.cells.filter(c =>
    !taken.has(cellKey(c.x, c.y)) && !sol.some(sc => sc.x === c.x && sc.y === c.y) &&
    Object.values(c.walls).filter(w => !w).length >= 2 && startDist(c) >= 10));
  for (const c of crackPool.slice(0, cfg.cracks)) {
    taken.add(cellKey(c.x, c.y));
    state.cracks.push({ cx: c.x, cy: c.y, state: 'cracked' });
  }

  // Wardens start far from the entrance, spread across the maze. From
  // depth 3 the first of them is a hound: faster, and it smells your
  // lantern from further away. The bell stuns it just the same.
  state.wardens = farCells(state.rng, maze, startT, 22, cfg.wardens, taken).map((c, i) => {
    const t = cellTile(c.x, c.y);
    return { x: t.x + 0.5, y: t.y + 0.5, path: [], repath: state.rng() * 0.4,
             stun: 0, hunting: false, dirX: -1, dirY: 0, walkPhase: state.rng() * 6,
             kind: (depth >= 2 && i === 0) ? 'hound' : 'warden' };
  });

  revealAround(state, 1.25);
  updateObjective(state);
}

export function playerCell(state) {
  return { x: Math.floor((state.player.x - 0.5) / 2), y: Math.floor((state.player.y - 0.5) / 2) };
}

function revealAround(state, radiusCells) {
  const pc = playerCell(state);
  let fresh = 0;
  for (let y = 0; y < state.maze.rows; y++) for (let x = 0; x < state.maze.cols; x++) {
    if (Math.hypot(x - pc.x, y - pc.y) <= radiusCells && !state.explored.has(cellKey(x, y))) {
      state.explored.add(cellKey(x, y)); fresh++;
    }
  }
  if (fresh && state.mode === 'playing') state.score += fresh * EXPLORE_SCORE;
  return fresh;
}
export const exploredPct = state =>
  Math.round(100 * state.explored.size / (state.maze.cols * state.maze.rows));

// Par ranks: beat the depth's par time for an S. The run rank blends total
// time against the summed pars (75%) with the final score (25%).
export function depthRankFor(elapsed, par) {
  const ratio = par / Math.max(1, elapsed);
  return ratio >= 1.05 ? 'S' : ratio >= 0.85 ? 'A' : ratio >= 0.62 ? 'B' : 'C';
}
export function runRankFor(totalTime, score) {
  const perf = 0.75 * (PAR_TOTAL / Math.max(1, totalTime)) +
               0.25 * Math.min(1, score / 26000);
  return perf >= 1.02 ? 'S' : perf >= 0.86 ? 'A' : perf >= 0.68 ? 'B' : 'C';
}

function gateBlocked(state) {
  return (!state.gate.open && !state.hasKey)
    ? new Set([cellKey(state.gate.x, state.gate.y)]) : null;
}
// Everything solid to pathfinding: the shut gate, uncut vine gates and
// crumbled floors. The moth flies over all of it; you and the wardens
// walk around.
export function blockedTiles(state) {
  const blocked = new Set(gateBlocked(state) ?? []);
  for (const v of state.vines) if (!v.cut) blocked.add(cellKey(v.x, v.y));
  for (const c of state.cracks)
    if (c.state === 'collapsed') blocked.add(cellKey(c.cx * 2 + 1, c.cy * 2 + 1));
  return blocked.size ? blocked : null;
}

export function updateObjective(state) {
  const target = state.hasKey ? state.maze.exit : state.keyCell;
  state.objectiveCell = target;
  state.objective = state.hasKey ? 'Reach the golden EXIT!' : 'Find the brass KEY';
  const t = cellTile(target.x, target.y);
  const path = findTilePath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y),
                            t.x, t.y, blockedTiles(state));
  state.objectiveDist = path.length ? Math.ceil((path.length - 1) / 2) : 0;
}

export function setToast(state, text) { state.toast = { text, t: 3.2 }; }

// Achievements: earned once per run, shown as a gold banner and stamped
// into the expedition journal on the victory screen.
export const ACHIEVEMENTS = [
  ['first-chest', 'First Chest'], ['moth-scout', 'Moth Scout'],
  ['vinecutter', 'Vinecutter'], ['crumble', 'Mind the Floor'],
  ['bell-ringer', 'Bell Ringer'], ['untouched', 'Untouched Depth'],
  ['cartographer', 'Cartographer'], ['deep-delver', 'Deep Delver'],
];
export function award(state, id) {
  if (state.achievements.includes(id)) return false;
  state.achievements.push(id);
  const name = ACHIEVEMENTS.find(a => a[0] === id)?.[1] ?? id;
  state.achToast = { text: `★ ACHIEVEMENT — ${name}`, t: 3.4 };
  state.score += 100;
  state.events.push('achievement');
  return true;
}
function stampJournal(state, label) {
  if (!state.journal.some(j => j.label === label))
    state.journal.push({ label, depth: state.depth + 1 });
}

export function setWaypoint(state, tileX, tileY, avoidWardens = false) {
  // Click-to-walk routes around moonwells (stepping in is a choice you make
  // by clicking the well itself, or walking in with the keys) — otherwise a
  // path that clips a well would fling you mid-route and loop.
  const portalTiles = state.portals
    .map(w => cellTile(w.cx, w.cy))
    .filter(t => !(t.x === tileX && t.y === tileY))
    .map(t => cellKey(t.x, t.y));
  const exitT = cellTile(state.maze.exit.x, state.maze.exit.y);
  if (!(exitT.x === tileX && exitT.y === tileY))
    portalTiles.push(cellKey(exitT.x, exitT.y)); // never exit by accident en route
  let blocked = blockedTiles(state);
  if (portalTiles.length) blocked = new Set([...(blocked ?? []), ...portalTiles]);
  if (avoidWardens && state.wardens.some(w => w.stun <= 0)) {
    blocked = new Set(blocked ?? []);
    for (const w of state.wardens) {
      if (w.stun > 0) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const bx = Math.floor(w.x) + dx, by = Math.floor(w.y) + dy;
        if (!(bx === tileX && by === tileY)) blocked.add(cellKey(bx, by));
      }
    }
  }
  let path = findTilePath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y),
                            tileX, tileY, blocked);
  if (!path.length) // only route is through a well or past a warden: take it
    path = findTilePath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y),
                        tileX, tileY, blockedTiles(state));
  if (path.length > 1) {
    state.path = path.slice(1);
    state.waypoint = { x: tileX, y: tileY };
    state.events.push('waypoint');
    return true;
  }
  return false;
}

export function ringBell(state) {
  if (state.mode !== 'playing' || state.bells <= 0) return false;
  state.bells--;
  state.bellRingT = 0.9;
  const mapped = revealAround(state, 4.5);
  let stunned = 0, stunnedHound = false;
  for (const w of state.wardens)
    if (Math.hypot(w.x - state.player.x, w.y - state.player.y) < 11) {
      w.stun = Math.max(w.stun, 3.5); stunned++;
      if (w.kind === 'hound') stunnedHound = true;
    }
  state.wardensStunned += stunned;
  if (state.wardensStunned >= 3) award(state, 'bell-ringer');
  setToast(state, stunnedHound && stunned === 1 ? 'The bell stuns the HOUND — run!'
                : stunned ? `The bell stuns ${stunned} warden${stunned > 1 ? 's' : ''} — run!`
                          : `The bell maps ${mapped} new cells`);
  state.events.push('bell');
  return true;
}

function solidAt(state, x, y) {
  const m = state.maze;
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= m.tw || ty >= m.th) return true;
  if (m.tiles[ty * m.tw + tx]) return true;
  if (!state.gate.open && tx === state.gate.x && ty === state.gate.y) return true;
  for (const v of state.vines) if (!v.cut && tx === v.x && ty === v.y) return true;
  for (const c of state.cracks)
    if (c.state === 'collapsed' && tx === c.cx * 2 + 1 && ty === c.cy * 2 + 1) return true;
  return false;
}
function circleHitsWall(state, x, y, r) {
  for (const [px, py] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r],
                          [x, y - r], [x, y + r], [x - r, y], [x + r, y]])
    if (solidAt(state, px, py)) return true;
  return false;
}

function burst(state, x, y, colour, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2, sp = 1 + state.rng() * 2.6;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
                           life: 0.55 + state.rng() * 0.4, colour });
  }
}

function hurt(state, why) {
  const p = state.player;
  if (p.invuln > 0 || state.mode !== 'playing') return;
  state.hearts--;
  state.timeLeft = Math.max(0, state.timeLeft - 5);
  p.invuln = 3; state.shake = 0.45;
  setToast(state, why === 'hound' ? 'The HOUND mauls you! −1 heart, −5s'
                : why === 'warden' ? 'A warden catches you! −1 heart, −5s' : 'Spikes! −1 heart, −5s');
  state.events.push('hurt');
  burst(state, p.x, p.y, '#ff6b5e', 16);
  if (state.hearts <= 0) endRun(state, false, 'The wardens dragged your lantern down.');
}

function endRun(state, won, reason) {
  state.mode = won ? 'victory' : 'gameover';
  state.endReason = reason;
  if (won) {
    state.score += 1500 + state.hearts * 300 + state.bells * 100;
    state.runRank = runRankFor(state.totalTime, state.score);
  }
  state.events.push(won ? 'victory' : 'gameover');
}

function clearDepth(state) {
  const bonus = 800 + Math.round(state.timeLeft) * 10;
  state.score += bonus;
  state.depthTimes[state.depth] = state.depthTime;
  state.lastDepthRank = depthRankFor(state.depthTime, DEPTHS[state.depth].par);
  state.journal.push({ label: DEPTHS[state.depth].name.replace(/^The /, ''),
                       depth: state.depth + 1, rank: state.lastDepthRank });
  if (state.hearts >= state.heartsAtDepthStart) award(state, 'untouched');
  if (exploredPct(state) >= 75) award(state, 'cartographer');
  state.events.push('clear');
  if (state.depth >= DEPTHS.length - 1) {
    endRun(state, true, 'Eight depths down and back — you carried the lantern out.');
  } else {
    state.mode = 'depthclear';
    state.clearTimer = 2.4;
    state.clearBonus = bonus;
    state.hearts = state.hearts < 3 ? 3 : Math.min(5, state.hearts + 1); // hearts refill below
  }
}
export function advanceDepth(state) {
  startDepth(state, state.depth + 1);
  if (state.depth >= 4) award(state, 'deep-delver');
  state.mode = 'playing';
  setToast(state, `Depth ${state.depth + 1}: ${DEPTHS[state.depth].name}`);
}

export function update(state, dt, input = { dx: 0, dy: 0, sprint: false }) {
  state.time += dt;
  if (state.toast) { state.toast.t -= dt; if (state.toast.t <= 0) state.toast = null; }
  if (state.achToast) { state.achToast.t -= dt; if (state.achToast.t <= 0) state.achToast = null; }
  if (state.bellRingT > 0) state.bellRingT -= dt;
  if (state.shake > 0) state.shake -= dt;
  for (const pt of state.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 5 * dt; pt.life -= dt; }
  state.particles = state.particles.filter(pt => pt.life > 0);
  if (state.mode === 'depthclear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) advanceDepth(state);
    return;
  }
  if (state.mode !== 'playing') return;

  state.totalTime += dt;
  state.depthTime += dt;
  if (state.portalCooldown > 0) state.portalCooldown -= dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endRun(state, false, 'The lantern oil ran out in the dark.');
    return;
  }
  const p = state.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.slow > 0) p.slow -= dt;

  // --- movement: keys, or click-to-walk along a found path
  let dx = input.dx, dy = input.dy;
  if (dx || dy) { state.path = []; state.waypoint = null; }
  else if (state.path.length) {
    const next = state.path[0];
    const tx = next.x + 0.5, ty = next.y + 0.5;
    const ddx = tx - p.x, ddy = ty - p.y, dist = Math.hypot(ddx, ddy);
    if (dist < 0.09) state.path.shift();
    else { dx = ddx / dist; dy = ddy / dist; }
    if (!state.path.length) state.waypoint = null;
  }
  const sprinting = input.sprint && (dx || dy) && state.stamina > 0.02;
  state.stamina = Math.max(0, Math.min(1, state.stamina + (sprinting ? -dt / 2.6 : dt / 3.2)));
  const speed = (sprinting ? SPRINT_SPEED : PLAYER_SPEED) * (p.slow > 0 ? 0.55 : 1);
  p.moving = !!(dx || dy);
  if (p.moving) {
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    p.dirX = dx; p.dirY = dy;
    const r = 0.31, ox = p.x, oy = p.y;
    if (!circleHitsWall(state, p.x + dx * speed * dt, p.y, r)) p.x += dx * speed * dt;
    if (!circleHitsWall(state, p.x, p.y + dy * speed * dt, r)) p.y += dy * speed * dt;
    const moved = Math.hypot(p.x - ox, p.y - oy);
    state.steps += moved / 2;               // one step = one cell travelled
    p.walkPhase += moved * 2.4;
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.55) {
      state.trail.push({ x: p.x, y: p.y });
      if (state.trail.length > 260) state.trail.shift();
    }
    revealAround(state, 1.25);
  }

  // --- the gate opens for the key-bearer standing before it
  if (!state.gate.open && state.hasKey &&
      Math.hypot(p.x - (state.gate.x + 0.5), p.y - (state.gate.y + 0.5)) < 1.35) {
    state.gate.open = true;
    setToast(state, 'The brass key turns — the gate swings open!');
    state.events.push('gate');
    burst(state, state.gate.x + 0.5, state.gate.y + 0.5, '#ffd98a', 20);
  }

  // --- pickups and traps
  for (const pk of state.pickups) {
    if (pk.taken) continue;
    const t = cellTile(pk.cx, pk.cy);
    if (Math.hypot(p.x - (t.x + 0.5), p.y - (t.y + 0.5)) > 0.62) continue;
    pk.taken = true;
    if (pk.kind === 'key') {
      state.hasKey = true; state.keysFound++; state.score += KEY_SCORE;
      setToast(state, 'Brass key found! Now reach the golden EXIT');
      state.events.push('key'); burst(state, p.x, p.y, '#ffd23e', 22);
    } else if (pk.kind === 'gem') {
      state.gems++; state.score += GEM_SCORE;
      setToast(state, `Gem pocketed  +${GEM_SCORE}`);
      state.events.push('gem'); burst(state, p.x, p.y, '#7fe8ff', 14);
    } else if (pk.kind === 'oil') {
      state.timeLeft += OIL_SECONDS;
      setToast(state, `Lantern oil  +${OIL_SECONDS}s of light`);
      state.events.push('oil'); burst(state, p.x, p.y, '#ffb35c', 14);
    } else if (pk.kind === 'bell') {
      state.bells++;
      setToast(state, 'A spare bell — press SPACE to ring it');
      state.events.push('bellPickup'); burst(state, p.x, p.y, '#e3b8ff', 14);
    } else if (pk.kind === 'heart') {
      state.hearts = Math.min(5, state.hearts + 1);
      setToast(state, 'A spare heart — you can take one more hit');
      state.events.push('oil'); burst(state, p.x, p.y, '#ff5e6c', 16);
    } else if (pk.kind === 'chest') {
      // +300, and alternately oil or a bell — the dead end pays either way.
      const oil = state.chestsOpened % 2 === 0;
      state.chestsOpened++;
      state.score += CHEST_SCORE;
      if (oil) state.timeLeft += CHEST_OIL_SECONDS; else state.bells++;
      setToast(state, oil ? `Treasure chest! +${CHEST_SCORE} and +${CHEST_OIL_SECONDS}s oil`
                          : `Treasure chest! +${CHEST_SCORE} and +1 bell`);
      state.events.push('chest'); burst(state, p.x, p.y, '#ffd23e', 24);
      award(state, 'first-chest'); stampJournal(state, 'Treasure chest');
    } else if (pk.kind === 'shears') {
      state.shears = true;
      setToast(state, 'Shears! Walk up to a VINE GATE to cut through');
      state.events.push('shears'); burst(state, p.x, p.y, '#b8e986', 16);
    } else if (pk.kind === 'trap') {
      // Spikes cost time and speed, not a heart — the wardens do that.
      p.slow = 1.6;
      if (p.invuln <= 0) {
        state.timeLeft = Math.max(0, state.timeLeft - 5);
        p.invuln = 1; state.shake = 0.35;
        setToast(state, 'Spikes! −5s and slowed');
        state.events.push('hurt');
        burst(state, p.x, p.y, '#ff6b5e', 12);
      }
    }
    updateObjective(state);
  }

  // --- moonwells: step in, get flung to the twin well across the maze.
  // The cooldown stops the destination well firing straight back.
  if (state.portalCooldown <= 0 && state.portals.length === 2) {
    for (let i = 0; i < 2; i++) {
      const t = cellTile(state.portals[i].cx, state.portals[i].cy);
      if (Math.hypot(p.x - (t.x + 0.5), p.y - (t.y + 0.5)) > 0.55) continue;
      const twin = cellTile(state.portals[1 - i].cx, state.portals[1 - i].cy);
      burst(state, p.x, p.y, '#7fe8ff', 26);
      p.x = twin.x + 0.5; p.y = twin.y + 0.5;
      p.invuln = Math.max(p.invuln, 0.6);
      state.path = []; state.waypoint = null;
      state.portalCooldown = PORTAL_COOLDOWN;
      state.portalsUsed++;
      burst(state, p.x, p.y, '#e3b8ff', 26);
      revealAround(state, 1.25);
      setToast(state, 'MOONWELL! Flung across the maze');
      state.events.push('portal'); stampJournal(state, 'Moonwell ride');
      updateObjective(state);
      break;
    }
  }

  // --- vine gates: with the shears, walking up to one cuts a shortcut
  if (state.shears) for (const v of state.vines) {
    if (v.cut) continue;
    if (Math.hypot(p.x - (v.x + 0.5), p.y - (v.y + 0.5)) > 1.45) continue;
    v.cut = true;
    state.vinesCut++;
    state.score += VINE_SCORE;
    setToast(state, `Vines cut! A shortcut opens  +${VINE_SCORE}`);
    state.events.push('vine');
    burst(state, v.x + 0.5, v.y + 0.5, '#7fc46a', 20);
    award(state, 'vinecutter'); stampJournal(state, 'Vine gate cut');
    updateObjective(state);
  }

  // --- cracked floors crumble behind you once you are clear of them —
  // but only if the key (while unheld) and the exit stay reachable with
  // the pit in place, so the wrong turn costs a detour, never the run.
  for (const c of state.cracks) {
    if (c.state !== 'cracked') continue;
    const cx = c.cx * 2 + 1.5, cy = c.cy * 2 + 1.5;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < 1.45) { c.touched = true; continue; }
    if (!c.touched) continue;
    const blocked = new Set(blockedTiles(state) ?? []);
    blocked.add(cellKey(c.cx * 2 + 1, c.cy * 2 + 1));
    const dist = tileDistances(state.maze, Math.floor(p.x), Math.floor(p.y), blocked);
    const exitT2 = cellTile(state.maze.exit.x, state.maze.exit.y);
    const keyT2 = cellTile(state.keyCell.x, state.keyCell.y);
    // exit checked with the gate assumed open (the key opens it)
    const openBlocked = new Set(blocked);
    openBlocked.delete(cellKey(state.gate.x, state.gate.y));
    const distOpen = tileDistances(state.maze, Math.floor(p.x), Math.floor(p.y), openBlocked);
    const keyOk = state.hasKey || dist.has(cellKey(keyT2.x, keyT2.y));
    const exitOk = distOpen.has(cellKey(exitT2.x, exitT2.y));
    const wardenOnIt = state.wardens.some(w =>
      Math.floor(w.x) === c.cx * 2 + 1 && Math.floor(w.y) === c.cy * 2 + 1);
    if (!keyOk || !exitOk || wardenOnIt) continue; // stays cracked, for now
    c.state = 'collapsed';
    state.floorsCrumbled++;
    state.shake = Math.max(state.shake, 0.25);
    burst(state, cx, cy, '#8a7a5c', 18);
    state.events.push('crumble');
    if (!state.crumbleToasted) {
      state.crumbleToasted = true;
      setToast(state, 'The cracked floor CRUMBLES behind you!');
    }
    award(state, 'crumble'); stampJournal(state, 'Floor crumbled');
    if (state.path.some(pt => pt.x === c.cx * 2 + 1 && pt.y === c.cy * 2 + 1)) {
      state.path = []; state.waypoint = null;
    }
    updateObjective(state);
  }

  // --- the lantern moth: flies ahead along your route to the key/exit,
  // mapping every cell it passes, then circles back to your light.
  updateMoth(state, dt);

  // --- the exit
  const exitT = cellTile(state.maze.exit.x, state.maze.exit.y);
  if (Math.hypot(p.x - (exitT.x + 0.5), p.y - (exitT.y + 0.5)) < 0.62) {
    if (state.hasKey) { clearDepth(state); return; }
    if (!state.toast) setToast(state, 'The exit is locked — find the brass KEY first');
  }

  // --- wardens: patrol far corners, hunt when your lantern is near
  for (const w of state.wardens) {
    if (w.stun > 0) { w.stun -= dt; continue; }
    w.repath -= dt;
    const distP = Math.hypot(w.x - p.x, w.y - p.y);
    if (w.repath <= 0 || !w.path.length) {
      w.repath = 0.45;
      const hunting = distP < (w.kind === 'hound' ? HOUND_HUNT_RADIUS : WARDEN_HUNT_RADIUS);
      w.hunting = hunting;
      let target;
      if (hunting) target = { x: Math.floor(p.x), y: Math.floor(p.y) };
      else {
        const c = state.maze.cells[Math.floor(state.rng() * state.maze.cells.length)];
        const t = cellTile(c.x, c.y); target = t;
      }
      const path = findTilePath(state.maze, Math.floor(w.x), Math.floor(w.y), target.x, target.y, blockedTiles(state));
      if (path.length > 1) w.path = path.slice(1);
    }
    if (w.path.length) {
      const next = w.path[0];
      const ddx = next.x + 0.5 - w.x, ddy = next.y + 0.5 - w.y;
      const dist = Math.hypot(ddx, ddy);
      const sp = WARDEN_SPEED + Math.min(state.depth, 4) * 0.18 + (w.hunting ? 0.4 : 0) +
                 (w.kind === 'hound' ? HOUND_SPEED_BONUS : 0);
      if (dist < 0.08) w.path.shift();
      else {
        w.dirX = ddx / dist; w.dirY = ddy / dist;
        w.x += w.dirX * sp * dt; w.y += w.dirY * sp * dt;
        w.walkPhase += sp * dt * 2.2;
      }
    }
    if (distP < 0.58 && p.invuln <= 0) {
      hurt(state, w.kind === 'hound' ? 'hound' : 'warden');
      // knocked back the way you came; the warden recoils too
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      const nx = p.x + Math.cos(a) * 1.1, ny = p.y + Math.sin(a) * 1.1;
      if (!circleHitsWall(state, nx, ny, 0.31)) { p.x = nx; p.y = ny; }
      w.stun = Math.max(w.stun, 2.5);
      if (state.mode !== 'playing') return;
    }
  }

  state.objectiveTimer = (state.objectiveTimer ?? 0) - dt;
  if (state.objectiveTimer <= 0) { state.objectiveTimer = 0.5; updateObjective(state); }
}

function updateMoth(state, dt) {
  const moth = state.moth, p = state.player;
  if (!moth) return;
  moth.flap += dt * 16;
  moth.cycle = (moth.cycle ?? 0) + dt;
  moth.repath -= dt;
  if (moth.repath <= 0) {
    moth.repath = 0.8;
    // scout ahead for two seconds, then circle back to your light
    if (moth.cycle % 3.2 < 2.0) {
      const target = state.hasKey ? state.maze.exit : state.keyCell;
      const t = cellTile(target.x, target.y);
      const path = findTilePath(state.maze, Math.floor(p.x), Math.floor(p.y),
                                t.x, t.y, blockedTiles(state));
      if (path.length > 4) {
        const ahead = path[Math.min(path.length - 1, 7)];
        moth.tx = ahead.x + 0.5; moth.ty = ahead.y + 0.5;
      } else { moth.tx = p.x + 1.7; moth.ty = p.y - 1.0; }
    } else { moth.tx = p.x + 1.7; moth.ty = p.y - 1.0; }
  }
  const dx = moth.tx - moth.x, dy = moth.ty - moth.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.12) {
    const sp = Math.min(MOTH_SPEED, 1.6 + dist * 1.8);
    moth.x += dx / dist * sp * dt;
    moth.y += dy / dist * sp * dt;
  }
  moth.trail.push({ x: moth.x, y: moth.y });
  if (moth.trail.length > 26) moth.trail.shift();
  // map the cells under its wings
  if (Math.hypot(moth.x - p.x, moth.y - p.y) > 6.5) return;
  const mcx = Math.floor((moth.x - 0.5) / 2), mcy = Math.floor((moth.y - 0.5) / 2);
  let fresh = 0;
  for (let y = mcy - 1; y <= mcy + 1; y++) for (let x = mcx - 1; x <= mcx + 1; x++) {
    if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
    if (Math.hypot(x - mcx, y - mcy) > 0.5) continue;
    if (!state.explored.has(cellKey(x, y))) {
      state.explored.add(cellKey(x, y)); fresh++;
    }
  }
  if (fresh) {
    state.mothMapped += fresh;
    state.score += fresh * EXPLORE_SCORE;
    if (state.mothMapped >= 12) {
      if (award(state, 'moth-scout')) stampJournal(state, 'Moth scouted ahead');
    }
  }
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
