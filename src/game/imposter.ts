// Pure, deterministic state machine for a room running the imposter game, which
// players know as „Zuagroast“: the imposter is the Zuagroaste, who only just moved here.
// Only the host runs `reduce`; everyone else receives `viewFor` projections.
// Given the same (state, action, env) it always returns the same result, which
// is what makes host resume, rejoin and testing straightforward.

import type { Action, Intent, Outcome, PlayerId, PlayerView, RoomState, Round, Settings } from './types'
import { CATEGORIES, CHOICES, MIXED } from './words'

export interface Env {
  now: number
  /** Uniform random in [0, 1). Injected so tests are deterministic. */
  rng: () => number
}

export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 12
export const GUESS_SECONDS = 30
export const GUESS_OPTIONS = 8
export const MAX_NAME = 16

export const DEFAULT_SETTINGS: Settings = { category: MIXED, discussSeconds: 180, voteSeconds: 60 }

export function createRoom(code: string, hostId: PlayerId, hostName: string): RoomState {
  return {
    game: 'imposter',
    code,
    hostId,
    seq: 1,
    players: [{ id: hostId, name: cleanName(hostName), connected: true }],
    settings: { ...DEFAULT_SETTINGS },
    round: null,
    roundsPlayed: 0,
    scores: { [hostId]: 0 },
  }
}

/** Names come over the wire: anything may be in there. Invisible characters could make one look like another. */
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') return 'Player'
  return name.slice(0, 500).replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, MAX_NAME) || 'Player'
}

/** Returns the same object when nothing changed, otherwise a new state with seq + 1. */
export function reduce(state: RoomState, action: Action, env: Env): RoomState {
  const next = apply(state, action, env)
  return next === state ? state : { ...next, seq: state.seq + 1 }
}

function apply(s: RoomState, a: Action, env: Env): RoomState {
  switch (a.type) {
    case 'connection': {
      const p = s.players.find((p) => p.id === a.playerId)
      if (!p || p.connected === a.connected) return s
      return checkProgress(
        { ...s, players: s.players.map((q) => (q.id === a.playerId ? { ...q, connected: a.connected } : q)) },
        env,
      )
    }
    case 'tick':
      return tick(s, env)
    case 'intent':
      return applyIntent(s, a.by, a.intent, env)
  }
}

function applyIntent(s: RoomState, by: PlayerId, i: Intent, env: Env): RoomState {
  const isHost = by === s.hostId
  const known = s.players.some((p) => p.id === by)
  if (i.type === 'join') return join(s, by, i.name)
  if (!known) return s

  switch (i.type) {
    case 'rename':
      return { ...s, players: s.players.map((p) => (p.id === by ? { ...p, name: cleanName(i.name) } : p)) }
    case 'leave':
      if (by === s.hostId) return s
      // Mid-round, leaving keeps the seat (like a disconnect) so an accidental
      // leave + rejoin restores role and vote. Offline players never block progress.
      if (inRound(s, by)) return apply(s, { type: 'connection', playerId: by, connected: false }, env)
      return removePlayer(s, by, env)
    case 'kick':
      return isHost && i.target !== s.hostId ? removePlayer(s, i.target, env) : s
    case 'settings':
      return isHost && !s.round ? { ...s, settings: mergeSettings(s.settings, i.settings) } : s
    case 'start':
      return isHost && !s.round ? startRound(s, env) : s
    case 'next':
      return isHost && s.round?.phase === 'result' ? startRound(s, env) : s
    case 'lobby':
      return isHost && s.round ? { ...s, round: null } : s
    case 'skip':
      return isHost ? skip(s, env) : s
    case 'ready':
      return ready(s, by, env)
    case 'vote':
      return vote(s, by, i.target, env)
    case 'guess':
      return guess(s, by, i.word, env)
    default:
      return s // whatever else a guest may send
  }
}

function join(s: RoomState, id: PlayerId, name: string): RoomState {
  const existing = s.players.find((p) => p.id === id)
  if (existing) {
    const n = cleanName(name)
    if (existing.connected && existing.name === n) return s
    return { ...s, players: s.players.map((p) => (p.id === id ? { ...p, name: n, connected: true } : p)) }
  }
  if (s.players.length >= MAX_PLAYERS) return s
  return {
    ...s,
    players: [...s.players, { id, name: cleanName(name), connected: true }],
    scores: { ...s.scores, [id]: s.scores[id] ?? 0 },
  }
}

function removePlayer(s: RoomState, id: PlayerId, env: Env): RoomState {
  if (!s.players.some((p) => p.id === id)) return s
  const players = s.players.filter((p) => p.id !== id)
  let round = s.round
  if (round && round.playerIds.includes(id)) {
    const playerIds = round.playerIds.filter((p) => p !== id)
    // Losing the imposter (or dropping below the minimum) makes the round meaningless.
    if (round.imposterId === id || playerIds.length < MIN_PLAYERS) {
      round = null
    } else {
      const votes = Object.fromEntries(
        Object.entries(round.votes).filter(([voter, target]) => voter !== id && target !== id),
      )
      round = {
        ...round,
        playerIds,
        votes,
        ready: round.ready.filter((p) => p !== id),
        starterId: round.starterId === id ? playerIds[0] : round.starterId,
      }
    }
  }
  return checkProgress({ ...s, players, round }, env)
}

function mergeSettings(cur: Settings, patch: Partial<Settings>): Settings {
  const out = { ...cur }
  if (patch.category !== undefined && Object.hasOwn(CHOICES, patch.category)) {
    out.category = patch.category
  }
  if (typeof patch.discussSeconds === 'number') out.discussSeconds = clamp(Math.round(patch.discussSeconds), 30, 600)
  if (typeof patch.voteSeconds === 'number') out.voteSeconds = clamp(Math.round(patch.voteSeconds), 15, 180)
  return out
}

function startRound(s: RoomState, env: Env): RoomState {
  const n = (s.roundsPlayed ?? 0) + 1
  const playerIds = s.players.filter((p) => p.connected).map((p) => p.id)
  if (playerIds.length < MIN_PLAYERS) return s
  // Rooms saved before the words became Bavarian may still ask for a category by its old name.
  const category = pick(CHOICES[s.settings.category] ?? [s.settings.category], env.rng)
  const words = CATEGORIES[category]
  const word = pick(words, env.rng)
  const imposterId = pick(playerIds, env.rng)
  const starterId = pick(playerIds, env.rng)
  const decoys = shuffle(
    words.filter((w) => w !== word),
    env.rng,
  ).slice(0, GUESS_OPTIONS - 1)
  const round: Round = {
    n,
    phase: 'reveal',
    category,
    word,
    imposterId,
    starterId,
    playerIds,
    endsAt: null,
    ready: [],
    votes: {},
    guessOptions: shuffle([word, ...decoys], env.rng),
    outcome: null,
  }
  return { ...s, round, roundsPlayed: n }
}

function inRound(s: RoomState, id: PlayerId): boolean {
  return !!s.round?.playerIds.includes(id)
}

/** Round players who are currently online. Offline players never block progress. */
function activeIds(s: RoomState): PlayerId[] {
  const online = new Set(s.players.filter((p) => p.connected).map((p) => p.id))
  return s.round ? s.round.playerIds.filter((id) => online.has(id)) : []
}

function ready(s: RoomState, by: PlayerId, env: Env): RoomState {
  const r = s.round
  if (!r || r.phase !== 'reveal' || !inRound(s, by) || r.ready.includes(by)) return s
  return checkProgress({ ...s, round: { ...r, ready: [...r.ready, by] } }, env)
}

function vote(s: RoomState, by: PlayerId, target: PlayerId, env: Env): RoomState {
  const r = s.round
  if (!r || r.phase !== 'vote' || !inRound(s, by) || !inRound(s, target) || by === target) return s
  if (r.votes[by] === target) return s
  return checkProgress({ ...s, round: { ...r, votes: { ...r.votes, [by]: target } } }, env)
}

function guess(s: RoomState, by: PlayerId, word: string, env: Env): RoomState {
  const r = s.round
  if (!r || r.phase !== 'guess' || by !== r.imposterId || !r.guessOptions.includes(word)) return s
  return finish(s, { ...r.outcome!, guess: word, winner: word === r.word ? 'imposter' : 'crew' }, env)
}

/** Advance automatically when everyone who's online has done their part. */
function checkProgress(s: RoomState, env: Env): RoomState {
  const r = s.round
  if (!r) return s
  const active = activeIds(s)
  if (r.phase === 'reveal' && active.length > 0 && active.every((id) => r.ready.includes(id))) {
    return toDiscuss(s, env)
  }
  if (r.phase === 'vote' && active.length > 0 && active.every((id) => id in r.votes)) {
    return resolveVote(s, env)
  }
  return s
}

function skip(s: RoomState, env: Env): RoomState {
  switch (s.round?.phase) {
    case 'reveal':
      return toDiscuss(s, env)
    case 'discuss':
      return toVote(s, env)
    case 'vote':
      return resolveVote(s, env)
    case 'guess':
      return finish(s, { ...s.round.outcome!, winner: 'crew' }, env)
    default:
      return s
  }
}

function tick(s: RoomState, env: Env): RoomState {
  const r = s.round
  if (!r || r.endsAt === null || env.now < r.endsAt) return s
  return skip(s, env)
}

function toDiscuss(s: RoomState, env: Env): RoomState {
  return { ...s, round: { ...s.round!, phase: 'discuss', endsAt: env.now + s.settings.discussSeconds * 1000 } }
}

function toVote(s: RoomState, env: Env): RoomState {
  return { ...s, round: { ...s.round!, phase: 'vote', endsAt: env.now + s.settings.voteSeconds * 1000 } }
}

export function tally(votes: Record<PlayerId, PlayerId>): { counts: Record<PlayerId, number>; top: PlayerId | null } {
  const counts: Record<PlayerId, number> = {}
  for (const t of Object.values(votes)) counts[t] = (counts[t] ?? 0) + 1
  let top: PlayerId | null = null
  let best = 0
  let tie = false
  for (const [id, c] of Object.entries(counts)) {
    if (c > best) [top, best, tie] = [id, c, false]
    else if (c === best) tie = true
  }
  return { counts, top: tie ? null : top }
}

function resolveVote(s: RoomState, env: Env): RoomState {
  const r = s.round!
  const accusedId = tally(r.votes).top
  const imposterCaught = accusedId === r.imposterId
  const outcome: Outcome = { accusedId, imposterCaught, guess: null, winner: imposterCaught ? 'crew' : 'imposter' }
  if (imposterCaught) {
    // A caught imposter gets one last chance: guess the secret word to steal the win.
    return { ...s, round: { ...r, phase: 'guess', outcome, endsAt: env.now + GUESS_SECONDS * 1000 } }
  }
  return finish(s, outcome, env)
}

function finish(s: RoomState, outcome: Outcome, _env: Env): RoomState {
  const r = s.round!
  const scores = { ...s.scores }
  if (outcome.winner === 'imposter') {
    scores[r.imposterId] = (scores[r.imposterId] ?? 0) + 2
  } else {
    for (const id of r.playerIds) if (id !== r.imposterId) scores[id] = (scores[id] ?? 0) + 1
  }
  return { ...s, scores, round: { ...r, phase: 'result', outcome, endsAt: null } }
}

export function viewFor(s: RoomState, me: PlayerId): PlayerView {
  const r = s.round
  return {
    game: 'imposter',
    code: s.code,
    hostId: s.hostId,
    seq: s.seq,
    me,
    players: s.players,
    settings: s.settings,
    scores: s.scores,
    round: r && {
      n: r.n,
      phase: r.phase,
      category: r.category,
      starterId: r.starterId,
      playerIds: r.playerIds,
      endsAt: r.endsAt,
      ready: r.ready,
      voted: Object.keys(r.votes),
      myVote: r.votes[me] ?? null,
      votes: r.phase === 'result' || r.phase === 'guess' ? r.votes : null,
      role: !r.playerIds.includes(me) ? 'spectator' : me === r.imposterId ? 'imposter' : 'crew',
      word: me === r.imposterId && r.phase !== 'result' ? null : r.playerIds.includes(me) || r.phase === 'result' ? r.word : null,
      imposterId: r.phase === 'result' || r.phase === 'guess' || me === r.imposterId ? r.imposterId : null,
      guessOptions: r.phase === 'guess' ? r.guessOptions : [],
      outcome: r.outcome,
    },
  }
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}
