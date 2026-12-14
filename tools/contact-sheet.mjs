// Builds a labelled contact sheet of every image in a folder (for reviewing crops).
// Usage: node contact-sheet.mjs <dir> <out.jpg> [tileWidth] [tileHeight] [columns] [background]
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const [dir, out, tw = '420', th = '320', colsArg = '4', bg = '#e8e8e8'] = process.argv.slice(2);
const W = Number(tw), H = Number(th), cols = Number(colsArg);
const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();

const tiles = [];
for (const f of files) {
  const label = path.parse(f).name;
  const tag = Buffer.from(
    `<svg width="${W}" height="${H}"><rect width="${label.length * 11 + 16}" height="28" fill="#000"/>` +
    `<text x="8" y="20" font-size="18" fill="#fff" font-family="Arial">${label}</text></svg>`
  );
  tiles.push(
    await sharp(path.join(dir, f))
      .resize(W, H, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .flatten({ background: bg })
      .composite([{ input: tag, top: 0, left: 0 }])
      .png()
      .toBuffer()
  );
}
const rows = Math.ceil(tiles.length / cols);
mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#bbb' } })
  .composite(tiles.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H })))
  .jpeg({ quality: 82 })
  .toFile(out);
console.log(`${out}: ${tiles.length} tiles`);
