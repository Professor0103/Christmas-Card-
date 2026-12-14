// Background removal in its own process: @imgly/background-removal-node bundles an older
// sharp/libvips that cannot be loaded alongside the sharp used by process-images.mjs.
// Usage: node segment.mjs <input.png> <output.png>
import { removeBackground } from '@imgly/background-removal-node';
import { readFile, writeFile } from 'node:fs/promises';

const [input, output] = process.argv.slice(2);
const blob = await removeBackground(new Blob([await readFile(input)], { type: 'image/png' }), {
  model: 'medium',
  output: { format: 'image/png', quality: 1 },
});
await writeFile(output, Buffer.from(await blob.arrayBuffer()));
