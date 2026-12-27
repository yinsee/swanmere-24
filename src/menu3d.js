// The start screen and the Esc page. Each choice is a 3D object that stands on the place of a page element,
// so the page keeps the mouse, the keyboard and the layout. One unit is one CSS pixel at depth 0.
import * as THREE from 'three';
import { handTorch, keyMesh } from './props.js';
import { mapModel, watchModel, notesModel } from './hud3d.js';
import { handGeo } from './mapview.js';
import { TITLE } from './title.js';

const PI = Math.PI, DEPTH = 1400;
const FONT = '"Songti SC","STSong","Noto Serif SC",serif';
const mat = (color, roughness = .6, metalness = .1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const glow = color => new THREE.MeshBasicMaterial({ color });

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function texture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Old metal: stains, scratches and rust that grows from the edges.
function metalTexture(base, rust, amount) {
  return texture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 40, q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${rust},${Math.random() * amount})`); q.addColorStop(1, `rgba(${rust},0)`);
      g.fillStyle = q; g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rust},${Math.random() * amount})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2); }
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 7, l = 10 + Math.random() * 40;
      g.strokeStyle = `rgba(255,235,190,${Math.random() * .3})`; g.lineWidth = .7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  });
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

function block(w, h, d, r, bevel, material) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -d / 2 + bevel);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 110 + .5, uv.getY(i) / 110 + .5);
  return new THREE.Mesh(g, material);
}

// ---------- start screen objects
// The title: brush strokes cut from thick wet lacquer. Blood runs slowly from the lowest points of the strokes.
const LAYOUT = [['第', 1.18, 0, .0, .04], ['二', 1.0, 1.02, .06, -.04], ['十', 1.12, 1.84, -.04, .03], ['四', 1.12, 2.72, .02, -.05], ['小', 1.08, 3.66, -.04, .04], ['时', 1.2, 4.5, -.02, -.03]];   // character, size, x, y, turn; 1 = one em
function glyph(code) {
  const path = new THREE.ShapePath(), v = code.split(' '), n = () => +v[i++]; let i = 0;
  while (i < v.length) { const op = v[i++]; if (op === 'M') path.moveTo(n(), n()); else if (op === 'L') path.lineTo(n(), n()); else if (op === 'Q') path.quadraticCurveTo(n(), n(), n(), n()); else path.bezierCurveTo(n(), n(), n(), n(), n(), n()); }
  return path;
}
function title() {
  const g = new THREE.Group(), body = new THREE.Group(), drips = [], C = new THREE.Color(), top = new THREE.Color(0x8e1409), low = new THREE.Color(0x1c0202); g.add(body);
  const wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .45, emissive: 0x120100, side: THREE.DoubleSide }), blood = mat(0x4e0704, .14, .35, { emissive: 0x100100 });
  for (const [ch, size, x, y, turn] of LAYOUT) {
    const path = glyph(TITLE[ch]), geo = new THREE.ExtrudeGeometry(path.toShapes(), { depth: 70, bevelSize: 7, bevelThickness: 16, bevelSegments: 4, curveSegments: 5 }), P = geo.attributes.position, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const u = Math.max(0, Math.min(1, (P.getY(i) + 80) / 850)), n = Math.sin(P.getX(i) * .021 + P.getY(i) * .013) * .5 + Math.sin(P.getX(i) * .07 - P.getY(i) * .051) * .3; C.lerpColors(low, top, Math.max(0, Math.min(1, u * 1.15 + n * .16))); if (P.getZ(i) < 30) C.multiplyScalar(.45); C.toArray(col, i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingBox();
    const m = new THREE.Mesh(geo, wet); m.scale.setScalar(size / 1000); m.position.set(x, y, 0); m.rotation.z = turn; body.add(m);
    const pts = path.subPaths.flatMap(q => q.getPoints(5)), used = []; pts.sort((a, b) => a.y - b.y);
    for (const p of pts) { if (used.length > 2 || p.y > geo.boundingBox.min.y + 420) break; if (used.some(q => Math.abs(q - p.x) < 170)) continue; used.push(p.x);
      const d = new THREE.Group(), L = .06 + ((p.x * 7 + drips.length * 53) % 100) / 100 * .2, r = .008 + (p.x * 3 % 10) / 1600; d.position.set(p.x, p.y + 14, 42); const s = add(d, new THREE.CylinderGeometry(r * 1.5, r * .8, 1, 10), blood), e = add(d, new THREE.SphereGeometry(r * 1.55, 12, 10), blood), f = add(d, new THREE.SphereGeometry(r * 1.3, 10, 8), blood); d.scale.setScalar(1000 / size); m.add(d); drips.push({ s, e, f, L, o: drips.length * 1.7 }); }
  }
  return { g, update(dt, t, s) {
    const k = s.w / 5.8; body.scale.setScalar(k); body.position.set(-s.w / 2 + .06 * k, -.44 * k, 0); g.rotation.set(-.08, .1 + Math.sin(t * .21) * .05, 0);
    for (const d of drips) { const c = (t * .16 + d.o) % 5, L = d.L * (.55 + .45 * Math.min(1, c / 4)); d.s.scale.y = L; d.s.position.y = -L / 2; d.e.position.y = -L; d.e.scale.set(1, 1.35, 1); const q = (c - 4) / .16; d.f.visible = q > 0 && q < 1.4; d.f.position.y = -L - q * q * 1.1; }
  } };
}
function padlock(count, M) {
  const g = new THREE.Group(), swing = new THREE.Group(), shackle = new THREE.Group();
  for (let i = 0; i < 3; i++) { const l = add(swing, new THREE.TorusGeometry(8, 2.6, 8, 20), M.iron, 0, -6 - i * 12, 0); l.scale.y = 1.25; l.rotation.y = i % 2 ? PI / 2 : .25; }
  const curve = new THREE.CatmullRomCurve3([[-27, -34], [-27, 0], [-25, 16], [-14, 29], [0, 33], [14, 29], [25, 16], [27, 0], [27, -14]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  shackle.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 7, 14), M.steel));
  shackle.position.y = -72; swing.add(shackle);
  const body = new THREE.Group(); body.position.y = -122; swing.add(body);
  body.add(block(100, 88, 36, 14, 5, M.brass));
  for (const x of [-40, 40]) for (const y of [-34, 34]) add(body, new THREE.SphereGeometry(3.4, 12, 8), M.steel, x, y, 17).scale.z = .5;
  const face = texture(256, 256, q => {
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `bold ${count > 9 ? 128 : 150}px ${FONT}`;
    q.fillStyle = 'rgba(255,226,150,.55)'; q.fillText(count, 130, 99); q.fillStyle = '#170b03'; q.fillText(count, 127, 95);
  });
  add(body, new THREE.PlaneGeometry(88, 88), new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: .8 }), 0, 0, 18.4);
  const hole = glow(0x080302);
  add(body, new THREE.CircleGeometry(5.6, 20), hole, 0, -19, 18.8);
  add(body, new THREE.PlaneGeometry(5, 14), hole, 0, -27, 18.8);
  g.add(swing);
  let angle = 0, speed = 0, hot = 0, open = 0;
  const cold = new THREE.Color(0x080302), red = new THREE.Color(3, .12, .04);
  return {
    g, anchorTop: true, opening: false,
    update(dt, t, s) {
      if (s.hot && hot < .02) speed += 1.5;
      hot += ((s.hot ? 1 : 0) - hot) * Math.min(1, dt * 8);
      speed += (-angle * 26 - speed * 1.5 + Math.sin(t * .7 + count) * .05) * dt; angle += speed * dt;
      swing.rotation.set(hot * -.05, Math.sin(t * .5 + count) * .1 + hot * .3, angle);
      hole.color.lerpColors(cold, red, hot * (.75 + .25 * Math.sin(t * 4)));
      open += ((this.opening ? 1 : 0) - open) * Math.min(1, dt * 14);
      shackle.position.y = -72 + open * 17; shackle.rotation.y = open * .55;
      g.scale.setScalar(s.disabled ? .8 : 1);
    },
  };
}

// A row of small lights in an arc. The number of lit ones shows the value.
function arc(parent, radius) {
  const lights = Array.from({ length: 11 }, (_, i) => {
    const a = PI * 1.25 - i / 10 * PI * 1.5, m = add(parent, new THREE.BoxGeometry(3, 8, 2), glow(0), Math.cos(a) * radius, Math.sin(a) * radius, 0);
    m.rotation.z = a - PI / 2; return m;
  });
  return v => lights.forEach((l, i) => i / 10 <= v + .001 ? l.material.color.setRGB(1.1, .3 + .3 * (1 - i / 10), .1) : l.material.color.setRGB(.09, .07, .055));
}

function volumeKnob(M) {
  const g = new THREE.Group(), knob = new THREE.Group(), show = arc(g, 43);
  const base = add(knob, new THREE.CylinderGeometry(27, 30, 20, 40), M.black, 0, 0, 8); base.rotation.x = PI / 2;
  for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2, r = add(knob, new THREE.BoxGeometry(3, 2.2, 17), M.black, Math.cos(a) * 29, Math.sin(a) * 29, 8); r.rotation.z = a; }
  const top = add(knob, new THREE.CylinderGeometry(21, 22, 4, 40), M.steel, 0, 0, 19); top.rotation.x = PI / 2;
  add(knob, new THREE.BoxGeometry(3.4, 15, 1.4), glow(0xe02a1c), 0, 13, 21.6);
  g.add(knob); g.rotation.set(-.3, .16, 0);
  return { g, update(dt, t, s) { show(s.value); knob.rotation.z = PI * .75 - s.value * PI * 1.5; g.scale.setScalar(1 + s.heat * .08); } };
}

function mouseModel(M, left) {
  const g = new THREE.Group(), shell = new THREE.SphereGeometry(1, 40, 28), P = shell.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); P.setXYZ(i, P.getX(i) * 20 * (1 - .1 * y), y * 32, z > 0 ? z * 13 * (1 - .22 * y) : z * 3); }
  shell.computeVertexNormals(); g.add(new THREE.Mesh(shell, M.black));
  const curve = (x0, y0, x1, y1) => { const pts = []; for (let i = 0; i <= 14; i++) { const x = x0 + (x1 - x0) * i / 14, y = y0 + (y1 - y0) * i / 14, u = y / 32, w = x / (20 * (1 - .1 * u)); pts.push(new THREE.Vector3(x, y, 13 * (1 - .22 * u) * Math.sqrt(Math.max(0, 1 - u * u - w * w)) + .3)); } return new THREE.CatmullRomCurve3(pts); };
  add(g, new THREE.TubeGeometry(curve(0, 5, 0, 31), 20, .8, 6), M.pit); add(g, new THREE.TubeGeometry(curve(-19.4, 5, 19.4, 5), 20, .8, 6), M.pit);
  const wheel = add(g, new THREE.CylinderGeometry(4.6, 4.6, 4, 20), M.steel, 0, 18, 9); wheel.rotation.z = PI / 2;
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 31, 1], [1, 40, 1], [7, 47, 0], [4, 56, -2]].map(p => new THREE.Vector3(...p))), 24, 1.6, 8), M.black);
  let button = null;
  if (left) { // the left button is lit
    const s = new THREE.SphereGeometry(1, 40, 28), Q = s.attributes.position, idx = [], I = s.index.array;
    for (let i = 0; i < Q.count; i++) { const y = Q.getY(i), z = Q.getZ(i); Q.setXYZ(i, Q.getX(i) * 20.4 * (1 - .1 * y), y * 32.4, z > 0 ? z * 13.4 * (1 - .22 * y) : z * 3); }
    for (let i = 0; i < I.length; i += 3) { const k = [I[i], I[i + 1], I[i + 2]]; if (k.every(j => Q.getX(j) < -1.2 && Q.getY(j) > 6 && Q.getZ(j) > 0)) idx.push(...k); }
    s.setIndex(idx); s.computeVertexNormals(); button = mat(0xb01a10, .4, .1, { emissive: 0x9a0e06, emissiveIntensity: 1 }); g.add(new THREE.Mesh(s, button));
  }
  return { g, button, wheel };
}

function mouseDial(M) {
  const g = new THREE.Group(), show = arc(g, 43), m = mouseModel(M); m.g.scale.setScalar(.92); m.g.position.set(0, -4, 6); g.add(m.g); g.rotation.set(-.3, .16, 0);
  return { g, update(dt, t, s) { show(s.value); m.g.position.x = Math.sin(t * (1 + s.value * 6)) * (2 + s.value * 5) * s.heat; m.wheel.rotation.x += dt * s.heat * 6; g.scale.setScalar(1 + s.heat * .08); } };
}

function bulb(M) {
  const g = new THREE.Group(), pts = [[0, 34], [10, 32], [19, 25], [23, 14], [21, 3], [15, -7], [11, -15], [10, -20]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.MeshStandardMaterial({ color: 0xffe2b0, roughness: .08, metalness: .1, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, emissive: 0xff8a2a });
  const fil = glow(0xffffff), wire = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(-8 + i / 24 * 16, 10 + (i % 2 ? 3 : -3), Math.sin(i) * 2)));
  add(g, new THREE.TubeGeometry(wire, 80, .9, 6), fil);
  for (const x of [-8, 8]) add(g, new THREE.CylinderGeometry(.7, .7, 28, 6), M.steel, x, -4);
  for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(9.5, 1.9, 8, 24), M.steel, 0, -21 - i * 3.6).rotation.x = PI / 2;
  add(g, new THREE.CylinderGeometry(9.4, 7, 20, 24), M.steel, 0, -30); add(g, new THREE.SphereGeometry(5, 14, 10), M.pit, 0, -40);
  add(g, new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 40), glass);
  g.rotation.set(.1, 0, -.24); let v = 1; // it never flickers: the choice is about flashes
  return { g, update(dt, t, s) { v += ((s.value ? .16 : 1) - v) * Math.min(1, dt * 6); fil.color.setRGB(.25 + v * 5, .1 + v * 3.2, .03 + v * 1.4); glass.emissiveIntensity = v * .75; g.scale.setScalar(1 + s.heat * .08); } };
}

// ---------- key page objects
function keyCap(text, w = 34) {
  const g = new THREE.Group(), long = text.length > 1;
  const geo = new THREE.CylinderGeometry(18.4, 24, 13, 4, 1).toNonIndexed(); geo.rotateY(PI / 4); geo.rotateX(PI / 2); geo.scale(w / 34, 1, 1); geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, mat(0x2b2723, .62, .15)));
  const h = 96, c = h * w / 34, t = texture(c, h, q => { q.fillStyle = '#e9dfc6'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `bold ${long ? 44 : 62}px Menlo, monospace`; q.fillText(text, c / 2, h / 2 + 3); });
  add(g, new THREE.PlaneGeometry(w * .76, 26), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), 0, 0, 7);
  g.rotation.set(-.36, .14, 0); return g;
}

// A jointed figure, seen from the side. Angles: 0 is straight down, positive is forward.
function figure(M, kind) {
  const g = new THREE.Group(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const bone = (r, l) => add(g, new THREE.CapsuleGeometry(r, l, 6, 14), M.bone), limbs = [];
  const torso = bone(6.6, 15), pelvis = add(g, new THREE.SphereGeometry(6.4, 16, 12), M.bone), head = add(g, new THREE.SphereGeometry(7, 20, 16), M.bone), neck = bone(2.2, 5);
  for (let i = 0; i < 4; i++) limbs.push([bone(i < 2 ? 3.4 : 2.6, i < 2 ? 15 : 12), bone(i < 2 ? 2.7 : 2.1, i < 2 ? 15 : 12), add(g, new THREE.SphereGeometry(i < 2 ? 3.4 : 2.5, 12, 10), M.bone), add(g, new THREE.SphereGeometry(1, 12, 10), M.bone)]);
  const put = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, v.copy(b).sub(a).normalize()); };
  const at = (o, a, l) => new THREE.Vector3(o.x + Math.sin(a) * l, o.y - Math.cos(a) * l, o.z);
  g.rotation.y = -.45;
  return { g, update(dt, t) {
    const run = kind === 'run', low = kind === 'crouch', w = t * (run ? 9 : low ? 2.4 : 4.2), lean = run ? .32 : low ? .62 : .06, A = run ? .95 : low ? .2 : .5;
    const hip = new THREE.Vector3(low ? -7 : 0, (low ? -19 : -3) + Math.abs(Math.cos(w)) * (run ? 4 : 1.4), 0), chest = new THREE.Vector3(hip.x + Math.sin(lean) * 24, hip.y + Math.cos(lean) * 24, 0), top = new THREE.Vector3(chest.x + Math.sin(lean) * 13, chest.y + 14, 0);
    pelvis.position.copy(hip); put(torso, hip, chest); put(neck, chest, top); head.position.copy(top).add(v.set(1, 2, 0)); head.scale.set(1, 1.2, .9);
    limbs.forEach(([a, b, joint, end], i) => {
      const leg = i < 2, side = i % 2 ? 1 : -1, s = Math.sin(w + (i % 2 ? PI : 0) + (leg ? 0 : PI)), o = new THREE.Vector3(leg ? hip.x : chest.x, leg ? hip.y : chest.y + 1, side * (leg ? 4.5 : 9));
      const a1 = leg ? (low ? 1.25 + s * A : s * A + (run ? .25 : 0)) : (low ? .75 + s * .1 : s * A * .9), bend = leg ? (low ? -1.75 : -(run ? .45 + 1.1 * Math.max(0, Math.cos(w + (i % 2 ? PI : 0))) : .1 + .6 * Math.max(0, Math.cos(w + (i % 2 ? PI : 0))))) : (run ? 1.5 : low ? .9 : .3);
      const l = leg ? 20 : 16, k = at(o, a1, l), e = at(k, a1 + bend, l); put(a, o, k); put(b, k, e); joint.position.copy(k); end.position.copy(e); if (leg) { end.scale.set(6, 2.6, 3); end.position.x += 3; } else end.scale.setScalar(3);
    });
  } };
}

function handWithKey() {
  const g = new THREE.Group(), h = new THREE.Group(); h.add(new THREE.Mesh(handGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const k = keyMesh(true, 1); k.traverse(o => { if (o.isMesh) o.material = mat(0xc9a24a, .3, .85); }); k.position.set(-.05, .03, 0); k.rotation.z = -1.9; h.add(k);
  h.scale.setScalar(265); h.position.set(-6, 26, 0); g.add(h);
  return { g, update(dt, t) { h.rotation.y = Math.sin(t * .9) * .22; k.rotation.x = Math.sin(t * 1.8) * .5; } };
}

function openDoor(M) {
  const g = new THREE.Group(), light = glow(0xffd9a0); light.color.multiplyScalar(1.5);
  add(g, new THREE.PlaneGeometry(38, 72), light, 0, 0, -3); for (const x of [-21, 21]) add(g, new THREE.BoxGeometry(5, 78, 8), M.wood, x, 0, 0); add(g, new THREE.BoxGeometry(47, 5, 8), M.wood, 0, 38, 0);
  const hinge = new THREE.Group(); hinge.position.set(-18, 0, 0); add(hinge, new THREE.BoxGeometry(37, 72, 3), M.wood, 18.5, 0, 0); add(hinge, new THREE.SphereGeometry(2.4, 12, 8), M.brass, 32, -2, 3); g.add(hinge); g.rotation.y = .3;
  return { g, update(dt, t) { hinge.rotation.y = -1.15 - Math.sin(t * .8) * .25; } };
}

const still = (g, x, y, z = 0, s = 1) => { g.rotation.set(x, y, z); g.scale.setScalar(s); return { g, update(dt, t) { g.rotation.y = y + Math.sin(t * .8) * .2; } }; };

export class Menu3D {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 100, 3000); this.mode = 'menu'; this.reveal = 0; this.objects = new Map(); this.cx = this.cy = 0;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const room = new THREE.Scene(); room.background = new THREE.Color(0x070504);   // what the metal reflects
    for (const [x, y, z, w, h, c, i] of [[-3, 4, 3, 4, 2, 0xffc98a, 7], [5, 1, 2, 1, 5, 0x6f8fb8, 2.2], [0, -4, 2, 8, 1, 0x7a2010, 1.2], [0, 1, 6, 1.5, 3, 0xffe0b8, 2.5]]) { const p = add(room, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), x, y, z); p.material.color.set(c).multiplyScalar(i); p.lookAt(0, 0, 0); }
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
    this.scene.add(new THREE.HemisphereLight(0xffe9cc, 0x1a100a, .55)); const key = new THREE.DirectionalLight(0xffd2a0, 2.3); key.position.set(-1.2, 1.6, 1.8); const rim = new THREE.DirectionalLight(0x6d8fc0, 1.3); rim.position.set(2, .4, -.6); this.scene.add(key, rim);
    this.over = new THREE.Scene(); this.oc = new THREE.Camera();
    this.u = { t: { value: this.rt.texture }, page: { value: 0 }, cover: { value: 1 } };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, premultipliedAlpha: true, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      // shade: darker behind the words on the left and at the bottom of the start screen; even on the key page
      fragmentShader: 'uniform sampler2D t; uniform float page,cover; varying vec2 v; vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); } void main(){ vec4 c=texture2D(t,v); vec3 k=pow(aces(c.rgb/max(c.a,.001)*.8),vec3(1./2.2)); float s=mix(max(.86*(1.-smoothstep(.12,.62,v.x)),.8*(1.-smoothstep(.02,.34,v.y))),.86,page); s=max(s,cover); gl_FragColor=vec4(k*c.a,c.a+(1.-c.a)*s); }' }));
    q.frustumCulled = false; this.over.add(q);
    const M = this.M = { brass: mat(0xffffff, .42, .85, { map: metalTexture('#8a672c', '58,24,8', .5) }), iron: mat(0xffffff, .6, .75, { map: metalTexture('#4a4039', '110,46,18', .55) }), steel: mat(0x9a9c9e, .28, .95), black: mat(0x24211f, .42, .25), pit: mat(0x050404, .9, 0), bone: mat(0x8f7f66, .6, .05), wood: mat(0x4a2a17, .6, .05) };
    this.make = {
      easy: () => padlock(4, M), normal: () => padlock(8, M), hard: () => padlock(12, M), volume: () => volumeKnob(M), mouse: () => mouseDial(M), bulb: () => bulb(M), rail: () => this.rail(), title: () => title(),
      walk: () => figure(M, 'walk'), run: () => figure(M, 'run'), crouch: () => figure(M, 'crouch'), hand: () => handWithKey(), door: () => openDoor(M),
      click: () => { const m = mouseModel(M, true); m.g.scale.setScalar(.95); m.g.rotation.set(-.3, .2, 0); return { g: m.g, update(dt, t) { m.button.emissiveIntensity = .7 + .6 * Math.max(0, Math.sin(t * 3)); } }; },
      map: () => still(mapModel(), -.18, .1, .05, 1.35), watch: () => still(watchModel(), -.25, .45, -.12, 1.25), notes: () => still(notesModel(3).g, -.15, .3, .04, 1.4),
      torch: () => { const h = handTorch(true), g = new THREE.Group(), s = new THREE.Group(), F = { on: true, bat: 78, out: 0, level: .8 }; s.scale.setScalar(330); s.add(h.g); g.add(s); return { g, update(dt, t) { h.update(F, dt, t, { hidden: null, bob: 0 }, 0); h.g.position.set(0, 0, 0); h.g.rotation.set(PI / 2, 0, 0); g.rotation.set(0, Math.sin(t * .8) * .2, -.5); } }; },
    };
  }
  rail() { // the iron bar that carries the locks; its length follows the page
    const g = new THREE.Group(), bar = add(g, new THREE.CylinderGeometry(6, 6, 1, 18), this.M.iron); bar.rotation.z = PI / 2; const caps = [-1, 1].map(() => { const c = add(g, new THREE.SphereGeometry(11, 20, 14), this.M.iron); c.scale.x = .7; return c; });
    return { g, update(dt, t, s) { bar.scale.y = s.w; caps[0].position.x = -s.w / 2; caps[1].position.x = s.w / 2; } };
  }
  size(w, h, scale) { this.w = w; this.h = h; const c = this.cam; c.aspect = w / h; c.fov = 2 * Math.atan(h / 2 / DEPTH) * 180 / PI; c.position.set(0, 0, DEPTH); c.updateProjectionMatrix(); const px = Math.max(scale, Math.min(devicePixelRatio, 1.5)); this.rt.setSize(w * px | 0, h * px | 0); }
  // Finds the page elements of one page and gives each its object. data-o="name" or data-o="key:Shift:86".
  page(root) { if (this.root === root) return; this.root = root; for (const o of this.objects.values()) o.g.visible = false; this.list = [...root.querySelectorAll('[data-o]')].map(el => { let o = this.objects.get(el); if (!o) { const [n, a, b] = el.dataset.o.split(':'); o = n === 'key' ? { g: keyCap(a, +b || 34) } : this.make[n](); this.scene.add(o.g); this.objects.set(el, o); o.heat = 0; } o.g.visible = true; return [el, o]; }); }
  open(name) { for (const [el, o] of this.list) if (el.dataset.o === name) o.opening = true; }
  update(dt, t, shade) {
    this.u.page.value = shade; this.u.cover.value = 1 - this.reveal;
    for (const [el, o] of this.list) {
      const b = el.getBoundingClientRect(), host = el.closest('button,label') || el, input = host.querySelector('input'), hot = host.matches(':hover,:focus-within') && !host.disabled;
      o.g.position.set(b.left + b.width / 2 - this.w / 2, this.h / 2 - (o.anchorTop ? b.top : b.top + b.height / 2), 0); o.heat += ((hot ? 1 : 0) - o.heat) * Math.min(1, dt * 9);
      o.update?.(dt, t, { hot, heat: o.heat, disabled: host.disabled, w: b.width, value: !input ? 0 : input.type === 'checkbox' ? +input.checked : (input.value - input.min) / (input.max - input.min) });
    }
  }
  render() { const r = this.r, a = r.getClearAlpha(), c = r.getClearColor(new THREE.Color()), k = r.autoClear; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); r.setClearColor(c, a); r.setRenderTarget(null); r.autoClear = false; r.render(this.over, this.oc); r.autoClear = k; }
}
