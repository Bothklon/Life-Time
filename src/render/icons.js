// Hand-drawn 24x24 line icons, shared by the HTML buttons and the paper bubbles in the scene.
export const ICONS = {
  moon: 'M18 15.5A8 8 0 1 1 10 4.6a6.6 6.6 0 0 0 8 10.9z', leaf: 'M5 19C4 9 11 4 20 4c0 9-5 16-15 15zM5 19 14 10', bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4',
  pot: 'M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM2 12h3M19 12h3M7 7h10M12 7V5', drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  star: 'M12 3l2.7 5.8 6.3.7-4.700 4.300 1.300 6.200L12 16.900 6.400 20l1.300-6.200L3 9.500l6.300-.7z', note: 'M9 18V5l10-2v12M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0zM19 15a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0z', brush: 'M20 3 10 13M10 13c-4-1-4 5-7 6 5 2 10 0 9-4z',
  basket: 'M3 10h18l-2 10H5zM7 10l4-6M17 10l-4-6M9 13v4M15 13v4', chat: 'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5', heart: 'M12 20C4 14 3 10 4 7c2-4 7-3 8 1 1-4 6-5 8-1 1 3 0 7-8 13z', bag: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16', foot: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  hammer: 'M4 20 13 11M10 5l4-2 7 7-3 3-4-4-2 1z', gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', turn: 'M19 8a8 8 0 1 0 1 6M20 3v6h-6', close: 'M5 5l14 14M19 5 5 19', check: 'M4 13l5 5L20 6', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v10M15 9c-5-3-7 2-3 3s2 6-3 3',
};
export const icon = (id, size = 22) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${ICONS[id] || ICONS.star}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
