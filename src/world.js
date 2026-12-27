// Loads the baked house, and owns the shared surface shader, lamps, doors and lift.
import * as THREE from 'three';
import { Nav, Occ } from './nav.js';
import { LEVEL_Y, floorOf } from './config.js';
export const SLOTS = 6;
export const U = { uTime: { value: 0 }, uOcc: { value: null }, uOccMin: { value: new THREE.Vector3() }, uOccSize: { value: new THREE.Vector3(1, 1, 1) }, uLP: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) }, uGlow: { value: 0 }, uRot: { value: 0 } };
const VOX = `
uniform highp sampler3D uOcc; uniform vec3 uOccMin, uOccSize, uLP[${SLOTS}]; uniform float uTime, uGlow, uRot; varying vec3 vWP;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float voxShadow(vec3 wn, vec3 lp){ vec3 a=vWP+wn*.27, d=lp-a; float l=length(d); d/=max(l,1e-3); float e=l-.45, t=.05+.24*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.;
  for(int i=0;i<30;i++){ if(t>e||s>.95) break; vec3 u=(a+d*t-uOccMin)/uOccSize; if(all(greaterThan(u,vec3(0)))&&all(lessThan(u,vec3(1)))) s+=texture(uOcc,u).r*1.25; t+=.24; } return clamp(1.-s,0.,1.); }
`;
// Adds voxel-shadowed lamps to any standard material. house=true also reads the baked vertex attributes.
export function patch(mat, { house = false, glass = false, glow = false } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; ${house ? 'attribute vec4 aN, aC, aM; varying vec4 vC, vM; varying float vSm; varying vec3 vNrm;' : ''}`).replace('#include <normal_vertex>', house ? 'vNrm = transformedNormal;' : '#include <normal_vertex>')
      .replace('#include <beginnormal_vertex>', house ? 'vec3 objectNormal = aN.w > .5 ? aN.xyz : vec3(0.,1.,0.); vSm = aN.w; vC = aC; vM = aM;' : '#include <beginnormal_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wq = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq = instanceMatrix*wq;\n#endif\n vWP = (modelMatrix*wq).xyz; }`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${VOX}${house ? 'varying vec4 vC, vM; varying float vSm; varying vec3 vNrm;' : ''}`);
    if (house) f = f.replace('#include <normal_fragment_begin>', `float faceDirection = gl_FrontFacing ? 1. : -1.; vec3 nFlat = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        vec3 normal = vSm > .5 ? normalize(vNrm) : nFlat; if (dot(normal, nFlat) < 0.) normal = -normal; vec3 nonPerturbedNormal = normal;
        vec3 wN = inverseTransformDirection(normal, viewMatrix); float kind = floor(vC.w*255.+.5);
        { float far = clamp(1.-length(vViewPosition)/9.,0.,1.); if (far > 0.) { float e=.004; vec3 q=vWP*(kind==1.?vec3(46.,46.,9.):kind==4.?vec3(150.):kind==3.?vec3(30.):vec3(70.)); float b0=n3(q); vec3 g=vec3(n3(q+vec3(.35,0,0)),n3(q+vec3(0,.35,0)),n3(q+vec3(0,0,.35)))-b0; float amp=(kind==5.||kind==7.||kind==8.)?.03:kind==4.?.32:kind==1.?.12:.16; vec3 wn2=normalize(wN-(g-wN*dot(g,wN))*amp*far); normal=normalize((viewMatrix*vec4(wn2,0.)).xyz); } }`)
      .replace('#include <color_fragment>', `{ vec3 bc=pow(vC.rgb,vec3(2.2)); float kd=floor(vC.w*255.+.5); float g1=n3(vWP*.9), g2=n3(vWP*3.7+9.), g3=n3(vWP*vec3(13.,1.6,13.)); float grime=smoothstep(.35,.95,g1*.6+g2*.45); if(kd==1.) bc*=.74+.42*n3(vWP*vec3(26.,26.,3.2)); if(kd==4.) bc*=.8+.3*n3(vWP*60.);
          bc*=mix(1.,.38,grime*(kd==8.?.2:.85)); if(kd==3.||kd==2.||kd==6.) { bc*=1.-.35*smoothstep(.55,.85,g3)*g1; bc=mix(bc,vec3(.09,.012,.008),smoothstep(.62,.8,n3(vWP*vec3(1.7,.5,1.7)+uRot*3.)*.7+g3*.35)*uRot); }
          diffuseColor.rgb=bc*.86; ${glass ? 'diffuseColor.a = clamp(vM.w*.7,.08,.5);' : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.x*(.8+.5*n3(vWP*5.)),.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y*.8;');
    else f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 wN = inverseTransformDirection(normal, viewMatrix);');
    f = f.replace('#include <lights_fragment_begin>', LIGHTS);
    if (house || glow) f = f.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb*${glow ? '1.' : 'vM.z'}*(min(1.,dot(reflectedLight.directDiffuse,vec3(.5))*1.6)*1.5+uGlow);\n#include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `h${house}g${glass}w${glow}`; return mat;
}
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight );\n if (directLight.visible) directLight.color *= voxShadow(wN, uLP[UNROLLED_LOOP_INDEX]);');

export function occTexture(occ) { const t = new THREE.Data3DTexture(occ.d, occ.n[0], occ.n[1], occ.n[2]); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; occ.tex = t; return t; }
export function useOcc(occ) { U.uOcc.value = occ.tex; U.uOccMin.value.set(...occ.min); U.uOccSize.value.set(...occ.n).multiplyScalar(occ.cell); }

export class House {
  async load(progress) {
    const meta = this.meta = await (await fetch('assets/house.json')).json(), r = await fetch('assets/house.bin.gz'), total = +r.headers.get('Content-Length'); let got = 0;
    const count = new TransformStream({ transform(c, k) { got += c.length; progress(got / total); k.enqueue(c); } });
    const ab = await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const w = meta.walk; this.nav = new Nav(w, new Uint8Array(ab, w.counts, w.nx * w.nz), new Int16Array(ab, w.hs, w.n)); this.nav.setShaft(-3.3, 4.1, LEVEL_Y);
    this.occ = new Occ(meta.occ, new Uint8Array(ab, meta.occ.o, meta.occ.n[0] * meta.occ.n[1] * meta.occ.n[2])); occTexture(this.occ);
    this.group = new THREE.Group(); this.mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { house: true }); this.glass = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), { house: true, glass: true });
    const geo = c => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ab, c.p, c.nv * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(ab, c.n, c.nv * 4), 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(ab, c.c, c.nv * 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(ab, c.m, c.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ab, c.i, c.ni), 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...c.box.slice(0, 3)), new THREE.Vector3(...c.box.slice(3))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; };
    this.chunks = meta.chunks.map(c => { const m = new THREE.Mesh(geo(c), c.glass ? this.glass : this.mat); m.castShadow = !c.glass; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = c; this.group.add(m); return m; });
    // movable parts
    this.doors = new Map(); this.boxes = new Map(); this.car = new THREE.Group(); this.group.add(this.car); this.carDoors = []; this.movers = [];
    for (const o of meta.movers) {
      const m = new THREE.Mesh(geo(o), o.glass ? this.glass : this.mat); m.castShadow = !o.glass; m.receiveShadow = true; const g = new THREE.Group(); g.add(m); m.userData = o; const pv = o.pivot && !(o.offset) ? o.pivot : null; if (pv) { g.position.set(...pv); m.position.set(-pv[0], -pv[1], -pv[2]); }
      const part = { g, m, o, pv }; if (o.type === 'car') { this.car.add(g); if (o.carDoor && o.offset) this.carDoors.push(part); continue; } this.group.add(g); this.movers.push(part);
      const map = o.type === 'door' ? this.doors : this.boxes; let d = map.get(o.id); if (!d) map.set(o.id, d = { id: o.id, name: (o.en || '').startsWith('Lift') ? '电梯门' : o.zh || o.en, parts: [], t: 0, target: 0, box: new THREE.Box3(), storedOpen: o.open, lift: o.id.startsWith('lift-door') ? +o.id.slice(-1) : -1 }); d.parts.push(part); d.box.union(m.geometry.boundingBox);
    }
    for (const d of [...this.doors.values(), ...this.boxes.values()]) { d.center = d.box.getCenter(new THREE.Vector3()); }
    for (const d of this.doors.values()) this.setupDoor(d);
    for (const d of this.boxes.values()) d.open = false;
    { // iron bars across the foot of the garden stairs: no way out through the garage
      const iron = patch(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: .55, metalness: .6 })), bar = (w, h, x, y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, .035), iron); q.position.set(x, y, 5.98); q.castShadow = true; gate.add(q); }, gate = this.gate = new THREE.Group(); for (let x = 17.15; x < 19.3; x += .14) bar(.03, 3.2, x, -2.4); for (const y of [-3.75, -2.7, -1.65]) bar(2.2, .06, 18.2, y); this.group.add(gate); }
    this.carFloor = 2; this.carY = LEVEL_Y[2]; this.car.userData.base = LEVEL_Y[2];
    return this;
  }
  // t=0 is the stored pose, t=1 the moved pose
  apply(part, t) { const o = part.o; if (o.offset) part.g.position.set(o.offset[0] * t, o.offset[1] * t, o.offset[2] * t); else if (part.pv) { const a = o.angle * t; if (o.axis === 'y') part.g.rotation.z = -a; else if (o.axis === 'x') part.g.rotation.x = a; else part.g.rotation.y = a; } }
  setupDoor(d) {
    d.closedT = d.storedOpen ? 1 : 0; d.openT = 1 - d.closedT; const box = new THREE.Box3();
    for (const p of d.parts) { this.apply(p, d.closedT); p.g.updateMatrixWorld(true); box.union(p.m.geometry.boundingBox.clone().applyMatrix4(p.m.matrixWorld)); }
    const b = d.blocker = { x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z, on: false, door: d }; for (const [p, q] of [['x0', 'x1'], ['z0', 'z1']]) if (b[q] - b[p] > .4) { b[p] += .06; b[q] -= .06; }
    d.shut = d.id === 'piano-lounge'; /* the ground floor has one way out: the front door */ this.nav.blockers.push(b); d.center = box.getCenter(new THREE.Vector3()); d.floor = floorOf(box.min.y + .1); this.setDoor(d, false, true);
  }
  setDoor(d, open, now) { d.open = open; d.target = open ? d.openT : d.closedT; if (now) { d.t = d.target; for (const p of d.parts) this.apply(p, d.t); } d.blocker.on = !open; }
  setBox(d, open) { d.open = open; d.target = open ? 1 : 0; }
  update(dt, eye, dark) {
    for (const map of [this.doors, this.boxes]) for (const d of map.values()) if (d.t !== d.target) { const s = dt * (d.speed || (map === this.boxes ? 2.2 : 1.15)); d.t = d.t < d.target ? Math.min(d.target, d.t + s) : Math.max(d.target, d.t - s); const e = d.t * d.t * (3 - 2 * d.t); for (const p of d.parts) this.apply(p, e); }
    const f = floorOf(eye.y - 1.2), below = eye.y < 1.0, stair = eye.x > 13 && eye.z > 5.5;
    for (const m of this.chunks) { const c = m.userData, b = c.box; let v = c.floor <= 1 ? (f <= 1 ? Math.abs(c.floor - f) <= 1 : stair && f === 2) : f >= 2 || (below && stair); if (v) { const dx = Math.max(b[0] - eye.x, 0, eye.x - b[3]), dz = Math.max(b[2] - eye.z, 0, eye.z - b[5]), D = Math.hypot(dx, dz); v = D < (c.detail ? 9 : 34); m.castShadow = !c.glass && !c.detail && D < 15; } m.visible = v; }
    for (const p of this.movers) { const b = p.o.box; p.g.visible = Math.hypot((b[0] + b[3]) / 2 - eye.x, (b[2] + b[5]) / 2 - eye.z) < (p.o.type === 'box' ? 11 : 24) && Math.abs(b[1] - eye.y) < 6; }
    this.car.position.y = this.carY - LEVEL_Y[2]; this.car.visible = Math.abs(eye.x + 3.3) < 16 && Math.abs(this.carY - eye.y) < 6;
  }
  setCarDoors(t) { for (const p of this.carDoors) this.apply(p, t); }
}
// Six light slots follow the nearest usable lamps. Lamps fade, so slots never pop.
export class Lamps {
  constructor(scene) { this.slots = Array.from({ length: SLOTS }, () => { const l = new THREE.PointLight(0xffc890, 0, 8.5, 1.7); scene.add(l); return { l, lamp: null, k: 0 }; }); this.list = []; this.tick = 0; }
  use(list, occ) { this.list = list; this.occ = occ; for (const s of this.slots) { s.lamp = null; s.k = 0; } }
  level(l, t) { if (l.dead || !l.on) return 0; let v = l.k ?? 1; if (this.soft) return l.flick > 0 ? v * .35 : l.bad ? v * (.6 + .3 * Math.sin(t * 1.3 + l.seed)) : v; if (l.bad) { const q = Math.sin(t * 31 + l.seed * 9) * Math.sin(t * 7.3 + l.seed * 5) + Math.sin(t * 1.7 + l.seed * 3); v *= q > .1 ? 1 : q > -.2 ? .35 : .02; } if (l.flick > 0) v *= Math.random() < .5 ? .05 : 1.1; return v; }
  update(dt, t, eye, scale = 1) {
    if ((this.tick -= dt) <= 0) { this.tick = .22; const c = []; for (const l of this.list) { if (l.dead || !l.on) continue; const dy = Math.abs(l.p[1] - eye.y), d = Math.hypot(l.p[0] - eye.x, l.p[2] - eye.z); if (d > 17 || dy > 4.2) continue; const los = this.occ.clear(eye, { x: l.p[0], y: l.p[1], z: l.p[2] }, .55); c.push([d + dy + (los ? 0 : 5), l]); } c.sort((a, b) => a[0] - b[0]); const want = new Set(c.slice(0, SLOTS).map(q => q[1])); for (const s of this.slots) if (s.lamp && want.has(s.lamp)) { want.delete(s.lamp); s.out = false; } else s.out = true; for (const l of want) { const s = this.slots.find(q => q.out && q.k <= .01); if (s) { s.lamp = l; s.out = false; } } }
    let near = 0; for (let i = 0; i < SLOTS; i++) { const s = this.slots[i]; s.k = Math.max(0, Math.min(1, s.k + (s.out ? -dt * 4 : dt * 3))); const l = s.lamp; if (!l) { s.l.intensity = 0; continue; } if (l.flick > 0) l.flick -= dt; const v = this.level(l, t) * s.k * scale; s.l.position.set(...l.p); s.l.color.set(l.color); s.l.intensity = v * (l.i ?? 5); U.uLP.value[i].set(...l.p); const d = Math.hypot(l.p[0] - eye.x, l.p[1] - eye.y, l.p[2] - eye.z); near += v * Math.max(0, 1 - d / 7); }
    const o = this.override; if (o) { const s = this.slots[0]; s.l.position.set(...o.p); s.l.color.set(o.color); s.l.intensity = o.i; U.uLP.value[0].set(...o.p); }
    this.near = near;
  }
}
