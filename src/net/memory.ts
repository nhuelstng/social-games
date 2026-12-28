// In-memory transport for tests: a hub that connects every joined transport,
// with the ability to cut a peer off (simulating a phone going to sleep).
import { Emitter } from './emitter'
import type { Transport, Wire } from './transport'

export interface Line {
  ms: number
  jitter: number
  loss: number
  cut?: boolean
}
const PERFECT: Line = { ms: 0, jitter: 0, loss: 0 }
/** What a lost packet costs on the reliable channel until it is sent again. */
const RESEND_MS = 250

export class MemoryHub {
  peers = new Map<string, MemoryTransport>()
  private n = 0
  /** Delivery is async (microtask) like a real network. */
  private queue: { at: number; n: number; fn: () => void }[] = []
  private sent = 0
  /** The time packets travel by; only matters with a `line`. Whoever sets one moves this on and flushes. */
  now = 0
  /** How good the connection of a peer is, by its transport id: ms one way, ms of jitter on top, share of packets
   * lost, and whether nothing gets through at all right now. A packet travels over the lines of both ends. */
  line: (id: string) => Line = () => PERFECT
  /** When the last reliable message between two arrives; the next one can't overtake it. */
  private last = new Map<string, number>()

  join(): MemoryTransport {
    const t = new MemoryTransport(this, `peer${++this.n}`)
    const others = [...this.peers.values()]
    this.peers.set(t.id, t)
    for (const o of others) {
      this.defer(() => o.joined.emit(t.id))
      this.defer(() => t.joined.emit(o.id))
    }
    return t
  }

  drop(id: string) {
    if (!this.peers.delete(id)) return
    for (const o of this.peers.values()) this.defer(() => o.left.emit(id))
  }

  deliver(msg: Wire, from: string, to?: string) {
    const copy = JSON.parse(JSON.stringify(msg)) as Wire
    for (const p of this.peers.values()) {
      if (p.id === from || (to && p.id !== to)) continue
      const a = this.line(from), b = this.line(p.id), pair = `${from}>${p.id}`
      let at = this.now + this.travel(a, b)
      while (this.dice() < 1 - (1 - a.loss) * (1 - b.loss)) at += RESEND_MS
      const go = () => {
        // Cut off: it arrives soon after the line is back.
        if (this.line(from).cut || this.line(p.id).cut) return this.defer(go, this.now + RESEND_MS)
        if (this.peers.has(p.id) && this.peers.has(from)) p.msgs.emit(copy, from)
      }
      at = Math.max(at, this.last.get(pair) ?? 0)
      this.last.set(pair, at)
      this.defer(go, at)
    }
  }

  /** Fraction of fast packets to lose, to test that games survive it. */
  loss = 0
  private lossSeed = 1

  deliverFast(data: Uint8Array, from: string, to?: string) {
    for (const p of this.peers.values()) {
      if (p.id === from || (to && p.id !== to)) continue
      const a = this.line(from), b = this.line(p.id)
      if (this.dice() < 1 - (1 - this.loss) * (1 - a.loss) * (1 - b.loss) || a.cut || b.cut) continue
      const copy = data.slice()
      this.bytes.set(from, (this.bytes.get(from) ?? 0) + data.length)
      this.defer(() => this.peers.has(p.id) && this.peers.has(from) && p.fast.emit(copy, from), this.now + this.travel(a, b))
    }
  }

  /** Fast bytes sent so far, by sender. */
  bytes = new Map<string, number>()
  private dice() {
    this.lossSeed = (this.lossSeed * 16807) % 2147483647
    return this.lossSeed / 2147483647
  }
  private travel(a: Line, b: Line) {
    const jitter = a.jitter + b.jitter
    return a.ms + b.ms + (jitter ? this.dice() * jitter : 0)
  }

  private defer(fn: () => void, at = this.now) {
    const q = { at, n: this.sent++, fn }
    let i = this.queue.length
    while (i > 0 && this.queue[i - 1].at > at) i--
    this.queue.splice(i, 0, q)
  }

  /** Run until nothing is left that should have arrived by now. */
  flush() {
    for (let i = 0; this.queue.length && this.queue[0].at <= this.now && i < 10_000; i++) this.queue.shift()!.fn()
  }
}

export class MemoryTransport implements Transport {
  msgs = new Emitter<[Wire, string]>()
  fast = new Emitter<[Uint8Array, string]>()
  joined = new Emitter<[string]>()
  left = new Emitter<[string]>()
  constructor(
    private hub: MemoryHub,
    readonly id: string,
  ) {}
  send(msg: Wire, to?: string) {
    if (this.hub.peers.has(this.id)) this.hub.deliver(msg, this.id, to)
  }
  onMessage(cb: (msg: Wire, from: string) => void) {
    return this.msgs.on(cb)
  }
  sendFast(data: Uint8Array, to?: string) {
    if (this.hub.peers.has(this.id)) this.hub.deliverFast(data, this.id, to)
  }
  onFast(cb: (data: Uint8Array, from: string) => void) {
    return this.fast.on(cb)
  }
  onPeerJoin(cb: (peer: string) => void) {
    return this.joined.on(cb)
  }
  onPeerLeave(cb: (peer: string) => void) {
    return this.left.on(cb)
  }
  leave() {
    this.hub.drop(this.id)
  }
}
