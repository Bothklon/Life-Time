// Procedural Watercolor Paper-Cut Pet Art — LT Paper-Doll DNA (8 breeds x 8 warm pastel coats x 6 collars x 3 stages).
// Single unified pet renderer used by both the live PixiJS v8 scene and preview tools.
// Zero runtime filters; baked once per active pet look (< 1 MB VRAM for 2 pets).
import { bakeCanvas, cut as paint, rng, dot, line, mix, oval, path, round, RIM } from '../../core/paper.js';

// Trimmed logical canvas boxes for 3/4 Chibi Standee proportions (head ~55-60% of total height, adult ~34px tall)
export const PET_PARTS = {
  body: { w: 38, h: 30, ax: 19, ay: 26 },
  head: { w: 44, h: 40, ax: 22, ay: 24 },
  tail: { w: 22, h: 24, ax: 16, ay: 18 },
};

const INKY = '#2b1d2e';      // Warm plum-brown ink identical to doll.js (never pure #000)
const WARM_LINE = '#5a3e32'; // Soft warm brown for minimal facial/whisker strokes

export function petLookKey(pet, stage = 'adult', mood = 'normal') {
  return `${pet.species}|${pet.breed}|${pet.coat ?? 0}|${pet.collar ?? 0}|${stage}${mood && mood !== 'normal' ? '|' + mood : ''}`;
}

export function petProportion(stage = 'adult') {
  if (stage === 'baby') return { scale: 0.72, headScale: 1.12 };
  if (stage === 'senior') return { scale: 0.96, headScale: 1.0 };
  return { scale: 1.0, headScale: 1.0 };
}

function breedSpec(pet, petData) {
  const breeds = petData?.breeds || [];
  const def = breeds.find(b => b.id === pet.breed) || breeds[0] || { id: 'thai_ridgeback', species: 'dog', pattern: 'ridge', tones: ['#d69c72'] };
  const idx = Math.max(0, Math.min((def.tones?.length || 1) - 1, pet.coat ?? 0));
  const base = def.tones?.[idx] || '#d69c72';
  const point = def.pointTones?.[idx] || mix(base, '#3f3444', 0.56);
  const patchA = def.patchA?.[idx] || '#e39c66';
  const patchB = def.patchB?.[idx] || '#544e5c';
  const allCollars = [...(petData?.collars || []), ...(petData?.shopCollars || [])];
  const collarId = pet.collar ?? 0;
  const collarDef = allCollars.find(c => c.id === collarId) || petData?.collars?.[collarId];
  const isGoldCollar = Boolean(collarDef?.gold || collarDef?.champion || collarDef?.id === 'gold' || collarId === 6);
  const isTartanCollar = Boolean(collarDef?.style === 'tartan' || collarDef?.id === 'tartan' || collarId === 7);
  const isBowCollar = Boolean(collarDef?.style === 'bow' || collarDef?.id === 'bow' || collarId === 8);
  const collarStyle = isGoldCollar ? 'gold' : isTartanCollar ? 'tartan' : isBowCollar ? 'bow' : 'classic';
  const collar = isGoldCollar
    ? (petData?.goldCollar?.color || '#e5b53d')
    : isTartanCollar
      ? (collarDef?.color || '#c44b3d')
      : isBowCollar
        ? (collarDef?.color || '#8cc4b6')
        : (collarDef?.color || '#c85b4c');
  const dark = mix(base, '#3c2d3e', 0.34);
  const light = mix(base, '#fff8ea', 0.52);
  return { def, base, point, patchA, patchB, collar, isGoldCollar, collarStyle, dark, light };
}

// Solid cut paper identical to doll.js: no dark outline, layers read by soft #161B33 shadow + gouache flecks + lit inner edge.
function dollCut(g, s, color, { depth = 1.3, wash = 0.85, grain = 0.45 } = {}) {
  const [x, y, w, h] = s.box, big = Math.min(w, h), k = g.getTransform().a;
  g.save();
  g.shadowColor = 'rgba(22,27,51,.44)';
  g.shadowBlur = (depth ? depth * 1.05 : 0.6) * k;
  g.shadowOffsetX = (depth ? depth * 0.3 : 0.15) * k;
  g.shadowOffsetY = (depth ? depth * 0.72 : 0.4) * k;
  g.fillStyle = color;
  g.fill(s.path);
  g.restore();

  paint(g, s, color, { depth: 0, rim: 0, wash: wash * 0.52, grain });

  if (big > 8) {
    const r = rng((w * 31 + h * 17 + x * 7 + 999) | 0);
    g.save();
    g.clip(s.path);
    g.lineCap = 'round';
    const count = Math.min(48, Math.floor((w * h) / 28));
    for (let i = 0; i < count; i++) {
      const a = x + r() * w, b = y + r() * h, L = 1.3 + r() * 2.3;
      g.globalAlpha = 0.24 + r() * 0.24;
      g.lineWidth = 0.3 + r() * 0.32;
      g.strokeStyle = mix(color, r() < 0.55 ? '#fff2d2' : '#2d2a58', 0.28);
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(a + (a / 18) * L * 0.4, b + L);
      g.stroke();
    }
    g.restore();
  }

  g.save();
  g.clip(s.path);
  g.translate(0.28, 0.42);
  g.globalAlpha = 0.52;
  g.lineWidth = 0.6;
  g.strokeStyle = mix(color, RIM, 0.58);
  g.stroke(s.path);
  g.restore();
}

// Die-cut warm cream paper sticker rim (#FFF8EE) painted strictly BEHIND outer silhouette shapes
// so interior parts stay clean and outline-free like LT paper dolls.
function dieCutRim(g, shapes, width = 3.0) {
  g.save();
  g.strokeStyle = RIM;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.shadowColor = 'rgba(22,27,51,.22)';
  g.shadowBlur = 1.6 * g.getTransform().a;
  g.shadowOffsetY = 0.8 * g.getTransform().a;
  for (const s of shapes) g.stroke(s.path);
  g.restore();
}

// ---- BODY (Chubby 3/4 Bean Standee + Stubby Paper Legs + Collar) ----
function drawBody(g, pet, stage, petData) {
  const { def, base, point, patchA, patchB, collar, collarStyle, dark, light } = breedSpec(pet, petData);
  const isCat = def.species === 'cat';
  const isCorgi = def.id === 'corgi';
  const isPoodle = def.id === 'poodle';
  const isGolden = def.id === 'golden';
  const isRidge = def.id === 'thai_ridgeback';

  // Stubby paper-cut legs (no thin sticks, no toes/claws)
  const legH = isCorgi ? 5.2 : 6.4;
  const legY = 25.5 - legH;
  const legB = round(10.5, legY, 5.2, legH, 2.6);
  const legF = round(21.2, legY + 0.4, 5.4, legH, 2.6);
  const legM = round(15.2, legY + 0.6, 5.2, legH - 0.3, 2.6);

  // Chubby bean torso tilted slightly 3/4 toward the camera
  const torso = isCorgi
    ? oval(18.5, 16.2, 11.4, 7.6)
    : isPoodle
      ? path('M9 19C6 15 8 9 14 8C18 6 24 7 27 11C30 14 29 21 24 23C18 25 11 23 9 19Z', 7, 7, 23, 17)
      : isCat
        ? oval(18.5, 15.8, 9.6, 7.8)
        : oval(18.5, 15.6, 10.2, 8.0);

  // 1. Single unified die-cut cream paper rim around outer body silhouette
  dieCutRim(g, [legB, legM, legF, torso], 3.0);

  // 2. Back stubby leg
  const pawCol = def.pattern === 'colorpoint' ? point : def.pattern === 'bicolor' ? '#fff7eb' : mix(base, '#2c2238', 0.16);
  dollCut(g, legB, pawCol, { depth: 0.7, wash: 0.5 });

  // 3. Main bean torso
  dollCut(g, torso, base, { depth: 1.4, wash: 0.85 });

  // 4. Breed-specific paper patches (clipped inside torso, zero dark outlines)
  g.save();
  g.clip(torso.path);
  if (def.pattern === 'bicolor') {
    // Corgi fluffy cream belly & front chest bib
    dollCut(g, oval(22.5, 17.5, 7.2, 6.4), '#fff8ec', { depth: 0.3, wash: 0.3 });
    dollCut(g, oval(18.5, 22.0, 10.5, 4.4), '#fff8ec', { depth: 0, wash: 0.25 });
  } else if (def.pattern === 'ridge' && isRidge) {
    // Thai Ridgeback soft paper strip along back ridge
    dollCut(g, oval(14.5, 10.5, 6.2, 2.3, -0.22), mix(base, '#4a2e24', 0.32), { depth: 0.4, wash: 0.4 });
  } else if (def.pattern === 'tabby') {
    // Soft warm tabby paper-wash stripes
    g.strokeStyle = mix(base, '#7d4424', 0.48);
    g.lineWidth = 2.0;
    g.lineCap = 'round';
    g.globalAlpha = 0.78;
    for (const [sx, sy] of [[11.5, 10.5], [15.5, 9.2], [19.8, 9.8]]) {
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx - 1.2, sy + 3.6, sx + 0.6, sy + 6.4); g.stroke();
    }
    dollCut(g, oval(22.5, 19.5, 6.2, 4.8), light, { depth: 0, wash: 0.2 });
  } else if (def.pattern === 'calico') {
    // Soft paper-cut calico patches
    dollCut(g, oval(13.0, 12.6, 5.6, 4.8, -0.25), patchA, { depth: 0.35, wash: 0.55 });
    dollCut(g, oval(22.4, 13.8, 5.0, 4.4, 0.2), patchB, { depth: 0.35, wash: 0.55 });
  } else if (def.pattern === 'colorpoint') {
    // Siamese gentle warm cream shading
    g.fillStyle = point;
    g.globalAlpha = 0.14;
    g.fill(oval(15.5, 12.0, 7.6, 4.2).path);
  } else if (isGolden) {
    // Soft fluffy cream chest ruff
    dollCut(g, oval(23.2, 16.4, 5.4, 5.8), light, { depth: 0.35, wash: 0.35 });
  } else if (isPoodle) {
    // Soft cloud puff texture
    for (const [cx, cy] of [[13.5, 13.2], [19.0, 12.2], [23.5, 14.5], [16.5, 17.5]]) {
      dollCut(g, oval(cx, cy, 3.6, 3.2), mix(base, RIM, 0.14), { depth: 0.3, wash: 0.3 });
    }
  } else {
    // Soft belly highlight
    dollCut(g, oval(21.2, 18.8, 5.8, 4.6), light, { depth: 0, wash: 0.2 });
  }
  g.restore();

  // 5. Front stubby legs (clean paper overlap)
  const fLegCol = def.pattern === 'colorpoint' ? point : def.pattern === 'bicolor' ? '#fff8ec' : base;
  dollCut(g, legM, mix(fLegCol, '#2b2238', 0.06), { depth: 0.9, wash: 0.45 });
  dollCut(g, legF, fLegCol, { depth: 1.0, wash: 0.45 });

  // 6. Collar ribbon + charm / fashion shop collar (id 7: tartan scarf, id 8: pastel paper bow)
  const colRibbon = path('M14.5 9.2 Q20.5 13.2 26.8 9.6 L26.0 13.0 Q20.5 16.4 15.2 12.6 Z', 14, 9, 13, 8);
  dollCut(g, colRibbon, collar, { depth: 0.9, wash: 0.4 });
  if (collarStyle === 'gold') {
    line(g, 'M15.8 10.6 Q20.5 13.8 25.4 10.8', '#fff5cc', 1.1, 0.88);
    dollCut(g, oval(21.8, 15.4, 2.6, 2.5), '#f5cb5c', { depth: 0.7, wash: 0.25 });
    dot(g, 21.8, 15.4, 1.15, '#c84b3e', 0.92);
    dot(g, 20.9, 14.4, 0.75, '#fffaf0', 0.96);
  } else if (collarStyle === 'tartan') {
    // id 7: ผ้าพันคอลายสก๊อต — triangular folded paper bandana draped clearly on chest below chibi chin
    const bandana = path('M14.2 12.2 Q21.2 15.8 27.6 12.4 L22.0 24.0 Q21.0 25.0 20.0 23.9 Z', 14, 12, 14, 13);
    dollCut(g, bandana, '#c44b3d', { depth: 1.15, wash: 0.45 });
    g.save();
    g.clip(bandana.path);
    line(g, 'M14.8 16.4 L27.0 16.4 M16.4 19.6 L25.4 19.6 M18.4 22.4 L23.6 22.4', '#f8ebd0', 1.2, 0.9);
    line(g, 'M18.2 12.4 L19.4 24.6 M23.4 12.4 L22.4 24.6', '#2b425c', 1.35, 0.85);
    line(g, 'M20.9 13.0 L20.9 24.6', '#e8c066', 0.8, 0.88);
    g.restore();
    line(g, 'M15.0 13.2 L21.0 23.2 L26.8 13.2', '#fff8ee', 0.75, 0.75);
  } else if (collarStyle === 'bow') {
    // id 8: โบว์กระดาษพาสเทล — layered 2-piece origami peach bow on soft mint ribbon, clearly visible on chest
    line(g, 'M15.6 11.4 Q20.8 14.6 25.8 11.6', '#fff8ee', 0.9, 0.8);
    const tailL = path('M20.4 18.0 L17.4 23.6 L19.8 22.8 L21.2 19.0 Z', 17, 17, 5, 7);
    const tailR = path('M22.2 18.0 L25.2 23.6 L22.8 22.8 L21.4 19.0 Z', 21, 17, 5, 7);
    dollCut(g, tailL, '#e89896', { depth: 0.8, wash: 0.35 });
    dollCut(g, tailR, '#df8f8e', { depth: 0.8, wash: 0.35 });
    const wingL = path('M21.0 17.6 C17.2 14.4 13.8 15.6 14.2 18.6 C14.6 21.4 18.0 21.6 21.0 18.4 Z', 14, 14, 8, 8);
    const wingR = path('M21.8 17.6 C25.6 14.4 29.0 15.6 28.6 18.6 C28.2 21.4 24.8 21.6 21.8 18.4 Z', 21, 14, 8, 8);
    dollCut(g, wingL, '#f4aea9', { depth: 1.1, wash: 0.35 });
    dollCut(g, wingR, '#eba09b', { depth: 1.1, wash: 0.35 });
    dollCut(g, oval(21.4, 18.1, 2.5, 2.2), '#f8d89c', { depth: 1.0, wash: 0.25 });
    dot(g, 20.8, 17.4, 0.75, '#fffaf0', 0.96);
    dot(g, 16.8, 17.6, 0.7, '#fff8ee', 0.88);
    dot(g, 26.0, 17.6, 0.7, '#fff8ee', 0.88);
  } else {
    dollCut(g, oval(21.8, 15.2, 2.2, 2.1), '#f2c864', { depth: 0.6, wash: 0.2 });
    dot(g, 21.2, 14.6, 0.65, '#fffaf0', 0.92);
  }
}

// ---- HEAD (Big Chibi LT Head ~55-60% of body, LT Face Language, Happy ^ ^ Eyes Support) ----
function drawHead(g, pet, stage, petData, { mood = 'normal' } = {}) {
  const { def, base, point, patchA, patchB, dark, light } = breedSpec(pet, petData);
  const isCat = def.species === 'cat';
  const isCorgi = def.id === 'corgi';
  const isGolden = def.id === 'golden';
  const isPoodle = def.id === 'poodle';
  const isFold = def.id === 'scottish_fold';
  const isRidge = def.id === 'thai_ridgeback';
  const isSenior = stage === 'senior';

  const earColL = def.pattern === 'colorpoint' ? point : def.pattern === 'calico' ? patchA : isGolden ? mix(base, '#6e4a32', 0.22) : base;
  const earColR = def.pattern === 'colorpoint' ? point : def.pattern === 'calico' ? patchB : earColL;

  // Big soft chubby LT head shape (wider cheeks, round chin)
  const headShape = isFold
    ? oval(22, 21.2, 12.6, 10.6)
    : isCat
      ? oval(22, 21.0, 12.0, 10.2)
      : isPoodle
        ? oval(22, 21.0, 11.4, 10.2)
        : oval(22, 20.8, 11.8, 10.0);

  // Build ear shapes first so we can stroke a single unified die-cut cream rim behind head + ears
  const rimShapes = [headShape];
  let earL, earR, innerL, innerR, crown;

  if (isCorgi) {
    earL = path('M11.5 16.5 C8.5 7.5 12.2 3.0 16.5 6.0 C19.0 7.8 18.8 12.5 17.5 15.0 Z', 8, 3, 12, 14);
    earR = path('M32.5 16.5 C35.5 7.5 31.8 3.0 27.5 6.0 C25.0 7.8 25.2 12.5 26.5 15.0 Z', 25, 3, 12, 14);
    innerL = oval(13.8, 10.5, 2.3, 3.8, -0.22);
    innerR = oval(30.2, 10.5, 2.3, 3.8, 0.22);
    rimShapes.push(earL, earR);
  } else if (isRidge) {
    earL = path('M11.5 16.0 L10.2 4.8 Q15.0 6.5 18.0 13.5 Z', 10, 4, 9, 13);
    earR = path('M32.5 16.0 L33.8 4.8 Q29.0 6.5 26.0 13.5 Z', 25, 4, 9, 13);
    innerL = path('M12.2 14.5 L11.8 8.0 L16.2 13.2 Z', 11, 8, 5, 7);
    innerR = path('M31.8 14.5 L32.2 8.0 L27.8 13.2 Z', 27, 8, 5, 7);
    rimShapes.push(earL, earR);
  } else if (isGolden) {
    earL = path('M12.6 15.2 C8.0 17.5 6.8 25.5 10.6 28.2 C13.5 29.8 15.6 25.5 15.0 19.5 Z', 7, 15, 9, 15);
    earR = path('M31.4 15.2 C36.0 17.5 37.2 25.5 33.4 28.2 C30.5 29.8 28.4 25.5 29.0 19.5 Z', 28, 15, 9, 15);
    rimShapes.push(earL, earR);
  } else if (isPoodle) {
    crown = oval(22, 11.2, 8.2, 5.2);
    earL = oval(10.6, 21.5, 4.6, 6.4, 0.14);
    earR = oval(33.4, 21.5, 4.6, 6.4, -0.14);
    rimShapes.push(crown, earL, earR);
  } else if (isFold) {
    earL = path('M10.4 16.2 C11.2 11.2 16.2 10.8 18.4 14.4 C15.2 16.8 12.2 17.4 10.4 16.2 Z', 10, 11, 9, 7);
    earR = path('M33.6 16.2 C32.8 11.2 27.8 10.8 25.6 14.4 C28.8 16.8 31.8 17.4 33.6 16.2 Z', 25, 11, 9, 7);
    rimShapes.push(earL, earR);
  } else {
    // Cats: cute rounded-tip paper triangles
    const topY = def.id === 'siamese' ? 5.2 : 6.8;
    earL = path(`M11.2 17.0 Q10.6 ${topY} 14.4 ${topY + 1.2} Q17.6 ${topY + 3.2} 18.6 13.8 Z`, 10, 5, 9, 13);
    earR = path(`M32.8 17.0 Q33.4 ${topY} 29.6 ${topY + 1.2} Q26.4 ${topY + 3.2} 25.4 13.8 Z`, 25, 5, 9, 13);
    innerL = path(`M12.6 15.6 Q12.6 ${topY + 3.2} 14.8 ${topY + 3.8} L16.8 13.8 Z`, 12, 8, 5, 8);
    innerR = path(`M31.4 15.6 Q31.4 ${topY + 3.2} 29.2 ${topY + 3.8} L27.2 13.8 Z`, 27, 8, 5, 8);
    rimShapes.push(earL, earR);
  }

  // 1. Unified die-cut cream paper rim behind entire head silhouette
  dieCutRim(g, rimShapes, 3.2);

  // 2. Back-layered upright ears
  const frontEars = isGolden || isPoodle || isFold;
  if (!frontEars) {
    dollCut(g, earL, earColL, { depth: 1.0 });
    dollCut(g, earR, earColR, { depth: 1.0 });
    if (innerL) { g.fillStyle = '#f0b8b2'; g.globalAlpha = 0.78; g.fill(innerL.path); g.fill(innerR.path); g.globalAlpha = 1; }
  }

  // 3. Main head paper shape
  dollCut(g, headShape, base, { depth: 1.5, wash: 0.8 });

  // 4. Breed-specific head markings (soft paper cutouts clipped inside head)
  g.save();
  g.clip(headShape.path);
  if (def.pattern === 'colorpoint') {
    dollCut(g, oval(23.2, 22.6, 7.6, 5.8), point, { depth: 0.3, wash: 0.45 });
  } else if (def.pattern === 'calico') {
    dollCut(g, oval(14.0, 14.8, 6.8, 5.8, -0.2), patchA, { depth: 0.3, wash: 0.55 });
    dollCut(g, oval(30.2, 14.6, 6.4, 5.6, 0.2), patchB, { depth: 0.3, wash: 0.55 });
  } else if (def.pattern === 'tabby') {
    // Soft forehead M & gentle cheek paper marks (warm brown, not harsh black)
    const stCol = mix(base, '#7d4424', 0.52);
    line(g, 'M18.6 13.8 L20.4 16.0 L22.2 13.8 L24.0 16.0 L25.8 13.8', stCol, 1.35, 0.82);
    line(g, 'M11.6 19.6 L14.4 20.2 M32.8 19.6 L30.0 20.2', stCol, 1.15, 0.55);
  } else if (def.pattern === 'bicolor') {
    // Corgi white blaze & soft lower muzzle
    dollCut(g, oval(22.6, 25.8, 8.6, 5.6), '#fff8ec', { depth: 0, wash: 0.25 });
    dollCut(g, round(20.6, 11.2, 3.4, 10.5, 1.7), '#fff8ec', { depth: 0, wash: 0.25 });
  }
  g.restore();

  // 5. Front-layered ears & poodle cloud crown
  if (isPoodle) {
    dollCut(g, crown, mix(base, RIM, 0.14), { depth: 1.0, wash: 0.5 });
    dollCut(g, earL, base, { depth: 1.1, wash: 0.65 });
    dollCut(g, earR, base, { depth: 1.1, wash: 0.65 });
  } else if (isGolden) {
    dollCut(g, earL, earColL, { depth: 1.2, wash: 0.7 });
    dollCut(g, earR, earColR, { depth: 1.2, wash: 0.7 });
  } else if (isFold) {
    dollCut(g, earL, mix(base, '#4a3d4c', 0.18), { depth: 1.0, wash: 0.55 });
    dollCut(g, earR, mix(base, '#4a3d4c', 0.18), { depth: 1.0, wash: 0.55 });
  }

  // 6. Soft muzzle pad (warm silver-cream on senior 20+ days)
  if (isSenior || !isCat || def.pattern !== 'colorpoint') {
    const muzCol = isSenior
      ? '#ece8e0'
      : def.pattern === 'bicolor'
        ? '#fff8ec'
        : mix(base, '#fff8ec', 0.42);
    dollCut(g, oval(23.0, 24.4, isCat ? 4.8 : 5.4, isCat ? 3.2 : 3.6), muzCol, { depth: 0.35, wash: 0.2 });
  }

  // 7. LT Face Language — Blush Cheeks (two soft peach-pink paper discs on EVERY pet!)
  const blushCol = mix(base, '#e8665c', 0.52);
  dot(g, 14.2, 23.8, 2.5, blushCol, 0.62, 1.9);
  dot(g, 31.0, 23.8, 2.5, blushCol, 0.62, 1.9);

  // 8. Senior silver eyebrow tufts (20+ days)
  if (isSenior) {
    line(g, 'M15.4 17.6 Q17.6 16.4 19.6 17.5', '#f2efe8', 1.7, 0.92);
    line(g, 'M25.4 17.5 Q27.6 16.4 29.6 17.6', '#f2efe8', 1.7, 0.92);
  }

  // 9. LT Eyes — warm plum-brown #2b1d2e (never #000) + big crisp #fffaf0 glint, OR happy ^ ^ arc
  const exL = 17.6, exR = 27.6, ey = 20.8;
  if (mood === 'happy') {
    line(g, `M${exL - 2.4} ${ey + 0.8} Q${exL} ${ey - 2.4} ${exL + 2.4} ${ey + 0.8}`, INKY, 1.55, 0.95);
    line(g, `M${exR - 2.4} ${ey + 0.8} Q${exR} ${ey - 2.4} ${exR + 2.4} ${ey + 0.8}`, INKY, 1.55, 0.95);
  } else {
    const isSiamese = def.id === 'siamese';
    const eyeRx = stage === 'baby' ? 2.15 : 1.85;
    const eyeRy = stage === 'baby' ? 2.35 : 2.10;
    for (const ex of [exL, exR]) {
      dot(g, ex, ey, eyeRx, isSiamese ? mix('#4f84ba', INKY, 0.42) : INKY, 1, eyeRy);
      if (isSiamese) {
        dot(g, ex, ey + 0.15, eyeRx * 0.78, '#5f96cc', 1, eyeRy * 0.78);
        dot(g, ex, ey, eyeRx * 0.45, INKY, 1, eyeRy * 0.48);
      }
      // Large warm-white eye sparkle identical to LT dolls
      dot(g, ex + eyeRx * 0.34, ey - eyeRy * 0.38, Math.max(0.62, eyeRx * 0.38), '#fffaf0', 0.98);
    }
  }

  // 10. Minimalist Nose & Soft Smile (warm brown / dusty rose, zero whisker dots/freckles)
  const noseCol = isCat && def.id !== 'siamese' ? '#d48d88' : '#6b4a3e';
  dot(g, 22.8, 23.2, isCat ? 1.35 : 1.65, noseCol, 0.96, isCat ? 1.05 : 1.25);
  line(g, 'M21.0 25.0 Q22.8 26.5 24.6 25.0', WARM_LINE, 1.1, 0.82);

  // Cats: only 2 short delicate light-brown whiskers per side
  if (isCat) {
    line(g, 'M10.4 22.6 L13.4 23.0 M10.8 24.8 L13.6 24.5', WARM_LINE, 0.75, 0.38);
    line(g, 'M32.0 23.0 L35.0 22.6 M31.8 24.5 L34.6 24.8', WARM_LINE, 0.75, 0.38);
  }
}

// ---- TAIL (Plump Paper-Cut Tail Peeking Behind Bean Torso) ----
function drawTail(g, pet, stage, petData) {
  const { def, base, point, patchA, dark, light } = breedSpec(pet, petData);
  const tailCol = def.pattern === 'colorpoint' ? point : def.pattern === 'calico' ? patchA : base;

  let shape;
  if (def.id === 'corgi') {
    shape = oval(14.5, 16.0, 4.2, 3.6);
    dieCutRim(g, [shape], 2.8);
    dollCut(g, shape, '#fff8ec', { depth: 0.9, wash: 0.4 });
  } else if (def.id === 'poodle') {
    const pom = oval(9.8, 8.2, 4.6, 4.4);
    const stem = path('M16 17 Q12 13 10.5 9.5', 10, 9, 7, 9);
    g.save(); g.strokeStyle = RIM; g.lineWidth = 6.2; g.lineCap = 'round'; g.stroke(stem.path); g.restore();
    dieCutRim(g, [pom], 2.8);
    line(g, stem.path, base, 3.2, 1);
    dollCut(g, pom, mix(base, RIM, 0.14), { depth: 1.0, wash: 0.5 });
  } else if (def.species === 'cat') {
    shape = path('M16.5 18.0 C10.5 17.5 5.2 11.8 7.6 5.2 C9.4 2.8 12.6 4.4 11.8 7.4 C11.0 11.2 13.6 14.0 17.5 15.2 Z', 6, 3, 12, 16);
    dieCutRim(g, [shape], 2.8);
    dollCut(g, shape, tailCol, { depth: 1.0, wash: 0.7 });
    if (def.pattern === 'tabby') {
      g.save(); g.clip(shape.path);
      line(g, 'M7.5 7.5 L11.5 8.5 M8.8 11.5 L13.0 12.5', mix(base, '#7d4424', 0.52), 1.5, 0.8);
      g.restore();
    }
  } else if (def.id === 'golden') {
    shape = path('M17.2 18.0 C9.6 17.6 4.8 12.4 6.2 6.4 C9.4 7.4 13.2 10.2 17.5 14.2 Z', 5, 6, 13, 13);
    dieCutRim(g, [shape], 2.8);
    dollCut(g, shape, light, { depth: 1.0, wash: 0.65 });
  } else {
    // Thai ridgeback curved sickle tail
    shape = path('M17.2 18.0 C10.8 16.4 6.8 11.4 8.8 5.4 C11.0 5.4 12.2 9.4 17.5 15.0 Z', 7, 5, 11, 14);
    dieCutRim(g, [shape], 2.8);
    dollCut(g, shape, mix(base, dark, 0.25), { depth: 1.0, wash: 0.65 });
  }
}

export function bakePetPart(part, pet, stage, petData, opt = {}) {
  const q = PET_PARTS[part] || PET_PARTS.body;
  return bakeCanvas(q.w, q.h, g => {
    if (part === 'body') drawBody(g, pet, stage, petData);
    else if (part === 'head') drawHead(g, pet, stage, petData, opt);
    else if (part === 'tail') drawTail(g, pet, stage, petData);
  }, 2);
}

// Direct 2D canvas draw for Art Sheet (1:1 scale matching PixiJS scene) and HUD portraits.
export function drawPetFull(g, pet, stage = 'adult', petData = null, { mood = 'normal', shadow = true, scale = 1 } = {}) {
  const { scale: stScale, headScale } = petProportion(stage);
  g.save();
  g.scale(stScale * scale, stScale * scale);
  if (shadow) {
    g.fillStyle = 'rgba(22,27,51,0.24)';
    g.beginPath(); g.ellipse(0, 1.5, 13.5, 4.8, 0, 0, Math.PI * 2); g.fill();
  }
  // Exact same part anchors as createPetRig in core/fx/pet-rig.js
  g.save(); g.translate(-8.5 - PET_PARTS.tail.ax, -9.5 - PET_PARTS.tail.ay); drawTail(g, pet, stage, petData); g.restore();
  g.save(); g.translate(-PET_PARTS.body.ax, -PET_PARTS.body.ay); drawBody(g, pet, stage, petData); g.restore();
  g.save();
  g.translate(2.2, -16.5);
  g.scale(headScale, headScale);
  g.translate(-PET_PARTS.head.ax, -PET_PARTS.head.ay);
  drawHead(g, pet, stage, petData, { mood });
  g.restore();
  g.restore();
}

// HUD button, Bottom Sheet header, and Adoption preview portrait (matches LT flower portraits).
export function drawPetPortrait(canvasEl, pet, stage = 'adult', petData = null, { fullBody = false, mood = 'normal' } = {}) {
  if (!canvasEl || !pet) return;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const w = canvasEl.clientWidth || (fullBody ? 96 : 40);
  const h = canvasEl.clientHeight || (fullBody ? 76 : 40);
  canvasEl.width = Math.round(w * dpr);
  canvasEl.height = Math.round(h * dpr);
  const g = canvasEl.getContext('2d');
  if (!g) return;
  g.save();
  g.scale(dpr, dpr);
  g.clearRect(0, 0, w, h);

  if (fullBody) {
    const sc = Math.min(w / 46, h / 46);
    g.translate(w * 0.50, h * 0.86);
    drawPetFull(g, pet, stage, petData, { mood, shadow: true, scale: sc });
  } else {
    // Tight, warm head portrait matching LT flower avatar framing
    const sc = Math.min(w / 34, h / 34);
    g.translate(w * 0.5 - 22.0 * sc, h * 0.54 - 20.5 * sc);
    g.scale(sc, sc);
    drawHead(g, pet, stage, petData, { mood });
  }
  g.restore();
}
