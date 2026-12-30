import type { MapDef } from '../track'

export const zugspitze: MapDef & { id: 'zugspitze' } = {
  id: 'zugspitze',
  name: 'Zugspitze',
  note: 'Up from the lake, over the ridge in a thunderstorm, down ahead of the avalanche.',
  level: 'complex',
  points: [
    [0, 4, -230], [80, 4, -232], [160, 5, -226], [226, 9, -188], [238, 16, -116], [196, 23, -62], [124, 28, -56], [50, 34, -80], [-24, 41, -88], [-90, 48, -58],
    [-104, 54, 6], [-60, 58, 54], [14, 60, 56], [86, 60, 40], [160, 58, 30], [222, 54, 68], [230, 47, 140], [180, 40, 196], [100, 33, 214], [20, 27, 200],
    [-50, 21, 176], [-120, 16, 196], [-190, 12, 190], [-236, 9, 130], [-232, 7, 50], [-206, 6, -24], [-222, 5, -100], [-206, 4, -180], [-140, 4, -224], [-70, 4, -230],
  ],
  ramps: [{ at: 0.478, len: 14, h: 2.6 }, { at: 0.745, len: 12, h: 2, kick: 4, fork: 1 }, { at: 0.862, len: 15, h: 3.2, kick: 7.5 }],
  boxes: [0.035, 0.115, [0.235, 23], 0.345, 0.468, 0.62, [0.77, -23], 0.84],
  flowers: [0.06, 0.104, 0.215, [0.262, 23], 0.36, 0.41, 0.54, 0.655, [0.79, 23], 0.905],
  crossing: { from: 0.95, every: 0.008, count: 3 },
  open: [{ from: 0.395, to: 0.462, side: 0, deep: 34 }, { from: 0.915, to: 0.945, side: -1, deep: 1.6, wet: true }],
  holes: [{ at: 0.325, len: 5, lat: 4, w: 5.4 }, { at: 0.336, len: 5, lat: -4, w: 5.4 }],
  forks: [
    { from: 0.186, to: 0.302, side: 1, off: 23, w: 5, rise: 4 },
    { from: 0.7, to: 0.825, side: 1, off: 23, w: 5, rise: 4 },
    { from: 0.7, to: 0.825, side: -1, off: 23, w: 4.8, gap: { deep: 18 }, bots: 0.4 },
  ],
  wide: [{ from: 0.085, to: 0.125, side: -1, w: 17 }],
  soft: [{ from: 0.07, to: 0.08, lat: [1, 8] }, { from: 0.31, to: 0.318, lat: [-8, -1] }, { from: 0.895, to: 0.905, lat: [1, 8] }],
  specials: [
    { kind: 'chase', from: 0.515, to: 0.675, v: 30, every: 17, safe: [[0.548, 0.562], [0.598, 0.612], [0.645, 0.658]] },
    { kind: 'strike', every: 5, r: 2.4, spots: [{ at: 0.4, lat: -4 }, { at: 0.412, lat: 4 }, { at: 0.424, lat: 0 }, { at: 0.436, lat: 4.5 }, { at: 0.448, lat: -4.5 }] },
    { kind: 'train', from: 0.128, to: 0.184, lat: -5, long: 28, v: 17, every: 15, wait: 2.5 },
    { kind: 'roll', from: 0.21, to: 0.288, lats: [-4.7, 4.7, 0], v: 8, r: 1.6, l: 2.4 },
    { kind: 'ice', from: 0.755, to: 0.79 },
    { kind: 'wind', from: 0.398, to: 0.46, push: 4, every: 6 },
    { kind: 'rings', spots: [{ at: 0.8725, lat: -4.2, up: 5 }, { at: 0.8725, lat: 4.2, up: 5 }] },
    { kind: 'pads', spots: [{ at: 0.105, lat: -13 }, { at: 0.2, lat: 0 }, { at: 0.25, lat: 23 }, { at: 0.35, lat: 0 }, { at: 0.53, lat: -4 }, { at: 0.58, lat: 4 }, { at: 0.63, lat: -4 }, { at: 0.8, lat: -22 }] },
  ],
}
