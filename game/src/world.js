// Lanterndeep rules: a timed run down five mazes. Pure logic, no DOM —
// the browser loop, the screenshot staging and the node checks all drive
// this same update(). Find the brass key, open the gate, reach the golden
// exit before the lantern oil (the clock) runs out. Wardens patrol and
// hunt; the bell stuns them and maps the dark around you.
import { DEPTHS, PLAYER_SPEED, SPRINT_SPEED, WARDEN_SPEED, OIL_SECONDS,
         GEM_SCORE, KEY_SCORE, EXPLORE_SCORE } from './config.js';
import { makeRng, shuffle } from './random.js';
import { generateMaze, findTilePath, tileDistances, farCells, cellKey, cellTile } from './maze.js';

export function createRun(seed = 1) {
  const state = {
    seed, rng: makeRng(seed * 2654435761),
    mode: 'title', depth: 0, score: 0, steps: 0, totalTime: 0,
    hearts: 3, bells: 2, gems: 0, keysFound: 0, wardensStunned: 0,
    time: 0, events: [], toast: null, clearTimer: 0, endReason: '',
    maze: null, player: null, wardens: [], pickups: [], gate: null,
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

  // Wardens start far from the entrance, spread across the maze.
  state.wardens = farCells(state.rng, maze, startT, 22, cfg.wardens, taken).map(c => {
    const t = cellTile(c.x, c.y);
    return { x: t.x + 0.5, y: t.y + 0.5, path: [], repath: state.rng() * 0.4,
             stun: 0, hunting: false, dirX: -1, dirY: 0, walkPhase: state.rng() * 6 };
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

function gateBlocked(state) {
  return (!state.gate.open && !state.hasKey)
    ? new Set([cellKey(state.gate.x, state.gate.y)]) : null;
}

export function updateObjective(state) {
  const target = state.hasKey ? state.maze.exit : state.keyCell;
  state.objectiveCell = target;
  state.objective = state.hasKey ? 'Reach the golden EXIT!' : 'Find the brass KEY';
  const t = cellTile(target.x, target.y);
  const path = findTilePath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y),
                            t.x, t.y, gateBlocked(state));
  state.objectiveDist = path.length ? Math.ceil((path.length - 1) / 2) : 0;
}

export function setToast(state, text) { state.toast = { text, t: 3.2 }; }

export function setWaypoint(state, tileX, tileY, avoidWardens = false) {
  let blocked = gateBlocked(state);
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
  if (!path.length && avoidWardens)
    path = findTilePath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y),
                        tileX, tileY, gateBlocked(state));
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
  let stunned = 0;
  for (const w of state.wardens)
    if (Math.hypot(w.x - state.player.x, w.y - state.player.y) < 11) {
      w.stun = Math.max(w.stun, 3.5); stunned++;
    }
  state.wardensStunned += stunned;
  setToast(state, stunned ? `The bell stuns ${stunned} warden${stunned > 1 ? 's' : ''} — run!`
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
  setToast(state, why === 'warden' ? 'A warden catches you! −1 heart, −5s' : 'Spikes! −1 heart, −5s');
  state.events.push('hurt');
  burst(state, p.x, p.y, '#ff6b5e', 16);
  if (state.hearts <= 0) endRun(state, false, 'The wardens dragged your lantern down.');
}

function endRun(state, won, reason) {
  state.mode = won ? 'victory' : 'gameover';
  state.endReason = reason;
  if (won) state.score += 1500 + state.hearts * 300 + state.bells * 100;
  state.events.push(won ? 'victory' : 'gameover');
}

function clearDepth(state) {
  const bonus = 800 + Math.round(state.timeLeft) * 10;
  state.score += bonus;
  state.events.push('clear');
  if (state.depth >= DEPTHS.length - 1) {
    endRun(state, true, 'You carried the lantern out of the Gloaming Heart.');
  } else {
    state.mode = 'depthclear';
    state.clearTimer = 2.4;
    state.clearBonus = bonus;
    if (state.hearts < 5) state.hearts++; // a heart back for the next depth
  }
}
export function advanceDepth(state) {
  startDepth(state, state.depth + 1);
  state.mode = 'playing';
  setToast(state, `Depth ${state.depth + 1}: ${DEPTHS[state.depth].name}`);
}

export function update(state, dt, input = { dx: 0, dy: 0, sprint: false }) {
  state.time += dt;
  if (state.toast) { state.toast.t -= dt; if (state.toast.t <= 0) state.toast = null; }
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
    } else if (pk.kind === 'trap') {
      p.slow = 1.6; hurt(state, 'trap');
    }
    updateObjective(state);
  }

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
      const hunting = distP < 8.5;
      w.hunting = hunting;
      let target;
      if (hunting) target = { x: Math.floor(p.x), y: Math.floor(p.y) };
      else {
        const c = state.maze.cells[Math.floor(state.rng() * state.maze.cells.length)];
        const t = cellTile(c.x, c.y); target = t;
      }
      const path = findTilePath(state.maze, Math.floor(w.x), Math.floor(w.y), target.x, target.y);
      if (path.length > 1) w.path = path.slice(1);
    }
    if (w.path.length) {
      const next = w.path[0];
      const ddx = next.x + 0.5 - w.x, ddy = next.y + 0.5 - w.y;
      const dist = Math.hypot(ddx, ddy);
      const sp = WARDEN_SPEED + state.depth * 0.22 + (w.hunting ? 0.45 : 0);
      if (dist < 0.08) w.path.shift();
      else {
        w.dirX = ddx / dist; w.dirY = ddy / dist;
        w.x += w.dirX * sp * dt; w.y += w.dirY * sp * dt;
        w.walkPhase += sp * dt * 2.2;
      }
    }
    if (distP < 0.58 && p.invuln <= 0) {
      hurt(state, 'warden');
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

export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
