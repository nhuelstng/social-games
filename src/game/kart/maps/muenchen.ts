import type { MapDef } from '../track'

export const muenchen: MapDef & { id: 'muenchen' } = {
  id: 'muenchen',
  name: 'München',
  note: 'City tour on a Föhn day. Catch the wave on the Eisbach.',
  points: [
    [0, 0, -96], [56, 0, -98], [112, 0, -92], [132, 1, -50], [104, 2, -14], [120, 3, 32], [150, 3, 78], [118, 2, 122], [62, 2, 116],
    [36, 1, 74], [2, 1, 52], [-34, 2, 84], [-78, 3, 122], [-132, 2, 106], [-140, 1, 52], [-98, 0, 22], [-88, 0, -20], [-128, 0, -56], [-104, 0, -98], [-52, 0, -98],
  ],
  ramps: [{ at: 0.415, len: 11, h: 1.9 }],
  boxes: [0.06, 0.23, 0.38, 0.57, 0.74, 0.9],
  flowers: [0.02, 0.12, 0.29, 0.47, 0.62, 0.68, 0.8, 0.95],
  crossing: { from: 0.512, every: 0.016, count: 3 },
  special: { kind: 'stream', at: 0.322, len: 12, push: 7 },
}
