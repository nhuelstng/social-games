// The plumbing every party game shares: seats, joining, leaving, coming back.
// A game describes only what is special about it (`PartyRules`) and gets a
// complete reducer from `defineParty`. Same rules as everywhere in src/game:
// pure, deterministic, plain JSON, and what comes over the wire is untrusted.
import { cleanName, type Env } from '../imposter'
import type { Player, PlayerId } from '../types'

export type { Env, Player, PlayerId }

export interface PartyState {
  /** Tells party games from the older ones; see registry.ts. */
  party: true
  game: string
  code: string
  hostId: PlayerId
  seq: number
  players: Player[]
}

export interface PartyView extends PartyState {
  me: PlayerId
}

/** Handled here, the same in every game. Everything else goes to `rules.intent`. */
export type SeatIntent =
  | { type: 'join'; name: string }
  | { type: 'rename'; name: string }
  | { type: 'leave' }
  | { type: 'kick'; target: PlayerId }

export type PartyIntent = { type: string }

export type PartyAction =
  | { type: 'intent'; by: PlayerId; intent: PartyIntent }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'tick' }

export interface PartyRules<S extends PartyState, V extends PartyView, I extends PartyIntent> {
  /** Folder name, URL (`#/ABCD/<id>`) and `state.game`. */
  id: string
  min: number
  max: number
  /** The game's own part of a fresh room (settings, scores, round: null …). */
  create: () => Omit<S, keyof PartyState>
  /**
   * Something a seated player asked for. `i` is whatever arrived over the wire:
   * check types, phase and permission, and return `s` itself if it doesn't apply.
   * By convention the host starts with `start` and returns with `lobby`.
   */
  intent: (s: S, by: PlayerId, i: I, env: Env) => S
  /** Twice a second. Return `s` itself when nothing is due. */
  tick: (s: S, env: Env) => S
  /** Is this player part of a running round? Then leaving only marks the seat offline. */
  inRound: (s: S, id: PlayerId) => boolean
  /** The host removed this player for good (already gone from `players`). Clean up the round. */
  removed: (s: S, id: PlayerId, env: Env) => S
  /** Someone went offline, came back or was removed: maybe nobody is left to wait for. */
  roster: (s: S, env: Env) => S
  /** What this player may know. Never leak other people's secrets. `me` may be watching. */
  view: (s: S, me: PlayerId) => Omit<V, keyof PartyView>
}

export interface PartyGame<S extends PartyState = PartyState, V extends PartyView = PartyView> {
  id: string
  min: number
  max: number
  createRoom: (code: string, hostId: PlayerId, hostName: string) => S
  reduce: (s: S, a: PartyAction, env: Env) => S
  viewFor: (s: S, me: PlayerId) => V
}

export function defineParty<S extends PartyState, V extends PartyView, I extends PartyIntent>(
  rules: PartyRules<S, V, I>,
): PartyGame<S, V> {
  const setPlayer = (s: S, id: PlayerId, patch: Partial<Player>): S => ({
    ...s,
    players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  })

  const connection = (s: S, id: PlayerId, connected: boolean, env: Env): S => {
    const p = s.players.find((p) => p.id === id)
    if (!p || p.connected === connected) return s
    return rules.roster(setPlayer(s, id, { connected }), env)
  }

  const join = (s: S, id: PlayerId, rawName: unknown, env: Env): S => {
    const name = cleanName(String(rawName ?? ''))
    const known = s.players.find((p) => p.id === id)
    if (known) {
      const renamed = known.name === name ? s : setPlayer(s, id, { name })
      return connection(renamed, id, true, env)
    }
    if (s.players.length >= rules.max) return s
    return rules.roster({ ...s, players: [...s.players, { id, name, connected: true }] }, env)
  }

  const remove = (s: S, id: PlayerId, env: Env): S => {
    if (id === s.hostId || !s.players.some((p) => p.id === id)) return s
    return rules.roster(rules.removed({ ...s, players: s.players.filter((p) => p.id !== id) }, id, env), env)
  }

  const apply = (s: S, a: PartyAction, env: Env): S => {
    if (a.type === 'tick') return rules.tick(s, env)
    if (a.type === 'connection') return connection(s, a.playerId, a.connected, env)
    const { by } = a
    const i = a.intent as SeatIntent
    if (typeof i?.type !== 'string') return s
    if (i.type === 'join') return join(s, by, i.name, env)
    if (!s.players.some((p) => p.id === by)) return s
    switch (i.type) {
      case 'rename':
        return setPlayer(s, by, { name: cleanName(String(i.name ?? '')) })
      case 'leave':
        if (by === s.hostId) return s
        // Mid-round the seat stays, so an accidental leave costs nothing.
        return rules.inRound(s, by) ? connection(s, by, false, env) : remove(s, by, env)
      case 'kick':
        return by === s.hostId ? remove(s, i.target, env) : s
      default:
        return rules.intent(s, by, a.intent as I, env)
    }
  }

  return {
    id: rules.id,
    min: rules.min,
    max: rules.max,
    createRoom: (code, hostId, hostName) =>
      ({
        ...rules.create(),
        party: true,
        game: rules.id,
        code,
        hostId,
        seq: 1,
        players: [{ id: hostId, name: cleanName(hostName), connected: true }],
      }) as unknown as S,
    reduce: (s, a, env) => {
      const next = apply(s, a, env)
      return next === s ? s : { ...next, seq: s.seq + 1 }
    },
    viewFor: (s, me) =>
      ({
        ...rules.view(s, me),
        party: true,
        game: s.game,
        code: s.code,
        hostId: s.hostId,
        seq: s.seq,
        players: s.players,
        me,
      }) as unknown as V,
  }
}

// ---------- small helpers the games share ----------

export const onlineIds = (s: PartyState): PlayerId[] => s.players.filter((p) => p.connected).map((p) => p.id)

export function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]
}

export function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Free text from a player: one line, trimmed, at most `max` characters. '' if it isn't text. */
export function cleanText(x: unknown, max: number): string {
  return typeof x === 'string' ? [...x.replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : ''
}
