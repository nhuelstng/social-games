// Direct connection first, the relays as a detour. The host always listens on both.
// A guest takes the detour when the host hasn't answered directly for a while, and
// gives it up as soon as the direct connection works after all.
import { Emitter } from './emitter'
import { reportDetour } from './report'
import type { Transport, Unsub, Wire } from './transport'

const VIA_RELAY = 'relay:'
export const DETOUR_AFTER_MS = 5000

export function withDetour(direct: Transport, openRelay: () => Transport, host: boolean, afterMs = DETOUR_AFTER_MS): Transport {
  const msgs = new Emitter<[Wire, string]>()
  const joined = new Emitter<[string]>()
  const left = new Emitter<[string]>()
  let relay: Transport | null = null
  let directHost: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const openDetour = () => {
    relay = openRelay()
    reportDetour.opened()
    relay.onMessage((m, p) => msgs.emit(m, VIA_RELAY + p))
    relay.onPeerJoin((p) => joined.emit(VIA_RELAY + p))
    relay.onPeerLeave((p) => left.emit(VIA_RELAY + p))
  }
  const wait = () => {
    clearTimeout(timer)
    if (!relay) timer = setTimeout(openDetour, afterMs)
  }

  const unsubs: Unsub[] = [
    direct.onMessage((m, p) => {
      msgs.emit(m, p)
      if (host || (m.k !== 'view' && m.k !== 'deny')) return
      directHost = p
      clearTimeout(timer)
      relay?.leave()
      relay = null
    }),
    direct.onPeerJoin((p) => joined.emit(p)),
    direct.onPeerLeave((p) => {
      left.emit(p)
      if (p !== directHost) return
      directHost = null
      wait()
    }),
  ]
  if (host) openDetour()
  else wait()

  return {
    send(msg, to) {
      if (!to?.startsWith(VIA_RELAY)) direct.send(msg, to)
      if (!to) relay?.send(msg)
      else if (to.startsWith(VIA_RELAY)) relay?.send(msg, to.slice(VIA_RELAY.length))
    },
    onMessage: (cb) => msgs.on(cb),
    sendFast: (data, to) => to?.startsWith(VIA_RELAY) || direct.sendFast(data, to),
    onFast: (cb) => direct.onFast(cb),
    onPeerJoin: (cb) => joined.on(cb),
    onPeerLeave: (cb) => left.on(cb),
    isDetour: (peer) => peer.startsWith(VIA_RELAY),
    leave() {
      clearTimeout(timer)
      unsubs.forEach((u) => u())
      msgs.clear()
      joined.clear()
      left.clear()
      relay?.leave()
      direct.leave()
    },
  }
}
