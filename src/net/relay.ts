// The detour: game messages over public Nostr relays, for devices that can't open a
// direct connection to each other (VPN, guest Wi-Fi, strict routers). Slower than
// WebRTC and nothing for races, but it only needs what signaling needs anyway.
//
// Only the host and the guests talk to each other here, never guests among themselves.
// Every pair agrees on its own key (ECDH), so neither the relays nor other guests can
// read along; the four letters of the room code would be too little protection.
import { schnorr } from '@noble/secp256k1'
import { Emitter } from './emitter'
import { reportDetour } from './report'
import { MOST_FROM_GUEST, type Transport, type Wire } from './transport'

/** A place where everybody in the room can post and read short texts. */
export interface Board {
  post(text: string): void
  onText(cb: (text: string) => void): void
  close(): void
}

/** All of these passed on a burst of large messages when tested (December 2026). */
export const DETOUR_RELAYS = [
  'wss://relay.primal.net',
  'wss://relay.nostr.net',
  'wss://nostr.sathoarder.com',
  'wss://nostr.hifish.org',
  'wss://relay.angor.io',
]
const KIND = 24817 // "ephemeral": relays pass it on, but don't keep it
const HI_MS = 3000
const BEAT_MS = 15_000
const TIMEOUT_MS = 50_000
const VIEW_MS = 300
const GAP_MS = 2000
const CHUNK = 24_000
/** Nobody honest needs more of these. Whoever found the room could otherwise fill up the host's memory. */
const MOST_PEERS = 40
const MOST_EARLY = 200
const MOST_TEXT = CHUNK + 2000

const enc = new TextEncoder()
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))
function toB64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export function nostrBoard(code: string, urls = DETOUR_RELAYS): Board {
  const signer = schnorr.keygen()
  const pubkey = hex(signer.publicKey)
  const topic = sha256(`nhuelstng-social-games-detour-${code}`).then(hex)
  const texts = new Emitter<[string]>()
  const seen = new Set<string>() // every relay delivers its own copy
  const sockets = new Map<string, WebSocket>()
  let waiting: string[] = [] // written before the first relay was reachable
  let closed = false

  const open = (url: string, retry = 2000) => {
    if (closed) return
    const ws = new WebSocket(url)
    sockets.set(url, ws)
    reportDetour.relay(url, 'connecting')
    ws.onopen = async () => {
      retry = 2000
      reportDetour.relay(url, 'open')
      const since = Math.floor(Date.now() / 1000) - 60
      ws.send(JSON.stringify(['REQ', 'room', { kinds: [KIND], '#x': [await topic], since }]))
      waiting.forEach((e) => ws.send(e))
      waiting = []
    }
    ws.onmessage = (m) => {
      try {
        const [type, , event] = JSON.parse(m.data as string)
        if (type !== 'EVENT' || typeof event.content !== 'string' || event.content.length > MOST_TEXT || event.pubkey === pubkey || seen.has(event.id)) return
        seen.add(event.id)
        if (seen.size > 2000) seen.delete(seen.values().next().value!)
        texts.emit(event.content)
      } catch {
        /* not for us */
      }
    }
    ws.onclose = () => {
      if (closed) return
      reportDetour.relay(url, 'closed')
      setTimeout(open, retry, url, Math.min(retry * 2, 60_000))
    }
  }
  urls.forEach((u) => open(u))

  return {
    async post(content) {
      const e = { pubkey, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags: [['x', await topic]], content }
      const id = await sha256(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))
      const text = JSON.stringify(['EVENT', { ...e, id: hex(id), sig: hex(await schnorr.signAsync(id, signer.secretKey)) }])
      const ready = [...sockets.values()].filter((ws) => ws.readyState === WebSocket.OPEN)
      ready.forEach((ws) => ws.send(text))
      if (!ready.length && waiting.length < 20) waiting.push(text)
    },
    onText: (cb) => void texts.on(cb),
    close() {
      closed = true
      texts.clear()
      sockets.forEach((ws) => ws.close())
    },
  }
}

type Frame =
  | { t: 'hi'; from: string; host: boolean; key: string; to?: string }
  /** Part `i` of `of` of the `n`th message from `from` to `to`. */
  | { t: 'data'; from: string; to: string; n: number; i: number; of: number; iv: string; d: string }
type Letter = { m: Wire } | { c: 'beat' | 'bye' }

interface Peer {
  key: CryptoKey
  /** Their public key, as they sent it. */
  theirs: string
  heard: number
  sent: number
  /** Letters go out one after the other, so they are numbered in the order they were written. */
  out: Promise<void>
  next: number
  early: Map<number, Letter>
  parts: Map<number, string[]>
  gap?: ReturnType<typeof setTimeout>
  view?: Wire
  viewTimer?: ReturnType<typeof setTimeout>
}

const newId = () => hex(crypto.getRandomValues(new Uint8Array(8)))

export function relayTransport(board: Board, host: boolean): Transport {
  const me = newId()
  const peers = new Map<string, Peer>()
  const msgs = new Emitter<[Wire, string]>()
  const joined = new Emitter<[string]>()
  const left = new Emitter<[string]>()
  /** Data that overtook the "hi" of its sender. */
  const stash = new Map<string, string[]>()
  let closed = false

  const pair = crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']) as Promise<CryptoKeyPair>
  const pub = pair.then(async (p) => toB64(new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey))))
  let mine = ''
  void pub.then((k) => (mine = k))
  const post = (f: Frame) => board.post(JSON.stringify(f))
  const hi = async (to?: string) => {
    const key = await pub
    if (closed) return
    reportDetour.knock()
    post({ t: 'hi', from: me, host, key, to })
  }

  const write = (id: string, letter: Letter) => {
    const p = peers.get(id)
    if (!p) return
    const n = p.sent++
    p.out = p.out.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const d = toB64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, p.key, enc.encode(JSON.stringify(letter)))))
      const of = Math.ceil(d.length / CHUNK)
      for (let i = 0; i < of; i++) post({ t: 'data', from: me, to: id, n, i, of, iv: toB64(iv), d: d.slice(i * CHUNK, (i + 1) * CHUNK) })
    })
  }
  const flushView = (id: string) => {
    const p = peers.get(id)
    if (!p) return
    clearTimeout(p.viewTimer)
    p.viewTimer = undefined
    if (p.view) write(id, { m: p.view })
    p.view = undefined
  }
  const drop = (id: string) => {
    const p = peers.get(id)
    if (!p) return
    clearTimeout(p.gap)
    clearTimeout(p.viewTimer)
    peers.delete(id)
    stash.delete(id)
    left.emit(id)
  }

  const read = (id: string, p: Peer) => {
    const before = p.next
    for (let l = p.early.get(p.next); l; l = p.early.get(p.next)) {
      p.early.delete(p.next++)
      if ('m' in l) msgs.emit(l.m, id)
      else if (l.c === 'bye') return drop(id)
    }
    // Wait a little for a message that got overtaken, but not forever for one that got lost:
    // the clock runs from the first one that came too early, however many follow.
    if (p.next === before && p.gap && p.early.size) return
    clearTimeout(p.gap)
    p.gap = p.early.size
      ? setTimeout(() => {
          p.gap = undefined
          p.next = Math.min(...p.early.keys())
          for (const n of p.parts.keys()) if (n < p.next) p.parts.delete(n)
          read(id, p)
        }, GAP_MS)
      : undefined
  }

  const onText = async (text: string): Promise<void> => {
    try {
      const f = JSON.parse(text) as Frame
      if (closed || f.from === me || (f.to && f.to !== me)) return
      if (f.t === 'hi') {
        if (f.host === host) return
        reportDetour.answer()
        if (!peers.has(f.from)) {
          if (typeof f.from !== 'string' || f.from.length > 40 || typeof f.key !== 'string' || f.key.length > 200 || peers.size >= MOST_PEERS) return
          const theirs = await crypto.subtle.importKey('raw', fromB64(f.key), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
          const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: theirs }, (await pair).privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
          if (closed) return
          if (!peers.has(f.from)) {
            peers.set(f.from, { key, theirs: f.key, heard: Date.now(), sent: 0, out: Promise.resolve(), next: 0, early: new Map(), parts: new Map() })
            if (!f.to) await hi(f.from)
            joined.emit(f.from)
            const held = stash.get(f.from) ?? []
            stash.delete(f.from)
            for (const t of held) await onText(t)
            return
          }
        }
        if (!f.to) await hi(f.from) // they didn't get our answer
      } else {
        const p = peers.get(f.from)
        if (!p) {
          const held = stash.get(f.from) ?? []
          if (held.length < 40 && (held.length || stash.size < 10)) stash.set(f.from, [...held, text])
          return
        }
        if (![f.n, f.i, f.of].every(Number.isInteger) || f.n < p.next || f.n > p.next + MOST_EARLY || f.of < 1 || f.of > (host ? MOST_FROM_GUEST / CHUNK + 60 : 400) || f.i < 0 || f.i >= f.of) return
        if (typeof f.d !== 'string' || f.d.length > CHUNK || (!p.parts.has(f.n) && p.parts.size >= MOST_EARLY)) return
        const parts = p.parts.get(f.n) ?? []
        p.parts.set(f.n, parts)
        parts[f.i] = f.d
        if (Object.keys(parts).length < f.of) return
        p.parts.delete(f.n)
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(f.iv) }, p.key, fromB64(parts.join('')))
        if (closed || peers.get(f.from) !== p) return
        p.heard = Date.now()
        reportDetour.letter()
        p.early.set(f.n, JSON.parse(new TextDecoder().decode(plain)) as Letter)
        read(f.from, p)
      }
    } catch {
      /* garbage, or not meant for us */
    }
  }
  // One at a time: what follows a "hi" can only be read once its key is ready.
  let reading = Promise.resolve()
  board.onText((text) => void (reading = reading.then(() => onText(text))))

  // Guests knock until a host answers. A host only announces itself once, e.g. after a reload.
  void hi()
  const knock = host ? undefined : setInterval(() => peers.size || void hi(), HI_MS)
  const beat = setInterval(() => {
    for (const [id, p] of peers) {
      if (Date.now() - p.heard > TIMEOUT_MS) drop(id)
      else write(id, { c: 'beat' })
    }
  }, BEAT_MS)

  return {
    send(msg, to) {
      for (const [id, p] of to ? ([[to, peers.get(to)]] as const) : [...peers]) {
        if (!p) continue
        if (msg.k !== 'view') {
          flushView(id)
          write(id, { m: msg })
        } else if (p.viewTimer) p.view = msg // only the newest counts, and relays don't like to be flooded
        else {
          write(id, { m: msg })
          p.viewTimer = setTimeout(flushView, VIEW_MS, id)
        }
      }
    },
    onMessage: (cb) => msgs.on(cb),
    sendFast() {
      /* far too much for relays; games that need it tell the player */
    },
    onFast: () => () => {},
    onPeerJoin: (cb) => joined.on(cb),
    onPeerLeave: (cb) => left.on(cb),
    line(id) {
      const p = peers.get(id)
      if (!p || !mine) throw new Error('no line')
      return [mine, p.theirs].sort().join('|')
    },
    leave() {
      if (closed) return
      const last = [...peers].map(([id, p]) => (write(id, { c: 'bye' }), p.out))
      closed = true
      clearInterval(knock)
      clearInterval(beat)
      for (const p of peers.values()) clearTimeout(p.gap), clearTimeout(p.viewTimer)
      msgs.clear()
      joined.clear()
      left.clear()
      void Promise.allSettled(last).then(() => setTimeout(() => board.close(), 500))
    },
  }
}
