import type { MapDef } from '../track'

export const christkindl: MapDef & { id: 'christkindl' } = {
  id: 'christkindl',
  name: 'Nürnberg',
  note: 'Christkindlesmarkt in the snow. Mind nutcrackers and the river.',
  level: 'medium',
  points: [
    [0, 0, -100], [56, 0, -102], [104, 1, -86], [108, 4, -38], [70, 7, -14], [68, 11, 26], [108, 14, 56], [108, 17, 104], [62, 18, 126],
    [8, 18, 126], [-46, 16, 122], [-98, 12, 112], [-122, 8, 66], [-88, 4, 28], [-92, 2, -16], [-136, 1, -44], [-120, 0, -92], [-58, 0, -98],
  ],
  ramps: [{ at: 0.6, len: 11, h: 1.9 }],
  boxes: [0.06, 0.2, 0.4, 0.55, 0.74, 0.9],
  flowers: [0.02, 0.12, 0.25, 0.33, 0.44, 0.67, 0.78, 0.95],
  crossing: { from: 0.84, every: 0.013, count: 3 },
  open: [{ from: 0.106, to: 0.158, side: -1, deep: 4, wet: true }, { from: 0.708, to: 0.764, side: 1, deep: 4, wet: true }],
  wide: [{ from: 0.626, to: 0.692, side: 1, w: 14.5 }],
  soft: [{ from: 0.436, to: 0.454, lat: [-8, -1] }, { from: 0.792, to: 0.808, lat: [0, 8] }],
  specials: [
    { kind: 'jaws', at: 0.505, lats: [-5.3, 0, 5.3], every: 3.6, shut: 0.42 },
    { kind: 'pendulum', at: 0.312, every: 3.6, reach: 7, r: 1.7 },
    { kind: 'roll', from: 0.195, to: 0.28, lats: [4.6, -4.6], v: 8, r: 1.5 },
    { kind: 'pads', spots: [{ at: 0.08, lat: 0 }, { at: 0.658, lat: 11.5 }, { at: 0.925, lat: 3 }] },
    { kind: 'strike', every: 5, r: 2.4, spots: [{ at: 0.02, lat: -4 }, { at: 0.035, lat: 4 }, { at: 0.05, lat: 0 }] },
  ],
}
