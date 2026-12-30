import type { MapDef } from '../track'

export const himmel: MapDef & { id: 'himmel' } = {
  id: 'himmel',
  name: 'Luja sog i',
  note: 'A Bavarian in heaven. Rainbow road, no beer, no railing.',
  level: 'medium',
  points: [
    [0, 10, -110], [64, 10, -112], [122, 14, -92], [140, 20, -40], [100, 26, -10], [58, 28, 14], [78, 24, 58], [124, 20, 92], [96, 18, 138],
    [36, 20, 128], [4, 24, 84], [-22, 28, 40], [-68, 26, 38], [-92, 22, 84], [-140, 18, 92], [-160, 14, 40], [-120, 12, 0], [-104, 16, -44], [-134, 14, -86], [-92, 11, -122], [-46, 10, -112],
  ],
  ramps: [{ at: 0.27, len: 12, h: 2.2, kick: 7 }, { at: 0.475, len: 11, h: 1.9 }, { at: 0.73, len: 12, h: 2.2, kick: 7 }],
  boxes: [0.05, 0.22, 0.4, 0.58, 0.79, 0.92],
  flowers: [0.02, 0.1, 0.21, 0.34, 0.44, 0.62, 0.85, 0.895],
  crossing: { from: 0.66, every: 0.012, count: 3 },
  open: [{ from: 0.108, to: 0.172, side: 0, deep: 14 }, { from: 0.318, to: 0.352, side: -1, deep: 14 }, { from: 0.375, to: 0.432, side: 0, deep: 14 }, { from: 0.512, to: 0.556, side: 0, deep: 14 }, { from: 0.752, to: 0.785, side: -1, deep: 14 }],
  wide: [{ from: 0.632, to: 0.71, side: 1, w: 17 }],
  soft: [{ from: 0.236, to: 0.25, lat: [1.5, 8] }, { from: 0.585, to: 0.6, lat: [-8, -1] }],
  holes: [{ at: 0.192, len: 5, lat: 0, w: 5.5 }, { at: 0.936, len: 5, lat: -3.8, w: 5.5 }, { at: 0.956, len: 5, lat: 3.8, w: 5.5 }],
  specials: [
    { kind: 'float', from: 0.725, to: 0.81, g: 0.42 },
    { kind: 'wind', from: 0.36, to: 0.44, push: 5.5, every: 5 },
    { kind: 'pads', spots: [{ at: 0.066, lat: 0 }, { at: 0.142, lat: -4 }, { at: 0.142, lat: 4 }, { at: 0.672, lat: 13 }, { at: 0.87, lat: 0 }] },
    { kind: 'rings', spots: [{ at: 0.2895, lat: -3.8, up: 4.6 }, { at: 0.2895, lat: 3.8, up: 4.6 }] },
    { kind: 'strike', every: 6, r: 2.4, spots: [{ at: 0.6, lat: 4 }, { at: 0.615, lat: -4 }, { at: 0.63, lat: 0 }] },
  ],
}
