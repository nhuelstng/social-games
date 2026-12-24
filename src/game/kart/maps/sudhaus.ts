import type { MapDef } from '../track'

export const sudhaus: MapDef & { id: 'sudhaus' } = {
  id: 'sudhaus',
  name: 'Sudhaus',
  note: 'Kettles, hops and bottles. Don’t fall into the beer.',
  points: [
    [0, 0, -104], [60, 0, -104], [116, 1, -100], [144, 3, -60], [118, 4, -22], [64, 4, -20], [22, 4, -6], [34, 4, 34], [84, 3, 44],
    [126, 2, 72], [112, 1, 118], [58, 1, 128], [-10, 1, 124], [-78, 0, 122], [-128, 0, 98], [-132, 0, 46], [-86, 0, 20], [-74, 0, -22],
    [-112, 0, -52], [-104, 0, -98], [-52, 0, -104],
  ],
  ramps: [{ at: 0.2, len: 11, h: 1.9 }],
  boxes: [0.06, 0.17, 0.35, 0.5, 0.65, 0.88],
  flowers: [0.02, 0.1, 0.29, 0.38, 0.45, 0.61, 0.76, 0.95],
  crossing: { from: 0.8, every: 0.013, count: 3 },
  special: { kind: 'vat', at: 0.545, len: 32, planks: [{ lat: -4.4, w: 4.6 }, { lat: 4.4, w: 4.6 }] },
}
