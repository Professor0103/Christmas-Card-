// Handles the book with real mouse and touch input in headless Edge/Chrome over file://: drags
// the cover open, turns pages by drag, flick and tap, lets a page fall back, and closes the book.
// Usage: node hand-check.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exe = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
const port = 9300 + Math.floor(Math.random() * 400);
const url = pathToFileURL(path.join(root, 'site', 'index.html')).href;
const proc = spawn(exe, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`,
  '--window-size=1440,900', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'hyrax-'))}`, 'about:blank',
], { stdio: 'ignore' });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await wait(200);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value;

const state = () => evaluate(`JSON.stringify({ view: document.documentElement.dataset.view,
  page: document.getElementById('contents-toggle').textContent, leaf: !!document.querySelector('.leaf'),
  cover: document.getElementById('cover').getAttribute('style') || '' })`);
const rect = async (sel) => JSON.parse(await evaluate(`JSON.stringify(document.querySelector('${sel}').getBoundingClientRect())`));

const mouse = (type, x, y, buttons = 1) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
async function mouseDrag(x0, x1, y, { steps = 14, pause = 0 } = {}) {
  await mouse('mouseMoved', x0, y, 0);
  await mouse('mousePressed', x0, y);
  for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x0 + ((x1 - x0) * i) / steps, y); await wait(16); }
  if (pause) await wait(pause);
  await mouse('mouseReleased', x1, y, 0);
}
async function click(x, y) { await mouse('mouseMoved', x, y, 0); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y, 0); }

const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
async function touchDrag(x0, y0, x1, y1, { steps = 12, pause = 0 } = {}) {
  await touch('touchStart', x0, y0);
  for (let i = 1; i <= steps; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps); await wait(16); }
  if (pause) await wait(pause);
  await touch('touchEnd');
}
async function tap(x, y) { await touch('touchStart', x, y); await wait(40); await touch('touchEnd'); }

const results = [];
// Software rendering in headless mode can be slow, so wait for the leaf to land rather than guess.
const idle = async () => {
  for (let i = 0; i < 50; i++) {
    if (await evaluate(`!document.querySelector('.leaf') && !document.getElementById('book').classList.contains('is-handling')`)) return;
    await wait(100);
  }
};
const check = async (label, expect) => {
  await idle();
  const s = JSON.parse(await state());
  const ok = Object.entries(expect).every(([k, v]) => s[k] === v);
  results.push(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(s)}`);
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.navigate', { url });
await wait(3500);
results.push('     frame interval: ' + await evaluate(`new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => ++n < 20 ? requestAnimationFrame(f) : r(Math.round((performance.now() - t0) / 20) + 'ms'); requestAnimationFrame(f); })`));

// Desktop spread, mouse.
let cover = await rect('#cover');
await mouseDrag(cover.right - 60, cover.left - 200, 420, { pause: 150 });
await wait(1600);
await check('mouse drags the cover open', { view: 'book', page: 'Contents', leaf: false, cover: '' });

let right = await rect('#page-right');
await mouseDrag(right.right - 50, right.left + right.width * 0.75, 420, { steps: 8, pause: 200 });
await wait(700);
await check('a short drag let go falls back', { view: 'book', page: 'Contents', leaf: false });

await mouseDrag(right.right - 50, right.left - 150, 420, { pause: 150 });
await wait(900);
await check('a long drag turns the page', { page: '1 / 12', leaf: false });

// Flicks need real frame rates to measure, so they are checked in a normal browser instead.
await click(right.right - 120, 500);
await check('clicking the right page turns forward', { page: '2 / 12' });

await click(right.left - 200, 500);
await check('clicking the left page turns back', { page: '1 / 12' });

await mouseDrag(right.left - 300, right.right - 100, 420, { pause: 150 });
await check('dragging the left page over turns back', { page: 'Contents', leaf: false });

await click(right.left - 200, 500);
await wait(1200);
await check('clicking the endpaper closes the book', { view: 'cover', cover: '' });

// Phone, single page, touch.
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await wait(800);
cover = await rect('#cover');
await tap(cover.left + cover.width / 2, cover.top + cover.height / 2);
await wait(1200);
await check('tapping the cover opens it', { view: 'book', page: 'Contents' });

right = await rect('#page-right');
const y = right.top + right.height * 0.6;
await touchDrag(right.right - 30, y, right.left + 40, y + 12, { pause: 120 });
await wait(900);
await check('a touch drag turns the page', { page: '1 / 12', leaf: false });

await tap(right.right - 60, y);
await wait(900);
await check('tapping the right of the page turns forward', { page: '2 / 12' });

await tap(right.left + 30, y);
await wait(900);
await check('tapping the left edge turns back', { page: '1 / 12' });

await touchDrag(right.left + 40, y, right.right - 20, y, { pause: 120 });
await wait(900);
await check('a touch drag to the right turns back', { page: 'Contents', leaf: false });

const before = await evaluate(`document.querySelector('#page-right .page__inner').scrollTop`);
await touchDrag(right.left + right.width / 2, right.bottom - 60, right.left + right.width / 2, right.top + 80, { steps: 10 });
await wait(600);
const after = await evaluate(`JSON.stringify({ top: document.querySelector('#page-right .page__inner').scrollTop, room: document.querySelector('#page-right .page__inner').scrollHeight - document.querySelector('#page-right .page__inner').clientHeight })`);
await check('a vertical swipe does not turn the page', { page: 'Contents', leaf: false });
results.push(`     vertical swipe scroll: ${before} -> ${after}`);

await touchDrag(right.left + 40, y, right.right - 20, y, { pause: 120 });
await wait(1200);
await check('dragging back from the first page closes the book', { view: 'cover', cover: '' });

console.log(results.join('\n'));
console.log(errors.length ? 'errors:\n' + errors.join('\n') : 'no console errors');
ws.close();
proc.kill();
