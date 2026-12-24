import type { MapDef } from '../track'

export const garmisch: MapDef & { id: 'garmisch' } = {
  id: 'garmisch',
  name: 'Garmisch',
  note: 'Up the gorge, off the ski jump. Land beyond the red line.',
  points: [
    [0, 2, -112], [62, 2, -114], [118, 4, -98], [136, 8, -48], [104, 13, -10], [124, 19, 38], [112, 26, 92], [62, 32, 116], [8, 36, 104],
    [-40, 34, 62], [-78, 23, 20], [-114, 12, -20], [-146, 4, -56], [-134, 2, -104], [-72, 2, -114],
  ],
  ramps: [{ at: 0.645, len: 16, h: 4, kick: 8.5 }],
  boxes: [0.07, 0.24, 0.42, 0.56, 0.88],
  flowers: [0.02, 0.12, 0.18, 0.3, 0.36, 0.48, 0.52, 0.93],
  crossing: { from: 0.83, every: 0.012, count: 3 },
  special: { kind: 'kpoint', at: 0.7095, len: 40 },
}
