import type { MapDef } from '../track'

export const brenner: MapDef & { id: 'brenner' } = {
  id: 'brenner',
  name: 'Stau am Brenner',
  note: 'Scheiß Ösiland, sprengts euch weg! Toll gates, a very high bridge, and a jam.',
  level: 'complex',
  points: [
    [-240, 28, -70], [-242, 28, -10], [-238, 28, 55], [-205, 29, 104], [-150, 30, 118], [-90, 30, 118], [0, 30, 118], [80, 30, 118], [150, 31, 112],
    [206, 32, 82], [236, 33, 30], [240, 33, -40], [238, 33, -120], [213, 34, -186], [160, 35, -222], [100, 35, -216], [62, 33, -172], [76, 30, -112],
    [126, 26, -74], [160, 20, -22], [148, 14, 32], [100, 9, 56], [58, 5, 84], [48, 3, 130], [46, 3, 172], [0, 3, 214], [-46, 4, 172], [-48, 5, 118],
    [-50, 7, 60], [-72, 11, 2], [-122, 15, -34], [-138, 19, -96], [-116, 22, -156], [-150, 25, -212], [-206, 27, -212], [-238, 28, -150],
  ],
  ramps: [{ at: 0.336, len: 12, h: 2, kick: 5, fork: true }, { at: 0.776, len: 14, h: 2.6 }],
  boxes: [0.08, [0.17, -20], 0.25, [0.322, -21], 0.395, [0.49, -24], 0.612, 0.752, 0.915],
  flowers: [0.018, [0.151, -20], 0.19, 0.284, [0.345, 0], [0.43, -24], 0.45, 0.58, 0.71, 0.86],
  crossing: { from: 0.945, every: 0.011, count: 3 },
  bridges: [{ from: 0.118, to: 0.232 }],
  open: [{ from: 0.126, to: 0.224, side: 0, deep: 34 }, { from: 0.548, to: 0.602, side: -1, deep: 14 }],
  forks: [
    // Twin bridge: the narrow one is a building site.
    { from: 0.114, to: 0.226, side: -1, off: 20, w: 4.2, gap: { deep: 34 }, bots: 0.35 },
    // The old road round the jam.
    { from: 0.274, to: 0.388, side: -1, off: 21, w: 5, rise: 4.5 },
    // Shaft of the base tunnel. The rock in it is blown up every few seconds.
    { from: 0.404, to: 0.528, side: -1, off: 24, w: 5, rise: -6, bots: 0.8 },
  ],
  wide: [{ from: 0.655, to: 0.727, side: 1, w: 17.5 }, { from: 0.805, to: 0.866, side: 1, w: 18 }],
  soft: [{ from: 0.262, to: 0.273, lat: [1, 8] }, { from: 0.632, to: 0.646, lat: [-8, -1] }, { from: 0.503, to: 0.512, lat: [-24, -18.5] }],
  specials: [
    { kind: 'jam', from: 0.303, to: 0.368, every: 13 },
    { kind: 'toll', at: 0.056, lats: [-5.4, 0, 5.4], every: 3.6, up: 0.55 },
    { kind: 'blast', at: 0.468, lat: -24, w: 8, every: 14, shut: 0.45 },
    { kind: 'wind', from: 0.13, to: 0.22, push: 5, every: 5.5 },
    { kind: 'roll', from: 0.79, to: 0.9, lats: [-4.6, 4.6, 0], v: 9, r: 1.5 },
    { kind: 'pads', spots: [{ at: 0.33, lat: 0 }, { at: 0.355, lat: 0 }, { at: 0.142, lat: -21 }, { at: 0.16, lat: -19 }, { at: 0.186, lat: -21 }, { at: 0.692, lat: 13 }, { at: 0.835, lat: 14 }] },
    { kind: 'strike', every: 6, r: 2.4, spots: [{ at: 0.655, lat: 4 }, { at: 0.668, lat: -4 }, { at: 0.681, lat: 0 }, { at: 0.694, lat: 4.5 }] },
  ],
}
