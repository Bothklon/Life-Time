// Batch 3 Hand-Drawn 24x24 SVG Icons (drop-in for src/render/icons.js)
export const BATCH3_ICONS = {
  baby: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 15c0-2 2.5-3 6-3s6 1 6 3v3a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-3zM10.5 7.5h.01M13.5 7.5h.01',
  school: 'M3 10l9-5 9 5-9 5-9-5zM6 12v5c0 1.8 2.7 3 6 3s6-1.2 6-3v-5M21 10v6',
  homework: 'M5 4h11l3 3v13H5V4zM8 10h8M8 14h6M14 4v4h4',
  reaper: 'M16 20V5M16 5C10 5 6 7.5 4 11c4-2 8-2.5 12-1.5',
  ghost: 'M6 19v-7a6 6 0 1 1 12 0v7l-2-1.8L14 19l-2-1.8L10 19l-2-1.8L6 19zM10 11h.01M14 11h.01',
  urn: 'M8 5h8M9 5c-2 3-3 6-2 10l2 4h6l2-4c1-4 0-7-2-10M8 19h8',
};

export const batch3Icon = (id, size = 22) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${BATCH3_ICONS[id] || BATCH3_ICONS.baby}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
