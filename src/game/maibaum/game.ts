// Maibaumdiebe: two villages, one maypole at a time. 1 to 8 people, the computer
// fills both sides up.
//
// In the first night one village steals and the other keeps watch, in the second
// it is the other way round. Whoever carries home more crates of beer wins.
// The reducer only knows the room: who belongs where, when the night begins and
// ends, and how it went. The night itself runs in real time next to it (night.ts,
// sim.ts), like the shift in wiesn/, and hands in a `report`.
//
// Who sees what is the heart of this game. The host's device works out what each
// side can see and hear and sends every side its own snapshot, sealed with a key
// that only that side finds in its view (seal.ts).
//
// lobby → night → dawn → night → final → … (or back to the lobby)
import { defineParty, type Env, onlineIds, type PlayerId, shuffle } from '../party/party'
import { isMapId, MAPS } from './maps'
import { hexKey } from './seal'
import { type Crew, type Deeds, type Match, type MbIntent, type MbSettings, type MbState, type MbView, type NightResult, type Side, type Team, THIEF, WATCH } from './types'

export const MIN = 1
export const MAX = 8
/** Most people per village. */
export const PER_SIDE = 4
export const SIZES = [3, 4]
export const MINUTES = [2, 3, 4]
export const COUNTDOWN_MS = 7000
/** So long after the end the room stops waiting for the host's count. */
export const GRACE_MS = 8000
export const TEAMS = ['Oberdorf', 'Unterdorf'] as const
const LOCALS = ['Girgl', 'Wastl', 'Vroni', 'Schorsch', 'Loisl', 'Burgi', 'Korbi', 'Zenzi', 'Xare', 'Resi', 'Flori']

export const thievesOf = (m: Match): Team => (m.night === 0 ? m.first : ((1 - m.first) as Team))
export const sideOf = (m: Match, c: Crew): Side => (c.team === thievesOf(m) ? THIEF : WATCH)
/** Crates a village has taken home so far. */
export const cratesOf = (m: Match, t: Team) => m.results[t === m.first ? 0 : 1]?.crates ?? 0
export const winnerOf = (m: Match): Team | null => {
  const [a, b] = [cratesOf(m, 0), cratesOf(m, 1)]
  return a === b ? null : a > b ? 0 : 1
}

const count = (x: unknown, max = 1e6) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0)
const DEEDS = ['carried', 'caught', 'saved', 'tickled', 'noise'] as const
function cleanResult(x: unknown, crew: Crew[]): NightResult {
  const r = (x && typeof x === 'object' ? x : {}) as Partial<NightResult>, all = (r.deeds && typeof r.deeds === 'object' ? r.deeds : {}) as Record<number, Partial<Deeds> | undefined>
  const deeds = Object.fromEntries(crew.map((c) => [c.slot, Object.fromEntries(DEEDS.map((k) => [k, count(all[c.slot]?.[k], 9999)]))]))
  return {
    stolen: r.stolen === true, crates: count(r.crates, 99), caught: count(r.caught, 999), saves: count(r.saves, 999), far: count(r.far, 100), secs: count(r.secs, 999), mess: count(r.mess, 999),
    deeds: deeds as unknown as NightResult['deeds'],
  }
}

/** Everybody who is there gets a place, those who chose a village first. */
export function seat(s: Pick<MbState, 'players' | 'villages'>, size: number, names: string[]): Crew[] {
  const online = s.players.filter((p) => p.connected), team = new Map<PlayerId, Team>(), n: [number, number] = [0, 0]
  const put = (id: PlayerId, t: Team) => {
    if (n[t] >= PER_SIDE) t = (1 - t) as Team
    team.set(id, t)
    n[t]++
  }
  for (const p of online) if (Object.hasOwn(s.villages, p.id)) put(p.id, s.villages[p.id])
  for (const p of online) if (!team.has(p.id)) put(p.id, n[0] <= n[1] ? 0 : 1)
  const each = Math.max(size, ...n), crew: Crew[] = online.map((p, slot) => ({ slot, id: p.id, name: p.name, bot: false, team: team.get(p.id)! }))
  const spare = names.filter((x) => !online.some((p) => p.name === x))
  for (const t of [0, 1] as const) for (; n[t] < each; n[t]++) crew.push({ slot: crew.length, id: `bot:${crew.length}`, name: spare.pop() ?? 'Sepp', bot: true, team: t })
  return crew
}

function night(s: MbState, m: Pick<Match, 'crew' | 'first' | 'map' | 'results' | 'night'>, env: Env): MbState {
  const startAt = env.now + COUNTDOWN_MS
  return {
    ...s,
    nights: s.nights + 1,
    match: { ...m, n: s.nights + 1, phase: 'night', startAt, endsAt: startAt + s.settings.minutes * 60_000 },
    secret: { keys: [hexKey(env.rng), hexKey(env.rng)], seed: Math.floor(env.rng() * 2 ** 30) + 1 },
  }
}
function start(s: MbState, env: Env): MbState {
  const crew = seat(s, s.settings.size, shuffle(LOCALS, env.rng)), people = [0, 1].map((t) => crew.filter((c) => !c.bot && c.team === t).length)
  // With all people in one village they get to do the stealing first.
  const first = (people[0] && !people[1] ? 0 : people[1] && !people[0] ? 1 : +(env.rng() < 0.5)) as Team
  return night(s, { crew, first, map: s.settings.map, results: [null, null], night: 0 }, env)
}
function second(s: MbState, env: Env): MbState {
  const m = s.match
  if (m?.phase !== 'dawn') return s
  // Same villages; whoever came late or came back gets the place of a bot.
  return fill(night(s, { ...m, night: 1 }, env))
}
function close(s: MbState, m: Match, raw: unknown): MbState {
  const results: Match['results'] = [...m.results], wins: [number, number] = [...s.wins]
  results[m.night] = cleanResult(raw, m.crew)
  const done: Match = { ...m, results, phase: m.night ? 'final' : 'dawn' }, best = m.night ? winnerOf(done) : null
  if (best !== null) wins[best]++
  return { ...s, match: done, wins, secret: null }
}
/** Names kept up to date, and late guests in the shoes of a bot, if there is one: in the village with fewer people. */
function fill(s: MbState): MbState {
  const m = s.match
  if (!m || m.phase === 'final') return s
  let crew = m.crew.map((c) => {
    const name = s.players.find((p) => p.id === c.id)?.name
    return name && name !== c.name ? { ...c, name } : c
  })
  for (const id of onlineIds(s)) {
    if (crew.some((c) => c.id === id)) continue
    const people = (t: Team) => crew.filter((c) => !c.bot && c.team === t).length, wish = Object.hasOwn(s.villages, id) ? s.villages[id] : null
    const free = crew.filter((c) => c.bot).sort((a, b) => +(b.team === wish) - +(a.team === wish) || people(a.team) - people(b.team))[0]
    if (free) crew = crew.map((c) => (c === free ? { ...c, id, bot: false, name: s.players.find((p) => p.id === id)!.name } : c))
  }
  return crew.every((c, i) => c === m.crew[i]) ? s : { ...s, match: { ...m, crew } }
}

const oneOf = <T,>(x: unknown, list: readonly T[], old: T): T => (list.includes(x as T) ? (x as T) : old)

export const game = defineParty<MbState, MbView, MbIntent>({
  id: 'maibaum',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { map: MAPS[0].id, size: 3, minutes: 3 }, villages: {}, match: null, nights: 0, wins: [0, 0], secret: null }),
  intent(s, by, i, env) {
    const m = s.match
    if (i.type === 'village') {
      if (m || (i.team !== 0 && i.team !== 1) || (Object.hasOwn(s.villages, by) && s.villages[by] === i.team)) return s
      const full = s.players.filter((p) => p.id !== by && Object.hasOwn(s.villages, p.id) && s.villages[p.id] === i.team).length >= PER_SIDE
      return full ? s : { ...s, villages: { ...s.villages, [by]: i.team } }
    }
    if (by !== s.hostId) return s
    switch (i.type) {
      case 'settings': {
        if (m || !i.settings || typeof i.settings !== 'object') return s
        const { map, size, minutes } = i.settings, old = s.settings
        const settings: MbSettings = { map: isMapId(map) ? map : old.map, size: oneOf(size, SIZES, old.size), minutes: oneOf(minutes, MINUTES, old.minutes) }
        return { ...s, settings }
      }
      case 'start':
        return !m || m.phase === 'final' ? start(s, env) : s
      case 'next':
        return second(s, env)
      case 'skip':
        if (m?.phase === 'dawn') return second(s, env)
        // The host's runtime sees the new end of the night and hands in the report.
        return m?.phase === 'night' && m.endsAt > env.now ? { ...s, match: { ...m, endsAt: Math.max(m.startAt + 1000, env.now) } } : s
      case 'report': {
        const r = i.report as NightResult | null
        return m?.phase === 'night' && env.now >= m.startAt && (env.now >= m.endsAt - 500 || (r && typeof r === 'object' && r.stolen === true)) ? close(s, m, r) : s
      }
      case 'lobby':
        return m ? { ...s, match: null, secret: null } : s
    }
    return s
  },
  tick: (s, env) => (s.match?.phase === 'night' && env.now > s.match.endsAt + GRACE_MS ? close(s, s.match, null) : s),
  inRound: (s, id) => !!s.match && s.match.phase !== 'final' && s.match.crew.some((c) => c.id === id),
  // The computer carries on for whoever was sent home.
  removed(s, id) {
    const { [id]: _, ...villages } = s.villages, m = s.match
    return { ...s, villages, match: m && m.phase !== 'final' ? { ...m, crew: m.crew.map((c) => (c.id === id ? { ...c, id: `bot:${c.slot}`, bot: true } : c)) } : m }
  },
  roster: fill,
  view({ settings, villages, match, nights, wins, secret, hostId }, me) {
    const mine = match?.crew.find((c) => c.id === me)
    return { settings, villages, match, nights, wins, key: match && mine && secret ? secret.keys[sideOf(match, mine)] : null, ...(me === hostId && secret ? { secret } : {}) }
  },
})
