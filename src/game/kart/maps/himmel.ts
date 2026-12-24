import type { MapDef } from '../track'

export const himmel: MapDef & { id: 'himmel' } = {
  id: 'himmel',
  name: 'Luja sog i',
  note: 'A Bavarian in heaven. Rainbow road, no beer, hardly any gravity.',
  points: [
    [0, 10, -110], [64, 10, -112], [122, 14, -92], [140, 20, -40], [100, 26, -10], [58, 28, 14], [78, 24, 58], [124, 20, 92], [96, 18, 138],
    [36, 20, 128], [4, 24, 84], [-22, 28, 40], [-68, 26, 38], [-92, 22, 84], [-140, 18, 92], [-160, 14, 40], [-120, 12, 0], [-104, 16, -44], [-134, 14, -86], [-92, 11, -122], [-46, 10, -112],
  ],
  ramps: [{ at: 0.27, len: 12, h: 2.2, kick: 7 }, { at: 0.475, len: 11, h: 1.9 }, { at: 0.73, len: 12, h: 2.2, kick: 7 }],
  boxes: [0.05, 0.22, 0.4, 0.58, 0.79, 0.92],
  flowers: [0.02, 0.1, 0.18, 0.34, 0.44, 0.62, 0.85, 0.96],
  crossing: { from: 0.66, every: 0.012, count: 3 },
  special: { kind: 'float', from: 0.725, to: 0.81, g: 0.42 },
}
