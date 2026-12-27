// The villages, as data: metres from the top left corner, moon in the north-west.
// A new village is a new entry here; maps.test.ts tells whether the pole gets out.
import { Village } from './village'

type Rect = readonly [x: number, y: number, w: number, h: number]
type Dot = readonly [x: number, y: number]

export interface VillageDef {
  id: string
  name: string
  about: string
  level: 'simple' | 'medium' | 'hard'
  w: number
  h: number
  /** The last number picks the roof: 0 farmhouse, 1 plaster, 2 church, 3 barn. */
  houses: readonly (readonly [x: number, y: number, w: number, h: number, kind: number])[]
  /** Fences and woodpiles: legs have to go round, the pole passes over. */
  low: readonly Rect[]
  water: readonly Rect[]
  /** Drawn on top of water. Leave a gap in `water` for each. */
  bridges: readonly Rect[]
  /** To hide in. */
  bushes: readonly Rect[]
  trees: readonly Dot[]
  fountains: readonly Dot[]
  /** Watchmen refill their lanterns here. Thieves are better not seen under one. */
  lamps: readonly Dot[]
  geese: readonly Dot[]
  /** Always awake, on a chain. */
  dogs: readonly Dot[]
  /** Pots and milk cans; whoever runs into one wakes the street. */
  cans: readonly Dot[]
  /** Washing lines from wall to wall. */
  lines: readonly (readonly [x1: number, y1: number, x2: number, y2: number])[]
  home: { x: number; y: number; a: number }
  /** Roads out, a point on the border each. */
  exits: readonly { name: string; x: number; y: number }[]
}

export const MAPS = [
  {
    id: 'hinterdupfing', name: 'Hinterdupfing', level: 'simple',
    about: 'One green, wide streets, a road out on every side, and geese on two of them.',
    w: 40, h: 40,
    houses: [
      [7, 7, 6, 5, 0], [15.5, 6, 6.5, 5, 2], [27, 7, 6, 5.5, 1], [6, 16, 4.5, 5, 1], [6, 25.5, 6, 5.5, 3],
      [30.5, 16, 4, 5, 0], [5, 12.5, 3.6, 3, 3], [32, 12.9, 3.2, 2.7, 3], [15, 30, 5.5, 4.5, 1], [25, 29, 7, 5, 0],
    ],
    low: [[13, 27.5, 3, 0.4], [28, 25.5, 0.4, 3]],
    water: [], bridges: [],
    bushes: [[12.5, 12.5, 2, 1.6], [26, 25, 1.8, 1.8], [11, 22, 1.6, 2], [33, 26, 1.6, 2], [22.5, 5, 1.5, 1.5]],
    trees: [[13.5, 17], [27.5, 16], [13, 25], [22.4, 33]],
    fountains: [[25.5, 23.5]],
    lamps: [[14, 10], [34, 25], [21.6, 29], [5.2, 23.5], [26, 7]],
    geese: [[21.5, 31.5], [9, 22.2]],
    dogs: [[29, 22.2]],
    cans: [[23, 11.8], [11.3, 24.6], [26.6, 13.2], [24.3, 30], [13.8, 13], [20, 28.5], [31, 25.2]],
    lines: [[22, 8.5, 27, 8.5], [31.5, 21, 31.5, 29]],
    home: { x: 20, y: 19.5, a: 0.12 },
    exits: [
      { name: 'North road', x: 24.5, y: 4 }, { name: 'West road', x: 4, y: 23.3 },
      { name: 'East road', x: 36, y: 24.5 }, { name: 'South road', x: 22.8, y: 36 },
    ],
  },
  {
    id: 'bachhausen', name: 'Bachhausen', level: 'medium',
    about: 'A brook runs through it. The pole passes over water, the people under it need a bridge.',
    w: 42, h: 44,
    houses: [
      [7, 7.5, 6, 5.5, 1], [17, 6, 7, 5, 0], [28.5, 7, 6.5, 6, 2], [6, 17, 5, 5.5, 3], [30.5, 17.5, 5, 5, 1],
      [6, 31, 6.5, 6, 0], [17.5, 33, 7, 5, 1], [30, 31.5, 6, 6, 3],
    ],
    low: [[14.5, 14.5, 2.5, 0.4], [25.5, 31.5, 0.4, 2.5], [12.5, 38, 4, 0.4]],
    water: [[0, 25.6, 12.5, 2.2], [16.5, 25.6, 9.5, 2.2], [30, 25.6, 12, 2.2]],
    bridges: [[12.5, 25.2, 4, 3], [26, 25.2, 4, 3]],
    bushes: [[24.6, 9.5, 2, 1.8], [12, 19, 1.6, 2], [28, 22.5, 2, 1.8], [18, 30.3, 2, 1.6], [5, 14, 1.6, 1.6], [34, 28.3, 2, 1.6]],
    trees: [[14.6, 24], [31.5, 15], [28.5, 29.5], [14.5, 33.5], [11.8, 14.4], [36, 15]],
    fountains: [[27.3, 16]],
    lamps: [[15, 9], [36, 24], [13.6, 30], [27, 37.6], [5.2, 24]],
    geese: [[22, 29.7], [26, 7]],
    dogs: [[29.7, 32.4]],
    cans: [[16.4, 12], [25, 12], [29.9, 19], [11.8, 21], [17, 36], [25.2, 35], [13, 12.5]],
    lines: [[13, 8.5, 17, 8.5], [11, 18, 11, 25], [25, 36, 30, 36]],
    home: { x: 20.5, y: 18, a: 0 },
    exits: [
      { name: 'Post road', x: 15, y: 4 }, { name: 'Priest’s lane', x: 26.3, y: 4 }, { name: 'West meadow', x: 4, y: 15 }, { name: 'East meadow', x: 38, y: 15 },
      { name: 'Mill road', x: 15, y: 40 }, { name: 'South road', x: 27.5, y: 40 },
    ],
  },
  {
    id: 'gassenhofen', name: 'Gassenhofen', level: 'hard',
    about: 'Alleys, corners and washing. Decide who goes first before you turn.',
    w: 44, h: 44,
    houses: [
      [7, 6.5, 7, 6, 0], [17.5, 6, 6, 6.5, 1], [27.5, 6, 8.5, 5, 3], [6, 16.5, 6.5, 5, 1], [31.5, 15, 5.5, 6.5, 0],
      [6, 26, 6.5, 6, 3], [16.5, 28.5, 5.5, 5.5, 2], [26, 27.5, 5, 4.5, 1], [35, 25.5, 3.4, 6.5, 1], [7, 35.5, 7, 3, 1], [26, 35.8, 9, 2.7, 0],
    ],
    low: [[16.5, 14.4, 2.5, 0.4], [28.5, 23, 0.4, 2.5], [18, 36.5, 3, 0.4]],
    water: [], bridges: [],
    bushes: [[14.8, 13.2, 1.7, 1.6], [28.5, 12, 2, 1.6], [13.2, 24, 1.8, 1.8], [23, 34.5, 1.8, 1.8], [33.2, 22.3, 1.6, 1.8], [5, 22.3, 1.6, 2]],
    trees: [[15, 18.5], [29.3, 17], [24.6, 12.8], [15.2, 34.5]],
    fountains: [[26.8, 21.3]],
    lamps: [[15.7, 11], [30.2, 13.6], [33.2, 33.2], [13.4, 33.8], [5.2, 24], [25.4, 6]],
    geese: [[24, 31], [33, 24.6]],
    dogs: [[13.2, 20.2]],
    cans: [[14.8, 8], [24.6, 9.5], [13.4, 28], [23.2, 28.5], [32.3, 28.6], [31, 18], [22.5, 14.5], [16, 27]],
    lines: [[14, 9.8, 17.5, 9.8], [23.5, 8, 27.5, 8], [12.5, 30.5, 16.5, 30.5], [31, 29.8, 35, 29.8], [22, 30, 26, 30]],
    home: { x: 20.8, y: 20, a: 0 },
    exits: [
      { name: 'Smith’s alley', x: 15.7, y: 4 }, { name: 'Baker’s alley', x: 25.5, y: 4 }, { name: 'Tanner’s alley', x: 4, y: 14.5 }, { name: 'West alley', x: 4, y: 23.8 },
      { name: 'East alley', x: 40, y: 23.5 }, { name: 'Coopers’ alley', x: 40, y: 13 }, { name: 'South alley', x: 23, y: 40 },
    ],
  },
] as const satisfies readonly VillageDef[]

export type MapId = (typeof MAPS)[number]['id']
export const isMapId = (x: unknown): x is MapId => MAPS.some((m) => m.id === x)

const built = new Map<string, Village>()
export function villageOf(id: MapId): Village {
  let v = built.get(id)
  if (!v) built.set(id, (v = new Village(MAPS.find((m) => m.id === id) ?? MAPS[0])))
  return v
}
