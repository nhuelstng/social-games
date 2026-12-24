import type { MapDef } from '../track'

export const alm: MapDef & { id: 'alm' } = {
  id: 'alm',
  name: 'Almabtrieb',
  note: 'Village, lake and pasture. Bounce off the haystacks, mind the cows.',
  scale: 1.4,
  points: [
    [0, 0, 62], [-50, 0, 64], [-96, 2, 46], [-112, 6, 6], [-80, 11, -22], [-98, 16, -62], [-58, 20, -96], [-6, 17, -82],
    [12, 13, -46], [46, 10, -42], [72, 8, -82], [114, 4, -62], [110, 2, -10], [80, 1, 18], [86, 0, 50], [45, 0, 66],
  ],
  ramps: [{ at: 0.662, len: 11, h: 1.9 }],
  boxes: [0.075, 0.29, 0.5, 0.745, 0.88],
  flowers: [0.02, 0.13, 0.2, 0.36, 0.45, 0.57, 0.8, 0.93],
  crossing: { from: 0.415, every: 0.014, count: 4 },
  special: { kind: 'hay', at: 0.338, lats: [-4.4, 4.4], r: 2.3, up: 13 },
}
