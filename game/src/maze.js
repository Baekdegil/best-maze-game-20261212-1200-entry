// Maze generation and pathfinding. A maze is a grid of cells joined by
// corridors; tiles are the expanded grid (cell centres at odd coordinates,
// walls and corridor mouths between them) that movement and drawing use.
import { randInt, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'N', opp: 'S' }, { dx: 1, dy: 0, name: 'E', opp: 'W' },
  { dx: 0, dy: 1, name: 'S', opp: 'N' }, { dx: -1, dy: 0, name: 'W', opp: 'E' },
];
export const cellKey = (x, y) => x + ',' + y;
export const cellTile = (cx, cy) => ({ x: cx * 2 + 1, y: cy * 2 + 1 });

export function generateMaze(rng, cols, rows, loopChance = 0.09) {
  // Recursive backtracker: a perfect maze first…
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: { N: true, E: true, S: true, W: true }, seen: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const opts = DIRS.filter(d => { const n = at(cur.x + d.dx, cur.y + d.dy); return n && !n.seen; });
    if (!opts.length) { stack.pop(); continue; }
    const d = opts[randInt(rng, opts.length)];
    const nxt = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.name] = false; nxt.walls[d.opp] = false; nxt.seen = true;
    stack.push(nxt);
  }
  // …then knock through a few extra walls, so there are loops: a second way
  // round a warden, and a wrong turn that is not always a dead end.
  for (const c of cells) for (const d of DIRS) {
    const n = at(c.x + d.dx, c.y + d.dy);
    if (n && c.walls[d.name] && rng() < loopChance) { c.walls[d.name] = false; n.walls[d.opp] = false; }
  }
  // Expanded tile grid: true = solid wall.
  const tw = cols * 2 + 1, th = rows * 2 + 1;
  const tiles = new Array(tw * th).fill(true);
  for (const c of cells) {
    const t = cellTile(c.x, c.y);
    tiles[t.y * tw + t.x] = false;
    for (const d of DIRS) if (!c.walls[d.name]) tiles[(t.y + d.dy) * tw + (t.x + d.dx)] = false;
  }
  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const solution = findCellPath(cells, cols, rows, start, exit);
  const deadEnds = cells.filter(c =>
    Object.values(c.walls).filter(w => !w).length === 1 &&
    !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y));
  return { cols, rows, cells, at, tiles, tw, th, start, exit, solution, deadEnds };
}

export function findCellPath(cells, cols, rows, from, to) {
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const prev = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    const cell = at(cur.x, cur.y);
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const n = { x: cur.x + d.dx, y: cur.y + d.dy };
      if (!prev.has(cellKey(n.x, n.y))) { prev.set(cellKey(n.x, n.y), cur); queue.push(n); }
    }
  }
  if (!prev.has(cellKey(to.x, to.y))) return [];
  const path = [];
  for (let c = to; c; c = prev.get(cellKey(c.x, c.y))) path.unshift(c);
  return path;
}

// BFS over floor tiles. blocked is a Set of "x,y" tile keys treated as walls
// (the shut gate, for the player before the key).
export function findTilePath(maze, sx, sy, tx, ty, blocked = null) {
  const { tiles, tw, th } = maze;
  const solid = (x, y) => x < 0 || y < 0 || x >= tw || y >= th || tiles[y * tw + x] ||
    (blocked && blocked.has(cellKey(x, y)));
  if (solid(tx, ty)) return [];
  const prev = new Map([[cellKey(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const d of DIRS) {
      const n = { x: cur.x + d.dx, y: cur.y + d.dy };
      if (!solid(n.x, n.y) && !prev.has(cellKey(n.x, n.y))) {
        prev.set(cellKey(n.x, n.y), cur); queue.push(n);
      }
    }
  }
  if (!prev.has(cellKey(tx, ty))) return [];
  const path = [];
  for (let c = { x: tx, y: ty }; c; c = prev.get(cellKey(c.x, c.y))) path.unshift(c);
  return path;
}

// Tile distances from a point (for placing the key, wardens and treasure
// far enough away to be worth the walk).
export function tileDistances(maze, sx, sy, blocked = null) {
  const { tiles, tw, th } = maze;
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], d0 = dist.get(cellKey(cur.x, cur.y));
    for (const d of DIRS) {
      const n = { x: cur.x + d.dx, y: cur.y + d.dy };
      if (n.x < 0 || n.y < 0 || n.x >= tw || n.y >= th || tiles[n.y * tw + n.x]) continue;
      if (blocked && blocked.has(cellKey(n.x, n.y))) continue;
      if (!dist.has(cellKey(n.x, n.y))) { dist.set(cellKey(n.x, n.y), d0 + 1); queue.push(n); }
    }
  }
  return dist;
}

export function farCells(rng, maze, fromTile, minTiles, count, taken) {
  const dist = tileDistances(maze, fromTile.x, fromTile.y);
  const pool = maze.cells.filter(c => {
    const t = cellTile(c.x, c.y);
    return (dist.get(cellKey(t.x, t.y)) ?? 0) >= minTiles && !taken.has(cellKey(c.x, c.y));
  });
  shuffle(rng, pool);
  // Prefer dead ends for treasure: the wrong turn pays, sometimes.
  pool.sort((a, b) => (maze.deadEnds.includes(b) ? 1 : 0) - (maze.deadEnds.includes(a) ? 1 : 0));
  return pool.slice(0, count);
}
