import type { MapDef } from '../track'

export const hallertau: MapDef & { id: 'hallertau' } = {
  id: 'hallertau',
  name: 'Hallertau',
  note: 'Between the hop trellises: pick a lane and stay in it.',
  level: 'simple',
  points: [
    [0, 3, -120], [62, 3, -121], [122, 5, -108], [150, 8, -62], [128, 11, -14], [132, 10, 38], [118, 7, 92], [64, 5, 122], [8, 6, 110],
    [-34, 8, 70], [-74, 8, 36], [-128, 5, 24], [-160, 3, -22], [-146, 2, -82], [-84, 3, -118],
  ],
  ramps: [{ at: 0.572, len: 13, h: 2.4 }],
  boxes: [0.075, 0.245, 0.46, 0.68, 0.85],
  flowers: [0.045, 0.16, 0.3, 0.42, 0.545, 0.73, 0.9],
  crossing: { from: 0.79, every: 0.014, count: 3 },
  open: [{ from: 0.475, to: 0.53, side: 1, deep: 1.4, wet: true }],
  wide: [{ from: 0.36, to: 0.44, side: -1, w: 17 }],
  soft: [{ from: 0.105, to: 0.125, lat: [-8, -1] }, { from: 0.705, to: 0.722, lat: [1, 8] }],
  specials: [
    { kind: 'rows', from: 0.262, to: 0.345, lats: [-2.7, 2.7], gaps: [0.5] },
    { kind: 'rows', from: 0.868, to: 0.938, lats: [-2.7, 2.7], gaps: [0.5] },
    { kind: 'rings', spots: [{ at: 0.594, lat: -3.6, up: 3.3 }, { at: 0.594, lat: 3.6, up: 3.3 }] },
    { kind: 'pads', spots: [{ at: 0.283, lat: -5.4 }, { at: 0.325, lat: 5.4 }, { at: 0.4, lat: -13 }, { at: 0.888, lat: 5.4 }, { at: 0.925, lat: -5.4 }] },
  ],
}
