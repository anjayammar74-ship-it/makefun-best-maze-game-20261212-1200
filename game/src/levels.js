// The five hollows of Lumen Hollow. Each level is a bigger maze with more
// guardians and a new palette; after the fifth, levels keep growing endless.
export const LEVELS = [
  {
    name: 'Hedgewater Hollow', cols: 15, rows: 11, guardians: 1, shards: 14, gems: 2,
    guardianSpeed: 2.1, braid: 0.30, par: 40,
    theme: { floor: '#17352b', floorAlt: '#1b4033', path: '#2a5a44', wall: '#0d241b', wallTop: '#2f7d57', wallEdge: '#57b57e', accent: '#ffd166', glow: '#ffe9a8', fog: '#081a13' },
  },
  {
    name: 'Crystal Sump', cols: 17, rows: 12, guardians: 2, shards: 18, gems: 3,
    guardianSpeed: 2.35, braid: 0.27, par: 55,
    theme: { floor: '#14283f', floorAlt: '#18314d', path: '#24466b', wall: '#0b1a2c', wallTop: '#2b6ea6', wallEdge: '#6fc3ff', accent: '#7ef0d4', glow: '#c8fff2', fog: '#06121f' },
  },
  {
    name: 'Ember Warren', cols: 19, rows: 13, guardians: 2, shards: 22, gems: 3,
    guardianSpeed: 2.6, braid: 0.24, par: 70,
    theme: { floor: '#38200f', floorAlt: '#44270f', path: '#5f3a17', wall: '#221105', wallTop: '#9a551f', wallEdge: '#ff9e4f', accent: '#ffd166', glow: '#fff0b3', fog: '#180b02' },
  },
  {
    name: 'Moonmoth Garden', cols: 21, rows: 14, guardians: 3, shards: 26, gems: 4,
    guardianSpeed: 2.8, braid: 0.22, par: 85,
    theme: { floor: '#241a3d', floorAlt: '#2c2049', path: '#42306b', wall: '#150e28', wallTop: '#5b4396', wallEdge: '#b79cff', accent: '#8ef6ff', glow: '#e2fbff', fog: '#0d0819' },
  },
  {
    name: 'The Sunken Crown', cols: 23, rows: 15, guardians: 3, shards: 30, gems: 5,
    guardianSpeed: 3.0, braid: 0.20, par: 100,
    theme: { floor: '#0f2e33', floorAlt: '#12383e', path: '#1d545c', wall: '#072024', wallTop: '#1f7a80', wallEdge: '#5fe3d0', accent: '#ffd166', glow: '#fff3c4', fog: '#041417' },
  },
];

export function levelConfig(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const base = LEVELS[(level - 1) % LEVELS.length];
  const extra = level - LEVELS.length;
  return {
    ...base,
    name: `${base.name} · Deep ${extra + 1}`,
    cols: Math.min(31, base.cols + extra * 2),
    rows: Math.min(21, base.rows + extra),
    guardians: Math.min(5, base.guardians + Math.floor(extra / 2)),
    shards: base.shards + extra * 4,
    guardianSpeed: Math.min(3.6, base.guardianSpeed + extra * 0.12),
    par: base.par + extra * 25,
  };
}
