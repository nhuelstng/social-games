// Host-authoritative sessions on top of a Transport.
//
// - The host owns the full RoomState, runs the reducer, and sends every
//   connected device a personalised PlayerView (so secrets never leave the
//   host except to the player they belong to).
// - Clients only send intents and render whatever the newest view says.
// - Every view carries (epoch, seq). Clients drop anything older than what
//   they have, so reordering or duplicate deliveries can't roll state back.
// - Players are identified by a stable PlayerId stored on their device, so a
//   reload, flaky Wi-Fi or a locked phone just reconnects into the same seat.

import type { Env } from '../game/imposter'
import { type AnyIntent, type AnyState, type AnyView, reduceAny, viewAny } from '../game/registry'
import type { Intent, PlayerId, PlayerView, RoomState } from '../game/types'
import { Emitter } from './emitter'
import type { Denial, Transport, Unsub, Wire } from './transport'

export type Status = 'connecting' | 'connected' | 'reconnecting' | 'closed' | Denial
/** There is nothing to wait for any more. */
export const isOut = (s: string) => s === 'closed' || isDenial(s)
const isDenial = (s: unknown): s is Denial => s === 'full' || s === 'locked' || s === 'removed'

/** Who may come in. Only the host has one. */
export interface Door {
  /** Nobody new. Whoever has a seat can still come back to it. */
  locked: boolean
  /** Removed by the host while they were here; they stay out until the host lets them back in. */
  removed: PlayerId[]
}
/** More messages at once, or per second, than any game sends. */
const BURST = 300
const PER_SECOND = 120

export interface Snapshot<V extends AnyView = AnyView> {
  view: V | null
  status: Status
  /** Add to Date.now() to get the host's clock (timers use host time). */
  clockOffset: number
  /** The host is only reachable over the detour (see detour.ts): fine for turns, useless for races. */
  detour?: boolean
  /** Host only. */
  door?: Door
}

export interface Session<V extends AnyView = AnyView, I extends AnyIntent = AnyIntent> {
  readonly isHost: boolean
  getSnapshot(): Snapshot<V>
  subscribe(cb: () => void): Unsub
  readonly rt: Realtime
  send(intent: I): void
  /** Leave on purpose: clients give up their seat, the host closes the room. */
  leave(): void
  /** Drop the connection only (e.g. before reconnecting). Keeps the seat. */
  disconnect(): void
  /** Host only. */
  setDoor?(door: Partial<Door>): void
}

/**
 * Realtime side channel for games that can't wait for the reducer. Clients talk
 * to the host only; the host talks to everyone. `from` is the sending player.
 */
export interface Realtime {
  /** Lossy and quick; see Transport.sendFast. The host may leave some players out. */
  fast(data: Uint8Array, skip?: (to: PlayerId) => boolean): void
  onFast(cb: (data: Uint8Array, from: PlayerId) => void): Unsub
  /** Straight from one guest to all others, past the host: a second way for the same news. Lossy. */
  near(data: Uint8Array): void
  onNear(cb: (data: Uint8Array, from: PlayerId) => void): Unsub
  /** Reliable, for things that must arrive. */
  event(e: unknown): void
  onEvent(cb: (e: unknown, from: PlayerId) => void): Unsub
}

export interface HostOptions<S extends AnyState> {
  me: PlayerId
  state: S
  epoch: string
  now?: () => number
  rng?: () => number
  door?: Door
  save?: (state: S, epoch: string, door: Door) => void
  /** Interval for timer checks; 0 disables (tests call tick()). */
  tickMs?: number
}

// Defaults to the Imposter types so existing callers and tests stay simple.
export class HostSession<S extends AnyState = RoomState, V extends AnyView = PlayerView, I extends AnyIntent = Intent>
  implements Session<V, I>
{
  readonly isHost = true
  private state: S
  private peers = new Map<string, PlayerId>()
  /** What strangers sent, kept until they have said who they are. */
  private early = new Map<string, Wire[]>()
  private changed = new Emitter<[]>()
  private snapshot: Snapshot<V>
  private unsubs: Unsub[] = []
  private timer: ReturnType<typeof setInterval> | undefined
  private events = new Emitter<[unknown, PlayerId]>()
  private door: Door
  private budget = new Map<string, { left: number; at: number }>()
  readonly rt: Realtime = {
    fast: (data, skip) => {
      for (const [peer, pid] of this.peers) if (!skip?.(pid)) this.t.sendFast(data, peer)
    },
    near: () => {},
    onNear: () => () => {},
    onFast: (cb) =>
      this.t.onFast((data, peer) => {
        const pid = this.peers.get(peer)
        if (pid) cb(data, pid)
      }),
    event: (e) => {
      for (const peer of this.peers.keys()) this.t.send({ k: 'event', e }, peer)
    },
    onEvent: (cb) => this.events.on(cb),
  }

  constructor(
    private t: Transport,
    private o: HostOptions<S>,
  ) {
    this.state = o.state
    this.door = o.door ?? { locked: false, removed: [] }
    this.snapshot = this.makeSnapshot()
    this.unsubs.push(
      t.onMessage((m, from) => this.onMessage(m, from)),
      t.onPeerLeave((peer) => this.onPeerLeave(peer)),
      // A device that was busy for a few seconds may have been given up on here without ever
      // noticing. It still thinks it's connected, so it has to be asked.
      t.onPeerJoin((peer) => this.peers.has(peer) || this.t.send({ k: 'who' }, peer)),
    )
    if (o.tickMs !== 0) this.timer = setInterval(() => this.tick(), o.tickMs ?? 500)
    // After a host reload everyone else is marked offline until they say hello again.
    for (const p of this.state.players) {
      if (p.id !== o.me && p.connected) this.dispatch({ type: 'connection', playerId: p.id, connected: false })
    }
    this.dispatch({ type: 'connection', playerId: o.me, connected: true })
  }

  get room() {
    return this.state
  }

  getSnapshot() {
    return this.snapshot
  }

  subscribe(cb: () => void) {
    return this.changed.on(cb)
  }

  send(intent: I) {
    const target = intent.type === 'kick' ? (intent as { target?: PlayerId }).target : undefined
    const here = this.state.players.some((p) => p.id === target && p.connected)
    this.dispatch({ type: 'intent', by: this.o.me, intent })
    // Whoever was cleared away while offline may well come back. Whoever was here was meant to go.
    if (target && here && !target.includes('#') && !this.state.players.some((p) => p.id === target)) this.removed(target)
  }

  setDoor(door: Partial<Door>) {
    this.door = { ...this.door, ...door }
    this.o.save?.(this.state, this.o.epoch, this.door)
    this.snapshot = this.makeSnapshot()
    this.changed.emit()
  }

  private removed(id: PlayerId) {
    for (const [peer, pid] of this.peers) {
      if (pid !== id) continue
      this.peers.delete(peer)
      this.t.send({ k: 'deny', reason: 'removed' }, peer)
    }
    this.setDoor({ removed: [...this.door.removed, id].slice(-100) })
  }

  tick() {
    this.dispatch({ type: 'tick' })
  }

  leave() {
    this.t.send({ k: 'closed' })
    setTimeout(() => this.disconnect(), 150)
  }

  disconnect() {
    clearInterval(this.timer)
    this.unsubs.forEach((u) => u())
    this.t.leave()
  }

  private env(): Env {
    return { now: (this.o.now ?? Date.now)(), rng: this.o.rng ?? cryptoRandom }
  }

  private dispatch(a: Parameters<typeof reduceAny>[1]) {
    const next = reduceAny(this.state, a, this.env()) as S
    if (next === this.state) return
    viewAny(next, this.o.me) // a state that can't be shown is none: throws before anything is kept
    this.state = next
    this.o.save?.(next, this.o.epoch, this.door)
    this.publish()
  }

  private publish() {
    for (const [peer, pid] of this.peers) this.sendView(peer, pid)
    this.snapshot = this.makeSnapshot()
    this.changed.emit()
  }

  private sendView(peer: string, pid: PlayerId) {
    this.t.send(
      { k: 'view', epoch: this.o.epoch, view: viewAny(this.state, pid), hostNow: (this.o.now ?? Date.now)() },
      peer,
    )
  }

  private makeSnapshot(): Snapshot<V> {
    return { view: viewAny(this.state, this.o.me) as V, status: 'connected', clockOffset: 0, door: this.door }
  }

  /** Guests may send anything. If the reducer trips over it, the room stays as it was. */
  private fromGuest(by: PlayerId, intent: AnyIntent) {
    try {
      this.dispatch({ type: 'intent', by, intent })
    } catch (e) {
      console.warn('ignored a message', e)
    }
  }

  private tooMuch(from: string): boolean {
    const now = performance.now(), b = this.budget.get(from) ?? { left: BURST, at: now }
    b.left = Math.min(BURST, b.left + ((now - b.at) / 1000) * PER_SECOND) - 1
    b.at = now
    this.budget.set(from, b)
    return b.left < 0
  }

  private onMessage(m: Wire, from: string) {
    if (!m || typeof m !== 'object' || this.tooMuch(from)) return
    if (m.k === 'hello') {
      if (m.pid === this.o.me) return // someone else claiming to be the host
      // No extra seats of a device (split screen, "id#1"), only devices themselves.
      if (typeof m.pid !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(m.pid)) return
      const reason: Denial | null = this.door.removed.includes(m.pid) ? 'removed' : this.door.locked && !this.state.players.some((p) => p.id === m.pid) ? 'locked' : null
      if (reason) return this.t.send({ k: 'deny', reason }, from)
      this.peers.set(from, m.pid)
      this.fromGuest(m.pid, { type: 'join', name: m.name })
      if (!this.state.players.some((p) => p.id === m.pid)) {
        this.peers.delete(from)
        this.t.send({ k: 'deny', reason: 'full' }, from)
        return
      }
      this.sendView(from, m.pid) // always answer, even if nothing changed
      const early = this.early.get(from)
      this.early.delete(from)
      early?.forEach((x) => this.onMessage(x, from))
    } else if ((m.k === 'intent' || m.k === 'event') && !this.peers.has(from)) {
      if (m.k === 'intent' && m.intent?.type === 'leave') return
      if (this.early.size > 40 && !this.early.has(from)) return
      const early = this.early.get(from) ?? []
      if (!early.length) this.t.send({ k: 'who' }, from)
      if (early.length < 20) this.early.set(from, [...early, m])
    } else if (m.k === 'intent') {
      const pid = this.peers.get(from)
      if (!pid || !m.intent || m.intent.type === 'join') return
      this.fromGuest(pid, m.intent)
      if (m.intent.type === 'leave') this.peers.delete(from)
    } else if (m.k === 'event') {
      const pid = this.peers.get(from)
      if (pid) this.events.emit(m.e, pid)
    }
  }

  private onPeerLeave(peer: string) {
    this.early.delete(peer)
    this.budget.delete(peer)
    const pid = this.peers.get(peer)
    if (!pid) return
    this.peers.delete(peer)
    if (![...this.peers.values()].includes(pid)) {
      this.dispatch({ type: 'connection', playerId: pid, connected: false })
    }
  }
}

export interface ClientOptions {
  me: PlayerId
  name: string
  now?: () => number
  /** How often to re-announce while not connected; 0 disables (tests). */
  helloMs?: number
}

export class ClientSession<V extends AnyView = PlayerView, I extends AnyIntent = Intent> implements Session<V, I> {
  readonly isHost = false
  private changed = new Emitter<[]>()
  private snapshot: Snapshot<V> = { view: null, status: 'connecting', clockOffset: 0 }
  private host: string | null = null
  /**
   * The other guests, who say hello to everybody. Nobody is taken out when they vanish: often only this side
   * noticed, and then they won't say hello again. Sending to somebody who is really gone does nothing.
   */
  private guests = new Map<string, PlayerId>()
  private leaving = false
  private name: string
  private epoch: string | null = null
  private unsubs: Unsub[] = []
  private timer: ReturnType<typeof setInterval> | undefined
  private events = new Emitter<[unknown, PlayerId]>()
  readonly rt: Realtime = {
    fast: (data) => {
      if (this.host) this.t.sendFast(data, this.host)
    },
    onFast: (cb) => this.t.onFast((data, peer) => peer === this.host && cb(data, this.snapshot.view!.hostId)),
    near: (data) => {
      for (const peer of this.guests.keys()) if (peer !== this.host) this.t.sendFast(data, peer)
    },
    onNear: (cb) =>
      this.t.onFast((data, peer) => {
        const pid = this.guests.get(peer)
        if (pid && peer !== this.host) cb(data, pid)
      }),
    event: (e) => {
      if (this.host) this.t.send({ k: 'event', e }, this.host)
    },
    onEvent: (cb) => this.events.on(cb),
  }

  constructor(
    private t: Transport,
    private o: ClientOptions,
  ) {
    this.name = o.name
    this.unsubs.push(
      t.onMessage((m, from) => this.onMessage(m, from)),
      t.onPeerJoin((peer) => this.hello(peer)),
      t.onPeerLeave((peer) => {
        if (peer !== this.host || isOut(this.snapshot.status)) return
        this.host = null
        this.set({ status: 'reconnecting' })
      }),
    )
    this.hello()
    if (o.helloMs !== 0) {
      this.timer = setInterval(() => this.snapshot.status === 'connecting' || this.snapshot.status === 'reconnecting' ? this.hello() : undefined, o.helloMs ?? 3000)
    }
  }

  getSnapshot() {
    return this.snapshot
  }

  subscribe(cb: () => void) {
    return this.changed.on(cb)
  }

  send(intent: I) {
    // After a dropped connection we say hello again, and by then it has to be the new name.
    if (intent.type === 'rename') this.name = String((intent as { name?: unknown }).name ?? '')
    this.t.send({ k: 'intent', intent }, this.host ?? undefined)
  }

  leave() {
    this.leaving = true
    this.send({ type: 'leave' } as I)
    // give the leave message a moment to go out before closing connections
    setTimeout(() => this.disconnect(), 150)
  }

  disconnect() {
    clearInterval(this.timer)
    this.unsubs.forEach((u) => u())
    this.t.leave()
  }

  private hello(peer?: string) {
    if (this.leaving) return
    this.t.send({ k: 'hello', pid: this.o.me, name: this.name }, peer)
  }

  private onMessage(m: Wire, from: string) {
    if (m.k === 'hello') {
      if (m.pid === this.o.me) return
      for (const [peer, pid] of this.guests) if (pid === m.pid) this.guests.delete(peer) // reloaded
      this.guests.set(from, m.pid)
    } else if (m.k === 'view') {
      if (m.view.me !== this.o.me) return
      const cur = this.snapshot.view
      const newer = m.epoch !== this.epoch || !cur || m.view.seq >= cur.seq
      if (!newer) return
      this.epoch = m.epoch
      this.host = from
      this.set({ view: m.view as V, status: 'connected', clockOffset: m.hostNow - (this.o.now ?? Date.now)(), detour: this.t.isDetour?.(from) ?? false })
    } else if (m.k === 'who') {
      if (!this.host || from === this.host) this.hello(from)
    } else if (m.k === 'deny') {
      this.set({ status: isDenial(m.reason) ? m.reason : 'full' })
    } else if (m.k === 'event' && from === this.host) {
      this.events.emit(m.e, this.snapshot.view!.hostId)
    } else if (m.k === 'closed' && from === this.host) {
      this.set({ status: 'closed' })
    }
  }

  private set(patch: Partial<Snapshot<V>>) {
    this.snapshot = { ...this.snapshot, ...patch }
    this.changed.emit()
  }
}

function cryptoRandom() {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return a[0] / 2 ** 32
}
