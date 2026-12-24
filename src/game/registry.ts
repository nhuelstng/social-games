// Every game the host can run. Sessions stay game-agnostic: the host looks the
// reducer up by the state's `game`, and views carry `game` so clients know
// which screen to draw.
import { createRoom, reduce as reduceImposter, viewFor as viewImposter, type Env } from './imposter'
import { createSchafkopfRoom, reduce as reduceSchafkopf, viewFor as viewSchafkopf } from './schafkopf/schafkopf'
import { createKartRoom, reduce as reduceKart, viewFor as viewKart } from './kart/kart'
import type { KartIntent, KartState, KartView } from './kart/types'
import type { SkIntent, SkState, SkView } from './schafkopf/types'
import type { Intent, PlayerId, PlayerView, RoomState } from './types'

export type GameId = 'imposter' | 'schafkopf' | 'kart'
export type AnyState = RoomState | SkState | KartState
export type AnyView = PlayerView | SkView | KartView
export type AnyIntent = Intent | SkIntent | KartIntent
export type AnyAction =
  | { type: 'intent'; by: PlayerId; intent: AnyIntent }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'tick' }

export const gameOf = (s: AnyState): GameId => s.game ?? 'imposter'

export const GAME_IDS: GameId[] = ['imposter', 'schafkopf', 'kart']
export const isGameId = (x: unknown): x is GameId => GAME_IDS.includes(x as GameId)

export function createGameRoom(game: GameId, code: string, hostId: PlayerId, hostName: string): AnyState {
  if (game === 'kart') return createKartRoom(code, hostId, hostName)
  return game === 'schafkopf' ? createSchafkopfRoom(code, hostId, hostName) : createRoom(code, hostId, hostName)
}

// Intents from the wire are untrusted; each reducer ignores what it doesn't understand.
export function reduceAny(s: AnyState, a: AnyAction, env: Env): AnyState {
  if (s.game === 'kart') return reduceKart(s, a as Parameters<typeof reduceKart>[1], env)
  return s.game === 'schafkopf'
    ? reduceSchafkopf(s, a as Parameters<typeof reduceSchafkopf>[1], env)
    : reduceImposter(s, a as Parameters<typeof reduceImposter>[1], env)
}

export function viewAny(s: AnyState, me: PlayerId): AnyView {
  if (s.game === 'kart') return viewKart(s, me)
  return s.game === 'schafkopf' ? viewSchafkopf(s, me) : viewImposter(s, me)
}
