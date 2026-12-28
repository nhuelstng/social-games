// Who is who. A PlayerId is a public key, made anew by each device for each room, so everybody may
// see it and nobody can use it but its owner: a guest who says hello, and the host before it says
// anything else, sign for the very connection they say it on. A proof somebody overheard or was
// given is worth nothing on another connection.
//
// This wraps a transport, so the sessions on top only ever hear from people who are who they say:
// the host gets no hello that isn't proven, guests hear nothing but hellos from anybody but the host.
import { schnorr } from '@noble/secp256k1'
import { Emitter } from './emitter'
import type { Transport, Wire } from './transport'

const enc = new TextEncoder()
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const fromHex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16))

export interface Identity {
  id: string
  secret: string
}
export function newIdentity(): Identity {
  const secret = crypto.getRandomValues(new Uint8Array(32))
  return { id: toHex(schnorr.getPublicKey(secret)), secret: toHex(secret) }
}
export const isIdentity = (x: Identity | null): x is Identity => !!x && /^[0-9a-f]{64}$/.test(x.id) && /^[0-9a-f]{64}$/.test(x.secret)

type Part = 'guest' | 'host'
const statement = (code: string, part: Part, id: string, line: string) => enc.encode(`social-games/1|${code}|${part}|${id}|${line}`)

/** So much of the host's id goes into an invite link: enough that nobody finds a key that starts the same. */
export const MARK_LENGTH = 16

/** Whom a guest takes for the host. Shared by the direct way and the detour. */
export interface Trust {
  /** The host's id, or the start of it from the invite link. null: whoever proves to be a host first. */
  host: string | null
  found?: (id: string) => void
}
export interface Options {
  me: Identity
  code: string
  host: boolean
  trust?: Trust
}

/** Messages that wait while a proof is checked. */
const PATIENCE = 40
/** After so many wrong proofs nobody listens any more. */
const TRIES = 3

interface Peer {
  /** Everything else for this peer waits until our proof is out. */
  greeted: Promise<void> | true
  /** Their proof is being checked; this came in meanwhile. */
  held: Wire[] | null
  id: string | null
  wrong: number
}

export function withIdentity(t: Transport, o: Options): Transport {
  const msgs = new Emitter<[Wire, string]>()
  const peers = new Map<string, Peer>()
  let gone = false
  const trust: Trust = o.trust ?? { host: null }
  const line = (peer: string) => t.line?.(peer) ?? ''
  const prove = async (part: Part, peer: string) => toHex(await schnorr.signAsync(statement(o.code, part, o.me.id, line(peer)), fromHex(o.me.secret)))

  const peerOf = (id: string): Peer => {
    let p = peers.get(id)
    if (!p) {
      p = { greeted: true, held: null, id: null, wrong: 0 }
      peers.set(id, p)
      if (o.host) {
        const mine = p
        const first: Promise<void> = prove('host', id)
          .then((sig) => void (gone || t.send({ k: 'host', pid: o.me.id, sig }, id)))
          .catch(() => {})
          .then(() => void (mine.greeted === first && (mine.greeted = true)))
        p.greeted = first
      }
    }
    return p
  }

  const out = (m: Wire, to: string) => {
    const p = peerOf(to)
    const go = async () => {
      if (gone) return
      if (m.k !== 'hello') t.send(m, to)
      else t.send({ ...m, sig: await prove('guest', to) }, to)
    }
    // Two in a row must not overtake each other, so whatever has to wait makes the next one wait as well.
    if (p.greeted === true && m.k !== 'hello') return void go()
    const turn: Promise<void> = (p.greeted === true ? Promise.resolve() : p.greeted).then(go).catch(() => {}).then(() => {
      if (p.greeted === turn) p.greeted = true
    })
    p.greeted = turn
  }

  const isHost = (id: string) => !trust.host || (trust.host.length === 64 ? id === trust.host : trust.host.length >= MARK_LENGTH && id.startsWith(trust.host))
  const valid = async (part: Part, pid: unknown, sig: unknown, peer: string) => {
    if (typeof pid !== 'string' || !/^[0-9a-f]{64}$/.test(pid) || typeof sig !== 'string' || !/^[0-9a-f]{128}$/.test(sig)) return false
    try {
      return await schnorr.verifyAsync(fromHex(sig), statement(o.code, part, pid, line(peer)), fromHex(pid))
    } catch {
      return false // not a key at all, or the line is gone already
    }
  }

  const hear = (m: Wire, from: string) => {
    if (!m || typeof m !== 'object') return
    const p = peerOf(from)
    if (p.held) return void (p.held.length < PATIENCE && p.held.push(m))
    if (m.k === 'hello' || m.k === 'host') {
      const part: Part = m.k === 'host' ? 'host' : 'guest'
      if (p.wrong >= TRIES || (part === 'host' && (o.host || !isHost(m.pid)))) return
      if (p.id !== null) {
        // One connection, one person.
        if (p.id === `${part} ${m.pid}` && part === 'guest') msgs.emit(m, from)
        return
      }
      p.held = []
      void valid(part, m.pid, m.sig, from).then((ok) => {
        if (gone || peers.get(from) !== p) return
        // Another host may have proven itself while we were busy.
        if (ok && (part === 'guest' || isHost(m.pid))) {
          p.id = `${part} ${m.pid}`
          if (part === 'host') {
            const news = trust.host !== m.pid
            trust.host = m.pid
            if (news) trust.found?.(m.pid)
          } else msgs.emit(m, from)
        } else p.wrong++
        const held = p.held ?? []
        p.held = null
        for (const x of held) hear(x, from)
      })
      return
    }
    // Guests only listen to the host. The host listens to all: the session knows who has said hello.
    if (o.host || p.id === `host ${trust.host}`) msgs.emit(m, from)
  }

  const unsubs = [
    t.onMessage(hear),
    t.onPeerJoin((id) => void peerOf(id)),
    t.onPeerLeave((id) => void peers.delete(id)),
  ]

  return {
    send(m, to) {
      if (to) return out(m, to)
      for (const [id, p] of peers) {
        // What a guest does is for the host alone.
        if (o.host || m.k === 'hello' || p.id === `host ${trust.host}`) out(m, id)
      }
    },
    onMessage: (cb) => msgs.on(cb),
    sendFast: (data, to) => t.sendFast(data, to),
    onFast: (cb) => t.onFast(cb),
    onPeerJoin: (cb) => t.onPeerJoin(cb),
    onPeerLeave: (cb) => t.onPeerLeave(cb),
    ...(t.isDetour && { isDetour: t.isDetour.bind(t) }),
    leave() {
      gone = true
      unsubs.forEach((u) => u())
      msgs.clear()
      peers.clear()
      t.leave()
    },
  }
}
