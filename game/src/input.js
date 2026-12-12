// Input for Lumen Hollow: WASD / arrow keys held to walk (with a queued turn so
// corners feel instant), click or tap a corridor to pathfind there, swipe on
// touch screens, and on-screen buttons for small windows.
const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export class MazeInput {
  constructor(canvas, renderer, game, hooks) {
    this.held = [];
    this.hooks = hooks;
    window.addEventListener('keydown', (event) => {
      const dir = KEY_DIRS[event.code];
      if (dir) {
        event.preventDefault();
        if (!this.held.includes(dir)) this.held.push(dir);
        hooks.onAnyInput();
        return;
      }
      if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); hooks.onConfirm(); }
      if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
      if (event.code === 'KeyM') hooks.onMute();
      if (event.code === 'KeyR') hooks.onRestart();
      if (event.code === 'KeyH') hooks.onHelp();
    });
    window.addEventListener('keyup', (event) => {
      const dir = KEY_DIRS[event.code];
      if (dir) this.held = this.held.filter((d) => d !== dir);
    });
    window.addEventListener('blur', () => { this.held = []; });

    let touchStart = null;
    canvas.addEventListener('pointerdown', (event) => {
      hooks.onAnyInput();
      touchStart = { x: event.clientX, y: event.clientY, time: performance.now() };
    });
    canvas.addEventListener('pointerup', (event) => {
      if (!touchStart) return;
      const dx = event.clientX - touchStart.x;
      const dy = event.clientY - touchStart.y;
      const dist = Math.hypot(dx, dy);
      touchStart = null;
      if (dist > 36) {
        // Swipe: walk that way until another swipe or a key press.
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
        this.held = [dir];
        setTimeout(() => { this.held = this.held.filter((d) => d !== dir); }, 650);
        return;
      }
      // Click / tap: convert to a maze cell and pathfind there.
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const cellX = Math.floor(renderer.camX + ((event.clientX - rect.left) * scaleX) / renderer.cell);
      const cellY = Math.floor(renderer.camY + ((event.clientY - rect.top) * scaleY) / renderer.cell);
      if (cellX >= 0 && cellY >= 0 && cellX < game.cfg.cols && cellY < game.cfg.rows) {
        if (game.walkTo(cellX, cellY)) hooks.onWalkTarget(cellX, cellY);
      }
    });

    for (const button of document.querySelectorAll('[data-dir]')) {
      const dir = button.getAttribute('data-dir');
      const press = (event) => { event.preventDefault(); hooks.onAnyInput(); if (!this.held.includes(dir)) this.held.push(dir); };
      const release = () => { this.held = this.held.filter((d) => d !== dir); };
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointerleave', release);
      button.addEventListener('pointercancel', release);
    }
  }

  get direction() {
    return this.held.length > 0 ? this.held[this.held.length - 1] : null;
  }
}
