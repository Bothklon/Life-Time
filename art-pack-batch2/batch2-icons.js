// Batch 2 Hand-Drawn 24x24 SVG Icons (drop-in for src/render/icons.js)
export const BATCH2_ICONS = {
  alarm: 'M12 4a6 6 0 0 1 6 6v5H6v-5a6 6 0 0 1 6-6zM4 18h16M12 2v1M3 8l2 1M21 8l-2 1',
  broom: 'M14 3 9 12M6 12h7l3 8H4l2-8zM8 16v4M12 16v4',
  wateringCan: 'M6 10h9v9H6zM15 12l5-3v4l-5 2M8 10V7a3 3 0 0 1 6 0v3M4 13a2 2 0 1 1 2-2',
  burglar: 'M4 10c2-3 14-3 16 0v4c-2 2-5 2-8 0-3 2-6 2-8 0v-4zM8.5 11.5h.01M15.5 11.5h.01',
  shield: 'M12 3l7 3v5c0 5-3.2 8.2-7 10-3.8-1.8-7-5-7-10V6l7-3zM12 8v5M9.5 10.5h5',
  phone: 'M6 4h4l1.5 4-2.5 1.8a11 11 0 0 0 5.2 5.2L16 12.5l4 1.5v4a2 2 0 0 1-2 2C10.5 20 4 13.5 4 6a2 2 0 0 1 2-2z',
};

export const batch2Icon = (id, size = 22) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${BATCH2_ICONS[id] || BATCH2_ICONS.phone}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
