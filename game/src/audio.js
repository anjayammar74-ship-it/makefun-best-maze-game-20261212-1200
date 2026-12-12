// Procedural WebAudio sound for Lumen Hollow: no audio files, every note is
// synthesised. A soft two-oscillator pad hums under the maze; short blips mark
// steps, shards, the key, the gate, a guardian's touch and the win fanfare.
export class MazeAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.padNodes = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    try {
      this.ctx = new window.AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    return this.enabled;
  }

  tone(freq, seconds, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + seconds);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  step() { this.tone(190 + Math.random() * 40, 0.07, { type: 'triangle', gain: 0.035 }); }
  bump() { this.tone(96, 0.1, { type: 'triangle', gain: 0.07, slide: -30 }); }
  shard(combo = 0) { this.tone(880 + combo * 70, 0.16, { gain: 0.11 }); this.tone(1320 + combo * 70, 0.2, { gain: 0.06, delay: 0.05 }); }
  gem() { [1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.22, { gain: 0.1, delay: i * 0.07 })); }
  key() { [659, 880, 1174].forEach((f, i) => this.tone(f, 0.26, { type: 'triangle', gain: 0.13, delay: i * 0.09 })); }
  gate() { this.tone(196, 0.5, { type: 'sawtooth', gain: 0.05, slide: 160 }); this.tone(523, 0.4, { gain: 0.1, delay: 0.18 }); }
  locked() { this.tone(220, 0.14, { type: 'square', gain: 0.05 }); this.tone(185, 0.18, { type: 'square', gain: 0.05, delay: 0.13 }); }
  hurt() { this.tone(320, 0.32, { type: 'sawtooth', gain: 0.11, slide: -210 }); }
  heart() { this.tone(587, 0.2, { gain: 0.1 }); this.tone(880, 0.28, { gain: 0.1, delay: 0.1 }); }
  warn() { this.tone(740, 0.09, { type: 'triangle', gain: 0.045 }); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.42, { type: 'triangle', gain: 0.13, delay: i * 0.11 })); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.11, delay: i * 0.16 })); }

  startPad() {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx || this.padNodes) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.028;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    const oscs = [130.81, 196.0, 261.63].map((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = i * 4 - 4;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gain).connect(this.master);
    this.padNodes = { oscs, gain };
  }
}
