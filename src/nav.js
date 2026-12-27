// Multi-layer walk grid of the house. Pure logic: it also runs in the node tests.
export class Nav {
  constructor(w, counts, hs) {
    Object.assign(this, { x0: w.x0, y0: w.y0, nx: w.nx, nz: w.nz, cell: w.cell });
    const N = w.nx * w.nz; this.start = new Uint32Array(N + 1); let n = 0; for (let c = 0; c < N; c++) { this.start[c] = n; n += counts[c]; } this.start[N] = n;
    this.n = n; this.h = new Float32Array(n); this.col = new Uint32Array(n); for (let c = 0; c < N; c++) for (let k = this.start[c]; k < this.start[c + 1]; k++) { this.h[k] = hs[k] / 1000; this.col[k] = c; }
    this.block = new Uint8Array(n);          // static props placed by the game
    this.blockers = [];                      // dynamic closed doors: {x0,x1,z0,z1,y0,y1,on}
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.gen = 0; this.heap = []; this.shaft = null;
  }
  colAt(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((-z - this.y0) / this.cell); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : i + this.nx * j; }
  span(x, y, z, step = 0.42) { const c = this.colAt(x, z); if (c < 0) return -1; let b = -1, bd = step; for (let k = this.start[c]; k < this.start[c + 1]; k++) { const e = Math.abs(this.h[k] - y); if (e <= bd && !this.block[k]) { bd = e; b = k; } } return b; }
  pos(k) { const c = this.col[k]; return [this.x0 + (c % this.nx + .5) * this.cell, this.h[k], -(this.y0 + ((c / this.nx | 0) + .5) * this.cell)]; }
  blocked(x, y, z, pad = 0.2) { for (const b of this.blockers) if (b.on && y > b.y0 - .6 && y < b.y1 && x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return b; return null; }
  free(x, y, z, cur) { if (this.span(x, y, z) < 0) return false; const b = this.blocked(x, y, z); return !b || b === cur; }
  // Slide movement. Mutates p {x,y,z}. Returns true when something stopped the step.
  move(p, dx, dz) {
    const len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / 0.07)); let hit = false; dx /= n; dz /= n;
    for (let i = 0; i < n; i++) {
      const cur = this.blocked(p.x, p.y, p.z); let ok = false;
      for (const [a, b] of [[dx, dz], [dx, 0], [0, dz], [dx * .7 - dz * .7, dz * .7 + dx * .7], [dx * .7 + dz * .7, dz * .7 - dx * .7]]) {
        if (!a && !b) continue;
        if (this.free(p.x + a, p.y, p.z + b, cur)) { p.x += a; p.z += b; ok = true; if (a !== dx || b !== dz) hit = true; break; }
      }
      if (!ok) { hit = true; const k = this.span(p.x, p.y, p.z); if (k < 0) this.rescue(p); break; }
      const k = this.span(p.x, p.y, p.z); if (k >= 0) p.y = this.h[k];
    }
    return hit;
  }
  nearest(x, y, z, r = 1.5, dy = .6, accept) { let b = -1, bd = 1e9; const m = Math.ceil(r / this.cell); for (let a = -m; a <= m; a++) for (let c = -m; c <= m; c++) { const X = x + a * this.cell, Z = z + c * this.cell, q = this.colAt(X, Z); if (q < 0) continue; const e = Math.hypot(a, c) * this.cell; if (e > r || e >= bd) continue; for (let k = this.start[q]; k < this.start[q + 1]; k++) if (!this.block[k] && Math.abs(this.h[k] - y) <= dy && (!accept || accept(k))) { b = k; bd = e; } } return b; }
  rescue(p) { const k = this.nearest(p.x, p.y, p.z, 2, 1); if (k >= 0) [p.x, p.y, p.z] = this.pos(k); }
  // coarse neighbours: steps of 2 cells, checked through the middle cell
  *neigh(k) {
    const c = this.col[k], i = c % this.nx, j = c / this.nx | 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue; let h = this.h[k], q = k;
      for (let s = 1; s <= 2; s++) { const x = i + a * s, y = j + b * s; if (x < 0 || y < 0 || x >= this.nx || y >= this.nz) { q = -1; break; } const e = x + this.nx * y; let n = -1, bd = .32; for (let t = this.start[e]; t < this.start[e + 1]; t++) { const v = Math.abs(this.h[t] - h); if (v <= bd && !this.block[t]) { bd = v; n = t; } } if (n < 0) { q = -1; break; } q = n; h = this.h[n]; }
      if (q >= 0) yield [q, (a && b ? 2.83 : 2) * this.cell];
    }
    if (this.shaft && this.shaft.set.has(k)) for (const t of this.shaft.nodes) if (t !== k) yield [t, 7];
  }
  setShaft(x, z, levels) { const nodes = levels.map(y => this.even(this.nearest(x, y, z, .8, .2))).filter(k => k >= 0); this.shaft = { nodes, set: new Set(nodes) }; }
  even(k) { if (k < 0) return k; const c = this.col[k], i = c % this.nx, j = c / this.nx | 0; if (!(i & 1) && !(j & 1)) return k; const [x, y, z] = this.pos(k); return this.nearest(x, y, z, .6, .35, q => { const e = this.col[q]; return !(e % this.nx & 1) && !((e / this.nx | 0) & 1); }); }
  _push(k, f) { const h = this.heap; let i = h.length; h.push([f, k]); while (i) { const p = i - 1 >> 1; if (h[p][0] <= f) break; h[i] = h[p]; i = p; h[i] = [f, k]; } }
  _pop() { const h = this.heap, r = h[0], l = h.pop(); if (h.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= l[0]) break; h[i] = h[c]; i = c; } h[i] = l; } return r; }
  path(a, b) { const g = this.pathGen(a, b); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  // Yields every few hundred nodes, so the game can spread one search over several frames. Run one search at a time.
  *pathGen(a, b) {
    const s = this.even(this.nearest(a.x, a.y, a.z, 1.2, .8)), t = this.even(this.nearest(b.x, b.y, b.z, 1.6, .8)); if (s < 0 || t < 0) return null; if (s === t) return { len: 0, pts: [this.pos(t)] };
    const T = this.pos(t), gen = ++this.gen, est = k => { const c = this.col[k], x = this.x0 + (c % this.nx + .5) * this.cell - T[0], z = -(this.y0 + ((c / this.nx | 0) + .5) * this.cell) - T[2]; return Math.min(Math.hypot(x, z), 1e9) * (this.shaft ? .98 : 1); };
    this.heap.length = 0; this.g[s] = 0; this.from[s] = -1; this.mark[s] = gen; this._push(s, est(s)); let it = 0;
    while (this.heap.length) {
      const [f, k] = this._pop(); if (k === t) { const pts = []; let q = k; while (q >= 0) { pts.push(this.pos(q)); q = this.from[q]; } return { len: this.g[t], pts: pts.reverse() }; }
      if (f > this.g[k] + est(k) + 1e-3) continue; if (++it % 700 === 0) { yield; if (this.gen !== gen) return null; }
      for (const [q, w] of this.neigh(k)) { const g = this.g[k] + w; if (this.mark[q] !== gen || g < this.g[q] - 1e-5) { this.mark[q] = gen; this.g[q] = g; this.from[q] = k; this._push(q, g + est(q)); } }
    }
    return null;
  }
  // walking distance from one point to every coarse node
  flood(a) { const s = this.even(this.nearest(a.x, a.y, a.z, 1.2, .8)), D = new Float32Array(this.n).fill(Infinity); if (s < 0) return D; this.heap.length = 0; D[s] = 0; this._push(s, 0); while (this.heap.length) { const [f, k] = this._pop(); if (f > D[k] + 1e-4) continue; for (const [q, w] of this.neigh(k)) if (f + w < D[q] - 1e-5) { D[q] = f + w; this._push(q, f + w); } } return D; }
}
export class Occ {
  constructor(m, data) { this.n = m.n; this.cell = m.cell; this.min = m.min; this.d = data; }
  at(x, y, z) { const i = Math.floor((x - this.min[0]) / this.cell), j = Math.floor((y - this.min[1]) / this.cell), k = Math.floor((z - this.min[2]) / this.cell); return i < 0 || j < 0 || k < 0 || i >= this.n[0] || j >= this.n[1] || k >= this.n[2] ? 0 : this.d[i + this.n[0] * (j + this.n[1] * k)]; }
  clear(a, b, skip = .3) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz), n = Math.ceil(l / .1); for (let i = 1; i < n; i++) { const t = i / n; if (t * l < skip || (1 - t) * l < skip) continue; if (this.at(a.x + dx * t, a.y + dy * t, a.z + dz * t)) return false; } return true; }
}
