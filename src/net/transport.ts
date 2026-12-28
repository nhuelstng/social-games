import type { AnyIntent, AnyView } from '../game/registry'
import type { PlayerId } from '../game/types'

/** Why the host lets somebody not in. */
export type Denial = 'full' | 'locked' | 'removed'

/** Messages exchanged between devices. */
export type Wire =
  /** `sig`: see identity.ts. The host only hears of hellos whose proof is right. */
  | { k: 'hello'; pid: PlayerId; name: string; sig?: string }
  | { k: 'host'; pid: PlayerId; sig: string }
  | { k: 'intent'; intent: AnyIntent }
  | { k: 'view'; epoch: string; view: AnyView; hostNow: number }
  | { k: 'deny'; reason: Denial }
  /** Host to a peer it can't place: say hello (again). */
  | { k: 'who' }
  | { k: 'closed' }
  /** Game events outside the reducer, e.g. "this kart was hit". Reliable and ordered. */
  | { k: 'event'; e: unknown }

export type Unsub = () => void

/**
 * Minimal peer-to-peer pipe. Peers are identified by a transport-level id that
 * changes on every reconnect; the stable identity is the PlayerId in `hello`.
 */
export interface Transport {
  /** Send to one peer, or to everyone when `to` is omitted. */
  send(msg: Wire, to?: string): void
  onMessage(cb: (msg: Wire, from: string) => void): Unsub
  /**
   * Fast lane for data that is stale within milliseconds (kart positions):
   * unordered, and lost packets stay lost. Keep packets under ~1 kB.
   */
  sendFast(data: Uint8Array, to?: string): void
  onFast(cb: (data: Uint8Array, from: string) => void): Unsub
  onPeerJoin(cb: (peer: string) => void): Unsub
  onPeerLeave(cb: (peer: string) => void): Unsub
  /** Whether this peer is only reachable over the slow detour, without a fast lane. */
  isDetour?(peer: string): boolean
  /** Names the encrypted line to this peer: the same on both ends, and different for every other line. */
  line?(peer: string): string
  leave(): void
}

/** Longest message a host reads from a guest, and a guest from the host (who sends whole battles), in characters. */
export const MOST_FROM_GUEST = 200_000
export const MOST_FROM_HOST = 8_000_000
