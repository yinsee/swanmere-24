// The folded paper map. Two hands hold its outer edges for the whole move, as with a real map:
// the packet rises, the top half swings up from behind, then the hands pull the three panels apart.
import * as THREE from 'three'; import { viewmodel } from './props.js'; import { surfaceNets, smin, cap } from './monster_mesh.js';
const W = .2, H = W * 3 * 760 / 1240, h = H / 2, PI = Math.PI, ease = t => t * t * (3 - 2 * t), part = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));
// Right hand on the right edge. Origin = grip point; the paper is at x < 0, z = 0; the viewer is at +z.
// The thumb lies on the front. The fingers go behind the paper.
export function handGeo() {
  const palm = [[.082, -.125, -.03, .016, .034, -.026, .024, .0135], [.082, -.125, -.03, .013, .014, -.029, .024, .014], [.082, -.125, -.03, .016, -.006, -.03, .024, .014], [.086, -.125, -.032, .024, -.026, -.029, .023, .013], [.13, -.36, -.03, .084, -.125, -.03, .036, .0245]],
    fing = [[.016, .034, -.026, -.03, .042, -.021, .0105, .009, -.055, .036, -.0125, .0075], [.013, .014, -.029, -.036, .02, -.022, .0108, .0092, -.062, .014, -.0125, .0077], [.016, -.006, -.03, -.032, -.002, -.022, .0104, .0088, -.056, -.008, -.0125, .0073], [.024, -.026, -.029, -.018, -.024, -.021, .0092, .0078, -.04, -.03, -.0115, .0066]],
    thumb = [[.066, -.092, -.016, .031, -.044, .004, .0215, .0135], [.031, -.044, .004, .001, -.012, .0125, .0128, .0105], [.001, -.012, .0125, -.019, .013, .0105, .0108, .0085]], web = [.034, -.04, -.004, .018, .012, -.02, .009, .01];
  const f = (x, y, z) => { let d = 1; for (const c of palm) d = smin(d, cap(x, y, z, c), .012); let t = 1; for (const c of thumb) t = smin(t, cap(x, y, z, c), .006); d = smin(d, t, .014); d = smin(d, cap(x, y, z, web), .016); for (const c of fing) { const q = smin(cap(x, y, z, c), cap(x, y, z, [c[3], c[4], c[5], c[8], c[9], c[10], c[7], c[11]]), .004); d = smin(d, q, .005); } return d; };
  const g = surfaceNets(f, [-.08, -.36, -.08], [.18, .065, .035], .0034), P = g.attributes.position, C = new Float32Array(P.count * 3), v = new THREE.Vector3(), L = new THREE.Vector3(-.35, .55, .76).normalize();
  // smooth normals from the field; fixed soft light, dark in the hollows, redder at the knuckles
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), e = .0012, b = f(x, y, z); v.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); const ao = Math.max(.35, Math.min(1, .3 + (f(x + v.x * .016, y + v.y * .016, z + v.z * .016) - b) / .016 * .7)), l = (.1 + .9 * Math.max(0, v.dot(L)) ** 1.3) * ao ** 1.4; const red = Math.max(0, 1 - Math.hypot(x - .001, y + .012) / .013, 1 - Math.hypot(x - .031, y + .044) / .016) * .16 + Math.max(0, 1 - Math.hypot(x + .02, y - .014) / .014) * .12; C[i * 3] = l * .62; C[i * 3 + 1] = l * (.31 - red * .55); C[i * 3 + 2] = l * (.2 - red * .4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
export class MapView {
  constructor(camera) {
    const g = this.g = new THREE.Group(); g.visible = false; camera.add(g); this.t = 0; this.next = null;
    this.tex = new THREE.CanvasTexture(document.createElement('canvas')); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 16;
    this.front = viewmodel(new THREE.MeshBasicMaterial({ map: this.tex })); this.back = viewmodel(new THREE.MeshBasicMaterial({ color: 0xa08d64 }));
    // panel i: origin on its left edge at the middle fold; two halves, each with a slight bend
    const half = (i, up) => { const p = new THREE.Group(), geo = new THREE.PlaneGeometry(W, h, 8, 4), P = geo.attributes.position, uv = geo.attributes.uv; for (let k = 0; k < P.count; k++) { const u = uv.getX(k), v = uv.getY(k); P.setXYZ(k, u * W, (up ? v : v - 1) * h, Math.sin(u * PI) * Math.sin(v * PI) * .004 * (i === 1 ? -1 : 1)); uv.setXY(k, (i + u) / 3, (up ? 1 + v : v) / 2); } const bg = geo.clone(), I = bg.index.array; for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]]; const back = new THREE.Mesh(bg, this.back); back.position.z = -.0005; p.add(new THREE.Mesh(geo, this.front), back); return p; };
    this.p = [0, 1, 2].map(i => { const p = new THREE.Group(); p.top = half(i, true); p.add(half(i, false), p.top); g.add(p); return p; });
    const geo = handGeo(); this.skin = viewmodel(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.nail = viewmodel(new THREE.MeshBasicMaterial({ color: 0xd8a48c }));
    const hand = s => { const q = new THREE.Group(); q.add(new THREE.Mesh(geo, this.skin)); const n = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), this.nail); n.scale.set(.0058, .0078, .0026); n.position.set(-.0178, .0118, .0178); n.rotation.set(-.1, -.12, .67); q.add(n); q.scale.x = s; g.add(q); return q; };
    this.hl = hand(-1); this.hr = hand(1); g.traverse(o => { o.frustumCulled = false; o.castShadow = false; });
  }
  show(canvas) { if (this.t < .02) this.set(canvas); else this.next = canvas; }          // a new floor: fold the panels, swap, open
  set(c) { this.tex.dispose(); this.tex.image = c; this.tex.needsUpdate = true; this.next = null; }
  update(dt, open, light, time, bob) {
    if (!open && this.next) this.next = null; const goal = this.next ? .5 : open ? 1 : 0, s = dt / (goal > this.t ? 1.25 : this.next ? .6 : .7); this.t += Math.sign(goal - this.t) * Math.min(Math.abs(goal - this.t), s); if (this.next && this.t <= .501) this.set(this.next);
    const t = this.t; this.g.visible = t > .001; if (!this.g.visible) return; const up = part(t, 0, .32), top = part(t, .24, .52), pull = part(t, .5, 1);
    const phi = PI * (1 - pull) + .2 * pull, tilt = PI * (1 - top) + .1 * top, side = -.09 * pull, w0 = W * Math.cos(side), x1 = W * Math.cos(phi), z0 = -W * Math.sin(side), z1 = z0 - W * Math.sin(phi) - .0016 * (1 - pull), full = w0 + x1 + w0, [a, b, c] = this.p;
    a.position.set(-full / 2, 0, 0); a.rotation.y = side; b.position.set(-full / 2 + w0, 0, z0 - .001 * (1 - pull)); b.rotation.y = phi; c.position.set(-full / 2 + w0 + x1, 0, z1); c.rotation.y = -side * .6;
    b.visible = c.visible = pull > .002; a.top.visible = b.top.visible = c.top.visible = top > .01; // flat layers would show through each other
    // the top half folds away from the viewer; the middle panel starts turned over, so it folds the other way
    a.top.rotation.x = c.top.rotation.x = -tilt; b.top.rotation.x = -tilt * Math.cos(phi);
    const lift = -h / 2 * (1 - top); this.g.position.set(Math.sin(time * 1.3) * .0015, -.004 - lift - .46 * (1 - up) + Math.sin(time * 1.9) * .0015 + Math.sin(bob) * .002, -.4); this.g.rotation.set(-.1 - .45 * (1 - up), 0, .012 + .12 * (1 - up));
    const y = -h * .52; this.hl.position.set(-full / 2 + .004, y, .0005); this.hr.position.set(full / 2 - .004, y - .006, c.position.z + W * Math.sin(side * .6)); const tug = Math.sin(pull * PI) * .1; this.hl.rotation.z = tug; this.hr.rotation.z = -tug;
    const v = .1 + .5 * Math.min(1, light); this.front.color.setRGB(v, v * .95, v * .86); this.back.color.setRGB(v * .56, v * .47, v * .32); this.skin.color.setRGB(v * 1.05, v, v * .95); this.nail.color.setRGB(v * .62, v * .36, v * .27);
  }
}
