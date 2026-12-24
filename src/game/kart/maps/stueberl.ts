import type { MapDef } from '../track'

export const stueberl: MapDef & { id: 'stueberl' } = {
  id: 'stueberl',
  name: 'Bräustüberl',
  note: 'Across the regulars’ table. When the fist comes down, you go up.',
  points: [
    [0, 0, -108], [62, 0, -110], [124, 0, -100], [146, 1, -48], [110, 2, -14], [56, 2, -24], [14, 2, -46], [-22, 2, -14], [10, 3, 26],
    [66, 3, 30], [122, 2, 48], [136, 1, 98], [86, 0, 128], [22, 0, 118], [-38, 0, 126], [-92, 0, 116], [-104, 0, 62], [-78, 0, 18],
    [-104, 0, -24], [-146, 0, -52], [-118, 0, -102], [-60, 0, -108],
  ],
  ramps: [{ at: 0.405, len: 11, h: 1.9 }],
  boxes: [0.06, 0.19, 0.35, 0.5, 0.7, 0.88],
  flowers: [0.02, 0.1, 0.25, 0.31, 0.45, 0.56, 0.8, 0.95],
  crossing: { from: 0.74, every: 0.013, count: 4 },
  special: { kind: 'fist', from: 0.6, to: 0.665, every: 3.4 },
}
