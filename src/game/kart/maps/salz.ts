import type { MapDef } from '../track'

export const salz: MapDef & { id: 'salz' } = {
  id: 'salz',
  name: 'Salzbergwerk',
  note: 'Down the miners’ slides, past the carts, up again on the belt.',
  level: 'complex',
  points: [
    [-160, 18, -200], [-96, 18, -198], [-38, 18, -166], [0, 18, -104], [12, 18, -30], [18, 18, 46], [46, 17, 116], [108, 15, 160], [180, 11, 150],
    [230, 5, 98], [238, 0, 24], [204, -3, -46], [140, -4, -70], [76, -2, -26], [18, 1, 8], [-46, 2, 40], [-86, 3, 104], [-76, 4, 170], [-126, 6, 226],
    [-200, 9, 222], [-246, 12, 166], [-246, 15, 92], [-206, 18, 30], [-222, 20, -40], [-256, 20, -100], [-250, 19, -160], [-212, 18, -196],
  ],
  ramps: [{ at: 0.044, len: 14, h: 2.4 }, { at: 0.742, len: 12, h: 2, kick: 5, fork: true }],
  boxes: [0.028, 0.118, [0.3, -22], 0.342, 0.49, 0.64, [0.715, 24], 0.83, [0.9, 22]],
  flowers: [0.075, 0.142, [0.26, -22], 0.25, 0.41, 0.505, 0.585, [0.69, 24], [0.925, 22], 0.81],
  crossing: { from: 0.47, every: 0.011, count: 2 },
  bridges: [{ from: 0.128, to: 0.2 }],
  open: [{ from: 0.134, to: 0.194, side: 0, deep: 15 }, { from: 0.42, to: 0.462, side: 0, deep: 2.2, wet: true }],
  holes: [{ at: 0.158, len: 5.5, lat: -3.4, w: 5.5 }, { at: 0.176, len: 5.5, lat: 3.4, w: 5.5 }, { at: 0.728, len: 4.5, lat: 26, w: 4.2 }],
  forks: [
    // Slide, or the old gallery beside it.
    { from: 0.206, to: 0.338, side: -1, off: 22, w: 5, rise: -5 },
    // Belt, or the crystal gallery.
    { from: 0.654, to: 0.802, side: 1, off: 24, w: 5, rise: 5 },
    // Two galleries, one chasm.
    { from: 0.842, to: 0.966, side: 1, off: 22, w: 4.6, gap: { deep: 16 }, bots: 0.5 },
  ],
  wide: [{ from: 0.552, to: 0.626, side: -1, w: 17 }],
  soft: [{ from: 0.102, to: 0.112, lat: [1, 8] }, { from: 0.4, to: 0.41, lat: [-8, -1] }, { from: 0.286, to: 0.293, lat: [-22, -17] }],
  specials: [
    { kind: 'slide', from: 0.236, to: 0.332, push: 7 },
    { kind: 'slide', from: 0.352, to: 0.394, push: 7 },
    { kind: 'pendulum', at: 0.09, every: 4, reach: 5, r: 1.6 },
    { kind: 'roll', from: 0.545, to: 0.645, lats: [4.6, -4.6, 0], v: 9, r: 1.3, l: 1.8 },
    { kind: 'belt', from: 0.69, to: 0.792, lanes: [{ lat: -5, w: 4.6, v: 7 }, { lat: 0, w: 4.6, v: -6 }, { lat: 5, w: 4.6, v: 7 }] },
    { kind: 'pads', spots: [{ at: 0.59, lat: -13 }, { at: 0.88, lat: 21 }, { at: 0.89, lat: 0 }, { at: 0.94, lat: 23 }] },
  ],
}
