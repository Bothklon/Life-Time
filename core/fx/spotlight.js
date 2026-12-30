// A paper ring around the real thing to tap, and one small card beside it. For any game: it only knows screen points and boxes.
// The ring never takes a tap; only the button on the card does. Style: core/fx/spotlight.css
export function createSpotlight(host, { onButton = () => {}, still = () => false } = {}) {
  const ring = document.createElement('i'), card = document.createElement('div'), text = document.createElement('p'), btn = document.createElement('button');
  ring.className = 'spot-ring'; card.className = 'spot-card'; btn.type = 'button'; card.setAttribute('role', 'status');
  ring.setAttribute('aria-hidden', 'true'); card.append(text, btn); host.append(ring, card); ring.hidden = card.hidden = true;
  btn.addEventListener('click', e => { e.stopPropagation(); onButton(); });
  let words = '', side = -1, moved = 0;
  const over = (a, b, pad = 0) => Math.max(0, Math.min(a.x + a.w, b.x + b.w + pad) - Math.max(a.x, b.x - pad)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h + pad) - Math.max(a.y, b.y - pad));
  // each phrase stays whole, so a line breaks at a space and not inside a Thai phrase
  const phrases = say => text.replaceChildren(...say.split(' ').flatMap((t, i) => { const s = document.createElement('span'); s.textContent = t; return i ? [' ', s] : [s]; }));
  return {
    get shown() { return !card.hidden; },
    hide() { if (!card.hidden) { ring.hidden = card.hidden = true; words = ''; side = -1; } },
    // aim: { x, y, w, h } box on screen or null · free: { top, bottom, left, right } where the card may be · avoid: boxes to keep in view
    show({ aim = null, say, small = '', button, dim = true, free, avoid = [], now = performance.now() }) {
      const key = `${say}|${small}|${button}`;
      if (key !== words) {
        words = key; side = -1; phrases(say); btn.textContent = button;
        if (small) { const s = document.createElement('small'); s.textContent = small; text.append(s); }
        card.hidden = false; card.classList.remove('is-new'); if (!still()) { void card.offsetWidth; card.classList.add('is-new'); }
      }
      ring.hidden = !aim; ring.classList.toggle('is-dim', dim); ring.classList.toggle('is-still', still());
      if (aim) { ring.style.width = `${aim.w}px`; ring.style.height = `${aim.h}px`; ring.style.transform = `translate(${aim.x.toFixed(1)}px,${aim.y.toFixed(1)}px)`; ring.style.borderRadius = aim.round ? '50%' : '12px'; }
      const w = card.offsetWidth, h = card.offsetHeight, cx = aim ? aim.x + aim.w / 2 : (free.left + free.right) / 2, x = Math.max(free.left, Math.min(free.right - w, cx - w / 2));
      const fit = y => Math.max(free.top, Math.min(free.bottom - h, y)), spots = aim ? [aim.y + aim.h + 14, aim.y - h - 14, free.bottom - h, free.top] : [free.bottom - h, free.top];
      const cost = y => { const b = { x, y, w, h }; return (aim ? over(b, aim, 6) * 20 : 0) + avoid.reduce((n, a) => n + over(b, a) * (a.k || 1), 0); };
      // stays on its side while that side is fine, so it does not jump around when people walk
      if (side < 0 || side >= spots.length || (now - moved > 700 && cost(fit(spots[side])) > 0)) {
        let best = Math.max(0, Math.min(side, spots.length - 1)), low = side < 0 ? Infinity : cost(fit(spots[best])) * .6;
        spots.forEach((y, i) => { const c = cost(fit(y)); if (c < low - 1) { low = c; best = i; } });
        side = best; moved = now;
      }
      card.style.transform = `translate(${x.toFixed(1)}px,${fit(spots[side]).toFixed(1)}px)`;
    },
  };
}
