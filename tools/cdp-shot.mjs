// Decodes a saved CDP Page.captureScreenshot response into a PNG (optionally cropped).
// Usage: node cdp-shot.mjs <response.json> <out.png> [left top width height]
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const [input, output, ...crop] = process.argv.slice(2);
const json = JSON.parse(readFileSync(input, 'utf8'));
const data = json.data || (json.result && json.result.data);
let img = sharp(Buffer.from(data, 'base64'));
if (crop.length === 4) {
  const [left, top, width, height] = crop.map(Number);
  img = img.extract({ left, top, width, height });
}
await img.png().toFile(output);
console.log(output);
