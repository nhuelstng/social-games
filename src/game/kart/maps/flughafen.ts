import type { MapDef } from '../track'

export const flughafen: MapDef & { id: 'flughafen' } = {
  id: 'flughafen',
  name: 'Zehn Minuten',
  note: 'From the main station, äh, to the airport. Four crossings on the apron, and you take off once per lap.',
  level: 'complex',
  points: [
    [-130, 4, -226], [-60, 4, -227], [20, 4, -227], [100, 4, -226], [172, 5, -214], [222, 7, -170], [238, 10, -100], [240, 10, -30], [236, 8, 40],
    [206, 5, 92], [150, 4, 110], [80, 4, 112], [0, 4, 112], [-80, 4, 112], [-150, 4, 114], [-206, 4, 134], [-226, 4, 180], [-194, 4, 220], [-140, 4, 222],
    [-92, 4, 196], [-76, 4, 150], [-74, 4, 112], [-74, 4, 60], [-68, 4, 4], [-32, 4, -34], [16, 4, -40], [66, 4, -34], [102, 4, 2], [104, 4, 56], [104, 4, 112], [104, 4, 160],
    [84, 4, 206], [44, 4, 220], [14, 4, 190], [12, 4, 150], [12, 4, 112], [12, 4, 50], [14, 4, -36], [10, 4, -92], [-30, 4, -132], [-96, 4, -138], [-160, 4, -128], [-216, 4, -140], [-236, 4, -184], [-200, 4, -222],
  ],
  ramps: [{ at: 0.05, len: 11, h: 1.8, kick: 4, fork: -1 }, { at: 0.884, len: 14, h: 2.6 }],
  boxes: [[0.04, 22], [0.04, -22], 0.128, 0.228, 0.332, 0.455, 0.612, 0.852],
  flowers: [0.018, [0.07, 22], 0.118, 0.238, 0.298, 0.41, 0.525, 0.65, 0.79, 0.915],
  crossing: { from: 0.7, every: 0.011, count: 3 },
  open: [{ from: 0.426, to: 0.468, side: -1, deep: 3.5, wet: true }],
  forks: [
    // Departures upstairs, the baggage belt straight on, or the garage.
    { from: 0.01, to: 0.108, side: -1, off: 22, w: 5, rise: 5, bots: 0.33 },
    { from: 0.01, to: 0.108, side: 1, off: 22, w: 5, rise: -4, bots: 0.33 },
  ],
  wide: [{ from: 0.396, to: 0.42, side: 1, w: 15 }],
  soft: [{ from: 0.224, to: 0.232, lat: [1, 8] }, { from: 0.55, to: 0.558, lat: [-8, -1] }, { from: 0.93, to: 0.938, lat: [1, 8] }],
  holes: [{ at: 0.62, len: 5, lat: 3.6, w: 5.5 }],
  specials: [
    { kind: 'launch', up: 17, v: 42, spots: [{ at: 0.266, lat: -4.6 }, { at: 0.266, lat: 0 }, { at: 0.266, lat: 4.6 }] },
    { kind: 'belt', from: 0.04, to: 0.082, lanes: [{ lat: -5, w: 4.6, v: -5 }, { lat: 0, w: 4.6, v: 7 }, { lat: 5, w: 4.6, v: -5 }] },
    { kind: 'toll', at: 0.12, lats: [-5.4, 0, 5.4], every: 3.6, up: 0.55 },
    { kind: 'train', from: 0.145, to: 0.215, lat: 5, long: 40, v: 34, every: 11, wait: 1.6 },
    { kind: 'wind', from: 0.322, to: 0.342, push: 8, every: 4.4 },
    { kind: 'roll', from: 0.47, to: 0.56, lats: [-4.7, 4.7], v: 9, r: 1.3 },
    { kind: 'roll', from: 0.775, to: 0.845, lats: [4.7, -4.7], v: 9, r: 1.3 },
    { kind: 'pads', spots: [{ at: 0.056, lat: 22 }, { at: 0.076, lat: 22 }, { at: 0.18, lat: -3 }, { at: 0.36, lat: 0 }, { at: 0.41, lat: 12 }, { at: 0.665, lat: 0 }, { at: 0.75, lat: 0 }] },
  ],
}
