// Who drives, in what, and what they throw. Drivers are looks and voices only;
// everything that changes how a kart drives sits in the vehicle.

export const DRIVERS = [
  { id: 'zenzi', name: 'Zenzi', note: 'Lead cow. Wears the wreath and expects right of way.', color: '#a3202b' },
  { id: 'wolpi', name: 'Wolpi', note: 'Wolpertinger. Science denies him, he overtakes anyway.', color: '#1f6fc4' },
  { id: 'alte', name: 'Die Alte', note: 'The Sau from the Schafkopf table. Always trump.', color: '#2f6b34' },
  { id: 'waldi', name: 'Waldi', note: 'Dachshund. Short legs, long memory.', color: '#c4690f' },
  { id: 'kramperl', name: 'Kramperl', note: 'Small Krampus, out two months early.', color: '#5a3f63' },
  { id: 'mankei', name: 'Mankei', note: 'Marmot. Slept until Easter, now fully awake.', color: '#8a6200' },
  { id: 'sepp', name: 'Da Sepp', note: 'Lederhosn, Gamsbart, opinions.', color: '#4f5d1f' },
  { id: 'kini', name: 'Da Kini', note: 'The fairy-tale king. Built three castles, brakes for none.', color: '#17417f' },
] as const
export type DriverId = (typeof DRIVERS)[number]['id']

export interface Stats {
  /** Top speed, m/s. */
  top: number
  /** How quickly it gets there. */
  accel: number
  /** Turn rate, rad/s. */
  turn: number
  /** Heavier karts push lighter ones and run faster downhill. */
  weight: number
  /** How fast a drift rings the bell. */
  drift: number
}

const V = (top: number, accel: number, turn: number, weight: number, drift: number): Stats => ({ top, accel, turn, weight, drift })
export const VEHICLES = [
  { id: 'tub', name: 'Badezuber', note: 'The Saturday bath, on wheels. Good at everything.', stats: V(27.4, 1.25, 1.42, 1.0, 1.0) },
  { id: 'sled', name: 'Hornschlitten', note: 'Hay sled. Light and nimble, first off the line.', stats: V(26.9, 1.6, 1.52, 0.75, 1.05) },
  { id: 'barrel', name: 'Bierfass', note: 'Two hectolitres. Slow to start, a menace downhill.', stats: V(28.3, 0.95, 1.3, 1.4, 0.95) },
  { id: 'log', name: 'Baumstamm', note: 'Drifts wide and rings the bell early.', stats: V(27.5, 1.1, 1.32, 1.15, 1.3) },
  { id: 'basket', name: 'Kohlenkraxn', note: 'Glowing coals under the seat. Sprints out of every spin.', stats: V(26.8, 1.8, 1.46, 0.85, 1.0) },
  { id: 'cheese', name: 'Kaswagerl', note: 'Turns on a five-cent piece. Holds up badly in a shove.', stats: V(27.0, 1.3, 1.62, 0.7, 1.1) },
  { id: 'swan', name: 'Schwan', note: 'Royal and fast, with the turning circle of a castle.', stats: V(28.3, 1.05, 1.27, 1.1, 1.0) },
  { id: 'bulldog', name: 'Bulldog', note: 'A tractor. Nobody pushes it off the road.', stats: V(27.6, 1.0, 1.3, 1.7, 0.9) },
] as const
export type VehicleId = (typeof VEHICLES)[number]['id']

/** Order matters: the index travels over the wire. Append only. */
export const ITEMS = [
  { id: 'knoedel', name: 'Knödel', note: 'Rolls straight on and bounces off the fences. Hold down to throw it backwards.' },
  { id: 'wurst', name: 'Weißwurscht', note: 'Finds the next one ahead of you. Works after twelve o’clock too.' },
  { id: 'brezn', name: 'Brezn', note: 'Flies out and comes back, so it can hit twice. It returns to you once.' },
  { id: 'glocke', name: 'Kuhglockn', note: 'One loud clang. Everyone close to you spins.' },
  { id: 'schmalz', name: 'Schmalzhaferl', note: 'Leaves a slick of lard behind you.' },
  { id: 'foehn', name: 'Föhn', note: 'Warm tailwind. A long boost, and a headache for everyone else.' },
  { id: 'edelweiss', name: 'Edelweiß', note: 'Six seconds in which nothing stops you. Touch others to spin them.' },
  { id: 'mass', name: 'A Maß', note: 'Foam all over the screens of everyone ahead of you.' },
  { id: 'blasmusi', name: 'Blasmusi', note: 'A brass band marches up to the leader and plays until they fall over.' },
  { id: 'schnupf', name: 'Schnupftabak', note: 'Three pinches, three sneezes, three boosts.' },
] as const
export type ItemId = (typeof ITEMS)[number]['id']

export const driver = (id: DriverId) => DRIVERS.find((d) => d.id === id)!
export const vehicle = (id: VehicleId) => VEHICLES.find((v) => v.id === id)!
export const itemIndex = (id: ItemId) => ITEMS.findIndex((i) => i.id === id)

/** How often each item turns up, for the leader and for the last kart; in between it blends. */
const ODDS: Record<ItemId, [first: number, last: number]> = {
  knoedel: [3, 2],
  wurst: [0.6, 3],
  brezn: [2.5, 1.5],
  glocke: [2, 1],
  schmalz: [5, 0.3],
  foehn: [0.3, 4],
  edelweiss: [0, 2.6],
  mass: [0, 1.6],
  blasmusi: [0, 1.4],
  schnupf: [0.6, 3],
}
/** `place` 0 = leader … 1 = last. */
export function drawItem(place: number, rnd: number): ItemId {
  const w = ITEMS.map(({ id }) => ODDS[id][0] + (ODDS[id][1] - ODDS[id][0]) * place)
  let r = rnd * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return ITEMS[i].id
  return 'knoedel'
}
