import { markCanvas, noteCanvas } from './props.js'; import { icon, cap } from './icons.js'; import { SYMBOLS } from './puzzle.js';
const $ = s => document.querySelector(s);
export const ui = {
  $, cue(n, c = '', ms = 2500) { ui.cueHTML(icon(n, 76, c), ms); }, cueHTML(h, ms) { const s = $('#sub'); s.innerHTML = h; s.style.opacity = 1; clearTimeout(ui.st); ui.st = setTimeout(() => s.style.opacity = 0, ms); },
  // l: list of icon names ('key-red' = red), or 'liftN'
  act(l, k = 0) { let h = ''; if (typeof l === 'string') h = [0, 1, 2, 3].map(i => `<span class="${+l.slice(4) === i ? 'now' : ''}">${cap(i + 1)}</span>`).join(''); else if (l) h = `<span class="ring" style="--k:${k * 360}deg">${cap('E')}</span>${icon('mouse', 30, 'dim')}` + l.map(n => icon(n.split('-')[0], 40, n.split('-')[1])).join(''); if (h !== ui.last) { ui.last = h; $('#act').innerHTML = h; $('#dot').className = h ? 'on' : ''; } },
  black(o) { $('#black').style.opacity = o; },
  paper(l) { ui.sheet(noteCanvas(l)); }, sheet(c) { ui.openedAt = performance.now(); const p = $('#paper'); const f = document.createElement('div'); f.className = 'fold'; for (const k of [0, 1]) { const h = document.createElement('canvas'); h.width = c.width; h.height = c.height / 2; h.getContext('2d').drawImage(c, 0, -k * c.height / 2); f.append(h); } p.replaceChildren(f); p.className = 'modal on'; ui.map = ui.book = false; ui.reading = true; }, closePaper() { $('#paper').className = 'modal'; ui.reading = ui.map = ui.book = false; },
  // onDone(code) returns true when the code is right
  pad(type, len, { press, submit, close }) {
    const p = $('#pad'); let v = []; p.className = 'modal on' + (type === 'symbols' ? ' sym' : ''); const d = document.createElement('div'), k = document.createElement('div'); d.className = 'd'; k.className = 'k'; const tip = document.createElement('small'); tip.innerHTML = cap('esc') + icon('close', 26); p.replaceChildren(d, k, tip);
    const draw = () => { d.replaceChildren(...Array.from({ length: len }, (_, i) => { const s = document.createElement('span'); if (v[i] !== undefined) type === 'symbols' ? s.append(markCanvas(v[i], 60)) : s.textContent = v[i]; return s; })); };
    const add = x => { if (v.length >= len) return; press(); v.push(x); draw(); if (v.length === len) setTimeout(() => { if (submit(v)) ui.closePad(); else { p.classList.add('bad'); setTimeout(() => { p.classList.remove('bad'); v = []; draw(); }, 500); } }, 180); };
    for (const x of type === 'symbols' ? [...Array(SYMBOLS).keys()] : [1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0]) { const b = document.createElement('button'); type === 'symbols' ? b.append(markCanvas(x, 48)) : b.textContent = x; b.onclick = () => { if (x === '←') { v.pop(); draw(); } else add(x); }; k.append(b); }
    ui.padKey = e => { if (type === 'digits' && /^\d$/.test(e.key)) add(+e.key); else if (e.key === 'Backspace') { v.pop(); draw(); } }; ui.padClose = close; ui.typing = true; p.oncontextmenu = e => { e.preventDefault(); ui.closePad(); }; draw();
  },
  closePad() { if (!ui.typing) return; ui.typing = false; ui.padKey = null; $('#pad').className = 'modal'; ui.padClose?.(); },
};
