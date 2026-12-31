// PaperCut Core: host/iframe lifecycle & storage resilience adapter (PlayDeck / portal ZIP friendly).

export function createMemoryBackend() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

export function createSafeBackend(preferred) {
  if (preferred && typeof preferred.getItem === 'function' && typeof preferred.setItem === 'function') {
    const probe = '__papercut_probe__';
    try {
      preferred.setItem(probe, '1');
      const ok = preferred.getItem(probe) === '1';
      preferred.removeItem(probe);
      if (ok) return { backend: preferred, persistent: true };
    } catch {
      // Blocked by third-party iframe or private browsing
    }
  }
  return { backend: createMemoryBackend(), persistent: false };
}

export function isEmbedded(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  try {
    return win.self !== win.top;
  } catch {
    return true;
  }
}

// True when the browser may wipe a working localStorage by itself: any iPhone/iPad browser tab, and Safari on Mac inside another site.
// WebKit keeps storage of embedded sites in memory only and clears unused sites after 7 days. A Home Screen app is not affected.
export function storageAtRisk(win = typeof window !== 'undefined' ? window : null, embedded = isEmbedded(win)) {
  const nav = win?.navigator;
  if (!nav) return false;
  const ua = String(nav.userAgent || ''), mac = /Macintosh/.test(ua);
  if (/iPhone|iPad|iPod/.test(ua) || (mac && nav.maxTouchPoints > 1)) return embedded || nav.standalone !== true;
  return embedded && mac && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
}

export function shouldCheckVersion(win = typeof window !== 'undefined' ? window : null) {
  if (!win || !win.location) return false;
  const proto = String(win.location.protocol || '');
  if (proto !== 'http:' && proto !== 'https:') return false;
  if (isEmbedded(win)) return false;
  return true;
}

// PlayDeck keeps its Play button off until the game reports loading 100. Does nothing outside an iframe.
export function reportLoading(value, win = typeof window !== 'undefined' ? window : null, embedded = isEmbedded(win)) {
  if (!win || !embedded) return false;
  try {
    win.parent.postMessage({ playdeck: { method: 'loading', value } }, '*');
    return true;
  } catch {
    return false;
  }
}

export function attachHostBridge({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  embedded = isEmbedded(win),
  onPause,
  onResume,
  onMute,
} = {}) {
  if (!win) return { destroy() {} };

  const onBlur = () => {
    if (embedded) onPause?.('blur');
  };
  const onFocus = () => {
    if (embedded) onResume?.('focus');
  };
  const onVis = () => {
    if (doc?.hidden) onPause?.('hidden');
    else onResume?.('visible');
  };
  const onMsg = (ev) => {
    const msg = ev?.data;
    // PlayDeck official shape: { playdeck: { method, value } }. "play" = Play button; getPlaydeckState true = its menu covers the game.
    const pd = msg && typeof msg === 'object' ? msg.playdeck : null;
    if (pd && typeof pd === 'object') {
      if (pd.method === 'play') onResume?.('host');
      else if (pd.method === 'getPlaydeckState') (pd.value ? onPause : onResume)?.('host');
      return;
    }
    const type = typeof msg === 'string' ? msg : (msg && typeof msg === 'object' ? String(msg.type || msg.action || '') : '');
    if (!type) return;
    if (type === 'papercut:pause') onPause?.('host');
    else if (type === 'papercut:resume') onResume?.('host');
    else if (type === 'papercut:mute') onMute?.(true);
    else if (type === 'papercut:unmute') onMute?.(false);
  };

  win.addEventListener('blur', onBlur);
  win.addEventListener('focus', onFocus);
  win.addEventListener('message', onMsg);
  doc?.addEventListener('visibilitychange', onVis);

  return {
    destroy() {
      win.removeEventListener('blur', onBlur);
      win.removeEventListener('focus', onFocus);
      win.removeEventListener('message', onMsg);
      doc?.removeEventListener('visibilitychange', onVis);
    },
  };
}
