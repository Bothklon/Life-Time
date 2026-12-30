// Build a clean HTML5 release ZIP for web game portals (e.g. PlayDeck).
// Pure Node.js (zero external deps), always writes POSIX forward slashes (/) and places index.html at ZIP root.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const INCLUDE = ['index.html', 'version.json', 'assets', 'core', 'data', 'src', 'vendor'];
const FORBIDDEN = /(^|\/)(sw\.js|manifest\.webmanifest|core\/pwa\.js|\.DS_Store|Thumbs\.db)$/i;

// Standard IEEE 802.3 CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(relPath, out = []) {
  const abs = join(ROOT, relPath);
  const st = statSync(abs);
  if (st.isDirectory()) {
    for (const name of readdirSync(abs).sort()) {
      if (name.startsWith('.')) continue;
      collectFiles(posix.join(relPath, name), out);
    }
  } else if (st.isFile()) {
    const norm = relPath.replace(/\\/g, '/');
    if (FORBIDDEN.test(norm)) throw new Error(`Forbidden file in release bundle: ${norm}`);
    out.push({ path: norm, data: readFileSync(abs), mtime: st.mtime });
  }
  return out;
}

function dosTime(d) {
  const date = new Date(d);
  const time = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() >> 1) & 0x1f);
  const day = (((Math.max(1980, date.getFullYear()) - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
  return { time, day };
}

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.path, 'utf8');
    const raw = e.data;
    const comp = deflateRawSync(raw, { level: 9 });
    const useStore = comp.length >= raw.length;
    const body = useStore ? raw : comp;
    const method = useStore ? 0 : 8;
    const crc = crc32(raw);
    const { time, day } = dosTime(e.mtime);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);
    locals.push(local, body);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);

    offset += local.length + body.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, centralBuf, eocd]);
}

const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')).version || '0.0.0';
const entries = [];
for (const p of INCLUDE) collectFiles(p, entries);

if (!entries.some(e => e.path === 'index.html')) throw new Error('index.html must be at ZIP root');
const indexHtml = entries.find(e => e.path === 'index.html').data.toString('utf8');
if (/rel=["']?manifest["']?/i.test(indexHtml)) throw new Error('index.html still references a PWA manifest');
if (/\b(?:src|href)=["']\//i.test(indexHtml)) throw new Error('index.html contains root-absolute asset path');

const outDir = join(ROOT, 'dist');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, `life-time-v${version}.zip`);
const zipBuf = buildZip(entries);
writeFileSync(outFile, zipBuf);

const rawBytes = entries.reduce((s, e) => s + e.data.length, 0);
console.log(`Packed ${entries.length} files -> ${outFile}`);
console.log(`Raw: ${(rawBytes / 1024).toFixed(1)} KB | ZIP: ${(zipBuf.length / 1024).toFixed(1)} KB (${(zipBuf.length / (1024 * 1024)).toFixed(2)} MB)`);
