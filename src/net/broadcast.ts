// Same-browser transport over BroadcastChannel: every tab/window of this
// browser on the same origin is a peer. Used for local testing (?local) and
// works without any network at all.
import { Emitter } from './emitter'
import type { Transport, Wire } from './transport'

type Frame =
  | { f: 'hi'; from: string; to?: string }
  | { f: 'bye'; from: string }
  | { f: 'beat'; from: string }
  | { f: 'data'; from: string; to?: string; msg: Wire }
  | { f: 'fast'; from: string; to?: string; data: Uint8Array }

const BEAT_MS = 1000
const TIMEOUT_MS = 4000

export function broadcastTransport(code: string): Transport {
  const id = Math.random().toString(36).slice(2, 10)
  const ch = new BroadcastChannel(`social-games:${code}`)
  const seen = new Map<string, number>()
  const msgs = new Emitter<[Wire, string]>()
  const fast = new Emitter<[Uint8Array, string]>()
  const joined = new Emitter<[string]>()
  const left = new Emitter<[string]>()

  const post = (f: Frame) => ch.postMessage(f)
  const touch = (peer: string) => {
    const isNew = !seen.has(peer)
    seen.set(peer, Date.now())
    if (isNew) joined.emit(peer)
    return isNew
  }

  ch.onmessage = (e: MessageEvent<Frame>) => {
    const f = e.data
    if (f.from === id || ('to' in f && f.to && f.to !== id)) return
    if (f.f === 'bye') {
      if (seen.delete(f.from)) left.emit(f.from)
      return
    }
    if (touch(f.from) && f.f === 'hi' && !f.to) post({ f: 'hi', from: id, to: f.from })
    if (f.f === 'data') msgs.emit(f.msg, f.from)
    if (f.f === 'fast') fast.emit(f.data, f.from)
  }

  const beat = setInterval(() => {
    post({ f: 'beat', from: id })
    const now = Date.now()
    for (const [peer, t] of seen) {
      if (now - t > TIMEOUT_MS) {
        seen.delete(peer)
        left.emit(peer)
      }
    }
  }, BEAT_MS)

  const bye = () => post({ f: 'bye', from: id })
  addEventListener('pagehide', bye)
  queueMicrotask(() => post({ f: 'hi', from: id }))

  return {
    send: (msg, to) => post({ f: 'data', from: id, to, msg }),
    onMessage: (cb) => msgs.on(cb),
    sendFast: (data, to) => post({ f: 'fast', from: id, to, data }),
    onFast: (cb) => fast.on(cb),
    onPeerJoin: (cb) => joined.on(cb),
    onPeerLeave: (cb) => left.on(cb),
    leave() {
      bye()
      clearInterval(beat)
      removeEventListener('pagehide', bye)
      ch.close()
      msgs.clear()
      fast.clear()
      joined.clear()
      left.clear()
    },
  }
}
