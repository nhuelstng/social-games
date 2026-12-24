import type { MapDef } from '../track'

export const rauhnacht: MapDef & { id: 'rauhnacht' } = {
  id: 'rauhnacht',
  name: 'Rauhnacht',
  note: 'Snow, torches and Perchten. Drift across the frozen pond.',
  points: [
    [0, 8, -120], [60, 8, -124], [120, 6, -102], [142, 3, -48], [108, 1, 0], [126, 0, 52], [92, 0, 106], [38, 2, 98], [22, 4, 46],
    [-18, 6, 26], [-48, 8, 66], [-94, 11, 112], [-150, 13, 78], [-142, 14, 14], [-94, 15, -18], [-118, 13, -70], [-76, 10, -116],
  ],
  ramps: [{ at: 0.3, len: 11, h: 1.9 }, { at: 0.6, len: 11, h: 1.9 }],
  boxes: [0.06, 0.24, 0.45, 0.66, 0.86],
  flowers: [0.02, 0.13, 0.2, 0.36, 0.5, 0.57, 0.78, 0.93],
  crossing: { from: 0.7, every: 0.013, count: 3 },
  special: { kind: 'ice', from: 0.522, to: 0.592 },
}
