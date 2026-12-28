// node tools/shot.mjs <path> <out.jpg> [w] [h]: one picture of a page, for checking art.
import { serve } from './serve.mjs';
import { open } from './browser.mjs';
const [, , path, out, w = 1500, h = 1150] = process.argv, s = await serve(0), b = await open(s.url + path.replace(/^\//, ''), { w: +w, h: +h, dpr: 1 });
try { await b.until('window.ready', 12000); await b.shot(out); } finally { console.log(b.errors); await b.close(); s.close(); process.exit(); }
