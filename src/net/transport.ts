import type { AnyIntent, AnyView } from '../game/registry'
import type { PlayerId } from '../game/types'

/** Messages exchanged between devices. */
export type Wire =
  | { k: 'hello'; pid: PlayerId; name: string }
  | { k: 'intent'; intent: AnyIntent }
  | { k: 'view'; epoch: string; view: AnyView; hostNow: number }
  | { k: 'deny'; reason: 'full' }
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
  leave(): void
}
