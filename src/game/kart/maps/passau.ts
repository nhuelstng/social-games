import type { MapDef } from '../track'

export const passau: MapDef & { id: 'passau' } = {
  id: 'passau',
  name: 'Passau',
  note: 'Three rivers, and all of them are coming up. The castle road stays dry.',
  level: 'medium',
  points: [
    [0, 3, -170], [70, 3, -170], [140, 3, -164], [204, 4, -128], [224, 6, -60], [200, 8, 6], [140, 8, 40], [70, 6, 44], [0, 4, 44],
    [-52, 3, 66], [-66, 4, 116], [-26, 6, 158], [50, 8, 163], [112, 9, 169], [144, 10.5, 207], [108, 12, 244], [30, 12, 247], [-50, 12, 242], [-130, 10, 226], [-196, 7, 176],
    [-214, 5, 100], [-206, 4, 20], [-216, 3, -60], [-190, 3, -132], [-120, 3, -166],
  ],
  ramps: [{ at: 0.605, len: 15, h: 3, kick: 5 }],
  boxes: [0.045, 0.194, 0.34, 0.495, 0.728, [0.835, 23], 0.945],
  flowers: [0.075, 0.175, 0.24, 0.395, 0.48, 0.575, 0.7, 0.8, [0.873, 23], 0.927],
  crossing: { from: 0.095, every: 0.012, count: 3 },
  open: [{ from: 0.425, to: 0.475, side: 0, deep: 2.4, wet: true }, { from: 0.209, to: 0.231, side: -1, deep: 1.6, wet: true }],
  holes: [{ at: 0.441, len: 5, lat: -4, w: 5.4 }, { at: 0.459, len: 5, lat: 4, w: 5.4 }],
  forks: [
    // Up to the castle, for when the quay is under water.
    { from: 0.757, to: 0.913, side: 1, off: 23, w: 5.4, rise: 5 },
  ],
  wide: [{ from: 0.122, to: 0.17, side: -1, w: 17 }],
  soft: [{ from: 0.06, to: 0.07, lat: [1, 8] }, { from: 0.35, to: 0.36, lat: [-8, -1] }, { from: 0.652, to: 0.661, lat: [-8, -1] }],
  specials: [
    { kind: 'flood', from: 0.792, to: 0.884, every: 16 },
    { kind: 'flood', from: 0.255, to: 0.309, every: 11, off: 0.4, lat: [0, 11] },
    { kind: 'pendulum', at: 0.566, every: 4.2, reach: 5, r: 1.6 },
    { kind: 'roll', from: 0.667, to: 0.744, lats: [-4.7, 4.7, 0], v: 8, r: 1.3, l: 2.4 },
    { kind: 'rings', spots: [{ at: 0.6176, lat: -4, up: 4.2 }, { at: 0.6176, lat: 4, up: 4.2 }] },
    { kind: 'pads', spots: [{ at: 0.02, lat: 3 }, { at: 0.146, lat: -13 }, { at: 0.28, lat: 4.6 }, { at: 0.296, lat: 4.6 }, { at: 0.813, lat: 0 }, { at: 0.86, lat: 0 }] },
  ],
}
