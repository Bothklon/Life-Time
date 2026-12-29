// Paper-cut isometric vehicles built on the same kit.js model baker as furniture, so all 4 camera angles & shadows stay unified.
import { cut, dot, line, mix, oval, rect } from '../../core/paper.js';

const GLASS = '#9bc6d4', GLASS_HI = '#eef6f0', TIRE = '#3c3947', HUB = '#ddd2bc', TRIM = '#585360', LAMP = '#fff4c4', TAIL = '#d95343';

function wheels(g, W, H, xs) {
  const y = H - 3;
  for (const fx of xs) {
    const x = W * fx;
    cut(g, oval(x, y, 7.5, 6.5), TIRE, { depth: 1.4, rim: .6, wash: .2 });
    cut(g, oval(x, y, 3.6, 3.1), HUB, { depth: .5, rim: .8, wash: .2 });
    dot(g, x, y, 1.3, TRIM);
  }
}

function bumperFront(g, W, H, accent = '#f6ead0') {
  cut(g, rect(2, H - 10, W - 4, 5, 3, .3), TRIM, { depth: 1, rim: .5 });
  cut(g, rect(4, H - 18, 8, 6, 4, .2), LAMP, { depth: .8, rim: .9 });
  cut(g, rect(W - 12, H - 18, 8, 6, 5, .2), LAMP, { depth: .8, rim: .9 });
  cut(g, rect(W * .32, H - 16, W * .36, 5, 6, .2), mix(accent, TRIM, .55), { depth: .4, rim: .5 });
}

function bumperBack(g, W, H) {
  cut(g, rect(2, H - 10, W - 4, 5, 7, .3), TRIM, { depth: 1, rim: .5 });
  cut(g, rect(4, H - 18, 8, 5, 8, .2), TAIL, { depth: .8, rim: .8 });
  cut(g, rect(W - 12, H - 18, 8, 5, 9, .2), TAIL, { depth: .8, rim: .8 });
  cut(g, rect(W * .36, H - 15, W * .28, 5, 10, .2), '#f6eedc', { depth: .4, rim: .6 });
}

function sideWin(g, x, y, w, h, seed = 3) {
  cut(g, rect(x, y, w, h, seed, .25), GLASS, { depth: .6, rim: .7, to: GLASS_HI, wash: .3 });
  line(g, `M${x + 3} ${y + h - 2}L${x + Math.min(w - 2, 10)} ${y + 2}`, '#fff8ee', 1.2, .65);
}

function windShield(g, W, H) {
  cut(g, rect(4, 3, W - 8, H - 6, 11, .25), GLASS, { depth: .6, rim: .8, to: GLASS_HI, wash: .35 });
  line(g, `M${W * .22} ${H - 4}L${W * .42} 5`, '#fff8ee', 1.6, .6);
}

function sideStripe(g, W, H, col, y = H * .44, h = 4.5) {
  cut(g, rect(1, y, W - 2, h, 14, .2), col, { depth: .3, rim: .4, wash: .2 });
}

function roofAddon(parts, roof, w, d, topZ, x0, x1) {
  if (roof === 'siren') {
    const mx = (x0 + x1) / 2;
    parts.push({ b: [mx - .16, .22, topZ, mx + .16, d / 2, topZ + .14], c: '#d9483b', top0: '#ff8a7a' });
    parts.push({ b: [mx - .16, d / 2, topZ, mx + .16, d - .22, topZ + .14], c: '#3f76c4', top0: '#8cc0ff' });
  } else if (roof === 'ladder') {
    parts.push({ b: [.18, .28, topZ, w - .75, d - .28, topZ + .14], c: '#e8dcc2', top0: '#fbf3e0', top: (g, W, H) => {
      for (let x = 8; x < W - 6; x += 10) line(g, `M${x} 2V${H - 2}`, '#b89e78', 2.2);
    } });
    parts.push({ b: [w - .62, .24, topZ, w - .32, d - .24, topZ + .14], c: '#d9483b', top0: '#ff9080' });
  } else if (roof === 'pizza') {
    const mx = (x0 + x1) / 2;
    parts.push({ b: [mx - .24, .34, topZ, mx + .24, d - .34, topZ + .22], c: '#f6ead0', top0: '#fff8ee', front: (g, W, H) => {
      cut(g, oval(W / 2, H / 2, 5.5, 4), '#d95343', { depth: .4, rim: .6 });
      dot(g, W / 2, H / 2, 2.2, '#f2c155');
    }, back: (g, W, H) => {
      cut(g, oval(W / 2, H / 2, 5.5, 4), '#d95343', { depth: .4, rim: .6 });
    } });
  } else if (roof === 'cross') {
    const mx = (x0 + x1) / 2;
    parts.push({ b: [mx - .26, .28, topZ, mx + .26, d - .28, topZ + .12], c: '#f5efe2', top0: '#fffaf0', top: (g, W, H) => {
      cut(g, rect(W / 2 - 2.2, 2, 4.4, H - 4, 2, .1), '#c84a3c', { depth: 0, rim: 0 });
      cut(g, rect(2, H / 2 - 2.2, W - 4, 4.4, 3, .1), '#c84a3c', { depth: 0, rim: 0 });
    } });
  } else if (roof === 'rack') {
    parts.push({ b: [x0 + .12, .22, topZ, x1 - .12, d - .22, topZ + .1], c: '#7a757e', top0: '#9e99a2' });
  } else if (roof === 'flag') {
    parts.push({ b: [w - .36, .12, .52, w - .22, .24, .98], c: '#e5c166', top0: '#fff3c4' });
  } else if (roof === 'bus') {
    parts.push({ b: [w - .42, .28, topZ, w - .18, d - .28, topZ + .1], c: '#f6d266', top0: '#fff5b8' });
  }
}

export function vehicleKey(v, rot) {
  return `veh|${v.body}|${v.color}|${v.accent}|${v.roof || 'none'}|${rot}`;
}

export function vehicleModel(v) {
  const { body = 'sedan', color = '#8ea3ad', accent = '#f6ead0', roof = 'none' } = v;
  const parts = [];
  const frontFace = (g, W, H) => bumperFront(g, W, H, accent);
  const backFace = (g, W, H) => bumperBack(g, W, H);

  if (body === 'bus') {
    const w = 3.25, d = 1.20;
    const side = (g, W, H) => {
      sideStripe(g, W, H, accent, H * .52, 4.5);
      for (let i = 0; i < 5; i++) sideWin(g, 8 + i * ((W - 22) / 5), 6, (W - 36) / 5, H * .36, 20 + i);
      wheels(g, W, H, [.22, .78]);
    };
    parts.push({ b: [0, 0, .14, w, d, 1.12], c: color, top0: mix(color, '#fff6dc', .25), front: side, back: side, right: (g, W, H) => { windShield(g, W, H * .48); bumperFront(g, W, H, accent); }, left: backFace });
    roofAddon(parts, roof || 'bus', w, d, 1.12, .2, w - .2);
    return { w, d, pad: 12, shade: .85, parts };
  }

  if (body === 'fire') {
    const w = 3.10, d = 1.20;
    const side = (g, W, H) => {
      sideStripe(g, W, H, accent, H * .52, 5);
      sideWin(g, W - 32, 6, 24, H * .34, 31);
      cut(g, rect(10, H * .22, W * .48, H * .32, 32, .25), mix(color, '#3a2232', .18), { depth: .8, rim: .6 });
      wheels(g, W, H, [.22, .78]);
    };
    parts.push({ b: [0, 0, .14, w, d, 1.06], c: color, top0: mix(color, '#fff2e6', .18), front: side, back: side, right: (g, W, H) => { windShield(g, W, H * .46); bumperFront(g, W, H, accent); }, left: backFace });
    roofAddon(parts, 'ladder', w, d, 1.06, .2, w - .2);
    return { w, d, pad: 12, shade: .85, parts };
  }

  if (body === 'van') {
    const w = 2.55, d = 1.16;
    const side = (g, W, H) => {
      sideStripe(g, W, H, accent, H * .54, 4);
      sideWin(g, W - 34, 6, 25, H * .34, 40);
      sideWin(g, 10, 6, W * .44, H * .34, 41);
      wheels(g, W, H, [.22, .78]);
    };
    parts.push({ b: [0, 0, .14, w, d, .98], c: color, top0: mix(color, '#fff6e8', .22), front: side, back: side, right: (g, W, H) => { windShield(g, W, H * .46); bumperFront(g, W, H, accent); }, left: backFace });
    roofAddon(parts, roof, w, d, .98, .2, w - .3);
    return { w, d, pad: 12, shade: .82, parts };
  }

  if (body === 'pickup') {
    const w = 2.35, d = 1.12;
    const lowerSide = (g, W, H) => { sideStripe(g, W, H, accent, H * .36, 3.2); wheels(g, W, H, [.22, .78]); };
    const cabSide = (g, W, H) => { sideWin(g, 5, 4, W - 10, H - 7, 50); };
    parts.push({ b: [0, 0, .14, w, d, .54], c: color, top0: mix(color, '#3a2e3a', .18), front: lowerSide, back: lowerSide, right: frontFace, left: backFace });
    // Truck bed cargo floor
    parts.push({ b: [.12, .12, .52, 1.05, d - .12, .58], c: '#a6845c', top0: '#c7a478' });
    // Cab
    parts.push({ b: [1.06, .06, .54, 1.88, d - .06, .92], c: color, top0: mix(color, '#fff6e8', .24), front: cabSide, back: cabSide, right: windShield, left: windShield });
    roofAddon(parts, roof, w, d, .92, 1.06, 1.88);
    return { w, d, pad: 12, shade: .8, parts };
  }

  if (body === 'suv') {
    const w = 2.55, d = 1.18;
    const lowerSide = (g, W, H) => { sideStripe(g, W, H, accent, H * .38, 3.2); wheels(g, W, H, [.22, .78]); };
    const cabSide = (g, W, H) => { sideWin(g, 5, 4, W * .44, H - 7, 60); sideWin(g, W * .53, 4, W * .41, H - 7, 61); };
    parts.push({ b: [0, 0, .16, w, d, .58], c: color, top0: mix(color, '#fff6e8', .18), front: lowerSide, back: lowerSide, right: frontFace, left: backFace });
    parts.push({ b: [.22, .06, .58, 1.92, d - .06, 1.0], c: color, top0: mix(color, '#fff6e8', .26), front: cabSide, back: cabSide, right: windShield, left: windShield });
    roofAddon(parts, roof === 'none' ? 'rack' : roof, w, d, 1.0, .22, 1.92);
    return { w, d, pad: 12, shade: .82, parts };
  }

  if (body === 'sport') {
    const w = 2.45, d = 1.14;
    const lowerSide = (g, W, H) => { sideStripe(g, W, H, accent, H * .36, 3); wheels(g, W, H, [.22, .78]); };
    const cabSide = (g, W, H) => { sideWin(g, 6, 4, W - 12, H - 7, 70); };
    parts.push({ b: [0, 0, .12, w, d, .46], c: color, top0: mix(color, '#fff6e8', .2), front: lowerSide, back: lowerSide, right: frontFace, left: backFace, top: (g, W, H) => {
      cut(g, rect(0, H * .43, W, H * .14, 71, .1), accent, { depth: 0, rim: 0 });
    } });
    parts.push({ b: [.52, .1, .46, 1.66, d - .1, .78], c: mix(color, '#fff8ee', .1), top0: mix(color, '#fff6e8', .25), front: cabSide, back: cabSide, right: windShield, left: windShield });
    return { w, d, pad: 12, shade: .78, parts };
  }

  if (body === 'limo') {
    const w = 3.15, d = 1.16;
    const lowerSide = (g, W, H) => { sideStripe(g, W, H, accent, H * .36, 3); wheels(g, W, H, [.18, .82]); };
    const cabSide = (g, W, H) => {
      for (let i = 0; i < 3; i++) sideWin(g, 6 + i * ((W - 18) / 3), 4, (W - 28) / 3, H - 7, 80 + i);
    };
    parts.push({ b: [0, 0, .12, w, d, .50], c: color, top0: mix(color, '#fff6e8', .2), front: lowerSide, back: lowerSide, right: frontFace, left: backFace });
    parts.push({ b: [.46, .08, .50, 2.48, d - .08, .92], c: color, top0: mix(color, '#fff6e8', .26), front: cabSide, back: cabSide, right: windShield, left: windShield });
    roofAddon(parts, roof, w, d, .92, .46, 2.48);
    return { w, d, pad: 12, shade: .84, parts };
  }

  // 'compact' or 'sedan'
  const isCompact = body === 'compact';
  const w = isCompact ? 2.05 : 2.45, d = isCompact ? 1.08 : 1.12;
  const cabX0 = isCompact ? .32 : .48, cabX1 = isCompact ? 1.56 : 1.78;
  const lowerSide = (g, W, H) => { sideStripe(g, W, H, accent, H * .38, 3); wheels(g, W, H, [.23, .77]); };
  const cabSide = (g, W, H) => {
    sideWin(g, 5, 4, W * .44, H - 7, 90);
    sideWin(g, W * .52, 4, W * .42, H - 7, 91);
  };
  parts.push({ b: [0, 0, .12, w, d, .50], c: color, top0: mix(color, '#fff6e8', .2), front: lowerSide, back: lowerSide, right: frontFace, left: backFace });
  parts.push({ b: [cabX0, .08, .50, cabX1, d - .08, .90], c: color, top0: mix(color, '#fff6e8', .26), front: cabSide, back: cabSide, right: windShield, left: windShield });
  roofAddon(parts, roof, w, d, .90, cabX0, cabX1);
  return { w, d, pad: 12, shade: .8, parts };
}
