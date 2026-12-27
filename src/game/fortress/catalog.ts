// Everything that can be built, made, worn and sent to the walls. Numbers only live here.
// Times are in seconds, lengths in tiles, speeds in tiles per second.
export const HZ = 10

// ---------- goods ----------
export const GOODS = ['wood', 'stone', 'iron', 'wheat', 'flour', 'hops', 'beer', 'apples', 'cheese', 'bread', 'bows', 'spears', 'swords'] as const
export type Good = (typeof GOODS)[number]
export type Store = 'stock' | 'larder' | 'arms'
/** `price`: what the market wants for one; it pays half of that. */
export const GOOD: Record<Good, { name: string; store: Store; price: number }> = {
  wood: { name: 'Wood', store: 'stock', price: 3 },
  stone: { name: 'Stone', store: 'stock', price: 5 },
  iron: { name: 'Iron', store: 'stock', price: 10 },
  wheat: { name: 'Wheat', store: 'stock', price: 4 },
  flour: { name: 'Flour', store: 'stock', price: 6 },
  hops: { name: 'Hops', store: 'stock', price: 4 },
  beer: { name: 'Beer', store: 'stock', price: 7 },
  apples: { name: 'Apples', store: 'larder', price: 3 },
  cheese: { name: 'Cheese', store: 'larder', price: 3 },
  bread: { name: 'Bread', store: 'larder', price: 3 },
  bows: { name: 'Bows', store: 'arms', price: 14 },
  spears: { name: 'Spears', store: 'arms', price: 8 },
  swords: { name: 'Swords', store: 'arms', price: 26 },
}
export const FOODS = GOODS.filter((g) => GOOD[g].store === 'larder')
/** How many change hands at the market at once. */
export const LOT = 5
export type Cost = Partial<Record<Good | 'gold', number>>

// ---------- buildings ----------
export const BUILDING_IDS = [
  'keep', 'stockpile', 'granary', 'palisade', 'wall', 'tower', 'gate', 'barracks', 'yard', 'kennel',
  'woodcutter', 'quarry', 'mine', 'market', 'orchard', 'dairy', 'wheatfield', 'mill', 'bakery',
  'hopfield', 'brewery', 'tavern', 'house', 'chapel', 'maypole', 'pranger', 'bowyer', 'spearmaker', 'smithy',
] as const
export type BuildingId = (typeof BUILDING_IDS)[number]
export const TABS = ['castle', 'work', 'food', 'town', 'arms'] as const
export type Tab = (typeof TABS)[number]
export interface Job {
  hands: number
  /** Work for one load. */
  secs: number
  /** Fetched from the stockpile first. */
  needs?: [Good, number]
  makes?: [Good, number]
  /** Out in the woods instead of indoors. */
  trees?: boolean
}
export interface Building {
  name: string
  about: string
  tab: Tab | null
  size: number
  hp: number
  cost: Cost
  job?: Job
  /** Has to stand on this. */
  on?: 'stone' | 'iron'
  /** One can walk across it. */
  open?: boolean
  /** Soldiers stand on top, this high. Everything else blocks the way only. */
  top?: number
  /** Metres an archer up here shoots further. */
  far?: number
}
const job = (hands: number, secs: number, needs?: [Good, number], makes?: [Good, number]): Job => ({ hands, secs, ...(needs ? { needs } : {}), ...(makes ? { makes } : {}) })
export const BUILDINGS: Record<BuildingId, Building> = {
  keep: { name: 'Keep', about: 'Home of the lord. If the lord falls, all is lost.', tab: null, size: 4, hp: 9000, cost: {} },
  palisade: { name: 'Palisade', about: 'Stakes in a row. Cheap and quick, but nobody can stand on it.', tab: 'castle', size: 1, hp: 130, cost: { wood: 1 } },
  wall: { name: 'Stone wall', about: 'Archers on top see further and are hard to hit.', tab: 'castle', size: 1, hp: 420, cost: { stone: 1 }, top: 1.6, far: 1.5 },
  gate: { name: 'Gatehouse', about: 'Lets only your people through, whichever way the wall runs. Has stairs. Pours hot beer soup on visitors while there is beer.', tab: 'castle', size: 2, hp: 1300, cost: { stone: 8, wood: 6 }, top: 2.1, far: 2 },
  tower: { name: 'Tower', about: 'The best place for archers, with stairs up to the wall.', tab: 'castle', size: 2, hp: 1700, cost: { stone: 14 }, top: 2.9, far: 3.5 },
  barracks: { name: 'Barracks', about: 'Turns people without work into soldiers. Room for 40 more weapons.', tab: 'castle', size: 3, hp: 900, cost: { wood: 12, stone: 6 } },
  yard: { name: 'Siege yard', about: 'Builds ladders, battering rams and trebuchets.', tab: 'castle', size: 3, hp: 700, cost: { wood: 20, gold: 60 } },
  kennel: { name: 'Dachshund kennel', about: 'Six very brave dogs. Let them out when somebody is at the gate.', tab: 'castle', size: 2, hp: 400, cost: { wood: 10, gold: 50 } },
  stockpile: { name: 'Stockpile', about: 'Room for 120 more of wood, stone, grain and barrels.', tab: 'work', size: 3, hp: 600, cost: { wood: 5 }, open: true },
  woodcutter: { name: 'Woodcutter', about: 'Fells trees nearby. Put it at the edge of the woods.', tab: 'work', size: 2, hp: 260, cost: { wood: 3 }, job: { hands: 1, secs: 6, makes: ['wood', 6], trees: true } },
  quarry: { name: 'Quarry', about: 'Three people break stone. Only on grey rock.', tab: 'work', size: 3, hp: 420, cost: { wood: 15 }, job: job(3, 12, undefined, ['stone', 3]), on: 'stone' },
  mine: { name: 'Iron mine', about: 'Two people dig for iron. Only on red rock.', tab: 'work', size: 2, hp: 420, cost: { wood: 15 }, job: job(2, 14, undefined, ['iron', 1]), on: 'iron' },
  market: { name: 'Market', about: 'Buys and sells everything in lots of five.', tab: 'work', size: 2, hp: 300, cost: { wood: 8 } },
  granary: { name: 'Granary', about: 'Room for 120 more to eat.', tab: 'food', size: 2, hp: 600, cost: { wood: 8 } },
  orchard: { name: 'Orchard', about: 'Apples, and nothing else needed.', tab: 'food', size: 3, hp: 160, cost: { wood: 5 }, job: job(1, 20, undefined, ['apples', 7]), open: true },
  dairy: { name: 'Alpine dairy', about: 'Cows become cheese, more or less.', tab: 'food', size: 3, hp: 220, cost: { wood: 9 }, job: job(1, 17, undefined, ['cheese', 7]), open: true },
  wheatfield: { name: 'Wheat field', about: 'Wheat for the mill.', tab: 'food', size: 3, hp: 160, cost: { wood: 6 }, job: job(1, 20, undefined, ['wheat', 4]), open: true },
  mill: { name: 'Mill', about: 'Wheat becomes flour. One mill keeps up with two fields.', tab: 'food', size: 2, hp: 420, cost: { wood: 12 }, job: job(1, 6, ['wheat', 4], ['flour', 4]) },
  bakery: { name: 'Bakery', about: 'Flour becomes a lot of bread.', tab: 'food', size: 2, hp: 420, cost: { wood: 8 }, job: job(1, 9, ['flour', 2], ['bread', 9]) },
  hopfield: { name: 'Hop garden', about: 'Hops for the brewery.', tab: 'food', size: 3, hp: 160, cost: { wood: 6 }, job: job(1, 20, undefined, ['hops', 4]), open: true },
  brewery: { name: 'Brewery', about: 'Hops become beer.', tab: 'food', size: 2, hp: 420, cost: { wood: 10 }, job: job(1, 9, ['hops', 2], ['beer', 4]) },
  house: { name: 'House', about: 'Beds for eight more.', tab: 'town', size: 2, hp: 320, cost: { wood: 8 } },
  tavern: { name: 'Tavern', about: 'Serves beer to 25 people, and people like that very much.', tab: 'town', size: 2, hp: 420, cost: { wood: 10, gold: 30 }, job: job(1, 14, ['beer', 1]) },
  chapel: { name: 'Chapel', about: 'Comfort for 35 people.', tab: 'town', size: 2, hp: 700, cost: { stone: 10, gold: 40 }, job: job(1, 20) },
  maypole: { name: 'Maypole', about: 'Everybody is happier, and works a little slower. Up to three count.', tab: 'town', size: 1, hp: 120, cost: { wood: 5, gold: 15 } },
  pranger: { name: 'Pillory', about: 'Everybody works faster, and likes you less. Up to three count.', tab: 'town', size: 1, hp: 120, cost: { wood: 5 } },
  spearmaker: { name: 'Spear maker', about: 'Wood becomes spears.', tab: 'arms', size: 2, hp: 420, cost: { wood: 10 }, job: job(1, 11, ['wood', 1], ['spears', 1]) },
  bowyer: { name: 'Bowyer', about: 'Wood becomes bows.', tab: 'arms', size: 2, hp: 420, cost: { wood: 12 }, job: job(1, 13, ['wood', 2], ['bows', 1]) },
  smithy: { name: 'Smithy', about: 'Iron becomes swords.', tab: 'arms', size: 2, hp: 480, cost: { wood: 15, gold: 40 }, job: job(1, 17, ['iron', 1], ['swords', 1]) },
}
/** Pieces of the castle that are drawn as a line. */
export const LINES: readonly BuildingId[] = ['palisade', 'wall']
export const BEDS = 8
export const ROOM = { stock: 120, larder: 120, arms: 40 } as const
/** What the keep holds by itself. */
export const KEEP_ROOM = { stock: 0, larder: 0, arms: 30 } as const
export const SERVES = { tavern: 25, chapel: 35 } as const
/** How far from the keep one may build. */
export const REALM = 24

// ---------- people ----------
export const UNIT_IDS = ['folk', 'lord', 'spear', 'bow', 'sword', 'ladder', 'ram', 'trebuchet', 'dackl', 'wurm'] as const
export type UnitId = (typeof UNIT_IDS)[number]
export type Cls = 'folk' | 'foot' | 'shot' | 'engine' | 'beast'
export interface UnitDef {
  name: string
  about: string
  cls: Cls
  hp: number
  dmg: number
  cool: number
  speed: number
  range?: number
  /** Damage to walls and houses, as a share of `dmg`. */
  siege: number
  /** Share of an arrow's damage that gets through. */
  skin: number
  /** Hits everybody this close to the target as well. */
  splash?: number
  from?: 'barracks' | 'yard'
  cost?: Cost
}
const unit = (name: string, about: string, cls: Cls, hp: number, dmg: number, cool: number, speed: number, siege: number, more: Partial<UnitDef> = {}): UnitDef => ({ name, about, cls, hp, dmg, cool, speed, siege, skin: 1, ...more })
export const UNITS: Record<UnitId, UnitDef> = {
  folk: unit('Peasant', 'Takes whatever work there is.', 'folk', 22, 0, 1, 2.3, 0),
  lord: unit('Lord', 'Defends the keep in person.', 'foot', 750, 24, 1, 1.7, 0, { skin: 0.4 }),
  spear: unit('Spearman', 'Cheap and quick on his feet.', 'foot', 60, 7, 1, 2, 0.45, { from: 'barracks', cost: { spears: 1, gold: 8 } }),
  bow: unit('Archer', 'Belongs on a wall or, better, on a tower.', 'shot', 34, 8, 1.7, 2, 0, { range: 7, from: 'barracks', cost: { bows: 1, gold: 12 } }),
  sword: unit('Swordsman', 'Slow, expensive, and hard to get rid of.', 'foot', 165, 16, 1.1, 1.3, 0.8, { skin: 0.4, from: 'barracks', cost: { swords: 1, gold: 24 } }),
  ladder: unit('Ladder bearer', 'Puts a ladder to the first wall in the way, for everybody.', 'foot', 34, 0, 1, 2.2, 0, { from: 'yard', cost: { wood: 3, gold: 5 } }),
  ram: unit('Battering ram', 'Knocks on the gate. Arrows hardly bother it.', 'engine', 420, 34, 2.4, 0.95, 5, { skin: 0.12, from: 'yard', cost: { wood: 20, gold: 45 } }),
  trebuchet: unit('Trebuchet', 'Throws rocks at walls from far away. Keep it guarded.', 'engine', 170, 30, 6, 0.8, 7, { range: 14, splash: 1.2, skin: 0.5, from: 'yard', cost: { wood: 25, iron: 3, gold: 80 } }),
  dackl: unit('Dachshund', 'Goes for the ankles.', 'beast', 20, 5, 0.7, 3.8, 0, { skin: 0.6 }),
  wurm: unit('Lindwurm', 'Older than the castle, and in a bad mood.', 'beast', 2400, 48, 1.8, 1.05, 3.5, { splash: 1.4, skin: 0.45 }),
}
export const RECRUITS = UNIT_IDS.filter((k) => UNITS[k].from)
export const KENNEL = { dogs: 6, rest: 100, out: 40 } as const
/** The gatehouse: seconds between two pots, reach, damage. */
export const SOUP = { every: 12, reach: 1.6, dmg: 24 } as const

// ---------- how people like it here ----------
export const TAXES = [
  { name: 'Gifts', mood: 4, gold: -1 },
  { name: 'None', mood: 1, gold: 0 },
  { name: 'Low', mood: -2, gold: 1.2 },
  { name: 'Fair', mood: -4, gold: 2.2 },
  { name: 'Harsh', mood: -8, gold: 3.6 },
] as const
export const RATIONS = [
  { name: 'None', mood: -8, eats: 0 },
  { name: 'Half', mood: -3, eats: 0.5 },
  { name: 'Full', mood: 1, eats: 1 },
  { name: 'Double', mood: 5, eats: 2 },
] as const
/** Seconds one portion lasts one person, and between two tax days. */
export const MEAL = 42, TAXDAY = 60
/** Every so many seconds the mood moves by the sum of all reasons. */
export const MOOD_S = 8

// ---------- sieges ----------
/** Who comes with wave `w`, 1 to about 8, at strength 1. */
export function raid(w: number, last: boolean): [UnitId, number][] {
  const n = (x: number) => Math.max(0, x)
  return [
    ['spear', 3 + 2.6 * w], ['bow', w < 2 ? 0 : 1 + 1.7 * w], ['sword', n(w - 3) * 2.2], ['ladder', w < 3 ? 0 : 1 + w / 2],
    ['ram', w < 4 ? 0 : 1 + (w - 4) / 3], ['trebuchet', w < 6 ? 0 : 1 + (w - 6) / 2], ['wurm', last ? 1 : 0],
  ]
}
/** Seconds until the first wave, and between two. */
export const FIRST = 210, NEXT = 150
/** Gold for calling the next wave early, per second saved. */
export const DARE = 0.6
