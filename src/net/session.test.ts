import { describe, expect, it } from 'vitest'
import { createRoom, MAX_PLAYERS } from '../game/imposter'
import type { RoomState } from '../game/types'
import { MemoryHub } from './memory'
import { ClientSession, HostSession } from './session'

function world(clients = 3) {
  const hub = new MemoryHub()
  let saved: RoomState | null = null
  let now = 10_000
  const host = new HostSession(hub.join(), {
    me: 'h',
    state: createRoom('MOTH', 'h', 'Host'),
    epoch: 'e1',
    now: () => now,
    rng: () => 0.5,
    save: (s) => (saved = s),
    tickMs: 0,
  })
  const cs = Array.from({ length: clients }, (_, i) => new ClientSession(hub.join(), { me: `c${i}`, name: `C${i}`, helloMs: 0, now: () => now - 2_000 }))
  hub.flush()
  return { hub, host, cs, saved: () => saved!, advance: (ms: number) => (now += ms) }
}

describe('sessions', () => {
  it('clients join and everyone sees the same player list', () => {
    const { host, cs } = world(3)
    expect(host.room.players.map((p) => p.id)).toEqual(['h', 'c0', 'c1', 'c2'])
    for (const c of cs) {
      const s = c.getSnapshot()
      expect(s.status).toBe('connected')
      expect(s.view!.players).toHaveLength(4)
      expect(s.view!.seq).toBe(host.room.seq)
    }
  })

  it('estimates the host clock offset', () => {
    const { cs } = world(1)
    expect(cs[0].getSnapshot().clockOffset).toBe(2_000)
  })

  it('sends each client only its own secret', () => {
    const { hub, host, cs } = world(3)
    host.send({ type: 'start' })
    hub.flush()
    const r = host.room.round!
    for (const c of cs) {
      const v = c.getSnapshot().view!.round!
      if (v.role === 'imposter') expect(v.word).toBeNull()
      else expect(v.word).toBe(r.word)
    }
  })

  it('routes client intents to the host', () => {
    const { hub, host, cs } = world(3)
    host.send({ type: 'start' })
    hub.flush()
    cs[0].send({ type: 'ready' })
    hub.flush()
    expect(host.room.round!.ready).toContain('c0')
    // a client cannot pretend to be the host
    cs[1].send({ type: 'skip' })
    hub.flush()
    expect(host.room.round!.phase).toBe('reveal')
  })

  it('marks a dropped phone offline and restores its seat and role on rejoin', () => {
    const { hub, host, cs } = world(3)
    host.send({ type: 'start' })
    hub.flush()
    const role = cs[1].getSnapshot().view!.round!.role
    hub.drop([...hub.peers.keys()][2]) // c1's transport dies (screen locked)
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c1')!.connected).toBe(false)

    const again = new ClientSession(hub.join(), { me: 'c1', name: 'C1', helloMs: 0 })
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c1')!.connected).toBe(true)
    expect(host.room.players).toHaveLength(4)
    expect(again.getSnapshot().view!.round!.role).toBe(role)
  })

  it('ignores stale views delivered out of order', () => {
    const { hub, host, cs } = world(1)
    const t = [...hub.peers.values()][1]
    const v = cs[0].getSnapshot().view!
    t.msgs.emit({ k: 'view', epoch: 'e1', view: { ...v, seq: v.seq - 1, players: [] }, hostNow: 0 }, 'peer1')
    expect(cs[0].getSnapshot().view!.players).toHaveLength(2)
    expect(host.room.players).toHaveLength(2)
  })

  it('a reloaded host resumes from the saved state and clients catch up', () => {
    const { hub, host, cs, saved } = world(3)
    host.send({ type: 'start' })
    hub.flush()
    const word = host.room.round!.word
    host.disconnect()
    hub.flush()
    expect(cs[0].getSnapshot().status).toBe('reconnecting')

    const resumed = new HostSession(hub.join(), { me: 'h', state: saved(), epoch: 'e1', tickMs: 0 })
    hub.flush()
    expect(resumed.room.round!.word).toBe(word)
    expect(resumed.room.players.every((p) => p.connected)).toBe(true)
    for (const c of cs) {
      expect(c.getSnapshot().status).toBe('connected')
      expect(c.getSnapshot().view!.seq).toBe(resumed.room.seq)
    }
  })

  it('turns away players when the room is full', () => {
    const { hub, cs } = world(MAX_PLAYERS - 1)
    expect(cs.every((c) => c.getSnapshot().status === 'connected')).toBe(true)
    const extra = new ClientSession(hub.join(), { me: 'x', name: 'X', helloMs: 0 })
    hub.flush()
    expect(extra.getSnapshot().status).toBe('full')
  })

  it('tells clients when the host closes the room', async () => {
    const { hub, host, cs } = world(2)
    host.leave()
    hub.flush()
    await new Promise((r) => setTimeout(r, 200))
    hub.flush()
    expect(cs.map((c) => c.getSnapshot().status)).toEqual(['closed', 'closed'])
  })

  it('a client reconnecting keeps its seat, leaving gives it up', async () => {
    const { hub, host, cs } = world(3)
    cs[0].disconnect()
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c0')).toMatchObject({ connected: false })
    cs[1].leave()
    hub.flush()
    await new Promise((r) => setTimeout(r, 200))
    hub.flush()
    expect(host.room.players.map((p) => p.id)).toEqual(['h', 'c0', 'c2']) // left in the lobby: removed
  })

  it('takes a client back that never noticed it was given up on', () => {
    const { hub, host, cs } = world(2)
    const [h, c] = [...hub.peers.values()]
    host.send({ type: 'start' })
    hub.flush()
    // The phone hangs, the host's side times out; the phone still believes it's connected.
    h.left.emit(c.id)
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c0')!.connected).toBe(false)
    expect(cs[0].getSnapshot().status).toBe('connected')
    // The first thing it sends brings it back, and isn't lost.
    cs[0].send({ type: 'ready' })
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c0')!.connected).toBe(true)
    expect(host.room.round!.ready).toContain('c0')
    // It also comes back when it only shows a sign of life.
    h.left.emit(c.id)
    h.joined.emit(c.id)
    hub.flush()
    expect(host.room.players.find((p) => p.id === 'c0')!.connected).toBe(true)
  })

  it('guests still hear each other directly after one of them briefly took the other for gone', () => {
    const { hub, cs: [a, b] } = world(2)
    const [, at, bt] = [...hub.peers.values()]
    const heard: string[] = []
    b.rt.onNear((_, from) => heard.push(from))
    // Only a sees b vanish and return; b notices nothing and has no reason to say hello again.
    at.left.emit(bt.id)
    at.joined.emit(bt.id)
    hub.flush()
    a.rt.near(new Uint8Array([1]))
    hub.flush()
    expect(heard).toEqual(['c0'])
  })

  it('runs timers on the host and pushes the phase change', () => {
    const { hub, host, cs, advance } = world(3)
    host.send({ type: 'start' })
    host.send({ type: 'skip' })
    hub.flush()
    expect(cs[0].getSnapshot().view!.round!.phase).toBe('discuss')
    advance(181_000)
    host.tick()
    hub.flush()
    expect(cs[0].getSnapshot().view!.round!.phase).toBe('vote')
  })
})
