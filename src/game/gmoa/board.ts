// The land: hexagons, their corners (where farms stand) and edges (where roads run).
// The shape is fixed per size and computed once; only what lies on it is dealt anew.
// Coordinates are whole numbers: a hexagon at (x, y) has corners at (x, y±2), (x±1, y±1).
export const GOODS = ['wood', 'barley', 'hops', 'cheese', 'salt'] as const
export type Good = (typeof GOODS)[number]
export type Goods = Record<Good, number>
export type Terrain = Good | 'moor'
export type Size = 'small' | 'big'

export interface Hex {
  terrain: Terrain
  /** Dice sum that makes it yield, 0 for the moor. */
  n: number
}
export interface Gate {
  edge: number
  /** What the traders there take at two for one. null: anything, three for one. */
  good: Good | null
}
export interface Land {
  size: Size
  hexes: Hex[]
  gates: Gate[]
}

export interface Shape {
  hexes: { x: number; y: number; corners: number[] }[]
  corners: { x: number; y: number; hexes: number[]; edges: number[]; next: number[] }[]
  edges: { a: number; b: number; hexes: number[] }[]
  /** Edges around the outside, in order. */
  coast: number[]
}

const ROWS: Record<Size, number[]> = { small: [3, 4, 5, 4, 3], big: [3, 4, 5, 6, 5, 4, 3] }

function build(size: Size): Shape {
  const rows = ROWS[size], hexes: Shape['hexes'] = [], corners: Shape['corners'] = [], edges: Shape['edges'] = []
  const at = new Map<string, number>()
  const corner = (x: number, y: number) => {
    const k = `${x} ${y}`
    if (!at.has(k)) {
      at.set(k, corners.length)
      corners.push({ x, y, hexes: [], edges: [], next: [] })
    }
    return at.get(k)!
  }
  rows.forEach((n, r) => {
    for (let i = 0; i < n; i++) {
      const x = 2 * i - n + 1, y = 3 * (r - (rows.length - 1) / 2)
      const c = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([dx, dy]) => corner(x + dx, y + dy))
      const h = hexes.push({ x, y, corners: c }) - 1
      c.forEach((v, k) => {
        corners[v].hexes.push(h)
        const w = c[(k + 1) % 6]
        let e = edges.findIndex((e) => (e.a === v && e.b === w) || (e.a === w && e.b === v))
        if (e < 0) {
          e = edges.push({ a: v, b: w, hexes: [] }) - 1
          corners[v].edges.push(e)
          corners[w].edges.push(e)
          corners[v].next.push(w)
          corners[w].next.push(v)
        }
        edges[e].hexes.push(h)
      })
    }
  })
  const outer = edges.map((_, i) => i).filter((i) => edges[i].hexes.length === 1)
  const angle = (i: number) => Math.atan2(corners[edges[i].a].y + corners[edges[i].b].y, corners[edges[i].a].x + corners[edges[i].b].x)
  return { hexes, corners, edges, coast: outer.sort((a, b) => angle(a) - angle(b)) }
}
const shapes: Record<Size, Shape> = { small: build('small'), big: build('big') }
export const shape = (size: Size) => shapes[size]

const fill = <T,>(o: [T, number][]) => o.flatMap(([t, n]) => Array<T>(n).fill(t))
const TERRAIN: Record<Size, [Terrain, number][]> = {
  small: [['wood', 4], ['barley', 4], ['cheese', 4], ['hops', 3], ['salt', 3], ['moor', 1]],
  big: [['wood', 6], ['barley', 6], ['cheese', 6], ['hops', 5], ['salt', 5], ['moor', 2]],
}
const NUMBERS: Record<Size, number[]> = {
  small: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
  big: [2, 2, 12, 12, ...[3, 4, 5, 6, 8, 9, 10, 11].flatMap((n) => [n, n, n])],
}
const GATES: Record<Size, number> = { small: 9, big: 11 }

/** How many of the 36 throws make this number. */
export const chance = (n: number) => (n ? 6 - Math.abs(7 - n) : 0)

function mixed<T>(l: readonly T[], rng: () => number): T[] {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function deal(size: Size, rng: () => number): Land {
  const s = shape(size)
  const terrain = mixed(fill(TERRAIN[size]), rng)
  const near = s.hexes.map((h) => new Set(h.corners.flatMap((c) => s.corners[c].hexes)))
  // The best numbers never lie side by side: they get their places first.
  const land = terrain.map((_, i) => i).filter((i) => terrain[i] !== 'moor')
  const strong = NUMBERS[size].filter((n) => chance(n) === 5)
  let places: number[] = []
  for (let i = 0; i < 200 && places.length < strong.length; i++) {
    places = []
    for (const h of mixed(land, rng)) if (places.length < strong.length && !places.some((p) => near[p].has(h))) places.push(h)
  }
  const top = mixed(strong, rng), others = mixed(NUMBERS[size].filter((n) => chance(n) !== 5), rng)
  const hexes = terrain.map((t, i) => ({ terrain: t, n: t === 'moor' ? 0 : places.includes(i) ? top.pop()! : (others.pop() ?? top.pop()!) }))
  const kinds = mixed<Good | null>([...GOODS, ...Array(GATES[size] - 5).fill(null)], rng)
  const from = Math.floor(rng() * s.coast.length)
  return {
    size,
    hexes,
    gates: kinds.map((good, i) => ({ good, edge: s.coast[(from + Math.floor((i * s.coast.length) / kinds.length)) % s.coast.length] })),
  }
}

export const none = (): Goods => ({ wood: 0, barley: 0, hops: 0, cheese: 0, salt: 0 })
export const total = (g: Goods) => GOODS.reduce((n, k) => n + g[k], 0)
export const has = (g: Goods, cost: Partial<Goods>) => GOODS.every((k) => g[k] >= (cost[k] ?? 0))
export const add = (g: Goods, d: Partial<Goods>, sign = 1): Goods => {
  const out = { ...g }
  for (const k of GOODS) out[k] += sign * (d[k] ?? 0)
  return out
}
