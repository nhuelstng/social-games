import type { MapDef } from '../track'

export const dungeon: MapDef & { id: 'dungeon' } = {
  id: 'dungeon',
  name: 'Gottkönig Maggus Dungeon',
  note: 'Lava of sweet mustard, turning skewers of Nürnberger, and a throne that stays in Bavaria.',
  level: 'complex',
  points: [
    [-60, 8, -222], [0, 8, -222], [70, 9, -220], [140, 11, -212], [196, 13, -180], [216, 14, -120], [218, 14, -50], [218, 14, 30], [214, 14, 100],
    [190, 13, 168], [130, 12, 204], [60, 11, 212], [-10, 10, 212], [-76, 9, 200], [-122, 8, 158], [-128, 7, 104], [-94, 5, 66], [-40, 3, 54], [30, 3, 54],
    [96, 3, 44], [134, 3, 0], [122, 3, -56], [70, 3, -84], [18, 3, -62], [0, 3, -10], [0, 3, 54], [0, 4, 112], [-34, 10, 146], [-84, 15, 142],
    [-136, 17.5, 124], [-190, 18, 104], [-228, 17, 60], [-236, 16, 0], [-234, 14, -70], [-226, 11, -140], [-190, 9, -196], [-126, 8, -220],
  ],
  ramps: [{ at: 0.147, len: 11, h: 1.8, kick: 4, fork: -1 }, { at: 0.956, len: 13, h: 2.4 }],
  boxes: [0.03, [0.165, -22], [0.165, 22], 0.281, 0.392, 0.516, 0.72, 0.822],
  flowers: [0.012, 0.112, [0.205, -22], [0.215, 22], 0.268, 0.43, 0.56, 0.668, 0.735, 0.935],
  crossing: { from: 0.448, every: 0.01, count: 2 },
  bridges: [{ from: 0.752, to: 0.802 }],
  open: [{ from: 0.758, to: 0.796, side: 0, deep: 14 }, { from: 0.352, to: 0.374, side: -1, deep: 6, wet: true }],
  holes: [{ at: 0.3385, len: 5.5, lat: 0, w: 5.5 }],
  forks: [
    // Three ways through the throne hall: up through the sausage kitchen, past the throne, or over the lava to the wardrobe.
    { from: 0.129, to: 0.247, side: -1, off: 22, w: 5, rise: 5, bots: 0.3 },
    { from: 0.129, to: 0.247, side: 1, off: 22, w: 4.8, gap: { deep: 1.5, wet: true }, bots: 0.3 },
    // Past the skewers, on a ledge.
    { from: 0.832, to: 0.916, side: -1, off: 21, w: 4.4, gap: { deep: 1.5, wet: true }, bots: 0.4 },
  ],
  wide: [{ from: 0.535, to: 0.582, side: 1, w: 15 }],
  soft: [{ from: 0.104, to: 0.112, lat: [-8, -1] }, { from: 0.402, to: 0.411, lat: [1, 8] }, { from: 0.7, to: 0.708, lat: [-8, -1] }],
  specials: [
    { kind: 'bars', posts: [{ at: 0.052, lat: 0, r: 5.6, every: 3.4, arms: 2 }, { at: 0.082, lat: 0, r: 5.6, every: -3, arms: 2 }, { at: 0.862, lat: 0, r: 5.8, every: 3, arms: 2 }, { at: 0.888, lat: 0, r: 5.8, every: -2.6, arms: 2 }] },
    { kind: 'plates', at: 0.302, len: 40, row: 5, cols: [-5.4, 0, 5.4], every: 5, gone: 0.28 },
    { kind: 'press', at: 0.176, lats: [-5.3, 0, 5.3], every: 4.2, down: 0.34 },
    { kind: 'press', at: 0.2, lats: [5.3, 0, -5.3], every: 3.6, down: 0.34 },
    { kind: 'launch', up: 14, v: 40, spots: [{ at: 0.3305, lat: 0 }] },
    { kind: 'pendulum', at: 0.638, every: 3.8, reach: 5.4, r: 1.7 },
    { kind: 'roll', from: 0.53, to: 0.62, lats: [-4.7, 4.7, 0], v: 9, r: 1.3 },
    { kind: 'pads', spots: [{ at: 0.19, lat: -22 }, { at: 0.183, lat: 20.5 }, { at: 0.199, lat: 23.5 }, { at: 0.478, lat: 0 }, { at: 0.56, lat: 12 }, { at: 0.75, lat: 3 }, { at: 0.875, lat: -21 }] },
  ],
}
