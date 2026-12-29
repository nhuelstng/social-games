// The room around the race: seats, garage, settings, results. The race itself
// runs in real time in sim.ts and reports back with `finish` and `end`.
//
// lobby → race → result → race … (or back to the lobby)
import type { Env } from '../imposter'
import { cleanName } from '../imposter'
import type { PlayerId } from '../types'
import { DRIVERS, TEAMS, VEHICLES } from './catalog'
import { isMapId, MAPS } from './maps'
import { type KartAction, type KartIntent, type KartSettings, type KartState, type KartView, MAX_SEATS, ownerOf, type Pick, type Racer, seatId, type Team } from './types'

export const MAX_RACERS = 12
/** Locals fill the grid up to here; more than that only race if they are people. */
export const FIELD = 8
export const COUNTDOWN_MS = 6500
/** Time left for the others once the first player is home: longer after a long race. */
export const STRAGGLER_MS = 40_000
export const stragglerMs = (first: number) => Math.round(Math.min(120_000, Math.max(STRAGGLER_MS, first * 0.4)))
/** As many as one side can have; so both always fit on the grid. */
export const MAX_TEAM = MAX_RACERS / 2
/** A race nobody ends (host asleep) stops by itself. */
export const MAX_RACE_MS = 12 * 60_000
export const POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
const MIN_LAP_MS = 12_000
export const LAPS = [1, 3, 5]

const BOT_NAMES = ['Xaver', 'Vroni', 'Girgl', 'Resi', 'Schorsch', 'Kathi', 'Wiggerl', 'Burgi', 'Korbi', 'Leni']

export function createKartRoom(code: string, hostId: PlayerId, hostName: string): KartState {
  return {
    game: 'kart',
    code,
    hostId,
    seq: 1,
    players: [{ id: hostId, name: cleanName(hostName), connected: true }],
    picks: { [hostId]: { driver: DRIVERS[0].id, vehicle: VEHICLES[0].id } },
    settings: { map: MAPS[0].id, laps: 3, bots: 'normal' },
    scores: { [hostId]: 0 },
    racesRun: 0,
    race: null,
    ready: [],
    teams: { [hostId]: 0 },
  }
}

export function reduce(state: KartState, action: KartAction, env: Env): KartState {
  const next = goOn(apply(state, action, env), env)
  return next === state ? state : { ...next, seq: state.seq + 1 }
}

export const viewFor = (s: KartState, me: PlayerId): KartView => ({ ...s, me })

/** Nobody in the room or on the road but those on the host's own device. */
export const playsAlone = (s: KartState) =>
  s.players.every((p) => !p.connected || ownerOf(p.id) === s.hostId) && !!s.race?.racers.every((r) => r.bot || ownerOf(r.id) === s.hostId)
/** The clock never stands still for somebody else. */
const goOn = (s: KartState, env: Env): KartState => (s.race?.pausedAt != null && !playsAlone(s) ? resume(s, env) : s)
function resume(s: KartState, env: Env): KartState {
  const r = s.race!, by = env.now - r.pausedAt!
  return { ...s, race: { ...r, startAt: r.startAt + by, endsAt: r.endsAt === null ? null : r.endsAt + by, pausedAt: null } }
}

/** What keeps the host from starting: nobody to race against, or a side without anyone. */
export function missing(s: KartState): 'rival' | 'team' | null {
  const on = s.players.filter((p) => p.connected)
  if (s.settings.bots !== 'off') return null
  if (on.length < 2) return 'rival'
  return s.settings.teams && TEAMS.some((_, t) => !on.some((p) => teamOf(s, p.id) === t)) ? 'team' : null
}
export const teamOf = (s: KartState, id: PlayerId): Team => s.teams?.[id] ?? 0
const sizeOf = (s: KartState, t: Team, but?: PlayerId) => s.players.filter((p) => p.id !== but && teamOf(s, p.id) === t).length
/** The side they want if there is room, else the smaller one. */
const sideFor = (s: KartState, want?: Team): Team => (want !== undefined && sizeOf(s, want) < MAX_TEAM ? want : sizeOf(s, 1) < sizeOf(s, 0) ? 1 : 0)

/** How many locals the next race gets, by side; without teams they all count for the first. */
export function localsFor(s: KartState): [number, number] {
  const on = s.players.filter((p) => p.connected)
  if (s.settings.bots === 'off') return [0, 0]
  if (!s.settings.teams) return [Math.max(0, FIELD - on.length), 0]
  // Both sides are filled up to the same number.
  const people = TEAMS.map((_, t) => on.filter((p) => teamOf(s, p.id) === t).length), each = Math.max(FIELD / 2, ...people)
  return [each - people[0], each - people[1]]
}

/** Both sides' points. A side with fewer karts has its points scaled up, so that it can win as well. */
export function teamPoints(racers: Racer[], points: (racer: number) => number): [number, number] {
  const sum = [0, 0], n = [0, 0]
  racers.forEach((r, i) => r.team !== undefined && ((sum[r.team] += points(i)), n[r.team]++))
  const most = Math.max(...n)
  return [0, 1].map((t) => (n[t] ? Math.round((sum[t] * most) / n[t]) : 0)) as [number, number]
}

const running = (s: KartState) => s.race !== null && s.race.results === null

function apply(s: KartState, a: KartAction, env: Env): KartState {
  if (a.type === 'connection') {
    // Everyone on that device comes and goes with it.
    const flips = (id: PlayerId) => id === a.playerId || ownerOf(id) === a.playerId
    if (!s.players.some((p) => flips(p.id) && p.connected !== a.connected)) return s
    return { ...s, players: s.players.map((p) => (flips(p.id) ? { ...p, connected: a.connected } : p)) }
  }
  if (a.type === 'tick') {
    const r = s.race
    if (!r || r.results || r.pausedAt != null || env.now < r.startAt + MAX_RACE_MS) return s
    return end(s, r.racers.map((_, i) => i), [])
  }
  return intent(s, a.by, a.intent, env)
}

function intent(s: KartState, by: PlayerId, i: KartIntent, env: Env): KartState {
  // Extra seats are given out by their device, nobody can walk in with such an id.
  if (by.includes('#')) return s
  if (i.type === 'join') return join(s, by, i.name)
  if (!s.players.some((p) => p.id === by)) return s
  const host = by === s.hostId
  switch (i.type) {
    case 'leave':
      return host ? s : remove(s, by)
    case 'rename':
      return cleanName(i.name) === s.players.find((p) => p.id === by)!.name ? s : join(s, by, i.name)
    case 'ready': {
      const ready = s.ready ?? []
      if (running(s) || ready.includes(by) === !!i.on) return s
      return { ...s, ready: i.on ? [...ready, by] : ready.filter((x) => x !== by) }
    }
    case 'kick':
      return host && i.target !== s.hostId ? remove(s, i.target) : s
    case 'seat': {
      if (!Number.isInteger(i.n) || i.n < 1 || i.n >= MAX_SEATS || running(s)) return s
      return join(s, seatId(by, i.n), i.name)
    }
    case 'unseat':
      return Number.isInteger(i.n) && i.n > 0 && !running(s) ? remove(s, seatId(by, i.n)) : s
    case 'pick': {
      const id = seatId(by, i.seat ?? 0), cur = s.picks[id]
      if (!cur) return s
      const d = i.pick?.driver ?? cur.driver
      const v = i.pick?.vehicle ?? cur.vehicle
      if (running(s) || !DRIVERS.some((x) => x.id === d) || !VEHICLES.some((x) => x.id === v)) return s
      if (s.players.some((p) => p.id !== id && s.picks[p.id].driver === d)) return s // each driver only once
      return d === cur.driver && v === cur.vehicle ? s : { ...s, picks: { ...s.picks, [id]: { driver: d, vehicle: v } } }
    }
    case 'settings': {
      if (!host || running(s)) return s
      const settings: KartSettings = { ...s.settings }
      if (LAPS.includes(i.settings.laps as number)) settings.laps = i.settings.laps!
      if (isMapId(i.settings.map)) settings.map = i.settings.map
      if (['off', 'easy', 'normal', 'wild'].includes(i.settings.bots as string)) settings.bots = i.settings.bots!
      if (typeof i.settings.teams === 'boolean') settings.teams = i.settings.teams
      if (settings.teams && !s.settings.teams) {
        // A room saved before there were sides has people without one.
        const filled = s.players.reduce((x, p) => (x.teams?.[p.id] === undefined ? { ...x, teams: { ...x.teams, [p.id]: sideFor({ ...x, players: x.players.filter((q) => x.teams?.[q.id] !== undefined) }) } } : x), s)
        return { ...filled, settings, teamWins: [0, 0] }
      }
      return { ...s, settings }
    }
    case 'team': {
      const id = i.target ?? by
      if (running(s) || (i.team !== 0 && i.team !== 1) || !s.players.some((p) => p.id === id) || (!host && ownerOf(id) !== by)) return s
      if (teamOf(s, id) === i.team || sizeOf(s, i.team, id) >= MAX_TEAM) return s
      return { ...s, teams: { ...s.teams, [id]: i.team } }
    }
    case 'pause': {
      if (!host || !running(s) || !!i.on === (s.race!.pausedAt != null) || !playsAlone(s)) return s
      return i.on ? { ...s, race: { ...s.race!, pausedAt: env.now } } : resume(s, env)
    }
    case 'start':
      return host && !running(s) ? start(s, env) : s
    case 'finish': {
      if (!running(s)) return s
      const r = s.race!
      const idx = i.racer ?? r.racers.findIndex((x) => x.id === by)
      if (!r.racers[idx] || (!host && ownerOf(r.racers[idx].id) !== by) || r.finished[idx] !== undefined) return s
      if (!Number.isFinite(i.ms) || i.ms < r.laps * MIN_LAP_MS) return s
      const finished = { ...r.finished, [idx]: Math.round(i.ms) }
      const human = !r.racers[idx].bot
      return { ...s, race: { ...r, finished, endsAt: r.endsAt ?? (human ? env.now + stragglerMs(i.ms) : null) } }
    }
    case 'end':
      return host && running(s) ? end(s, i.order, i.wreaths) : s
    case 'lobby':
      return host && s.race ? { ...s, race: null } : s
  }
  return s
}

function join(s: KartState, id: PlayerId, rawName: string): KartState {
  const name = cleanName(rawName)
  const old = s.players.find((p) => p.id === id)
  if (old) {
    const mates = (p: { id: PlayerId }) => p.id === id || ownerOf(p.id) === id
    if (old.name === name && s.players.every((p) => !mates(p) || p.connected)) return s
    const race = s.race && { ...s.race, racers: s.race.racers.map((r) => (r.id === id ? { ...r, name } : r)) }
    return { ...s, race, players: s.players.map((p) => (mates(p) ? { ...p, name: p.id === id ? name : p.name, connected: true } : p)) }
  }
  if (s.players.length >= MAX_RACERS) return s
  // Latecomers take over a bot in the middle of the race, kart and all.
  let race = s.race
  let pick: Pick | null = null
  let side: Team | undefined
  const seat = running(s) ? race!.racers.findIndex((r, i) => r.bot && race!.finished[i] === undefined) : -1
  if (race && seat >= 0) {
    const r = race.racers[seat]
    pick = { driver: r.driver, vehicle: r.vehicle }
    side = r.team
    race = { ...race, racers: race.racers.map((x, i) => (i === seat ? { ...r, id, name, bot: false } : x)) }
  }
  const taken = new Set(s.players.map((p) => s.picks[p.id].driver))
  if (!pick || taken.has(pick.driver)) {
    const n = DRIVERS.findIndex((d) => !taken.has(d.id))
    pick = { driver: DRIVERS[n].id, vehicle: VEHICLES[n].id }
  }
  return {
    ...s,
    race,
    players: [...s.players, { id, name, connected: true }],
    picks: { ...s.picks, [id]: pick },
    scores: { ...s.scores, [id]: s.scores[id] ?? 0 },
    teams: { ...s.teams, [id]: sideFor(s, side ?? s.teams?.[id]) },
  }
}

function remove(s: KartState, id: PlayerId): KartState {
  if (!s.players.some((p) => p.id === id)) return s
  // Whoever shares the device goes with it.
  const gone = (x: PlayerId) => x === id || ownerOf(x) === id
  const picks = Object.fromEntries(Object.entries(s.picks).filter(([x]) => !gone(x)))
  // Their kart drives on as a bot, so nobody's race changes.
  const race = s.race && running(s) ? { ...s.race, racers: s.race.racers.map((r) => (gone(r.id) ? { ...r, id: `bot:${r.id}`, bot: true } : r)) } : s.race
  const teams = Object.fromEntries(Object.entries(s.teams ?? {}).filter(([x]) => !gone(x)))
  return { ...s, race, players: s.players.filter((p) => !gone(p.id)), picks, teams, ready: s.ready?.filter((x) => !gone(x)) }
}

function shuffle<T>(xs: readonly T[], rng: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function start(s: KartState, env: Env): KartState {
  const humans: Racer[] = s.players.filter((p) => p.connected).map((p) => ({ id: p.id, name: p.name, bot: false, ...s.picks[p.id] }))
  if (!humans.length || missing(s) === 'team') return s
  const free = shuffle(DRIVERS.filter((d) => !humans.some((h) => h.driver === d.id)), env.rng)
  const names = shuffle(BOT_NAMES, env.rng)
  const cars = shuffle(VEHICLES, env.rng)
  const { teams } = s.settings, locals = localsFor(s)
  const bots: Racer[] = Array.from({ length: locals[0] + locals[1] }, (_, i) => ({
    id: `bot:${i}`,
    name: names[i],
    bot: true,
    driver: free[i].id,
    vehicle: cars[i].id,
    ...(teams && { team: (i < locals[0] ? 0 : 1) as Team }),
  }))
  // Grid: bots in front, then whoever has the fewest points. The leader starts last.
  const grid = shuffle(humans, env.rng).sort((a, b) => (s.scores[a.id] ?? 0) - (s.scores[b.id] ?? 0))
  return {
    ...s,
    racesRun: s.racesRun + 1,
    ready: [],
    race: {
      n: s.racesRun + 1,
      map: isMapId(s.settings.map) ? s.settings.map : MAPS[0].id,
      seed: Math.floor(env.rng() * 2 ** 31) || 1,
      startAt: env.now + COUNTDOWN_MS,
      laps: s.settings.laps,
      racers: teams ? zip(bots, grid.map((h) => ({ ...h, team: teamOf(s, h.id) })), env.rng() < 0.5 ? 0 : 1) : [...bots, ...grid],
      finished: {},
      endsAt: null,
      results: null,
    },
  }
}

/** The grid for teams: the sides take turns, so that neither starts ahead of the other. */
function zip(bots: Racer[], people: Racer[], first: Team): Racer[] {
  const of = (t: number) => [...bots, ...people].filter((r) => r.team === t), a = of(first), b = of(1 - first)
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean)
}

function end(s: KartState, order: number[], wreaths: number[]): KartState {
  const r = s.race!
  const all = r.racers.map((_, i) => i)
  const pos = (i: number) => (Array.isArray(order) && order.includes(i) ? order.indexOf(i) : all.length)
  // Finishers by time, then everyone still on the road by how far they got.
  const ranked = all.sort((a, b) => (r.finished[a] ?? Infinity) - (r.finished[b] ?? Infinity) || pos(a) - pos(b) || a - b)
  const scores = { ...s.scores }
  const results = ranked.map((racer, place) => {
    const wreath = r.finished[racer] !== undefined && Array.isArray(wreaths) && wreaths.includes(racer)
    const points = (POINTS[place] ?? 0) + (wreath ? 1 : 0)
    const id = r.racers[racer].id
    if (id in scores) scores[id] += points
    return { racer, ms: r.finished[racer] ?? null, points, wreath }
  })
  if (r.racers[0]?.team === undefined) return { ...s, scores, race: { ...r, results } }
  // Level on points, the side of the first one home wins.
  const points = teamPoints(r.racers, (i) => results.find((x) => x.racer === i)!.points)
  const won: Team = points[0] === points[1] ? r.racers[results[0].racer].team! : points[0] > points[1] ? 0 : 1
  const teamWins = [0, 1].map((t) => (s.teamWins?.[t] ?? 0) + (t === won ? 1 : 0)) as [number, number]
  return { ...s, scores, teamWins, race: { ...r, results, teams: { points, won } } }
}
