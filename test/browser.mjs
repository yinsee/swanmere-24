// Opens the real game in Chromium with the GPU. Usage: node test/browser.mjs <outdir> <scenario>
import { chromium } from 'playwright'; import { spawn } from 'node:child_process';
export async function open(query = '', { port = 5300 + Math.random() * 600 | 0, w = 1512, h = 860, dpr = 1, headless = true, args = [] } = {}) {
  const srv = spawn('node', ['server.mjs'], { env: { ...process.env, PORT: port }, cwd: new URL('..', import.meta.url).pathname }); await new Promise(r => srv.stdout.once('data', r));
  const br = await chromium.launch({ headless, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...args] }), pg = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); const errs = []; pg.on('pageerror', e => errs.push('PAGE ' + e.message + (e.stack || '').split('\n')[1])); pg.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 700)); });
  await pg.goto(`http://localhost:${port}/?dev&${query}`); await pg.waitForFunction('window.__game?.ready || window.__game?.failed', null, { timeout: 20000 }).catch(async e => { await br.close(); srv.kill(); throw Error('game did not load: ' + errs.join(' | ') + e.message); }); return { pg, errs, close: async () => { await br.close(); srv.kill(); } };
}
