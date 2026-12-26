// One duel at the card table: whose turn, who sits where, what everybody is
// worth. Knows nothing about rooms, names or clocks (that is game.ts), and the
// screens use the same functions to show strengths and allowed places.
import { type Env, shuffle } from '../party/party'
import { card, type CardDef, type Row, SKY, VEREIN, type VereinId } from './cards'

/** `k` tells two Schuhplattler apart; `c` is the card id. */
export interface Held {
  k: number
  c: string
}
export interface Unit extends Held {
  /** Roasted: worth 1, for as long as they sit there. */
  roasted?: boolean
  /** Between rounds: drawn to stay for the next one (monastery). */
  stays?: boolean
}
export type Seat = 0 | 1
export type Rows<T> = [T, T, T]

export interface Side {
  verein: VereinId
  /** Trouser buttons. A lost round costs one. */
  buttons: number
  hand: Held[]
  deck: Held[]
  /** Guests who went home. Specials are simply used up. */
  gone: Held[]
  rows: Rows<Unit[]>
  prosit: Rows<boolean>
  passed: boolean
  /** The leader has not been called yet. */
  leader: boolean
  /** Cards that may still be exchanged before the game starts; -1 once done. */
  swaps: number
}

/** What just happened, for the screens to tell. */
export interface Happening {
  n: number
  by: Seat
  what: 'card' | 'leader' | 'pass'
  /** The card played; for the Wine Queen the weather she ordered. */
  c?: string
  k?: number
  row?: Row
  /** On whose side the card ended up. */
  side?: Seat
  /** Sent home. */
  hit?: { c: string; k: number; side: Seat }[]
  /** Came along (procession). */
  along?: number
  /** Brought back by a medic, taken back by Brotzeit or the Abbot, or roasted. */
  other?: { c: string; k: number }
  drew?: number
}

export interface RoundEnd {
  totals: [number, number]
  winner: Seat | null
  /** The monastery's guest who stays, per side. */
  stays: [string | null, string | null]
}

export interface Duel {
  phase: 'swap' | 'play' | 'round' | 'over'
  sides: [Side, Side]
  turn: Seat
  /** Who opened this round. */
  first: Seat
  round: number
  weather: Rows<boolean>
  rounds: RoundEnd[]
  log: Happening[]
  /** Counts happenings, so that a screen notices a new one. */
  n: number
}

export type Move =
  | { type: 'play'; k: number; row?: Row; target?: number }
  | { type: 'leader'; row?: Row; target?: number; sky?: number }
  | { type: 'pass' }

export const HAND = 10
export const SWAPS = 2
/** Whoever opens shows their cards first, so they may exchange one more. */
export const SWAPS_FIRST = 3
const LOG = 8

export const other = (s: Seat): Seat => (s ? 0 : 1)
const seats: Seat[] = [0, 1]
const ROW: Row[] = [0, 1, 2]

export function deal(vereine: [VereinId, VereinId], env: Env): Duel {
  let k = 0
  const first: Seat = env.rng() < 0.5 ? 0 : 1
  const side = (verein: VereinId, seat: Seat): Side => {
    const cards = Object.entries(VEREIN[verein].deck).flatMap(([c, n]) => Array.from({ length: n }, () => c))
    // Numbered after the shuffle: the number must not tell what card it is.
    const deck = shuffle(cards, env.rng).map((c) => ({ k: ++k, c }))
    return {
      verein,
      buttons: 2,
      hand: sorted(deck.slice(0, HAND)),
      deck: deck.slice(HAND),
      gone: [],
      rows: [[], [], []],
      prosit: [false, false, false],
      passed: false,
      leader: true,
      swaps: seat === first ? SWAPS_FIRST : SWAPS,
    }
  }
  return {
    phase: 'swap',
    sides: [side(vereine[0], 0), side(vereine[1], 1)],
    turn: first,
    first,
    round: 1,
    weather: [false, false, false],
    rounds: [],
    log: [],
    n: 0,
  }
}

const RANK = ['guest', 'prosit', 'brotzeit', 'roast', 'watschn', 'weather', 'clear']
/** A tidy hand: guests by row and strength, then everything else. */
export function sorted(hand: Held[]): Held[] {
  const key = (h: Held) => {
    const c = card(h.c)
    return RANK.indexOf(c.kind) * 1000 + (c.kind === 'guest' ? c.rows[0] * 100 : 0) + c.power
  }
  return [...hand].sort((a, b) => key(a) - key(b) || a.c.localeCompare(b.c) || a.k - b.k)
}

// ---------- strength ----------

/** Immune to everything but a roast (which has already happened then). */
const isStar = (u: Unit) => !!card(u.c).star && !u.roasted

/** What everybody in a row is worth right now, in the order they sit. */
export function strengths(row: Unit[], opt: { weather: boolean; prosit: boolean; verein: VereinId }): number[] {
  const cheers = row.filter((u) => card(u.c).ability === 'cheer').length
  return row.map((u) => {
    const c = card(u.c)
    if (isStar(u)) return c.power
    let v = u.roasted ? 1 : c.power
    if (opt.weather) v = opt.verein === 'franken' ? Math.ceil(v / 2) : Math.min(v, 1)
    if (c.ability === 'bond') v *= row.filter((x) => x.c === u.c).length
    v += cheers - (c.ability === 'cheer' ? 1 : 0)
    return opt.prosit ? v * 2 : v
  })
}

type Board = Pick<Side, 'rows' | 'prosit' | 'verein'>
export const rowStrengths = (s: Board, weather: Rows<boolean>, r: Row) =>
  strengths(s.rows[r], { weather: weather[r], prosit: s.prosit[r], verein: s.verein })
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const rowTotal = (s: Board, weather: Rows<boolean>, r: Row) => sum(rowStrengths(s, weather, r))
export const total = (s: Board, weather: Rows<boolean>) => sum(ROW.map((r) => rowTotal(s, weather, r)))

// ---------- what may be played ----------

/** A guest a medic, the Abbot or Brotzeit can deal with: Prominenz comes and goes as it likes. */
const ordinary = (u: Held) => card(u.c).kind === 'guest' && !card(u.c).star
export const comebacks = (s: Pick<Side, 'gone'>): Held[] => s.gone.filter(ordinary)
export const recallable = (s: Pick<Side, 'rows'>): Unit[] => s.rows.flat().filter(ordinary)
/** Whom a roast can hit: anybody who is still worth something. */
export const roastable = (s: Pick<Side, 'rows'>): Unit[] => s.rows.flat().filter((u) => !u.roasted)

/** What a player still has to decide once the card is chosen. */
export function needs(c: CardDef): 'row' | 'comeback' | 'mine' | 'theirs' | null {
  if (c.kind === 'prosit') return 'row'
  if (c.kind === 'brotzeit') return 'mine'
  if (c.kind === 'roast') return 'theirs'
  if (c.ability === 'medic') return 'comeback'
  return c.kind === 'guest' && c.rows.length > 1 ? 'row' : null
}

type Mine = Pick<Side, 'rows' | 'prosit' | 'gone' | 'leader' | 'verein'>
/** Rows this card may go to, on the side where it sits down. */
export function rowsFor(c: CardDef, me: Pick<Side, 'prosit'>): Row[] {
  return c.kind === 'prosit' ? ROW.filter((r) => !me.prosit[r]) : c.kind === 'guest' ? c.rows : []
}

/** Could this card be played now at all? */
export function playable(c: CardDef, me: Mine, they: Pick<Side, 'rows'>): boolean {
  if (c.kind === 'prosit') return rowsFor(c, me).length > 0
  if (c.kind === 'brotzeit') return recallable(me).length > 0
  if (c.kind === 'roast') return roastable(they).length > 0
  return true
}
export function leaderReady(me: Mine & { deckLeft: number }): boolean {
  if (!me.leader) return false
  const need = VEREIN[me.verein].leader.needs
  if (need === 'row') return me.prosit.some((p) => !p)
  if (need === 'gone') return comebacks(me).length > 0
  return need === 'sky' || me.deckLeft > 0
}

// ---------- moves ----------

/** Works on a private copy, so the functions below may simply write into it. */
const copy = (d: Duel): Duel => JSON.parse(JSON.stringify(d)) as Duel

const draw = (s: Side, n: number): number => {
  const got = s.deck.splice(0, n)
  s.hand = sorted([...s.hand, ...got])
  return got.length
}

/** Exchange a card before the first round. The old one goes under the deck, so it can't come straight back. */
export function swap(d0: Duel, seat: Seat, k: number, env: Env): Duel {
  const s0 = d0.sides[seat]
  if (d0.phase !== 'swap' || s0.swaps < 1 || !s0.hand.some((h) => h.k === k) || !s0.deck.length) return d0
  const d = copy(d0)
  const s = d.sides[seat]
  const i = s.hand.findIndex((h) => h.k === k)
  const [old] = s.hand.splice(i, 1)
  draw(s, 1)
  s.deck.splice(Math.floor(env.rng() * (s.deck.length + 1)), 0, old)
  s.swaps--
  return d
}

/** Done exchanging. Once both are, the first round opens. */
export function keep(d0: Duel, seat: Seat): Duel {
  if (d0.phase !== 'swap' || d0.sides[seat].swaps < 0) return d0
  const d = copy(d0)
  d.sides[seat].swaps = -1
  if (d.sides.every((s) => s.swaps < 0)) d.phase = 'play'
  return d
}

/** Sends people home and says who went. */
function sendHome(d: Duel, side: Seat, r: Row, ks: number[]): NonNullable<Happening['hit']> {
  const s = d.sides[side]
  const out = s.rows[r].filter((u) => ks.includes(u.k))
  s.rows[r] = s.rows[r].filter((u) => !ks.includes(u.k))
  s.gone.push(...out.map(({ k, c }) => ({ k, c })))
  return out.map(({ k, c }) => ({ k, c, side }))
}

/** The strongest ordinary guests in the given rows, all of them if they are level. */
function strongest(d: Duel, where: [Seat, Row][]): { side: Seat; r: Row; k: number }[] {
  const all = where.flatMap(([side, r]) => {
    const v = rowStrengths(d.sides[side], d.weather, r)
    return d.sides[side].rows[r].flatMap((u, i) => (isStar(u) ? [] : [{ side, r, k: u.k, v: v[i] }]))
  })
  const top = Math.max(0, ...all.map((x) => x.v))
  return all.filter((x) => x.v === top)
}
const everywhere: [Seat, Row][] = seats.flatMap((s) => ROW.map((r): [Seat, Row] => [s, r]))

/** Somebody sits down and does what they do. `h` is already out of the hand, the deck or the pile. */
function seatGuest(d: Duel, by: Seat, h: Held, row: Row, target: number | undefined, tell: Happening) {
  const c = card(h.c)
  const me = d.sides[by]
  const side = c.ability === 'spy' ? other(by) : by
  d.sides[side].rows[row].push({ k: h.k, c: h.c })
  if (c.ability === 'spy') tell.drew = (tell.drew ?? 0) + draw(me, 2)
  if (c.ability === 'muster') {
    const mates = [...me.hand, ...me.deck].filter((x) => card(x.c).group === c.group)
    me.hand = me.hand.filter((x) => !mates.includes(x))
    me.deck = me.deck.filter((x) => !mates.includes(x))
    for (const m of mates) me.rows[card(m.c).rows[0]].push({ k: m.k, c: m.c })
    tell.along = (tell.along ?? 0) + mates.length
  }
  if (c.ability === 'slap') {
    const o = other(by)
    if (rowTotal(d.sides[o], d.weather, row) >= 10) {
      const top = strongest(d, [[o, row]])
      tell.hit = [...(tell.hit ?? []), ...sendHome(d, o, row, top.map((x) => x.k))]
    }
  }
  if (c.ability === 'medic') {
    // A medic who was brought back by a medic takes the best there is.
    const can = comebacks(me)
    const back = can.find((x) => x.k === target) ?? [...can].sort((a, b) => card(b.c).power - card(a.c).power)[0]
    if (back) {
      me.gone = me.gone.filter((x) => x.k !== back.k)
      tell.other ??= back
      seatGuest(d, by, back, card(back.c).rows[0], undefined, tell)
    }
  }
  return side
}

/** Does the move and passes the turn on; returns the duel itself if the move isn't allowed. */
export function move(d0: Duel, by: Seat, m: Move, env: Env): Duel {
  if (d0.phase !== 'play' || d0.turn !== by || d0.sides[by].passed) return d0
  const d = copy(d0)
  const me = d.sides[by]
  const they = d.sides[other(by)]
  const tell: Happening = { n: d.n + 1, by, what: m.type === 'play' ? 'card' : m.type }

  if (m.type === 'pass') {
    me.passed = true
  } else if (m.type === 'leader') {
    if (!leaderReady({ ...me, deckLeft: me.deck.length })) return d0
    const need = VEREIN[me.verein].leader.needs
    if (need === 'row') {
      const r = ROW.find((r) => r === m.row)
      if (r === undefined || me.prosit[r]) return d0
      me.prosit[r] = true
      tell.row = r
    } else if (need === 'gone') {
      const back = comebacks(me).find((x) => x.k === m.target)
      if (!back) return d0
      me.gone = me.gone.filter((x) => x.k !== back.k)
      me.hand = sorted([...me.hand, back])
      tell.other = back
    } else if (need === 'sky') {
      const c = SKY.find((_, i) => i === m.sky)
      if (!c) return d0
      sky(d, card(c))
      tell.c = c
    } else tell.drew = draw(me, 1)
    me.leader = false
  } else {
    const h = me.hand.find((x) => x.k === m.k)
    if (!h) return d0
    const c = card(h.c)
    me.hand = me.hand.filter((x) => x.k !== h.k)
    tell.c = h.c
    tell.k = h.k
    if (c.kind === 'guest') {
      const row = c.rows.length === 1 ? c.rows[0] : c.rows.find((r) => r === m.row)
      if (row === undefined) return d0
      // Nobody to bring back is fine. Somebody to bring back, but no word whom, is not.
      if (c.ability === 'medic' && comebacks(me).length && !comebacks(me).some((x) => x.k === m.target)) return d0
      tell.row = row
      tell.side = seatGuest(d, by, h, row, m.target, tell)
    } else if (c.kind === 'prosit') {
      const r = ROW.find((r) => r === m.row)
      if (r === undefined || me.prosit[r]) return d0
      me.prosit[r] = true
      tell.row = r
    } else if (c.kind === 'watschn') {
      const top = strongest(d, everywhere)
      tell.hit = everywhere.flatMap(([s, r]) => sendHome(d, s, r, top.filter((x) => x.side === s && x.r === r).map((x) => x.k)))
    } else if (c.kind === 'brotzeit') {
      const u = recallable(me).find((x) => x.k === m.target)
      if (!u) return d0
      me.rows = me.rows.map((row) => row.filter((x) => x.k !== u.k)) as Rows<Unit[]>
      me.hand = sorted([...me.hand, { k: u.k, c: u.c }])
      tell.other = { k: u.k, c: u.c }
    } else if (c.kind === 'roast') {
      const u = roastable(they).find((x) => x.k === m.target)
      if (!u) return d0
      u.roasted = true
      tell.other = { k: u.k, c: u.c }
    } else sky(d, c)
  }

  d.n = tell.n
  d.log = [...d.log, tell].slice(-LOG)
  if (!they.passed) d.turn = other(by)
  return settle(d, env)
}

function sky(d: Duel, c: CardDef) {
  if (c.kind === 'clear') d.weather = [false, false, false]
  else d.weather[c.rows[0]] = true
}

/** Nothing left to play: pass by itself. Both passed: count. */
function settle(d: Duel, env: Env): Duel {
  for (let i = 0; i < 2; i++) {
    const s = d.sides[d.turn]
    if (!s.passed && !s.hand.length && !leaderReady({ ...s, deckLeft: s.deck.length })) {
      s.passed = true
      if (!d.sides[other(d.turn)].passed) d.turn = other(d.turn)
    }
  }
  return d.sides.every((s) => s.passed) ? count(d, env) : d
}

function count(d: Duel, env: Env): Duel {
  const totals: [number, number] = [total(d.sides[0], d.weather), total(d.sides[1], d.weather)]
  let winner: Seat | null = totals[0] === totals[1] ? null : totals[0] > totals[1] ? 0 : 1
  if (winner === null) {
    const tough = seats.filter((s) => d.sides[s].verein === 'minga')
    if (tough.length === 1) winner = tough[0]
  }
  for (const s of seats) if (winner !== s) d.sides[s].buttons--
  // Drawn now, so that the count can already say who stays.
  const over = d.sides.some((s) => s.buttons <= 0)
  const lot = (s: Seat): Unit | null => {
    const can = d.sides[s].verein === 'kloster' && !over ? recallable(d.sides[s]) : []
    return can.length ? can[Math.floor(env.rng() * can.length)] : null
  }
  const stay = seats.map(lot)
  for (const s of seats) d.sides[s].rows = d.sides[s].rows.map((row) => row.map((u) => (u.k === stay[s]?.k ? { ...u, stays: true } : u))) as Rows<Unit[]>
  d.rounds.push({ totals, winner, stays: [stay[0]?.c ?? null, stay[1]?.c ?? null] })
  d.phase = over ? 'over' : 'round'
  return d
}

/** Clears the table and opens the next round. */
export function nextRound(d0: Duel, env: Env): Duel {
  if (d0.phase !== 'round') return d0
  const d = copy(d0)
  const { winner } = d.rounds[d.rounds.length - 1]
  for (const s of seats) {
    const side = d.sides[s]
    side.rows = side.rows.map((row) => {
      side.gone.push(...row.filter((u) => !u.stays).map(({ k, c }) => ({ k, c })))
      return row.filter((u) => u.stays).map(({ k, c }) => ({ k, c }))
    }) as Rows<Unit[]>
    side.prosit = [false, false, false]
    side.passed = false
    if (side.verein === 'oberland' && winner === s) draw(side, 1)
  }
  d.weather = [false, false, false]
  d.round++
  d.first = winner ?? other(d.first)
  d.turn = d.first
  d.phase = 'play'
  d.log = []
  return settle(d, env)
}

/** The winner of a finished duel; null is a draw: both without trousers. */
export function winnerOf(d: { sides: Pick<Side, 'buttons'>[] }): Seat | null {
  const up = seats.filter((s) => d.sides[s].buttons > 0)
  return up.length === 1 ? up[0] : null
}
