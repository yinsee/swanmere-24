// Converts the source scene (z-up JSON) into compact game assets (y-up): render chunks, movable parts,
// an occlusion voxel volume, and a multi-layer walk grid.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] || path.join(root, 'source/scene.json.gz');
let buf = fs.readFileSync(src); if (buf[0] === 0x1f) buf = zlib.gunzipSync(buf);
const d = JSON.parse(buf); buf = null;
const R = { x0: -30, x1: 31, y0: -21, y1: 12, z0: -8.6, z1: 13 };           // playable region (source axes)
const DROP = /^(Launch|Ravine|Lakeshore|Coastal|River flax|Granite|swInlet|Lake terrace path)/;
const KIND = { plain: 0, wood: 1, stone: 2, plaster: 3, fabric: 4, metal: 5, concrete: 6, glass: 7, light: 8, foliage: 9 };
const kindOf = k => KIND[k] ?? (/asphalt|gravel|rock|paver|xcourt|kerb|cut/.test(k) ? 6 : /grass/.test(k) ? 9 : 0);
const floorOf = z => z < -4.05 ? 0 : z < -0.12 ? 1 : z < 4.42 ? 2 : 3;

// ---- classify movable parts
const DOOR = /^(sw-room-|sw-upper-(suite|robe|bath|powder|wc|shower)$|sm-1|tc-B|piano-|suite-(west|east)|sw-range-vault|lift-door)/;
const BOX = /(drawer|robe--|island|fridge|freezer|oven|prep-|wash|bed13|sink-|range-case|bag-)/;
const SKIPSTATIC = /^sw-loft/;
const classify = id => DOOR.test(id) ? 'door' : BOX.test(id) ? 'box' : id === 'lift-car' ? 'car' : null;

// ---- helpers
const lin = c => Math.round(255 * Math.min(1, Math.max(0, c)));
function hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
class Bucket { constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.map = null; } }
const chunks = new Map(), movers = new Map();
const get = (m, k, f) => { let v = m.get(k); if (!v) m.set(k, v = f()); return v; };

// ---- voxels
const OC = 0.2, on = [Math.ceil((R.x1 - R.x0) / OC), Math.ceil((R.z1 - R.z0) / OC), Math.ceil((R.y1 - R.y0) / OC)];
const occ = new Uint8Array(on[0] * on[1] * on[2]);
const WC = 0.1, WH = 0.05, wn = [Math.round((R.x1 - R.x0) / WC), Math.round((R.y1 - R.y0) / WC), Math.round((R.z1 - R.z0) / WH)];
const solid = new Uint8Array(wn[0] * wn[1] * wn[2]);
function raster(a, b, c, step, fn) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / step));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, t = j / n; fn(a[0] + ux * s + vx * t, a[1] + uy * s + vy * t, a[2] + uz * s + vz * t); }
}
let kept = 0, dropped = 0;
for (const p of d.parts) {
  if (!p.f.length || p.end < 99 || DROP.test(p.name))   // 'end' < 99: temporary construction stage
    { dropped += p.f.length / 3; continue; }
  const mat = d.materials[p.mat] || { color: '#888888', kind: 'plain', roughness: .7, metalness: 0 };
  const isGlass = mat.kind === 'glass' || mat.kind === 'water' || (mat.opacity ?? 1) < 0.75, kind = kindOf(mat.kind), emissive = mat.kind === 'light' ? 1 : 0;
  const [r, g, b] = hex(mat.color), v = p.v, f = p.f, nv = v.length / 3;
  const mv = p.motion && classify(p.motion.id); if (p.motion && SKIPSTATIC.test(p.motion.id)) continue;
  // corner normals (smooth parts only, 45 degree crease)
  let fn = null, adj = null;
  if (p.smooth) {
    fn = new Float32Array(f.length); adj = Array.from({ length: nv }, () => []);
    for (let t = 0; t < f.length; t += 3) {
      const [A, B, C] = [f[t] * 3, f[t + 1] * 3, f[t + 2] * 3], ux = v[B] - v[A], uy = v[B + 1] - v[A + 1], uz = v[B + 2] - v[A + 2], wx = v[C] - v[A], wy = v[C + 1] - v[A + 1], wz = v[C + 2] - v[A + 2];
      fn[t] = uy * wz - uz * wy; fn[t + 1] = uz * wx - ux * wz; fn[t + 2] = ux * wy - uy * wx;
      for (let k = 0; k < 3; k++) adj[f[t + k]].push(t);
    }
  }
  const maps = new Map();
  for (let t = 0; t < f.length; t += 3) {
    const P = [0, 1, 2].map(k => [v[f[t + k] * 3], v[f[t + k] * 3 + 1], v[f[t + k] * 3 + 2]]);
    const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3, cz = (P[0][2] + P[1][2] + P[2][2]) / 3;
    if (cx < R.x0 - 12 || cx > R.x1 + 12 || cy < R.y0 - 8 || cy > R.y1 + 12) { dropped++; continue; }
    const e = Math.max(Math.hypot(...P[0].map((q, i) => q - P[1][i])), Math.hypot(...P[1].map((q, i) => q - P[2][i])), Math.hypot(...P[2].map((q, i) => q - P[0][i])));
    if (e < 1e-5) continue;
    kept++;
    let bucket, key;
    if (mv) {
      const m = p.motion, sub = JSON.stringify([m.offset, m.pivot, m.angle, m.axis, m.carDoor]);
      const o = get(movers, m.id + sub + isGlass, () => ({ id: m.id, type: mv, m, glass: isGlass, b: new Bucket() })); bucket = o.b; key = o;
    } else {
      const fl = floorOf(cz), detail = e < 0.07 ? 1 : 0;
      key = [fl, Math.floor((cx - R.x0) / 8), Math.floor((cy - R.y0) / 8), isGlass ? 1 : 0, detail].join(',');
      bucket = get(chunks, key, () => new Bucket());
      if (!isGlass && e > 0.55) raster(P[0], P[1], P[2], 0.09, (x, y, z) => { const i = Math.floor((x - R.x0) / OC), k = Math.floor((R.y1 - y) / OC), j = Math.floor((z - R.z0) / OC); if (i >= 0 && j >= 0 && k >= 0 && i < on[0] && j < on[1] && k < on[2]) occ[i + on[0] * (j + on[1] * k)] = 255; });
      if (mat.kind !== 'foliage') raster(P[0], P[1], P[2], 0.045, (x, y, z) => { const i = Math.floor((x - R.x0) / WC), j = Math.floor((y - R.y0) / WC), k = Math.floor((z - R.z0) / WH); if (i >= 0 && j >= 0 && k >= 0 && i < wn[0] && j < wn[1] && k < wn[2]) solid[(i + wn[0] * j) * wn[2] + k] = 1; });
    }
    const map = get(maps, key, () => new Map());
    for (let k = 0; k < 3; k++) {
      const vi = f[t + k]; let nx = 0, ny = 0, nz = 0;
      if (fn) {
        const l0 = Math.hypot(fn[t], fn[t + 1], fn[t + 2]) || 1;
        for (const q of adj[vi]) { const l = Math.hypot(fn[q], fn[q + 1], fn[q + 2]) || 1; if ((fn[t] * fn[q] + fn[t + 1] * fn[q + 1] + fn[t + 2] * fn[q + 2]) / (l0 * l) > 0.7) { nx += fn[q]; ny += fn[q + 1]; nz += fn[q + 2]; } }
        const l = Math.hypot(nx, ny, nz) || 1; nx = Math.round(nx / l * 127); ny = Math.round(ny / l * 127); nz = Math.round(nz / l * 127);
      }
      const mk = fn ? vi * 33554432 + (nx + 127) * 65536 + (ny + 127) * 256 + nz + 127 : vi;
      let id = map.get(mk);
      if (id === undefined) {
        id = bucket.p.length / 3; map.set(mk, id);
        bucket.p.push(P[k][0], P[k][2], -P[k][1]); bucket.n.push(nx, nz, -ny, fn ? 127 : 0);
        bucket.c.push(lin(r), lin(g), lin(b), kind); bucket.m.push(lin(mat.roughness ?? .7), lin(mat.metalness ?? 0), emissive * 255, isGlass ? lin(Math.min(.55, mat.opacity ?? .35)) : 255);
      }
      bucket.i.push(id);
    }
  }
}
d.parts = null;

// ---- write geometry
const out = []; let off = 0;
const push = ta => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), o = off; out.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { out.push(Buffer.alloc(pad)); off += pad; } return o; };
const aabb = p => { const a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const c = i % 3; if (p[i] < a[c]) a[c] = p[i]; if (p[i] > a[c + 3]) a[c + 3] = p[i]; } return a.map(x => +x.toFixed(3)); };
const emit = b => ({ nv: b.p.length / 3, ni: b.i.length, p: push(new Float32Array(b.p)), n: push(new Int8Array(b.n)), c: push(new Uint8Array(b.c)), m: push(new Uint8Array(b.m)), i: push(new Uint32Array(b.i)), box: aabb(b.p) });
const conv = v => v && [v[0], v[2], -v[1]];
const meta = { chunks: [], movers: [], lights: [], occ: {}, walk: {} };
for (const [k, b] of chunks) { const [floor, , , glass, detail] = k.split(',').map(Number); meta.chunks.push({ floor, glass, detail, ...emit(b) }); }
for (const o of movers.values()) { const m = o.m; meta.movers.push({ id: o.id, type: o.type, en: m.en, zh: m.zh, open: !!m.open, offset: conv(m.offset), pivot: conv(m.pivot), angle: m.angle, axis: m.axis || 'z', floor: m.floor, carDoor: m.carDoor, glass: o.glass, ...emit(o.b) }); }

// ---- lamps: merge nearby fixtures
const L = d.lights.filter(l => l.x > R.x0 && l.x < R.x1 && l.y > R.y0 && l.y < R.y1 && l.z > R.z0).map(l => ({ ...l, n: 1 }));
for (const l of L) { let best = null, bd = 2.6; for (const q of meta.lights) { if (floorOf(q.s[2] / q.n) !== floorOf(l.z)) continue; const e = Math.hypot(q.s[0] / q.n - l.x, q.s[1] / q.n - l.y, (q.s[2] / q.n - l.z)); if (e < bd) { bd = e; best = q; } }
  if (!best) meta.lights.push({ s: [l.x, l.y, l.z], n: 1, color: l.color, power: l.power }); else { best.s[0] += l.x; best.s[1] += l.y; best.s[2] += l.z; best.n++; best.power += l.power; } }
meta.lights = meta.lights.map(q => ({ p: [q.s[0] / q.n, q.s[2] / q.n, -q.s[1] / q.n].map(x => +x.toFixed(3)), color: q.color, power: q.power, floor: floorOf(q.s[2] / q.n) }));

// ---- walk grid
const LEVELS = [-7.56, -3.963, 0.025, 4.485], CLEAR = Math.round(1.75 / WH), STEP = 0.3, RAD = 0.23;
const [NX, NY, NZ] = wn; let cols = Array.from({ length: NX * NY }, () => []);
for (let c = 0; c < NX * NY; c++) { let top = -1; const base = c * NZ;
  for (let k = 0; k <= NZ; k++) { const s = k < NZ && solid[base + k]; if (s || k === NZ) { if (top >= 0 && k - top - 1 >= CLEAR) cols[c].push(R.z0 + (top + 1) * WH); if (s) top = k; } } }
// lift shaft: synthetic floor at each landing (the car floor)
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = R.x0 + (i + .5) * WC, y = R.y0 + (j + .5) * WC; if (x > -4.14 && x < -2.47 && y > -5.1 && y < -3.3) cols[i + NX * j] = [...LEVELS]; if (x > -3.85 && x < -2.75 && y >= -3.3 && y < -2.6) cols[i + NX * j] = [...LEVELS]; }
const near = (c, z, s) => { for (const q of cols[c]) if (Math.abs(q - z) <= s) return true; return false; };
const ring = []; const rr = Math.ceil(RAD / WC); for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) if ((a || b) && Math.hypot(a, b) * WC <= RAD + .01) ring.push([a, b]);
// The playable area outside: rear portico strip, rotunda, and garden stair. Upstairs: inside, plus the library.
const inside = (x, y) => x > -21.95 && x < 21.95 && y > -5.98 && y < 5.98, rot = (x, y) => Math.hypot(x + 19, y + 14.5) < 4.7 || (x > -20.4 && x < -17.6 && y < -5.8 && y > -12);
const allowed = (x, y, z) => z > 6 ? false : z > 3 ? inside(x, y) || rot(x, y) || (x > 15 && x < 20 && y < -9) : z > -1 ? inside(x, y) || rot(x, y) || (x > -20.4 && x < 20.4 && y > -10.3 && y < -5.9) || (x > 14.9 && x < 20.2 && y > -18.2 && y < -5.9) : true;
for (let c = 0; c < cols.length; c++) { const x = R.x0 + (c % NX + .5) * WC, y = R.y0 + ((c / NX | 0) + .5) * WC; cols[c] = cols[c].filter(z => allowed(x, y, z)); }
const er = cols.map((q, c) => { const i = c % NX, j = c / NX | 0; return q.filter(z => ring.every(([a, b]) => { const x = i + a, y = j + b; return x >= 0 && y >= 0 && x < NX && y < NY && near(x + NX * y, z, STEP * Math.max(1, Math.hypot(a, b))); })); });
// connected components
const start = new Uint32Array(NX * NY + 1); let n = 0; for (let c = 0; c < NX * NY; c++) { start[c] = n; n += er[c].length; } start[NX * NY] = n;
const zz = new Float32Array(n), col = new Uint32Array(n); { let k = 0; for (let c = 0; c < NX * NY; c++) for (const z of er[c]) { zz[k] = z; col[k++] = c; } }
const comp = new Int32Array(n).fill(-1), sizes = []; const st = [];
for (let s = 0; s < n; s++) if (comp[s] < 0) { const id = sizes.length; let sz = 0, bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; comp[s] = id; st.push(s);
  while (st.length) { const q = st.pop(), c = col[q], i = c % NX, j = c / NX | 0; sz++; const P = [R.x0 + i * WC, R.y0 + j * WC, zz[q]]; for (let a = 0; a < 3; a++) { bb[a] = Math.min(bb[a], P[a]); bb[a + 3] = Math.max(bb[a + 3], P[a]); }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const e = x + NX * y; for (let k = start[e]; k < start[e + 1]; k++) if (comp[k] < 0 && Math.abs(zz[k] - zz[q]) <= STEP) { comp[k] = id; st.push(k); } } }
  sizes.push({ id, sz, bb: bb.map(x => +x.toFixed(1)) }); }
const big = [...sizes].sort((a, b) => b.sz - a.sz); console.log('walk components (cells of 0.01 m2):'); for (const s of big.slice(0, 22)) console.log(' ', s.id, s.sz, s.bb.join(','));
const keep = new Set(); for (const z of LEVELS) { const c = Math.floor((-3.3 - R.x0) / WC) + NX * Math.floor((-2.3 - R.y0) / WC); for (let k = start[c]; k < start[c + 1]; k++) if (Math.abs(zz[k] - z) < .3) keep.add(comp[k]); }
console.log('kept components:', [...keep].join(' '));
const counts = new Uint8Array(NX * NY), zs = []; for (let c = 0; c < NX * NY; c++) for (let k = start[c]; k < start[c + 1]; k++) if (keep.has(comp[k])) { counts[c]++; zs.push(Math.round(zz[k] * 1000)); }
meta.walk = { x0: R.x0, z0: -R.y1, nx: NX, nz: NY, cell: WC, flip: true, y0: R.y0, counts: push(counts), hs: push(new Int16Array(zs)), n: zs.length };
meta.occ = { n: on, cell: OC, min: [R.x0, R.z0, -R.y1], o: push(occ) };
fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
fs.writeFileSync(path.join(root, 'assets/house.json'), JSON.stringify(meta));
const all = Buffer.concat(out); fs.writeFileSync(path.join(root, 'assets/house.bin.gz'), zlib.gzipSync(all, { level: 6 }));
console.log({ kept, dropped, chunks: meta.chunks.length, movers: meta.movers.length, lamps: meta.lights.length, rawMB: off / 1e6, gzMB: fs.statSync(path.join(root, 'assets/house.bin.gz')).size / 1e6, spans: zs.length });
