import type { AnyIntent, AnyView } from '../game/registry'
import type { PlayerId } from '../game/types'

/** Messages exchanged between devices. */
export type Wire =
  | { k: 'hello'; pid: PlayerId; name: string }
  | { k: 'intent'; intent: AnyIntent }
  | { k: 'view'; epoch: string; view: AnyView; hostNow: number }
  | { k: 'deny'; reason: 'full' }
  | { k: 'closed' }

export type Unsub = () => void

/**
 * Minimal peer-to-peer pipe. Peers are identified by a transport-level id that
 * changes on every reconnect; the stable identity is the PlayerId in `hello`.
 */
export interface Transport {
  /** Send to one peer, or to everyone when `to` is omitted. */
  send(msg: Wire, to?: string): void
  onMessage(cb: (msg: Wire, from: string) => void): Unsub
  onPeerJoin(cb: (peer: string) => void): Unsub
  onPeerLeave(cb: (peer: string) => void): Unsub
  leave(): void
}
