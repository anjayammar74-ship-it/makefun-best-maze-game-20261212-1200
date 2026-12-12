// Canvas rendering for Lumen Hollow: a lantern-lit maze seen from above.
// Explored cells are bright, remembered cells dim, unseen cells are silhouettes;
// the minimap fills with the same explored set, so the map visibly grows.
import { cellKey } from './maze.js';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class MazeRenderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimap;
    this.mapCtx = minimap.getContext('2d');
    this.cell = 52;
    this.camX = 0;
    this.camY = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(320, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(320, Math.round(rect.height * dpr));
    this.dpr = dpr;
    const m = this.minimap.getBoundingClientRect();
    this.minimap.width = Math.round(m.width * dpr);
    this.minimap.height = Math.round(m.height * dpr);
  }

  draw(game, now) {
    const { ctx, canvas } = this;
    const theme = game.cfg.theme;
    const W = canvas.width; const H = canvas.height;
    // Camera: show about 15 columns, follow the keeper, clamp to the maze.
    this.cell = Math.max(30, Math.min(W / 15.5, H / 11.5));
    const viewCols = W / this.cell; const viewRows = H / this.cell;
    const targetX = Math.min(Math.max(game.player.x + 0.5 - viewCols / 2, 0), Math.max(0, game.cfg.cols - viewCols));
    const targetY = Math.min(Math.max(game.player.y + 0.5 - viewRows / 2, 0), Math.max(0, game.cfg.rows - viewRows));
    this.camX += (targetX - this.camX) * 0.16;
    this.camY += (targetY - this.camY) * 0.16;
    if (Math.abs(targetX - this.camX) > 6) this.camX = targetX;
    if (Math.abs(targetY - this.camY) > 6) this.camY = targetY;
    const shake = game.shake > 0 ? game.shake * 14 : 0;
    const ox = -this.camX * this.cell + (shake ? (Math.random() - 0.5) * shake : 0);
    const oy = -this.camY * this.cell + (shake ? (Math.random() - 0.5) * shake : 0);
    const px = (x) => ox + x * this.cell;
    const py = (y) => oy + y * this.cell;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, theme.fog); bg.addColorStop(1, theme.floor);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const x0 = Math.max(0, Math.floor(this.camX) - 1);
    const y0 = Math.max(0, Math.floor(this.camY) - 1);
    const x1 = Math.min(game.cfg.cols - 1, Math.ceil(this.camX + viewCols) + 1);
    const y1 = Math.min(game.cfg.rows - 1, Math.ceil(this.camY + viewRows) + 1);

    // Floors: checker stone with speckles; the walked route glows faintly.
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const explored = game.explored.has(cellKey(x, y));
        ctx.fillStyle = (x + y) % 2 === 0 ? theme.floor : theme.floorAlt;
        ctx.fillRect(px(x), py(y), this.cell + 1, this.cell + 1);
        if (explored) {
          ctx.fillStyle = 'rgba(255,233,168,0.055)';
          ctx.fillRect(px(x), py(y), this.cell, this.cell);
          for (let i = 0; i < 3; i += 1) {
            const sx = px(x) + hash2(x * 3 + i, y) * this.cell;
            const sy = py(y) + hash2(x, y * 3 + i) * this.cell;
            ctx.fillStyle = 'rgba(255,255,255,0.07)';
            ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 6.29); ctx.fill();
          }
        }
      }
    }
    // Auto-walk route dots (click-to-walk) so mouse players see their plan.
    ctx.fillStyle = 'rgba(255,209,102,0.75)';
    for (const [x, y] of game.autoPath) {
      ctx.beginPath(); ctx.arc(px(x + 0.5), py(y + 0.5), 3.4, 0, 6.29); ctx.fill();
    }

    this.drawItems(game, px, py, now);
    this.drawExit(game, px, py, now);
    this.drawStart(game, px, py, now);
    this.drawWalls(game, px, py, x0, y0, x1, y1, now);
    for (const g of game.guardians) this.drawGuardian(game, g, px, py, now);
    this.drawPlayer(game, px, py, now);
    this.drawParticles(game, px, py);
    this.drawFireflies(game, px, py, now);
    this.drawLighting(game, px, py, W, H, now);
    this.drawMinimap(game, now);
  }

  drawWalls(game, px, py, x0, y0, x1, y1, now) {
    const { ctx } = this;
    const theme = game.cfg.theme;
    const t = this.cell * 0.30; // hedge thickness
    const segments = [];
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const w = game.maze.walls[y * game.cfg.cols + x];
        if (w & 1) segments.push([px(x) - t / 2, py(y) - t / 2, this.cell + t, t, x, y, 0]);
        if (w & 8) segments.push([px(x) - t / 2, py(y) - t / 2, t, this.cell + t, x, y, 1]);
        if (y === game.cfg.rows - 1 && (w & 4)) segments.push([px(x) - t / 2, py(y + 1) - t / 2, this.cell + t, t, x, y, 2]);
        if (x === game.cfg.cols - 1 && (w & 2)) segments.push([px(x + 1) - t / 2, py(y) - t / 2, t, this.cell + t, x, y, 3]);
      }
    }
    for (const [sx, sy, sw, sh, cx, cy] of segments) {
      const explored = game.explored.has(cellKey(cx, cy));
      const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      grad.addColorStop(0, explored ? theme.wallEdge : theme.wallTop);
      grad.addColorStop(0.35, theme.wallTop);
      grad.addColorStop(1, theme.wall);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, sx + 2, sy + 4, sw, sh, t * 0.42); ctx.fill();
      ctx.fillStyle = grad;
      roundRect(ctx, sx, sy, sw, sh, t * 0.42); ctx.fill();
      // Leaf / crystal speckles along the hedge, fixed per segment.
      const along = Math.max(sw, sh);
      const count = Math.max(2, Math.round(along / 16));
      for (let i = 0; i < count; i += 1) {
        const f = (i + 0.5) / count;
        const lx = sx + (sw > sh ? f * sw : hash2(cx + i, cy) * sw);
        const ly = sy + (sh > sw ? f * sh : hash2(cx, cy + i) * sh * 0.7);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.arc(lx, ly, 2 + hash2(cx * 7 + i, cy * 5) * 2.6, 0, 6.29); ctx.fill();
      }
    }
    void now;
  }

  drawItems(game, px, py, now) {
    const { ctx } = this;
    for (const item of game.items.values()) {
      if (item.taken || !game.explored.has(cellKey(item.x, item.y))) continue;
      const cx = px(item.x + 0.5); const cy = py(item.y + 0.5) + Math.sin(now / 420 + item.phase) * 3;
      const r = this.cell * 0.20;
      ctx.save();
      ctx.shadowColor = item.type === 'heart' ? '#ff7b9c' : '#ffd166';
      ctx.shadowBlur = 14;
      if (item.type === 'shard') {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.62, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.62, cy);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.28, 0, 6.29); ctx.fill();
      } else if (item.type === 'gem') {
        ctx.fillStyle = '#39d8b4';
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 + now / 1400;
          const vx = cx + Math.cos(a) * r; const vy = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d9fff4';
        ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.22, 0, 6.29); ctx.fill();
      } else if (item.type === 'heart') {
        ctx.fillStyle = '#ff5d7e';
        ctx.beginPath();
        ctx.moveTo(cx, cy + r * 0.85);
        ctx.bezierCurveTo(cx - r * 1.5, cy - r * 0.1, cx - r * 0.7, cy - r * 1.25, cx, cy - r * 0.35);
        ctx.bezierCurveTo(cx + r * 0.7, cy - r * 1.25, cx + r * 1.5, cy - r * 0.1, cx, cy + r * 0.85);
        ctx.fill();
      } else if (item.type === 'hourglass') {
        ctx.strokeStyle = '#8ef6ff'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.7, cy - r); ctx.lineTo(cx + r * 0.7, cy - r);
        ctx.lineTo(cx - r * 0.7, cy + r); ctx.lineTo(cx + r * 0.7, cy + r);
        ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#8ef6ff';
        ctx.beginPath(); ctx.arc(cx, cy + r * 0.45, r * 0.3, 0, 6.29); ctx.fill();
      }
      ctx.restore();
    }
    // The brass key: big, golden, unmistakable.
    if (!game.key.taken && game.explored.has(cellKey(game.key.x, game.key.y))) {
      const cx = px(game.key.x + 0.5); const cy = py(game.key.y + 0.5) + Math.sin(now / 360) * 3;
      const r = this.cell * 0.30;
      ctx.save();
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 22;
      ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = Math.max(3, this.cell * 0.09);
      ctx.beginPath(); ctx.arc(cx - r * 0.55, cy, r * 0.52, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.1, cy); ctx.lineTo(cx + r * 1.05, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.72, cy); ctx.lineTo(cx + r * 0.72, cy + r * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 1.05, cy); ctx.lineTo(cx + r * 1.05, cy + r * 0.68); ctx.stroke();
      ctx.restore();
      this.label(cx, cy - r - 8, 'KEY', '#ffe9a8');
    }
  }

  label(x, y, text, color) {
    const { ctx } = this;
    ctx.save();
    ctx.font = `800 ${Math.max(11, this.cell * 0.26)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 14;
    x = Math.min(Math.max(x, w / 2 + 4), this.canvas.width - w / 2 - 4);
    y = Math.min(Math.max(y, 18), this.canvas.height - 8);
    ctx.fillStyle = 'rgba(5,16,12,0.78)';
    roundRect(ctx, x - w / 2, y - 13, w, 20, 9); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 2);
    ctx.restore();
  }

  drawExit(game, px, py, now) {
    const { ctx } = this;
    const cx = px(game.exit.x + 0.5); const cy = py(game.exit.y + 0.5);
    const w = this.cell * 0.78; const h = this.cell * 0.92;
    const pulse = 0.75 + Math.sin(now / 380) * 0.25;
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.cell * 1.5);
    glow.addColorStop(0, `rgba(255,209,102,${0.5 * pulse})`);
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - this.cell * 1.5, cy - this.cell * 1.5, this.cell * 3, this.cell * 3);
    // Stone arch + glowing doorway.
    ctx.fillStyle = '#3a2c14';
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.42); ctx.fill();
    const door = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
    door.addColorStop(0, game.hasKey ? '#fff7d6' : '#8a6a2f');
    door.addColorStop(1, game.hasKey ? '#ffb84d' : '#5c451c');
    ctx.fillStyle = door;
    roundRect(ctx, cx - w * 0.36, cy - h * 0.38, w * 0.72, h * 0.82, w * 0.32); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.4;
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.42); ctx.stroke();
    if (!game.hasKey) {
      // Padlock on the gate until the key is found.
      ctx.fillStyle = '#2b2110';
      roundRect(ctx, cx - 9, cy - 2, 18, 16, 4); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - 2, 7, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx, cy + 6, 3, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 5; i += 1) {
        const sx = cx + Math.sin(now / 300 + i * 1.7) * w * 0.28;
        const sy = cy - h * 0.3 + ((now / 9 + i * 23) % (h * 0.65));
        ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, 6.29); ctx.fill();
      }
    }
    ctx.restore();
    this.label(cx, cy - h / 2 - 10, game.hasKey ? 'EXIT — OPEN' : 'EXIT — LOCKED', '#ffe9a8');
  }

  drawStart(game, px, py, now) {
    const { ctx } = this;
    const cx = px(game.start.x + 0.5); const cy = py(game.start.y + 0.5);
    ctx.save();
    ctx.strokeStyle = 'rgba(142,246,255,0.8)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, this.cell * 0.34 + Math.sin(now / 500) * 1.5, 0, 6.29); ctx.stroke();
    ctx.restore();
    this.label(cx, cy + this.cell * 0.52, 'START', '#8ef6ff');
  }

  drawPlayer(game, px, py, now) {
    const { ctx } = this;
    const p = game.player;
    if (p.invuln > 0 && Math.floor(now / 110) % 2 === 0 && game.screen === 'play') ctx.globalAlpha = 0.45;
    const cx = px(p.x + 0.5); const cy = py(p.y + 0.5);
    const bob = p.moving ? Math.sin(now / 70) * 2.2 : Math.sin(now / 480) * 1.2;
    const r = this.cell * 0.30;
    // Lantern light pool.
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.cell * 2.1);
    glow.addColorStop(0, 'rgba(255,220,140,0.34)');
    glow.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - this.cell * 2.1, cy - this.cell * 2.1, this.cell * 4.2, this.cell * 4.2);
    // Shadow + cloak.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.85, r * 0.32, 0, 0, 6.29); ctx.fill();
    const cloak = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    cloak.addColorStop(0, '#ff9e5e'); cloak.addColorStop(1, '#c94f2e');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.15 + bob);
    ctx.bezierCurveTo(cx + r * 1.05, cy - r * 0.5 + bob, cx + r * 0.9, cy + r * 0.9, cx + r * 0.45, cy + r);
    ctx.lineTo(cx - r * 0.45, cy + r);
    ctx.bezierCurveTo(cx - r * 0.9, cy + r * 0.9, cx - r * 1.05, cy - r * 0.5 + bob, cx, cy - r * 1.15 + bob);
    ctx.fill();
    // Hood + face.
    ctx.fillStyle = '#ffe3c2';
    ctx.beginPath(); ctx.arc(cx, cy - r * 0.42 + bob, r * 0.52, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a2d18';
    ctx.beginPath(); ctx.arc(cx, cy - r * 0.62 + bob, r * 0.58, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    const look = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] }[p.facing] || [1, 0];
    ctx.fillStyle = '#2b1608';
    ctx.beginPath(); ctx.arc(cx - r * 0.2 + look[0] * 2.4, cy - r * 0.4 + bob + look[1] * 2, 2.2, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.2 + look[0] * 2.4, cy - r * 0.4 + bob + look[1] * 2, 2.2, 0, 6.29); ctx.fill();
    // Lantern in hand, swinging as she walks.
    const swing = Math.sin(now / (p.moving ? 95 : 520)) * 4;
    const lx = cx + r * 0.95; const ly = cy + r * 0.28 + swing * 0.4;
    ctx.strokeStyle = '#5c451c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + r * 0.55, cy + r * 0.05 + bob); ctx.lineTo(lx, ly - 7); ctx.stroke();
    ctx.save();
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffdf8a';
    roundRect(ctx, lx - 6, ly - 7, 12, 15, 4); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 1.6;
    roundRect(ctx, lx - 6, ly - 7, 12, 15, 4); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawGuardian(game, g, px, py, now) {
    const { ctx } = this;
    const cx = px(g.x + 0.5); const cy = py(g.y + 0.5) + Math.sin(now / 300 + g.phase) * 3;
    const r = this.cell * 0.34;
    const flap = Math.sin(now / 90 + g.phase) * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,24,0.42)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 1.15, r * 0.9, r * 0.3, 0, 0, 6.29); ctx.fill();
    // Moth wings.
    for (const side of [-1, 1]) {
      ctx.fillStyle = g.chasing ? 'rgba(122,44,90,0.88)' : 'rgba(74,52,120,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.2);
      ctx.bezierCurveTo(cx + side * r * 1.7, cy - r * (0.9 + flap * 0.4), cx + side * r * 1.85, cy + r * 0.45, cx + side * r * 0.55, cy + r * 0.55);
      ctx.bezierCurveTo(cx + side * r * 0.25, cy + r * 0.2, cx, cy, cx, cy - r * 0.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.5)';
      ctx.beginPath(); ctx.arc(cx + side * r * 1.15, cy - r * 0.15, r * 0.16, 0, 6.29); ctx.fill();
    }
    // Body + horns + eyes.
    const body = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    body.addColorStop(0, '#34245e'); body.addColorStop(1, '#120a28');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.72, r * 0.95, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#0d0720'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 0.35, cy - r * 0.8);
      ctx.quadraticCurveTo(cx + side * r * 0.85, cy - r * 1.35, cx + side * r * 0.55, cy - r * 1.55);
      ctx.stroke();
    }
    ctx.save();
    ctx.shadowColor = '#ff4d6d'; ctx.shadowBlur = g.chasing ? 16 : 8;
    ctx.fillStyle = g.chasing ? '#ff4d6d' : '#ffb3c1';
    ctx.beginPath(); ctx.arc(cx - r * 0.28, cy - r * 0.25, r * 0.14, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.28, cy - r * 0.25, r * 0.14, 0, 6.29); ctx.fill();
    ctx.restore();
    if (g.chasing) this.label(cx, cy - r * 1.95, '!', '#ff8fa3');
    ctx.restore();
    void game;
  }

  drawParticles(game, px, py) {
    const { ctx } = this;
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.size * this.cell, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `800 ${Math.max(13, this.cell * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = '#0a1a12';
      ctx.fillText(f.text, px(f.x) + 1.5, py(f.y) + 1.5);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(f.text, px(f.x), py(f.y));
    }
    ctx.globalAlpha = 1;
  }

  drawFireflies(game, px, py, now) {
    const { ctx } = this;
    for (const f of game.fireflies) {
      const x = f.x + Math.sin(f.phase + now / 2400) * 0.7;
      const y = f.y + Math.cos(f.phase * 1.3 + now / 2900) * 0.7;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now / 620 + f.phase * 3));
      ctx.fillStyle = `rgba(255,240,170,${0.55 * twinkle})`;
      ctx.beginPath(); ctx.arc(px(x), py(y), 2.1, 0, 6.29); ctx.fill();
    }
  }

  drawLighting(game, px, py, W, H, now) {
    const { ctx } = this;
    const cx = px(game.player.x + 0.5); const cy = py(game.player.y + 0.5);
    const flicker = 1 + Math.sin(now / 170) * 0.02 + Math.sin(now / 63) * 0.012;
    const dark = ctx.createRadialGradient(cx, cy, this.cell * 2.6 * flicker, cx, cy, this.cell * 8.6);
    dark.addColorStop(0, 'rgba(2,8,6,0)');
    dark.addColorStop(0.72, 'rgba(2,8,6,0.34)');
    dark.addColorStop(1, 'rgba(2,8,6,0.72)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, W, H);
  }

  drawMinimap(game, now) {
    const ctx = this.mapCtx;
    const W = this.minimap.width; const H = this.minimap.height;
    if (!W || !H) return;
    const theme = game.cfg.theme;
    ctx.fillStyle = '#07140f';
    ctx.fillRect(0, 0, W, H);
    const cw = W / game.cfg.cols; const ch = H / game.cfg.rows;
    for (let y = 0; y < game.cfg.rows; y += 1) {
      for (let x = 0; x < game.cfg.cols; x += 1) {
        if (!game.explored.has(cellKey(x, y))) continue;
        ctx.fillStyle = (x + y) % 2 === 0 ? theme.path : theme.floorAlt;
        ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
      }
    }
    ctx.strokeStyle = theme.wallEdge;
    ctx.lineWidth = Math.max(1.4, cw * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = 0; y < game.cfg.rows; y += 1) {
      for (let x = 0; x < game.cfg.cols; x += 1) {
        if (!game.explored.has(cellKey(x, y))) continue;
        const w = game.maze.walls[y * game.cfg.cols + x];
        if (w & 1) { ctx.moveTo(x * cw, y * ch); ctx.lineTo((x + 1) * cw, y * ch); }
        if (w & 8) { ctx.moveTo(x * cw, y * ch); ctx.lineTo(x * cw, (y + 1) * ch); }
        if (w & 4) { ctx.moveTo(x * cw, (y + 1) * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); }
        if (w & 2) { ctx.moveTo((x + 1) * cw, y * ch); ctx.lineTo((x + 1) * cw, (y + 1) * ch); }
      }
    }
    ctx.stroke();
    const dot = (x, y, color, r, ring = false) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc((x + 0.5) * cw, (y + 0.5) * ch, r, 0, 6.29); ctx.fill();
      if (ring) {
        ctx.strokeStyle = color; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc((x + 0.5) * cw, (y + 0.5) * ch, r + 3 + Math.sin(now / 300) * 1.4, 0, 6.29); ctx.stroke();
      }
    };
    for (const item of game.items.values()) {
      if (!item.taken && game.explored.has(cellKey(item.x, item.y))) {
        dot(item.x, item.y, item.type === 'heart' ? '#ff7b9c' : item.type === 'gem' ? '#39d8b4' : '#ffd166', 2.2);
      }
    }
    if (!game.key.taken && game.explored.has(cellKey(game.key.x, game.key.y))) dot(game.key.x, game.key.y, '#ffcf4d', 4.4, true);
    dot(game.exit.x, game.exit.y, '#ffe9a8', 5, true);
    ctx.font = `800 ${Math.max(9, cw * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07140f';
    ctx.fillText('E', (game.exit.x + 0.5) * cw, (game.exit.y + 0.5) * ch + 3.5);
    for (const g of game.guardians) {
      if (game.explored.has(cellKey(g.cellX, g.cellY))) dot(g.x, g.y, '#ff4d6d', 3.6, g.chasing);
    }
    dot(game.player.x, game.player.y, '#ffffff', 4.6, true);
    dot(game.player.x, game.player.y, '#ff9e5e', 3);
  }
}
