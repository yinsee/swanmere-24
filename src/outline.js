// A thin line around the thing that E will use, and around the lock that fits a held key.
// Copies of the meshes are drawn to a small mask; the final pass draws the edge of the mask.
import * as THREE from 'three';
const N = 4, GREEN = [.2, 1, .42], tmp = new THREE.Color();
export const rgb = css => { const o = { r: 0, g: 0, b: 0 }; tmp.setStyle(css).getRGB(o, THREE.SRGBColorSpace); return [o.r, o.g, o.b]; };
export class Outline {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.pool = []; this.live = new Map();
    this.mats = Array.from({ length: N }, () => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector3() }, k: { value: 0 } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c,k); }', side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
    this.box = new THREE.BoxGeometry(1, 1, 1);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  // want: [{ id, roots: [Object3D], or box: [x, y, z, w, h, d], color, k }]. Lines fade in and out.
  set(want, dt) {
    for (const e of this.live.values()) e.to = 0; for (const w of want) { const e = this.live.get(w.id) || { k: 0 }; Object.assign(e, w, { k: e.k, to: w.k, color: w.color || GREEN }); this.live.set(w.id, e); }
    for (const [id, e] of this.live) { e.k += (e.to - e.k) * Math.min(1, dt * (e.to > e.k ? 9 : 14)); if (e.to === 0 && e.k < .02) this.live.delete(id); }
  }
  render(cam) {
    const list = [...this.live.values()].sort((a, b) => b.k - a.k).slice(0, N); if (!list.length) return false; let n = 0;
    const put = (geo, m, mat) => { const q = this.pool[n] || (this.pool[n] = new THREE.Mesh()); if (!q.parent) { q.matrixAutoUpdate = q.matrixWorldAutoUpdate = q.frustumCulled = false; this.scene.add(q); } q.geometry = geo; q.material = mat; q.matrixWorld.copy(m); q.visible = true; n++; return q; };
    list.forEach((e, i) => { const mat = this.mats[i]; mat.uniforms.c.value.set(...e.color); mat.uniforms.k.value = e.k; if (e.box) { const [x, y, z, w, h, d] = e.box; put(this.box, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z), mat); } else for (const o of e.roots) o.traverseVisible(c => { if (c.isMesh) put(c.geometry, c.matrixWorld, mat); }); });
    for (let i = n; i < this.pool.length; i++) this.pool[i].visible = false; const r = this.r, a = r.getClearAlpha(); r.setClearAlpha(0); r.setRenderTarget(this.rt); r.render(this.scene, cam); r.setClearAlpha(a); return true;
  }
}
