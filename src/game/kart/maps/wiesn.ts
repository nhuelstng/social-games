import type { MapDef } from '../track'

export const wiesn: MapDef & { id: 'wiesn' } = {
  id: 'wiesn',
  name: 'Wiesn',
  note: 'Beer tents, a swing boat and a coaster without a fence.',
  level: 'simple',
  points: [
    [-40, 0, -90], [30, 0, -92], [100, 0, -88], [138, 1, -58], [118, 2, -26], [62, 3, -24], [6, 2, -26], [-22, 4, 6], [10, 7, 34], [66, 10, 32],
    [120, 5, 44], [132, 2, 88], [88, 0, 112], [20, 0, 108], [-60, 0, 112], [-120, 0, 98], [-144, 0, 50], [-122, 0, 4], [-140, 0, -44], [-108, 0, -86],
  ],
  ramps: [{ at: 0.485, len: 12, h: 2.2, kick: 6 }, { at: 0.86, len: 11, h: 1.9 }],
  boxes: [0.06, 0.27, 0.44, 0.65, 0.93],
  flowers: [0.02, 0.12, 0.24, 0.32, 0.41, 0.56, 0.7, 0.8],
  crossing: { from: 0.67, every: 0.014, count: 4 },
  open: [{ from: 0.372, to: 0.432, side: 0, deep: 7 }],
  wide: [{ from: 0.133, to: 0.2, side: 1, w: 15 }],
  soft: [{ from: 0.532, to: 0.548, lat: [-8, -1] }, { from: 0.822, to: 0.838, lat: [0, 8] }],
  specials: [
    { kind: 'disc', at: 0.757, r: 7.2, spin: 2 },
    { kind: 'pendulum', at: 0.3, every: 3.4, reach: 7, r: 1.7 },
    { kind: 'pads', spots: [{ at: 0.115, lat: 0 }, { at: 0.168, lat: 12 }, { at: 0.36, lat: 4 }, { at: 0.915, lat: -3 }] },
    { kind: 'rings', spots: [{ at: 0.5027, lat: -3.8, up: 3.9 }, { at: 0.5027, lat: 3.8, up: 3.9 }] },
  ],
}
