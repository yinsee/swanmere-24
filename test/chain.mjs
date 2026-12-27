import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './load.mjs'; import { generate, START, FRONT, blockProp } from '../src/puzzle.js'; import { CFG, ROOMS } from '../src/config.js';
const { nav, occ, meta } = load(); nav.setShaft(-3.3, 4.1, [-7.56, -3.963, .025, 4.485]);
const reach = (D, s) => { const k = nav.even(nav.nearest(s.x, s.y, s.z, .6, .4)); return k < 0 ? Infinity : D[k]; };
export function chainTest(difficulty) { test(`lock chain is solvable: ${difficulty}, 12 seeds`, () => {
  const rooms = new Set(); for (let seed = 1; seed <= 12; seed++) {
    const P = generate({ nav, occ, meta, seed: seed * 1013, difficulty }); assert.equal(P.boxes.length, CFG.locks[difficulty]);
    // solve in order, using only what each opened place gives
    let have = P.first.loot, from = P.first, steps = 0; assert.ok(isFinite(reach(nav.flood(START), from.stand)));
    while (have.type !== 'main') { const b = P.boxes[have.index]; let src = from;
      if (have.type === 'pointer') { src = P.boxes[have.index - 1].pointer; assert.equal(src.loot.index, have.index); have = src.loot; from = src; continue; }
      if (b.lock === 'key') assert.equal(have.type, 'key'); else assert.deepEqual(have.code, b.code);
      const d = reach(nav.flood(from.stand), b.stand); assert.ok(d >= CFG.minGap[difficulty] * .85 && isFinite(d), `gap ${d}`); rooms.add(b.room.id); from = b; have = b.loot; steps++; }
    assert.equal(steps, CFG.locks[difficulty]); assert.ok(P.battery >= 6, 'batteries ' + P.battery); assert.ok(P.lockers.length >= 5, 'lockers ' + P.lockers.length);
  } assert.ok(rooms.size >= 12, 'room variety ' + rooms.size); });
}
