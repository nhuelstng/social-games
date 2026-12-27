// The rinks, as data. Metres: x to the right of the middle line, y away from whoever
// throws, who stands at 0. The cross is at (0, CROSS) on every rink, so a throw learned
// on one is worth something on the others. New rink = one entry here and its scenery
// in ui/eisstock/rinks.ts.

export const CROSS = 20
/** Half the width and half the length of the house, the field in which a Stock counts. */
export const HOUSE_W = 1.5
export const HOUSE_L = 3

/** An oval of other ice. `k` multiplies the friction: below 1 is slick, above 1 slow. */
export interface Patch {
  x: number
  y: number
  rx: number
  ry: number
  k: number
}
/** A swell (h > 0) or a dip (h < 0) in the ice, `r` wide. */
export interface Bump {
  x: number
  y: number
  r: number
  h: number
}
export interface Rink {
  id: string
  name: string
  about: string
  /** Half the width of the ice. */
  half: number
  /** Where it ends behind the house. */
  end: number
  /** Boards that throw a Stock back. Without them it is in the snow, and out. */
  boards: boolean
  /** Things frozen in. */
  posts: { x: number; y: number; r: number }[]
  patches: Patch[]
  bumps: Bump[]
  /** Strongest wind, 0 to 1. */
  wind: number
  /** A duck that sits somewhere else every end. */
  duck: boolean
}

export const RINKS: readonly Rink[] = [
  {
    id: 'weiher',
    name: 'Dorfweiher',
    about: 'Smooth ice behind the church. The duck house is frozen in, the duck is not.',
    half: 2.2, end: 25.5, boards: false,
    posts: [{ x: -0.95, y: 13.2, r: 0.42 }],
    patches: [], bumps: [], wind: 0, duck: true,
  },
  {
    id: 'brauhof',
    name: 'Brauereihof',
    about: 'A flooded yard between boards: play off them. Where the beer ran out, it is slick.',
    half: 1.85, end: 24.4, boards: true,
    posts: [],
    patches: [{ x: 0.95, y: 11, rx: 0.6, ry: 2.6, k: 0.5 }, { x: -0.8, y: 17.6, rx: 0.5, ry: 1.1, k: 0.5 }],
    bumps: [], wind: 0, duck: false,
  },
  {
    id: 'bergsee',
    name: 'Bergsee',
    about: 'Up high the lake froze in waves, snow lies on it, and the wind never blows the same twice.',
    half: 2.3, end: 25.5, boards: false,
    posts: [],
    patches: [{ x: -1.3, y: 9.5, rx: 0.8, ry: 1.7, k: 1.8 }, { x: 1.5, y: 15.4, rx: 0.7, ry: 1.3, k: 1.8 }],
    bumps: [
      { x: 0.5, y: 7.5, r: 1.5, h: 0.05 }, { x: -0.6, y: 12.6, r: 1.6, h: 0.06 }, { x: 0.9, y: 18.6, r: 1.2, h: 0.035 },
      { x: 0, y: 20, r: 1.7, h: -0.045 }, { x: -1.3, y: 21.8, r: 1, h: 0.03 },
    ],
    wind: 1, duck: false,
  },
]
export const rinkOf = (id: string): Rink => RINKS.find((r) => r.id === id) ?? RINKS[0]
