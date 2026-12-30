// PaperCut Core: WebGPU-first Pixi app (auto-fallback to WebGL2). The scene owns its own camera; the stage only owns the canvas.
import { Application, UPDATE_PRIORITY } from '../vendor/pixi.min.mjs';
import { createQuality, TARGET_FPS } from './quality.js';

const COVERED_GAP = 90; // ms between draws while a sheet hides the scene

export async function createStage(host, { background = '#161b33', prefer = 'webgpu', onResize, onLost, onRestored, isCovered = () => false, onQuality, savedQuality } = {}) {
  const app = new Application();
  const deviceRes = Math.min(window.devicePixelRatio || 1, 2);
  await app.init({ preference: prefer, background, width: host.clientWidth || 390, height: host.clientHeight || 500, antialias: false, resolution: deviceRes, autoDensity: true });
  app.ticker.maxFPS = TARGET_FPS;
  app.canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(app.canvas);
  const size = { w: 0, h: 0 };
  const resize = (res = app.renderer.resolution) => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const moved = w !== size.w || h !== size.h;
    size.w = w; size.h = h;
    app.renderer.resize(w, h, res);
    if (moved) onResize?.(w, h);
  };
  const quality = createQuality((level, save) => { resize(Math.min(deviceRes, level.resolution)); onQuality?.(level, save); }, savedQuality);
  const observer = new ResizeObserver(() => resize());
  let lastDraw = 0, alive = true, ctxLost = false;
  app.ticker.remove(app.render, app);
  app.ticker.add(() => {
    const now = performance.now(), covered = isCovered();
    quality.sample(now, covered);
    if (covered && now - lastDraw < COVERED_GAP) return;
    lastDraw = now;
    app.render();
  }, undefined, UPDATE_PRIORITY.LOW);
  const lost = (ev) => {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (alive && !ctxLost) { ctxLost = true; app.ticker.stop(); onLost?.(); }
  };
  const restored = () => {
    if (alive && ctxLost) { ctxLost = false; resize(Math.min(deviceRes, quality.level.resolution)); app.ticker.start(); onRestored?.(); }
  };
  app.canvas.addEventListener('webglcontextlost', lost);
  app.canvas.addEventListener('webglcontextrestored', restored);
  app.renderer.gpu?.device?.lost?.then(() => lost());
  const vis = () => (document.hidden ? app.ticker.stop() : alive && !ctxLost && app.ticker.start());
  document.addEventListener('visibilitychange', vis);
  return {
    app, quality, size,
    get kind() { return app.renderer.gpu ? 'webgpu' : 'webgl'; },
    start() { observer.observe(host); resize(Math.min(deviceRes, quality.level.resolution)); },
    pause() { app.ticker.stop(); },
    resume() { if (alive && !ctxLost && !document.hidden) app.ticker.start(); },
    destroy() {
      alive = false; observer.disconnect();
      app.canvas.removeEventListener('webglcontextlost', lost);
      app.canvas.removeEventListener('webglcontextrestored', restored);
      document.removeEventListener('visibilitychange', vis);
      app.destroy(true, { children: true });
    },
  };
}
