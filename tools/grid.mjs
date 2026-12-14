// Writes previews with a labelled 10% grid so crop boxes can be read off by eye.
// Usage: node grid.mjs <outDir> <image> [image ...]
import sharp from 'sharp';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const [outDir, ...inputs] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

for (const input of inputs) {
  const img = sharp(input).resize({ width: 640, height: 640, fit: 'inside' });
  const { width: W, height: H } = await img.clone().png().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  let lines = '';
  for (let i = 1; i < 10; i++) {
    const x = (W * i) / 10, y = (H * i) / 10;
    lines += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#ff2" stroke-opacity=".7" stroke-width="1"/>`;
    lines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#ff2" stroke-opacity=".7" stroke-width="1"/>`;
    lines += `<text x="${x + 2}" y="12" font-size="11" fill="#ff0" stroke="#000" stroke-width=".4" font-family="Arial">${i}</text>`;
    lines += `<text x="2" y="${y - 2}" font-size="11" fill="#ff0" stroke="#000" stroke-width=".4" font-family="Arial">${i}</text>`;
  }
  const svg = Buffer.from(`<svg width="${W}" height="${H}">${lines}</svg>`);
  const out = path.join(outDir, `${path.parse(input).name}.jpg`);
  await img.composite([{ input: svg }]).jpeg({ quality: 80 }).toFile(out);
  console.log(out, W, H);
}
