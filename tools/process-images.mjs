// Turns the downloaded originals in asset-sources/ into web derivatives in site/assets/.
//   sticker  — background removed, warm white die-cut border, transparent WebP
//   print    — rectangular crop (the white print border is added in CSS)
//   ink      — engraving converted to ink-on-transparent so it prints onto any paper tone
// Crops are fractions of the source image: [left, top, right, bottom].
// Usage: node process-images.mjs [outputName ...]
import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const toolsDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(toolsDir, '..');
const workDir = path.join(root, 'asset-sources', 'work');
const src = (p) => path.join(root, 'asset-sources', p);
const out = (p) => path.join(root, 'site', 'assets', p);

export const JOBS = [
  // Cover
  { out: 'photos/cover-hyrax-in-tree.webp', from: 'commons/H02.jpg', type: 'print', crop: [0.06, 0.2, 0.86, 0.8], width: 640 },
  { out: 'illustrations/hyrax-woodcut-1835.webp', from: 'commons/I01.jpg', type: 'ink', crop: [0.02, 0.0, 0.98, 1.0], width: 780, channel: 0, paper: 178, ink: 52 },

  // Main cards
  { out: 'photos/01-hyrax-front.webp', from: 'commons/H12.jpg', type: 'sticker', crop: [0.24, 0.08, 0.78, 0.92], width: 760 },
  { out: 'photos/02-marmot-standing.webp', from: 'commons/M01.jpg', type: 'sticker', crop: [0.18, 0.04, 0.96, 0.83], width: 640, openEdge: 'bottom' },
  { out: 'photos/03-hyrax-good-rock.webp', from: 'commons/H03.jpg', type: 'print', crop: [0.12, 0.12, 0.84, 0.98], width: 860 },
  { out: 'rambo/04-rambo-bleat.webp', from: 'rambo/stills/rambo-bleat.png', type: 'sticker', crop: [0.2, 0.27, 0.86, 0.735], width: 760 },
  { out: 'photos/05-hyrax-loaf.webp', from: 'commons/H06.jpg', type: 'sticker', crop: [0.06, 0.0, 0.99, 0.99], width: 820 },
  { out: 'illustrations/06-marmots-heubach.webp', from: 'commons/I04.jpg', type: 'ink', crop: [0.06, 0.0, 0.97, 0.97], width: 780, channel: 0, paper: 205, ink: 60 },
  { out: 'photos/07-hyrax-council.webp', from: 'commons/H08.jpg', type: 'print', crop: [0.1, 0.12, 0.82, 0.92], width: 900 },
  { out: 'rambo/08-rambo-christmas-tree.webp', from: 'rambo/stills/rambo-christmas-tree.png', type: 'print', crop: [0.0, 0.24, 0.98, 0.72], width: 860 },
  { out: 'photos/09-hyrax-yellow-spotted.webp', from: 'commons/H04.jpg', type: 'print', crop: [0.25, 0.2, 0.76, 0.96], width: 720 },
  { out: 'illustrations/10-marmot-colony-1834.webp', from: 'commons/I02.jpg', type: 'ink', crop: [0.08, 0.26, 0.74, 0.95], width: 780, channel: 0, paper: 175, ink: 45 },
  { out: 'illustrations/11-hyrax-pallas-1766.webp', from: 'commons/I03.png', type: 'ink', crop: [0.08, 0.42, 0.94, 0.9], width: 780, channel: 2, paper: 150, ink: 40 },

  // Day 12 collage stickers
  { out: 'photos/12-hyrax-upright.webp', from: 'commons/H07.jpg', type: 'sticker', crop: [0.12, 0.05, 0.86, 0.56], width: 520, openEdge: 'bottom' },
  { out: 'photos/12-marmot-peeking.webp', from: 'commons/M02.jpg', type: 'sticker', crop: [0.15, 0.22, 0.72, 0.9], width: 520, openEdge: 'bottom' },

  // Extras
  { out: 'rambo/extra-rambo-snoot.webp', from: 'rambo/stills/rambo-snoot.png', type: 'print', crop: [0.06, 0.225, 0.94, 0.72], width: 760 },
  { out: 'photos/extra-hyrax-closeup.webp', from: 'commons/H01.jpg', type: 'print', crop: [0.24, 0.04, 0.96, 0.8], width: 760, tone: { brightness: 1.12, saturation: 0.9 } },
  { out: 'photos/extra-marmot-portrait.webp', from: 'commons/M03.jpg', type: 'print', crop: [0.0, 0.2, 0.8, 0.66], width: 760 },

  // Rambo interruptions
  { out: 'rambo/incident-rambo-peek.webp', from: 'rambo/stills/rambo-indoors-face.png', type: 'sticker', crop: [0.12, 0.265, 0.86, 0.71], width: 560, openEdge: 'bottom' },
  { out: 'rambo/incident-rambo-headbutt.webp', from: 'rambo/stills/rambo-head-lowered.png', type: 'sticker', crop: [0.0, 0.226, 0.8, 0.72], width: 560, openEdge: 'left' },
];

const STICKER_WHITE = { r: 255, g: 252, b: 244 };

async function cropBuffer(job) {
  const img = sharp(src(job.from)).rotate();
  const { width, height } = await img.metadata();
  const [l, t, r, b] = job.crop;
  const region = {
    left: Math.round(l * width), top: Math.round(t * height),
    width: Math.round((r - l) * width), height: Math.round((b - t) * height),
  };
  return img.extract(region).png().toBuffer();
}

async function maskFromAlpha(rgba, w, h) {
  const alpha = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = rgba[i * 4 + 3];
  return alpha;
}

// One blur→threshold pass on a single-channel mask. sharp applies each operation once per
// pipeline (a second .blur() replaces the first), so multi-step morphology needs separate passes.
async function pass(mask, w, h, sigma, level) {
  const raw = { raw: { width: w, height: h, channels: 1 } };
  let buf = mask;
  if (sigma) buf = await sharp(buf, raw).blur(Math.max(0.3, sigma)).extractChannel(0).raw().toBuffer();
  if (level !== undefined) buf = await sharp(buf, raw).threshold(level).extractChannel(0).raw().toBuffer();
  if (buf.length !== w * h) throw new Error(`mask size ${buf.length} != ${w * h}`);
  return buf;
}

// Grow a silhouette by roughly `px` pixels with a smooth outline.
async function dilate(mask, w, h, px) {
  let m = await pass(mask, w, h, px / 2.2, 14);
  m = await pass(m, w, h, 1.6, 128);
  return pass(m, w, h, 0.6);
}

// Shrink a silhouette by roughly `px` pixels.
async function erode(mask, w, h, px) {
  const m = await pass(mask, w, h, px, 225);
  return pass(m, w, h, 0.6);
}

async function sticker(job) {
  const cropped = await cropBuffer(job);
  // Work at a moderate size: faster segmentation and a consistent border weight.
  mkdirSync(workDir, { recursive: true });
  const name = path.parse(job.out).name;
  const inPath = path.join(workDir, `${name}-in.png`);
  const cutPath = path.join(workDir, `${name}-cut.png`);
  await sharp(cropped).resize({ width: 1100, height: 1100, fit: 'inside', withoutEnlargement: true }).png().toFile(inPath);
  if (!existsSync(cutPath) || process.env.RESEGMENT) {
    execFileSync(process.execPath, [path.join(toolsDir, 'segment.mjs'), inPath, cutPath], { stdio: 'inherit' });
  }
  const { data, info } = await sharp(cutPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;

  // Clean the segmentation mask: drop faint haze, keep a crisp but anti-aliased edge.
  const rawMask = await maskFromAlpha(data, w, h);
  const mask = await pass(await pass(rawMask, w, h, 0, 100), w, h, 0.8);
  // The photo sits slightly inside the silhouette so background fringe disappears under the border.
  const photoMask = await erode(mask, w, h, Math.max(1.5, Math.max(w, h) / 400));

  const border = Math.round(Math.max(w, h) * 0.028);
  const pad = border * 2;
  const W = w + pad * 2, H = h + pad * 2;
  const padMask = await sharp(mask, { raw: { width: w, height: h, channels: 1 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 1 } })
    .toColourspace('b-w').extractChannel(0).raw().toBuffer();
  if (padMask.length !== W * H) throw new Error(`mask size ${padMask.length} != ${W * H}`);

  // A straight "open" edge where the animal ran off the original frame (e.g. cut at the feet).
  const openEdge = job.openEdge;
  if (openEdge) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const inside = (openEdge === 'bottom' && y >= H - pad - 2 && padMask[(H - pad - 3) * W + x] > 0)
        || (openEdge === 'left' && x <= pad + 1 && padMask[y * W + pad + 2] > 0);
      if (inside) padMask[i] = 255;
    }
  }

  let grown = await dilate(padMask, W, H, border);
  if (process.env.DEBUG_MASK) {
    const count = (m) => m.reduce((n, v) => n + (v > 127 ? 1 : 0), 0);
    console.log(`  mask ${count(padMask)} → grown ${count(grown)} (border ${border}px, ${W}×${H})`);
  }
  if (openEdge) {
    // Keep the open edge flush instead of rounded.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if ((openEdge === 'bottom' && y > H - pad) || (openEdge === 'left' && x < pad)) grown[y * W + x] = 0;
    }
  }

  const photoRGBA = Buffer.alloc(W * H * 4);
  const base = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    base[o] = STICKER_WHITE.r; base[o + 1] = STICKER_WHITE.g; base[o + 2] = STICKER_WHITE.b; base[o + 3] = grown[y * W + x];
    const sx = x - pad, sy = y - pad;
    if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
      const si = (sy * w + sx) * 4;
      photoRGBA[o] = data[si]; photoRGBA[o + 1] = data[si + 1]; photoRGBA[o + 2] = data[si + 2];
      const edgeOpen = (openEdge === 'bottom' && sy >= h - 3) || (openEdge === 'left' && sx <= 2);
      photoRGBA[o + 3] = edgeOpen ? padMask[y * W + x] : photoMask[sy * w + sx];
    }
  }
  const composed = await sharp(base, { raw: { width: W, height: H, channels: 4 } })
    .composite([{ input: photoRGBA, raw: { width: W, height: H, channels: 4 } }])
    .png().toBuffer();
  return sharp(composed).trim({ threshold: 1 });
}

async function print(job) {
  let img = sharp(await cropBuffer(job));
  if (job.tone) img = img.modulate(job.tone);
  return img;
}

async function ink(job) {
  const cropped = await cropBuffer(job);
  const { data, info } = await sharp(cropped).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const ch = job.channel ?? 0;
  const out = Buffer.alloc(w * h * 4);
  const INK = { r: 41, g: 37, b: 31 };
  for (let i = 0; i < w * h; i++) {
    const v = data[i * channels + ch];
    const a = Math.min(1, Math.max(0, (job.paper - v) / (job.paper - job.ink)));
    out[i * 4] = INK.r; out[i * 4 + 1] = INK.g; out[i * 4 + 2] = INK.b;
    out[i * 4 + 3] = Math.round(Math.pow(a, 0.9) * 255);
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } });
}

async function run(job) {
  const target = out(job.out);
  mkdirSync(path.dirname(target), { recursive: true });
  const pipeline = job.type === 'sticker' ? await sticker(job) : job.type === 'ink' ? await ink(job) : await print(job);
  const buf = await pipeline.png().toBuffer();
  const info = await sharp(buf)
    .resize({ width: job.width, withoutEnlargement: true })
    .webp(job.type === 'ink'
      ? { quality: 30, alphaQuality: 62, effort: 6 }
      : { quality: job.type === 'print' ? 80 : 84, alphaQuality: 90, effort: 5 })
    .toFile(target);
  console.log(`${job.out}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
}

const only = process.argv.slice(2);
for (const job of JOBS.filter((j) => !only.length || only.some((o) => j.out.includes(o)))) {
  if (!existsSync(src(job.from))) { console.warn(`missing source ${job.from}`); continue; }
  try {
    await run(job);
  } catch (err) {
    console.error(`failed ${job.out}:`, err.message);
  }
}
