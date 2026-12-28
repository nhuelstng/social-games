// Hock di her ("come and sit with us"): a round of cards for a table with something to
// drink. Every card is for everybody at the same time: ask → show → ask → … → over.
//
//   wer        point at somebody; whoever gets most fingers gets strokes
//   nia        who has done it gets a stroke; if it was only one, they tell and the others get it
//   oder       this or that; the smaller side gets it
//   kennst     one answers about themselves, who guesses wrong gets it
//   zahl       a secret yes or no and a guess how many said yes; the worst guess gets it
//   schwindel  one tells a story, true or not; who falls for it gets it
//   schnell    tap when it says Prost; the slowest and the hasty get it
//   paar       two look for something only they have in common
//   regel      one picks a house rule, which lasts until the next one
//   wasser     everybody has a glass of water
//
// Decisions in one place:
//  - This is not a drinking game, and has to stay that way: it is open to everybody from 12.
//    What counts is pencil strokes on the Fuizl (`sips` in the code, from when they were
//    sips), at most two per card. No alcohol among the glasses or the questions.
//  - There is no prize for many strokes, nobody wins, and the last page is about people.
//  - Everybody may pass on every question, and it costs nothing. The host and whoever a
//    card is about can swap it for another one.
//  - What people say to `zahl` never leaves the host, not even at the end: only the count
//    does, and only if enough people answered. It doesn't count towards who is alike either.
//  - Nobody waits for who is offline. Who comes late is in from the next card.
//  - Anybody may go on to the next card once everybody had time to look: the host may be at
//    the bar.
import { defineParty, onlineIds, pick, shuffle, type Env, type PartyState, type PartyView, type PlayerId } from '../party/party'
import { CARDS, type Deck, fitting, type Kind, type Taste } from './cards'

export type { Kind }
export const GLASSES = ['spezi', 'schorle', 'limo', 'eistee', 'kakao', 'wasser'] as const
export type Glass = (typeof GLASSES)[number]
export const LENGTHS = [12, 20, 32] as const

export interface Settings extends Taste {
  cards: number
}

/** What somebody tapped, `null` = pass. Its form depends on the card, see `clean`. */
export type Answer = string | number | boolean | [boolean, number] | null

export interface Round {
  /** Counts the cards of this evening. */
  n: number
  kind: Kind
  /** Place in the deck. */
  card: number
  phase: 'ask' | 'show'
  since: number
  endsAt: number | null
  /** Who was there when it was drawn. */
  ids: PlayerId[]
  /** Whom it is about: one for kennst, schwindel and regel, two for paar. */
  who: PlayerId[]
  answers: Record<PlayerId, Answer>
  /** schwindel: has to make it up. */
  lie: boolean
  /** schnell: when it says Prost. */
  goAt: number
  /** regel: to choose from. */
  offer: number[]
  sips: Record<PlayerId, number>
}

/** What the last page is made of. */
export interface Stats {
  sips: Record<PlayerId, number>
  /** Right about somebody else. */
  right: Record<PlayerId, number>
  /** People who fell for their stories. */
  fooled: Record<PlayerId, number>
  /** Fingers pointed at them. */
  fingers: Record<PlayerId, number>
  /** Fastest Prost in ms. */
  fast: Record<PlayerId, number>
  /** "a b", a < b: [answered the same, answered both]. */
  pairs: Record<string, [number, number]>
}

export interface Match {
  of: number
  round: Round
  /** It is over; `round` is the last card. */
  over: boolean
  rule: { card: number; by: PlayerId } | null
  caught: { n: number; by: PlayerId; who: PlayerId; at: number } | null
  /** Kinds so far, the last one last. */
  kinds: Kind[]
  /** How often somebody was the one it was about. */
  turns: Record<PlayerId, number>
  stats: Stats
}

export interface HockState extends PartyState {
  settings: Settings
  glasses: Record<PlayerId, Glass>
  match: Match | null
  /** Cards this table has had, like "nia12", the last one last. */
  seen: string[]
}

export interface RoundView extends Omit<Round, 'answers' | 'lie'> {
  /** Who has answered. */
  done: PlayerId[]
  mine: Answer | undefined
  /** Only for the one who tells, and for all afterwards. */
  lie: boolean | null
  /** show: what everybody said. For zahl only their guesses. */
  answers: Record<PlayerId, Answer> | null
  /** show, zahl: how many said yes; null if too few answered to keep it a secret. */
  count: number | null
}
export interface MatchView extends Omit<Match, 'round' | 'kinds' | 'turns'> {
  round: RoundView
  /** Which card of `of` this is. */
  at: number
}
export interface HockView extends PartyView {
  settings: Settings
  glasses: Record<PlayerId, Glass>
  match: MatchView | null
}

export type HockIntent =
  /** `seen` = cards the host's phone knows from other evenings. */
  | { type: 'start'; seen?: string[] }
  | { type: 'lobby' }
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'glass'; glass: Glass }
  /** `n` is the card that is meant, so that a late tap doesn't hit the next one. */
  | { type: 'answer'; n: number; answer: Answer }
  /** Another card of the same kind, please. */
  | { type: 'swap'; n: number }
  /** ask: the host doesn't want to wait. show: next card, for everybody. */
  | { type: 'next'; n: number; phase: Round['phase'] }
  | { type: 'caught'; who: PlayerId }
  /** The host calls it a night. */
  | { type: 'end' }

/** Time to answer, in seconds. */
export const SECONDS: Record<Kind, number> = { wer: 40, nia: 40, oder: 30, kennst: 45, zahl: 45, schwindel: 180, schnell: 0, paar: 90, regel: 40, wasser: 0 }
/** So long nobody can skip what has just come up. */
export const LOOK_MS = 1500
export const CAUGHT_MS = 4000
export const WATER_EVERY = 9
/** Fewer honest answers than this, and the count would give people away. */
export const ENOUGH = 3
const TOO_LATE_MS = 4000
const MAX_SEEN = 600

/** How often a kind comes up. */
const WEIGHTS: Record<Taste['crowd'], Partial<Record<Kind, number>>> = {
  new: { oder: 4, nia: 4, kennst: 3, schwindel: 3, paar: 3, zahl: 2, wer: 3, schnell: 2, regel: 1.5 },
  friends: { wer: 4, nia: 4, kennst: 3, zahl: 3, schwindel: 2.5, oder: 3, schnell: 2, regel: 1.5, paar: 1.5 },
}

export const cardOf = (kind: Kind, card: number) => (kind === 'schnell' || kind === 'wasser' ? null : CARDS[kind][card])
const zero = (): Stats => ({ sips: {}, right: {}, fooled: {}, fingers: {}, fast: {}, pairs: {} })
const plus = (r: Record<PlayerId, number>, id: PlayerId, by = 1) => ({ ...r, [id]: (r[id] ?? 0) + by })

// ---------- dealing ----------

function kindFor(s: HockState, before: Kind[], people: number, rng: () => number): Kind {
  const n = before.length + 1
  // An easy one to begin with.
  if (n === 1) return 'oder'
  if (n % WATER_EVERY === 0) return 'wasser'
  // Every evening gets a house rule, early enough to be broken.
  if (n === 5 && !before.includes('regel')) return 'regel'
  const last = before.slice(-2)
  // House rules want time to be broken.
  const ruled = before.slice(-7).includes('regel') || n < 4
  const options = (Object.entries(WEIGHTS[s.settings.crowd]) as [Kind, number][]).filter(
    ([k]) => !last.includes(k) && !(k === 'regel' && ruled) && !(k === 'paar' && people < 4),
  )
  let x = rng() * options.reduce((a, [, w]) => a + w, 0)
  return (options.find(([, w]) => (x -= w) < 0) ?? options[0])[0]
}

/** One that hasn't been, or else the one that was longest ago. */
function cardFor(s: HockState, deck: Deck, rng: () => number, not: readonly number[] = []): number {
  const all = fitting(deck, s.settings).filter((i) => !not.includes(i))
  const fresh = all.filter((i) => !s.seen.includes(deck + i))
  if (fresh.length) return pick(fresh, rng)
  return all.reduce((a, b) => (s.seen.lastIndexOf(deck + b) < s.seen.lastIndexOf(deck + a) ? b : a))
}

function deal(s: HockState, m: Match, env: Env, again?: Round): HockState {
  const { rng, now } = env, ids = onlineIds(s)
  if (!ids.length) return s
  const kind = again?.kind ?? kindFor(s, m.kinds, ids.length, rng)
  const seats = kind === 'paar' ? 2 : kind === 'kennst' || kind === 'schwindel' || kind === 'regel' ? 1 : 0
  // Whoever had the fewest turns.
  const fair = shuffle(ids, rng).sort((a, b) => (m.turns[a] ?? 0) - (m.turns[b] ?? 0))
  const who = again && again.who.every((id) => ids.includes(id)) ? again.who : fair.slice(0, seats)
  let seen = s.seen
  let card = 0, offer: number[] = []
  if (kind === 'regel') {
    const old = m.rule ? [m.rule.card] : []
    for (let i = 0; i < 3; i++) offer.push(cardFor({ ...s, seen }, 'regel', rng, [...old, ...offer]))
    card = offer[0]
    seen = [...seen, ...offer.map((i) => `regel${i}`)]
  } else if (kind !== 'schnell' && kind !== 'wasser') {
    card = cardFor(s, kind, rng)
    seen = [...seen, kind + card]
  }
  const goAt = kind === 'schnell' ? now + 5000 + Math.floor(rng() * 6000) : 0
  const round: Round = {
    n: (again?.n ?? m.round.n) + 1, kind, card, who, ids, offer, goAt,
    phase: kind === 'wasser' ? 'show' : 'ask',
    since: now,
    endsAt: goAt ? goAt + TOO_LATE_MS : SECONDS[kind] ? now + SECONDS[kind] * 1000 : null,
    answers: {}, sips: {},
    lie: kind === 'schwindel' && rng() < 0.5,
  }
  const turns = again ? m.turns : who.reduce((t, id) => plus(t, id), m.turns)
  return { ...s, seen: seen.slice(-MAX_SEEN), match: { ...m, round, turns, kinds: again ? m.kinds : [...m.kinds, kind] } }
}

// ---------- what a card comes to ----------

/** Turns what came over the wire into an answer to this card, or `undefined`. */
function clean(r: Round, by: PlayerId, x: unknown): Answer | undefined {
  const whole = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most
  const about = r.who.includes(by)
  if (r.kind === 'paar') return about && typeof x === 'boolean' ? x : undefined
  if (r.kind === 'regel') return about && r.offer.includes(x as number) ? (x as number) : undefined
  if (r.kind === 'schnell') return x === -1 || whole(x, 60_000) ? (x as number) : undefined
  if (r.kind === 'schwindel' && about) return undefined
  if (x === null) return null
  switch (r.kind) {
    case 'wer':
      return typeof x === 'string' && r.ids.includes(x) ? x : undefined
    case 'nia':
    case 'schwindel':
      return typeof x === 'boolean' ? x : undefined
    case 'oder':
      return whole(x, 1) ? x : undefined
    case 'kennst':
      return whole(x, 3) ? x : undefined
    case 'zahl':
      return Array.isArray(x) && x.length === 2 && typeof x[0] === 'boolean' && whole(x[1], r.ids.length) ? [x[0], x[1]] : undefined
    default:
      return undefined
  }
}

/** Who gets how many strokes. The heart of it, and pure: everything it needs is in the round. */
export function sipsFor(r: Round): Record<PlayerId, number> {
  const said = r.ids.flatMap((id) => (r.answers[id] !== undefined && r.answers[id] !== null ? [[id, r.answers[id]] as const] : []))
  const give = (ids: readonly PlayerId[], n = 1) => Object.fromEntries(ids.map((id) => [id, n]))
  const [one] = r.who
  const others = r.ids.filter((id) => !r.who.includes(id))
  switch (r.kind) {
    case 'wer': {
      const n = tally(said.map(([, x]) => x as PlayerId)), most = Math.max(0, ...Object.values(n))
      return give(Object.keys(n).filter((id) => n[id] === most), 2)
    }
    case 'nia': {
      const have = said.flatMap(([id, x]) => (x === true ? [id] : []))
      return have.length === 1 && said.length > 1 ? give(said.flatMap(([id]) => (id === have[0] ? [] : [id]))) : give(have)
    }
    case 'oder': {
      const [a, b] = [0, 1].map((side) => said.flatMap(([id, x]) => (x === side ? [id] : [])))
      // All of one mind, or split down the middle: everybody.
      return give(!a.length || !b.length || a.length === b.length ? [...a, ...b] : a.length < b.length ? a : b)
    }
    case 'kennst': {
      const truth = r.answers[one]
      if (typeof truth !== 'number') return {}
      const guesses = said.filter(([id]) => id !== one), wrong = guesses.flatMap(([id, x]) => (x === truth ? [] : [id]))
      return guesses.length && !wrong.length ? give([one], 2) : give(wrong)
    }
    case 'schwindel': {
      const wrong = said.flatMap(([id, x]) => (x === !r.lie ? [] : [id]))
      return said.length && !wrong.length ? give([one], 2) : give(wrong)
    }
    case 'zahl': {
      const count = countOf(r)
      if (count === null) return {}
      const off = said.map(([id, x]) => [id, Math.abs((x as [boolean, number])[1] - count)] as const), worst = Math.max(...off.map(([, d]) => d))
      return worst ? give(off.flatMap(([id, d]) => (d === worst ? [id] : []))) : {}
    }
    case 'schnell': {
      const late = r.ids.filter((id) => r.answers[id] === undefined), early = said.flatMap(([id, x]) => (x === -1 ? [id] : []))
      const ok = said.filter(([, x]) => x !== -1), slowest = Math.max(...ok.map(([, x]) => x as number))
      const slow = ok.length > 1 && !late.length ? ok.flatMap(([id, x]) => (x === slowest ? [id] : [])) : []
      return give([...late, ...early, ...slow])
    }
    case 'paar':
      return r.who.some((id) => r.answers[id] === true) ? give(others) : give(r.who)
    default:
      return {}
  }
}
const tally = (xs: readonly PlayerId[]) => xs.reduce<Record<PlayerId, number>>((n, x) => plus(n, x), {})

/** How many said yes, unless that would tell who. */
export function countOf(r: Round): number | null {
  const said = Object.values(r.answers).filter((x) => Array.isArray(x))
  return said.length >= ENOUGH ? said.filter((x) => (x as [boolean, number])[0]).length : null
}

const pairKey = (a: PlayerId, b: PlayerId) => (a < b ? `${a} ${b}` : `${b} ${a}`)

/** Opens the card: strokes, and what it says about people. */
function show(s: HockState, m: Match, env: Env): HockState {
  const r = m.round, st = m.stats
  // Not to an empty chair.
  const sips = Object.fromEntries(Object.entries(sipsFor(r)).filter(([id]) => r.ids.includes(id)))
  const stats: Stats = { ...st, pairs: { ...st.pairs } }
  for (const [id, n] of Object.entries(sips)) stats.sips = plus(stats.sips, id, n)
  const said = r.ids.flatMap((id) => (r.answers[id] !== undefined && r.answers[id] !== null ? [[id, r.answers[id]] as const] : []))
  if (r.kind === 'wer') for (const [, x] of said) stats.fingers = plus(stats.fingers, x as PlayerId)
  if (r.kind === 'wer' || r.kind === 'nia' || r.kind === 'oder')
    said.forEach(([a, x], i) =>
      said.slice(i + 1).forEach(([b, y]) => {
        const [same, both] = stats.pairs[pairKey(a, b)] ?? [0, 0]
        stats.pairs[pairKey(a, b)] = [same + Number(x === y), both + 1]
      }),
    )
  if (r.kind === 'schwindel' || (r.kind === 'kennst' && typeof r.answers[r.who[0]] === 'number')) {
    const truth = r.kind === 'schwindel' ? !r.lie : r.answers[r.who[0]]
    for (const [id, x] of said) {
      if (id === r.who[0]) continue
      if (x === truth) stats.right = plus(stats.right, id)
      else if (r.kind === 'schwindel') stats.fooled = plus(stats.fooled, r.who[0])
    }
  }
  if (r.kind === 'schnell') for (const [id, x] of said) if ((x as number) >= 0) stats.fast = { ...stats.fast, [id]: Math.min(x as number, stats.fast[id] ?? Infinity) }
  const chosen = r.answers[r.who[0]]
  // Whoever can't decide gets the first one.
  const rule = r.kind === 'regel' ? { card: typeof chosen === 'number' ? chosen : r.offer[0], by: r.who[0] } : m.rule
  return { ...s, match: { ...m, rule, stats, round: { ...r, card: r.kind === 'regel' ? rule!.card : r.card, phase: 'show', since: env.now, endsAt: null, sips } } }
}

/** Opens the card once nobody is left to wait for. */
function settle(s: HockState, env: Env): HockState {
  const m = s.match
  if (!m || m.over || m.round.phase !== 'ask') return s
  const r = m.round, here = onlineIds(s).filter((id) => r.ids.includes(id))
  if (r.endsAt && env.now >= r.endsAt) return show(s, m, env)
  if (!here.length) return s
  const done = (id: PlayerId) => r.answers[id] !== undefined
  // One word from either of the two is enough.
  if (r.kind === 'paar') return r.who.some(done) ? show(s, m, env) : s
  const wait = r.kind === 'regel' ? r.who : r.kind === 'schwindel' ? here.filter((id) => id !== r.who[0]) : here
  const left = wait.filter((id) => here.includes(id) && !done(id))
  // The one it is about has gone, and has said nothing.
  const lost = r.who.length === 1 && !here.includes(r.who[0]) && !done(r.who[0]) && r.kind !== 'schwindel'
  return lost || !left.length ? show(s, m, env) : s
}

function settings(old: Settings, x: unknown): Settings {
  if (!x || typeof x !== 'object') return old
  const { crowd, cheeky, cards } = x as Partial<Settings>
  return {
    crowd: crowd === 'new' || crowd === 'friends' ? crowd : old.crowd,
    cheeky: typeof cheeky === 'boolean' ? cheeky : old.cheeky,
    cards: LENGTHS.find((n) => n === cards) ?? old.cards,
  }
}

export const game = defineParty<HockState, HockView, HockIntent>({
  id: 'hock',
  min: 3,
  max: 12,
  create: () => ({ settings: { crowd: 'friends', cheeky: false, cards: 20 }, glasses: {}, match: null, seen: [] }),

  intent: (s, by, i, env) => {
    const m = s.match, host = by === s.hostId
    switch (i.type) {
      case 'start': {
        if (!host || (m && !m.over) || onlineIds(s).length < 3) return s
        const known = Array.isArray(i.seen) ? i.seen.slice(-MAX_SEEN).filter((x): x is string => typeof x === 'string' && x.length < 16) : []
        const none = { n: m?.round.n ?? 0 } as Round
        return deal(
          { ...s, seen: [...known.filter((x) => !s.seen.includes(x)), ...s.seen] },
          { of: s.settings.cards, round: none, over: false, rule: null, caught: null, kinds: [], turns: {}, stats: zero() },
          env,
        )
      }
      case 'lobby':
        return host && m ? { ...s, match: null } : s
      case 'settings': {
        const next = settings(s.settings, i.settings)
        return host && (!m || m.over) && JSON.stringify(next) !== JSON.stringify(s.settings) ? { ...s, settings: next } : s
      }
      case 'glass':
        return GLASSES.includes(i.glass) && s.glasses[by] !== i.glass ? { ...s, glasses: { ...s.glasses, [by]: i.glass } } : s
      case 'end':
        return host && m && !m.over ? { ...s, match: { ...m, over: true } } : s
      case 'answer': {
        if (!m || m.over || i.n !== m.round.n || m.round.phase !== 'ask' || !m.round.ids.includes(by)) return s
        const r = m.round
        // Nobody can take back a Prost.
        if (r.kind === 'schnell' && r.answers[by] !== undefined) return s
        const answer = clean(r, by, i.answer)
        if (answer === undefined || JSON.stringify(answer) === JSON.stringify(r.answers[by])) return s
        return settle({ ...s, match: { ...m, round: { ...r, answers: { ...r.answers, [by]: answer } } } }, env)
      }
      case 'swap':
        if (!m || m.over || i.n !== m.round.n || m.round.phase !== 'ask' || !cardOf(m.round.kind, 0)) return s
        return host || m.round.who.includes(by) ? deal(s, m, env, m.round) : s
      case 'next': {
        if (!m || m.over || i.n !== m.round.n || i.phase !== m.round.phase) return s
        if (m.round.phase === 'ask') return host && m.round.kind !== 'schnell' ? show(s, m, env) : s
        if (env.now - m.round.since < LOOK_MS) return s
        return m.kinds.length >= m.of ? { ...s, match: { ...m, over: true } } : deal(s, m, env)
      }
      case 'caught': {
        if (!m || m.over || !m.rule || i.who === by || !s.players.some((p) => p.id === i.who)) return s
        if (m.caught && env.now - m.caught.at < CAUGHT_MS) return s
        const caught = { n: (m.caught?.n ?? 0) + 1, by, who: i.who, at: env.now }
        return { ...s, match: { ...m, caught, stats: { ...m.stats, sips: plus(m.stats.sips, i.who) } } }
      }
      default:
        return s
    }
  },

  tick: settle,
  roster: settle,
  inRound: (s, id) => !!s.match && !s.match.over && s.players.some((p) => p.id === id),

  removed: (s, id) => {
    const { [id]: _, ...glasses } = s.glasses, m = s.match
    if (!m) return { ...s, glasses }
    const without = <T,>({ [id]: _, ...rest }: Record<PlayerId, T>) => rest
    const { stats: x, round: r } = m
    const stats: Stats = {
      sips: without(x.sips), right: without(x.right), fooled: without(x.fooled), fingers: without(x.fingers), fast: without(x.fast),
      pairs: Object.fromEntries(Object.entries(x.pairs).filter(([k]) => !k.split(' ').includes(id))),
    }
    // Fingers that point at an empty chair count for nobody.
    const answers = Object.fromEntries(Object.entries(without(r.answers)).filter(([, a]) => !(r.kind === 'wer' && a === id)))
    const round = { ...r, answers, ids: r.ids.filter((p) => p !== id), sips: without(r.sips) }
    return { ...s, glasses, match: { ...m, stats, round, caught: m.caught?.who === id || m.caught?.by === id ? null : m.caught } }
  },

  view: (s, me) => {
    const m = s.match
    if (!m) return { settings: s.settings, glasses: s.glasses, match: null }
    const { kinds, turns: _, round: r, ...rest } = m
    const { answers, lie, ...open } = r, shown = r.phase === 'show'
    return {
      settings: s.settings,
      glasses: s.glasses,
      match: {
        ...rest,
        at: kinds.length,
        round: {
          ...open,
          // How many yeses is as much of a secret as whose they are.
          done: Object.keys(answers),
          mine: answers[me],
          lie: shown || r.who.includes(me) ? lie : null,
          answers: !shown ? null : r.kind === 'zahl' ? Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, Array.isArray(a) ? a[1] : null])) : answers,
          count: shown && r.kind === 'zahl' ? countOf(r) : null,
        },
      },
    }
  },
})

// ---------- the last page ----------

export interface Award {
  id: 'alike' | 'apart' | 'knows' | 'liar' | 'talk' | 'fast' | 'dry'
  who: PlayerId[]
  /** Percent, people, times or milliseconds, whatever goes with it. */
  n: number
}
/** What the evening has shown. Only what enough cards speak for. */
export function awards(st: Stats, ids: readonly PlayerId[]): Award[] {
  const out: Award[] = []
  const pairs = Object.entries(st.pairs).flatMap(([k, [same, both]]) => {
    const who = k.split(' ')
    return both >= 3 && who.every((id) => ids.includes(id)) ? [{ who, share: same / both, both }] : []
  }).sort((a, b) => b.share - a.share || b.both - a.both)
  const first = pairs[0], last = pairs.at(-1)
  if (first) out.push({ id: 'alike', who: first.who, n: Math.round(first.share * 100) })
  if (first && last && last.share < first.share) out.push({ id: 'apart', who: last.who, n: Math.round(last.share * 100) })
  const best = (id: Award['id'], r: Record<PlayerId, number>, least: number, sign = 1) => {
    const list = ids.filter((p) => r[p] !== undefined && r[p] >= least), top = Math.max(...list.map((p) => sign * r[p]))
    const who = list.filter((p) => sign * r[p] === top)
    // Shared by half the table, it says nothing.
    if (who.length && who.length <= Math.max(1, ids.length / 3)) out.push({ id, who, n: sign * top })
  }
  best('knows', st.right, 2)
  best('liar', st.fooled, 2)
  best('talk', st.fingers, 3)
  best('fast', st.fast, 0, -1)
  best('dry', Object.fromEntries(ids.map((id) => [id, st.sips[id] ?? 0])), 0, -1)
  return out
}
