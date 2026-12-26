import type { MapDef } from '../track'

/** The table leans: the further up, the higher. That keeps the crossing level, too. */
const lean = (x: number, z: number): [number, number, number] => [x, (z + 230) * 0.055, z]

export const flipper: MapDef & { id: 'flipper' } = {
  id: 'flipper',
  name: 'Wirtshausflipper',
  note: 'You are the ball. Bumpers, flippers, three lanes of multiball, and the table is tilted.',
  level: 'complex',
  points: [
    lean(232, -120), lean(234, -60), lean(234, 10), lean(234, 80), lean(226, 150), lean(184, 206), lean(120, 224), lean(50, 226), lean(-30, 226), lean(-110, 224), lean(-180, 202),
    lean(-222, 150), lean(-226, 80), lean(-206, 14), lean(-160, -30), lean(-100, -50), lean(-40, -54), lean(30, -52), lean(98, -34), lean(140, 14), lean(142, 78), lean(104, 130),
    lean(40, 146), lean(-30, 138), lean(-72, 96), lean(-64, 44), lean(-42, -4), lean(-36, -54), lean(-40, -110), lean(-80, -156), lean(-140, -150), lean(-196, -128), lean(-232, -160),
    lean(-210, -206), lean(-150, -222), lean(-70, -222), lean(20, -222), lean(110, -222), lean(182, -216), lean(224, -178),
  ],
  ramps: [{ at: 0.2, len: 11, h: 1.8, kick: 5, fork: -1 }, { at: 0.309, len: 13, h: 2.4 }],
  boxes: [0.06, [0.172, 22], [0.172, -22], 0.281, 0.45, 0.532, 0.71, [0.868, 22]],
  flowers: [0.045, 0.118, [0.215, 22], 0.27, 0.352, 0.47, 0.6, 0.692, 0.79, 0.96],
  crossing: { from: 0.342, every: 0.009, count: 2 },
  open: [{ from: 0.735, to: 0.764, side: -1, deep: 8.5 }],
  holes: [{ at: 0.893, len: 5.5, lat: 0, w: 5.5 }, { at: 0.081, len: 5, lat: -4, w: 5 }],
  forks: [
    // Multiball: three lanes at once.
    { from: 0.139, to: 0.262, side: -1, off: 22, w: 5, rise: 5, bots: 0.3 },
    { from: 0.139, to: 0.262, side: 1, off: 22, w: 5, bots: 0.3 },
    // The outlane, past the drain.
    { from: 0.828, to: 0.942, side: 1, off: 22, w: 4.6, gap: { deep: 9 }, bots: 0.4 },
  ],
  wide: [{ from: 0.482, to: 0.528, side: 1, w: 15 }],
  soft: [{ from: 0.293, to: 0.302, lat: [1, 8] }, { from: 0.543, to: 0.551, lat: [-8, -1] }, { from: 0.774, to: 0.783, lat: [1, 8] }],
  specials: [
    {
      kind: 'bumpers', r: 1.7,
      spots: [{ at: 0.168, lat: -4 }, { at: 0.18, lat: 3.6 }, { at: 0.193, lat: -1.5 }, { at: 0.206, lat: 4.4 }, { at: 0.218, lat: -4.2 }, { at: 0.494, lat: -3.4 }, { at: 0.506, lat: 3 }, { at: 0.866, lat: -3.6 }, { at: 0.877, lat: 3.6 }, { at: 0.724, lat: 0 }],
    },
    { kind: 'launch', up: 9, v: 42, spots: [{ at: 0.017, lat: -4.6 }, { at: 0.017, lat: 0 }, { at: 0.017, lat: 4.6 }] },
    { kind: 'bars', posts: [{ at: 0.57, lat: 0, r: 5.6, every: 2.8, arms: 1 }, { at: 0.915, lat: 0, r: 5.6, every: -2.8, arms: 1 }] },
    { kind: 'plates', at: 0.636, len: 32, row: 4, cols: [-5.4, 0, 5.4], every: 4.4, gone: 0.27 },
    { kind: 'roll', from: 0.36, to: 0.462, lats: [-4.7, 4.7], v: 11, r: 1.6 },
    { kind: 'pads', spots: [{ at: 0.19, lat: 22 }, { at: 0.104, lat: 0 }, { at: 0.402, lat: 0 }, { at: 0.506, lat: 12 }, { at: 0.85, lat: 0 }, { at: 0.89, lat: 22 }] },
  ],
}
