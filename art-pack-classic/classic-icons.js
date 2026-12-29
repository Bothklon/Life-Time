// Classic Paper-Cut Icon Extension: 24x24 hand-drawn line icons matching src/render/icons.js
export const CLASSIC_ICONS = {
  wrench: 'M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.8-2.8 2.4-2.8z',
  sparkle: 'M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8zM18.5 3.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7z',
  flame: 'M12 3c2 4 6 6 6 11a6 6 0 1 1-12 0c0-3 1.8-5.2 3.4-6.8C9.6 9.5 11 10.5 11 12c0-3 1-6.5 1-9z',
  bell: 'M6 16h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v3.5L6 16zM10 19a2 2 0 0 0 4 0',
  bill: 'M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V3zM9 8h6M9 12h6M9 16h4',
  visitor: 'M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.6-3.8 3.2-5.5 6-5.5s5.4 1.7 6 5.5M17 9l2 2 3-3',
  broken: 'M12 3l9 16H3L12 3zM12 9v4M12 16.2h.01',
  tierStar: 'M12 4l2.2 4.6 5 .6-3.7 3.5 1 5-4.5-2.5L7.5 17.7l1-5-3.7-3.5 5-.6z',
  chanceCard: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9.5 9.5a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.7 1.2-1.7 2.2M12 16.8h.01',
};

export const classicIcon = (id, size = 22) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${CLASSIC_ICONS[id] || CLASSIC_ICONS.sparkle}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
