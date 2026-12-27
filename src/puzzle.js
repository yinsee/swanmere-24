// Places cabinets, builds the lock chain, and checks that everything can be reached. Pure logic (tested in node).
import { CFG, ROOMS, LEVEL_Y, roomAt, floorOf } from './config.js';
import { rng } from './rng.js';
export const NUM = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾', '拾壹', '拾贰'];
export const SYMBOLS = 12;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const START = { x: -.5, y: .025, z: 1.2 };
export const FRONT = { x: 0, y: .025, z: -5.3 };

export function wallSpots(nav, occ, doors, { w = .62, d = .36, h = 1.0, clear = 1.1, stride = 3 } = {}) {
  const out = [];
  for (let k = 0; k < nav.n; k += stride) {
    const [x, y, z] = nav.pos(k); if (y < -8 || Math.min(...LEVEL_Y.map(l => Math.abs(l - y))) > .14) continue;
    const room = roomAt(x, y, z); if (!room || room.transit || room.id === 'gstair' || (room.id === 'garage' && x > 21)) continue;
    if (Math.hypot(x - FRONT.x, z - FRONT.z) < 2.2 && room.f === 2) continue;
    for (const [a, b] of DIRS) {
      if (nav.span(x + a * nav.cell, y, z + b * nav.cell, .1) >= 0) continue;
      const wall = (lx, hy) => { const X = x + (b ? lx : 0), Z = z + (a ? lx : 0); for (let t = .1; t < .75; t += .05) if (occ.at(X + a * t, y + hy, Z + b * t)) return t; return 9; };
      const base = wall(0, .5); if (base > .6) continue; let ok = true;
      for (const lx of [-w / 2 + .05, 0, w / 2 - .05]) for (const hy of [.35, .7, h - .05]) { const t = wall(lx, hy); if (Math.abs(t - base) > .11) { ok = false; break; } } if (!ok) continue;
      for (const lx of [-w / 2 - .05, 0, w / 2 + .05]) { for (let t = .05; t < clear; t += .1) if (nav.span(x - a * t + (b ? lx : 0), y, z - b * t + (a ? lx : 0), .12) < 0) { ok = false; break; } if (!ok) break; } if (!ok) continue;
      const cx = x + a * (base - d / 2 + .04), cz = z + b * (base - d / 2 + .04);
      let near = 9; for (const q of doors) { if (Math.abs(q.y - y) > 1.2) continue; near = Math.min(near, Math.hypot(q.x - cx, q.z - cz)); } if (near < 1.15) continue;
      out.push({ x: cx, y, z: cz, dx: -a, dz: -b, yaw: Math.atan2(-a, -b), stand: { x: x - a * .55, y, z: z - b * .55 }, room, nearDoor: near < 2.3, w, d, h });
    }
  }
  return out;
}
export function blockProp(nav, s, on = 1) { const pad = .2, hw = s.w / 2 + pad, hd = s.d / 2 + pad, ax = Math.abs(s.dx) > .5, X = ax ? hd : hw, Z = ax ? hw : hd; for (let x = s.x - X; x <= s.x + X; x += nav.cell / 2) for (let z = s.z - Z; z <= s.z + Z; z += nav.cell / 2) { const c = nav.colAt(x, z); if (c < 0) continue; for (let k = nav.start[c]; k < nav.start[c + 1]; k++) if (Math.abs(nav.h[k] - s.y) < .6) nav.block[k] = on; } }

export function modelContainers(meta, nav) {
  const m = new Map(); for (const o of meta.movers) if (o.type === 'box') { let q = m.get(o.id); if (!q) m.set(o.id, q = { id: o.id, name: o.zh || o.en, box: [...o.box], offset: o.offset }); else for (let i = 0; i < 3; i++) { q.box[i] = Math.min(q.box[i], o.box[i]); q.box[i + 3] = Math.max(q.box[i + 3], o.box[i + 3]); } }
  const out = []; for (const q of m.values()) { const b = q.box, c = [0, 1, 2].map(i => (b[i] + b[i + 3]) / 2); let fy = LEVEL_Y.reduce((a, l) => l <= b[1] + .1 && b[1] - l < b[1] - a ? l : a, -99); if (fy < -90) continue; if (c[1] - fy > 1.7) continue; const k = nav.nearest(c[0], fy, c[2], 1.15, .2); if (k < 0) continue; const p = nav.pos(k); out.push({ kind: 'drawer', id: q.id, name: q.name, x: c[0], y: c[1], z: c[2], stand: { x: p[0], y: p[1], z: p[2] }, room: roomAt(p[0], p[1], p[2]) }); }
  return out.filter(o => o.room);
}
export function doorCentres(meta) { const seen = new Map(); for (const o of meta.movers) if (o.type === 'door') { const b = o.box, c = { x: (b[0] + b[3]) / 2, y: Math.max(...LEVEL_Y.filter(l => l <= b[1] + .3)), z: (b[2] + b[5]) / 2 }; seen.set(o.id, c); if (o.open && o.offset) seen.set(o.id + '#', { ...c, x: c.x + o.offset[0], z: c.z + o.offset[2] }); if (o.open && o.pivot) seen.set(o.id + '#', { ...c, x: o.pivot[0], z: o.pivot[2] }); } return [...seen.values()]; }

// The lift is ignored here: every place must be reachable on foot.
export function generate(o) { const sh = o.nav.shaft; o.nav.shaft = null; try { return build(o); } finally { o.nav.shaft = sh; } }
function build({ nav, occ, meta, seed, difficulty }) {
  const N = CFG.locks[difficulty], gap = CFG.minGap[difficulty]; if (!generate.cache) generate.cache = { small: wallSpots(nav, occ, doorCentres(meta)), tall: wallSpots(nav, occ, doorCentres(meta), { w: .86, d: .56, h: 1.95, clear: 1.2 }), boxes: modelContainers(meta, nav) };
  const C = generate.cache; if (!C.base) { nav.block.fill(0); const D = nav.flood(START); C.base = []; for (let k = 0; k < nav.n; k++) if (isFinite(D[k])) C.base.push(k); }
  for (let attempt = 0; attempt < 40; attempt++) {
    const R = rng(seed + attempt * 7919); nav.block.fill(0); const used = [], P = { seed, difficulty, N, boxes: [], loose: [], lockers: [], notes: [] };
    const far = s => used.every(u => Math.abs(u.y - s.y) > 1 || Math.hypot(u.x - s.x, u.z - s.z) > 1.7);
    const take = (list, ok = () => true) => { for (let t = 0; t < 600; t++) { const s = R.pick(list); if (!s || !ok(s) || !far(s)) continue; used.push(s); blockProp(nav, s); return s; } return null; };
    const byRoom = {}; for (const s of C.small) (byRoom[s.room.id] ??= []).push(s); const roomIds = Object.keys(byRoom);
    const fuse = take(byRoom.liftlobby || []); if (!fuse) continue; P.fuse = fuse;
    const count = {}; let D = nav.flood(START); const dist = s => { const k = nav.even(nav.nearest(s.x, s.y, s.z, .6, .4)); return k < 0 ? Infinity : D[k]; };
    // solution 0 sits in an unlocked place; each lock hides the next solution
    const drawers = R.shuffle(C.boxes), usedDrawer = new Set(); let fail = false;
    const hideSoft = (min) => { // unlocked hiding place: a drawer of the house, or a loose cabinet
      if (R() < .6) for (const b of drawers) if (!usedDrawer.has(b.id) && isFinite(dist(b.stand)) && dist(b.stand) >= min) { usedDrawer.add(b.id); return { ...b }; }
      const ids = R.shuffle(roomIds); for (const id of ids) { const s = take(byRoom[id], q => dist(q.stand) >= min && isFinite(dist(q.stand))); if (s) { const o = { kind: 'cabinet', ...s }; P.loose.push(o); return o; } } return null; };
    const first = hideSoft(gap * .8); if (!first) continue; P.first = first; D = nav.flood(first.stand);
    const types = []; for (let i = 0; i < N; i++) types.push(['key', 'digits', 'symbols'][i % 3]); let T = R.shuffle(types); 
    for (let i = 0; i < N && !fail; i++) {
      const ids = R.shuffle(roomIds).sort((a, b) => (count[a] || 0) - (count[b] || 0)); let s = null;
      for (const id of ids) { const hid = byRoom[id].filter(q => q.nearDoor); s = (R() < .6 && take(hid, q => dist(q.stand) >= gap && isFinite(dist(q.stand)))) || take(byRoom[id], q => dist(q.stand) >= gap && isFinite(dist(q.stand))); if (s) break; }
      if (!s) { fail = true; break; } count[s.room.id] = (count[s.room.id] || 0) + 1;
      const type = T[i], len = difficulty === 'easy' ? 3 : 4, code = type === 'digits' ? Array.from({ length: len }, () => R.int(10)) : type === 'symbols' ? Array.from({ length: len }, () => R.int(SYMBOLS)) : null;
      P.boxes.push({ kind: 'cabinet', ...s, index: i, lock: type, code }); D = nav.flood(s.stand);
      if (i + 1 < N && T[i + 1] !== 'key' && R() < .4) { const h = hideSoft(gap * .7); if (h) { P.boxes[i].pointer = h; D = nav.flood(h.stand); } }
    }
    if (fail) continue;
    const place = s => difficulty === 'hard' ? ['地下二层', '地下一层', '首层', '二楼'][s.room.f] : s.room.name;
    const sol = i => { const b = P.boxes[i]; return b.lock === 'key' ? { type: 'key', index: i, where: place(b) } : { type: 'note', index: i, lock: b.lock, code: b.code, where: place(b) }; };
    first.loot = sol(0);
    P.boxes.forEach((b, i) => { if (i + 1 === N) b.loot = { type: 'main' }; else if (b.pointer) { b.pointer.loot = sol(i + 1); b.loot = { type: 'pointer', where: b.pointer.room.name, what: b.pointer.kind === 'drawer' ? b.pointer.name : '没有上锁的旧木柜', index: i + 1 }; P.notes.push(b.pointer); } else b.loot = sol(i + 1); });
    P.notes.push(first);
    for (let i = 0; i < 9; i++) { const s = take(byRoom[R.pick(roomIds)]); if (s) P.loose.push({ kind: 'cabinet', ...s, loot: { type: R.pick(['battery', 'battery', 'pills', 'scare', 'empty']) } }); }
    const lr = {}; for (const s of C.tall) (lr[s.room.id] ??= []).push(s); for (const id of R.shuffle(Object.keys(lr)).slice(0, 14)) { if (P.lockers.length >= 9) break; const s = take(lr[id]); if (s) P.lockers.push({ kind: 'locker', ...s, uses: 0 }); }
    P.drawerLoot = {}; for (const b of drawers) if (!usedDrawer.has(b.id)) { const v = R(); P.drawerLoot[b.id] = v < .24 ? 'battery' : v < .36 ? 'pills' : v < .42 ? 'scare' : 'empty'; }
    D = nav.flood(START); let lost = 0; for (const k of C.base) if (!nav.block[k] && !isFinite(D[k])) lost++; if (lost < 60 && [...P.boxes, ...P.loose, ...P.lockers, ...P.notes, { stand: { ...FRONT } }, fuse].every(b => isFinite(dist(b.stand)))) { P.attempt = attempt; P.battery = [...P.loose.map(l => l.loot?.type), ...Object.values(P.drawerLoot)].filter(t => t === 'battery').length; return P; }
  }
  throw new Error('No valid layout for seed ' + seed);
}
