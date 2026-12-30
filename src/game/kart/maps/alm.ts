import type { MapDef } from '../track'

export const alm: MapDef & { id: 'alm' } = {
  id: 'alm',
  name: 'Almabtrieb',
  note: 'Village, lake and pasture. Mind the cows, the bales and the cliff.',
  level: 'simple',
  scale: 1.4,
  points: [
    [0, 0, 62], [-50, 0, 64], [-96, 2, 46], [-112, 6, 6], [-80, 11, -22], [-98, 16, -62], [-58, 20, -96], [-6, 17, -82],
    [12, 13, -46], [46, 10, -42], [72, 8, -82], [114, 4, -62], [110, 2, -10], [80, 1, 18], [86, 0, 50], [45, 0, 66],
  ],
  ramps: [{ at: 0.662, len: 11, h: 1.9 }],
  boxes: [0.075, 0.29, 0.5, 0.745, 0.88],
  flowers: [0.02, 0.13, 0.2, 0.36, 0.45, 0.57, 0.8, 0.93],
  crossing: { from: 0.415, every: 0.014, count: 4 },
  open: [{ from: 0.352, to: 0.408, side: -1, deep: 16 }, { from: 0.762, to: 0.812, side: -1, deep: 3.5, wet: true }],
  wide: [{ from: 0.888, to: 0.944, side: 1, w: 17 }],
  soft: [{ from: 0.468, to: 0.486, lat: [-8, -1] }, { from: 0.508, to: 0.526, lat: [1, 8] }],
  specials: [
    { kind: 'hay', at: 0.338, lats: [-4.4, 4.4], r: 2.3, up: 13 },
    { kind: 'roll', from: 0.243, to: 0.325, lats: [-4.6, 3.6], v: 9, r: 1.4 },
    { kind: 'pads', spots: [{ at: 0.915, lat: 12 }, { at: 0.57, lat: -4 }, { at: 0.19, lat: 3 }] },
    { kind: 'rings', spots: [{ at: 0.6796, lat: -3.8, up: 3.0 }, { at: 0.6796, lat: 3.8, up: 3.0 }] },
  ],
}
