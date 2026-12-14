// Generates the pop-up storybook scenery that stands behind the book (site/assets/scene/).
//   far.svg   distant Alps            mid.svg   snowy hill of firs      near.svg  front snow drift
//   kopje.svg the hyraxes' rock pile  mound.svg the marmot's snowbank     fence.svg Rambo's fence
//   moon.svg  an engraved crescent
//   *.webp    paper-puppet animals die-cut from the real photographs
// Shapes use a fixed seed, so re-running gives the same "hand-cut" scenery.
// Usage: node make-scene.mjs [--svg-only]
import sharp from 'sharp';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const toolsDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(toolsDir, '..');
const outDir = path.join(root, 'site', 'assets', 'scene');
const workDir = path.join(root, 'asset-sources', 'work');
mkdirSync(outDir, { recursive: true });

const INK = '#29251F';
const SNOW = '#F7F4EA';

let seed = 1;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const R = (a, b) => a + rnd() * (b - a);
const f = (n) => String(Math.round(n * 10) / 10);
const P = ([x, y]) => `${f(x)} ${f(y)}`;
const poly = (pts) => 'M' + pts.map(P).join('L');

// Catmull-Rom spline through the points, as cubic Béziers.
function curve(pts, closed = false) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = 'M' + P(pts[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return closed ? d + 'Z' : d;
}

function yAt(pts, x) {
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][0] >= x) {
      const a = pts[i - 1], b = pts[i];
      return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0] || 1));
    }
  }
  return pts[pts.length - 1][1];
}

const doc = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  (defs ? `<defs>${defs}</defs>` : '') + body + '</svg>\n';

const hatch = (id, color, opacity, gap, angle, width = 1) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})">` +
  `<line x1="${gap / 2}" y1="0" x2="${gap / 2}" y2="${gap}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}"/></pattern>`;

const ink = (d, opacity, width, extra = '') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity="${opacity}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;

// ------------------------------------------------------------------ the Alps

function ridge(controls, depth, rough) {
  let pts = controls.map((p) => p.slice());
  for (let k = 0; k < depth; k++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      next.push([(a[0] + b[0]) / 2 + R(-0.05, 0.05) * len, (a[1] + b[1]) / 2 + R(-1, 1) * len * rough], b);
    }
    pts = next;
    rough *= 0.58;
  }
  return pts;
}

function peakIndex(pts, x) {
  let pi = 0, best = Infinity;
  pts.forEach((p, i) => { if (Math.abs(p[0] - x) < 45 && p[1] < best) { best = p[1]; pi = i; } });
  return pi;
}

function snowCap(pts, pi, frac, H) {
  const peakY = pts[pi][1];
  const depth = (H - peakY) * frac;
  const snowline = peakY + depth;
  let l = pi, r = pi;
  while (l > 0 && pts[l - 1][1] < snowline) l--;
  while (r < pts.length - 1 && pts[r + 1][1] < snowline) r++;
  const top = pts.slice(l, r + 1);
  const x0 = top[0][0], x1 = top[top.length - 1][0];
  const n = Math.max(3, Math.round((x1 - x0) / 15));
  const lower = [top[top.length - 1]];
  for (let i = n - 1; i >= 1; i--) {
    const x = x0 + ((x1 - x0) * i) / n + R(-4, 4);
    // Snow lies lower in the gullies, with the odd long streak.
    const dip = rnd() < 0.3 ? R(0.7, 1.25) : i % 2 ? R(0.1, 0.5) : R(-0.25, 0.05);
    lower.push([x, Math.max(yAt(pts, x) + 3, snowline + depth * dip)]);
  }
  lower.push(top[0]);
  return poly(top) + curve(lower).replace(/^M[^C]+/, '') + 'Z';
}

function shadeWedge(pts, pi, valleyX, H) {
  const seg = [];
  const stop = Math.max(valleyX, pts[pi][0] + 30);
  for (let i = pi; i < pts.length && pts[i][0] <= stop; i++) seg.push(pts[i]);
  const [px, py] = pts[pi];
  const [vx, vy] = seg[seg.length - 1];
  return poly(seg.concat([[vx - 12, vy + (H - vy) * 0.4], [px + (vx - px) * 0.2, py + (H - py) * 0.66]])) + 'Z';
}

function far() {
  seed = 4101;
  const W = 1600, H = 360;
  const back = ridge([[0, 196], [130, 150], [260, 176], [390, 118], [520, 170], [690, 150], [860, 178], [1010, 140], [1150, 172], [1240, 128], [1400, 160], [1510, 120], [1600, 168]], 5, 0.14);
  const front = ridge([[0, 214], [120, 168], [250, 78], [340, 168], [410, 140], [500, 214], [640, 246], [800, 232], [980, 250], [1110, 210], [1210, 226], [1290, 160], [1352, 84], [1440, 176], [1530, 134], [1600, 210]], 5, 0.19);
  const toBottom = (pts) => poly([[pts[0][0], H], ...pts, [pts[pts.length - 1][0], H]]) + 'Z';

  const peaks = [
    { x: 250, valley: 340, cap: 0.24 },
    { x: 1352, valley: 1440, cap: 0.24 },
    { x: 1530, valley: 1600, cap: 0.16 },
    { x: 410, valley: 500, cap: 0.1 },
    { x: 1290, valley: 1330, cap: 0.08 },
  ];
  let defs = hatch('h', INK, 0.22, 4.5, 34) + hatch('hs', '#6F8890', 0.42, 4.5, 34) +
    '<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
    '<mask id="fm" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fade)"/></mask>';
  let body = `<path d="${toBottom(back)}" fill="#D7DED8"/>`;
  [390, 1010, 1240, 1510].forEach((x) => { body += `<path d="${snowCap(back, peakIndex(back, x), 0.14, H)}" fill="#EEF0EA"/>`; });
  body += ink(poly(back), 0.2, 1);
  body += `<path d="${toBottom(front)}" fill="#BFCAC2"/>`;
  peaks.forEach((p, i) => {
    const pi = peakIndex(front, p.x);
    const wedge = shadeWedge(front, pi, p.valley, H);
    const cap = snowCap(front, pi, p.cap, H);
    body += `<path d="${wedge}" fill="url(#h)" mask="url(#fm)"/>`;
    defs += `<clipPath id="c${i}"><path d="${cap}"/></clipPath>`;
    body += `<path d="${cap}" fill="${SNOW}"/><path d="${wedge}" fill="url(#hs)" clip-path="url(#c${i})"/>`;
  });
  body += ink(poly(front), 0.5, 1.3);
  return doc(W, H, defs, body);
}

// ------------------------------------------------------------- hill of firs

function fir({ x, base, h }) {
  const trunk = h * 0.1;
  const top = base - h;
  const bottom = base - trunk;
  const tiers = h > 80 ? 5 : 4;
  const w = h * R(0.42, 0.5);
  const lean = R(-1.5, 1.5);
  let body = '', shade = '', snow = '';
  for (let i = 0; i < tiers; i++) {
    const yb = top + ((bottom - top) * (i + 1)) / tiers;
    const yt = i === 0 ? top : top + ((bottom - top) * i) / tiers - ((bottom - top) / tiers) * 0.55;
    const hw = (w / 2) * (0.36 + (0.64 * (i + 1)) / tiers);
    const ax = x + lean * (1 - i / tiers);
    const th = yb - yt;
    const hem = [];
    const n = 4 + (i % 2);
    for (let k = 0; k <= n; k++) hem.push([x - hw + (2 * hw * k) / n, yb + (k % 2 ? -R(1.5, 4) : R(0, 1.5))]);
    body += `M${P([ax, yt])}Q${P([x - hw * 0.4, yt + th * 0.6])} ${P(hem[0])}L${hem.slice(1).map(P).join('L')}Q${P([x + hw * 0.4, yt + th * 0.6])} ${P([ax, yt])}Z`;
    shade += `M${P([ax, yt])}Q${P([x + hw * 0.4, yt + th * 0.6])} ${P(hem[n])}L${P([x + hw * 0.12, yb - 1.5])}Z`;
    const s = [[ax, yt + 0.6], [ax - (ax - (x - hw)) * 0.62, yt + th * 0.62]];
    for (let k = 1; k <= 3; k++) s.push([s[1][0] + ((x + hw * 0.34 - s[1][0]) * k) / 3, yt + th * (0.6 - 0.1 * k) + R(-th * 0.06, th * 0.06)]);
    snow += poly(s) + 'Z';
  }
  return `<rect x="${f(x - w * 0.055)}" y="${f(bottom - 2)}" width="${f(w * 0.11)}" height="${f(trunk + 2)}" fill="#5B4B3B"/>` +
    `<path d="${body}" fill="#66806F"/><path d="${shade}" fill="#57705F"/><path d="${snow}" fill="${SNOW}"/>` +
    ink(body, 0.5, 0.8);
}

function mid() {
  seed = 9203;
  const W = 1600, H = 240;
  const ctl = [];
  for (let x = -60; x <= W + 60; x += 130) ctl.push([x, R(148, 176)]);
  const top = curve(ctl);
  const hill = `${top}L${W + 60} ${H}L-60 ${H}Z`;
  // Clearings where the hyrax rocks and the marmot's snowbank stand, framed by taller firs.
  const clear = (x) => (x > 196 && x < 320) || (x > 1290 && x < 1402);
  const flank = (x) => (x > 132 && x < 196) || (x > 320 && x < 392) || (x > 1222 && x < 1290) || (x > 1402 && x < 1474);
  const trees = [];
  for (let x = -12; x < W + 12;) {
    if (!clear(x) && rnd() > 0.1) {
      const h = flank(x) ? R(92, 136) : R(32, 74) * (rnd() < 0.18 ? 1.3 : 1);
      trees.push({ x, base: yAt(ctl, x) + R(5, 11), h });
    }
    x += flank(x) ? R(13, 22) : R(16, 38);
  }
  trees.sort((a, b) => a.h - b.h);
  const body = `<path d="${hill}" fill="#E6E6DC"/>` + trees.map(fir).join('') + ink(top, 0.32, 1.1);
  return doc(W, H, '', body);
}

// ------------------------------------------------------------- front drift

function near() {
  seed = 3307;
  const W = 1600, H = 120;
  const ctl = [];
  for (let x = -50; x <= W + 50; x += R(96, 150)) ctl.push([x, R(40, 76)]);
  const top = curve(ctl);
  let marks = '';
  ctl.forEach(([cx, cy]) => {
    if (cy > 58) return;
    for (let k = 0; k < 3; k++) {
      marks += `M${P([cx + 8 + k * 3, cy + 11 + k * 7])}Q${P([cx + 26 + k * 4, cy + 7 + k * 7])} ${P([cx + 44 + k * 7, cy + 17 + k * 8])}`;
    }
  });
  let tufts = '';
  for (let i = 0; i < 16; i++) {
    const x = R(20, W - 20);
    const y = yAt(ctl, x) + 4;
    const blades = 3 + Math.floor(rnd() * 3);
    for (let j = 0; j < blades; j++) {
      const bx = x + j * 2.4, len = R(7, 17), tilt = R(-6, 6);
      tufts += `M${P([bx, y])}Q${P([bx + tilt * 0.3, y - len * 0.6])} ${P([bx + tilt, y - len])}`;
    }
  }
  const body = `<path d="${top}L${W + 50} ${H}L-50 ${H}Z" fill="#FBF8F0"/>` +
    `<path d="${marks}" fill="none" stroke="#93A5A6" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round"/>` +
    ink(tufts, 0.5, 0.9) + ink(top, 0.3, 1.2);
  return doc(W, H, '', body);
}

// --------------------------------------------------------------- the kopje

// A woodcut boulder: flat stone, hatched along its shadowed rim, a crack or two, snow on top.
function boulder(id, cx, cy, rx, ry) {
  const pts = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R(-0.15, 0.15);
    const r = 1 + R(-0.17, 0.12);
    let y = Math.sin(a) * ry * r;
    if (y > 0) y *= 0.78;
    pts.push([cx + Math.cos(a) * rx * r, cy + y]);
  }
  const d = curve(pts, true);
  const lit = `transform="translate(${f(cx - rx * 0.07)} ${f(cy - ry * 0.12)}) scale(.9) translate(${f(-cx)} ${f(-cy)})"`;
  let cracks = '';
  for (let k = 0; k < 2; k++) {
    const sx = cx + R(-0.2, 0.5) * rx, sy = cy - R(0.1, 0.4) * ry;
    cracks += poly([[sx, sy], [sx + R(4, 10), sy + ry * R(0.25, 0.4)], [sx + R(-2, 8), sy + ry * R(0.5, 0.75)]]);
  }
  const snow = [];
  for (let k = 0; k <= 6; k++) snow.push([cx + rx * 1.2 - (rx * 2.4 * k) / 6, cy - ry * (0.66 + R(-0.14, 0.12)) + (k === 0 || k === 6 ? ry * 0.3 : 0)]);
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>` +
    `<mask id="${id}m"><path d="${d}" fill="#fff"/><path d="${d}" fill="#000" ${lit}/></mask>` +
    `<path d="${d}" fill="#C9BB9E"/>` +
    `<rect x="${f(cx - rx * 1.2)}" y="${f(cy - ry * 1.2)}" width="${f(rx * 2.4)}" height="${f(ry * 2.4)}" fill="url(#kh)" mask="url(#${id}m)"/>` +
    `<g clip-path="url(#${id})">` + ink(cracks, 0.42, 0.9) +
    `<path d="${curve(snow)}L${P([cx - rx * 1.2, cy - ry * 1.4])}L${P([cx + rx * 1.2, cy - ry * 1.4])}Z" fill="${SNOW}"/>` +
    ink(curve(snow.slice(1, -1)), 0.22, 0.8) +
    `</g>` + ink(d, 0.64, 1.3);
}

function kopje() {
  seed = 5150;
  const W = 360, H = 230;
  let body = hatch('kh', INK, 0.34, 3.6, 38, 0.9).replace(/^/, '<defs>').concat('</defs>');
  body += boulder('d', 126, 96, 54, 38);
  body += boulder('e', 250, 118, 50, 34);
  body += boulder('c', 186, 138, 84, 46);
  body += boulder('a', 96, 182, 92, 46);
  body += boulder('b', 264, 188, 94, 40);
  // The snow banked round its foot tapers into the hillside (the mid layer's ground colour).
  const drift = [[-2, H], [26, 211], [96, 205], [180, 201], [262, 206], [334, 210], [362, H]];
  body += `<path d="${curve(drift)}Z" fill="#E6E6DC"/>` + ink(curve(drift.slice(1, -1)), 0.3, 1.1);
  return doc(W, H, '', body);
}

// ---------------------------------------------------------- marmot snowbank

function mound() {
  seed = 6612;
  const W = 240, H = 90;
  const ctl = [[-6, 92], [30, 62], [80, 34], [128, 24], [176, 36], [216, 64], [246, 92]];
  const top = curve(ctl);
  let marks = '';
  for (let k = 0; k < 5; k++) marks += `M${P([150 + k * 9, 40 + k * 8])}Q${P([176 + k * 6, 48 + k * 7])} ${P([196 + k * 4, 70 + k * 4])}`;
  let tufts = '';
  [[42, 58], [200, 60], [96, 33]].forEach(([x, y]) => {
    for (let j = 0; j < 4; j++) tufts += `M${P([x + j * 2.6, y + 3])}Q${P([x + j * 2.6 + 1, y - 6])} ${P([x + j * 3.4 - 3, y - R(9, 15)])}`;
  });
  const body = `<path d="${top}L246 ${H}L-6 ${H}Z" fill="#F6F3EA"/>` +
    `<path d="${marks}" fill="none" stroke="#93A5A6" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>` +
    ink(tufts, 0.55, 0.9) + ink(top, 0.45, 1.2);
  return doc(W, H, '', body);
}

// ------------------------------------------------------------ Rambo's fence

function fence() {
  seed = 8080;
  const W = 420, H = 160;
  const posts = [36, 148, 264, 382].map((x, i) => ({ x, top: [36, 28, 40, 32][i] + R(-3, 3), lean: R(-2.5, 2.5) }));
  let wood = '';
  posts.forEach(({ x, top, lean }) => {
    const w = 15;
    const pts = [[x - w / 2, 150], [x - w / 2 + lean * 0.2, top + 6], [x + lean * 0.3, top - 3], [x + w / 2 + lean * 0.2, top + 5], [x + w / 2, 150]];
    const d = poly(pts) + 'Z';
    const dark = poly([[x + w * 0.15, 150], [x + w * 0.15 + lean * 0.2, top + 4], [x + w / 2 + lean * 0.2, top + 5], [x + w / 2, 150]]) + 'Z';
    const grain = `M${P([x - 3, top + 18])}L${P([x - 2.5, top + 52])}M${P([x + 1, top + 40])}L${P([x + 1.5, top + 86])}`;
    wood += `<path d="${d}" fill="#9C7F5C"/><path d="${dark}" fill="#7F6446"/>` + ink(grain, 0.35, 0.8) + ink(d, 0.68, 1.2);
  });
  let rails = '';
  [[70, 11], [108, 10]].forEach(([y, t], r) => {
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i].x - 4, b = posts[i + 1].x + 4;
      const y0 = y + R(-3, 3) + r, y1 = y + R(-3, 3);
      const d = poly([[a, y0], [b, y1], [b, y1 + t], [a, y0 + t]]) + 'Z';
      rails += `<path d="${d}" fill="#A78A66"/>` + ink(`M${P([a + 3, y0 + t - 2.5])}L${P([b - 3, y1 + t - 2.5])}`, 0.25, 0.8) + ink(d, 0.66, 1.2);
      if (r === 0) {
        const cap = [[a + 2, y0 + 1]];
        for (let k = 1; k < 6; k++) cap.push([a + ((b - a) * k) / 6, y0 + ((y1 - y0) * k) / 6 - R(2.5, 5)]);
        cap.push([b - 2, y1 + 1]);
        rails += `<path d="${curve(cap)}L${P([b - 2, y1 + 2])}L${P([a + 2, y0 + 2])}Z" fill="${SNOW}"/>` + ink(curve(cap), 0.4, 0.9);
      }
    }
  });
  let caps = '';
  posts.forEach(({ x, top, lean }) => {
    const cx = x + lean * 0.3;
    const d = `M${P([cx - 10, top + 5])}Q${P([cx - 9, top - 9])} ${P([cx + 1, top - 9])}Q${P([cx + 11, top - 8])} ${P([cx + 10, top + 5])}Z`;
    caps += `<path d="${d}" fill="${SNOW}"/>` + ink(d, 0.45, 1);
  });
  const drift = [[-8, 140], [50, 130], [120, 137], [200, 128], [280, 136], [350, 129], [428, 138]];
  const body = wood + rails + caps +
    `<path d="${curve(drift)}L428 ${H}L-8 ${H}Z" fill="#FBF8F0"/>` + ink(curve(drift), 0.3, 1.1);
  return doc(W, H, '', body);
}

// ----------------------------------------------------------------- the moon

function moon() {
  const W = 140, H = 140;
  let craters = '';
  [[44, 92, 5, 3.4], [36, 64, 3.4, 2.6], [56, 112, 3, 2]].forEach(([x, y, rx, ry]) => {
    craters += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width=".9"/>`;
  });
  const defs = hatch('mh', INK, 0.26, 3.4, 40, 0.8) +
    `<mask id="lit"><rect width="${W}" height="${H}" fill="#000"/><circle cx="70" cy="70" r="54" fill="#fff"/><circle cx="94" cy="56" r="48" fill="#000"/></mask>` +
    `<mask id="edge"><rect width="${W}" height="${H}" fill="#000"/><circle cx="88" cy="60" r="57" fill="#fff"/><circle cx="94" cy="56" r="48" fill="#000"/></mask>`;
  const body = `<circle cx="70" cy="70" r="54" fill="none" stroke="${INK}" stroke-opacity=".16" stroke-width="1" stroke-dasharray="1.5 3.5" stroke-linecap="round"/>` +
    `<g mask="url(#lit)"><rect width="${W}" height="${H}" fill="#FBF3DC"/><rect width="${W}" height="${H}" fill="url(#mh)" mask="url(#edge)"/>${craters}</g>` +
    `<g mask="url(#lit)"><circle cx="70" cy="70" r="53.4" fill="none" stroke="${INK}" stroke-opacity=".6" stroke-width="1.3"/><circle cx="94" cy="56" r="48.6" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="1.1"/></g>`;
  return doc(W, H, defs, body);
}

// ----------------------------------------------------------- silhouettes

async function pass(mask, w, h, sigma, level) {
  const raw = { raw: { width: w, height: h, channels: 1 } };
  let buf = mask;
  if (sigma) buf = await sharp(buf, raw).blur(sigma).extractChannel(0).raw().toBuffer();
  if (level !== undefined) buf = await sharp(buf, raw).threshold(level).extractChannel(0).raw().toBuffer();
  return buf;
}

// Grow a mask by roughly `px` pixels with a smooth outline.
async function dilate(mask, w, h, px) {
  let m = await pass(mask, w, h, px / 2.2, 14);
  m = await pass(m, w, h, 1.6, 128);
  return pass(m, w, h, 0.6);
}

// The animals are die-cut from their photographs like toy-theatre figures: a warm white paper
// border with an inked edge, and the photo a little faded so it sits in the engraved scene.
async function puppet(cutPath, name, width, flip = false) {
  const { data, info } = await sharp(cutPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const big = Math.max(w, h);
  let mask = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = data[i * 4 + 3];
  mask = await pass(mask, w, h, 0, 100);
  // Round off stray fur so the outline reads like cut paper; the photo sits just inside it.
  const photoMask = await pass(await pass(mask, w, h, big / 320, 150), w, h, 0.8);

  const border = Math.round(big * 0.036);
  const edge = Math.max(3, Math.round(big * 0.009));
  const pad = (border + edge) * 2;
  const W = w + pad * 2, H = h + pad * 2;
  const padMask = Buffer.alloc(W * H);
  for (let y = 0; y < h; y++) mask.copy(padMask, (y + pad) * W + pad, y * w, y * w + w);
  const paper = await dilate(padMask, W, H, border);
  const rim = await dilate(padMask, W, H, border + edge);

  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4;
    // Paint ink rim, then paper, then photo, each "over" the last.
    let a = (rim[i] / 255) * 0.62, r = 41, g = 37, b = 31;
    const over = (cr, cg, cb, ca) => {
      const na = ca + a * (1 - ca);
      if (na <= 0) return;
      r = (cr * ca + r * a * (1 - ca)) / na; g = (cg * ca + g * a * (1 - ca)) / na; b = (cb * ca + b * a * (1 - ca)) / na; a = na;
    };
    over(255, 251, 242, paper[i] / 255);
    const sx = x - pad, sy = y - pad;
    if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
      const s = (sy * w + sx) * 4;
      const lum = 0.3 * data[s] + 0.59 * data[s + 1] + 0.11 * data[s + 2];
      const tone = (c, warm) => Math.min(255, (lum + (c - lum) * 0.78) * 0.93 + warm * 0.07 + 4);
      over(tone(data[s], 250), tone(data[s + 1], 236), tone(data[s + 2], 210), photoMask[sy * w + sx] / 255);
    }
    out[o] = Math.round(r); out[o + 1] = Math.round(g); out[o + 2] = Math.round(b); out[o + 3] = Math.round(a * 255);
  }
  let img = sharp(await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()).trim({ threshold: 1 });
  if (flip) img = img.flop();
  const info2 = await sharp(await img.png().toBuffer())
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 84, alphaQuality: 90, effort: 6 })
    .toFile(path.join(outDir, name));
  console.log(`scene/${name}  ${info2.width}×${info2.height}  ${(info2.size / 1024).toFixed(1)} KB`);
}

async function segmentedCut(name, from, crop) {
  const cutPath = path.join(workDir, `${name}-cut.png`);
  if (existsSync(cutPath) && !process.env.RESEGMENT) return cutPath;
  const img = sharp(path.join(root, 'asset-sources', from)).rotate();
  const { width, height } = await img.metadata();
  const [l, t, r, b] = crop;
  const inPath = path.join(workDir, `${name}-in.png`);
  await img.extract({ left: Math.round(l * width), top: Math.round(t * height), width: Math.round((r - l) * width), height: Math.round((b - t) * height) })
    .resize({ width: 1100, height: 1100, fit: 'inside', withoutEnlargement: true }).png().toFile(inPath);
  execFileSync(process.execPath, [path.join(toolsDir, 'segment.mjs'), inPath, cutPath], { stdio: 'inherit' });
  return cutPath;
}

// ------------------------------------------------------------------- write

const files = { 'far.svg': far(), 'mid.svg': mid(), 'near.svg': near(), 'kopje.svg': kopje(), 'mound.svg': mound(), 'fence.svg': fence(), 'moon.svg': moon() };
for (const [name, text] of Object.entries(files)) {
  writeFileSync(path.join(outDir, name), text);
  console.log(`scene/${name}  ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`);
}

if (!process.argv.includes('--svg-only')) {
  const hyrax = await segmentedCut('scene-hyrax-profile', 'commons/H10.jpg', [0.04, 0.14, 0.8, 0.8]);
  await puppet(hyrax, 'hyrax.webp', 300);
  await puppet(path.join(workDir, '12-hyrax-upright-cut.png'), 'hyrax-peek.webp', 220);
  await puppet(path.join(workDir, '02-marmot-standing-cut.png'), 'marmot.webp', 200);
  await puppet(path.join(workDir, 'incident-rambo-peek-cut.png'), 'rambo.webp', 240);
}
