// Paces the fear: long quiet, small wrong things, a false alarm, then the real one.
import { CFG, floorOf, roomAt, FLOOR_NAMES } from './config.js';
const pick = a => a[Math.random() * a.length | 0], rnd = (a, b) => a + Math.random() * (b - a);
import { floors } from './icons.js';
export class Director {
  constructor(G) { this.G = G; this.next = 26; this.stay = {}; this.back = { n: 0, last: 0 }; this.blackAt = 5.2; this.hour = -1; this.events = []; this.lastBig = 0; }
  later(s, f) { this.events.push({ t: s, f }); }
  behind(d = 4) { const p = this.G.player.p, f = this.G.forward; return { x: p.x - f.x * d + rnd(-1, 1), y: p.y + 1.4, z: p.z - f.z * d + rnd(-1, 1) }; }
  nearLamps(r = 9) { const e = this.G.camera.position; return this.G.lamps.list.filter(l => l.on && !l.dead && Math.hypot(l.p[0] - e.x, l.p[2] - e.z) < r && Math.abs(l.p[1] - e.y) < 3); }
  flicker(s, r) { for (const l of this.nearLamps(r)) l.flick = s * rnd(.6, 1.2); this.G.flash.glitch = Math.max(this.G.flash.glitch, s * .5); }
  update(dt) {
    const G = this.G, H = G.hour, A = G.audio, P = G.player; for (const e of [...this.events]) if ((e.t -= dt) <= 0) { this.events.splice(this.events.indexOf(e), 1); e.f(); }
    if (Math.floor(H) !== this.hour) { this.hour = Math.floor(H); if (this.hour > 0) this.onHour(this.hour); }
    this.phantomUpdate(dt);
    // rooms push the player out: the limits are the same all night
    const inBack = G.where === 'back', room = inBack ? null : roomAt(P.p.x, P.p.y, P.p.z); G.room = room; for (const k in this.stay) if (k !== room?.id) this.stay[k] = Math.max(0, this.stay[k] - dt * .5);
    if (room) { const s = this.stay[room.id] = (this.stay[room.id] || 0) + dt; if (s > CFG.roomWarn && s - dt <= CFG.roomWarn) { A.play('whisper', { pos: this.behind(2), gain: 1.4 }); G.ui.cue('eye', 'red'); } if (s > CFG.roomWarn && Math.random() < dt * .8) this.flicker(.5, 8); if (s > CFG.roomLimit) { this.stay[room.id] = CFG.roomWarn * .7; this.overstay(); } G.over = Math.max(0, s - CFG.roomWarn) / (CFG.roomLimit - CFG.roomWarn); } else G.over = 0;
    if (room !== this.prev) { this.prev = room; if (room && !inBack) this.enter(room); }
    if (H > this.blackAt && !inBack) { this.blackAt += rnd(3, 4.4); this.blackout(floorOf(P.p.y)); }
    if (!inBack && H >= CFG.monsterFrom && !G.monster.active && G.lift.state === 'idle') { if ((this.respawn = (this.respawn ?? 0) - dt) <= 0) this.release(); }
    if (inBack) { if (!G.monster.active && G.backT > 24 && G.hour >= CFG.monsterFrom) { const c = G.farSpot(13, 30); if (c) G.monster.spawn(c); } G.audio.loop('buzz', .32, { tc: .4 }); }
    if ((this.next -= dt) <= 0) { const calm = G.monster.state === 'hunt' || P.hidden || G.ui.typing; this.next = calm ? 12 : rnd(24, 58) * (H < 3 ? 1.1 : 1); if (!calm) this.scare(H); }
  }
  release() { const c = this.G.farSpot(this.first ? 14 : 24, 60); if (c) { this.G.monster.spawn(c); this.G.audio.play('slam', { pos: c, gain: 1.4, rate: .6 }); if (!this.first) { this.first = true; this.G.ui.cue('eye', 'red', 3500); this.G.audio.play('growl', { gain: .5, rate: .5 }); } } }
  onHour(h) { const G = this.G; if (h % 3 === 0 && h < 24) { G.peek = 2.4; G.audio.play('bell', { pos: { x: 0, y: 3, z: 0 }, gain: 1.6, rate: .8 }); } }
  enter(room) { const G = this.G; if (G.hour >= CFG.backroomsFrom && this.back.n < 3 && G.hour - this.back.last > 2.6 && G.monster.state !== 'hunt' && G.lift.state === 'idle') { const late = G.hour - Math.max(this.back.last, CFG.backroomsFrom); if (Math.random() < .07 + late * .05) { this.back.n++; this.back.last = G.hour; G.enterBack(); return; } } if (Math.random() < .1) this.later(rnd(.8, 2), () => this.slamNear()); }
  overstay() { const G = this.G; this.flicker(1.2, 9); const l = pick(this.nearLamps(6)); if (l) this.later(.9, () => this.pop(l)); G.sanity -= 9; if (G.monster.active) { G.monster.hear(G.player.p, 999); if (G.player.hidden) G.player.hidden.uses += 2; G.audio.play('scream', { pos: G.monster.p, gain: 1.2, rate: .55 }); } else { this.later(1.3, () => G.audio.play('knock', { pos: this.behind(2), gain: 2 })); this.phantom(); } }
  pop(l) { l.dead = true; this.G.audio.play('pop', { pos: { x: l.p[0], y: l.p[1], z: l.p[2] }, gain: 1.6 }); }
  blackout(f) { const G = this.G; G.audio.play('motor', { gain: .6, rate: .5 }).stop?.(G.audio.ctx.currentTime + .8); this.flicker(1, 30); this.later(1.1, () => { G.power[f] = false; G.applyPower(); G.audio.play('slam', { gain: .9, rate: .45 }); G.ui.cueHTML(floors(G.power), 4500); }); }
  slamNear() { const G = this.G, p = G.player.p; const d = [...G.house.doors.values()].filter(d => d.open && d.lift < 0 && Math.hypot(d.center.x - p.x, d.center.z - p.z) < 10 && Math.hypot(d.center.x - p.x, d.center.z - p.z) > 1.4 && Math.abs(d.center.y - p.y) < 3).sort(() => Math.random() - .5)[0]; if (!d) return false; d.speed = 7; G.house.setDoor(d, false); this.later(.13, () => { G.audio.play('slam', { pos: d.center, gain: 2 }); G.jolt(.35); d.speed = 0; }); return true; }
  phantom() { const G = this.G; if (G.monster.active || this.ph) return false; const c = G.sightSpot(7, 15); if (!c) return false; const m = G.monster; m.root.visible = true; m.root.position.set(c.x, c.y, c.z); m.root.rotation.y = Math.atan2(G.player.p.x - c.x, G.player.p.z - c.z); Object.assign(m.p, c); this.ph = { t: 0, seen: 0 }; m.still(); return true; }
  phantomUpdate(dt) { const h = this.ph, G = this.G; if (!h) return; const m = G.monster; if (m.active) { this.ph = null; return; } h.t += dt; if (m.visibleToPlayer()) h.seen += dt; if (h.seen > .1 && !h.s) { h.s = 1; G.audio.play('sting', { gain: .55, rate: .8 }); G.jolt(.5); } if (h.seen > .75 || h.t > 20 || m.dist() < 3.5) { if (h.seen > .1) { this.flicker(.9, 12); G.flash.out = .55; G.sanity -= 5; this.later(1.6, () => G.audio.play('step', { pos: this.behind(2.2), gain: 1.2, rate: .7 })); } m.away(); this.ph = null; } }
  scare(H) {
    const G = this.G, A = G.audio, quiet = H < 6, list = [];
    const add = (w, f) => list.push([w, f]);
    add(3, () => { const b = this.behind(3); for (let i = 0; i < 5; i++) this.later(i * .55, () => A.play('mstep', { pos: { x: b.x + i * .4, y: b.y + 3, z: b.z }, gain: .9 })); });
    add(2, () => A.play('whisper', { pos: this.behind(1), gain: 1.3 })); add(2, () => A.play('knock', { pos: this.behind(5), gain: 1.4 })); add(2, () => A.play('creak', { pos: this.behind(4), gain: 1.3 }));
    add(3, () => { if (!this.slamNear()) A.play('knock', { pos: this.behind(4), gain: 1.5 }); }); add(2, () => { this.flicker(1.4, 11); const l = pick(this.nearLamps(7)); if (l && Math.random() < .5) this.later(1.3, () => this.pop(l)); });
    add(1.2, () => A.play('musicbox', { pos: this.behind(7), gain: 1.2, rate: .82 })); add(1.2, () => A.play('child', { pos: this.behind(6), gain: 1.2, rate: .8 }));
    add(1.5, () => { A.play('breath', { pos: this.behind(.5), gain: 1.6, rate: .8 }); this.later(2.4, () => null); });
    add(G.monster.active ? 0 : 4, () => { if (!this.phantom()) this.flicker(1, 9); }); add(G.where === 'house' ? 2 : 0, () => G.lightning()); add(1, () => { G.flash.out = 1.6; A.play('click', { gain: .8 }); });
    if (!quiet && G.hour - this.lastBig > 2.2) add(2.2, () => { this.lastBig = G.hour; G.faceFlash(); });
    let t = Math.random() * list.reduce((a, b) => a + b[0], 0); for (const [w, f] of list) if ((t -= w) <= 0 && w) { f(); return; }
  }
}
