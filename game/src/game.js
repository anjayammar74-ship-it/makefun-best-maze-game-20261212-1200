// Game state and rules for Lumen Hollow: a lantern-keeper crosses procedural
// mazes, finds the brass key, opens the glowing exit gate, and dodges the
// shadow-moth guardians. Wrong turns cost time and steps; a guardian's touch
// costs a heart. Score rewards shards, gems, speed and hearts kept.
import { generateMaze, canMove, findPath, distanceField, cellKey, DIR } from './maze.js';
import { levelConfig } from './levels.js';
import { makeRng } from './rng.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', LEVEL_DONE: 'level-done', GAME_OVER: 'game-over', VICTORY: 'victory', HELP: 'help' };
export const PLAYER_SPEED = 5.4; // cells per second

export class LumenHollow {
  constructor(seed = 'lumen-hollow') {
    this.baseSeed = seed;
    this.screen = SCREEN.TITLE;
    this.level = 1;
    this.score = 0;
    this.lives = 3;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.events = [];
    this.message = '';
    this.messageUntil = 0;
    this.startLevel(1, true);
  }

  startRun() {
    this.level = 1;
    this.score = 0;
    this.lives = 3;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.startLevel(1);
    this.screen = SCREEN.PLAY;
    this.say('Find the brass key, then reach the glowing EXIT gate.');
  }

  startLevel(level, backdropOnly = false) {
    this.level = level;
    const cfg = levelConfig(level);
    this.cfg = cfg;
    const seed = `${this.baseSeed}-level-${level}`;
    this.maze = generateMaze(cfg.cols, cfg.rows, seed, cfg.braid);
    const rng = makeRng(`${seed}-loot`);
    this.rng = rng;
    this.start = { x: 0, y: cfg.rows - 1 };
    // Exit: far by walking AND far on screen, so it never sits above START.
    const startDist = distanceField(this.maze, this.start.x, this.start.y);
    let exitCell = { x: cfg.cols - 1, y: 0 };
    let exitScore = -1;
    for (let y = 0; y < cfg.rows; y += 1) {
      for (let x = 0; x < cfg.cols; x += 1) {
        const score = startDist[y * cfg.cols + x] + Math.hypot(x - this.start.x, y - this.start.y) * 2.2;
        if (score > exitScore) { exitScore = score; exitCell = { x, y }; }
      }
    }
    this.exit = { x: exitCell.x, y: exitCell.y };
    // Key sits far from the start but not beside the exit, so the route bends.
    const fromStart = distanceField(this.maze, this.start.x, this.start.y);
    const fromExit = distanceField(this.maze, this.exit.x, this.exit.y);
    let keyCell = { x: cfg.cols - 1, y: 0 };
    let keyScore = -1;
    for (let y = 0; y < cfg.rows; y += 1) {
      for (let x = 0; x < cfg.cols; x += 1) {
        if ((x === this.exit.x && y === this.exit.y) || (x === this.start.x && y === this.start.y)) continue;
        const score = Math.min(fromStart[y * cfg.cols + x], fromExit[y * cfg.cols + x] + 6);
        if (score > keyScore) { keyScore = score; keyCell = { x, y }; }
      }
    }
    this.key = { ...keyCell, taken: false };
    this.hasKey = false;
    this.gateOpen = false;
    // Loot: sun shards scattered off the direct route, a few gems, one heart.
    this.items = new Map();
    const occupied = new Set([cellKey(this.start.x, this.start.y), cellKey(this.exit.x, this.exit.y), cellKey(this.key.x, this.key.y)]);
    const place = (type, count, deadEndsOnly = false) => {
      let placed = 0;
      for (let tries = 0; tries < 900 && placed < count; tries += 1) {
        const x = rng.int(cfg.cols); const y = rng.int(cfg.rows);
        const k = cellKey(x, y);
        if (occupied.has(k) || fromStart[y * cfg.cols + x] < 3) continue;
        if (deadEndsOnly && tries < 600) {
          // Hearts and hourglasses reward exploring a dead end, not the route.
          const open = [1, 2, 4, 8].filter((w) => !(this.maze.walls[y * cfg.cols + x] & w)).length;
          if (open !== 1) continue;
        }
        occupied.add(k);
        this.items.set(k, { type, x, y, taken: false, phase: rng.range(0, Math.PI * 2) });
        placed += 1;
      }
      return placed;
    };
    this.shardsTotal = place('shard', cfg.shards);
    place('gem', cfg.gems);
    place('heart', 1, true);
    place('hourglass', 1, true);
    this.shards = 0;
    this.player = {
      x: this.start.x, y: this.start.y, cellX: this.start.x, cellY: this.start.y,
      target: null, facing: 'east', moving: false, invuln: 0, trail: [],
    };
    this.autoPath = [];
    this.autoGoal = null;
    this.guardians = [];
    for (let i = 0; i < cfg.guardians; i += 1) {
      // Guardians wake far from the start but never camp the key or the exit
      // gate: at least 5 walking steps from both, so the goal stays fair.
      let gx = Math.floor(cfg.cols / 2); let gy = Math.floor(cfg.rows / 2);
      for (let tries = 0; tries < 300; tries += 1) {
        const x = rng.int(cfg.cols); const y = rng.int(cfg.rows);
        if (fromStart[y * cfg.cols + x] < 10) continue;
        if (fromExit[y * cfg.cols + x] < 5) continue;
        const keyDist = Math.abs(x - this.key.x) + Math.abs(y - this.key.y);
        if (keyDist < 5) continue;
        if (this.guardians.some((g) => Math.abs(g.cellX - x) + Math.abs(g.cellY - y) < 6)) continue;
        gx = x; gy = y; break;
      }
      this.guardians.push({
        x: gx, y: gy, cellX: gx, cellY: gy, target: null, path: [],
        speed: cfg.guardianSpeed * (0.92 + i * 0.09), phase: rng.range(0, 6), chasing: false, wait: 0.6 + i * 0.5,
      });
    }
    this.explored = new Set();
    this.reveal(this.start.x, this.start.y, 3);
    this.time = 0;
    this.timeFreeze = 0;
    this.steps = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bumpCooldown = 0;
    this.warnCooldown = 0;
    this.particles = [];
    this.floaters = [];
    this.levelBonus = 0;
    this.fireflies = Array.from({ length: 42 }, () => ({
      x: rng.range(0, cfg.cols), y: rng.range(0, cfg.rows), phase: rng.range(0, 6.28), speed: rng.range(0.25, 0.8),
    }));
    if (!backdropOnly) this.screen = SCREEN.PLAY;
  }

  get exploredPct() {
    return Math.round((this.explored.size / (this.cfg.cols * this.cfg.rows)) * 100);
  }

  get objective() {
    if (!this.hasKey) return 'Find the brass key';
    if (!this.gateOpen) return 'Open the EXIT gate';
    return 'Step through the EXIT gate';
  }

  say(text, seconds = 4) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  reveal(cx, cy, radius) {
    for (let y = Math.max(0, cy - radius); y <= Math.min(this.cfg.rows - 1, cy + radius); y += 1) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(this.cfg.cols - 1, cx + radius); x += 1) {
        if (Math.hypot(x - cx, y - cy) <= radius + 0.4) this.explored.add(cellKey(x, y));
      }
    }
  }

  /** Click-to-walk: pathfind to a cell the player can see on the map. */
  walkTo(x, y) {
    if (this.screen !== SCREEN.PLAY) return false;
    const path = findPath(this.maze, this.player.cellX, this.player.cellY, x, y);
    if (!path || path.length === 0) return false;
    this.autoPath = path;
    this.autoGoal = { x, y };
    return true;
  }

  tryStep(dirName) {
    const p = this.player;
    const dir = DIR[dirName];
    if (!dir || p.target) return false;
    p.facing = dirName;
    if (!canMove(this.maze, p.cellX, p.cellY, dir)) {
      if (this.bumpCooldown <= 0) { this.emit('bump'); this.bumpCooldown = 0.28; this.shake = 0.12; }
      return false;
    }
    p.target = { x: p.cellX + dir.dx, y: p.cellY + dir.dy };
    this.steps += 1;
    this.totalSteps += 1;
    this.emit('step');
    return true;
  }

  onEnterCell(x, y) {
    this.reveal(x, y, 3);
    if (this.autoGoal && x === this.autoGoal.x && y === this.autoGoal.y) this.autoGoal = null;
    const item = this.items.get(cellKey(x, y));
    if (item && !item.taken) {
      item.taken = true;
      if (item.type === 'shard') {
        this.shards += 1; this.totalShards += 1;
        this.combo = this.comboTimer > 0 ? this.combo + 1 : 0;
        this.comboTimer = 2.4;
        const points = 25 + this.combo * 5;
        this.score += points;
        this.burst(x, y, '#ffd166', 10);
        this.floatText(x, y, `+${points}`);
        this.emit('shard', { combo: this.combo });
      } else if (item.type === 'gem') {
        this.score += 150; this.burst(x, y, '#7ef0d4', 16); this.floatText(x, y, '+150 GEM');
        this.emit('gem');
      } else if (item.type === 'heart') {
        this.lives = Math.min(5, this.lives + 1);
        this.floatText(x, y, '+1 HEART'); this.burst(x, y, '#ff7b9c', 14);
        this.emit('heart'); this.say('A spare heart! Guardians hurt one less now.');
      } else if (item.type === 'hourglass') {
        this.timeFreeze = 5;
        this.score += 60;
        this.floatText(x, y, 'TIME FROZEN 5s'); this.burst(x, y, '#8ef6ff', 12);
        this.emit('gem'); this.say('The hourglass freezes the clock for 5 seconds — run!');
      }
    }
    if (!this.key.taken && x === this.key.x && y === this.key.y) {
      this.key.taken = true;
      this.hasKey = true;
      this.score += 200;
      this.burst(x, y, '#ffe9a8', 22);
      this.floatText(x, y, 'BRASS KEY!');
      this.emit('key');
      this.say('Brass key in hand — the EXIT gate will open now. Follow the golden arrow.');
    }
    if (x === this.exit.x && y === this.exit.y) {
      if (this.hasKey) this.completeLevel();
      else {
        this.emit('locked');
        this.say('The EXIT gate is locked. It needs the brass key — check the map arrow.', 4.5);
        this.floatText(x, y, 'LOCKED');
      }
    }
  }

  completeLevel() {
    this.gateOpen = true;
    const timeBonus = Math.max(0, Math.round((this.cfg.par - this.time) * 10));
    const shardBonus = this.shards === this.shardsTotal ? 300 : 0;
    this.levelBonus = 500 + timeBonus + shardBonus + this.lives * 50;
    this.score += this.levelBonus;
    this.burst(this.exit.x, this.exit.y, '#ffe9a8', 42);
    this.emit('win');
    this.screen = this.level === 5 ? SCREEN.VICTORY : SCREEN.LEVEL_DONE;
  }

  hurt(guardian) {
    const p = this.player;
    if (p.invuln > 0 || this.screen !== SCREEN.PLAY) return;
    this.lives -= 1;
    this.emit('hurt');
    this.burst(p.x, p.y, '#ff5d73', 20);
    this.shake = 0.35;
    if (this.lives <= 0) {
      this.screen = SCREEN.GAME_OVER;
      this.emit('lose');
      return;
    }
    this.say(`A shadow-moth caught you! ${this.lives} heart${this.lives === 1 ? '' : 's'} left — the moth is banished, keep going.`);
    p.invuln = 2.6;
    // The moth is banished to a far cell; the keeper keeps her place and her
    // click-to-walk goal, so a touch costs a heart, not the whole route.
    const dist = distanceField(this.maze, p.cellX, p.cellY);
    let far = { x: this.start.x, y: this.start.y };
    let farDist = -1;
    for (let y = 0; y < this.cfg.rows; y += 1) {
      for (let x = 0; x < this.cfg.cols; x += 1) {
        if (dist[y * this.cfg.cols + x] > farDist) { farDist = dist[y * this.cfg.cols + x]; far = { x, y }; }
      }
    }
    this.burst(guardian.x, guardian.y, '#b79cff', 18);
    guardian.x = far.x; guardian.y = far.y;
    guardian.cellX = far.x; guardian.cellY = far.y;
    guardian.target = null;
    guardian.wait = 1.6;
    guardian.path = [];
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 2.4;
      this.particles.push({
        x: x + 0.5, y: y + 0.5, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
        life: 0.55 + Math.random() * 0.5, maxLife: 1, color, size: 0.05 + Math.random() * 0.09,
      });
    }
  }

  floatText(x, y, text) {
    this.floaters.push({ x: x + 0.5, y: y + 0.2, text, life: 1.25 });
  }

  moveActor(actor, dt, speed) {
    if (!actor.target) return true;
    const dx = actor.target.x - actor.x;
    const dy = actor.target.y - actor.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (dist <= step) {
      actor.x = actor.target.x; actor.y = actor.target.y;
      actor.cellX = actor.target.x; actor.cellY = actor.target.y;
      actor.target = null;
      return true;
    }
    actor.x += (dx / dist) * step;
    actor.y += (dy / dist) * step;
    return false;
  }

  updateGuardian(g, dt, distFromPlayer) {
    if (g.wait > 0) { g.wait -= dt; return; }
    const myDist = distFromPlayer[g.cellY * this.cfg.cols + g.cellX];
    g.chasing = myDist >= 0 && myDist <= 8;
    if (!g.target) {
      let next = null;
      if (g.chasing && myDist > 0) {
        // Walk downhill on the player's distance field: a real hunt, not a beeline.
        let best = myDist;
        for (const name of Object.keys(DIR)) {
          const d = DIR[name];
          if (!canMove(this.maze, g.cellX, g.cellY, d)) continue;
          const nd = distFromPlayer[(g.cellY + d.dy) * this.cfg.cols + (g.cellX + d.dx)];
          if (nd >= 0 && nd < best) { best = nd; next = { x: g.cellX + d.dx, y: g.cellY + d.dy }; }
        }
      } else {
        if (g.path.length === 0) {
          const tx = this.rng.int(this.cfg.cols); const ty = this.rng.int(this.cfg.rows);
          g.path = findPath(this.maze, g.cellX, g.cellY, tx, ty) || [];
        }
        const cell = g.path.shift();
        if (cell) next = { x: cell[0], y: cell[1] };
      }
      if (next) g.target = next;
    }
    this.moveActor(g, dt, g.speed * (g.chasing ? 1.12 : 0.78));
  }

  update(dt, heldDir = null) {
    // Ambient life runs even behind title / end panels, so screenshots breathe.
    for (const f of this.fireflies) f.phase += dt * f.speed;
    this.particles = this.particles.filter((p) => {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.2 * dt;
      return p.life > 0;
    });
    this.floaters = this.floaters.filter((f) => { f.life -= dt; f.y -= dt * 0.55; return f.life > 0; });
    if (this.shake > 0) this.shake -= dt;
    if (this.screen !== SCREEN.PLAY) return;
    if (this.timeFreeze > 0) this.timeFreeze -= dt;
    else this.time += dt;
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this.warnCooldown > 0) this.warnCooldown -= dt;
    if (this.comboTimer > 0) this.comboTimer -= dt; else this.combo = 0;
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (!p.target) {
      if (heldDir) { this.autoPath = []; this.autoGoal = null; this.tryStep(heldDir); }
      else if (this.autoPath.length > 0) {
        const [nx, ny] = this.autoPath[0];
        const name = Object.keys(DIR).find((n) => p.cellX + DIR[n].dx === nx && p.cellY + DIR[n].dy === ny);
        if (name && this.tryStep(name)) this.autoPath.shift();
        else this.autoPath = [];
      }
    }
    p.moving = Boolean(p.target);
    if (this.moveActor(p, dt, PLAYER_SPEED) && p.moving) this.onEnterCell(p.cellX, p.cellY);
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.pop();
    const distFromPlayer = distanceField(this.maze, p.cellX, p.cellY);
    let nearest = Infinity;
    for (const g of this.guardians) {
      this.updateGuardian(g, dt, distFromPlayer);
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      nearest = Math.min(nearest, d);
      if (d < 0.46) this.hurt(g);
    }
    if (nearest < 2.4 && this.warnCooldown <= 0 && p.invuln <= 0) {
      this.emit('warn');
      this.warnCooldown = 0.9;
    }
    this.nearestGuardian = nearest;
  }

  /** Direction + walking distance to the current objective, for the HUD arrow. */
  objectiveGuide() {
    const goal = this.hasKey ? this.exit : this.key;
    const path = findPath(this.maze, this.player.cellX, this.player.cellY, goal.x, goal.y);
    const steps = path ? path.length : 0;
    const angle = Math.atan2(goal.y - this.player.y, goal.x - this.player.x);
    return { steps, angle, label: this.hasKey ? 'EXIT' : 'KEY' };
  }

  formatTime(seconds = this.time) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}
