// Opens the site over file:// in headless Edge/Chrome, reports image loads and script errors,
// and saves a screenshot. Usage: node file-check.mjs [out.png] [width] [height]
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out = path.join(root, 'asset-sources', 'work', 'file-check.png'), width = '1440', height = '900'] = process.argv.slice(2);
const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const exe = browsers.find(existsSync);
const port = 9300 + Math.floor(Math.random() * 400);
const url = pathToFileURL(path.join(root, 'site', 'index.html')).href;
const proc = spawn(exe, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`,
  `--window-size=${width},${height}`, `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'hyrax-'))}`, 'about:blank',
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
const logs = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') logs.push('exception: ' + msg.params.exceptionDetails.exception?.description);
  if (msg.method === 'Log.entryAdded') logs.push(`${msg.params.entry.level}: ${msg.params.entry.text} ${msg.params.entry.url || ''}`);
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.navigate', { url });
await wait(4500);
const res = await send('Runtime.evaluate', {
  returnByValue: true,
  expression: `JSON.stringify({ view: document.documentElement.dataset.view, scene: document.getElementById('scene')?.className,
    images: [...document.images].filter(i => i.closest('.scene')).map(i => i.getAttribute('src').split('/').pop() + ' ' + (i.complete ? i.naturalWidth + 'x' + i.naturalHeight : 'pending')) })`,
});
console.log(res.result.result.value);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(logs.length ? logs.join('\n') : 'no console errors');
console.log(out);
ws.close();
proc.kill();
