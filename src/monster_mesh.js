// Builds the creature from a signed distance field (surface nets) and skins it to a small skeleton.
import * as THREE from 'three';
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const cap = (x, y, z, b) => { const ax = x - b[0], ay = y - b[1], az = z - b[2], bx = b[3] - b[0], by = b[4] - b[1], bz = b[5] - b[2]; const h = Math.min(1, Math.max(0, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1))); return Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (b[6] + (b[7] - b[6]) * h); };
const ell = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = Math.hypot(X, Y, Z); return (k - 1) * Math.min(...r); };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t, u = s(f), v = s(g), w = s(h); return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
export function surfaceNets(f, min, max, s) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / s) + 1), [A, B, C] = n, V = new Float32Array(A * B * C), id = (i, j, k) => i + A * (j + B * k);
  for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) V[id(i, j, k)] = f(min[0] + i * s, min[1] + j * s, min[2] + k * s);
  const idx = new Int32Array(A * B * C).fill(-1), pos = [], ind = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) {
    const v = []; let m = 0; for (let c = 0; c < 8; c++) { const q = V[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(q); if (q < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, t = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const u = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * u; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * u; z += (a >> 2) + ((b >> 2) - (a >> 2)) * u; t++; }
    idx[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + x / t) * s, min[1] + (j + y / t) * s, min[2] + (k + z / t) * s);
  }
  const quad = (a, b, c, d, fl) => fl ? ind.push(a, b, c, a, c, d) : ind.push(a, c, b, a, d, c);
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) {
    const q = V[id(i, j, k)] < 0;
    if (q !== V[id(i + 1, j, k)] < 0) quad(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], q);
    if (q !== V[id(i, j + 1, k)] < 0) quad(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], q);
    if (q !== V[id(i, j, k + 1)] < 0) quad(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], q);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); return g;
}
// name: parent, joint position, tip position, radius at joint and tip
const S = {
  hips: [null, 0, 1.12, 0, 0, 1.2, 0, .1, .09], spine: ['hips', 0, 1.2, 0, 0, 1.45, .02, .075, .085], chest: ['spine', 0, 1.45, .02, 0, 1.78, .0, .115, .1], neck: ['chest', 0, 1.82, 0, 0, 2.02, .05, .042, .036], head: ['neck', 0, 2.02, .05, 0, 2.05, .06, .03, .03],
};
for (const [s, k] of [['L', 1], ['R', -1]]) Object.assign(S, {
  ['arm' + s]: ['chest', .2 * k, 1.8, 0, .29 * k, 1.36, -.02, .05, .032], ['fore' + s]: ['arm' + s, .29 * k, 1.36, -.02, .3 * k, .88, .06, .036, .024], ['hand' + s]: ['fore' + s, .3 * k, .88, .06, .3 * k, .78, .08, .028, .034],
  ['thigh' + s]: ['hips', .085 * k, 1.12, 0, .1 * k, .62, .03, .072, .044], ['shin' + s]: ['thigh' + s, .1 * k, .62, .03, .1 * k, .09, -.03, .046, .028], ['foot' + s]: ['shin' + s, .1 * k, .07, -.03, .12 * k, .035, .17, .036, .022],
});
export function buildMonster(quality = 1) {
  const caps = Object.entries(S).map(([n, b]) => ({ n, c: b.slice(1) })), extra = [];
  for (const [s, k] of [['L', 1], ['R', -1]]) { extra.push({ n: 'chest', c: [0, 1.79, 0, .2 * k, 1.8, 0, .05, .045] });
    for (let f = 0; f < 4; f++) { const x = .3 * k + (f - 1.5) * .02, l = .2 + (f === 1 || f === 2 ? .05 : 0); extra.push({ n: 'hand' + s, c: [x, .77, .085, x + (f - 1.5) * .012, .77 - l * .55, .1, .0115, .0095] }, { n: 'hand' + s, c: [x + (f - 1.5) * .012, .77 - l * .55, .1, x + (f - 1.5) * .014, .77 - l, .06, .0095, .003] }); }
    extra.push({ n: 'hand' + s, c: [.28 * k, .84, .08, .24 * k, .74, .13, .012, .004] });
    for (let r = 0; r < 6; r++) extra.push({ n: 'chest', rib: 1, c: [.02 * k, 1.74 - r * .05, .105, .125 * k, 1.7 - r * .055, .03, .009, .009] }); }
  const all = [...caps.filter(c => c.n !== 'head'), ...extra];
  const f = (x, y, z) => { let d = 9; for (const c of all) { const q = cap(x, y, z, c.c); if (q < .16) d = smin(d, q, c.rib ? .014 : c.n.startsWith('hand') ? .018 : .05); else d = Math.min(d, q); } d = Math.max(d, -ell(x, y, z, [0, 1.36, .15], [.09, .13, .085])); return d + (noise(x * 38, y * 22, z * 38) - .5) * .008; };
  const g = surfaceNets(f, [-.5, -.03, -.26], [.5, 2.08, .26], .0155 / quality);
  const names = Object.keys(S), bones = {}; for (const n of names) { const b = new THREE.Bone(); b.name = n; bones[n] = b; const [p, x, y, z] = S[n]; if (p) { bones[p].add(b); b.position.set(x - S[p][1], y - S[p][2], z - S[p][3]); } else b.position.set(x, y, z); }
  const P = g.attributes.position, si = new Uint16Array(P.count * 4), sw = new Float32Array(P.count * 4), col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), D = {}; for (const c of all) { const q = Math.max(.004, cap(x, y, z, c.c) + .02); D[c.n] = Math.min(D[c.n] ?? 9, q); } const o = Object.entries(D).sort((a, b) => a[1] - b[1]).slice(0, 3); let t = 0; const w = o.map(e => { const v = 1 / e[1] ** 4; t += v; return v; }); o.forEach((e, k) => { si[i * 4 + k] = names.indexOf(e[0]); sw[i * 4 + k] = w[k] / t; });
    const s = .55 + .45 * noise(x * 14, y * 9, z * 14) - .5 * Math.max(0, .9 - y) * (Math.abs(x) > .2 ? 1 : .3); col.set([.17 * s, .145 * s, .13 * s], i * 3); }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0, emissive: 0x000000 });
  const mesh = new THREE.SkinnedMesh(g, mat); mesh.add(bones.hips); mesh.bind(new THREE.Skeleton(names.map(n => bones[n]))); mesh.frustumCulled = false; mesh.castShadow = true;
  const head = buildHead(quality); bones.head.add(head.group);
  const root = new THREE.Group(); root.add(mesh); return { root, mesh, bones, head, mat };
}
function buildHead(quality) {
  const f = (x, y, z, open = 1) => {
    let d = smin(ell(x, y, z, [0, .2, 0], [.092, .115, .115]), ell(x, y, z, [0, .1, .035], [.062, .12, .07]), .05);        // skull, long jaw
    d = smin(d, ell(x, y, z, [0, .165, .098], [.075, .018, .025]), .03);                                                    // brow
    for (const k of [1, -1]) { d = smin(d, ell(x, y, z, [.055 * k, .115, .07], [.024, .014, .03]), .025); }                   // cheekbones
    d = smin(d, ell(x, y, z, [0, .115, .112], [.009, .03, .014]), .02);
    for (const k of [1, -1]) { const e = ell(x, y, z, [.034 * k, .142, .108], [.026, .023, .042]); d = -smin(-d, e, .014); d = -smin(-d, ell(x, y, z, [.007 * k, .094, .124], [.005, .009, .02]), .006); d = -smin(-d, ell(x, y, z, [.062 * k, .06, .07], [.02, .045, .025]), .03); }
    d = -smin(-d, ell(x, y, z, [0, .02, .085], [.034, .064 * open, .07]), .012);                                             // mouth torn open
    return d + (noise(x * 90, y * 55, z * 90) - .5) * .0045;
  };
  const g = surfaceNets(f, [-.13, -.06, -.14], [.13, .34, .16], .0062 / quality), P = g.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const eye = Math.min(ell(x, y, z, [.034, .142, .108], [.026, .023, .042]), ell(x, y, z, [-.034, .142, .108], [.026, .023, .042])), mo = ell(x, y, z, [0, .02, .085], [.034, .064, .07]);
    let s = .7 + .4 * noise(x * 40, y * 25, z * 40); const e = Math.min(1, Math.max(0, (eye + .004) / .03)), m = Math.min(1, Math.max(0, (mo + .002) / .022)); const dark = Math.min(1, .05 + e), dm = Math.min(1, .04 + m); s *= dark * dm;
    const vein = Math.abs(noise(x * 60, y * 60, z * 60) - .5) < .03 ? .6 : 1; col.set([(.34 * s + (1 - m) * .035) * vein, .285 * s * vein * (.55 + .45 * m), .25 * s * vein * (.5 + .5 * m)], i * 3); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 }), m = new THREE.Mesh(g, mat); m.castShadow = true; group.add(m);
  const tooth = new THREE.ConeGeometry(.0042, .021, 5), tm = new THREE.MeshStandardMaterial({ color: 0x9c8a62, roughness: .4 }), T = new THREE.InstancedMesh(tooth, tm, 26), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler();
  for (let i = 0; i < 26; i++) { const up = i < 13, a = ((i % 13) / 12 - .5) * 2.3, h = hash(i, 3, 1); q.setFromEuler(E.set(up ? Math.PI + .25 : -.25, 0, (h - .5) * .5)); M.compose(new THREE.Vector3(Math.sin(a) * .033, (up ? .068 : -.03) + (up ? -1 : 1) * Math.abs(a) * .008, .06 + Math.cos(a) * .035), q, new THREE.Vector3(1, .6 + h, 1)); T.setMatrixAt(i, M); } group.add(T);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xcfc6b4 }), eg = new THREE.SphereGeometry(.0026, 8, 6), eyes = [1, -1].map(k => { const e = new THREE.Mesh(eg, eyeM); e.position.set(.034 * k, .14, .092); group.add(e); return e; });
  // wet hair strips
  const hp = [], hi = []; for (let i = 0; i < 150; i++) { const a = -Math.PI * .5 + (hash(i, 1, 2) - .5) * 4.6, r = .1, l = .22 + hash(i, 5, 2) * .38, w = .0022 + hash(i, 7, 1) * .003, x0 = Math.cos(a) * r * .94, z0 = -(-Math.sin(a)) * r * 1.12; const base = hp.length / 3; for (let k = 0; k <= 7; k++) { const t = k / 7, y = .3 - t * t * .06 - t * l, s = t < .12 ? .35 + t * 5.4 : 1 + .12 * Math.sin(t * 7 + i), jx = (noise(i, t * 4, 3) - .5) * .05 * t; hp.push(x0 * s + jx - w * (1 - t * .8), y, z0 * s, x0 * s + jx + w * (1 - t * .8), y, z0 * s + .002); if (k) hi.push(base + k * 2 - 2, base + k * 2 - 1, base + k * 2, base + k * 2 - 1, base + k * 2 + 1, base + k * 2); } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals(); group.add(new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x080706, roughness: .3, side: THREE.DoubleSide })));
  return { group, mat, eyes, eyeM };
}
// Pose. t is quantised by the caller, which gives the stop-motion look.
export function pose(m, t, { walk = 0, hunt = 0, reach = 0, twitch = 0, crawl = 0 }) {
  const b = m.bones, s = Math.sin(t), c = Math.cos(t), j = k => (hash(Math.floor(t * 9), k, 2) - .5) * twitch;
  b.hips.position.y = 1.12 - Math.abs(c) * .04 * walk - hunt * .12 - crawl * .5; b.hips.rotation.set(.08 + hunt * .35 + crawl * .8, s * .12 * walk, j(1) * .2);
  b.spine.rotation.set(.12 + hunt * .22, j(2) * .4, s * .06 * walk); b.chest.rotation.set(.16 + hunt * .15, -s * .16 * walk, j(3) * .4);
  b.neck.rotation.set(-.05 - hunt * .45 - crawl * .7, j(4), j(5) * 1.2); b.head.rotation.set(-.1 - hunt * .28 - crawl * .4, j(6) * 1.4, .22 + j(7) * 2.2);
  for (const [S, k, q] of [['L', 1, s], ['R', -1, -s]]) {
    b['thigh' + S].rotation.set(-q * .62 * walk - hunt * .3 - .08 - crawl * .9, 0, .02 * k); b['shin' + S].rotation.set(Math.max(0, (k > 0 ? c : -c)) * .95 * walk + .14 + hunt * .35 + crawl * 1.2, 0, 0); b['foot' + S].rotation.x = -.1 - hunt * .1;
    b['arm' + S].rotation.set(q * .35 * walk - reach * 1.35 - hunt * .55 + j(8 + k), 0, .1 * k + reach * .1 * k); b['fore' + S].rotation.set(-.28 - hunt * .7 - reach * .35 + j(11 + k), 0, 0); b['hand' + S].rotation.set(-.2 - reach * .5 + j(14 + k), 0, 0);
  }
}
