import type { MapDef } from '../track'

export const wiesn: MapDef & { id: 'wiesn' } = {
  id: 'wiesn',
  name: 'Wiesn',
  note: 'Beer tents and a looping coaster. Take the Teufelsrad on the right.',
  points: [
    [-40, 0, -90], [30, 0, -92], [100, 0, -88], [138, 1, -58], [118, 2, -26], [62, 3, -24], [6, 2, -26], [-22, 4, 6], [10, 7, 34], [66, 10, 32],
    [120, 5, 44], [132, 2, 88], [88, 0, 112], [20, 0, 108], [-60, 0, 112], [-120, 0, 98], [-144, 0, 50], [-122, 0, 4], [-140, 0, -44], [-108, 0, -86],
  ],
  ramps: [{ at: 0.485, len: 12, h: 2.2, kick: 6 }, { at: 0.86, len: 11, h: 1.9 }],
  boxes: [0.06, 0.27, 0.44, 0.65, 0.93],
  flowers: [0.02, 0.12, 0.24, 0.32, 0.41, 0.56, 0.7, 0.8],
  crossing: { from: 0.67, every: 0.014, count: 4 },
  special: { kind: 'disc', at: 0.757, r: 7.2, spin: 2 },
}
