// ขับ Edge/Chrome แบบไม่เปิดหน้าต่าง ผ่าน DevTools โดยไม่ต้องติดตั้งแพ็กเกจ
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const EXE = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function open(url, { w = 390, h = 844, dpr = 2, init = '', reduced = false } = {}) {
  if (!EXE) throw new Error('ไม่พบ Edge/Chrome: ตั้ง BROWSER_PATH');
  const prof = mkdtempSync(join(tmpdir(), 'life-ui-'));
  const child = spawn(EXE, ['--headless=new', '--edge-skip-compat-layer-relaunch', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => { let t = ''; child.stderr.on('data', d => { const m = (t += d).match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); child.on('exit', () => no(new Error('เบราว์เซอร์ปิดเอง'))); });
  let page; for (let i = 0; i < 100 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); if (!page) await sleep(50); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map(), errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && /error|warning/.test(m.params.type)) errors.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
    wait.get(m.id)?.(m); wait.delete(m.id);
  };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expression, ms = 15000) => {
    const m = await Promise.race([send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), sleep(ms).then(() => null)]);
    if (!m) throw new Error('ค้าง: ' + expression.slice(0, 120));
    if (m.error || m.result.exceptionDetails) throw new Error(m.error?.message || m.result.exceptionDetails.exception?.description);
    return m.result.result.value;
  };
  for (const d of ['Runtime', 'Log', 'Page']) await send(d + '.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: w < 600 });
  if (w < 600) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  if (init) await send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await send('Page.navigate', { url });
  const until = async (x, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(x).catch(() => false)) return; await sleep(60); } throw new Error(`รอไม่ถึง ${x} ${errors.join(' | ')}`); };
  const shot = async f => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(f, Buffer.from(r.result.data, 'base64')); };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); await sleep(80); };
  const close = () => { ws.close(); child.kill(); return sleep(400).then(() => { try { rmSync(prof, { recursive: true, force: true }); } catch { /* ไฟล์ยังถูกจับอยู่ ปล่อยให้ระบบล้างเอง */ } }); };
  return { send, ev, until, shot, touch, tap, errors, close };
}
