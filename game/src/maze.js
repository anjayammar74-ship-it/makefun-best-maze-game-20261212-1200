// Maze generation and pathfinding for Lumen Hollow.
// A maze is a grid of cells; each cell stores a wall bitmask (N=1, E=2, S=4, W=8).
// Generation is a recursive-backtracker carve, then a "braid" pass knocks extra
// walls down so the maze has loops to escape a guardian through, not only dead ends.
import { makeRng } from './rng.js';

export const DIR = {
  north: { dx: 0, dy: -1, wall: 1, opposite: 4, name: 'north' },
  east: { dx: 1, dy: 0, wall: 2, opposite: 8, name: 'east' },
  south: { dx: 0, dy: 1, wall: 4, opposite: 1, name: 'south' },
  west: { dx: -1, dy: 0, wall: 8, opposite: 2, name: 'west' },
};
export const DIRS = [DIR.north, DIR.east, DIR.south, DIR.west];

export function cellKey(x, y) { return `${x},${y}`; }

export function generateMaze(cols, rows, seed, braidChance = 0.14) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  seen[(rows - 1) * cols] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx; const ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (options.length === 0) { stack.pop(); continue; }
    const d = rng.pick(options);
    const nx = x + d.dx; const ny = y + d.dy;
    walls[y * cols + x] &= ~d.wall;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: open some dead ends into loops (more routes, fairer chases).
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const w = walls[y * cols + x];
      const open = DIRS.filter((d) => !(w & d.wall)).length;
      if (open === 1 && rng.next() < braidChance) {
        const closed = DIRS.filter((d) => {
          const nx = x + d.dx; const ny = y + d.dy;
          return (w & d.wall) && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
        });
        if (closed.length > 0) {
          const d = rng.pick(closed);
          walls[y * cols + x] &= ~d.wall;
          walls[(y + d.dy) * cols + (x + d.dx)] &= ~d.opposite;
        }
      }
    }
  }
  // Extra loops: knock down a share of remaining internal walls so routes
  // stay interesting instead of one 60-step winding corridor.
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      for (const d of [DIR.east, DIR.south]) {
        const nx = x + d.dx; const ny = y + d.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((walls[y * cols + x] & d.wall) && rng.next() < braidChance * 0.55) {
          walls[y * cols + x] &= ~d.wall;
          walls[ny * cols + nx] &= ~d.opposite;
        }
      }
    }
  }
  return { cols, rows, walls, rng };
}

export function canMove(maze, x, y, dir) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
  return !(maze.walls[y * maze.cols + x] & dir.wall);
}

export function neighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) if (canMove(maze, x, y, d)) out.push({ x: x + d.dx, y: y + d.dy, dir: d });
  return out;
}

/** Breadth-first distances from a cell: the workhorse for placement, guardians and hints. */
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const n of neighbours(maze, x, y)) {
      if (dist[n.y * maze.cols + n.x] === -1) {
        dist[n.y * maze.cols + n.x] = dist[y * maze.cols + x] + 1;
        queue.push([n.x, n.y]);
      }
    }
  }
  return dist;
}

/** Shortest path (list of cells after the start, ending at the goal), or null. */
export function findPath(maze, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [];
  const prev = new Map();
  const seen = new Set([cellKey(sx, sy)]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const n of neighbours(maze, x, y)) {
      const k = cellKey(n.x, n.y);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, [x, y]);
      if (n.x === gx && n.y === gy) {
        const path = [[gx, gy]];
        let cur = [gx, gy];
        while (!(cur[0] === sx && cur[1] === sy)) {
          cur = prev.get(cellKey(cur[0], cur[1]));
          if (cur[0] !== sx || cur[1] !== sy) path.unshift(cur);
        }
        return path;
      }
      queue.push([n.x, n.y]);
    }
  }
  return null;
}

/** The farthest reachable cell from a start, by walking distance (not straight line). */
export function farthestCell(maze, sx, sy, exclude = new Set()) {
  const dist = distanceField(maze, sx, sy);
  let best = { x: sx, y: sy, dist: 0 };
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = dist[y * maze.cols + x];
      if (d > best.dist && !exclude.has(cellKey(x, y))) best = { x, y, dist: d };
    }
  }
  return best;
}
