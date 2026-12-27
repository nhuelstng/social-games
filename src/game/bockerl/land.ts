// The country between Nuremberg and Innsbruck as a net of points a day's march apart.
// Track runs from point to point. Every other row is shifted by half a step, so each
// point has six neighbours. What a section costs follows from the ground at its two ends
// and from the rivers: they are drawn here once, and the map on the screen shows the same ones.

export const COLS = 13
export const ROWS = 12

/** '.' plain, 'h' hills, 'm' mountains, ' ' not ours. The first row lies beyond the map. */
const GROUND = [
  '             ',
  '.h...h.hhm   ',
  '..h.hhh.h.m  ',
  'h..hhhh.hhmh ',
  'hh..hh....hmm',
  'hh...hh.h.h.h',
  'h.......hh.hh',
  'h..........h ',
  'hh..h......h ',
  'hh.hhhh..h.m ',
  '.hmhmhmm.mhm ',
  'mmmmm...m.hm ',
]

export type Town = { name: string; at: number; city: boolean }
const place = (name: string, c: number, r: number, city = false): Town => ({ name, at: r * COLS + c, city })
export const TOWNS: readonly Town[] = [
  place('Nuremberg', 4, 1, true), place('Amberg', 6, 1), place('Cham', 9, 2), place('Regensburg', 7, 3, true), place('Zwiesel', 11, 3),
  place('Nördlingen', 3, 4), place('Ingolstadt', 6, 4), place('Straubing', 9, 4), place('Landshut', 7, 5), place('Passau', 11, 5, true),
  place('Ulm', 1, 6), place('Augsburg', 4, 6, true), place('Munich', 6, 7, true), place('Altötting', 9, 7), place('Memmingen', 2, 8),
  place('Kempten', 2, 9), place('Rosenheim', 7, 9), place('Salzburg', 10, 9, true), place('Lindau', 0, 10), place('Füssen', 3, 10),
  place('Garmisch', 5, 10), place('Kufstein', 8, 10), place('Berchtesgaden', 10, 10), place('Innsbruck', 5, 11, true), place('Zell', 9, 11),
]
const byPoint = new Map(TOWNS.map((t, i) => [t.at, i]))
/** The town at a point, or -1. */
export const townAt = (n: number) => byPoint.get(n) ?? -1

/** Rows are a little further apart than points in a row, to fill a phone held upright. */
export const RISE = 1.18
export const spot = (n: number): { x: number; y: number } => {
  const r = Math.floor(n / COLS)
  return { x: (n % COLS) + (r % 2 ? 0.5 : 0), y: r * RISE }
}
export const groundAt = (n: number) => GROUND[Math.floor(n / COLS)]?.[n % COLS] ?? ' '

const line = (...p: number[]): { x: number; y: number }[] => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], y: p[i * 2 + 1] * RISE }))
export const RIVERS = [
  { name: 'Danube', path: line(-1, 6.5, 0.4, 6.35, 1.1, 6.18, 2.2, 5.45, 3.4, 5.35, 4.3, 4.6, 5.2, 4.42, 6.05, 4.2, 6.9, 3.55, 7.55, 2.8, 8.2, 3.35, 9.05, 3.8, 10, 4.5, 10.8, 4.62, 11.5, 4.82, 13, 5.45) },
  { name: 'Lech', path: line(2.6, 10.6, 3.15, 9.95, 3.35, 9.3, 3.8, 8.5, 3.9, 7.4, 4.2, 6.4, 4.18, 5.5, 4.1, 4.8) },
  { name: 'Isar', path: line(5.9, 10.5, 6.05, 9.5, 5.85, 8.6, 6.4, 7.9, 6.66, 7, 7.25, 6.1, 7.55, 5.2, 8.5, 4.75, 10, 4.5) },
  { name: 'Inn', path: line(3.2, 11.6, 4.6, 11.25, 5.5, 11.17, 6.5, 11.2, 7.4, 10.6, 8.16, 10, 7.75, 9, 7.9, 8.4, 8.6, 7.6, 9.5, 7.17, 10.4, 6.6, 11, 5.5, 11.5, 4.82) },
  { name: 'Salzach', path: line(7.6, 11.45, 9.5, 11.2, 10.9, 10.7, 10.75, 9.8, 10.34, 9, 10.1, 8.1, 9.9, 6.95) },
] as const

export type Lie = 'flat' | 'hills' | 'mountain'
export interface Edge {
  a: number
  b: number
  lie: Lie
  bridge: boolean
}
type P = { x: number; y: number }
const side = (a: P, b: P, c: P) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const cross = (a: P, b: P, c: P, d: P) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

export const EDGES: readonly Edge[] = (() => {
  const all: Edge[] = []
  const add = (a: number, b: number) => {
    const g = [groundAt(a), groundAt(b)]
    if (g.includes(' ')) return
    const p = spot(a), q = spot(b)
    const over = RIVERS.reduce((n, r) => n + r.path.slice(1).filter((v, i) => cross(p, q, r.path[i], v)).length, 0)
    all.push({ a, b, lie: g.includes('m') ? 'mountain' : g.includes('h') ? 'hills' : 'flat', bridge: over > 0 })
  }
  for (let r = 1; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const n = r * COLS + c, d = r % 2
      if (c + 1 < COLS) add(n, n + 1)
      if (r + 1 < ROWS) for (const k of [c - 1 + d, c + d]) if (k >= 0 && k < COLS) add(n, (r + 1) * COLS + k)
    }
  return all
})()
/** For each point: its sections, and where they lead. */
export const NEXT: readonly (readonly { e: number; to: number }[])[] = Array.from({ length: COLS * ROWS }, (_, n) =>
  EDGES.flatMap((x, e) => (x.a === n ? [{ e, to: x.b }] : x.b === n ? [{ e, to: x.a }] : [])))
export const edgeOf = (a: number, b: number) => NEXT[a]?.find((x) => x.to === b)?.e ?? -1

/**
 * The best way from any of `from` to every point. `cost` of a section is a pair in one
 * number, or Infinity where there is no way through.
 */
export function reach(from: Iterable<number>, cost: (e: number) => number) {
  const far = new Array<number>(COLS * ROWS).fill(Infinity), back = new Array<number>(COLS * ROWS).fill(-1)
  const heap: [number, number][] = []
  const push = (d: number, n: number) => {
    let i = heap.length
    heap.push([d, n])
    while (i) {
      const up = (i - 1) >> 1
      if (heap[up][0] <= d) break
      heap[i] = heap[up]
      i = up
    }
    heap[i] = [d, n]
  }
  const pop = (): [number, number] => {
    const top = heap[0], last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        let k = 2 * i + 1
        if (k >= heap.length) break
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++
        if (heap[k][0] >= last[0]) break
        heap[i] = heap[k]
        i = k
      }
      heap[i] = last
    }
    return top
  }
  for (const n of from) {
    far[n] = 0
    push(0, n)
  }
  while (heap.length) {
    const [d, n] = pop()
    if (d > far[n]) continue
    for (const { e, to } of NEXT[n]) {
      const c = d + cost(e)
      if (c < far[to]) {
        far[to] = c
        back[to] = e
        push(c, to)
      }
    }
  }
  /** Sections in the order one travels them. */
  const path = (to: number): number[] => {
    const out: number[] = []
    for (let n = to; back[n] >= 0; ) {
      const e = EDGES[back[n]]
      out.push(back[n])
      n = e.a === n ? e.b : e.a
    }
    return out.reverse()
  }
  return { far, path }
}
