// Makes up a case. Whatever the dice say, these hold (see tatort.test.ts):
//  - The clues of the innocent, together with where they say they were, lead to exactly
//    one answer, step by step and without guessing. What the culprit says or keeps
//    quiet about is never needed: a lie can only rule out worlds in which the liar is
//    innocent, and those are ruled out already.
//  - Nobody can work it out from what they hold themselves.
//  - All clues of the first round together are not enough, and all of the second only are
//    if it can't be helped, so that the last round is worth playing.
import { shuffle } from '../party/party'
import { has, PEOPLE, type Person, type Place, PLACES, QUARRELS, type Story, STORIES, type Thing, THINGS } from './data'
import { type Cat, type Clue, deduce, type Row, rulesOut, TRAITS } from './logic'

export type Level = 'cosy' | 'tricky'

export interface Card {
  c: Clue
  /** Whose it is; -1 = still lies in the place that has to be searched. */
  by: number
  /** The round it comes in. What is found comes right after the first. */
  act: number
  /** Can be found here. */
  at?: number
}

export interface Case {
  story: Story
  /** Suspects. The first ones sit at the table, in the order of the seats; the rest are not here tonight. */
  cast: Person[]
  places: Place[]
  things: Thing[]
  /** Numbers of the story's quarrels. */
  quarrels: number[]
  /** Who was where, with what, and at odds with the victim over what. rows[i].s === i. */
  rows: Row[]
  culprit: number
  cards: Card[]
  /** Enough to solve it, with none to spare. Shown at the end. */
  core: number[]
}

/** Clues per person in rounds one, two and three. */
export const HANDS: Record<number, readonly [number, number, number]> = {
  3: [3, 2, 2], 4: [2, 2, 2], 5: [2, 2, 1], 6: [2, 2, 1], 7: [2, 1, 1], 8: [2, 1, 1],
}
/** Few people at the table: some of the suspects are not here tonight. */
export const suspects = (players: number) => (players <= 4 ? 5 : Math.max(6, players))
const AT_THE_TABLE = 0.75

type Kind = 'not' | 'who' | 'few' | 'trait' | 'yes' | 'seen' | 'pair' | 'no'
/** How often which kind of clue comes. `not`, `who` and `few` speak of the deed itself and are easy to use. */
const MIX: Record<Level, Record<Kind, number>> = {
  cosy: { not: 4, who: 2, few: 1, trait: 2, yes: 3, seen: 1, pair: 1.5, no: 0.5 },
  tricky: { not: 1.5, who: 0.7, few: 0.8, trait: 3, yes: 2.5, seen: 0.5, pair: 2, no: 2.5 },
}
/** At most this many of the innocent's clues are really needed; the rest makes it easier. */
const NEEDED: Record<Level, readonly [number, number]> = { cosy: [0.3, 0.62], tricky: [0.5, 0.9] }

type Shape = Omit<Case, 'cards' | 'core'>

/** Everything that could be said about this evening and is true. */
function truths(k: Shape, rng: () => number): Record<Kind, Clue[]> {
  const m = k.cast.length
  const out: Record<Kind, Clue[]> = { not: [], who: [], few: [], trait: [], yes: [], seen: [], pair: [], no: [] }
  const it = k.rows[k.culprit]
  const pairs: [Cat, Cat][] = [['s', 'p'], ['s', 't'], ['s', 'q'], ['p', 't'], ['p', 'q'], ['t', 'q']]
  for (const [a, b] of pairs)
    for (const r of k.rows)
      for (const o of k.rows)
        out[r !== o ? 'no' : a === 's' ? 'seen' : 'yes'].push({ k: 'link', a, x: r[a], b, y: o[b], no: r !== o, v: 0 })
  for (const r of k.rows) {
    for (const a of ['p', 't', 'q'] as const) {
      for (const trait of TRAITS) out.trait.push({ k: 'trait', a, x: r[a], trait, no: !has(k.cast[r.s], trait), v: 0 })
      if (r !== it) out.not.push({ k: 'not', a, x: r[a], v: 0 })
    }
    for (const a of ['p', 't'] as const) {
      const other = (r.s + 1 + Math.floor(rng() * (m - 1))) % m
      out.pair.push({ k: 'pair', a, x: r[a], s: [Math.min(r.s, other), Math.max(r.s, other)], v: 0 })
    }
  }
  for (const a of ['p', 't'] as const) {
    const others = shuffle(k.rows.filter((r) => r !== it).map((r) => r[a]), rng).slice(0, 2)
    out.few.push({ k: 'few', a, xs: [...others, it[a]].sort((x, y) => x - y), v: 0 })
  }
  for (const trait of TRAITS) out.who.push({ k: 'who', trait, no: !has(k.cast[k.culprit], trait), v: 0 })
  for (const kind of Object.keys(out) as Kind[]) out[kind] = shuffle(out[kind], rng)
  // All three signs of the culprit would leave one or two people straight away.
  out.who.length = 2
  return out
}

/** Takes clues from the piles, kinds by their weight. */
function* deal(piles: Record<Kind, Clue[]>, mix: Record<Kind, number>, rng: () => number): Generator<Clue, void> {
  const kinds = (Object.keys(piles) as Kind[]).filter((x) => piles[x].length)
  while (kinds.length) {
    let at = rng() * kinds.reduce((n, x) => n + mix[x], 0)
    const kind = kinds.find((x) => (at -= mix[x]) < 0) ?? kinds[0]
    yield piles[kind].pop()!
    if (!piles[kind].length) kinds.splice(kinds.indexOf(kind), 1)
  }
}

/** Says nothing the other one doesn't say. */
function within(a: Clue, b: Clue, cast: readonly Person[]): boolean {
  const x = rulesOut(a, cast)
  const y = rulesOut(b, cast)
  const key = ([a, i, b, j]: readonly [Cat, number, Cat, number]) => (a < b ? `${a}${i}${b}${j}` : `${b}${j}${a}${i}`)
  const apart = new Set(y.apart.map(key))
  const notIt = new Set(y.notIt.map(String))
  return x.apart.every((p) => apart.has(key(p))) && x.notIt.every((p) => notIt.has(String(p)))
}

/** Does it speak of this person's own evening? They know that anyway. */
export function about(c: Clue, r: Row): boolean {
  switch (c.k) {
    case 'link':
      return r[c.a] === c.x || r[c.b] === c.y
    case 'pair':
      return r[c.a] === c.x || c.s.includes(r.s)
    case 'trait':
    case 'not':
      return r[c.a] === c.x
    default:
      return false
  }
}

function cast(m: number, rng: () => number): Person[] {
  for (;;) {
    const c = shuffle(Object.keys(PEOPLE) as Person[], rng).slice(0, m)
    // A sign that nearly everybody or nearly nobody has is no use as a clue.
    if (TRAITS.every((t) => Math.abs(c.filter((p) => has(p, t)).length - m / 2) <= m / 2 - 2)) return c
  }
}

function shape(players: number, here: boolean, told: readonly string[], rng: () => number): Shape {
  const m = suspects(players)
  const ids = Array.from({ length: m }, (_, i) => i)
  // Something new if there is, otherwise what was longest ago.
  const fresh = STORIES.filter((x) => !told.includes(x))
  const last = [...STORIES].sort((a, b) => told.lastIndexOf(a) - told.lastIndexOf(b))
  const [p, t, q] = [shuffle(ids, rng), shuffle(ids, rng), shuffle(ids, rng)]
  return {
    story: fresh.length ? shuffle(fresh, rng)[0] : last[0],
    cast: cast(m, rng),
    places: shuffle(PLACES, rng).slice(0, m),
    things: shuffle(THINGS, rng).slice(0, m),
    quarrels: shuffle(Array.from({ length: QUARRELS }, (_, i) => i), rng).slice(0, m),
    rows: ids.map((s) => ({ s, p: p[s], t: t[s], q: q[s] })),
    culprit: here ? Math.floor(rng() * players) : players + Math.floor(rng() * (m - players)),
  }
}

function attempt(k: Shape, players: number, level: Level, loose: boolean, rng: () => number): Case | null {
  const hands = HANDS[players]
  const each = hands[0] + hands[1] + hands[2]
  const good = k.rows.filter((r) => r.s < players && r.s !== k.culprit)
  const room = good.length * each
  const said = k.rows.map((r) => (good.includes(r) ? r.p : null))
  const source = deal(truths(k, rng), MIX[level], rng)

  // Take what helps until it is solved, then throw out what turned out not to be needed.
  let core: Clue[] = []
  let now = deduce(k.cast, { clues: core, said })
  for (const c of source) {
    if (now.solved) break
    const next = deduce(k.cast, { clues: [...core, c], said })
    if (next.left >= now.left) continue
    core.push(c)
    now = next
  }
  if (!now.solved) return null
  for (const c of shuffle(core, rng)) {
    const without = core.filter((x) => x !== c)
    if (deduce(k.cast, { clues: without, said }).solved) core = without
  }
  const [lo, hi] = NEEDED[level]
  if (core.length > (loose ? room : hi * room) || (!loose && core.length < lo * room)) return null

  // The rest of the innocent's cards, the culprit's, and what lies about to be found.
  const cards: Card[] = []
  const used = [...core]
  const fresh = (ok: (c: Clue) => boolean, from: Iterable<Clue>): Clue | null => {
    for (const c of from) {
      if (!ok(c) || used.some((u) => within(c, u, k.cast) || within(u, c, k.cast))) continue
      // The doctor measures the dent once. A second list of three would sound like a contradiction.
      if (c.k === 'few' && used.some((u) => u.k === 'few' && u.a === c.a)) continue
      used.push(c)
      return c
    }
    return null
  }
  const hand = new Map<number, Clue[]>(good.map((r) => [r.s, []]))
  for (const c of shuffle(core, rng)) {
    const to = shuffle(good, rng)
      .filter((r) => hand.get(r.s)!.length < each && !about(c, r))
      .sort((a, b) => hand.get(a.s)!.length - hand.get(b.s)!.length)[0]
    if (!to) return null
    hand.get(to.s)!.push(c)
  }
  const rest = [...deal(truths(k, rng), MIX[level], rng)]
  for (const r of k.rows.slice(0, players)) {
    const mine = hand.get(r.s) ?? []
    while (mine.length < each) {
      const c = fresh((c) => !about(c, r), rest)
      if (!c) return null
      mine.push(c)
    }
    shuffle(mine, rng).forEach((c, i) => cards.push({ c, by: r.s, act: i < hands[0] ? 1 : i < hands[0] + hands[1] ? 2 : 3 }))
  }
  for (const r of k.rows) {
    const c = fresh((c) => (c.k === 'trait' && c.a === 'p' && c.x === r.p) || (c.k === 'link' && c.a === 'p' && c.x === r.p && !c.no), rest)
    if (c) cards.push({ c, by: -1, act: 1, at: r.p })
  }

  const upTo = (act: number) => cards.filter((x) => x.by >= 0 && x.act <= act).map((x) => x.c)
  if (deduce(k.cast, { clues: upTo(1) }).solved) return null
  if (!loose && deduce(k.cast, { clues: upTo(2) }).solved) return null
  if (good.some((r) => deduce(k.cast, { clues: cards.filter((x) => x.by === r.s).map((x) => x.c), sure: [r] }).solved)) return null
  return { ...k, cards: wordings(cards, rng), core: core.map((c) => cards.findIndex((x) => x.c === c)) }
}

/** The same kind of clue gets the next wording every time, so that mats don't repeat themselves. */
function wordings(cards: Card[], rng: () => number): Card[] {
  const next = new Map<string, number>()
  return cards.map((card) => {
    const c = card.c
    const kind = [c.k, 'a' in c && c.a, 'b' in c && c.b, 'no' in c && c.no, 'trait' in c && c.trait].join()
    const v = next.get(kind) ?? Math.floor(rng() * 12)
    next.set(kind, v + 1)
    return { ...card, c: { ...c, v } }
  })
}

/** `told` = stories they have had already, the last one last. */
export function makeCase(players: number, level: Level, rng: () => number, told: readonly string[] = []): Case {
  // Decided once: cases without a culprit at the table are easier to make, so more of them would get through.
  const here = suspects(players) === players || rng() < AT_THE_TABLE
  for (let i = 0; ; i++) {
    const made = attempt(shape(players, here, told, rng), players, level, i > 60, rng)
    if (made) return made
  }
}
