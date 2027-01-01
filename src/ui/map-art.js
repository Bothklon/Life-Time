// Organic 12-Lot Multi-Size Watercolor Paper-Cut Neighborhood Map Art (v0.8.13)
// Pure layered SVG (no heavy SVG filters) for crisp mobile Safari/Chrome performance.

const PARCEL_UNDERLAYS = [
  // x, y in 560x300 viewBox space, plus proportional w, h & driveway stub direction
  { id: 'lot_nook',       x: 73,  y: 63,  w: 54, h: 46, r: 9,  drive: [73, 86, 76, 102] },
  { id: 'lot_studio',     x: 106, y: 159, w: 68, h: 56, r: 10, drive: [106, 131, 106, 105] },
  { id: 'lot_npc_couple', x: 73,  y: 252, w: 68, h: 54, r: 10, drive: [73, 225, 70, 206] },
  { id: 'lot_terrace',    x: 196, y: 54,  w: 84, h: 48, r: 10, drive: [196, 78, 198, 96] },
  { id: 'lot_empty',      x: 224, y: 153, w: 68, h: 56, r: 10, drive: [224, 125, 222, 100] },
  { id: 'lot_lane',       x: 185, y: 252, w: 60, h: 66, r: 10, drive: [185, 219, 186, 203] },
  { id: 'lot_cozy',       x: 325, y: 66,  w: 68, h: 54, r: 10, drive: [325, 93, 326, 108] },
  { id: 'lot_starter',    x: 342, y: 165, w: 68, h: 56, r: 10, drive: [342, 137, 344, 106] },
  { id: 'lot_npc_family', x: 308, y: 255, w: 82, h: 50, r: 10, drive: [308, 230, 310, 206] },
  { id: 'lot_mega',       x: 454, y: 60,  w: 90, h: 62, r: 12, drive: [454, 91, 452, 107] },
  { id: 'lot_npc_manor',  x: 482, y: 162, w: 90, h: 64, r: 12, drive: [437, 162, 424, 158] },
  { id: 'lot_villa',      x: 442, y: 255, w: 88, h: 60, r: 12, drive: [442, 225, 444, 204] },
];

function treeCluster(cx, cy, s = 1, tint = 0) {
  const dark = tint ? '#5d8b60' : '#65945d';
  const mid  = tint ? '#77a876' : '#7fae6d';
  const lit  = tint ? '#9bc38f' : '#a2c683';
  const r1 = (9.5 * s).toFixed(1), r2 = (7.2 * s).toFixed(1), r3 = (6.0 * s).toFixed(1);
  return `<g>
    <ellipse cx="${(cx + 2 * s).toFixed(1)}" cy="${(cy + 3.5 * s).toFixed(1)}" rx="${(11.5 * s).toFixed(1)}" ry="${(7.5 * s).toFixed(1)}" fill="#161b3324"/>
    <circle cx="${(cx - 4.5 * s).toFixed(1)}" cy="${(cy + 1 * s).toFixed(1)}" r="${r2}" fill="${dark}" stroke="#fff8ee" stroke-width="1"/>
    <circle cx="${(cx + 5 * s).toFixed(1)}" cy="${(cy + 1.5 * s).toFixed(1)}" r="${r3}" fill="${mid}" stroke="#fff8ee" stroke-width="0.9"/>
    <circle cx="${cx.toFixed(1)}" cy="${(cy - 2.5 * s).toFixed(1)}" r="${r1}" fill="${mid}" stroke="#fff8ee" stroke-width="1.1"/>
    <circle cx="${(cx - 2 * s).toFixed(1)}" cy="${(cy - 4.5 * s).toFixed(1)}" r="${(4.4 * s).toFixed(1)}" fill="${lit}" opacity="0.85"/>
  </g>`;
}

export function neighborhoodBgSvg(zones = []) {
  const parcels = PARCEL_UNDERLAYS.map(p => {
    const lx = (p.x - p.w / 2).toFixed(1);
    const ly = (p.y - p.h / 2).toFixed(1);
    const [dx1, dy1, dx2, dy2] = p.drive;
    return `<g>
      <line x1="${dx1}" y1="${dy1}" x2="${dx2}" y2="${dy2}" stroke="#e7d7b8" stroke-width="7" stroke-linecap="round"/>
      <rect x="${(Number(lx) + 1.5).toFixed(1)}" y="${(Number(ly) + 2.5).toFixed(1)}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="#161b3316"/>
      <rect x="${lx}" y="${ly}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="#e6eed4" fill-opacity="0.72" stroke="#8f7e62" stroke-opacity="0.45" stroke-width="1.1" stroke-dasharray="4 3"/>
    </g>`;
  }).join('');

  // Organic asymmetric tree pockets (avoiding all 12 lot pins & roads)
  const trees = [
    treeCluster(132, 40, 0.88, 0),
    treeCluster(148, 49, 0.62, 1),
    treeCluster(262, 42, 0.84, 1),
    treeCluster(386, 42, 0.88, 0),
    treeCluster(528, 34, 0.86, 1),
    treeCluster(534, 86, 0.72, 0),
    treeCluster(164, 154, 0.86, 1),
    treeCluster(134, 248, 0.78, 0),
    treeCluster(246, 266, 0.88, 1),
    treeCluster(374, 268, 0.92, 0),
    treeCluster(526, 256, 0.96, 1),
    treeCluster(512, 274, 0.68, 0),
    treeCluster(36, 168, 0.74, 1),
  ].join('');

  // Delicate wildflower & meadow accent dots
  const blooms = [
    [136, 76, '#f6d98a'], [152, 82, '#fff8ee'], [258, 72, '#f2b7a2'],
    [388, 76, '#fff8ee'], [396, 84, '#f6d98a'], [162, 184, '#fff8ee'],
    [248, 232, '#f6d98a'], [372, 232, '#f2b7a2'], [518, 114, '#fff8ee'],
    [532, 224, '#f6d98a'], [44, 190, '#fff8ee'], [304, 178, '#f6d98a'],
  ].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${c}" opacity="0.9"/>`).join('');

  // Main winding roads (shared paths for drop shadow, cream surface, and dashed paper centerline)
  const roadMain =
    'M 38,108 C 96,102 152,92 214,96 C 254,99 276,116 280,150 ' +
    'M 280,150 C 306,112 358,96 415,104 C 464,110 510,104 566,98 ' +
    'M 280,150 C 272,184 248,203 194,203 C 140,203 98,205 64,205 ' +
    'M 276,192 C 318,208 372,208 402,176 ' +
    'M 415,104 C 417,122 417,138 415,155 ' +
    'M 415,155 C 446,194 484,206 566,202';

  const roadDash =
    'M 48,107 C 98,102 152,92 214,96 C 250,98 268,112 276,134 ' +
    'M 294,134 C 318,106 364,96 415,104 C 464,110 510,104 554,99 ' +
    'M 268,176 C 252,196 230,203 194,203 C 144,203 106,205 78,205 ' +
    'M 294,199 C 330,207 368,206 392,186 ' +
    'M 434,178 C 460,199 494,205 554,202';

  return `<svg class="nmap-bg" viewBox="0 0 560 300" preserveAspectRatio="none" aria-hidden="true">
    <!-- Layered watercolor meadow base (3 organic zones, zero heavy filters) -->
    <rect width="560" height="300" fill="#cad9b5"/>
    <path d="M0,0 H258 C236,84 252,196 226,300 H0 Z" fill="#c3d7ae" opacity="0.72"/>
    <ellipse cx="305" cy="148" rx="124" ry="118" fill="#dbe6c6" opacity="0.72"/>
    <path d="M396,0 H560 V300 H384 C394,226 378,102 396,0 Z" fill="#d1dfd2" opacity="0.82"/>
    <ellipse cx="424" cy="155" rx="74" ry="62" fill="#e2e9d6" opacity="0.78"/>
    <path d="M62,26 C140,8 228,16 322,22 C416,28 492,14 554,32" fill="none" stroke="#fff8ee" stroke-width="1.2" opacity="0.45"/>

    <!-- Subtle paper-cut parcel footprints under all 12 lots (visualizes S / M / M+ / L sizes) -->
    ${parcels}

    <!-- Meandering watercolor canal on west bank -->
    <path d="M-8,-6 L36,-6 C52,44 38,84 30,112 C22,142 44,186 38,228 C34,258 22,282 14,306 L-8,306 Z" fill="#161b3322" transform="translate(3,2)"/>
    <path d="M-8,-6 L35,-6 C50,44 36,84 28,112 C20,142 42,186 36,228 C32,258 20,282 12,306 L-8,306 Z" fill="#8bc9d4" stroke="#fff8ee" stroke-width="2.6"/>
    <path d="M-8,-6 L29,-6 C43,44 30,84 22,112 C14,142 36,186 30,228 C26,258 14,282 6,306 L-8,306 Z" fill="#63aebf"/>
    <path d="M12,18 C22,52 16,78 12,96 M14,132 C12,162 26,192 22,224 M18,248 C14,268 8,284 4,296" fill="none" stroke="#bcebf4" stroke-width="2.1" stroke-linecap="round" opacity="0.78"/>
    <path d="M6,44 C12,58 10,72 8,82 M20,154 C24,172 28,188 26,204" fill="none" stroke="#fff8ee" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>

    <!-- Winding paper-cut neighborhood roads (shadow -> sandstone paper -> warm rim -> dashes) -->
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${roadMain}" stroke="#161b3326" stroke-width="20" transform="translate(0,2.5)"/>
      <path d="${roadMain}" stroke="#fff8ee" stroke-width="19.5"/>
      <path d="${roadMain}" stroke="#efe0c2" stroke-width="16.5"/>
      <path d="${roadDash}" stroke="#fff8ee" stroke-width="1.7" stroke-dasharray="5 6" opacity="0.88"/>
    </g>

    <!-- Riverside cul-de-sac turnaround (cul-de-sac) -->
    <g>
      <circle cx="63" cy="205" r="16.5" fill="#161b3324" transform="translate(0,2.5)"/>
      <circle cx="63" cy="205" r="16.5" fill="#efe0c2" stroke="#fff8ee" stroke-width="2"/>
      <circle cx="63" cy="205" r="6.5" fill="#89b578" stroke="#fff8ee" stroke-width="1.2"/>
      <circle cx="61.5" cy="203.5" r="2.2" fill="#f6d98a"/>
    </g>

    <!-- Wooden footbridge crossing the canal at y=110 -->
    <g transform="translate(3,96) rotate(-5 22 12)">
      <rect x="2" y="4" width="42" height="19" rx="3" fill="#161b332c" transform="translate(1,3)"/>
      <rect x="2" y="3" width="42" height="19" rx="3" fill="#c79563" stroke="#fff8ee" stroke-width="1.4"/>
      <path d="M9,4 V21 M16,4 V21 M23,4 V21 M30,4 V21 M37,4 V21" stroke="#7d5334" stroke-width="1.2" opacity="0.65"/>
      <rect x="1" y="1" width="44" height="3.2" rx="1.5" fill="#9c6b42" stroke="#fff8ee" stroke-width="0.9"/>
      <rect x="1" y="20" width="44" height="3.2" rx="1.5" fill="#9c6b42" stroke="#fff8ee" stroke-width="0.9"/>
    </g>

    <!-- Central tree roundabout at (280, 150) -->
    <g>
      <circle cx="280" cy="152.5" r="22" fill="#161b3324"/>
      <circle cx="280" cy="150" r="22" fill="#efe0c2" stroke="#fff8ee" stroke-width="2.2"/>
      <circle cx="280" cy="150" r="12.5" fill="#8cb679" stroke="#fff8ee" stroke-width="1.4"/>
      ${treeCluster(280, 149, 0.72, 0)}
    </g>

    <!-- East fountain plaza roundabout at (415, 155) -->
    <g>
      <circle cx="415" cy="158" r="27" fill="#161b3326"/>
      <circle cx="415" cy="155" r="27" fill="#eadbc0" stroke="#fff8ee" stroke-width="2.4"/>
      <circle cx="415" cy="155" r="21" fill="none" stroke="#c7b696" stroke-width="1.1" stroke-dasharray="3 4"/>
      <circle cx="415" cy="155" r="14" fill="#5fb4c8" stroke="#fff8ee" stroke-width="2"/>
      <circle cx="415" cy="155" r="8.5" fill="#8cd2e2" opacity="0.72"/>
      <circle cx="415" cy="155" r="4.2" fill="#efe6d2" stroke="#fff8ee" stroke-width="1.1"/>
      <circle cx="415" cy="155" r="1.8" fill="#ffffff"/>
      <circle cx="410" cy="151" r="1.2" fill="#e6fbff"/>
      <circle cx="420" cy="152" r="1.2" fill="#e6fbff"/>
      <circle cx="416" cy="161" r="1.2" fill="#e6fbff"/>
    </g>

    <!-- Asymmetric watercolor tree clusters & meadow wildflowers -->
    ${trees}
    ${blooms}

    <!-- Subtle storybook zone labels tucked cleanly into open top meadow pockets -->
    <g fill="#455b46" opacity="0.78" font-size="14" font-weight="700" font-family="IBM Plex Sans Thai Looped, sans-serif" style="line-height:1.45">
      ${zones.map(z => `<text x="${z.x}" y="${z.y}">${z.name}</text>`).join('')}
    </g>
  </svg>`;
}

// ---- v0.9.2 Paw Town ("เมืองอุ้งเท้า") Multi-Town Map Art (pure SVG, 0 extra VRAM) ----
const PAW_PARCEL_UNDERLAYS = [
  // 4 residential lots (warm cream/green dashed footprints)
  { id: 'lot_paw_garden', x: 101, y: 66,  w: 64, h: 52, r: 10, drive: [101, 92, 108, 114] },
  { id: 'lot_paw_meadow', x: 258, y: 60,  w: 76, h: 54, r: 10, drive: [258, 87, 268, 108] },
  { id: 'lot_paw_lane',   x: 146, y: 246, w: 76, h: 56, r: 10, drive: [146, 218, 154, 198] },
  { id: 'lot_paw_manor',  x: 426, y: 246, w: 92, h: 62, r: 12, drive: [426, 215, 420, 196] },
];

const PAW_COMM_UNDERLAYS = [
  // 3 community lots (warm gold-sandstone plaza pads)
  { id: 'pet_shop',  x: 134, y: 159, w: 78, h: 54, r: 12 },
  { id: 'paw_plaza', x: 280, y: 150, w: 86, h: 64, r: 28 },
  { id: 'paw_park',  x: 420, y: 156, w: 88, h: 62, r: 16 },
];

function pawTreeCluster(cx, cy, s = 1, tint = 0) {
  const dark = tint ? '#6b9459' : '#769e5d';
  const mid  = tint ? '#8ab26c' : '#95ba74';
  const lit  = tint ? '#bad18a' : '#c6da96';
  const r1 = (9.5 * s).toFixed(1), r2 = (7.0 * s).toFixed(1), r3 = (5.8 * s).toFixed(1);
  return `<g>
    <ellipse cx="${(cx + 2 * s).toFixed(1)}" cy="${(cy + 3.5 * s).toFixed(1)}" rx="${(11.5 * s).toFixed(1)}" ry="${(7.2 * s).toFixed(1)}" fill="#161b3322"/>
    <circle cx="${(cx - 4.5 * s).toFixed(1)}" cy="${(cy + 1 * s).toFixed(1)}" r="${r2}" fill="${dark}" stroke="#fff8ee" stroke-width="1"/>
    <circle cx="${(cx + 5 * s).toFixed(1)}" cy="${(cy + 1.5 * s).toFixed(1)}" r="${r3}" fill="${mid}" stroke="#fff8ee" stroke-width="0.9"/>
    <circle cx="${cx.toFixed(1)}" cy="${(cy - 2.5 * s).toFixed(1)}" r="${r1}" fill="${mid}" stroke="#fff8ee" stroke-width="1.1"/>
    <circle cx="${(cx - 2 * s).toFixed(1)}" cy="${(cy - 4.5 * s).toFixed(1)}" r="${(4.3 * s).toFixed(1)}" fill="${lit}" opacity="0.88"/>
  </g>`;
}

function pawSignpost(x, y, scale = 1) {
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="1.5" cy="12" rx="6.5" ry="2.8" fill="#161b3324"/>
    <rect x="-1.6" y="-2" width="3.2" height="14" rx="1.2" fill="#8b5a3c" stroke="#fff8ee" stroke-width="0.8"/>
    <circle cx="0" cy="-6.5" r="7.5" fill="#fff5e0" stroke="#d99b26" stroke-width="1.6"/>
    <ellipse cx="0" cy="-4.8" rx="3.1" ry="2.3" fill="#c97b58"/>
    <circle cx="-3.3" cy="-8.2" r="1.3" fill="#c97b58"/>
    <circle cx="-1.1" cy="-9.6" r="1.3" fill="#c97b58"/>
    <circle cx="1.3" cy="-9.6" r="1.3" fill="#c97b58"/>
    <circle cx="3.4" cy="-8.2" r="1.3" fill="#c97b58"/>
  </g>`;
}

export function pawTownBgSvg(zones = []) {
  const defaultZones = zones.length ? zones : [
    { name: 'ซอยสวนสี่ขา', x: 18, y: 20 },
    { name: 'ลานตลาดอุ้งเท้า', x: 324, y: 20 },
    { name: 'ทุ่งอุ้งเท้า', x: 470, y: 20 },
  ];

  const parcels = PAW_PARCEL_UNDERLAYS.map(p => {
    const lx = (p.x - p.w / 2).toFixed(1);
    const ly = (p.y - p.h / 2).toFixed(1);
    const [dx1, dy1, dx2, dy2] = p.drive;
    return `<g>
      <line x1="${dx1}" y1="${dy1}" x2="${dx2}" y2="${dy2}" stroke="#d9a082" stroke-width="7.5" stroke-linecap="round"/>
      <line x1="${dx1}" y1="${dy1}" x2="${dx2}" y2="${dy2}" stroke="#f5e6cc" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.7"/>
      <rect x="${(Number(lx) + 1.5).toFixed(1)}" y="${(Number(ly) + 2.5).toFixed(1)}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="#161b3316"/>
      <rect x="${lx}" y="${ly}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="#eef1d6" fill-opacity="0.78" stroke="#9b7b5c" stroke-opacity="0.48" stroke-width="1.15" stroke-dasharray="4 3"/>
    </g>`;
  }).join('');

  const commPads = PAW_COMM_UNDERLAYS.map(p => {
    const lx = (p.x - p.w / 2).toFixed(1);
    const ly = (p.y - p.h / 2).toFixed(1);
    const fill = p.id === 'paw_park' ? '#cbe0b4' : '#f4e3c1';
    const stroke = p.id === 'paw_park' ? '#7aa46b' : '#d99b26';
    return `<g>
      <rect x="${(Number(lx) + 1.5).toFixed(1)}" y="${(Number(ly) + 2.5).toFixed(1)}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="#161b331a"/>
      <rect x="${lx}" y="${ly}" width="${p.w}" height="${p.h}" rx="${p.r}" fill="${fill}" fill-opacity="0.86" stroke="${stroke}" stroke-opacity="0.65" stroke-width="1.5"/>
    </g>`;
  }).join('');

  // Warm terracotta paper-brick road network radiating from central Paw Market Plaza roundabout (280, 150)
  const roadMain =
    'M 22,126 C 72,118 118,112 178,114 C 224,116 254,126 280,150 ' +
    'M 280,150 C 314,118 364,108 424,110 C 476,112 518,104 564,96 ' +
    'M 280,150 C 242,184 198,198 142,198 C 96,198 58,202 22,208 ' +
    'M 280,150 C 318,184 366,196 426,196 C 476,196 518,190 564,186 ' +
    'M 280,96 C 280,114 280,132 280,150 ' +
    'M 280,150 C 280,186 282,222 286,262';

  const roadDash =
    'M 36,124 C 82,118 124,112 178,114 C 218,116 244,124 264,138 ' +
    'M 298,136 C 328,114 372,108 424,110 C 474,112 514,105 552,98 ' +
    'M 256,170 C 226,190 190,198 142,198 C 102,198 68,201 38,206 ' +
    'M 304,170 C 336,188 376,196 426,196 C 472,196 512,191 550,187 ' +
    'M 281,182 C 281,206 283,230 285,252';

  const trees = [
    pawTreeCluster(36, 62, 0.92, 0),
    pawTreeCluster(182, 48, 0.86, 1),
    pawTreeCluster(348, 52, 0.90, 0),
    pawTreeCluster(468, 56, 0.96, 1),
    pawTreeCluster(492, 68, 0.70, 0),
    pawTreeCluster(528, 134, 0.88, 1),
    pawTreeCluster(42, 168, 0.84, 0),
    pawTreeCluster(58, 252, 0.90, 1),
    pawTreeCluster(238, 248, 0.86, 0),
    pawTreeCluster(332, 248, 0.88, 1),
    pawTreeCluster(520, 246, 0.96, 0),
    pawTreeCluster(504, 268, 0.68, 1),
  ].join('');

  const blooms = [
    [176, 84, '#f6d98a'], [190, 78, '#fff8ee'], [342, 86, '#f2b7a2'],
    [356, 82, '#fff8ee'], [452, 84, '#f6d98a'], [484, 96, '#f2b7a2'],
    [68, 186, '#fff8ee'], [216, 224, '#f6d98a'], [346, 226, '#f2b7a2'],
    [492, 222, '#fff8ee'], [514, 164, '#f6d98a'], [220, 148, '#fff8ee'],
  ].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${c}" opacity="0.92"/>`).join('');

  return `<svg class="nmap-bg" viewBox="0 0 560 300" preserveAspectRatio="none" aria-hidden="true">
    <!-- Warm sun-washed meadow & soft sand paper layers (0 heavy filters) -->
    <rect width="560" height="300" fill="#d8dfb7"/>
    <path d="M0,0 H218 C196,86 210,192 184,300 H0 Z" fill="#cdd9ab" opacity="0.78"/>
    <ellipse cx="282" cy="150" rx="146" ry="120" fill="#ebe3c4" opacity="0.72"/>
    <path d="M368,0 H560 V300 H354 C370,214 358,98 368,0 Z" fill="#cfe0b8" opacity="0.82"/>
    <ellipse cx="422" cy="156" rx="76" ry="56" fill="#bdd5a3" opacity="0.62"/>
    <path d="M44,28 C142,10 250,18 358,24 C446,28 504,14 552,30" fill="none" stroke="#fff8ee" stroke-width="1.3" opacity="0.48"/>

    <!-- Subtle paw-print meadow sand motif at bottom center -->
    <g fill="#e7d9b6" opacity="0.65" transform="translate(286,274)">
      <ellipse cx="0" cy="4" rx="10" ry="7"/>
      <circle cx="-11" cy="-4" r="4"/>
      <circle cx="-4" cy="-9" r="4.2"/>
      <circle cx="4" cy="-9" r="4.2"/>
      <circle cx="11" cy="-4" r="4"/>
    </g>

    <!-- Parcel footprints & community plaza pads -->
    ${parcels}
    ${commPads}

    <!-- Mini park pond ornament inside Paw Park pad (east) -->
    <g opacity="0.85">
      <ellipse cx="456" cy="144" rx="12" ry="7.5" fill="#6bb9cb" stroke="#fff8ee" stroke-width="1.5"/>
      <ellipse cx="454" cy="143" rx="6" ry="3.2" fill="#a8e2ee" opacity="0.75"/>
    </g>

    <!-- Warm terracotta paper-brick roads (shadow -> cream rim -> terracotta brick -> mortar dashes) -->
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${roadMain}" stroke="#161b3328" stroke-width="21" transform="translate(0,2.6)"/>
      <path d="${roadMain}" stroke="#fff8ee" stroke-width="20"/>
      <path d="${roadMain}" stroke="#d9a082" stroke-width="16.5"/>
      <path d="${roadDash}" stroke="#f8ead2" stroke-width="1.8" stroke-dasharray="5 6" opacity="0.9"/>
    </g>

    <!-- Central Paw Market Plaza Roundabout at (280, 150) -->
    <g>
      <circle cx="280" cy="153" r="36" fill="#161b3326"/>
      <circle cx="280" cy="150" r="36" fill="#d9a082" stroke="#fff8ee" stroke-width="2.4"/>
      <circle cx="280" cy="150" r="28" fill="#f5e7cb" stroke="#fff8ee" stroke-width="1.6"/>
      <circle cx="280" cy="150" r="22" fill="none" stroke="#d99b26" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.75"/>
      <!-- Soft terracotta paw medallion in plaza center -->
      <ellipse cx="280" cy="154" rx="8.5" ry="6.2" fill="#e6bfa3" opacity="0.7"/>
      <circle cx="271" cy="145" r="3.1" fill="#e6bfa3" opacity="0.7"/>
      <circle cx="277" cy="141" r="3.2" fill="#e6bfa3" opacity="0.7"/>
      <circle cx="283" cy="141" r="3.2" fill="#e6bfa3" opacity="0.7"/>
      <circle cx="289" cy="145" r="3.1" fill="#e6bfa3" opacity="0.7"/>
    </g>

    <!-- Paw alley signposts & warm paper-cut trees + blooms -->
    ${pawSignpost(204, 110, 0.92)}
    ${pawSignpost(352, 198, 0.92)}
    ${trees}
    ${blooms}

    <!-- Storybook zone labels -->
    <g fill="#5b4634" opacity="0.82" font-size="14" font-weight="700" font-family="IBM Plex Sans Thai Looped, sans-serif" style="line-height:1.45">
      ${defaultZones.map(z => `<text x="${z.x}" y="${z.y}">${z.name}</text>`).join('')}
    </g>
  </svg>`;
}

// Unified Multi-Town map background dispatcher ('paper' | 'paw')
export function townBgSvg(townId = 'paper', zones = []) {
  return townId === 'paw' ? pawTownBgSvg(zones) : neighborhoodBgSvg(zones);
}

// Gold-bordered shop-sign paper-cut pin icons for Community Lots on Paw Town map
export function communityPinSvg(lot = {}) {
  const id = lot.id || 'pet_shop';
  if (id === 'paw_park') {
    return `<svg viewBox="0 0 44 28" width="40" height="25" aria-hidden="true">
      <rect x="4" y="16" width="36" height="9" rx="4.5" fill="#7eb174" stroke="#fff8ee" stroke-width="1.6"/>
      <ellipse cx="29" cy="20" rx="7" ry="3.5" fill="#5eb3c7" stroke="#fff8ee" stroke-width="1.1"/>
      <circle cx="13" cy="12" r="7" fill="#63965b" stroke="#fff8ee" stroke-width="1.4"/>
      <circle cx="18" cy="13" r="5" fill="#82b574" stroke="#fff8ee" stroke-width="1.1"/>
      <rect x="12" y="16" width="2.6" height="6" rx="1" fill="#8b5a3c"/>
      <path d="M27,18 v-5 M27,13 q-3,-3 -5,1 M27,13 q3,-3 5,1" stroke="#e4fbff" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="35" cy="9" r="3.4" fill="#d99b26" stroke="#fff8ee" stroke-width="1.2"/>
      <circle cx="35" cy="9" r="1.3" fill="#fff8ee"/>
    </svg>`;
  }
  if (id === 'paw_plaza') {
    return `<svg viewBox="0 0 46 28" width="42" height="25" aria-hidden="true">
      <rect x="5" y="14" width="36" height="11" rx="2.5" fill="#fff4df" stroke="#fff8ee" stroke-width="1.5"/>
      <path d="M3,15 L7,6 H39 L43,15 Z" fill="#d97c5b" stroke="#fff8ee" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M11,6 L9,15 M19,6 L19,15 M27,6 L27,15 M35,6 L37,15" stroke="#fff4df" stroke-width="2.6"/>
      <path d="M4,15 Q10,19 16,15 Q23,19 30,15 Q36,19 42,15" fill="none" stroke="#d99b26" stroke-width="1.6"/>
      <circle cx="23" cy="21" r="2.6" fill="#d99b26"/>
      <circle cx="19.5" cy="18.6" r="1.1" fill="#d99b26"/>
      <circle cx="22" cy="17.6" r="1.1" fill="#d99b26"/>
      <circle cx="24.4" cy="17.6" r="1.1" fill="#d99b26"/>
      <circle cx="26.5" cy="18.6" r="1.1" fill="#d99b26"/>
    </svg>`;
  }
  // Default: pet_shop ("ร้านสี่ขาบ้านกระดาษ")
  return `<svg viewBox="0 0 44 28" width="40" height="25" aria-hidden="true">
    <rect x="6" y="12" width="32" height="13" rx="2" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.5"/>
    <path d="M4,13 L8,5 H36 L40,13 Z" fill="#5b9a8e" stroke="#fff8ee" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12,5 L10,13 M20,5 L20,13 M28,5 L28,13 M34,5 L36,13" stroke="#fff3dd" stroke-width="2.4"/>
    <rect x="10" y="15" width="9" height="6" rx="1.2" fill="#9bd2de" stroke="#fff8ee" stroke-width="1"/>
    <rect x="24" y="16" width="6.5" height="9" rx="1.2" fill="#8b5a3c"/>
    <circle cx="35" cy="7.5" r="4.2" fill="#d99b26" stroke="#fff8ee" stroke-width="1.3"/>
    <ellipse cx="35" cy="8.4" rx="1.7" ry="1.3" fill="#fff8ee"/>
    <circle cx="33.5" cy="6.4" r="0.7" fill="#fff8ee"/>
    <circle cx="35" cy="5.9" r="0.7" fill="#fff8ee"/>
    <circle cx="36.5" cy="6.4" r="0.7" fill="#fff8ee"/>
  </svg>`;
}

// Handcrafted paper-cut pin icon reflecting both `kind` and `shape` (compact, std, wide, deep, estate)
export function mapPinSvg(lot = {}, occ = null) {
  const kind = lot.kind || 'starter';
  const shape = lot.shape || 'std';
  const roof = lot.color || '#c98476';
  const isWide = shape === 'wide' || shape === 'estate';
  const isDeep = shape === 'deep';
  const isCompact = shape === 'compact';

  const vw = isWide ? 48 : isDeep ? 36 : isCompact ? 34 : 40;
  const vh = isDeep ? 30 : 26;
  const dw = isWide ? 44 : isDeep ? 34 : isCompact ? 30 : 36;
  const dh = isDeep ? 28 : 23;

  const npcDot = occ
    ? (occ.playerFamily
      ? `<g>
           <circle cx="${vw - 6}" cy="6.5" r="5.5" fill="#2f6b66" stroke="#f0c25c" stroke-width="1.6"/>
           <circle cx="${vw - 6}" cy="5.2" r="1.6" fill="#fff8ee"/>
           <path d="M${vw - 8.5},9.2 C${vw - 8.2},7.5 ${vw - 3.8},7.5 ${vw - 3.5},9.2" fill="#fff8ee"/>
         </g>`
      : `<g>
           <circle cx="${vw - 6}" cy="6.5" r="5.2" fill="#d47d6a" stroke="#fff8ee" stroke-width="1.4"/>
           <circle cx="${vw - 6}" cy="5.2" r="1.6" fill="#fff8ee"/>
           <path d="M${vw - 8.5},9.2 C${vw - 8.2},7.5 ${vw - 3.8},7.5 ${vw - 3.5},9.2" fill="#fff8ee"/>
         </g>`)
    : '';

  // 1) EMPTY PLOTS (visually distinct for compact S, std M, wide M+, estate L)
  if (kind === 'empty') {
    if (shape === 'estate') {
      return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
        <rect x="3" y="10" width="42" height="14" rx="5" fill="#7eb088" stroke="#fff8ee" stroke-width="1.8"/>
        <ellipse cx="36" cy="17" rx="6.5" ry="4" fill="#63b5c9" stroke="#fff8ee" stroke-width="1.2"/>
        <circle cx="36" cy="17" r="1.4" fill="#e6fbff"/>
        <rect x="9" y="4" width="16" height="9" rx="2" fill="#e8c78d" stroke="#6c4d2d" stroke-width="1.3"/>
        <line x1="17" y1="13" x2="17" y2="21" stroke="#6c4d2d" stroke-width="2"/>
        <circle cx="8" cy="19" r="2.2" fill="#528258"/>
        <circle cx="25" cy="19" r="1.9" fill="#f5d98a"/>
        ${npcDot}
      </svg>`;
    }
    if (shape === 'wide') {
      return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
        <rect x="3" y="11" width="42" height="12" rx="4.5" fill="#82b086" stroke="#fff8ee" stroke-width="1.8"/>
        <path d="M7,14 H41" stroke="#efe2c4" stroke-width="1.5" stroke-dasharray="4 3"/>
        <rect x="15" y="4" width="18" height="9" rx="2" fill="#e6c28b" stroke="#6c4d2d" stroke-width="1.3"/>
        <line x1="24" y1="13" x2="24" y2="21" stroke="#6c4d2d" stroke-width="2"/>
        <circle cx="10" cy="19" r="2.1" fill="#58875a"/>
        <circle cx="38" cy="18.5" r="2.1" fill="#f5d98a"/>
        ${npcDot}
      </svg>`;
    }
    if (shape === 'compact') {
      return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
        <rect x="4" y="10" width="26" height="13" rx="4.5" fill="#8bb57b" stroke="#fff8ee" stroke-width="1.8"/>
        <rect x="10" y="4.5" width="14" height="8.5" rx="2" fill="#e6c28b" stroke="#6c4d2d" stroke-width="1.3"/>
        <line x1="17" y1="13" x2="17" y2="20.5" stroke="#6c4d2d" stroke-width="1.9"/>
        <circle cx="9" cy="18.5" r="1.9" fill="#f5d98a"/>
        ${npcDot}
      </svg>`;
    }
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="3" y="10" width="34" height="13" rx="4.5" fill="#8bb57b" stroke="#fff8ee" stroke-width="1.8"/>
      <rect x="11" y="4" width="18" height="9.5" rx="2" fill="#e6c28b" stroke="#6c4d2d" stroke-width="1.3"/>
      <line x1="20" y1="13.5" x2="20" y2="21" stroke="#6c4d2d" stroke-width="2"/>
      <circle cx="8" cy="18" r="2.2" fill="#5e8d52"/>
      <circle cx="32" cy="17.5" r="2" fill="#f6d98a"/>
      ${npcDot}
    </svg>`;
  }

  // 2) VILLA / ESTATE (L · mansion + pool)
  if (kind === 'villa') {
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="27" y="13" width="17" height="10" rx="3.2" fill="#59b5cc" stroke="#fff8ee" stroke-width="1.6"/>
      <path d="M30,17 H41 M32,20 H39" stroke="#d0f5fc" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="4" y="11" width="22" height="12" rx="1.6" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.5"/>
      <polygon points="1.5,12 15,2.5 28.5,12" fill="${roof}" stroke="#fff8ee" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="12.5" y="15" width="5" height="7" rx="1" fill="#8b5e3c"/>
      <rect x="6.5" y="14" width="4" height="4" rx="0.8" fill="#f2b857"/>
      <rect x="19.5" y="14" width="4" height="4" rx="0.8" fill="#f2b857"/>
      ${npcDot}
    </svg>`;
  }

  // 3) TOWNHOUSE (S+ · 9x12 deep 2-story silhouette + back garden strip)
  if (kind === 'townhouse') {
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="6" y="21" width="24" height="6.5" rx="3" fill="#8bb57b" stroke="#fff8ee" stroke-width="1.3"/>
      <rect x="9" y="8" width="18" height="17" rx="1.6" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.4"/>
      <polygon points="6.5,9.5 18,2 29.5,9.5" fill="${roof}" stroke="#fff8ee" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="12" y="10.5" width="4.5" height="4" rx="0.8" fill="#9bd2de"/>
      <rect x="19.5" y="10.5" width="4.5" height="4" rx="0.8" fill="#9bd2de"/>
      <rect x="15.5" y="18" width="5" height="7" rx="1" fill="#8b5e3c"/>
      <circle cx="8" cy="23.5" r="2.2" fill="#5e8d52"/>
      ${npcDot}
    </svg>`;
  }

  // 4) STUDIO (artistic slanted roof + big skylight glass)
  if (kind === 'studio') {
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="7" y="11" width="26" height="12" rx="1.6" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.4"/>
      <polygon points="4,12 11,4 36,9 36,12" fill="${roof}" stroke="#fff8ee" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="11" y="13.5" width="10" height="5.5" rx="1" fill="#9bd2de" stroke="#fff8ee" stroke-width="0.9"/>
      <line x1="16" y1="13.5" x2="16" y2="19" stroke="#fff8ee" stroke-width="1"/>
      <rect x="24" y="15.5" width="5.5" height="7.5" rx="1" fill="#8b5e3c"/>
      ${npcDot}
    </svg>`;
  }

  // 5) COZY COTTAGE (warm timber cabin with little chimney & bush)
  if (kind === 'cozy') {
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="26" y="4.5" width="3.5" height="6" rx="0.8" fill="#9c6b42" stroke="#fff8ee" stroke-width="1"/>
      <rect x="10" y="12" width="20" height="11" rx="1.5" fill="#f7e3c2" stroke="#fff8ee" stroke-width="1.4"/>
      <polygon points="6,13 20,3.5 34,13" fill="${roof}" stroke="#fff8ee" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="17" y="16" width="5.5" height="7" rx="1" fill="#7d4f32"/>
      <rect x="12" y="15" width="3.8" height="3.8" rx="0.8" fill="#f3c46b"/>
      <circle cx="31.5" cy="20.5" r="3.2" fill="#6b9963" stroke="#fff8ee" stroke-width="1"/>
      ${npcDot}
    </svg>`;
  }

  // 6) STARTER / FAMILY HOME (std or wide garden wing)
  if (isWide) {
    return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
      <rect x="6" y="11" width="28" height="12" rx="1.6" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.4"/>
      <polygon points="3,12 20,3 37,12" fill="${roof}" stroke="#fff8ee" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="17" y="16" width="6" height="7" rx="1" fill="#8b5e3c"/>
      <rect x="9.5" y="14" width="5" height="4.2" rx="0.8" fill="#f3c46b"/>
      <rect x="25.5" y="14" width="5" height="4.2" rx="0.8" fill="#f3c46b"/>
      <circle cx="40" cy="19.5" r="4" fill="#6b9963" stroke="#fff8ee" stroke-width="1.2"/>
      ${npcDot}
    </svg>`;
  }

  return `<svg viewBox="0 0 ${vw} ${vh}" width="${dw}" height="${dh}" aria-hidden="true">
    <rect x="9" y="11" width="22" height="12" rx="1.5" fill="#fff3dd" stroke="#fff8ee" stroke-width="1.4"/>
    <polygon points="5,12 20,3 35,12" fill="${roof}" stroke="#fff8ee" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="17" y="16" width="6" height="7" rx="1" fill="#8b5e3c"/>
    <rect x="11" y="14" width="4" height="4" rx="0.8" fill="#f3c46b"/>
    <rect x="25" y="14" width="4" height="4" rx="0.8" fill="#f3c46b"/>
    ${npcDot}
  </svg>`;
}
