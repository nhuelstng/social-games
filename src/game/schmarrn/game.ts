// "Schmarrn": nonsense, and a dessert. A question appears whose true answer
// sounds made up. Everybody writes a lie that sounds true; then all lies and the
// truth lie in one pan and everybody takes a piece.
//
//   lobby -> [ write -> pick -> reveal -> score ] x rounds -> podium
//
// - write: one lie each. Whoever types the truth is told so (`close`), nobody
//   else notices. Zenzi, the cook, whispers a lie on request; served as it is,
//   it brings half.
// - pick: the options, at least five; Zenzi fills up with her own lies. All
//   texts look alike (`dish`), equal lies are one piece with several cooks.
// - reveal: runs on the host's clock, so all phones see the same thing. Only
//   pieces that somebody took are shown, the least popular first, the truth
//   last. Two beats per piece: 0 = who took it, 1 = who cooked it.
// - score: truth, background, who gets what. The host goes on when the laughing
//   is over; everything before that has a clock.
//
// Buttons and rules follow each phone, but questions, truths and lies lie side by side
// and have to be in one language. The host chooses it (`settings.lang`), and because no
// translation is in here, their phone sends some questions along with `start` (`deck`).
// That doesn't leave the phone: the others only get to see `view`. No deck: English.
//
// Points are plums. The last question counts double.
//
// Offline players never block. But right after a reload of the host everybody
// is offline for a moment, so an early end waits `GRACE` ms for the missing.
import { type Env, defineParty, onlineIds, type PartyState, type PartyView, pick, type PlayerId, shuffle } from '../party/party'
import { type Cat, CATS, type Deck, isQuestion, type Question, question, QUESTIONS, readDeck } from './questions'
import { dish, isTruth, type Lang, LANGUAGES, MAX_LIE, same } from './text'

export type { Cat, Lang }
export { CATS, MAX_LIE }

export const ROUNDS = [4, 6, 8, 12] as const
export const WRITE_SECONDS = [45, 75, 120] as const
export const PICK_SECONDS = [20, 35, 60] as const

export const TRUTH = 3
export const FOOLED = 2
export const FOOLED_WITH_HELP = 1
export const FELL_FOR_ZENZI = -1

/** Options including the truth. */
const MIN_OPTIONS = 5
const GRACE = 8_000
/** What the beats of the reveal take. A bit longer when many names appear. */
const BEAT = { taken: 2_300, cook: 2_900, drumroll: 2_600, truth: 4_200, name: 250 }

export interface Settings {
  cats: Cat[]
  rounds: number
  write: number
  pick: number
  /** The language of the questions, or null as long as nobody has chosen: then that of the host's phone. */
  lang: Lang | null
  phone: Lang
}
/** What the questions will be in. Rooms from before there was a choice are English. */
export const langOf = (s: Settings): Lang => s.lang ?? s.phone ?? 'en'

export interface Option {
  text: string
  kind: 'truth' | 'lie' | 'house'
  by: PlayerId[]
}

export interface Tally {
  truth: number
  /** People who took a lie of mine. */
  fooled: number
  /** Lies I took, Zenzi's included. */
  fell: number
  zenzi: number
  /** Times I typed the truth by accident. */
  honest: number
}
const NOTHING: Tally = { truth: 0, fooled: 0, fell: 0, zenzi: 0, honest: 0 }

export type Phase = 'write' | 'pick' | 'reveal' | 'score' | 'podium'

export interface Match {
  n: number
  of: number
  phase: Phase
  q: string
  /** Who takes part in this question. Late guests are in from the next one. */
  ids: PlayerId[]
  endsAt: number | null
  /** Everybody here is done, somebody is missing: when to go on without them. */
  graceAt: number | null
  lies: Record<PlayerId, string>
  /** Zenzi's whisper: which of the house lies. */
  tips: Record<PlayerId, number>
  /** How often somebody typed the truth in this round. */
  close: Record<PlayerId, number>
  options: Option[]
  picks: Record<PlayerId, number>
  /** Options in the order in which they are revealed, the truth last. */
  queue: number[]
  /** Position in the queue, times two, plus the beat. */
  step: number
  gains: Record<PlayerId, number>
  scores: Record<PlayerId, number>
  tally: Record<PlayerId, Tally>
  /** The lie most people fell for so far. */
  best: Best | null
}

export interface Best {
  text: string
  q: string
  by: PlayerId[]
  fooled: number
}

export interface SchmarrnState extends PartyState {
  settings: Settings
  /** Question ids, the longest ago first. */
  used: string[]
  /** What is asked in this game if it isn't the English questions. Never leaves the host. */
  deck: Deck | null
  match: Match | null
}

export type SchmarrnIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  /** `seen`: questions this phone has hosted before, the longest ago first. */
  | { type: 'start'; seen?: string[]; deck?: Deck }
  | { type: 'lie'; text: string }
  | { type: 'tip' }
  | { type: 'pick'; index: number }
  | { type: 'next' }
  | { type: 'skip' }
  | { type: 'lobby' }

/** One piece as it is known so far. */
export interface Shown {
  index: number
  /** Who took it. */
  taken: PlayerId[]
  kind: Option['kind'] | null
  by: PlayerId[]
  /** Plums for each of its cooks, in the same order. */
  earned: number[]
}

export interface Award {
  id: 'liar' | 'nose' | 'gullible' | 'zenzi' | 'honest'
  ids: PlayerId[]
  n: number
}

export interface MatchView {
  n: number
  of: number
  double: boolean
  phase: Phase
  /** What the question is in, and all the answers. */
  lang: Lang
  cat: Cat
  q: string
  ids: PlayerId[]
  endsAt: number | null
  scores: Record<PlayerId, number>
  /** Who has handed in a lie (write) or taken a piece (pick). */
  done: PlayerId[]
  myLie: string | null
  myTip: string | null
  /** How often I have typed the truth. */
  myClose: number
  options: string[]
  /** Which one is my own lie. */
  mine: number | null
  myPick: number | null
  /** Pieces already lifted out of the pan, in order. */
  shown: Shown[]
  /** The truth is next: the drum roll. */
  drumroll: boolean
  /** From the score on: everything. */
  answer: { id: string; a: string; why: string; options: Shown[]; gains: Record<PlayerId, number> } | null
  podium: { awards: Award[]; best: Best | null } | null
}

export interface SchmarrnView extends PartyView {
  settings: Settings
  match: MatchView | null
}

export const game = defineParty<SchmarrnState, SchmarrnView, SchmarrnIntent>({
  id: 'schmarrn',
  min: 3,
  max: 10,
  create: () => ({ settings: { cats: [...CATS], rounds: 6, write: 75, pick: 35, lang: null, phone: 'en' }, used: [], deck: null, match: null }),

  intent(s, by, i, env) {
    const m = s.match
    const host = by === s.hostId
    switch (i.type) {
      case 'settings':
        return host && !m ? withSettings(s, i.settings) : s
      case 'start':
        return host && (!m || m.phase === 'podium') ? start(s, i, env) : s
      case 'next':
        if (!host || m?.phase !== 'score') return s
        return m.n < m.of ? ask(s, m, env) : { ...s, match: { ...m, phase: 'podium', endsAt: null } }
      case 'skip':
        return host && m ? advance(s, m, env) : s
      case 'lobby':
        return host && m ? { ...s, match: null } : s
      case 'lie':
        return m?.phase === 'write' && m.ids.includes(by) ? lie(s, m, by, i.text, env) : s
      case 'tip':
        return m?.phase === 'write' && m.ids.includes(by) && !Object.hasOwn(m.tips, by) ? tip(s, m, by, env) : s
      case 'pick': {
        if (m?.phase !== 'pick' || !m.ids.includes(by)) return s
        const o = Number.isInteger(i.index) ? m.options[i.index] : undefined
        if (!o || o.by.includes(by) || m.picks[by] === i.index) return s
        return progress({ ...s, match: { ...m, picks: { ...m.picks, [by]: i.index } } }, env)
      }
      default:
        return s
    }
  },

  tick(s, env) {
    const m = s.match
    const due = m && [m.endsAt, m.graceAt].some((t) => t !== null && env.now >= t)
    return due ? advance(s, m, env) : s
  },

  inRound: (s, id) => !!s.match && s.match.phase !== 'podium' && s.match.ids.includes(id),

  removed(s, id) {
    const m = s.match
    if (!m) return s
    if (s.players.length < 2) return { ...s, match: null }
    const without = <T>(r: Record<PlayerId, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id))
    return {
      ...s,
      match: {
        ...m,
        ids: m.ids.filter((x) => x !== id),
        lies: without(m.lies),
        tips: without(m.tips),
        close: without(m.close),
        picks: without(m.picks),
        gains: without(m.gains),
        scores: without(m.scores),
        tally: without(m.tally),
        // Their piece stays in the pan. If nobody else had the same idea, Zenzi takes the blame.
        options: m.options.map((o) => {
          const by = o.by.filter((x) => x !== id)
          return o.kind === 'lie' && !by.length ? { ...o, kind: 'house', by } : { ...o, by }
        }),
        best: m.best && { ...m.best, by: m.best.by.filter((x) => x !== id) },
      },
    }
  },

  roster: (s, env) => progress(s, env),

  view(s, me) {
    const m = s.match
    return { settings: s.settings, match: m && viewMatch(s, m, me) }
  },
})

/** A question of this game, in the language it is played in. */
const asked = (s: SchmarrnState, id: string): Question => s.deck?.questions.find((q) => q.id === id) ?? question(id)
const spoken = (s: SchmarrnState): Lang => s.deck?.lang ?? 'en'

const has = <T>(list: readonly T[], x: unknown): x is T => list.includes(x as T)

function withSettings(s: SchmarrnState, patch: unknown): SchmarrnState {
  if (typeof patch !== 'object' || patch === null) return s
  const p = patch as Partial<Record<keyof Settings, unknown>>
  const next = { ...s.settings }
  if (has(ROUNDS, p.rounds)) next.rounds = p.rounds
  if (has(WRITE_SECONDS, p.write)) next.write = p.write
  if (has(PICK_SECONDS, p.pick)) next.pick = p.pick
  if (p.lang === null || has(LANGUAGES, p.lang)) next.lang = p.lang as Lang | null
  if (has(LANGUAGES, p.phone)) next.phone = p.phone
  if (Array.isArray(p.cats)) {
    const cats = CATS.filter((c) => (p.cats as unknown[]).includes(c))
    if (cats.length) next.cats = cats
  }
  return JSON.stringify(next) === JSON.stringify(s.settings) ? s : { ...s, settings: next }
}

function start(s: SchmarrnState, { seen, deck }: { seen?: unknown; deck?: unknown }, env: Env): SchmarrnState {
  if (onlineIds(s).length < 3) return s
  const known = Array.isArray(seen) ? [...new Set(seen.filter(isQuestion))] : []
  const used = [...known, ...s.used.filter((id) => !known.includes(id))]
  return ask({ ...s, used, deck: readDeck(deck, s.settings.cats) }, null, env)
}

/** The next question for everybody at the table. */
function ask(s: SchmarrnState, before: Match | null, env: Env): SchmarrnState {
  const { cats, rounds, write } = s.settings
  const all = s.deck?.questions ?? QUESTIONS
  let used = s.used
  const fresh = () => all.filter((q) => cats.includes(q.cat) && !used.includes(q.id))
  let pool = fresh()
  if (!pool.length) {
    // All used up: the older half may come again.
    const old = used.filter((id) => all.some((q) => q.id === id && cats.includes(q.cat)))
    const free = new Set(old.slice(0, Math.ceil(old.length / 2)))
    used = used.filter((id) => !free.has(id))
    pool = fresh()
  }
  // Every category gets its turn, however many questions it has. Not twice in a row if avoidable.
  const open = CATS.filter((c) => pool.some((q) => q.cat === c))
  const last = before && question(before.q).cat
  const cat = pick(open.length > 1 ? open.filter((c) => c !== last) : open, env.rng)
  const q = pick(pool.filter((q) => q.cat === cat), env.rng)
  const ids = s.players.map((p) => p.id)
  const start0 = Object.fromEntries(ids.map((id) => [id, before?.scores[id] ?? 0]))
  const match: Match = {
    n: (before?.n ?? 0) + 1,
    of: before?.of ?? rounds,
    phase: 'write',
    q: q.id,
    ids,
    endsAt: env.now + write * 1000,
    graceAt: null,
    lies: {},
    tips: {},
    close: {},
    options: [],
    picks: {},
    queue: [],
    step: 0,
    gains: {},
    scores: start0,
    tally: Object.fromEntries(ids.map((id) => [id, before?.tally[id] ?? NOTHING])),
    best: before?.best ?? null,
  }
  return { ...s, used: [...used, q.id], match }
}

function lie(s: SchmarrnState, m: Match, by: PlayerId, raw: unknown, env: Env): SchmarrnState {
  const l = spoken(s)
  const text = typeof raw === 'string' ? [...dish(raw.slice(0, 200), l)].slice(0, MAX_LIE).join('').trim() : ''
  if (!text || m.lies[by] === text) return s
  const q = asked(s, m.q)
  if (isTruth(text, [q.a, ...q.ok], l)) {
    const n = (m.close[by] ?? 0) + 1
    // Counting to three is enough for the medal, and nobody can fill the state by hammering.
    const t = m.tally[by] ?? NOTHING
    const tally = n === 1 ? { ...m.tally, [by]: { ...t, honest: t.honest + 1 } } : m.tally
    return { ...s, match: { ...m, close: { ...m.close, [by]: n }, tally } }
  }
  return progress({ ...s, match: { ...m, lies: { ...m.lies, [by]: text } } }, env)
}

function tip(s: SchmarrnState, m: Match, by: PlayerId, env: Env): SchmarrnState {
  const all = asked(s, m.q).house.map((_, i) => i)
  const free = all.filter((i) => !Object.values(m.tips).includes(i))
  return { ...s, match: { ...m, tips: { ...m.tips, [by]: pick(free.length ? free : all, env.rng) } } }
}

/** Is everybody done who is here? Then go on, at once or after a moment for those who dropped out. */
function progress(s: SchmarrnState, env: Env): SchmarrnState {
  const m = s.match
  if (m?.phase !== 'write' && m?.phase !== 'pick') return s
  const done = m.phase === 'write' ? m.lies : m.picks
  const online = onlineIds(s).filter((id) => m.ids.includes(id))
  const ready = online.length > 0 && online.every((id) => Object.hasOwn(done, id))
  if (ready && m.ids.every((id) => Object.hasOwn(done, id) || online.includes(id))) return advance(s, m, env)
  if (ready === (m.graceAt !== null)) return s
  return { ...s, match: { ...m, graceAt: ready ? env.now + GRACE : null } }
}

/** One phase, or one beat of the reveal, further. */
function advance(s: SchmarrnState, m: Match, env: Env): SchmarrnState {
  switch (m.phase) {
    case 'write':
      return { ...s, match: { ...m, phase: 'pick', options: cook(s, m, env), graceAt: null, endsAt: env.now + s.settings.pick * 1000 } }
    case 'pick': {
      const eaters = (i: number) => Object.values(m.picks).filter((x) => x === i).length
      const truth = m.options.findIndex((o) => o.kind === 'truth')
      const lies = m.options.map((_, i) => i).filter((i) => i !== truth && eaters(i) > 0)
      const queue = [...lies.sort((a, b) => eaters(a) - eaters(b)), truth]
      return beat(s, { ...m, phase: 'reveal', graceAt: null, queue }, 0, env)
    }
    case 'reveal':
      return m.step + 1 < m.queue.length * 2 ? beat(s, m, m.step + 1, env) : { ...s, match: settle(s, m) }
    default:
      return s
  }
}

function beat(s: SchmarrnState, m: Match, step: number, env: Env): SchmarrnState {
  const last = step >> 1 === m.queue.length - 1
  const names = Object.values(m.picks).filter((x) => x === m.queue[step >> 1]).length
  const ms = step % 2 ? (last ? BEAT.truth + names * BEAT.name : BEAT.cook) : last ? BEAT.drumroll : BEAT.taken + names * BEAT.name
  return { ...s, match: { ...m, step, endsAt: env.now + ms } }
}

/** Everything into the pan: the truth, what the players wrote, and Zenzi's lies on top. */
function cook(s: SchmarrnState, m: Match, env: Env): Option[] {
  const q = asked(s, m.q), l = spoken(s)
  const lies: Option[] = []
  for (const id of m.ids) {
    const text = m.lies[id]
    if (!text) continue
    const twin = lies.find((o) => same(o.text, text, l))
    if (twin) twin.by.push(id)
    else lies.push({ text, kind: 'lie', by: [id] })
  }
  // Whispered lies come last: whoever heard one would know where it comes from.
  const whispered = (i: number) => (Object.values(m.tips).includes(i) ? 1 : 0)
  const house = shuffle(q.house.map((_, i) => i), env.rng).sort((a, b) => whispered(a) - whispered(b))
  const want = Math.max(MIN_OPTIONS, Math.min(MIN_OPTIONS + 1, s.players.length)) - 1
  for (const i of house) {
    if (lies.length >= want) break
    if (!lies.some((o) => same(o.text, q.house[i], l))) lies.push({ text: dish(q.house[i], l), kind: 'house', by: [] })
  }
  return shuffle([{ text: dish(q.a, l), kind: 'truth', by: [] }, ...lies], env.rng)
}

/** The lie was served exactly as Zenzi whispered it. */
const helped = (s: SchmarrnState, m: Match, id: PlayerId) =>
  Object.hasOwn(m.tips, id) && Object.hasOwn(m.lies, id) && same(m.lies[id], asked(s, m.q).house[m.tips[id]], spoken(s))

const factorOf = (m: Match) => (m.n === m.of ? 2 : 1)
const perHead = (s: SchmarrnState, m: Match, id: PlayerId) => (helped(s, m, id) ? FOOLED_WITH_HELP : FOOLED)

/** Who gets how many plums. */
function settle(s: SchmarrnState, m: Match): Match {
  const factor = factorOf(m)
  const gains = Object.fromEntries(m.ids.map((id) => [id, 0]))
  const tally = { ...m.tally }
  const count = (id: PlayerId, key: keyof Tally, n = 1) => {
    const t = tally[id] ?? NOTHING
    tally[id] = { ...t, [key]: t[key] + n }
  }
  let best = m.best
  m.options.forEach((o, i) => {
    const eaters = m.ids.filter((id) => m.picks[id] === i)
    for (const id of eaters) {
      if (o.kind === 'truth') {
        gains[id] += TRUTH
        count(id, 'truth')
        continue
      }
      count(id, 'fell')
      if (o.kind === 'house') {
        gains[id] += FELL_FOR_ZENZI
        count(id, 'zenzi')
      }
    }
    if (o.kind !== 'lie' || !eaters.length) return
    for (const id of o.by) {
      gains[id] += eaters.length * perHead(s, m, id)
      count(id, 'fooled', eaters.length)
    }
    if (eaters.length > (best?.fooled ?? 0)) best = { text: o.text, q: m.q, by: o.by, fooled: eaters.length }
  })
  // Nobody goes below zero.
  for (const id of m.ids) gains[id] = Math.max(0 - (m.scores[id] ?? 0), gains[id] * factor)
  const scores = { ...m.scores }
  for (const id of m.ids) scores[id] = (scores[id] ?? 0) + gains[id]
  return { ...m, phase: 'score', endsAt: null, gains, scores, tally, best }
}

const MEDALS: [Award['id'], keyof Tally][] = [
  ['liar', 'fooled'],
  ['nose', 'truth'],
  ['gullible', 'fell'],
  ['zenzi', 'zenzi'],
  ['honest', 'honest'],
]

/** A medal for the best in each discipline, unless half the table would get it. */
export function awards(m: Pick<Match, 'ids' | 'tally'>): Award[] {
  return MEDALS.flatMap(([id, key]) => {
    const n = Math.max(0, ...m.ids.map((p) => m.tally[p]?.[key] ?? 0))
    const ids = m.ids.filter((p) => (m.tally[p]?.[key] ?? 0) === n)
    return n > 0 && ids.length <= Math.max(2, Math.floor(m.ids.length / 2) - 1) ? [{ id, ids, n }] : []
  })
}

function viewMatch(s: SchmarrnState, m: Match, me: PlayerId): MatchView {
  const q = asked(s, m.q)
  const over = m.phase === 'score' || m.phase === 'podium'
  const full = (i: number): Shown => {
    const { kind, by } = m.options[i]
    const taken = m.ids.filter((id) => m.picks[id] === i)
    return { index: i, taken, kind, by, earned: by.map((id) => taken.length * perHead(s, m, id) * factorOf(m)) }
  }
  const at = m.step >> 1
  const drumroll = m.phase === 'reveal' && m.step === m.queue.length * 2 - 2
  const shown: Shown[] =
    m.phase !== 'reveal'
      ? []
      : m.queue.slice(0, drumroll ? at : at + 1).map((i, n) => (n < at || m.step % 2 ? full(i) : { ...full(i), kind: null, by: [], earned: [] }))
  const mine = m.options.findIndex((o) => o.by.includes(me))
  return {
    n: m.n,
    of: m.of,
    double: m.n === m.of,
    phase: m.phase,
    lang: spoken(s),
    cat: q.cat,
    q: q.q,
    ids: m.ids,
    endsAt: m.graceAt === null ? m.endsAt : Math.min(m.graceAt, m.endsAt ?? Infinity),
    scores: m.scores,
    done: m.phase === 'write' ? Object.keys(m.lies) : m.phase === 'pick' ? Object.keys(m.picks) : [],
    myLie: Object.hasOwn(m.lies, me) ? m.lies[me] : null,
    myTip: Object.hasOwn(m.tips, me) ? q.house[m.tips[me]] : null,
    myClose: Object.hasOwn(m.close, me) ? m.close[me] : 0,
    options: m.options.map((o) => o.text),
    mine: mine < 0 ? null : mine,
    myPick: Object.hasOwn(m.picks, me) ? m.picks[me] : null,
    shown,
    drumroll,
    answer: over ? { id: m.q, a: q.a, why: q.why, options: m.options.map((_, i) => full(i)), gains: m.gains } : null,
    podium: m.phase === 'podium' ? { awards: awards(m), best: m.best && { ...m.best, q: asked(s, m.best.q).q } } : null,
  }
}
