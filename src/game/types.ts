// Shared types for the room + Imposter game state machine.
// Everything here is plain JSON so it can be sent over the wire and persisted.

export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
  connected: boolean
}

export interface Settings {
  category: string
  discussSeconds: number
  voteSeconds: number
}

export type Phase = 'reveal' | 'discuss' | 'vote' | 'guess' | 'result'

export interface Round {
  n: number
  phase: Phase
  category: string
  word: string
  imposterId: PlayerId
  starterId: PlayerId
  /** Players taking part in this round (late joiners watch until the next round). */
  playerIds: PlayerId[]
  /** Host-clock timestamp (ms) at which the current timed phase ends. */
  endsAt: number | null
  ready: PlayerId[]
  votes: Record<PlayerId, PlayerId>
  /** Word options offered to a caught imposter. */
  guessOptions: string[]
  outcome: Outcome | null
}

export interface Outcome {
  accusedId: PlayerId | null // null = tie / nobody accused
  imposterCaught: boolean
  guess: string | null
  winner: 'crew' | 'imposter'
}

export interface RoomState {
  game?: 'imposter'
  code: string
  hostId: PlayerId
  /** Monotonic version, bumped on every change. Clients ignore older states. */
  seq: number
  players: Player[]
  settings: Settings
  round: Round | null
  /** Rounds started in this room, so numbering continues after returning to the lobby. */
  roundsPlayed: number
  scores: Record<PlayerId, number>
}

/** Things players can ask the host to do. The host validates `by`. */
export type Intent =
  | { type: 'join'; name: string }
  | { type: 'rename'; name: string }
  | { type: 'leave' }
  | { type: 'kick'; target: PlayerId }
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'start' }
  | { type: 'ready' }
  | { type: 'skip' } // host: end the current phase early
  | { type: 'vote'; target: PlayerId }
  | { type: 'guess'; word: string }
  | { type: 'next' } // host: new round
  | { type: 'lobby' } // host: back to lobby

export type Action =
  | { type: 'intent'; by: PlayerId; intent: Intent }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'tick' }

/** What a single player is allowed to see. Secrets of others are stripped. */
export interface PlayerView {
  game: 'imposter'
  code: string
  hostId: PlayerId
  seq: number
  me: PlayerId
  players: Player[]
  settings: Settings
  scores: Record<PlayerId, number>
  round: RoundView | null
}

export interface RoundView {
  n: number
  phase: Phase
  category: string
  starterId: PlayerId
  playerIds: PlayerId[]
  endsAt: number | null
  ready: PlayerId[]
  /** Who has voted (not for whom) until the result. */
  voted: PlayerId[]
  myVote: PlayerId | null
  /** Only present in the result phase. */
  votes: Record<PlayerId, PlayerId> | null
  /** My role. Spectators (joined mid-round) have none. */
  role: 'crew' | 'imposter' | 'spectator'
  /** The secret word, if I'm allowed to know it. */
  word: string | null
  /** Revealed once the vote is over. */
  imposterId: PlayerId | null
  guessOptions: string[]
  outcome: Outcome | null
}
