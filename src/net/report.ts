// What happened while connecting, as a text that a player can send to whoever looks after
// the game. It says which kinds of routes were tried and how that ended. It must never
// contain addresses, names or the room code: people paste it into chats.

type Kind = string
interface Attempt {
  at: number
  pc: Pick<RTCPeerConnection, 'remoteDescription'>
  mine: Kind[]
  theirs: Kind[]
  states: string[]
  route?: string
}

const KEEP = 8
let startedAt = Date.now()
let role = ''
let attempts: Attempt[] = []
let publicSeen = false
let looked = false
let stunErrors = new Map<string, number>()
let detour = { openedAt: 0, relays: new Map<string, string>(), knocks: 0, answers: 0, letters: 0 }

export function startReport(as: 'host' | 'guest') {
  startedAt = Date.now()
  role = as
  attempts = []
  publicSeen = false
  looked = false
  stunErrors = new Map()
  detour = { openedAt: 0, relays: new Map(), knocks: 0, answers: 0, letters: 0 }
}

const secs = (from: number, to = Date.now()) => ((to - from) / 1000).toFixed(1) + ' s'
const tally = (xs: string[]) => {
  const n = new Map<string, number>()
  xs.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1))
  return [...n].map(([k, c]) => `${c} ${k}`).join(', ') || 'none'
}

/** "candidate:1 1 udp 2113937151 192.168.1.7 54321 typ host ..." → "local udp IPv4", without the address. */
export function candidateKind(line: string): Kind | null {
  const m = line.match(/candidate:\S+ \d+ (\S+) \d+ (\S+) \d+ typ (\S+)/i)
  if (!m) return null
  const type = { host: 'local', srflx: 'public', prflx: 'public', relay: 'relayed' }[m[3]] ?? 'other'
  const address = m[2].endsWith('.local') ? 'hidden' : m[2].includes(':') ? 'IPv6' : 'IPv4'
  return `${type} ${m[1].toLowerCase() === 'tcp' ? 'tcp' : 'udp'} ${address}`
}
const kindsIn = (sdp: string) => sdp.split('\n').flatMap((l) => (l.startsWith('a=candidate:') ? (candidateKind(l) ?? []) : []))

async function chosenRoute(pc: RTCPeerConnection): Promise<string | undefined> {
  const all = new Map<string, Record<string, unknown>>()
  ;(await pc.getStats()).forEach((s: { id: string }) => all.set(s.id, s as never))
  const pair = [...all.values()].find((s) => s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected))
  const type = (id: unknown) => all.get(id as string)?.candidateType
  return pair && `${type(pair.localCandidateId)} to ${type(pair.remoteCandidateId)}`
}

/** An ordinary RTCPeerConnection whose fate ends up in the report. For Trystero's `rtcPolyfill`. */
export const WatchedPeerConnection = function (config?: RTCConfiguration) {
  const pc = new RTCPeerConnection(config)
  const a: Attempt = { at: Date.now(), pc, mine: [], theirs: [], states: [] }
  const listed = () => {
    if (attempts.includes(a)) return
    attempts.push(a) // connections prepared in advance that nobody answered don't count
    if (attempts.length > KEEP) attempts.shift()
  }
  pc.addEventListener('icecandidate', (e) => {
    looked = true
    const kind = e.candidate && candidateKind(e.candidate.candidate)
    if (kind) a.mine.push(kind)
    if (kind?.startsWith('public')) publicSeen = true
  })
  pc.addEventListener('icecandidateerror', (e) => {
    const { url, errorCode } = e as RTCPeerConnectionIceErrorEvent
    const key = `${errorCode} from ${(url ?? '').replace(/^stuns?:|\?.*$/g, '')}`
    stunErrors.set(key, (stunErrors.get(key) ?? 0) + 1)
  })
  pc.addEventListener('signalingstatechange', () => pc.remoteDescription && listed())
  pc.addEventListener('iceconnectionstatechange', () => {
    listed()
    a.states.push(`${pc.iceConnectionState} (${secs(a.at)})`)
    a.theirs = kindsIn(pc.remoteDescription?.sdp ?? '')
    if (pc.iceConnectionState === 'connected') void chosenRoute(pc).then((r) => (a.route = r), () => {})
  })
  return pc
} as unknown as typeof RTCPeerConnection

export const reportDetour = {
  opened: () => void (detour.openedAt = Date.now()),
  relay: (url: string, state: string) => void detour.relays.set(url, state),
  knock: () => void detour.knocks++,
  answer: () => void detour.answers++,
  letter: () => void detour.letters++,
}

export function connectionReport(o: { status: string; detour?: boolean; signaling: { open: number; all: number } }): string {
  const open = [...detour.relays.values()].filter((s) => s === 'open').length
  const down = [...detour.relays].filter(([, s]) => s !== 'open').map(([u, s]) => `${u.replace('wss://', '')} ${s}`)
  return [
    'Social games: connection details',
    `Version ${__VERSION__}, ${new Date().toISOString()}`,
    `Browser: ${navigator.userAgent}`,
    `This device is the ${role}: ${o.status}${o.detour ? ' over the detour' : ''}, ${secs(startedAt)} after opening the room${navigator.onLine ? '' : ', offline'}`,
    `Introduction service: ${o.signaling.open} of ${o.signaling.all} relays open`,
    `Direct connection: ${attempts.length ? `${attempts.length} tried` : 'nobody to connect to was found'}`,
    ...attempts.flatMap((a, i) => {
      const theirs = kindsIn(a.pc.remoteDescription?.sdp ?? '')
      return [
        `  ${i + 1}. ${a.states.join(' > ') || 'not started'}${a.route ? `, route: ${a.route}` : ''}`,
        `     mine: ${tally(a.mine)}; theirs: ${tally(theirs.length ? theirs : a.theirs)}`,
      ]
    }),
    // Browsers also report errors for the address families a network doesn't have, so they only matter if nothing was found.
    `Own public address (STUN): ${publicSeen ? 'found' : !looked ? 'not looked up yet' : `not found, errors: ${[...stunErrors].map(([k, n]) => `${k} x${n}`).join(', ') || 'none'}`}`,
    detour.openedAt
      ? `Detour: started ${secs(startedAt, detour.openedAt)} after opening the room, ${open} of ${detour.relays.size} relays open${down.length ? ` (${down.join(', ')})` : ''}, ` +
        `${detour.knocks} greetings sent, ${detour.answers} received, ${detour.letters} messages read`
      : 'Detour: not used',
  ].join('\n')
}
