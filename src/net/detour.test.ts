import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGameRoom } from '../game/registry'
import { withDetour } from './detour'
import { MemoryHub } from './memory'
import { type Board, relayTransport } from './relay'
import { ClientSession, HostSession } from './session'
import type { Transport, Wire } from './transport'

/** Relays in memory: everybody reads everything, late, twice and out of order if told so. */
class Relays {
  readers = new Set<(t: string) => void>()
  log: string[] = []
  delay = () => 0
  copies = 1
  board(): Board {
    let mine: ((t: string) => void) | null = null
    return {
      post: (t) => {
        this.log.push(t)
        for (const r of this.readers) if (r !== mine) for (let i = 0; i < this.copies; i++) setTimeout(() => this.readers.has(r) && r(t), this.delay())
      },
      onText: (cb) => void this.readers.add((mine = cb)),
      close: () => void (mine && this.readers.delete(mine)),
    }
  }
}

const open: { leave?(): void; disconnect?(): void }[] = []
const keep = <T extends { leave?(): void; disconnect?(): void }>(x: T) => (open.push(x), x)
afterEach(() => open.splice(0).forEach((x) => (x.disconnect ? x.disconnect() : x.leave?.())))
const until = (f: () => unknown) => vi.waitFor(() => expect(f()).toBeTruthy(), { timeout: 5000, interval: 10 })
const intent = (n: number) => ({ k: 'event', e: n }) as Wire

describe('relay transport', () => {
  it('brings host and guests together, but not guests among themselves', async () => {
    const r = new Relays()
    const [h, a, b] = [true, false, false].map((host) => keep(relayTransport(r.board(), host)))
    const met: string[] = []
    h.onPeerJoin(() => met.push('h'))
    a.onPeerJoin(() => met.push('a'))
    b.onPeerJoin(() => met.push('b'))
    await until(() => met.length === 4)
    expect(met.sort()).toEqual(['a', 'b', 'h', 'h'])
  })

  it('delivers in order and once, large messages included, and unreadable for the relays', async () => {
    const r = new Relays()
    r.copies = 2
    r.delay = () => Math.random() * 40
    const h = keep(relayTransport(r.board(), true))
    const c = keep(relayTransport(r.board(), false))
    const got: unknown[] = []
    h.onMessage((m) => got.push((m as { e: unknown }).e))
    const big = 'geheim'.repeat(20_000)
    c.onPeerJoin((p) => {
      for (let i = 0; i < 10; i++) c.send(intent(i), p)
      c.send({ k: 'event', e: big }, p)
      c.send(intent(10), p)
    })
    await until(() => got.length >= 12)
    expect(got).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, big, 10])
    expect(r.log.join('')).not.toContain('geheim')
    expect(r.log.join('')).not.toContain('"k":')
  })

  it('names each connection alike at both ends, and differently for every pair', async () => {
    const r = new Relays()
    const h = keep(relayTransport(r.board(), true))
    const met: string[] = []
    h.onPeerJoin((p) => met.push(p))
    const guests = [0, 1].map(() => keep(relayTransport(r.board(), false)))
    const lines = await Promise.all(guests.map((g) => new Promise<string>((f) => g.onPeerJoin((p) => f(g.line!(p))))))
    await until(() => met.length === 2)
    // a proof of identity is signed over this name, so it is worth nothing on another connection
    expect(met.map((p) => h.line!(p)).sort()).toEqual([...lines].sort())
    expect(new Set(lines).size).toBe(2)
  })

  it('goes on after a lost message', async () => {
    const r = new Relays()
    const h = keep(relayTransport(r.board(), true))
    const c = keep(relayTransport(r.board(), false))
    const got: unknown[] = []
    h.onMessage((m) => got.push((m as { e: unknown }).e))
    let peer = ''
    c.onPeerJoin((p) => (peer = p))
    await until(() => peer)
    c.send(intent(1), peer)
    await until(() => got.length === 1)
    r.copies = 0
    c.send(intent(2), peer)
    await new Promise((f) => setTimeout(f, 50))
    r.copies = 1
    // more keeps coming, which must not put off going on
    for (let i = 3; i < 28; i++) {
      c.send(intent(i), peer)
      await new Promise((f) => setTimeout(f, 100))
    }
    await until(() => got.length === 26)
    expect(got.slice(0, 3)).toEqual([1, 3, 4])
  })
})

describe('detour', () => {
  const setup = () => {
    const hub = new MemoryHub()
    const relays = new Relays()
    const via = (direct: Transport, host: boolean) => withDetour(direct, () => relayTransport(relays.board(), host), host, 50)
    const pump = setInterval(() => hub.flush(), 5)
    keep({ leave: () => clearInterval(pump) })
    const state = createGameRoom('schafkopf', 'ABCD', 'anna', 'Anna')
    const host = (t: Transport) => keep(new HostSession(via(t, true), { me: 'anna', state, epoch: 'e' } as never))
    const guest = (t: Transport) => keep(new ClientSession(via(t, false), { me: 'bert', name: 'Bert', helloMs: 100 }))
    return { hub, relays, host, guest }
  }
  const online = (s: HostSession) => s.getSnapshot().view!.players.filter((p) => p.connected).length

  it('gets a guest into the room without any direct connection', async () => {
    const { hub, host, guest } = setup()
    const h = host(hub.join())
    const g = guest(new MemoryHub().join())
    await until(() => g.getSnapshot().status === 'connected')
    expect(g.getSnapshot().detour).toBe(true)
    expect(online(h as never)).toBe(2)
    g.leave()
    await until(() => online(h as never) === 1)
  })

  it('stays off the relays while the direct connection works, and takes over when it breaks', async () => {
    const { hub, relays, host, guest } = setup()
    const h = host(hub.join())
    const direct = hub.join()
    const g = guest(direct)
    await until(() => g.getSnapshot().status === 'connected')
    await new Promise((f) => setTimeout(f, 120))
    expect(g.getSnapshot().detour).toBe(false)
    expect(relays.log.length).toBe(1) // the host saying that it's there
    const hostPeer = [...hub.peers.keys()][0]
    hub.drop(direct.id)
    direct.left.emit(hostPeer)
    await until(() => g.getSnapshot().detour)
    expect(g.getSnapshot().status).toBe('connected')
    await until(() => online(h as never) === 2)
  })
})
