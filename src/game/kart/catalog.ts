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
  { id: 'maggus', name: 'Maggus', note: 'Gottkaiser, by his own decree. Posts every Bratwurst.', color: '#6a2a8a' },
  { id: 'sechzger', name: 'Sechzger', note: 'Lion for life. Knows how losing feels and turns up anyway.', color: '#3f8fc9' },
  { id: 'justus', name: 'BWL Justus', note: 'Third semester. Does not overtake, he scales.', color: '#1b2a49' },
  { id: 'bedienung', name: 'Bedienung', note: 'Twelve Maß in one go, straight through the crowd.', color: '#b0305c' },
  { id: 'preiss', name: 'Da Preiß', note: 'Up from Hamburg, down in sandals. Says Moin to everyone.', color: '#c4501f' },
  { id: 'frater', name: 'Frater Bock', note: 'Monk and brewer. Lives on strong beer all through Lent.', color: '#5b3a1e' },
  { id: 'oachkatzl', name: 'Oachkatzl', note: 'Squirrel. If you can’t pronounce it, you can’t catch it.', color: '#a8441a' },
  { id: 'oma', name: 'D’Oma', note: 'Licence since 1951. Still sees no reason for a second gear.', color: '#54467a' },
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
  { id: 'sled', name: 'Hornschlitten', note: 'Hay sled. Light and nimble, first off the line.', stats: V(27.05, 1.6, 1.52, 0.75, 1.05) },
  { id: 'barrel', name: 'Bierfass', note: 'Two hectolitres. Slow to start, a menace downhill.', stats: V(28.1, 0.95, 1.3, 1.4, 0.95) },
  { id: 'log', name: 'Baumstamm', note: 'Drifts wide and rings the bell early.', stats: V(27.5, 1.1, 1.32, 1.15, 1.3) },
  { id: 'basket', name: 'Kohlenkraxn', note: 'Glowing coals under the seat. Sprints out of every spin.', stats: V(27.1, 1.8, 1.46, 0.85, 1.0) },
  { id: 'cheese', name: 'Kaswagerl', note: 'Turns on a five-cent piece. Holds up badly in a shove.', stats: V(27.1, 1.3, 1.62, 0.7, 1.1) },
  { id: 'swan', name: 'Schwan', note: 'Royal and fast, with the turning circle of a castle.', stats: V(28.0, 1.05, 1.27, 1.1, 1.0) },
  { id: 'bulldog', name: 'Bulldog', note: 'A tractor. Nobody pushes it off the road.', stats: V(27.6, 1.0, 1.3, 1.7, 0.9) },
  { id: 'haxn', name: 'Haxn', note: 'Pork knuckle with proper crackling. Heavy, and lies that way.', stats: V(28.0, 1.0, 1.32, 1.5, 1.0) },
  { id: 'hendl', name: 'Hoibs Hendl', note: 'Half a chicken, so half the weight. On lemon wheels.', stats: V(27.05, 1.65, 1.54, 0.7, 1.05) },
  { id: 'loewe', name: 'Löwe', note: 'The one from the coat of arms. Fast, proud, no reverse.', stats: V(27.95, 1.1, 1.3, 1.25, 1.05) },
  { id: 'gondel', name: 'Skigondel', note: 'Came off its cable and kept going. Swings nicely into a drift.', stats: V(27.2, 1.2, 1.45, 0.95, 1.2) },
  { id: 'leberkas', name: 'Leberkas', note: 'In a Semmel. Second breakfast. Soft in the middle, good at everything else.', stats: V(27.3, 1.35, 1.44, 0.95, 1.0) },
  { id: 'scooter', name: 'Autoscooter', note: 'Straight from the Wiesn. Made for being pushed, and for pushing back.', stats: V(27.2, 1.45, 1.5, 1.55, 0.95) },
  { id: 'ofen', name: 'Kachelofen', note: 'Already hot, so it’s off quickly. Weighs as much as the parlour.', stats: V(27.2, 1.5, 1.33, 1.6, 0.95) },
  { id: 'sbahn', name: 'S-Bahn', note: 'Very fast, once it comes. It comes late.', stats: V(28.15, 0.9, 1.28, 1.3, 0.95) },
] as const
export type VehicleId = (typeof VEHICLES)[number]['id']

/** Order matters: the index travels over the wire. Append only. */
export const ITEMS = [
  { id: 'knoedel', name: 'Knödel', note: 'Rolls straight on and bounces off the fences.' },
  { id: 'wurst', name: 'Weißwurscht', note: 'Finds the next one ahead of you, or behind you. Works after twelve o’clock too.' },
  { id: 'brezn', name: 'Brezn', note: 'Flies out and comes back, so it can hit twice. It returns to you once.' },
  { id: 'glocke', name: 'Kuhglockn', note: 'One loud clang. Everyone close to you spins.' },
  { id: 'haut', name: 'Zuzlhaut', note: 'The peeled skins of a pair of Weißwürscht. Whoever drives over one slips.' },
  { id: 'foehn', name: 'Föhn', note: 'Warm tailwind. A long boost, and a headache for everyone else.' },
  { id: 'edelweiss', name: 'Edelweiß', note: 'Six seconds in which nothing stops you. Touch others to spin them.' },
  { id: 'mass', name: 'A Maß', note: 'Foam all over the screens of everyone ahead of you, or of everyone behind.' },
  { id: 'blasmusi', name: 'Blasmusi', note: 'A brass band marches up to the leader and plays until they fall over.' },
  { id: 'schnupf', name: 'Schnupftabak', note: 'Three pinches, three sneezes, three boosts.' },
  { id: 'filzl', name: 'Bierfilzl', note: 'Three beer mats, thrown flat and fast. They don’t bounce, so aim.' },
  { id: 'hendl', name: 'Gockl', note: 'Lets three cockerels loose on the road. They go where they like.' },
  { id: 'dackel', name: 'Wachdackl', note: 'Rides along for a while and bites off the next thing that would hit you.' },
  { id: 'senf', name: 'Süßer Senf', note: 'A big puddle of sweet mustard. Whoever drives in, crawls out.' },
  { id: 'hakl', name: 'Fingerhakln', note: 'Hooks the one ahead, pulls them back and you forward.' },
  { id: 'goassl', name: 'Goaßl', note: 'One crack of the whip and somebody else’s item is yours.' },
  { id: 'radi', name: 'Radi-Raketn', note: 'A radish with a fuse, only for those far behind. Flies you over everything, back to the others.' },
] as const
export type ItemId = (typeof ITEMS)[number]['id']

/** Two flowers from up there. */
export const TEAMS = [
  { name: 'Enzian', color: '#2456c8' },
  { name: 'Almrausch', color: '#d0306f' },
] as const

export const driver = (id: DriverId) => DRIVERS.find((d) => d.id === id)!
export const vehicle = (id: VehicleId) => VEHICLES.find((v) => v.id === id)!
export const itemIndex = (id: ItemId) => ITEMS.findIndex((i) => i.id === id)

/** Those that can be used more than once. Weißwürscht come in pairs, and so do their skins. */
export const usesOf = (id: ItemId) => (id === 'schnupf' || id === 'filzl' ? 3 : id === 'haut' ? 2 : 1)

/** How often each item turns up at the front, in midfield and at the back; in between it blends. At the front
 * you get what lies in the way of others, in midfield what gets you one place up, at the back what brings you home. */
const ODDS: Record<ItemId, [front: number, mid: number, back: number]> = {
  knoedel: [3, 2.5, 0.4],
  wurst: [0.3, 3, 1.2],
  brezn: [2.5, 2, 0.4],
  glocke: [1.6, 1.6, 0.3],
  haut: [5, 1.5, 0],
  foehn: [0, 1.6, 4],
  edelweiss: [0, 0.6, 3.5],
  mass: [0, 1.2, 1.2],
  blasmusi: [0, 0.6, 2],
  schnupf: [0.3, 2.5, 2.5],
  filzl: [2.5, 2.6, 0.4],
  hendl: [2, 1.4, 0.3],
  dackel: [3, 1.2, 0],
  senf: [3, 0.8, 0],
  hakl: [0, 2, 1.5],
  goassl: [0.8, 1.6, 0.8],
  radi: [0, 0, 4.5],
}
/** Where an item turns up most: 0 at the front, 1 in midfield, 2 at the back. */
/** What also goes the other way when you hold down. */
export const BOTH_WAYS: ReadonlySet<ItemId> = new Set<ItemId>(['knoedel', 'wurst', 'brezn', 'haut', 'mass', 'filzl', 'hendl', 'senf', 'goassl'])
export const homeOf = (id: ItemId) => ODDS[id].indexOf(Math.max(...ODDS[id]))
/** The Radi is for those who have really lost touch, metres behind the leader. */
export const LOST = 90
/** `place` 0 = leader … 1 = last, `gap` metres behind the leader. Last but right behind them is only half as far back. */
export function drawItem(place: number, rnd: number, gap = Infinity): ItemId {
  const back = place * (0.5 + 0.5 * Math.min(1, gap / LOST)), u = back * 2, from = u < 1 ? 0 : 1
  const w = ITEMS.map(({ id }) => (id === 'radi' && gap < LOST ? 0 : ODDS[id][from] + (ODDS[id][from + 1] - ODDS[id][from]) * (u - from)))
  let r = rnd * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return ITEMS[i].id
  return 'knoedel'
}
