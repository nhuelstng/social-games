// In-memory transport for tests: a hub that connects every joined transport,
// with the ability to cut a peer off (simulating a phone going to sleep).
import { Emitter } from './emitter'
import type { Transport, Wire } from './transport'

export class MemoryHub {
  peers = new Map<string, MemoryTransport>()
  private n = 0
  /** Delivery is async (microtask) like a real network. */
  queue: (() => void)[] = []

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
      this.defer(() => this.peers.has(p.id) && this.peers.has(from) && p.msgs.emit(copy, from))
    }
  }

  /** Fraction of fast packets to lose, to test that games survive it. */
  loss = 0
  private lossSeed = 1

  deliverFast(data: Uint8Array, from: string, to?: string) {
    for (const p of this.peers.values()) {
      if (p.id === from || (to && p.id !== to)) continue
      this.lossSeed = (this.lossSeed * 16807) % 2147483647
      if (this.lossSeed / 2147483647 < this.loss) continue
      const copy = data.slice()
      this.defer(() => this.peers.has(p.id) && this.peers.has(from) && p.fast.emit(copy, from))
    }
  }

  private defer(fn: () => void) {
    this.queue.push(fn)
  }

  /** Run until no messages are in flight. */
  flush() {
    for (let i = 0; this.queue.length && i < 10_000; i++) this.queue.shift()!()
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
