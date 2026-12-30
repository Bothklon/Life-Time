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
