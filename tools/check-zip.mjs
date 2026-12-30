// Smoke-test the built PlayDeck/portal release ZIP (pure Node.js, zero external deps).
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const ver = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')).version;
if (pkg.version !== ver) throw new Error(`Version mismatch: package.json=${pkg.version} vs version.json=${ver}`);

const zipPath = join(ROOT, 'dist', `life-time-v${ver}.zip`);
const buf = readFileSync(zipPath);

// Locate End of Central Directory (EOCD)
let eocd = -1;
for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
  if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
}
if (eocd < 0) throw new Error('Invalid ZIP: missing EOCD');

const total = buf.readUInt16LE(eocd + 10);
const cdOffset = buf.readUInt32LE(eocd + 16);
const files = new Map();

let p = cdOffset;
for (let i = 0; i < total; i++) {
  if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(`Bad central header at ${p}`);
  const method = buf.readUInt16LE(p + 10);
  const compSize = buf.readUInt32LE(p + 20);
  const nameLen = buf.readUInt16LE(p + 28);
  const extraLen = buf.readUInt16LE(p + 30);
  const commentLen = buf.readUInt16LE(p + 32);
  const localOff = buf.readUInt32LE(p + 42);
  const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
  if (name.includes('\\')) throw new Error(`Non-POSIX slash in ZIP entry: ${name}`);

  const lNameLen = buf.readUInt16LE(localOff + 26);
  const lExtraLen = buf.readUInt16LE(localOff + 28);
  const dataOff = localOff + 30 + lNameLen + lExtraLen;
  const comp = buf.subarray(dataOff, dataOff + compSize);
  const raw = method === 0 ? comp : inflateRawSync(comp);
  files.set(name, raw);
  p += 46 + nameLen + extraLen + commentLen;
}

const forbidden = [
  /^art-pack-/i,
  /^shots\//i,
  /^tests\//i,
  /^tools\//i,
  /(^|\/)(sw\.js|manifest\.webmanifest|core\/pwa\.js)$/i,
];
for (const name of files.keys()) {
  for (const re of forbidden) {
    if (re.test(name)) throw new Error(`Forbidden entry inside ZIP: ${name}`);
  }
}

const required = [
  'index.html',
  'version.json',
  'vendor/pixi.min.mjs',
  'assets/fonts/fonts.css',
  'assets/fonts/mali-thai.woff2',
  'assets/fonts/mali-latin.woff2',
  'assets/fonts/Mali-OFL.txt',
  'src/ui/hand.css',
  'core/host.js',
  'core/fx/ambient.js',
  'src/render/mailbox.js',
  'src/render/street-props.js',
  'src/ui/main.js',
];
for (const r of required) {
  if (!files.has(r)) throw new Error(`Missing required file in ZIP: ${r}`);
}

const html = files.get('index.html').toString('utf8');
if (/rel=["']?manifest["']?/i.test(html)) throw new Error('index.html still references manifest');
if (/https?:\/\//i.test(html.replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g, ''))) {
  throw new Error('index.html references external HTTP/HTTPS asset');
}
for (const m of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)) {
  const ref = m[1];
  if (ref.startsWith('data:') || ref.startsWith('#')) continue;
  if (!files.has(ref)) throw new Error(`Broken local asset link in index.html: ${ref}`);
}

const zipVer = JSON.parse(files.get('version.json').toString('utf8')).version;
if (zipVer !== ver) throw new Error(`ZIP version.json mismatch: ${zipVer} vs ${ver}`);

console.log(`ZIP smoke test OK: ${zipPath} (${files.size} files, ${(buf.length / 1024).toFixed(1)} KB, v${ver})`);
