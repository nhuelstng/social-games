import type { MapDef } from '../track'

export const schloss: MapDef & { id: 'schloss' } = {
  id: 'schloss',
  name: 'Neuschwanstein',
  note: 'Through the throne room, round the tower, over the gorge, and across a lake by swan.',
  level: 'complex',
  points: [
    [-40, 4, -200], [30, 4, -201], [100, 5, -195], [158, 8, -166], [184, 12, -112], [186, 15, -50], [180, 18, 10], [160, 21, 62],
    [146, 23, 100], [138.5, 25.2, 118.5], [120, 26.6, 126], [101.5, 28, 118.5], [94, 29.4, 100], [101.5, 30.8, 81.5], [120, 32.2, 74], [138.5, 33.6, 81.5], [146, 35, 100], [138.5, 36.4, 118.5],
    [112, 37.5, 134], [60, 38, 136], [0, 38, 134], [-62, 38, 128], [-120, 37, 108], [-162, 34, 64], [-178, 29, 6], [-160, 24, -50], [-108, 19, -76],
    [-54, 14, -58], [-26, 10, -4], [-24, 7, 62], [-26, 5, 130], [-32, 4, 184], [-78, 4, 228], [-140, 4, 226], [-206, 4, 192], [-238, 4, 124], [-244, 4, 44], [-240, 4, -46], [-224, 4, -128],
    [-174, 4, -184], [-108, 4, -200],
  ],
  ramps: [{ at: 0.321, len: 13, h: 2.2 }, { at: 0.505, len: 10, h: 1.8, kick: 4, fork: true }, { at: 0.586, len: 14, h: 2.6 }],
  boxes: [0.05, [0.166, 23], 0.207, 0.311, 0.412, [0.447, 23], 0.62, 0.742, [0.856, 23]],
  flowers: [0.022, [0.14, 23], 0.198, 0.265, 0.362, [0.468, 23], 0.535, 0.632, [0.806, 23], 0.968],
  crossing: { from: 0.905, every: 0.011, count: 3 },
  bridges: [{ from: 0.238, to: 0.402 }],
  open: [
    { from: 0.243, to: 0.3, side: -1, deep: 16 }, { from: 0.338, to: 0.395, side: 0, deep: 34 }, { from: 0.772, to: 0.868, side: 1, deep: 1.3, wet: true },
  ],
  forks: [
    // Through the throne room, or across the yard under the bell.
    { from: 0.098, to: 0.196, side: 1, off: 23, w: 5.4, rise: 4 },
    // The hunters' path, while the coaches come up the main road.
    { from: 0.424, to: 0.552, side: 1, off: 23, w: 5, rise: -4 },
    // A jetty along the lake.
    { from: 0.754, to: 0.886, side: 1, off: 23, w: 4.6, gap: { deep: 1.3, wet: true }, bots: 0.5 },
  ],
  wide: [{ from: 0.892, to: 0.95, side: 1, w: 17 }],
  soft: [{ from: 0.072, to: 0.086, lat: [-8, -1] }, { from: 0.482, to: 0.492, lat: [18, 23] }, { from: 0.954, to: 0.964, lat: [1, 8] }],
  specials: [
    { kind: 'ferry', at: 0.684, len: 36, w: 5.6, boats: [{ lat: -4.3, reach: 2.4, every: 7 }, { lat: 4.3, reach: 2.4, every: 7 }] },
    { kind: 'pendulum', at: 0.15, every: 4.4, reach: 5, r: 1.6 },
    { kind: 'wind', from: 0.34, to: 0.392, push: 5.5, every: 5 },
    { kind: 'roll', from: 0.43, to: 0.548, lats: [-4.7, 4.7, 0], v: 9, r: 1.4, l: 3.2 },
    { kind: 'pads', spots: [{ at: 0.252, lat: 4.6 }, { at: 0.279, lat: 4.6 }, { at: 0.472, lat: 0 }, { at: 0.516, lat: 0 }, { at: 0.794, lat: 22 }, { at: 0.826, lat: 24.4 }, { at: 0.842, lat: 21.6 }, { at: 0.92, lat: 13 }] },
  ],
}
