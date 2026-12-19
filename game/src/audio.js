// audio.js — WebAudio oscillator only: engine drone that tracks rpm, stall horn, gate chime,
// touchdown thunk. Starts muted until the first keypress, per browser autoplay rules.

export class Audio {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = true;
    this.nodes = null;
  }

  start() {
    if (this.started) return;
    this.started = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // engine: a saw and a square an octave apart, filtered into a drone
    const body = ctx.createOscillator();
    body.type = 'sawtooth';
    body.frequency.value = 60;
    const buzz = ctx.createOscillator();
    buzz.type = 'square';
    buzz.frequency.value = 44;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    const engGain = ctx.createGain();
    engGain.gain.value = 0.10;
    body.connect(filter);
    buzz.connect(filter);
    filter.connect(engGain);
    engGain.connect(master);
    body.start();
    buzz.start();
    // the stall horn sits silent until it is needed
    const horn = ctx.createOscillator();
    horn.type = 'square';
    horn.frequency.value = 640;
    const hornGain = ctx.createGain();
    hornGain.gain.value = 0;
    horn.connect(hornGain);
    hornGain.connect(master);
    horn.start();
    this.nodes = { master, body, buzz, filter, engGain, horn, hornGain };
    this.muted = false;
    master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.25);
  }

  toggleMute() {
    if (!this.nodes) return;
    this.muted = !this.muted;
    this.nodes.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  update(s, live) {
    if (!this.nodes || !live) return;
    const n = this.nodes;
    const t = this.ctx.currentTime;
    const rpm = s.rpm || 0;
    n.body.frequency.setTargetAtTime(48 + rpm * 0.026, t, 0.1);
    n.buzz.frequency.setTargetAtTime(36 + rpm * 0.018, t, 0.1);
    n.filter.frequency.setTargetAtTime(380 + rpm * 0.34, t, 0.12);
    n.engGain.gain.setTargetAtTime(s.fuel > 0 ? 0.07 + s.throttle * 0.06 : 0.02, t, 0.15);
    const hornOn = s.stalled && s.fuel > 0;
    n.hornGain.gain.setTargetAtTime(hornOn ? 0.05 * (0.6 + 0.4 * Math.sin(performance.now() / 90)) : 0, t, 0.03);
  }

  chime(up = true) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 880, 1180].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = up ? f : f * 0.75;
      g.gain.setValueAtTime(0, t + i * 0.07);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.35);
      o.connect(g);
      g.connect(this.nodes.master);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.4);
    });
  }

  thunk() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g);
    g.connect(this.nodes.master);
    o.start(t);
    o.stop(t + 0.32);
  }

  crash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = 0.6 * ctx.sampleRate | 0;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    src.connect(g);
    g.connect(this.nodes.master);
    src.start(t);
  }
}
