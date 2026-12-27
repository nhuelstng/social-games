// What a clue means, and what follows from a pile of them.
//
// At nine o'clock every suspect was in a different place, with a different thing in
// their hands, and each had a different quarrel with the victim. So a case is a grid:
// suspect ↔ place ↔ thing ↔ quarrel, one of each. The culprit is one row of it.
//
// Every clue only ever says "these two do not go together" (`rules out`), about the
// grid or about the deed. That is also how the notebook in the app takes it down.
import { has, type Person, TRAITS, type Trait } from './data'

/** s = suspect, p = place, t = thing, q = quarrel. All numbers are positions in the case's own lists. */
export type Cat = 's' | 'p' | 't' | 'q'
export const CATS: readonly Cat[] = ['s', 'p', 't', 'q']

export type Clue = (
  /** The one with x also has y, or surely not. */
  | { k: 'link'; a: Cat; x: number; b: Cat; y: number; no: boolean }
  /** Whoever was there / had it: wears a hat, or does not. */
  | { k: 'trait'; a: 'p' | 't' | 'q'; x: number; trait: Trait; no: boolean }
  /** One of two people was there / had it. */
  | { k: 'pair'; a: 'p' | 't'; x: number; s: [number, number] }
  /** It did not happen there, not with that, not because of that. */
  | { k: 'not'; a: 'p' | 't' | 'q'; x: number }
  /** It was one of these three. */
  | { k: 'few'; a: 'p' | 't'; xs: number[] }
  | { k: 'who'; trait: Trait; no: boolean }
) & {
  /** Which wording. */
  v: number
}

/** One row of the grid. */
export type Row = Record<Cat, number>

/** Two things of the grid that do not belong together. */
export type Apart = [Cat, number, Cat, number]
/** What the deed was not. */
export type NotIt = [Cat, number]

/** Everything a clue rules out: in the grid, and for the deed itself. */
export function rulesOut(c: Clue, cast: readonly Person[]): { apart: Apart[]; notIt: NotIt[] } {
  const m = cast.length
  const all = Array.from({ length: m }, (_, i) => i)
  const people = (ok: (s: number) => boolean) => all.filter((s) => !ok(s))
  switch (c.k) {
    case 'link':
      if (c.no) return { apart: [[c.a, c.x, c.b, c.y]], notIt: [] }
      return {
        apart: all.flatMap((i): Apart[] => [
          ...(i === c.y ? [] : [[c.a, c.x, c.b, i] as Apart]),
          ...(i === c.x ? [] : [[c.a, i, c.b, c.y] as Apart]),
        ]),
        notIt: [],
      }
    case 'trait':
      return { apart: people((s) => has(cast[s], c.trait) !== c.no).map((s) => ['s', s, c.a, c.x]), notIt: [] }
    case 'pair':
      return { apart: people((s) => c.s.includes(s)).map((s) => ['s', s, c.a, c.x]), notIt: [] }
    case 'not':
      return { apart: [], notIt: [[c.a, c.x]] }
    case 'few':
      return { apart: [], notIt: all.filter((i) => !c.xs.includes(i)).map((i) => [c.a, i]) }
    case 'who':
      return { apart: [], notIt: people((s) => has(cast[s], c.trait) !== c.no).map((s) => ['s', s]) }
  }
}

const NO: Record<Cat, number> = { s: 0, p: 1, t: 2, q: 3 }
const bits = (x: number) => {
  let n = 0
  for (; x; x &= x - 1) n++
  return n
}

/**
 * The grid with everything that is still possible, as bit masks: `at(a, x, b)` =
 * which of b can still go with x. `settle` draws the conclusions people draw:
 * only one left, so that is it and nobody else has it; and A goes with B, but B
 * not with C, so A not with C. No guessing, so what comes out can be found at the table.
 */
class Grid {
  private g: Uint8Array
  constructor(readonly m: number, from?: Grid) {
    this.g = from ? from.g.slice() : new Uint8Array(4 * 8 * 4).fill((1 << m) - 1)
  }
  private i(a: number, x: number, b: number) {
    return ((a << 3) | x) * 4 + b
  }
  at(a: Cat, x: number, b: Cat) {
    return this.g[this.i(NO[a], x, NO[b])]
  }
  part(a: number, x: number, b: number, y: number) {
    this.g[this.i(a, x, b)] &= ~(1 << y)
    this.g[this.i(b, y, a)] &= ~(1 << x)
  }
  /** False if it can't be. */
  settle(): boolean {
    const { g, m } = this
    for (let again = true; again; ) {
      again = false
      for (let a = 0; a < 4; a++)
        for (let x = 0; x < m; x++)
          for (let b = 0; b < 4; b++) {
            if (b === a) continue
            const mask = g[this.i(a, x, b)]
            if (!mask) return false
            if (!(mask & (mask - 1))) {
              const y = 31 - Math.clz32(mask)
              for (let o = 0; o < m; o++)
                if (o !== x && g[this.i(a, o, b)] & mask) {
                  this.part(a, o, b, y)
                  again = true
                }
            }
            if (b < a) continue
            for (let y = 0; y < m; y++) {
              if (!(mask & (1 << y))) continue
              for (let c = 0; c < 4; c++)
                if (c !== a && c !== b && !(g[this.i(a, x, c)] & g[this.i(b, y, c)])) {
                  this.part(a, x, b, y)
                  again = true
                  break
                }
            }
          }
    }
    return true
  }
}

export interface Findings {
  /** Who can still have done it, and what is still possible for each of them. Bit masks. */
  open: { s: number; p: number; t: number; q: number }[]
  /** Exactly one answer left for who, where, with what and why. */
  solved: boolean
  /** How much is still open; smaller is better. */
  left: number
}

export interface Known {
  clues: readonly Clue[]
  /** Where each suspect says they were; null = has not said. True unless they did it. */
  said?: readonly (number | null)[]
  /** Rows somebody knows for sure, e.g. their own evening, and that it wasn't them. */
  sure?: readonly Row[]
}

/**
 * Supposes of everybody in turn that they did it. Then all the others are telling
 * the truth about where they were. If that doesn't add up, it wasn't them.
 */
export function deduce(cast: readonly Person[], { clues, said = [], sure = [] }: Known): Findings {
  const m = cast.length
  const base = new Grid(m)
  const notIt: NotIt[] = []
  for (const c of clues) {
    const out = rulesOut(c, cast)
    for (const [a, x, b, y] of out.apart) base.part(NO[a], x, NO[b], y)
    notIt.push(...out.notIt)
  }
  const together = (g: Grid, a: Cat, x: number, b: Cat, y: number) => {
    for (let i = 0; i < m; i++) if (i !== y) g.part(NO[a], x, NO[b], i)
  }
  for (const r of sure) {
    together(base, 's', r.s, 'p', r.p)
    together(base, 's', r.s, 't', r.t)
    together(base, 's', r.s, 'q', r.q)
  }
  const open: Findings['open'] = []
  let left = 0
  for (let s = 0; s < m; s++) {
    if (sure.some((r) => r.s === s) || notIt.some(([a, x]) => a === 's' && x === s)) continue
    const g = new Grid(m, base)
    for (const [a, x] of notIt) if (a !== 's') g.part(0, s, NO[a], x)
    said.forEach((p, who) => p !== null && who !== s && together(g, 's', who, 'p', p))
    if (!g.settle()) continue
    const o = { s, p: g.at('s', s, 'p'), t: g.at('s', s, 't'), q: g.at('s', s, 'q') }
    open.push(o)
    for (let x = 0; x < m; x++) left += bits(g.at('s', x, 'p')) + bits(g.at('s', x, 't')) + bits(g.at('s', x, 'q')) + bits(g.at('p', x, 't')) + bits(g.at('p', x, 'q')) + bits(g.at('t', x, 'q'))
  }
  return { open, left, solved: open.length === 1 && bits(open[0].p) === 1 && bits(open[0].t) === 1 && bits(open[0].q) === 1 }
}

export { TRAITS }
