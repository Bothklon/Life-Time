import { readFileSync } from 'node:fs';
export const load = () => Object.fromEntries(['home', 'catalog', 'actions', 'balance', 'people', 'memories', 'narrative', 'goals', 'coach', 'pets', 'community'].map(k => [k, JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url)))]));
