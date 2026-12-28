// The land: hexagons, their corners (where farms stand) and edges (where roads run).
// Coordinates are whole numbers: a hexagon at (x, y) has corners at (x, y±2), (x±1, y±1).
//
// A valley is a drawing, one letter per hexagon: `o` land, `~` lake. Its id is all a
// device needs to work out the shape, also for the wild ones, which grow from a number.
export const GOODS = ['wood', 'barley', 'hops', 'cheese', 'salt'] as const
export type Good = (typeof GOODS)[number]
export type Goods = Record<Good, number>
export type Terrain = Good | 'moor' | 'lake'
/** The weather a field waits for. */
export const SIGNS = ['sun', 'rain', 'wind', 'fog', 'storm', 'frost'] as const
export type Sign = (typeof SIGNS)[number]
export const VALLEYS = ['tal', 'see', 'hang', 'wild'] as const
export type Valley = (typeof VALLEYS)[number]

export interface Hex {
  terrain: Terrain
  /** null on the moor and on the lake: nothing grows there. */
  sign: Sign | null
}
/** A pass, where traders come through: two of `good` for one of anything. */
export interface Gate {
  edge: number
  good: Good
}
export interface Land {
  shape: string
  hexes: Hex[]
  gates: Gate[]
}

export interface Shape {
  hexes: { x: number; y: number; corners: number[]; lake: boolean; near: number[] }[]
  corners: { x: number; y: number; hexes: number[]; edges: number[]; next: number[] }[]
  edges: { a: number; b: number; hexes: number[] }[]
  /** Edges around the outside, in order. */
  coast: number[]
}

type Drawn = Exclude<Valley, 'wild'>
const DRAWN: Record<Drawn, Record<'s' | 'b', string[]>> = {
  tal: {
    s: ['  o o o', ' o o o o', '  o o o', ' o o o o', '  o o o', '   o o'],
    b: [' o o o o', 'o o o o o', ' o o o o', 'o o o o o', ' o o o o', '  o o o', ' o o o o'],
  },
  see: {
    s: [' o o o o', 'o o o o o', ' o ~ ~ o', 'o o o o o', ' o o o o'],
    b: [' o o o o', 'o o o o o', ' o ~ ~ o', 'o o ~ o o', ' o o o o', 'o o o o o', ' o o o o'],
  },
  hang: {
    s: ['o o o o', ' o o o o', '  o o o o', '   o o o o', '    o o o o'],
    b: ['o o o o', ' o o o o', '  o o o o', '   o o o o', '  o o o o', ' o o o o', 'o o o o'],
  },
}
const WILD = { s: 19, b: 29 }

const STEPS = [[2, 0], [-2, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]
/** Grows a valley out of a number: field by field, rather in nooks than on headlands. */
function grow(n: number, seed: number): string[] {
  const rng = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x800000
  const at = new Map([['0 0', [0, 0]]])
  while (at.size < n) {
    const edge = new Map<string, { p: number[]; near: number }>()
    for (const [x, y] of at.values())
      for (const [dx, dy] of STEPS) {
        const p = [x + dx, y + dy], k = p.join(' ')
        // As wide and high as fits on a phone.
        if (!at.has(k) && Math.abs(p[0]) <= (n > 20 ? 5 : 4) && Math.abs(p[1]) <= 3) edge.set(k, { p, near: (edge.get(k)?.near ?? 0) + 1 })
      }
    const all = [...edge].flatMap(([k, { p, near }]) => Array<[string, number[]]>([0, 1, 4, 5, 9, 9, 9][near]).fill([k, p]))
    const [k, p] = all[Math.floor(rng() * all.length)]
    at.set(k, p)
  }
  const cells = [...at.values()], left = Math.min(...cells.map((c) => c[0])), ys = cells.map((c) => c[1])
  return Array.from({ length: Math.max(...ys) - Math.min(...ys) + 1 }, (_, r) =>
    Array.from({ length: 12 }, (_, i) => (at.has(`${i + left} ${r + Math.min(...ys)}`) ? 'o' : ' ')).join(''))
}

function build(rows: string[]): Shape {
  const hexes: Shape['hexes'] = [], corners: Shape['corners'] = [], edges: Shape['edges'] = []
  const at = new Map<string, number>()
  const corner = (x: number, y: number) => {
    const k = `${x} ${y}`
    if (!at.has(k)) {
      at.set(k, corners.length)
      corners.push({ x, y, hexes: [], edges: [], next: [] })
    }
    return at.get(k)!
  }
  const xs = rows.flatMap((row) => [...row].flatMap((c, i) => (c === ' ' ? [] : [i]))), mid = Math.round((Math.min(...xs) + Math.max(...xs)) / 2)
  rows.forEach((row, r) =>
    [...row].forEach((c, i) => {
      if (c === ' ') return
      const x = i - mid, y = 3 * (r - Math.floor(rows.length / 2))
      const ring = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([dx, dy]) => corner(x + dx, y + dy))
      const h = hexes.push({ x, y, corners: ring, lake: c === '~', near: [] }) - 1
      ring.forEach((v, k) => {
        corners[v].hexes.push(h)
        const w = ring[(k + 1) % 6]
        let e = corners[v].edges.find((e) => edges[e].a === w || edges[e].b === w)
        if (e === undefined) {
          e = edges.push({ a: v, b: w, hexes: [] }) - 1
          corners[v].edges.push(e)
          corners[w].edges.push(e)
          corners[v].next.push(w)
          corners[w].next.push(v)
        }
        edges[e].hexes.push(h)
      })
    }),
  )
  for (const e of edges) if (e.hexes.length === 2) hexes[e.hexes[0]].near.push(e.hexes[1]), hexes[e.hexes[1]].near.push(e.hexes[0])
  // Walk around: at every corner of the rim exactly two edges belong to it.
  const rim = new Set(edges.flatMap((e, i) => (e.hexes.length === 1 ? [i] : [])))
  let coast: number[] = []
  while (rim.size) {
    const loop: number[] = []
    let e: number | undefined = [...rim][0], c = edges[e].a
    while (e !== undefined) {
      rim.delete(e)
      loop.push(e)
      c = edges[e].a === c ? edges[e].b : edges[e].a
      e = corners[c].edges.find((x) => rim.has(x))
    }
    // The shorter ones are holes.
    if (loop.length > coast.length) coast = loop
  }
  return { hexes, corners, edges, coast }
}

const shapes = new Map<string, Shape>()
/** `tal-s`, `see-b`, … or `wild-s-4711`. */
export function shape(id: string): Shape {
  const old = shapes.get(id)
  if (old) return old
  const [v, size, seed] = id.split('-') as [Valley, 's' | 'b', string?]
  const s = build(v === 'wild' ? grow(WILD[size], Number(seed)) : DRAWN[v][size])
  if (shapes.size > 40) shapes.clear()
  shapes.set(id, s)
  return s
}

export function mixed<T>(l: readonly T[], rng: () => number): T[] {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Every weather for as many fields as any other, and never the same twice side by side. */
function weather(s: Shape, fields: number[], rng: () => number): Map<number, Sign> {
  let best = new Map<number, Sign>(), worst = Infinity
  for (let i = 0; i < 60 && worst; i++) {
    const left = Object.fromEntries(mixed(SIGNS, rng).map((k, i) => [k, Math.floor(fields.length / 6) + (i < fields.length % 6 ? 1 : 0)])) as Record<Sign, number>
    const got = new Map<number, Sign>()
    let clashes = 0
    const open = new Set(fields)
    while (open.size) {
      // The field with fewest choices first.
      const can = (h: number) => SIGNS.filter((k) => left[k] && !s.hexes[h].near.some((n) => got.get(n) === k))
      const h = mixed([...open], rng).sort((a, b) => can(a).length - can(b).length)[0]
      const free = can(h), from = free.length ? free : SIGNS.filter((k) => left[k])
      if (!free.length) clashes++
      const k = mixed(from, rng).sort((a, b) => left[b] - left[a])[0]
      got.set(h, k)
      left[k]--
      open.delete(h)
    }
    if (clashes < worst) (worst = clashes), (best = got)
  }
  return best
}

export function deal(valley: Valley, big: boolean, rng: () => number): Land {
  const id = `${valley}-${big ? 'b' : 's'}${valley === 'wild' ? `-${1 + Math.floor(rng() * 1e6)}` : ''}`, s = shape(id)
  const dry = s.hexes.flatMap((h, i) => (h.lake ? [] : [i])), moors = big ? 2 : 1
  const goods = Array.from({ length: Math.ceil((dry.length - moors) / 5) }, () => mixed(GOODS, rng)).flat().slice(0, dry.length - moors)
  const lie = mixed<Terrain>([...goods, ...Array<Terrain>(moors).fill('moor')], rng)
  const terrain = new Map(dry.map((h, i) => [h, lie[i]]))
  const signs = weather(s, dry.filter((h) => terrain.get(h) !== 'moor'), rng)
  const kinds = [...mixed(GOODS, rng), ...(big ? mixed(GOODS, rng).slice(0, 2) : [])]
  const from = Math.floor(rng() * s.coast.length)
  return {
    shape: id,
    hexes: s.hexes.map((_, i) => ({ terrain: terrain.get(i) ?? 'lake', sign: signs.get(i) ?? null })),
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
