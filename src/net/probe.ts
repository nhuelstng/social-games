// Will this network do for playing together? A button on the start page asks, before
// anybody has made a room. It tries what a room needs, with the services a room uses:
//
//   relays  can phones find each other at all? (and take the detour, see relay.ts)
//   STUN    does the outside world see an address of ours that others can call?
//
// It is half the answer: whether two devices reach each other also depends on the other
// one's network, and a guest Wi-Fi that keeps its devices apart can't be seen from here.
import { DETOUR_RELAYS } from './relay'
import { SIGNAL_RELAYS } from './trystero'

/** What a room uses too; Trystero has them built in, but doesn't export them. */
const STUN = ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302', 'stun:stun.cloudflare.com:3478']
const RELAY_MS = 6000
const STUN_MS = 5000

/** open: others can call us. strict: every caller would need another number. none: no way in. */
export type Direct = 'open' | 'strict' | 'none'
export type Verdict = 'good' | 'strict' | 'detour' | 'blocked' | 'offline'

/**
 * From the addresses that several STUN servers saw. A friendly router shows all of them the
 * same one. A strict one ("symmetric NAT") takes a new port for everybody we talk to, so
 * what a STUN server saw is of no use to a friend.
 */
export function directFrom(candidates: readonly string[]): Direct {
  const seen = new Map<string, Set<string>>()
  for (const line of candidates) {
    const m = line.match(/candidate:\S+ \d+ udp \d+ (\S+) (\d+) typ srflx(?: raddr (\S+) rport (\d+))?/i)
    if (!m) continue
    // Browsers hide the inner address as 0.0.0.0:0, but then they only use one way out.
    const from = `${m[1].includes(':') ? 6 : 4} ${m[3]}:${m[4]}`
    seen.set(from, (seen.get(from) ?? new Set()).add(`${m[1]} ${m[2]}`))
  }
  if (!seen.size) return 'none'
  return [...seen.values()].some((s) => s.size === 1) ? 'open' : 'strict'
}

export function judge(o: { online: boolean; relays: number; direct: Direct }): Verdict {
  if (o.relays) return o.direct === 'open' ? 'good' : o.direct === 'strict' ? 'strict' : 'detour'
  return o.online ? 'blocked' : 'offline'
}

/** Does one of these answer? */
function anyRelay(urls: readonly string[]): Promise<boolean> {
  return new Promise((done) => {
    let left = urls.length
    const sockets: WebSocket[] = []
    const end = (ok: boolean) => {
      clearTimeout(timer)
      for (const ws of sockets) (ws.onopen = ws.onclose = null), ws.close()
      done(ok)
    }
    const timer = setTimeout(end, RELAY_MS, false)
    for (const url of urls) {
      const ws = new WebSocket(url)
      sockets.push(ws)
      ws.onopen = () => end(true)
      ws.onclose = () => --left || end(false)
    }
  })
}

async function askStun(): Promise<Direct> {
  if (typeof RTCPeerConnection === 'undefined') return 'none'
  const found: string[] = [], pc = new RTCPeerConnection({ iceServers: STUN.map((urls) => ({ urls })) })
  try {
    pc.createDataChannel('probe')
    await new Promise<void>((done) => {
      // Servers that never answer keep a browser waiting far longer than a player would.
      setTimeout(done, STUN_MS)
      pc.onicecandidate = (e) => (e.candidate ? e.candidate.candidate && found.push(e.candidate.candidate) : done())
      pc.setLocalDescription().catch(() => done())
    })
    return directFrom(found)
  } finally {
    pc.close()
  }
}

export async function probe(): Promise<Verdict> {
  if (!navigator.onLine) return 'offline'
  const spare = SIGNAL_RELAYS.filter((u) => !DETOUR_RELAYS.includes(u)).slice(0, 8)
  const [relays, direct] = await Promise.all([
    // A few bad days at five relays don't make a bad network.
    anyRelay(DETOUR_RELAYS).then((ok) => ok || anyRelay(spare)),
    askStun().catch(() => 'none' as const),
  ])
  return judge({ online: navigator.onLine, relays: Number(relays), direct })
}
