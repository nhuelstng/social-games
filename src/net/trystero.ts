// WebRTC transport. Trystero uses public Nostr relays only to exchange the
// short connection handshake ("signaling"); game data then flows directly
// between phones. The handshake is encrypted with the room code, so relays
// never see who is connecting to whom.
import { defaultRelayUrls, getRelaySockets, joinRoom } from 'trystero'
import { Emitter } from './emitter'
import type { Transport, Wire } from './transport'
import { turnConfig } from './turn'

const APP_ID = 'nhuelstng-social-games-v1'

// Relays that were down when tested; skipping them avoids slow, failing handshakes.
const DEAD_RELAYS = ['wss://nostr-pub.wellorder.net']
const RELAYS = defaultRelayUrls.filter((u) => !DEAD_RELAYS.includes(u))

/** True if at least one signaling relay connection is open. */
export function signalingOnline(): boolean {
  return Object.values(getRelaySockets()).some((ws) => ws.readyState === WebSocket.OPEN)
}

export function trysteroTransport(code: string): Transport {
  const rtcConfig = turnConfig(location.search)
  const room = joinRoom(
    { appId: APP_ID, password: `sg-${code}`, relayConfig: { urls: RELAYS }, ...(rtcConfig && { rtcConfig }) },
    `room-${code}`,
  )
  const action = room.makeAction<string>('m')
  const msgs = new Emitter<[Wire, string]>()

  action.onMessage((data, ctx) => {
    try {
      msgs.emit(JSON.parse(data) as Wire, ctx.peerId)
    } catch {
      /* ignore malformed */
    }
  })

  return {
    send(msg, to) {
      action.send(JSON.stringify(msg), { target: to ?? null }).catch(() => {})
    },
    onMessage: (cb) => msgs.on(cb),
    onPeerJoin: (cb) => room.onPeerJoin((c) => cb(c.peerId), { replay: true }),
    onPeerLeave: (cb) => room.onPeerLeave((c) => cb(c.peerId)),
    leave() {
      msgs.clear()
      room.leave().catch(() => {})
    },
  }
}
