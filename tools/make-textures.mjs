// Generates the tiling paper-grain texture (very faint flecks, fibres and mottling).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'site', 'assets', 'textures');
mkdirSync(outDir, { recursive: true });

const S = 320;
let seed = 20261224;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// Low-frequency mottling: sum of a few wrapped sine fields, so the tile repeats seamlessly.
const waves = Array.from({ length: 6 }, () => ({ fx: 1 + Math.floor(rand() * 3), fy: 1 + Math.floor(rand() * 3), p: rand() * Math.PI * 2, a: 0.4 + rand() * 0.6 }));
const alpha = new Float32Array(S * S);
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    let m = 0;
    for (const w of waves) m += w.a * Math.sin((2 * Math.PI * (w.fx * x + w.fy * y)) / S + w.p);
    alpha[y * S + x] = 0.012 + 0.008 * (m / 3) + rand() * 0.018;
  }
}
// Flecks
for (let i = 0; i < 260; i++) {
  const x = Math.floor(rand() * S), y = Math.floor(rand() * S);
  alpha[y * S + x] += 0.05 + rand() * 0.08;
}
// Short fibres
for (let i = 0; i < 70; i++) {
  let x = rand() * S, y = rand() * S;
  const ang = rand() * Math.PI, len = 6 + rand() * 18, strength = 0.025 + rand() * 0.03;
  for (let t = 0; t < len; t++) {
    const xi = ((Math.round(x) % S) + S) % S, yi = ((Math.round(y) % S) + S) % S;
    alpha[yi * S + xi] += strength;
    x += Math.cos(ang) + (rand() - 0.5) * 0.6;
    y += Math.sin(ang) + (rand() - 0.5) * 0.6;
  }
}

const buf = Buffer.alloc(S * S * 4);
for (let i = 0; i < S * S; i++) {
  buf[i * 4] = 92; buf[i * 4 + 1] = 74; buf[i * 4 + 2] = 46;
  buf[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(alpha[i] * 255)));
}
await sharp(buf, { raw: { width: S, height: S, channels: 4 } })
  .png({ compressionLevel: 9, palette: false })
  .toFile(path.join(outDir, 'paper-grain.png'));
console.log('textures/paper-grain.png');
