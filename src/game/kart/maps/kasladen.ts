import type { MapDef } from '../track'

export const kasladen: MapDef & { id: 'kasladen' } = {
  id: 'kasladen',
  name: 'Kasladen',
  note: 'A mouse’s dream. Through the holes in the Emmentaler.',
  points: [
    [0, 0, -96], [54, 0, -98], [108, 0, -88], [130, 1, -42], [104, 3, 0], [108, 5, 46], [134, 6, 88], [110, 6, 126], [60, 5, 131],
    [8, 5, 131], [-38, 4, 126], [-56, 3, 90], [-34, 2, 52], [-56, 1, 18], [-108, 1, 34], [-146, 0, 8], [-132, 0, -44], [-100, 0, -88],
    [-50, 0, -97],
  ],
  ramps: [{ at: 0.81, len: 12, h: 2.2, kick: 6 }],
  boxes: [0.06, 0.24, 0.385, 0.55, 0.76, 0.9],
  flowers: [0.02, 0.1, 0.2, 0.31, 0.57, 0.66, 0.72, 0.95],
  crossing: { from: 0.15, every: 0.013, count: 3 },
  special: {
    kind: 'cheese',
    walls: [
      { at: 0.416, holes: [{ lat: -4.2, r: 3.1 }, { lat: 4.2, r: 3.1 }] },
      { at: 0.44, holes: [{ lat: 0.4, r: 3.4 }] },
      { at: 0.464, holes: [{ lat: -4.6, r: 2.8 }, { lat: 3.6, r: 3.2 }] },
      { at: 0.488, holes: [{ lat: -1.4, r: 3.3 }] },
    ],
  },
}
