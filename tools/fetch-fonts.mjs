// Downloads the Latin subsets of the two typefaces as WOFF2, plus their OFL licences,
// into site/assets/fonts so the card makes no external font requests.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'site', 'assets', 'fonts');
mkdirSync(outDir, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const css2 = 'https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC&family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap';

const css = await (await fetch(css2, { headers: { 'User-Agent': UA } })).text();
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{([^}]+)}/g)];
const fontFaces = [];
for (const [, subset, body] of blocks) {
  if (subset !== 'latin') continue;
  const family = body.match(/font-family:\s*'([^']+)'/)[1];
  const style = body.match(/font-style:\s*(\w+)/)[1];
  const weight = body.match(/font-weight:\s*(\d+)/)[1];
  const url = body.match(/url\(([^)]+)\)/)[1];
  const range = body.match(/unicode-range:\s*([^;]+);/)[1];
  const file = `${family.toLowerCase().replace(/\s+/g, '-')}-${weight}${style === 'italic' ? '-italic' : ''}.woff2`;
  writeFileSync(path.join(outDir, file), Buffer.from(await (await fetch(url)).arrayBuffer()));
  fontFaces.push({ family, style, weight, file, range });
  console.log(file);
}

const licences = {
  'IM-Fell-OFL.txt': 'https://raw.githubusercontent.com/google/fonts/main/ofl/imfellenglish/OFL.txt',
  'Alegreya-Sans-OFL.txt': 'https://raw.githubusercontent.com/google/fonts/main/ofl/alegreyasans/OFL.txt',
};
for (const [name, url] of Object.entries(licences)) {
  const res = await fetch(url);
  if (res.ok) { writeFileSync(path.join(outDir, name), await res.text()); console.log(name); }
  else console.warn(`licence fetch failed: ${url} ${res.status}`);
}

const faceCss = fontFaces.map((f) => `@font-face {
  font-family: '${f.family}';
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: swap;
  src: url('../assets/fonts/${f.file}') format('woff2');
  unicode-range: ${f.range};
}`).join('\n');
writeFileSync(path.join(root, 'site', 'css', 'fonts.css'), `/* Self-hosted, SIL Open Font License 1.1 — see assets/fonts/*-OFL.txt */\n${faceCss}\n`);
console.log('css/fonts.css written');
