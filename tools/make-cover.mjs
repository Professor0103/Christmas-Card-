// Generates the furniture of the clothbound cover (site/assets/cover/):
//   fleuron-*.svg gilt corner ornaments    rule.svg    gilt rule under the title
//   cameo.svg    beaded gilt oval frame with a holly sprig for the cover photograph
//   cloth.webp   pine book-cloth weave     leather.webp oxblood leather grain (both tile)
// The gilt is "stamped": a shadow above and a catch-light below each shape, and a few specks
// of foil missing. Usage: node make-cover.mjs
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'site', 'assets', 'cover');
mkdirSync(outDir, { recursive: true });

let seed = 1887;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const f = (n) => String(Math.round(n * 10) / 10);
const P = ([x, y]) => `${f(x)} ${f(y)}`;
const deg = (r) => (r * 180) / Math.PI;

// ------------------------------------------------------------------ geometry

function catmull(pts, n = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// A curl that winds clockwise (screen coordinates) from `from` round `centre`, tightening to r1.
function spiral(from, centre, r1, turns, n = 70) {
  const a0 = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
  const r0 = Math.hypot(from[0] - centre[0], from[1] - centre[1]);
  const out = [];
  for (let k = 1; k <= n; k++) {
    const t = k / n, a = a0 + t * turns * 2 * Math.PI, r = r0 + (r1 - r0) * Math.pow(t, 0.9);
    out.push([centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r]);
  }
  return out;
}

// A tapering filled stroke along a dense centreline.
function band(pts, w0, w1) {
  const L = [], R = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
    L.push([p[0] - dy * w, p[1] + dx * w]);
    R.push([p[0] + dy * w, p[1] - dx * w]);
  });
  return `<path d="M${L.map(P).join('L')}L${R.reverse().map(P).join('L')}Z"/>`;
}

const scroll = (controls, centre, r1, turns, w0, w1, ball) => {
  const stem = catmull(controls);
  const curl = spiral(stem[stem.length - 1], centre, r1, turns);
  const end = curl[curl.length - 1];
  return band([...stem, ...curl], w0, w1) + dot(end[0], end[1], ball);
};

const leaf = (x, y, angle, len, wid) =>
  `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})" d="M0 0C${f(len * 0.28)} ${f(-wid)} ${f(len * 0.72)} ${f(-wid * 0.62)} ${f(len)} 0C${f(len * 0.72)} ${f(wid * 0.62)} ${f(len * 0.28)} ${f(wid)} 0 0Z"/>`;
const dot = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
const ring = (cx, cy, rx, ry, w) => {
  const e = (a, b) => `M${f(cx - a)} ${f(cy)}a${f(a)} ${f(b)} 0 1 0 ${f(2 * a)} 0a${f(a)} ${f(b)} 0 1 0 ${f(-2 * a)} 0Z`;
  return `<path fill-rule="evenodd" d="${e(rx + w / 2, ry + w / 2)}${e(rx - w / 2, ry - w / 2)}"/>`;
};

// A holly leaf along +x: a wavy outline with spines, and its midrib.
function hollyLeaf(len, wid, n = 4) {
  const prof = (t) => wid * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.8);
  const spikes = Array.from({ length: n }, (_, k) => 0.14 + (k / (n - 1)) * 0.7);
  const edge = (sgn) => [[0, 0], ...spikes.map((t) => [t * len + len * 0.05, sgn * prof(t) * 1.15]), [len, 0]];
  const seg = (pts) => pts.slice(1).map((p, i) => {
    const q = pts[i];
    const mx = (q[0] + p[0]) / 2, sgn = Math.sign(q[1] + p[1]) || 1;
    return `Q${P([mx, sgn * prof(mx / len) * 0.48])} ${P(p)}`;
  }).join('');
  const upper = edge(-1), lower = edge(1).reverse();
  return { outline: `M0 0${seg(upper)}${seg(lower)}Z`, rib: `M${f(len * 0.06)} 0Q${f(len * 0.5)} ${f(-wid * 0.08)} ${f(len * 0.9)} 0` };
}

// ---------------------------------------------------------------- gilt stamp

const GOLD_STOPS = [[0, '#8A6A2C'], [0.18, '#E7CE90'], [0.38, '#B18842'], [0.55, '#F2E0A4'], [0.76, '#A07834'], [1, '#D9BB76']];

function gilt(W, H, art, extra = '', extraDefs = '') {
  const stops = GOLD_STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H * 0.8}">${stops}</linearGradient>` +
    `<filter id="w" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="9"/>` +
    `<feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -16 12.4"/></filter>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff" filter="url(#w)"/></mask>` +
    `${extraDefs}<g id="a">${art}</g></defs>` +
    `<use href="#a" fill="#08130E" fill-opacity=".62" transform="translate(-.35 -.9)"/>` +
    `<use href="#a" fill="#FFFFFF" fill-opacity=".13" transform="translate(.3 .9)"/>` +
    `<use href="#a" fill="url(#g)" mask="url(#m)"/>${extra}</svg>`;
}

// Symmetric about the diagonal: one half is drawn along the top edge and mirrored down the side.
// Each corner is mirrored inside the drawing, so the stamped light still falls from above.
function fleuron(mirror) {
  const half =
    scroll([[7, 7], [20, 5.6], [36, 6], [50, 8.6], [61, 13.6]], [60.4, 21.6], 1.6, 1.12, 2.9, 1.1, 1.75) +
    scroll([[35.6, 6.6], [38.6, 11.6], [36.2, 16.6]], [33, 15.2], 0.9, 0.95, 1.7, 0.8, 1.05) +
    leaf(22, 6.4, 58, 11.5, 3.8) + leaf(47.5, 8, 112, 8.5, 3) + leaf(66, 30.5, 150, 7, 2.6) +
    dot(75, 9.2, 1.45) + dot(80.6, 8.3, 1.1) + dot(85.4, 7.6, 0.8) + dot(89.4, 7.1, 0.55);
  const centre = leaf(8.5, 8.5, 45, 24, 6.6) + leaf(11, 11, 14, 14, 4) + leaf(11, 11, 76, 14, 4) +
    dot(30.6, 30.6, 1.5) + dot(34.6, 34.6, 0.9) + `<path d="M3.6 1.4L5.8 3.6 3.6 5.8 1.4 3.6Z"/>`;
  return gilt(100, 100, `<g transform="matrix(${mirror})">${half}<g transform="matrix(0 1 1 0 0 0)">${half}</g>${centre}</g>`);
}

function rule() {
  const W = 240, H = 20, c = W / 2, y = 10;
  const side = (s) => {
    const x = (d) => c + s * d;
    const line = [];
    for (let k = 0; k <= 40; k++) line.push([x(20 + (k / 40) * 88), y]);
    return band(line, 2.1, 0.5) + dot(x(111.5), y, 1.15) + dot(x(15), y, 1.5) +
      leaf(x(9.5), y, s > 0 ? -28 : 208, 8.5, 2.6) + leaf(x(9.5), y, s > 0 ? 28 : 152, 8.5, 2.6);
  };
  const lozenge = `<path d="M${c} ${y - 5.6}L${c + 6.4} ${y} ${c} ${y + 5.6} ${c - 6.4} ${y}Z"/>`;
  return gilt(W, H, side(1) + side(-1) + lozenge);
}

// The window is an ellipse 86 × 111 about (110, 145); the band overlaps the photograph's edge.
function cameo() {
  const W = 220, H = 290, cx = 110, cy = 145;
  let beads = '';
  const sample = [];
  for (let k = 0; k <= 2000; k++) {
    const a = (k / 2000) * Math.PI * 2;
    sample.push([cx + Math.cos(a) * 95.5, cy + Math.sin(a) * 120.5]);
  }
  const cum = [0];
  for (let k = 1; k < sample.length; k++) cum.push(cum[k - 1] + Math.hypot(sample[k][0] - sample[k - 1][0], sample[k][1] - sample[k - 1][1]));
  const n = 64, total = cum[cum.length - 1];
  for (let b = 0, k = 0; b < n; b++) {
    const target = (b / n) * total;
    while (cum[k] < target) k++;
    const [x, y] = sample[k];
    // Leave room for the ornaments at the top and the holly at the bottom.
    if (Math.abs(x - cx) < 16 && (y < cy - 100 || y > cy + 100)) continue;
    beads += dot(x, y, 2.05);
  }
  const top = leaf(cx, 22, -90, 15, 4.6) + leaf(cx, 22, -146, 10.5, 3.3) + leaf(cx, 22, -34, 10.5, 3.3) + dot(cx, 4.6, 1.5);
  const art = ring(cx, cy, 87.5, 112.5, 5) + ring(cx, cy, 101, 126, 1.1) + ring(cx, cy, 82, 107, 0.9) + beads + top;

  const holly = [];
  let veins = '';
  [[-1, 194], [1, -14], [-1, 158], [1, 22]].forEach(([s, angle], i) => {
    const big = i < 2;
    const { outline, rib } = hollyLeaf(big ? 47 : 33, big ? 11.5 : 8.6, big ? 5 : 4);
    const t = `translate(${cx + s * 3} ${H - 22 - (big ? 0 : 4)}) rotate(${angle})`;
    holly.push(`<path transform="${t}" d="${outline}"/>`);
    veins += `<path transform="${t}" d="${rib}" fill="none" stroke="#1D342B" stroke-opacity=".62" stroke-width="1.05" stroke-linecap="round"/>`;
  });
  const berries = [[cx - 6.2, H - 22.5, 5.4], [cx + 6.2, H - 21.5, 5.4], [cx, H - 31, 5.2]];
  const berryDefs = `<radialGradient id="b" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#C9534B"/><stop offset=".55" stop-color="#9D332F"/><stop offset="1" stop-color="#6E1E1B"/></radialGradient>`;
  const berryArt = berries.map(([x, y, r]) =>
    `<circle cx="${x}" cy="${y - 0.9}" r="${r}" fill="#08130E" fill-opacity=".6"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#b)"/>` +
    `<circle cx="${f(x - r * 0.36)}" cy="${f(y - r * 0.38)}" r="${f(r * 0.26)}" fill="#fff" fill-opacity=".45"/>` +
    `<circle cx="${f(x + r * 0.3)}" cy="${f(y + r * 0.34)}" r="${f(r * 0.14)}" fill="#3A1110" fill-opacity=".7"/>`).join('');
  return gilt(W, H, art + holly.join(''), veins + berryArt, berryDefs);
}

const svgs = {
  'fleuron-tl.svg': fleuron('1 0 0 1 0 0'),
  'fleuron-tr.svg': fleuron('-1 0 0 1 100 0'),
  'fleuron-bl.svg': fleuron('1 0 0 -1 0 100'),
  'fleuron-br.svg': fleuron('-1 0 0 -1 100 100'),
  'rule.svg': rule(),
  'cameo.svg': cameo(),
};
for (const [name, text] of Object.entries(svgs)) {
  writeFileSync(path.join(outDir, name), text);
  console.log(`cover/${name}  ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`);
}

// ------------------------------------------------------------------ textures

const S = 256;
const wrapSines = (count, amp) => {
  const w = Array.from({ length: count }, () => ({ fx: 1 + Math.floor(rnd() * 3), fy: 1 + Math.floor(rnd() * 3), p: rnd() * 6.283, a: 0.4 + rnd() * 0.6 }));
  return (x, y) => (amp * w.reduce((m, s) => m + s.a * Math.sin((6.283 * (s.fx * x + s.fy * y)) / S + s.p), 0)) / count;
};

async function writeTile(name, shade, rgb) {
  const buf = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = shade(x, y), o = (y * S + x) * 3;
    for (let c = 0; c < 3; c++) buf[o + c] = Math.max(0, Math.min(255, Math.round(rgb[c] * v)));
  }
  const info = await sharp(buf, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 82, effort: 6 }).toFile(path.join(outDir, name));
  console.log(`cover/${name}  ${(info.size / 1024).toFixed(1)} KB`);
}

// Plain weave: warp and weft threads pass over and under each other; every thread has its own
// tone and the odd slub.
{
  seed = 4410;
  const T = 4, threads = S / T;
  const warp = Array.from({ length: threads }, () => 1 + (rnd() - 0.5) * 0.09);
  const weft = Array.from({ length: threads }, () => 1 + (rnd() - 0.5) * 0.09);
  const slubs = Array.from({ length: 40 }, () => ({ warp: rnd() < 0.5, i: Math.floor(rnd() * threads), at: rnd() * S, len: 6 + rnd() * 18, k: 0.06 + rnd() * 0.06 }));
  const mottle = wrapSines(5, 0.05);
  await writeTile('cloth.webp', (x, y) => {
    const i = Math.floor(x / T), j = Math.floor(y / T);
    const u = ((x % T) + 0.5) / T, v = ((y % T) + 0.5) / T;
    const warpUp = (i + j) % 2 === 0;
    let s = warpUp ? warp[i] * (0.9 + 0.15 * Math.sin(Math.PI * u)) : weft[j] * (0.9 + 0.15 * Math.sin(Math.PI * v));
    for (const sl of slubs) {
      if (sl.warp === warpUp && (sl.warp ? sl.i === i : sl.i === j)) {
        const d = Math.abs((((sl.warp ? y : x) - sl.at + S * 1.5) % S) - S / 2);
        if (d < sl.len) s += sl.k * (1 - d / sl.len);
      }
    }
    const gap = Math.min(warpUp ? u : v, 1 - (warpUp ? u : v));
    if (gap < 0.16) s *= 0.9;
    return s * (1 + mottle(x, y)) * (0.97 + rnd() * 0.06);
  }, [36, 62, 52]);
}

// Pebbled leather: a cellular grain, darker in the creases, with a soft sheen on each pebble.
{
  seed = 7071;
  const pts = Array.from({ length: 520 }, () => [rnd() * S, rnd() * S]);
  const mottle = wrapSines(6, 0.08);
  await writeTile('leather.webp', (x, y) => {
    let f1 = Infinity, f2 = Infinity;
    for (const [px, py] of pts) {
      let dx = Math.abs(x - px), dy = Math.abs(y - py);
      if (dx > S / 2) dx = S - dx;
      if (dy > S / 2) dy = S - dy;
      const d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const crease = Math.min(1, (Math.sqrt(f2) - Math.sqrt(f1)) / 2.2);
    const dome = Math.max(0, 1 - Math.sqrt(f1) / 7);
    return (0.8 + 0.14 * crease + 0.09 * dome) * (1 + mottle(x, y)) * (0.97 + rnd() * 0.05);
  }, [80, 36, 30]);
}
