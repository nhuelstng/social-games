import type { MapDef } from '../track'

export const stamm: MapDef & { id: 'stamm' } = {
  id: 'stamm',
  name: 'Stammstrecke',
  note: 'Munich below ground, where the S-Bahn is late but still comes towards you.',
  level: 'complex',
  points: [
    [-160, 10, -196], [-90, 10, -196], [-30, 9, -192], [36, 5, -172], [92, 1, -130], [116, 0, -66], [104, 0, 4], [60, 0, 56], [-4, 0, 78], [-68, 0, 62],
    [-108, -2, 12], [-94, -6, -50], [-38, -11, -80], [34, -14, -76], [110, -15, -66], [182, -15, -56], [236, -14, -8], [240, -11, 62], [206, -7, 126], [146, -1, 160],
    [80, 5, 186], [6, 10, 200], [-74, 12, 194], [-154, 12, 178], [-216, 12, 132], [-242, 12, 60], [-242, 12, -20], [-240, 11, -104], [-216, 10, -170],
  ],
  ramps: [{ at: 0.075, len: 14, h: 2.4 }, { at: 0.232, len: 10, h: 1.8, kick: 4, fork: true }, { at: 0.748, len: 14, h: 2.8 }],
  boxes: [0.034, 0.118, [0.2, 22], 0.292, 0.41, [0.68, 22], 0.79, 0.93],
  flowers: [0.055, [0.18, 22], 0.205, 0.31, 0.425, 0.488, [0.655, 22], 0.73, 0.83, 0.95],
  crossing: { from: 0.9, every: 0.011, count: 3 },
  bridges: [{ from: 0.142, to: 0.186 }],
  open: [{ from: 0.34, to: 0.396, side: -1, deep: 16 }],
  holes: [{ at: 0.352, len: 5, lat: 3.4, w: 5.5 }, { at: 0.374, len: 5, lat: -3, w: 5.5 }, { at: 0.67, len: 4.5, lat: 20, w: 4.2 }],
  forks: [
    // The platform with the train, or the shops on the floor above.
    { from: 0.134, to: 0.28, side: 1, off: 22, w: 5, rise: 5.5, bots: 0.45 },
    // Escalators, or the lift shaft that is still being built.
    { from: 0.6, to: 0.722, side: 1, off: 22, w: 5, rise: 4 },
  ],
  wide: [{ from: 0.78, to: 0.86, side: 1, w: 17.5 }],
  soft: [{ from: 0.322, to: 0.334, lat: [-8, -1] }, { from: 0.4, to: 0.408, lat: [1, 8] }, { from: 0.872, to: 0.884, lat: [-8, -1] }],
  specials: [
    { kind: 'train', from: 0.152, to: 0.262, lat: -5, long: 34, v: 22, every: 18, wait: 3 },
    { kind: 'train', from: 0.44, to: 0.56, lat: 5, long: 34, v: 25, every: 16.5, wait: 2.5 },
    { kind: 'belt', from: 0.622, to: 0.702, lanes: [{ lat: -5, w: 4.6, v: 6 }, { lat: 0, w: 4.6, v: 6 }, { lat: 5, w: 4.6, v: -5 }] },
    { kind: 'pads', spots: [{ at: 0.182, lat: 3 }, { at: 0.246, lat: 3 }, { at: 0.36, lat: -4.5 }, { at: 0.386, lat: 4 }, { at: 0.82, lat: 13 }] },
  ],
}
