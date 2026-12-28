// WebRTC transport. Trystero uses public Nostr relays only to exchange the
// short connection handshake ("signaling"); game data then flows directly
// between phones. The handshake is encrypted with the room code, so relays
// never see who is connecting to whom.
import { defaultRelayUrls, getRelaySockets, joinRoom } from 'trystero'
import { Emitter } from './emitter'
import { WatchedPeerConnection } from './report'
import { MOST_FROM_GUEST, MOST_FROM_HOST, type Transport, type Wire } from './transport'
import { turnConfig } from './turn'

const APP_ID = 'nhuelstng-social-games-v1'

// Relays that were down when tested; skipping them avoids slow, failing handshakes.
const DEAD_RELAYS = ['wss://nostr-pub.wellorder.net']
export const SIGNAL_RELAYS = defaultRelayUrls.filter((u) => !DEAD_RELAYS.includes(u))

/** Data channel id for the fast lane; far away from the ids browsers hand out themselves. */
const FAST_LANE_ID = 77

/** Game packets are around 1 kB. */
const MOST_FAST = 8000

/** How many of the signaling relays are connected. */
export function signaling(): { open: number; all: number } {
  const all = Object.values(getRelaySockets())
  return { open: all.filter((ws) => ws.readyState === WebSocket.OPEN).length, all: all.length }
}

/** The certificates of both ends, from the handshake. Whoever sits in between has others. */
export function fingerprints(a = '', b = ''): string {
  const of = (sdp: string) => [...new Set([...sdp.matchAll(/^a=fingerprint:(\S+ \S+)/gm)].map((m) => m[1].toLowerCase()))].sort().join(',')
  const both = [of(a), of(b)]
  return both.every(Boolean) ? both.sort().join('|') : ''
}

export function trysteroTransport(code: string, host: boolean): Transport {
  const rtcConfig = turnConfig(location.search)
  const room = joinRoom(
    { appId: APP_ID, password: `sg-${code}`, relayConfig: { urls: SIGNAL_RELAYS }, rtcPolyfill: WatchedPeerConnection, ...(rtcConfig && { rtcConfig }) },
    `room-${code}`,
  )
  const action = room.makeAction<string>('m')
  const msgs = new Emitter<[Wire, string]>()

  const most = host ? MOST_FROM_GUEST : MOST_FROM_HOST
  action.onMessage((data, ctx) => {
    if (typeof data !== 'string' || data.length > most) return
    try {
      msgs.emit(JSON.parse(data) as Wire, ctx.peerId)
    } catch {
      /* ignore malformed */
    }
  })

  // Trystero's own data channel is reliable and ordered: one lost packet holds
  // up everything behind it. Positions go over a second, lossy channel on the
  // same connection. `negotiated` with a fixed id means both sides just open it,
  // without a handshake, and Trystero never sees it.
  const lanes = new Map<string, RTCDataChannel>()
  const fast = new Emitter<[Uint8Array, string]>()
  const openLane = (peer: string) => {
    const pc = room.getPeers()[peer]?.connection
    if (!pc) return
    lanes.get(peer)?.close()
    try {
      const ch = pc.createDataChannel('fast', { negotiated: true, id: FAST_LANE_ID, ordered: false, maxRetransmits: 0 })
      ch.binaryType = 'arraybuffer'
      ch.onmessage = (e) => e.data instanceof ArrayBuffer && e.data.byteLength <= MOST_FAST && fast.emit(new Uint8Array(e.data), peer)
      lanes.set(peer, ch)
    } catch {
      /* connection already gone; the peer will rejoin */
    }
  }
  const unlane = [
    room.onPeerJoin((c) => openLane(c.peerId), { replay: true }),
    room.onPeerLeave((c) => void lanes.delete(c.peerId)),
  ]

  return {
    sendFast(data, to) {
      for (const [peer, ch] of lanes) {
        // Skip a peer whose queue is backing up: newer data is on its way anyway.
        if ((to && peer !== to) || ch.readyState !== 'open' || ch.bufferedAmount > 2000) continue
        ch.send(data as Uint8Array<ArrayBuffer>)
      }
    },
    onFast: (cb) => fast.on(cb),
    send(msg, to) {
      action.send(JSON.stringify(msg), { target: to ?? null }).catch(() => {})
    },
    onMessage: (cb) => msgs.on(cb),
    onPeerJoin: (cb) => room.onPeerJoin((c) => cb(c.peerId), { replay: true }),
    onPeerLeave: (cb) => room.onPeerLeave((c) => cb(c.peerId)),
    line(peer) {
      const pc = room.getPeers()[peer]?.connection
      const line = pc ? fingerprints(pc.localDescription?.sdp, pc.remoteDescription?.sdp) : ''
      // Never prove anything for a line that has no name: the proof would fit others as well.
      if (!line) throw new Error('no fingerprints')
      return line
    },
    leave() {
      unlane.forEach((u) => typeof u === 'function' && u())
      fast.clear()
      msgs.clear()
      room.leave().catch(() => {})
    },
  }
}
