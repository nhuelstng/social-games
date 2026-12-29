// Rauhnacht: a village snowed in for a night, and some of its people are Perchten,
// demons in borrowed coats. 1 to 10 people, the computer fills up.
//
// The reducer only knows the room: who is out there, who is what, and how it went.
// The night itself runs in real time next to it (night.ts, sim.ts) and hands in a
// `report`. Who may know what is the heart of this game: roles stay in `secret`, and
// the host's device sends everybody their own snapshot (`Sim.world`).
//
// lobby → night → over → night … (or back to the lobby)
import { defineParty, type Env, onlineIds, shuffle } from '../party/party'
import { isPlaceId, PLACES } from './map'
import { LATER, WARMTH } from './sim'
import { type Crew, type Report, type RnIntent, type RnState, type RnView, type Role, type Round, sideOf } from './types'

export const MIN = 1
export const MAX = 10
export const SIZES = [5, 6, 7, 8, 9, 10]
export const MINUTES = [3, 4, 5]
export const COUNTDOWN_MS = 8000
/** So long after the last possible dawn the room stops waiting for the host's count. */
export const GRACE_MS = 8000
const LOCALS = ['Afra', 'Blasi', 'Crescenz', 'Dori', 'Emmeram', 'Fanny', 'Gustl', 'Hias', 'Irmi', 'Jakl', 'Kuni', 'Lenz']

/** Two among seven leave the village no chance, not even when bots play all of them. */
export const perchtenFor = (people: number) => (people < 8 ? 1 : 2)

function start(s: RnState, env: Env): RnState {
  const crew: Crew[] = onlineIds(s).slice(0, MAX).map((id, slot) => ({ slot, id, name: s.players.find((p) => p.id === id)!.name, bot: false }))
  const names = shuffle(LOCALS, env.rng).filter((n) => !crew.some((c) => c.name === n))
  while (crew.length < s.settings.size) crew.push({ slot: crew.length, id: `bot:${crew.length}`, name: names[crew.length] ?? 'Sepp', bot: true })
  const order = shuffle(crew.map((c) => c.slot), env.rng), bad = perchtenFor(crew.length)
  const roles = Object.fromEntries(order.map((slot, i): [number, Role] => [slot, i < bad ? 'percht' : i === bad ? 'gendarm' : 'folk']))
  const warm = Object.fromEntries(crew.map((c) => [c.slot, s.chill.includes(c.id) ? WARMTH - 1 : WARMTH]))
  const startAt = env.now + COUNTDOWN_MS
  const round: Round = { n: s.nights + 1, phase: 'night', map: s.settings.map, startAt, endsAt: startAt + s.settings.minutes * 60_000 + crew.length * LATER * 1000, crew, gendarm: order[bad], report: null, roles: null }
  return { ...s, nights: round.n, round, secret: { roles, warm, seed: Math.floor(env.rng() * 2 ** 30) + 1 } }
}

const count = (x: unknown, max: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0)
function cleanReport(x: unknown, crew: Crew[]): Report {
  const r = (x && typeof x === 'object' ? x : {}) as Partial<Report>, harm = (r.harm && typeof r.harm === 'object' ? r.harm : {}) as Record<number, unknown>
  const there = (n: unknown) => crew.some((c) => c.slot === n), fates: Report['fates'] = []
  for (const f of Array.isArray(r.fates) ? r.fates.slice(0, MAX) : [])
    if (f && there(f.slot) && there(f.by) && !fates.some((o) => o.slot === f.slot)) fates.push({ slot: f.slot, by: f.by, secs: count(f.secs, 9999) })
  return { winner: r.winner === 1 || r.winner === 2 ? r.winner : null, secs: count(r.secs, 9999), fates, harm: Object.fromEntries(crew.map((c) => [c.slot, count(harm[c.slot], 99)])) }
}
function close(s: RnState, round: Round, raw: unknown): RnState {
  const report = cleanReport(raw, round.crew), roles = s.secret!.roles, wins = { ...s.wins }, people = round.crew.filter((c) => !c.bot)
  if (report.winner) for (const c of people) if (sideOf(roles[c.slot]) === report.winner) wins[c.id] = (Object.hasOwn(wins, c.id) ? wins[c.id] : 0) + 1
  return { ...s, wins, chill: people.filter((c) => report.harm[c.slot] > 0).map((c) => c.id), round: { ...round, phase: 'over', report, roles }, secret: null }
}

const oneOf = <T,>(x: unknown, list: readonly T[], old: T): T => (list.includes(x as T) ? (x as T) : old)

export const game = defineParty<RnState, RnView, RnIntent>({
  id: 'rauhnacht',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { map: PLACES[0].id, size: 7, minutes: 4 }, round: null, nights: 0, wins: {}, chill: [], secret: null }),
  intent(s, by, i, env) {
    if (by !== s.hostId) return s
    const r = s.round
    switch (i.type) {
      case 'settings': {
        if (r || !i.settings || typeof i.settings !== 'object') return s
        return { ...s, settings: { map: isPlaceId(i.settings.map) ? i.settings.map : s.settings.map, size: oneOf(i.settings.size, SIZES, s.settings.size), minutes: oneOf(i.settings.minutes, MINUTES, s.settings.minutes) } }
      }
      case 'start':
        return r?.phase === 'night' ? s : start(s, env)
      case 'skip':
        return r?.phase === 'night' ? close(s, r, null) : s
      case 'report':
        return r?.phase === 'night' && env.now >= r.startAt ? close(s, r, i.report) : s
      case 'lobby':
        return r ? { ...s, round: null, secret: null } : s
    }
    return s
  },
  tick: (s, env) => (s.round?.phase === 'night' && env.now > s.round.endsAt + GRACE_MS ? close(s, s.round, null) : s),
  inRound: (s, id) => s.round?.phase === 'night' && s.round.crew.some((c) => c.id === id),
  // The computer carries on for whoever was sent home.
  removed(s, id) {
    const { [id]: _, ...wins } = s.wins, r = s.round
    return { ...s, wins, chill: s.chill.filter((x) => x !== id), round: r?.phase === 'night' ? { ...r, crew: r.crew.map((c) => (c.id === id ? { ...c, id: `bot:${c.slot}`, bot: true } : c)) } : r }
  },
  roster: (s) => s,
  view({ settings, round, nights, wins, chill, secret, hostId }, me) {
    const slot = round?.crew.find((c) => c.id === me)?.slot, roles = secret?.roles ?? round?.roles
    return { settings, round, nights, wins, chill, role: slot === undefined ? null : (roles?.[slot] ?? null), ...(me === hostId && secret ? { secret } : {}) }
  },
})
