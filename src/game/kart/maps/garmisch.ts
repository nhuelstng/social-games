import type { MapDef } from '../track'

export const garmisch: MapDef & { id: 'garmisch' } = {
  id: 'garmisch',
  name: 'Garmisch',
  note: 'Up the gorge, along the windy ridge, off the ski jump.',
  level: 'medium',
  points: [
    [0, 2, -112], [62, 2, -114], [118, 4, -98], [136, 8, -48], [104, 13, -10], [124, 19, 38], [112, 26, 92], [62, 32, 116], [8, 36, 104],
    [-40, 34, 62], [-78, 23, 20], [-114, 12, -20], [-146, 4, -56], [-134, 2, -104], [-72, 2, -114],
  ],
  ramps: [{ at: 0.645, len: 16, h: 4, kick: 8.5 }],
  boxes: [0.07, 0.24, 0.42, 0.56, 0.88],
  flowers: [0.02, 0.12, 0.18, 0.3, 0.36, 0.48, 0.52, 0.93],
  crossing: { from: 0.83, every: 0.012, count: 3 },
  open: [{ from: 0.355, to: 0.412, side: -1, deep: 20 }, { from: 0.462, to: 0.524, side: 0, deep: 18 }],
  wide: [{ from: 0.152, to: 0.226, side: 1, w: 17.5 }],
  soft: [{ from: 0.118, to: 0.138, lat: [-8, -1] }, { from: 0.902, to: 0.92, lat: [1, 8] }],
  specials: [
    { kind: 'kpoint', at: 0.7095, len: 40 },
    { kind: 'roll', from: 0.255, to: 0.345, lats: [-4.8, 4.8, 0], v: 8, r: 1.6 },
    { kind: 'wind', from: 0.44, to: 0.535, push: 6.5, every: 5 },
    { kind: 'pads', spots: [{ at: 0.05, lat: 3 }, { at: 0.19, lat: 13.5 }, { at: 0.785, lat: -3 }] },
  ],
}
