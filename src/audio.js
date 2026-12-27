// All sound is synthesised here. No audio files.
const TAU = Math.PI * 2;
export class Audio {
  constructor() { this.ready = false; this.loops = {}; }
  init() {
    if (this.ready) { this.ctx.resume(); return; } const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.sr = C.sampleRate;
    this.limit = C.createDynamicsCompressor(); this.limit.threshold.value = -8; this.limit.ratio.value = 14; this.limit.attack.value = .002; this.limit.release.value = .18; this.limit.connect(C.destination);
    this.master = C.createGain(); this.master.gain.value = this.volume ?? .85; this.master.connect(this.limit);
    this.duck = C.createGain(); this.duck.connect(this.master);                    // ambience bus: goes silent just before a scare
    this.rev = C.createConvolver(); this.rev.buffer = this.make(3.2, (t, i, d) => (Math.random() * 2 - 1) * Math.exp(-t * 2.1) * .5, 2); this.revIn = C.createGain(); this.revIn.gain.value = .38; this.revIn.connect(this.rev); this.rev.connect(this.master);
    this.bank(); this.ready = true;
  }
  make(sec, f, ch = 1) { const b = this.ctx.createBuffer(ch, sec * this.sr | 0, this.sr); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = f(i / this.sr, i, sec, c); } return b; }
  bank() {
    const sr = this.sr, N = () => Math.random() * 2 - 1, B = this.b = {}; const lp = (f) => { let y = 0; const a = 1 - Math.exp(-TAU * f / sr); return x => y += a * (x - y); }; const bp = (f, q) => { let l = 0, b = 0; return (x, F = f) => { const g = 2 * Math.sin(Math.PI * Math.min(F, sr / 6) / sr); l += g * b; const h = x - l - b / q; b += g * h; return b; }; };
    const loopFade = (b) => { for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), n = sr * .5 | 0, L = d.length; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * t + d[L - n + i] * (1 - t); } } b._end = b.duration - .5; return b; };
    { const f = [lp(160), lp(160)]; B.drone = loopFade(this.make(16, (t, i, s, c) => .22 * Math.sin(TAU * 36.7 * t + 2 * Math.sin(t * .39)) + .13 * Math.sin(TAU * (38.9 + c * .3) * t) + .08 * Math.sin(TAU * 55.3 * t + c) * (.5 + .5 * Math.sin(t * .8)) + f[c](N()) * .9, 2)); }
    { const f = [bp(500, 5), bp(660, 5)]; B.wind = loopFade(this.make(12, (t, i, s, c) => f[c](N() * .09, 380 + 260 * Math.sin(t * .52 + c) + 130 * Math.sin(t * 1.57)), 2)); }
    { const ps = [523, 554.4, 587.3, 622.3, 659.3, 698.5, 740, 1108.7]; B.strings = loopFade(this.make(10, (t, i, s, c) => { let v = 0; ps.forEach((p, k) => { const q = p * (1 + .004 * Math.sin(t * (4.6 + k * .37) + k)); v += (((q * t + k * .13 + c * .2) % 1) * 2 - 1) * .035 * (.7 + .3 * Math.sin(t * (9 + k))); }); return v; }, 2)); }
    { const h = lp(5200); B.buzz = loopFade(this.make(3, (t) => { let v = 0; for (let k = 1; k < 12; k++) v += Math.sin(TAU * 120 * k * t + k) / k * (k % 2 ? 1 : .6); return h(v * .1 + N() * .015); })); }
    { const f1 = bp(700, 6), f2 = bp(1500, 8), f3 = bp(2900, 7); B.whisper = this.make(4.5, (t) => { const e = Math.max(0, Math.sin(t * 11.3) * Math.sin(t * 3.1 + 1)) * Math.min(1, t * 2) * Math.min(1, (4.5 - t) * 2), n = N() * e; return f1(n, 500 + 350 * Math.sin(t * 6)) * .5 + f2(n, 1400 + 500 * Math.sin(t * 4.3)) * .6 + f3(n) * .4; }); }
    const step = (hard) => { const l = lp(hard ? 900 : 380); return this.make(.28, t => l(N()) * Math.exp(-t * 34) * 1.6 + Math.sin(TAU * (72 - 90 * t) * t) * Math.exp(-t * 26) * .5); }; B.step = [0, 1, 2, 3].map(() => step(1)); B.mstep = [0, 1, 2].map(() => { const l = lp(300), k = bp(1800, 6); return this.make(.5, t => l(N()) * Math.exp(-t * 14) * 2.4 + Math.sin(TAU * 48 * t) * Math.exp(-t * 12) * .8 + k(N()) * Math.exp(-Math.pow((t - .12) * 40, 2)) * .5); });
    const creak = (L, f0, f1) => { const r = [bp(f0 * 5, 9), bp(f0 * 9.2, 12), bp(f0 * 14, 9)]; let ph = 0; return this.make(L, t => { const u = t / L, w = f0 + (f1 - f0) * u + 16 * Math.sin(t * 9) + 8 * Math.sin(t * 23); ph += w / sr; const imp = (ph % 1) < .06 ? 1 : 0; const e = Math.sin(Math.PI * u) ** .6 * (.6 + .4 * Math.sin(t * 13)); return (r[0](imp) + r[1](imp) * .8 + r[2](imp) * .5) * e * .5; }); }; B.creak = [creak(1.5, 58, 96), creak(1.1, 85, 44), creak(2, 36, 70)];
    { const l = lp(420), k = lp(3000); B.slam = this.make(1.4, t => l(N()) * Math.exp(-t * 9) * 4 + k(N()) * Math.exp(-t * 60) * .9 + Math.sin(TAU * (60 - 18 * t) * t) * Math.exp(-t * 7)); }
    { const l = lp(1400); B.knock = this.make(1.5, t => { let v = 0; for (const s of [0, .3, .6]) if (t > s) { const u = t - s; v += (l(N()) * 1.2 + Math.sin(TAU * 145 * u) * .8) * Math.exp(-u * 38); } return v; }); }
    { let ph = [0, 0, 0, 0, 0]; const w = bp(1700, 1.4), n = bp(3000, 1.6); B.scream = this.make(2.3, t => { const e = Math.min(1, t * 90) * Math.pow(Math.max(0, 1 - t / 2.3), .65), f = 620 + 560 * Math.min(1, t * 7) - 270 * t + 95 * Math.sin(t * 73) + 60 * Math.sin(t * 131); let v = 0; [1, 1.06, 1.49, 2.03, .5].forEach((m, k) => { ph[k] += f * m / sr; v += ((ph[k] % 1) * 2 - 1) * [.5, .45, .35, .3, .5][k]; }); const g = N() * (.55 + .45 * Math.sin(t * 190)); return Math.tanh((w(v) * 1.8 + v * .5 + n(g) * 1.2) * 2.2) * e * .95; }); }
    { const ps = [92, 97.5, 185, 196, 740, 784, 831, 880, 1480, 1568]; B.sting = this.make(2.6, t => { let v = 0; ps.forEach((p, k) => { v += (((p * (1 + .02 * Math.min(1, t)) * t + k * .1) % 1) * 2 - 1) * .11; }); return Math.tanh((v + N() * Math.exp(-t * 30)) * 2) * Math.min(1, t * 200) * Math.exp(-t * 1.5); }); }
    { const l = lp(90), k = lp(1200); B.thunder = this.make(5, t => (l(N()) * 9 + k(N()) * .5 * Math.exp(-t * 5)) * Math.exp(-t * .85) * (.6 + .4 * Math.sin(t * 5) * Math.sin(t * 2.3)) * Math.min(1, t * 9)); }
    B.heart = this.make(.42, t => (Math.sin(TAU * (56 - 40 * t) * t) * Math.exp(-t * 19) + (t > .17 ? .7 * Math.sin(TAU * (48 - 30 * (t - .17)) * (t - .17)) * Math.exp(-(t - .17) * 21) : 0)) * 1.3);
    { const k = bp(2600, 3); B.pop = this.make(.5, t => k(N()) * Math.exp(-t * 26) * 2 + (Math.random() < .008 * Math.exp(-t * 6) ? 1 : 0)); }
    { const a = bp(480, 3), c = bp(1150, 4); B.breath = this.make(2.7, t => { const e = t < 1.1 ? Math.sin(Math.PI * t / 1.1) * .6 : Math.sin(Math.PI * (t - 1.1) / 1.6); const r = .6 + .4 * Math.sign(Math.sin(TAU * 31 * t)); return (a(N()) + c(N()) * .5) * e * (t > 1.1 ? r : 1) * .7; }); }
    { let p = 0; const q = bp(420, 3), w = bp(980, 5); B.growl = this.make(3, t => { p += (41 + 9 * Math.sin(t * 5) + N() * 5) / sr; const s = (p % 1) * 2 - 1; return Math.tanh((q(s) + w(s) * .8 + s * .2) * 1.8) * Math.sin(Math.PI * t / 3); }); }
    { const h = bp(3600, .9), k = bp(1500, 1.2); let e = 0; B.paper = this.make(1.1, t => { if (Math.random() < .0022) e = .4 + Math.random() * .6; e *= .9992; const n = N(); return (h(n) + k(n) * .6) * (e * .55 + .1) * Math.sin(Math.PI * Math.min(1, t / 1.1)) ** .5; }); }
    B.click = this.make(.05, t => N() * Math.exp(-t * 190) * .8); B.beep = this.make(.09, t => Math.sin(TAU * 1450 * t) * .28 * Math.min(1, (.09 - t) * 90)); B.deny = this.make(.35, t => Math.sign(Math.sin(TAU * 150 * t)) * .15 * Math.exp(-t * 5));
    B.unlock = this.make(.9, t => (Math.sin(TAU * 2100 * t) * Math.exp(-t * 40) + (t > .2 ? N() * Math.exp(-(t - .2) * 60) + Math.sin(TAU * 310 * t) * Math.exp(-(t - .2) * 20) : 0)) * .5); B.key = this.make(.7, t => { let v = 0;[0, .09, .19, .31].forEach((s, i) => { if (t > s) v += (Math.sin(TAU * (3300 + i * 410) * t) + Math.sin(TAU * (5100 - i * 300) * t) * .6) * Math.exp(-(t - s) * 24); }); return v * .15; });
    { const l = lp(2600), h = bp(900, 1); B.rain = loopFade(this.make(6, (t, i, s, c) => (l(N()) * .35 + h(N()) * .15 + (Math.random() < .0012 ? N() * .7 : 0)) * .5, 2)); }
    { const l = lp(220); B.motor = loopFade(this.make(4, t => Math.sin(TAU * 47 * t) * .2 + Math.sin(TAU * 94.6 * t) * .1 + l(N()) * .5)); }
    B.bell = this.make(5, t => [1, 2.02, 2.4, 3.01, 4.1].reduce((v, m, k) => v + Math.sin(TAU * 131 * m * t) * Math.exp(-t * (.7 + k * .5)) / (k + 1), 0) * .5);
    { const mel = [76, 75, 76, 75, 76, 71, 74, 72, 69]; B.musicbox = this.make(7, t => { let v = 0; mel.forEach((n, k) => { const s = k * .62 + .06 * Math.sin(k * 5); if (t > s) { const u = t - s, f = 440 * 2 ** ((n - 69 + 12) / 12) * (1 - .013 * Math.sin(u * 3 + k)); v += (Math.sin(TAU * f * u) + .4 * Math.sin(TAU * f * 3.01 * u) * Math.exp(-u * 8)) * Math.exp(-u * 2.6); } }); return v * .17; }); }
    { let p = 0; const f1 = bp(900, 5), f2 = bp(2300, 6); B.child = this.make(2.2, t => { const k = Math.floor(t * 6.5), u = t * 6.5 - k; p += (430 + 60 * Math.sin(k * 2.4) - 70 * u) / sr; const s = ((p % 1) * 2 - 1) * Math.sin(Math.PI * Math.min(1, u * 1.4)) * (t < 1.9 ? 1 : 0); return (f1(s) + f2(s) * .6) * .35; }); }
  }
  play(name, { gain = 1, rate = 1, pos = null, dry = false, wet = 1, bus, delay = 0 } = {}) {
    if (!this.ready) return; const C = this.ctx; let b = this.b[name]; if (Array.isArray(b)) b = b[Math.random() * b.length | 0]; const s = C.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = C.createGain(); g.gain.value = gain; s.connect(g); let o = g;
    if (pos) { const p = C.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 1.15; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p); o = p; }
    o.connect(bus || this.master); if (!dry) { const w = C.createGain(); w.gain.value = wet; o.connect(w); w.connect(this.revIn); } s.start(C.currentTime + delay); return s;
  }
  loop(name, gain, { rate = 1, tc = .8, bus } = {}) {
    if (!this.ready) return; let l = this.loops[name]; if (!l) { if (gain <= .001) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.b[name]; s.loop = true; s.loopEnd = s.buffer._end || s.buffer.duration; g.gain.value = 0; s.connect(g); g.connect(bus || this.duck); s.start(); l = this.loops[name] = { s, g, v: -1 }; }
    if (Math.abs(l.v - gain) > .004) { l.v = gain; l.g.gain.setTargetAtTime(gain, this.ctx.currentTime, tc); } l.s.playbackRate.value = rate;
  }
  hush(sec) { if (!this.ready) return; const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05); g.setTargetAtTime(1, t + sec, 1.5); }
  listener(p, f) { if (!this.ready) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  setVolume(v) { this.volume = v; if (this.ready) this.master.gain.value = v; }
  pause(p) { if (this.ready) p ? this.ctx.suspend() : this.ctx.resume(); }
}
