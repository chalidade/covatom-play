/** All sound is synthesised here: engine, whistle, coins, cat, and an original koplo-style loop that stops when the attendant looks. */
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
class Audio {
  private ctx: AudioContext | null = null; private out!: DynamicsCompressorNode; private tap: MediaStreamAudioDestinationNode | null = null; private master!: GainNode; private music!: GainNode; private lp!: BiquadFilterNode; private noise!: AudioBuffer; private eng!: { o: OscillatorNode; o2: OscillatorNode; am: OscillatorNode; g: GainNode; f: BiquadFilterNode }; private amb!: GainNode;
  private pos = 0; private next = 0; private playing = false; private held = false; enabled = true; musicOn = true; bpm = 138;
  unlock(): void {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!AC) return; const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = this.enabled ? 0.9 : 0; const comp = c.createDynamicsCompressor(); this.out = comp; this.master.connect(comp).connect(c.destination); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 9000; this.music = c.createGain(); this.music.gain.value = 0.34; this.lp.connect(this.music).connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const o = c.createOscillator(), o2 = c.createOscillator(), am = c.createOscillator(), amg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter(), t = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; am.type = 'sawtooth'; o.frequency.value = 52; o2.frequency.value = 26; am.frequency.value = 13; amg.gain.value = 0.5; t.gain.value = 0.6; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; am.connect(amg).connect(t.gain); o.connect(t); o2.connect(t); t.connect(f).connect(g).connect(this.master); o.start(); o2.start(); am.start(); this.eng = { o, o2, am, g, f };
    const a = c.createBufferSource(); a.buffer = this.noise; a.loop = true; const af = c.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 320; this.amb = c.createGain(); this.amb.gain.value = 0.035; a.connect(af).connect(this.amb).connect(this.master); a.start();
  }
  setEnabled(v: boolean): void { this.enabled = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.02); }
  suspend(): void { void this.ctx?.suspend(); }
  resume(): void { void this.ctx?.resume(); }
  engine(speed: number, gas: boolean, on: boolean): void { if (!this.ctx) return; const t = this.ctx.currentTime, r = speed / 5.2, e = this.eng, hz = 46 + r * 88 + (gas ? 18 : 0); e.o.frequency.setTargetAtTime(hz, t, 0.07); e.o2.frequency.setTargetAtTime(hz / 2, t, 0.07); e.am.frequency.setTargetAtTime(hz / 4, t, 0.07); e.f.frequency.setTargetAtTime(230 + r * 700 + (gas ? 320 : 0), t, 0.06); e.g.gain.setTargetAtTime(on ? 0.05 + r * 0.05 + (gas ? 0.035 : 0) : 0, t, 0.05); }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, dest?: AudioNode): void { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(dest ?? this.master); o.start(t); o.stop(t + dur + 0.03); }
  private hiss(type: BiquadFilterType, f: number, q: number, dur: number, vol: number, at = 0, dest?: AudioNode): void { const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(dest ?? this.master); s.start(t, Math.random() * 0.5, dur + 0.05); }
  whistle(long = true): void { const c = this.ctx; if (!c) return; const t = c.currentTime, dur = long ? 0.95 : 0.3, g = c.createGain(), am = c.createOscillator(), ag = c.createGain(); am.type = 'triangle'; am.frequency.value = 34; ag.gain.value = 0.09; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.03); g.gain.setValueAtTime(0.13, t + dur - 0.08); g.gain.linearRampToValueAtTime(0, t + dur); am.connect(ag).connect(g.gain); am.start(t); am.stop(t + dur); for (const f of [2870, 3010]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(f * 0.93, t); o.frequency.linearRampToValueAtTime(f, t + 0.06); const lg = c.createGain(); lg.gain.value = 0.5; o.connect(lg).connect(g); o.start(t); o.stop(t + dur); } g.connect(this.master); this.hiss('bandpass', 3000, 2, dur, 0.05); }
  /** What the player hears, for the video clip. */
  stream(): MediaStream | null { if (!this.ctx) return null; if (!this.tap) { this.tap = this.ctx.createMediaStreamDestination(); this.out.connect(this.tap); } return this.tap.stream; }
  coin(n = 0): void { const f = 1180 * 2 ** (Math.min(n, 9) / 12); this.tone('square', f, f, 0.07, 0.05); this.tone('square', f * 1.5, f * 1.5, 0.2, 0.05, 0.06); }
  near(n: number): void { const b = 660 * 2 ** (Math.min(n, 8) / 12); [0, 4, 7, 12].forEach((s, i) => this.tone('triangle', b * 2 ** (s / 12), b * 2 ** (s / 12), 0.16, 0.14, i * 0.05)); }
  win(): void { [0, 4, 7, 12, 16].forEach((s, i) => this.tone('sawtooth', mtof(64 + s), mtof(64 + s), 0.18, 0.06, i * 0.07)); this.hiss('highpass', 6000, 0.7, 0.4, 0.06, 0.28); }
  tell(): void { this.tone('triangle', 520, 780, 0.12, 0.12); }
  brake(v: number): void { this.hiss('bandpass', 2300, 5, 0.22, 0.05 * v); }
  meow(): void { const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(860, t + 0.13); o.frequency.linearRampToValueAtTime(430, t + 0.5); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2100, t + 0.16); f.frequency.linearRampToValueAtTime(800, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.06); g.gain.linearRampToValueAtTime(0.0001, t + 0.52); o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + 0.55); }
  clang(): void { [1, 1.51, 2.3, 3.1].forEach((k) => this.tone('square', 640 * k, 600 * k, 0.35, 0.04)); this.hiss('highpass', 3000, 1, 0.25, 0.12); }
  horn(): void { for (const f of [430, 540]) this.tone('square', f, f, 0.22, 0.05); }
  click(): void { this.tone('triangle', 900, 700, 0.05, 0.08); }
  rain(on: boolean): void { if (this.ctx) this.amb.gain.setTargetAtTime(on ? 0.2 : 0.035, this.ctx.currentTime, 0.6); }
  whoosh(): void { this.hiss('bandpass', 900, 1.2, 0.16, 0.1); }
  thud(): void { this.tone('sine', 150, 50, 0.18, 0.5); this.hiss('lowpass', 900, 0.8, 0.2, 0.35); }
  power(): void { [0, 7, 12, 19].forEach((s, i) => this.tone('square', 523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.13, 0.05, i * 0.055)); }
  good(): void { this.tone('triangle', 784, 784, 0.1, 0.16); this.tone('triangle', 1175, 1175, 0.2, 0.16, 0.08); }
  bad(): void { this.tone('sawtooth', 220, 150, 0.25, 0.1); }
  step(): void { this.hiss('lowpass', 500, 1, 0.06, 0.16); }
  siren(): void { for (let i = 0; i < 4; i++) this.tone('sine', i % 2 ? 960 : 720, i % 2 ? 960 : 720, 0.22, 0.09, i * 0.23); }
  startMusic(): void { this.playing = true; this.held = false; this.pos = 0; if (this.ctx) this.next = this.ctx.currentTime + 0.05; }
  stopMusic(): void { this.playing = false; }
  /** The music dips on the warning and stops dead while he is looking. */
  hold(level: 0 | 1 | 2): void { if (!this.ctx) return; const t = this.ctx.currentTime; this.held = level === 2; this.lp.frequency.setTargetAtTime(level === 0 ? 9000 : level === 1 ? 600 : 200, t, 0.05); this.music.gain.setTargetAtTime(level === 2 || !this.musicOn ? 0 : 0.34, t, level === 2 ? 0.03 : 0.05); }
  /** Call every frame: schedules a few steps ahead. 16 steps per bar at 138 BPM. */
  tick(): void {
    const c = this.ctx; if (!c || !this.playing || !this.musicOn || c.state !== 'running') return; const S = 60 / this.bpm / 4; if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
    while (this.next < c.currentTime + 0.12) {
      if (!this.held) {
        const at = this.next - c.currentTime, s = this.pos % 16, bar = Math.floor(this.pos / 16) % 8, d = this.lp, root = [45, 45, 50, 45, 52, 50, 45, 52][bar]!;
        if ([0, 6, 8, 14].includes(s)) this.tone('sine', 128, 46, 0.16, 0.7, at, d); // tung
        if ([3, 5, 10, 11, 13].includes(s)) { this.tone('sine', s === 13 ? 470 : 390, 300, 0.07, 0.38, at, d); this.hiss('bandpass', 1500, 3, 0.03, 0.18, at, d); } // tak
        if ([4, 12].includes(s)) { this.hiss('highpass', 1700, 0.8, 0.13, 0.32, at, d); this.tone('triangle', 210, 140, 0.09, 0.25, at, d); }
        this.hiss('highpass', 8500, 0.8, s % 4 === 2 ? 0.09 : 0.025, s % 4 === 2 ? 0.14 : 0.07, at, d);
        if ([0, 3, 6, 8, 11, 14].includes(s)) this.tone('sawtooth', mtof(root + (s === 11 ? 7 : s === 14 ? 10 : 0) - 12), mtof(root + (s === 11 ? 7 : s === 14 ? 10 : 0) - 12), 0.14, 0.26, at, d);
        if ([2, 6, 10, 14].includes(s)) for (const n of [0, bar === 2 || bar === 5 ? 3 : bar === 4 || bar === 7 ? 4 : 3, 7]) this.tone('square', mtof(root + 12 + n), mtof(root + 12 + n), 0.09, 0.055, at, d);
        const M: (number | 0)[][] = [[69, 0, 0, 72, 0, 71, 69, 0, 76, 0, 0, 74, 72, 0, 71, 0], [69, 0, 0, 0, 0, 64, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0], [74, 0, 0, 77, 0, 76, 74, 0, 72, 0, 0, 74, 0, 0, 72, 0], [71, 0, 72, 0, 69, 0, 0, 0, 0, 0, 64, 0, 67, 0, 68, 0], [76, 0, 0, 74, 0, 76, 80, 0, 76, 0, 0, 74, 72, 0, 71, 0], [74, 0, 72, 0, 74, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0], [72, 0, 0, 71, 0, 69, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0], [68, 0, 71, 0, 74, 0, 76, 0, 0, 0, 80, 0, 76, 0, 0, 0]];
        const n = M[bar]![s]!; if (n) { this.tone('triangle', mtof(n + 12) * 0.985, mtof(n + 12), 0.19, 0.2, at, d); this.tone('sine', mtof(n + 24), mtof(n + 24), 0.12, 0.05, at, d); }
      }
      this.pos++; this.next += S;
    }
  }
}
export const audio = new Audio();
