// Everything that can be tuned: the eight peoples, who and what they can raise, what it
// costs. A new people is one entry in PEOPLES plus its special unit, its creature and its
// wonder (models: ui/bavaria/units.ts, houses.ts). The order of UNITS and BUILDINGS is
// part of saved games: append, don't sort.

/** Brotzeit, wood, salt, and the stories people tell each other. */
export const RES = ['food', 'wood', 'salt', 'lore'] as const
export type Res = (typeof RES)[number]
/** Food, wood, salt, lore. */
export type Cost = readonly [number, number, number, number]

export type UnitClass = 'folk' | 'foot' | 'shot' | 'horse' | 'siege' | 'holy' | 'myth'
export type UnitId =
  | 'leit' | 'dackl' | 'wehr' | 'schuetz' | 'reiter' | 'boeller' | 'pfarrer'
  | 'gebirgsschuetz' | 'waldler' | 'ritter' | 'landsknecht' | 'landsturm' | 'mandl' | 'hammerherr' | 'lipizzaner'
  | 'wolpertinger' | 'habergeiss' | 'drud' | 'wildmandl' | 'tatzelwurm' | 'krampus' | 'lindwurm' | 'basilisk'
export type BuildingId = 'hof' | 'haus' | 'stadl' | 'acker' | 'wirtshaus' | 'schiess' | 'stall' | 'schmiede' | 'turm' | 'wunder'
export type PeopleId = 'oberbayern' | 'niederbayern' | 'franken' | 'schwaben' | 'tirol' | 'salzburg' | 'steiermark' | 'wien'
export type PowerId = 'freibier' | 'wolfauslassen' | 'kirchweih' | 'fugger' | 'lawine' | 'schnuerlregen' | 'kernoel' | 'walzer'

export interface UnitDef {
  name: string
  about: string
  cls: UnitClass
  hp: number
  atk: number
  /** Tiles; under 1.5 is hand to hand. */
  range: number
  /** Seconds between blows. */
  cool: number
  /** Tiles per second. */
  speed: number
  /** Against hand to hand, against everything that flies. */
  armour: readonly [number, number]
  cost: Cost
  /** Seconds to raise. */
  time: number
  pop: number
  sight: number
  age: number
  from: BuildingId
  /** Times the damage against these. */
  versus?: Partial<Record<UnitClass | 'building', number>>
  /** The blow also hits others this close to the target. */
  splash?: number
  /** What a hit leaves behind, for so many seconds. */
  leaves?: { fx: Fx; for: number }
  /** Hit points a second, always. */
  heals?: number
  /** Ignores armour. */
  pierce?: boolean
  /** First blow after a rest counts this many times. */
  charge?: number
}
/** Things that can be wrong (or right) with somebody for a while. */
export const FX = ['stun', 'slow', 'weak', 'venom', 'flee', 'rain', 'oil', 'cheer', 'brief'] as const
export type Fx = (typeof FX)[number]

const c = (food: number, wood = 0, salt = 0, lore = 0): Cost => [food, wood, salt, lore]

export const UNITS: Record<UnitId, UnitDef> = {
  leit: { name: 'Villager', about: 'Gathers, builds, repairs and spins yarns.', cls: 'folk', hp: 45, atk: 3, range: 0.9, cool: 1.5, speed: 1.9, armour: [0, 0], cost: c(50), time: 9, pop: 1, sight: 6, age: 1, from: 'hof' },
  dackl: { name: 'Dachshund', about: 'Runs ahead and sniffs out the land. Bites ankles at best.', cls: 'horse', hp: 60, atk: 2, range: 0.9, cool: 1.2, speed: 3.3, armour: [0, 2], cost: c(40), time: 8, pop: 1, sight: 9, age: 1, from: 'hof' },
  wehr: { name: 'Village guard', about: 'Pitchforks. Cheap, and horses hate them.', cls: 'foot', hp: 62, atk: 6, range: 1.1, cool: 1.4, speed: 1.9, armour: [0, 0], cost: c(45, 25), time: 9, pop: 1, sight: 6, age: 1, from: 'schiess', versus: { horse: 2.6 } },
  schuetz: { name: 'Crossbow', about: 'Shoots from afar, good against people on foot.', cls: 'shot', hp: 38, atk: 6, range: 5.5, cool: 1.8, speed: 1.9, armour: [0, 0], cost: c(20, 45), time: 10, pop: 1, sight: 7, age: 1, from: 'schiess', versus: { foot: 1.5 } },
  reiter: { name: 'Rider', about: 'Fast and sturdy. Rides down shooters and cannons.', cls: 'horse', hp: 112, atk: 9, range: 1.1, cool: 1.5, speed: 3, armour: [1, 1], cost: c(75, 0, 35), time: 14, pop: 1, sight: 7, age: 2, from: 'stall', versus: { shot: 1.6, siege: 2 } },
  boeller: { name: 'Böller cannon', about: 'Made for salutes. Knocks down houses just as well.', cls: 'siege', hp: 70, atk: 18, range: 7.5, cool: 4.5, speed: 1.1, armour: [0, 4], cost: c(0, 130, 90), time: 22, pop: 3, sight: 8, age: 3, from: 'schmiede', versus: { building: 6 }, splash: 1.2 },
  pfarrer: { name: 'Priest', about: 'Heals whoever is hurt nearby and drives out creatures.', cls: 'holy', hp: 50, atk: 5, range: 4.5, cool: 1.8, speed: 1.8, armour: [0, 0], cost: c(40, 0, 60), time: 14, pop: 1, sight: 7, age: 2, from: 'wirtshaus', versus: { myth: 8 }, pierce: true },

  gebirgsschuetz: { name: 'Mountain rifleman', about: 'Feather on the hat, very long rifle, no hurry.', cls: 'shot', hp: 54, atk: 13, range: 8, cool: 2.4, speed: 1.9, armour: [0, 0], cost: c(40, 40, 30), time: 13, pop: 1, sight: 9, age: 3, from: 'schiess', versus: { foot: 1.4 } },
  waldler: { name: 'Forest axeman', about: 'Fells spruces, guards and front doors.', cls: 'foot', hp: 105, atk: 11, range: 1.1, cool: 1.5, speed: 2, armour: [1, 0], cost: c(70, 40), time: 12, pop: 1, sight: 6, age: 3, from: 'schiess', versus: { building: 2.4, horse: 1.3 } },
  ritter: { name: 'Imperial knight', about: 'Iron from head to hoof. Expensive, and knows it.', cls: 'horse', hp: 185, atk: 14, range: 1.1, cool: 1.6, speed: 2.7, armour: [3, 2], cost: c(100, 0, 75), time: 17, pop: 1, sight: 7, age: 3, from: 'stall', versus: { shot: 1.4, siege: 2 } },
  landsknecht: { name: 'Landsknecht', about: 'Slashed sleeves and a sword for both hands. Hits everybody around.', cls: 'foot', hp: 76, atk: 7, range: 1.2, cool: 1.6, speed: 2, armour: [1, 0], cost: c(65, 0, 45), time: 12, pop: 1, sight: 6, age: 3, from: 'schiess', splash: 1.1, versus: { horse: 1.4 } },
  landsturm: { name: 'Landsturm', about: 'Farmers with straightened scythes, running downhill.', cls: 'foot', hp: 70, atk: 11, range: 1.2, cool: 1.3, speed: 2.5, armour: [0, 1], cost: c(60, 30), time: 9, pop: 1, sight: 7, age: 3, from: 'schiess', versus: { horse: 1.5 } },
  mandl: { name: 'Untersberg dwarf', about: 'Slept inside the mountain for ages. Small, slow, hard as rock.', cls: 'foot', hp: 140, atk: 11, range: 1, cool: 1.5, speed: 1.8, armour: [3, 5], cost: c(55, 0, 45), time: 12, pop: 1, sight: 5, age: 3, from: 'schiess', versus: { horse: 1.6 } },
  hammerherr: { name: 'Hammer smith', about: 'Forges iron from the Erzberg. Armour does not impress him.', cls: 'foot', hp: 115, atk: 19, range: 1.1, cool: 2.1, speed: 1.8, armour: [2, 1], cost: c(65, 0, 45), time: 13, pop: 1, sight: 6, age: 3, from: 'schiess', versus: { building: 1.6, horse: 1.3 }, pierce: true },
  lipizzaner: { name: 'Lipizzaner', about: 'White, fast, perfectly schooled. The first kick counts triple.', cls: 'horse', hp: 130, atk: 11, range: 1.1, cool: 1.4, speed: 3.5, armour: [1, 2], cost: c(90, 0, 50), time: 15, pop: 1, sight: 8, age: 3, from: 'stall', versus: { shot: 1.5, siege: 2 }, charge: 3 },

  wolpertinger: { name: 'Wolpertinger', about: 'Hare, duck, deer, very bad mood. Its wounds close as you watch.', cls: 'myth', hp: 330, atk: 20, range: 1.3, cool: 0.9, speed: 3.4, armour: [1, 2], cost: c(120, 0, 0, 60), time: 24, pop: 4, sight: 8, age: 3, from: 'wirtshaus', heals: 4, versus: { shot: 1.4 } },
  habergeiss: { name: 'Habergeiß', about: 'Three-legged goat with a beak. Its bleating turns knees to butter.', cls: 'myth', hp: 380, atk: 24, range: 1.4, cool: 1.5, speed: 2.4, armour: [2, 2], cost: c(120, 0, 0, 60), time: 24, pop: 4, sight: 7, age: 3, from: 'wirtshaus', splash: 1.8, leaves: { fx: 'slow', for: 4 } },
  drud: { name: 'Drud', about: 'Sits on your chest at night. Whoever she touches can barely lift an arm.', cls: 'myth', hp: 300, atk: 24, range: 4, cool: 1.5, speed: 2.2, armour: [1, 4], cost: c(120, 0, 0, 60), time: 24, pop: 4, sight: 8, age: 3, from: 'wirtshaus', splash: 1.2, leaves: { fx: 'weak', for: 5 } },
  wildmandl: { name: 'Wild man', about: 'Dressed in moss, strong as a landslide, dances when he wins.', cls: 'myth', hp: 520, atk: 28, range: 1.4, cool: 1.7, speed: 1.9, armour: [3, 5], cost: c(130, 0, 0, 60), time: 26, pop: 4, sight: 6, age: 3, from: 'wirtshaus', splash: 1.3, heals: 1 },
  tatzelwurm: { name: 'Tatzelwurm', about: 'Cat in front, snake behind, and its breath is poison.', cls: 'myth', hp: 360, atk: 18, range: 2.5, cool: 1.4, speed: 2.4, armour: [2, 3], cost: c(120, 0, 0, 60), time: 24, pop: 4, sight: 7, age: 3, from: 'wirtshaus', splash: 1.4, leaves: { fx: 'venom', for: 5 } },
  krampus: { name: 'Krampus', about: 'Horns, chains, birch rod. Knows exactly who was naughty.', cls: 'myth', hp: 370, atk: 28, range: 1.4, cool: 1.3, speed: 2.5, armour: [2, 1], cost: c(130, 0, 0, 60), time: 24, pop: 4, sight: 7, age: 3, from: 'wirtshaus', splash: 1.4, versus: { folk: 2 } },
  lindwurm: { name: 'Lindwurm', about: 'The dragon they built Klagenfurt on top of. Eats barns.', cls: 'myth', hp: 620, atk: 40, range: 2.6, cool: 2.2, speed: 1.5, armour: [4, 4], cost: c(180, 0, 0, 85), time: 32, pop: 6, sight: 7, age: 3, from: 'wirtshaus', splash: 1.5, versus: { building: 2.5 } },
  basilisk: { name: 'Basilisk', about: 'Hatched in a Viennese well. Do not look it in the eye.', cls: 'myth', hp: 310, atk: 22, range: 4.5, cool: 2, speed: 2.1, armour: [1, 3], cost: c(120, 0, 0, 60), time: 24, pop: 4, sight: 8, age: 3, from: 'wirtshaus', leaves: { fx: 'stun', for: 1.6 } },
}
export const UNIT_IDS = Object.keys(UNITS) as UnitId[]

export interface BuildingDef {
  name: string
  about: string
  /** Tiles along each side. */
  size: number
  hp: number
  cost: Cost
  /** Seconds of work for one villager. */
  work: number
  age: number
  pop: number
  sight: number
  /** Shoots at whoever comes near. */
  atk?: number
  range?: number
  cool?: number
}
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  hof: { name: 'Village square', about: 'Raises villagers, takes in everything, moves you on to the next age. Lose your last one and you are out.', size: 4, hp: 2600, cost: c(0, 300, 200), work: 80, age: 3, pop: 10, sight: 9, atk: 9, range: 7, cool: 1.1 },
  haus: { name: 'Farmhouse', about: 'Beds for eight more.', size: 2, hp: 480, cost: c(0, 50), work: 14, age: 1, pop: 8, sight: 4 },
  stadl: { name: 'Barn', about: 'Villagers drop off what they carry. Put it next to trees or salt.', size: 2, hp: 480, cost: c(0, 60), work: 14, age: 1, pop: 0, sight: 5 },
  acker: { name: 'Field', about: 'Feeds you for good. One villager each, close to a barn or the square.', size: 2, hp: 160, cost: c(0, 50), work: 8, age: 1, pop: 0, sight: 2 },
  wirtshaus: { name: 'Wirtshaus', about: 'Up to six villagers tell stories here and earn lore. Priests and creatures turn up too.', size: 3, hp: 950, cost: c(0, 110, 30), work: 26, age: 1, pop: 0, sight: 6 },
  schiess: { name: 'Shooting club', about: 'Raises people on foot and shooters.', size: 3, hp: 1050, cost: c(0, 120), work: 26, age: 1, pop: 0, sight: 6 },
  stall: { name: 'Stable', about: 'Raises riders.', size: 3, hp: 1050, cost: c(0, 130, 30), work: 26, age: 2, pop: 0, sight: 6 },
  schmiede: { name: 'Smithy', about: 'Better weapons, better armour, and cannons.', size: 3, hp: 950, cost: c(0, 120, 40), work: 26, age: 2, pop: 0, sight: 5 },
  turm: { name: 'Watchtower', about: 'Shoots at whoever comes near.', size: 1, hp: 850, cost: c(0, 50, 90), work: 26, age: 2, pop: 0, sight: 9, atk: 10, range: 7.5, cool: 1.5 },
  wunder: { name: 'Wonder', about: 'Finish it and keep it standing for three minutes, and you have won.', size: 5, hp: 4200, cost: c(600, 800, 800, 100), work: 210, age: 4, pop: 0, sight: 9 },
}
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[]
/** Where gathered things go. */
export const TAKES_IN: BuildingId[] = ['hof', 'stadl']
export const STORYTELLERS = 6
export const WONDER_S = 180
export const POP_MAX = 70

// ---------- ages and upgrades ----------

export const AGES = [
  { name: 'Time of Farmers', short: 'I', cost: c(0), time: 0 },
  { name: 'Time of Markets', short: 'II', cost: c(400), time: 26 },
  { name: 'Time of Legends', short: 'III', cost: c(600, 0, 250), time: 34 },
  { name: 'Time of Kings', short: 'IV', cost: c(900, 0, 600, 50), time: 42 },
] as const

export const TECHS = {
  tools: { name: 'Better tools', about: 'Villagers gather 15% more.', from: 'hof', costs: [c(100, 100), c(180, 180), c(300, 300)], time: 22 },
  arms: { name: 'Sharper weapons', about: 'Everybody who fights hits 15% harder.', from: 'schmiede', costs: [c(100, 0, 70), c(200, 0, 150), c(340, 0, 280)], time: 24 },
  armour: { name: 'Thicker armour', about: 'One less damage from every blow, 5% more health.', from: 'schmiede', costs: [c(90, 0, 60), c(180, 0, 140), c(320, 0, 260)], time: 24 },
} as const
export type TechId = keyof typeof TECHS
export const TECH_IDS = Object.keys(TECHS) as TechId[]
/** Level n (from 0) needs this age. */
export const techAge = (level: number) => level + 2

// ---------- what a people can call upon ----------

export interface PowerDef {
  name: string
  about: string
  /** Tiles around the spot; 0 = no spot needed. */
  radius: number
  /** Seconds it lasts. */
  for: number
}
export const POWERS: Record<PowerId, PowerDef> = {
  freibier: { name: 'Free beer', about: 'Your people in the circle are patched up and hit faster for 15 seconds.', radius: 5, for: 15 },
  wolfauslassen: { name: 'Wolfauslassen', about: 'Giant cowbells. Every enemy in the circle runs for 6 seconds.', radius: 5.5, for: 6 },
  kirchweih: { name: 'Kirchweih', about: 'Eight tipsy fairgoers join the fight on the spot. They go home after 50 seconds.', radius: 2, for: 50 },
  fugger: { name: 'Fugger’s loan', about: '80 food, 80 wood and 50 salt, at once. Nobody mentions interest.', radius: 0, for: 0 },
  lawine: { name: 'Avalanche', about: 'Snow from above: heavy damage to enemies in the circle, also to houses.', radius: 4, for: 1 },
  schnuerlregen: { name: 'Schnürlregen', about: 'Salzburg rain. For 18 seconds nobody hostile in the circle can shoot, and all of them are slow.', radius: 7, for: 18 },
  kernoel: { name: 'Pumpkin seed oil', about: 'Enemies in the circle slip: very slow, and every blow hurts a third more, for 12 seconds.', radius: 5, for: 12 },
  walzer: { name: 'Vienna waltz', about: 'Every enemy in the circle has to dance for 7 seconds.', radius: 5, for: 7 },
}
export const POWER_COST = 45
export const POWER_AGE = 2
/** Seconds until it can be called again. */
export const POWER_REST = 110

// ---------- the peoples ----------

export interface PeopleDef {
  name: string
  from: 'Bavaria' | 'Austria'
  /** Two lines for the lobby. */
  about: string
  perks: string[]
  special: UnitId
  creature: UnitId
  power: PowerId
  wonder: string
  /** What the village square is called. */
  town: string
  /** Times what villagers bring in. */
  gather?: Partial<Record<Res, number>>
  /** Times the cost. */
  buildings?: Partial<Record<BuildingId | 'all', number>>
  techs?: number
  ages?: number
  creatures?: number
  /** Times hit points / speed of raising, per class. */
  hp?: Partial<Record<UnitClass, number>>
  quick?: Partial<Record<UnitClass, number>>
  armour?: number
  range?: number
  /** Hit points a second for everybody who hasn't been hit lately. */
  mends?: number
  /** What 100 of something buys; usually 70. */
  trade?: number
  towers?: number
}
export const PEOPLES: Record<PeopleId, PeopleDef> = {
  oberbayern: {
    name: 'Upper Bavaria', from: 'Bavaria', town: 'Tölz',
    about: 'Beer, brass bands and riflemen with feathers on their hats.',
    perks: ['Stories earn 40% more lore', 'Wirtshaus at half price', 'Soldiers recover quickly by themselves'],
    special: 'gebirgsschuetz', creature: 'wolpertinger', power: 'freibier', wonder: 'Neuschwanstein',
    gather: { lore: 1.4 }, buildings: { wirtshaus: 0.5 }, mends: 2.6,
  },
  niederbayern: {
    name: 'Lower Bavaria', from: 'Bavaria', town: 'Straubing',
    about: 'Endless fields along the Danube, and a forest where nobody goes at night.',
    perks: ['Food comes in 15% faster', 'Fields at half price', 'Farmhouses sleep more: 10 beds'],
    special: 'waldler', creature: 'habergeiss', power: 'wolfauslassen', wonder: 'Walhalla',
    gather: { food: 1.15 }, buildings: { acker: 0.5 },
  },
  franken: {
    name: 'Franconia', from: 'Bavaria', town: 'Nürnberg',
    about: 'Armourers, imperial knights and strong opinions about being called Bavarian.',
    perks: ['Smithy upgrades at half price', 'People on foot have 8% more health'],
    special: 'ritter', creature: 'drud', power: 'kirchweih', wonder: 'Nuremberg Castle',
    techs: 0.5, hp: { foot: 1.08 },
  },
  schwaben: {
    name: 'Swabia', from: 'Bavaria', town: 'Augsburg',
    about: 'Thrifty builders with the richest banker in the world.',
    perks: ['All buildings 5% cheaper', 'Trades 100 for 80 instead of 70'],
    special: 'landsknecht', creature: 'wildmandl', power: 'fugger', wonder: 'Augsburg Town Hall',
    buildings: { all: 0.95 }, trade: 80,
  },
  tirol: {
    name: 'Tyrol', from: 'Austria', town: 'Innsbruck',
    about: 'Every valley its own militia, every child a good shot.',
    perks: ['Shooters and towers reach 1 tile further', 'Shooters are ready 15% sooner'],
    special: 'landsturm', creature: 'tatzelwurm', power: 'lawine', wonder: 'Golden Roof',
    range: 1, quick: { shot: 1.15 },
  },
  salzburg: {
    name: 'Salzburg', from: 'Austria', town: 'Hallein',
    about: 'Rich in salt, watched by a fortress, visited by Krampus.',
    perks: ['Salt comes in 40% faster', 'Creatures cost 20% less', 'Towers and squares are 25% stronger'],
    special: 'mandl', creature: 'krampus', power: 'schnuerlregen', wonder: 'Hohensalzburg',
    gather: { salt: 1.4 }, creatures: 0.8, towers: 1.25,
  },
  steiermark: {
    name: 'Styria & Carinthia', from: 'Austria', town: 'Graz',
    about: 'Iron from the Erzberg, pumpkins from the south and a dragon in the coat of arms.',
    perks: ['Everybody who fights has 1 more armour', 'Wood comes in 8% faster'],
    special: 'hammerherr', creature: 'lindwurm', power: 'kernoel', wonder: 'Graz Clock Tower',
    armour: 1, gather: { wood: 1.08 },
  },
  wien: {
    name: 'Vienna', from: 'Austria', town: 'Vienna',
    about: 'White horses, coffee, waltzes and something in the well.',
    perks: ['New ages cost 45% less', 'Riders are ready a third sooner', 'Riders have 25% more health'],
    special: 'lipizzaner', creature: 'basilisk', power: 'walzer', wonder: 'St. Stephen’s',
    ages: 0.55, quick: { horse: 1.5 }, hp: { horse: 1.25 },
  },
}
export const PEOPLE_IDS = Object.keys(PEOPLES) as PeopleId[]
export const isPeople = (x: unknown): x is PeopleId => typeof x === 'string' && Object.hasOwn(PEOPLES, x)

const times = (cost: Cost, k: number): Cost => (k === 1 ? cost : (cost.map((n) => Math.round((n * k) / 5) * 5) as unknown as Cost))
export const buildingCost = (p: PeopleId, b: BuildingId): Cost => {
  const k = PEOPLES[p].buildings
  return times(BUILDINGS[b].cost, k?.[b] ?? (b === 'wunder' ? 1 : (k?.all ?? 1)))
}
export const unitCost = (p: PeopleId, u: UnitId): Cost => times(UNITS[u].cost, UNITS[u].cls === 'myth' ? (PEOPLES[p].creatures ?? 1) : 1)
export const techCost = (p: PeopleId, t: TechId, level: number): Cost => times(TECHS[t].costs[level], TECHS[t].from === 'schmiede' ? (PEOPLES[p].techs ?? 1) : 1)
/** `age` is the one to reach, 2 to 4. */
export const ageCost = (p: PeopleId, age: number): Cost => times(AGES[age - 1].cost, PEOPLES[p].ages ?? 1)
export const bedsIn = (p: PeopleId, b: BuildingId) => (b === 'haus' && p === 'niederbayern' ? 10 : BUILDINGS[b].pop)
export const buildingHp = (p: PeopleId, b: BuildingId) => Math.round(BUILDINGS[b].hp * (b === 'turm' || b === 'hof' ? (PEOPLES[p].towers ?? 1) : 1))

/** What a building can raise for this people, in the order of the buttons. */
export function raises(p: PeopleId, b: BuildingId): UnitId[] {
  const { special, creature } = PEOPLES[p]
  return UNIT_IDS.filter((u) => UNITS[u].from === b && (UNITS[u].age < 3 || u === 'boeller' || u === special || u === creature))
}
