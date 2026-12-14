// Downloads the shortlisted Wikimedia Commons sources into asset-sources/commons
// and writes a licence register (register.json) used by ASSET_CREDITS.md.
// Usage: node fetch-commons.mjs [ID ...]
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'asset-sources', 'commons');
const UA = 'HyraxChristmasCard/1.0 (personal non-commercial gift; contact via repository owner) node';

export const SOURCES = [
  { id: 'H01', title: 'File:Rock Hyrax.jpg' },
  { id: 'H02', title: 'File:Portrait of a rock hyrax.jpg' },
  { id: 'H03', title: 'File:Rock hyrax (Procavia capensis).jpg' },
  { id: 'H04', title: 'File:Heterohyrax brucei, 08-04 0086.jpg' },
  { id: 'H05', title: 'File:Junger Klippschliefer-01.jpg' },
  { id: 'H06', title: 'File:Hyrax on the Rocks.JPG' },
  { id: 'H07', title: 'File:Rock hyrax (Procavia capensis) 2.jpg' },
  { id: 'H08', title: 'File:190 Rock hyrax family in Damaraland Photo by Giles Laurent.jpg' },
  { id: 'H09', title: 'File:Dassies, Cape Town (P1050367).jpg' },
  { id: 'H10', title: 'File:Procavia capensis.jpg' },
  { id: 'H11', title: 'File:Table Mountain, Cape Town (P1050264).jpg' },
  { id: 'H12', title: 'File:188 Rock hyrax in Damaraland Photo by Giles Laurent.jpg' },
  { id: 'M01', title: 'File:Standing Marmot (759146901).jpg' },
  { id: 'M02', title: 'File:Marmota marmota sp. 01.jpg' },
  { id: 'M03', title: 'File:Alpine Marmot portrait.jpg' },
  { id: 'I01', title: 'File:Penny Magazine 1835 353 Hyrax.jpg' },
  { id: 'I02', title: 'File:Penny Magazine 1834 248 Alpine Marmots.jpg' },
  { id: 'I03', title: 'File:Cavia capensis Pallas 1766.png' },
  { id: 'I04', title: 'File:Heubach marmot.jpg' },
  { id: 'A01', title: 'File:Alpine marmot call.wav', audio: true },
  { id: 'A02', title: 'File:2006, Murmeldjur BHW 2006.ogg', audio: true },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function get(url, asBuffer = false) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429 || res.status >= 500) {
      const wait = 4000 * 2 ** attempt;
      console.warn(`  ${res.status} — waiting ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return asBuffer ? Buffer.from(await res.arrayBuffer()) : res.json();
  }
  throw new Error(`gave up on ${url}`);
}

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function main() {
  const only = process.argv.slice(2);
  const wanted = only.length ? SOURCES.filter((s) => only.includes(s.id)) : SOURCES;
  await mkdir(outDir, { recursive: true });

  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query', format: 'json', prop: 'imageinfo',
    titles: wanted.map((s) => s.title).join('|'),
    iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1920',
  });
  const data = await get(api);
  const pages = Object.values(data.query.pages);
  const norm = Object.fromEntries((data.query.normalized || []).map((n) => [n.from, n.to]));

  const register = [];
  for (const src of wanted) {
    const title = norm[src.title] || src.title;
    const page = pages.find((p) => p.title === title);
    if (!page || !page.imageinfo) { console.error(`missing: ${src.title}`); continue; }
    const ii = page.imageinfo[0];
    const md = ii.extmetadata || {};
    const useThumb = !src.audio && ii.thumburl && ii.width > 1920;
    const url = (useThumb ? ii.thumburl : ii.url).split('?')[0];
    const ext = path.extname(new URL(url).pathname).toLowerCase() || '.bin';
    const file = path.join(outDir, `${src.id}${ext}`);
    if (!(await exists(file))) {
      console.log(`${src.id} ⇣ ${title}`);
      try {
        await writeFile(file, await get(url, true));
      } catch (err) {
        console.error(`  skipped ${src.id}: ${err.message}`);
        continue;
      }
      await sleep(2500);
    } else {
      console.log(`${src.id} ✓ already downloaded`);
    }
    register.push({
      id: src.id,
      title,
      file: path.relative(root, file).replaceAll('\\', '/'),
      sourcePage: ii.descriptionurl,
      originalUrl: ii.url.split('?')[0],
      downloaded: useThumb ? 'Commons 1920px rendition' : 'original file',
      width: ii.width, height: ii.height, mime: ii.mime,
      artist: strip(md.Artist?.value),
      credit: strip(md.Credit?.value),
      licence: strip(md.LicenseShortName?.value),
      licenceUrl: md.LicenseUrl?.value || '',
      attributionRequired: md.AttributionRequired?.value,
      description: strip(md.ImageDescription?.value).slice(0, 300),
      date: strip(md.DateTimeOriginal?.value),
    });
  }
  await writeFile(path.join(outDir, 'register.json'), JSON.stringify(register, null, 2));
  console.log(`register.json written (${register.length} entries)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
