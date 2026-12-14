// Cuts short, level-matched MP3 clips from the recordings in asset-sources/.
// Adjust `start`/`end` (seconds) here and re-run: node process-audio.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'site', 'assets', 'audio');

export const CLIPS = [
  // The creator's AWAWA clip (YouTube Shorts meme "AWAWAWAAAA"): first two calls, then the first call alone.
  { out: 'hyrax-awawa.mp3', from: 'audio/awawa-source.mp3', start: 0.44, end: 2.46, highpass: 120 },
  { out: 'hyrax-awa.mp3', from: 'audio/awawa-source.mp3', start: 0.44, end: 1.36, highpass: 120 },
  // Rock hyrax territorial song (squeal + chirps). YouTube: Wild Ambience, IQtIwwedLbI
  { out: 'hyrax-call.mp3', from: 'audio/yt-IQtIwwedLbI.m4a', start: 4.33, end: 6.55, highpass: 300 },
  // Rock hyrax scream ("hyrax screaming full video"). YouTube: g4ylwckvByk
  { out: 'hyrax-scream.mp3', from: 'audio/yt-g4ylwckvByk.m4a', start: 1.15, end: 1.92, highpass: 200 },
  { out: 'hyrax-scream-twice.mp3', from: 'audio/yt-g4ylwckvByk.m4a', start: 0.0, end: 1.95, highpass: 200 },
  // Alpine marmot alarm whistles. Wikimedia Commons, TanguyLoïs, CC BY-SA 4.0
  { out: 'marmot-whistles.mp3', from: 'commons/A01.wav', start: 0.95, end: 2.62, highpass: 900 },
  { out: 'marmot-whistle.mp3', from: 'commons/A01.wav', start: 0.95, end: 1.4, highpass: 900 },
  // Rambo: low sustained call while being scratched (verify by ear). YouTube: Happi Acres, 0LJEieEhgUk
  { out: 'rambo-hum.mp3', from: 'rambo/v-0LJEieEhgUk.mkv', start: 3.15, end: 4.9, highpass: 120 },
  // Rambo head-butts, owner yells "Ow!". YouTube: Happi Acres, NrK7EnwClVg
  { out: 'rambo-headbutt-ow.mp3', from: 'rambo/v-NrK7EnwClVg.mkv', start: 17.45, end: 18.42, highpass: 60 },
];

mkdirSync(outDir, { recursive: true });
for (const clip of CLIPS) {
  const dur = +(clip.end - clip.start).toFixed(3);
  const fadeOut = Math.min(0.15, dur / 4);
  const filters = [
    'aformat=channel_layouts=mono',
    `highpass=f=${clip.highpass || 60}`,
    'afade=t=in:d=0.025',
    `afade=t=out:st=${(dur - fadeOut).toFixed(3)}:d=${fadeOut}`,
    'loudnorm=I=-19:TP=-2.5:LRA=8',
  ].join(',');
  execFileSync(ffmpeg, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', String(clip.start), '-t', String(dur), '-i', path.join(root, 'asset-sources', clip.from),
    '-af', filters, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k',
    path.join(outDir, clip.out),
  ]);
  console.log(`${clip.out}  ${dur}s`);
}
