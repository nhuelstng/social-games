// The places, snowed in: metres from the top left corner. Uses the village
// geometry of Maibaumdiebe (walls, line of sight), not its places. A new one is a
// new entry in PLACES; the tests check it, `plan` and scene draw it.
//
// Houses block legs, balls and eyes. Trees block legs and balls. `low` (fences, logs)
// and `water` (ice nobody dares to step on) block legs only.
import { type Spot, Village } from '../maibaum/village'
import type { VillageDef } from '../maibaum/maps'

type Dot = readonly [x: number, y: number]
interface PlaceDef {
  id: string
  name: string
  about: string
  w: number
  h: number
  /** The last number is the kind: 0 farmhouse, 1 inn, 2 chapel, 3 barn, 4 stone wing. */
  houses: VillageDef['houses']
  low: VillageDef['low']
  water?: VillageDef['water']
  /** Drawn over the ice. Leave a gap in `water` for each. */
  bridges?: VillageDef['bridges']
  /** Snow-covered hazel, to hide in. */
  bushes: VillageDef['bushes']
  trees: readonly Dot[]
  /** The well. Everybody starts around it. */
  home: Dot
  /** Bowls of embers, at most eight. While one burns, no Percht can touch whoever stands beside it. */
  fires: readonly Dot[]
  /** Colour of the snow. */
  snow: string
}

/** Trees all over the place, but not in anybody's way. */
function wood(n: number, w: number, h: number, seed: number, keep: readonly (readonly [x: number, y: number, r: number])[]): Dot[] {
  const out: [number, number][] = [], rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 4000 && out.length < n; i++) {
    const x = 5 + rng() * (w - 10), y = 5 + rng() * (h - 10)
    // Two people can always pass between them.
    if (keep.every(([a, b, r]) => Math.hypot(a - x, b - y) > r) && out.every(([a, b]) => Math.hypot(a - x, b - y) > 2.7)) out.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10])
  }
  return out
}
const CLEARING: Dot = [23, 20], CAMP: readonly Dot[] = [[11, 9.5], [35, 10.5], [16, 22.5], [30, 25.8], [15, 34], [36.5, 33]]

export const PLACES = [
  {
    id: 'finsterau', name: 'Finsterau', about: 'A village around a well, with something of everything. A good place to begin.',
    w: 44, h: 40, snow: '#b9c7e4', home: [24.5, 19.5],
    houses: [
      [8, 7, 6, 4.5, 0], [18.5, 6, 5, 6, 2], [28.5, 7.5, 7.5, 4.5, 1],
      [6.5, 16.5, 4.5, 6, 3], [15.5, 16.5, 4, 3.5, 0], [33, 17, 5, 5, 0],
      [8, 28, 7, 5, 1], [20, 27.5, 4, 5.5, 3], [29, 28, 6.5, 5, 0],
    ],
    low: [[13, 24.5, 4, 0.4], [26.5, 14, 0.4, 2.6], [27, 23.5, 4, 0.4], [15.5, 12.5, 0.4, 2.5]],
    bushes: [[5, 12.3, 2.4, 1.8], [25.3, 8.5, 1.8, 2.2], [12.3, 21.8, 2, 1.7], [36.2, 24.4, 2.4, 2], [16.3, 33, 2, 2], [26, 33.2, 1.8, 1.8]],
    trees: [[16, 8.5], [38.3, 13.5], [30.7, 15.5], [5.4, 25.8], [18, 23.6], [26.4, 30], [37.6, 31], [5.6, 34.6]],
    fires: [[12.2, 14], [31.5, 13.8], [21.5, 23.2], [6.3, 24.4], [36.6, 27], [17.6, 30.3]],
  },
  {
    id: 'eisgrub', name: 'Eisgrub', about: 'Two frozen streams and four bridges. You see across the ice, and smoke balls fly across, but nobody walks on it.',
    w: 46, h: 40, snow: '#b3cde2', home: [21.5, 26.5],
    houses: [
      [6.5, 7, 6, 4.5, 0], [17.5, 6.5, 5, 5, 3], [27.5, 6.5, 6.5, 5, 1], [37, 11, 4, 4.5, 0],
      [6, 24.5, 5, 5.5, 1], [12.5, 31, 6, 4.5, 0], [35, 25, 5.5, 5, 2],
    ],
    low: [[14.5, 13, 3, 0.4], [25, 13.5, 0.4, 2.5], [15.500, 22.5, 0.4, 2.5]],
    water: [[0, 17.5, 9.5, 3], [12.5, 17.5, 10, 3], [25.5, 17.5, 9.5, 3], [38, 17.5, 8, 3], [29.5, 20.5, 2.6, 5], [29.5, 28.5, 2.6, 11.5]],
    bridges: [[9.5, 17.2, 3, 3.6], [22.5, 17.2, 3, 3.6], [35, 17.2, 3, 3.6], [29.2, 25.5, 3.2, 3]],
    bushes: [[14, 7.5, 2, 2], [24, 7, 1.8, 2], [5, 14, 2.2, 1.8], [33, 14.5, 2, 1.8], [5, 32, 2, 2], [26, 31.5, 2, 2.2], [34, 32.5, 2.4, 1.8]],
    trees: [[13.8, 15.5], [20, 14.8], [30, 14.3], [40, 22.8], [13.5, 27.5], [24.8, 34], [39.5, 33.5], [8.6, 34.2]],
    fires: [[11, 14.3], [22.8, 13.8], [35.6, 8.2], [13, 22.8], [27.3, 28.5], [34, 23], [21, 33.4]],
  },
  {
    id: 'nebelstein', name: 'Kloster Nebelstein', about: 'Long walls around a cloister with four gates. You never see far, and you hear too late.',
    w: 44, h: 44, snow: '#c3c6df', home: [22, 22],
    houses: [
      [12.5, 12.5, 8, 3.5, 4], [23.5, 12.5, 8, 3.5, 4], [12.5, 16, 3.5, 4.5, 4], [12.5, 23.5, 3.5, 4.5, 4],
      [28, 16, 3.5, 4.5, 4], [28, 23.5, 3.5, 4.5, 4], [12.5, 28, 8, 3.5, 4], [23.5, 28, 8, 3.5, 4],
      [17, 5, 8.5, 4.7, 2], [31, 5.5, 6.5, 4.5, 1], [6, 6, 6.500, 4, 0], [5.5, 18, 4, 7, 3], [34.5, 18, 4, 7, 4],
      [6.5, 34, 6, 4.5, 1], [17.5, 34.8, 7, 4, 3], [30.5, 34.3, 6.5, 4.5, 0],
    ],
    low: [[18, 18.4, 2.2, 0.4], [23.8, 18.4, 2.2, 0.4], [34, 28.5, 3, 0.4]],
    bushes: [[16.4, 25.3, 2, 2], [25.6, 25.3, 2, 2], [5, 12, 2, 2], [36.5, 12, 2, 2], [5, 29.5, 2, 2], [26.3, 35.5, 2, 2]],
    trees: [[14.5, 7.4], [28.5, 8], [38.6, 31.5], [14.8, 37], [7.5, 15.5], [36.5, 15.6]],
    fires: [[18, 20], [26, 24], [22, 11], [10.8, 13.8], [33.3, 14], [10.8, 31.5], [33.3, 31.3], [22, 33.2]],
  },
  {
    id: 'holzschlag', name: 'Holzschlag', about: 'A logging camp in the deep forest. Hardly a wall, hazel everywhere, and nobody around to hear you.',
    w: 46, h: 42, snow: '#b4c9d6', home: CLEARING,
    houses: [[19, 6, 6, 4.5, 0], [36, 18.5, 4.5, 5, 3], [6, 24, 4.5, 5, 3], [23.5, 32.5, 5.5, 4.5, 0]],
    low: [[13, 13.5, 4, 0.7], [28.5, 14.5, 4, 0.7], [18, 28, 4.5, 0.7], [31.5, 30, 0.7, 3.5], [10, 18, 0.7, 3]],
    bushes: [[14.500, 8, 2.4, 2], [29, 7.5, 2.4, 2], [6, 12.5, 2.2, 2.2], [37, 13, 2.4, 2], [15, 18, 2, 2.2], [29.5, 19.5, 2.2, 2], [12.5, 27, 2.4, 2], [25, 26, 2.2, 2], [36, 26.5, 2.4, 2], [7, 33, 2.4, 2.2], [18.5, 34, 2, 2], [31.500, 35, 2.2, 1.8]],
    trees: wood(46, 46, 42, 4711, [
      [...CLEARING, 5], ...CAMP.map(([x, y]) => [x, y, 2.4] as const), [22, 8.2, 5], [38.2, 21, 4.6], [8.2, 26.5, 4.6], [26.2, 34.7, 5],
      [15, 13.8, 3], [30.5, 14.8, 3], [20.2, 28.3, 3.200], [31.8, 31.7, 3], [10.3, 19.5, 2.800],
    ]),
    fires: CAMP,
  },
] as const satisfies readonly PlaceDef[]
export type PlaceId = (typeof PLACES)[number]['id']
export const isPlaceId = (x: unknown): x is PlaceId => PLACES.some((p) => p.id === x)

export interface Place {
  def: PlaceDef
  village: Village
  fires: readonly Dot[]
}
const built = new Map<PlaceId, Place>()
export function placeOf(id: PlaceId): Place {
  let p = built.get(id)
  if (!p) {
    const def: PlaceDef = PLACES.find((d) => d.id === id) ?? PLACES[0], { w, h, houses, low, bushes, trees } = def, [x, y] = def.home
    const village = new Village({ id, name: def.name, about: '', level: 'medium', w, h, houses, low, bushes, trees, water: def.water ?? [], bridges: def.bridges ?? [], fountains: [def.home], lamps: [], geese: [], dogs: [], cans: [], lines: [], home: { x, y, a: 0 }, exits: [] })
    built.set(id, (p = { def, village, fires: def.fires }))
  }
  return p
}
export const startAt = (p: Place, slot: number, of: number): Spot & { dir: number } => {
  const a = (slot / of) * Math.PI * 2, [x, y] = p.def.home
  return { x: x + Math.cos(a) * 3.1, y: y + Math.sin(a) * 3.1, dir: Math.atan2(-Math.sin(a), -Math.cos(a)) }
}
