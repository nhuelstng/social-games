import type { MapDef } from '../track'

export const rauhnacht: MapDef & { id: 'rauhnacht' } = {
  id: 'rauhnacht',
  name: 'Rauhnacht',
  note: 'Snow, torches and Perchten. The pond is frozen, mostly.',
  level: 'medium',
  points: [
    [0, 8, -120], [60, 8, -124], [120, 6, -102], [142, 3, -48], [108, 1, 0], [126, 0, 52], [92, 0, 106], [38, 2, 98], [22, 4, 46],
    [-18, 6, 26], [-48, 8, 66], [-94, 11, 112], [-150, 13, 78], [-142, 14, 14], [-94, 15, -18], [-118, 13, -70], [-76, 10, -116],
  ],
  ramps: [{ at: 0.3, len: 11, h: 1.9 }, { at: 0.6, len: 11, h: 1.9 }],
  boxes: [0.06, 0.24, 0.45, 0.66, 0.86],
  flowers: [0.02, 0.13, 0.2, 0.36, 0.5, 0.57, 0.78, 0.93],
  crossing: { from: 0.7, every: 0.013, count: 3 },
  open: [{ from: 0.342, to: 0.392, side: -1, deep: 3.5, wet: true }, { from: 0.735, to: 0.79, side: -1, deep: 18 }],
  wide: [{ from: 0.462, to: 0.524, side: -1, w: 14 }],
  soft: [{ from: 0.262, to: 0.28, lat: [-8, -1.5] }, { from: 0.628, to: 0.646, lat: [1, 8] }],
  holes: [{ at: 0.538, len: 5.5, lat: -3.6, w: 5.5 }, { at: 0.578, len: 5.5, lat: 3.6, w: 5.5 }],
  specials: [
    { kind: 'ice', from: 0.522, to: 0.592 },
    { kind: 'roll', from: 0.4, to: 0.462, lats: [4.4, -4.4], v: 8, r: 1.6 },
    { kind: 'pads', spots: [{ at: 0.09, lat: -3 }, { at: 0.225, lat: 3 }, { at: 0.93, lat: 0 }] },
  ],
}
