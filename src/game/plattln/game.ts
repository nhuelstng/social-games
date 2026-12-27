// Plattln: a Schuhplattler for up to eight. Slap thighs, shoes and hands in time with
// the band. Three times in a song one dancer makes up a figure of four bars, everybody
// sees it two bars later and has to copy it.
//
// The music runs on every device by itself (`songs.ts` is the same everywhere, `startsAt`
// is on the host's clock), and every device judges its own slaps. The host only gets
// the counts now and then, so a slow connection costs nobody a beat. That is why the
// game also works over the relays. The computer's dancers aren't sent at all: how they
// do follows from the seed (`botReport`).
import { defineParty, type Env, type PartyState, type PartyView, type PlayerId, shuffle } from '../party/party'
import { dice, FIG_BARS, FIG_MIN, FIGS, figSlots, isPattern, type Level, LEVELS, sheet, slaps, slapsIn, SONGS, type SongId, stock } from './songs'

export const LOOKS = ['hosn', 'dirndl'] as const
export type Look = (typeof LOOKS)[number]
export const BOTS = ['Schorsch', 'Vroni', 'Xaver'] as const
/** How often each of them is spot on, nearly, and somewhere near. The rest goes wrong. */
const BOT_FORM = [[0.42, 0.3, 0.14], [0.6, 0.26, 0.08], [0.24, 0.32, 0.2]] as const
export const botId = (i: number) => `bot:${i}`
export const botOf = (id: string) => (id.startsWith('bot:') ? Number(id.slice(4)) : -1)

export interface Settings {
  song: SongId
  /** Dancers from the Verein, 0 to 3. */
  bots: number
}

/** Counts of one dancer so far. */
export interface Report {
  /** Spot on, good, late or early, missed. */
  hits: [number, number, number, number]
  /** Slaps nobody asked for. */
  stray: number
  streak: number
  best: number
  /** Per figure: how well it was copied, 0 to 100, once it is over. */
  figs: (number | null)[]
}
export interface Figure {
  /** Who makes it up. null is the Verein, which always has something ready. */
  leader: string | null
  pattern: string
  /** No more changes: the host has checked that there is something to copy. */
  fixed: boolean
}
export interface Line {
  id: string
  points: number
  /** Out of `points`: for figures the others struggled with. */
  bonus: number
}
export interface Dance {
  n: number
  song: SongId
  seed: number
  startsAt: number
  /** Players and computer dancers, in the order they stand in. */
  dancers: string[]
  levels: Record<string, Level>
  figs: Figure[]
  reports: Record<string, Report>
  /** Who has sent their last count. */
  done: PlayerId[]
  /** Best first, once it is over. */
  result: Line[] | null
}
export interface Tally {
  songs: number
  points: number
  wins: number
}

interface Shared {
  settings: Settings
  levels: Record<PlayerId, Level>
  looks: Record<PlayerId, Look>
  /** The evening so far. */
  tally: Record<PlayerId, Tally>
  dance: Dance | null
}
export interface PlState extends PartyState, Shared {
  /** How many figures each has made up, so everybody gets a turn. */
  led: Record<PlayerId, number>
}
export type PlView = PartyView & Shared

export type PlIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'level'; level: Level }
  | { type: 'look'; look: Look }
  | { type: 'start' }
  /** What I have made up so far. Sent after every bar. */
  | { type: 'figure'; n: number; fig: number; pattern: string }
  | { type: 'report'; n: number; report: Report; done?: boolean }
  /** Host: stop the music. */
  | { type: 'skip' }
  | { type: 'lobby' }

/** From the button to the first bar: time to get your hands ready. */
export const LEAD_IN = 5000
/** After the last bar, for the last counts. */
const GRACE = 4000

// ---------- points ----------

export const WORTH = [100, 60, 30, 0] as const
const STRAY = 45
/** The top score. Harder steps are worth a little more, but dancing well is worth most. */
export const TOP: Record<Level, number> = { easy: 900, normal: 1000, hard: 1100 }
const BONUS = 25

export const emptyReport = (): Report => ({ hits: [0, 0, 0, 0], stray: 0, streak: 0, best: 0, figs: Array(FIGS).fill(null) })
const sum = (r: Report) => WORTH.reduce<number>((n, w, i) => n + w * r.hits[i], 0)
export const judged = (r: Report) => r.hits.reduce((a, b) => a + b, 0)
/** Points for `r` in a dance of `total` slaps. */
export const points = (r: Report, total: number, level: Level) =>
  total ? Math.round((TOP[level] * Math.max(0, sum(r) - STRAY * r.stray)) / (100 * total)) : 0

export const patternsOf = (d: Dance) => d.figs.map((f) => f.pattern)
export const slapsOf = (d: Dance, id: string) => slaps(d.song, d.levels[id] ?? 'normal', patternsOf(d))

/** How a computer dancer has done up to `ms` into the song. */
export function botReport(d: Dance, id: string, ms: number): Report {
  const i = botOf(id), rng = dice(d.seed + 31 * (i + 1)), r = emptyReport()
  const form = BOT_FORM[i] ?? BOT_FORM[0]
  const figs = Array.from({ length: FIGS }, () => ({ n: 0, got: 0, end: 0 }))
  for (const s of slapsOf(d, id)) {
    const x = rng()
    const f = figs[s.fig]
    if (f) f.n++, (f.end = s.t)
    if (s.t > ms) continue
    const k = x < form[0] ? 0 : x < form[0] + form[1] ? 1 : x < form[0] + form[1] + form[2] ? 2 : 3
    r.hits[k]++
    r.streak = k === 3 ? 0 : r.streak + 1
    r.best = Math.max(r.best, r.streak)
    if (f) f.got += WORTH[k]
  }
  r.figs = figs.map((f) => (f.n && f.end <= ms ? Math.round(f.got / f.n) : null))
  return r
}
export const reportOf = (d: Dance, id: string, ms: number): Report => (botOf(id) >= 0 ? botReport(d, id, ms) : (d.reports[id] ?? emptyReport()))

/** Points of everybody, best first. */
export function standings(d: Dance, ms: number): Line[] {
  const all = d.dancers.map((id) => ({ id, r: reportOf(d, id, ms) }))
  return all
    .map(({ id, r }) => {
      let bonus = 0
      d.figs.forEach((f, i) => {
        const mine = r.figs[i]
        if (f.leader !== id || mine === null) return
        bonus += BONUS * all.filter((o) => o.id !== id && o.r.figs[i] !== null && o.r.figs[i]! < mine).length
      })
      return { id, bonus, points: points(r, slapsOf(d, id).length, d.levels[id] ?? 'normal') + bonus }
    })
    .sort((a, b) => b.points - a.points)
}

// ---------- the evening ----------

/** When figure `i` has been shown, in ms from the start. */
export const shownAt = (song: SongId, i: number) => {
  const b = sheet(song).bars.filter((b) => b.fig === i)[FIG_BARS]
  return b.t
}

function start(s: PlState, env: Env): PlState {
  const people = s.players.filter((p) => p.connected).map((p) => p.id)
  const bots = Array.from({ length: Math.min(s.settings.bots, 8 - people.length) }, (_, i) => botId(i))
  const { song } = s.settings
  const seed = Math.floor(env.rng() * 1e9)
  // Those who have made up the fewest figures come first. Alone you get the middle one.
  const turn = shuffle(people, env.rng).sort((a, b) => (s.led[a] ?? 0) - (s.led[b] ?? 0))
  const verein = bots.length ? bots[Math.floor(env.rng() * bots.length)] : null
  const leaders: (string | null)[] = turn.length >= FIGS ? turn.slice(0, FIGS) : turn.length === 2 ? [turn[0], verein, turn[1]] : [verein, turn[0], verein]
  const led = { ...s.led }
  for (const id of leaders) if (id && botOf(id) < 0) led[id] = (led[id] ?? 0) + 1
  return {
    ...s,
    led,
    dance: {
      n: (s.dance?.n ?? 0) + 1,
      song,
      seed,
      startsAt: env.now + LEAD_IN,
      dancers: [...people, ...bots],
      levels: Object.fromEntries([...people.map((id) => [id, s.levels[id] ?? 'easy'] as const), ...bots.map((id) => [id, 'normal'] as const)]),
      figs: leaders.map((leader, i) => {
        const own = leader !== null && botOf(leader) < 0
        return { leader, pattern: own ? '.'.repeat(figSlots(song)) : stock(song, seed, i), fixed: !own }
      }),
      reports: {},
      done: [],
      result: null,
    },
  }
}

function finish(s: PlState): PlState {
  const d = s.dance!
  const result = standings(d, Infinity)
  const tally = { ...s.tally }
  const best = result.find((l) => botOf(l.id) < 0)?.points ?? 0
  for (const l of result) {
    if (botOf(l.id) >= 0) continue
    const t = tally[l.id] ?? { songs: 0, points: 0, wins: 0 }
    tally[l.id] = { songs: t.songs + 1, points: t.points + l.points, wins: t.wins + (l.points === best && best > 0 ? 1 : 0) }
  }
  return { ...s, tally, dance: { ...d, result } }
}

const count = (x: unknown, max: number) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? Math.min(x, max) : null)

/** A report from the wire, or null if it can't be true. */
function check(d: Dance, by: PlayerId, x: unknown): Report | null {
  const r = x as Report | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.hits) || r.hits.length !== 4 || !Array.isArray(r.figs)) return null
  const total = slapsOf(d, by).length
  const hits = r.hits.map((h) => count(h, total))
  const stray = count(r.stray, 9999), streak = count(r.streak, total), best = count(r.best, total)
  if (hits.some((h) => h === null) || stray === null || streak === null || best === null) return null
  const out: Report = { hits: hits as Report['hits'], stray, streak, best, figs: Array.from({ length: FIGS }, (_, i) => count(r.figs[i], 100)) }
  return judged(out) <= total ? out : null
}

export const game = defineParty<PlState, PlView, PlIntent>({
  id: 'plattln',
  min: 1,
  max: 8,
  create: () => ({ settings: { song: 'landler', bots: 2 }, levels: {}, looks: {}, tally: {}, led: {}, dance: null }),

  intent: (s, by, i, env) => {
    const d = s.dance, host = by === s.hostId, dancing = !!d && !d.result
    switch (i.type) {
      case 'settings': {
        if (!host || dancing || !i.settings || typeof i.settings !== 'object') return s
        const { song, bots } = i.settings
        const next = {
          song: SONGS.some((x) => x.id === song) ? song! : s.settings.song,
          bots: typeof bots === 'number' && [0, 1, 2, 3].includes(bots) ? bots : s.settings.bots,
        }
        return next.song === s.settings.song && next.bots === s.settings.bots ? s : { ...s, settings: next }
      }
      case 'level':
        return !dancing && LEVELS.includes(i.level) && s.levels[by] !== i.level ? { ...s, levels: { ...s.levels, [by]: i.level } } : s
      case 'look':
        return !dancing && LOOKS.includes(i.look) && s.looks[by] !== i.look ? { ...s, looks: { ...s.looks, [by]: i.look } } : s
      case 'start':
        return host && !dancing ? start(s, env) : s
      case 'figure': {
        if (!dancing || i.n !== d.n || !Number.isInteger(i.fig)) return s
        const f = d.figs[i.fig]
        if (!f || f.leader !== by || f.fixed || f.pattern === i.pattern || !isPattern(d.song, i.pattern)) return s
        return { ...s, dance: { ...d, figs: d.figs.map((x) => (x === f ? { ...f, pattern: i.pattern } : x)) } }
      }
      case 'report': {
        if (!dancing || i.n !== d.n || !d.dancers.includes(by) || d.done.includes(by)) return s
        const r = check(d, by, i.report)
        // Counts only grow. Anything else is an old message.
        if (!r || (d.reports[by] && judged(r) < judged(d.reports[by]))) return s
        const over = i.done === true && env.now >= d.startsAt + sheet(d.song).ms - 1500
        return { ...s, dance: { ...d, reports: { ...d.reports, [by]: r }, done: over ? [...d.done, by] : d.done } }
      }
      case 'skip':
        return host && dancing ? finish(s) : s
      case 'lobby':
        return host && d && !dancing ? { ...s, dance: null } : s
      default:
        return s
    }
  },

  tick: (s, env) => {
    const d = s.dance
    if (!d || d.result) return s
    const ms = env.now - d.startsAt, end = sheet(d.song).ms
    if (ms > end + GRACE) return finish(s)
    if (ms > end && s.players.every((p) => !p.connected || !d.dancers.includes(p.id) || d.done.includes(p.id))) return finish(s)
    // The last bar of a figure may still be on its way. After that it counts, or the Verein helps out.
    const due = d.figs.findIndex((f, i) => !f.fixed && ms > shownAt(d.song, i) + 500)
    if (due < 0) return s
    return {
      ...s,
      dance: { ...d, figs: d.figs.map((f, i) => (i !== due ? f : slapsIn(f.pattern) >= FIG_MIN ? { ...f, fixed: true } : { leader: null, pattern: stock(d.song, d.seed, i), fixed: true })) },
    }
  },

  inRound: (s, id) => !!s.dance && !s.dance.result && s.dance.dancers.includes(id),

  removed: (s, id) => {
    const drop = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id)) as Record<string, T>
    const d = s.dance
    return {
      ...s,
      levels: drop(s.levels), looks: drop(s.looks), tally: drop(s.tally), led: drop(s.led),
      dance: d && {
        ...d,
        dancers: d.dancers.filter((x) => x !== id),
        levels: drop(d.levels),
        reports: drop(d.reports),
        done: d.done.filter((x) => x !== id),
        figs: d.figs.map((f, i) => (f.leader !== id ? f : f.fixed ? { ...f, leader: null } : { leader: null, pattern: stock(d.song, d.seed, i), fixed: true })),
        result: d.result && d.result.filter((l) => l.id !== id),
      },
    }
  },

  roster: (s) => s,

  view: (s) => ({ settings: s.settings, levels: s.levels, looks: s.looks, tally: s.tally, dance: s.dance }),
})
