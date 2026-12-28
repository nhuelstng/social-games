// Attacks that once worked, or would without identity.ts and the checks in session.ts. The attacker is a
// guest with a page of their own making: they know the room code and send whatever they like.
import { describe, expect, it, vi } from 'vitest'
import { createGameRoom, GAME_IDS, reduceAny, viewAny } from '../game/registry'
import type { Sample } from '../game/party/party.test'
import type { PlayerView } from '../game/types'
import { type Identity, MARK_LENGTH, newIdentity, type Trust, withIdentity } from './identity'
import { MemoryHub, type MemoryTransport } from './memory'
import { ClientSession, HostSession, type Door } from './session'
import type { Transport, Wire } from './transport'
import { fingerprints } from './trystero'

/** Every pair has a line of its own, as with WebRTC. */
const lined = (t: MemoryTransport): Transport => Object.assign(t, { line: (peer: string) => [t.id, peer].sort().join('|') })

async function world(n: number, game = 'imposter') {
  const hub = new MemoryHub(), code = 'ABCD'
  const settle = async () => {
    // Signing and checking takes a moment; the wire of the hub waits for us.
    for (let i = 0; i < 12; i++) hub.flush(), await new Promise((r) => setTimeout(r, 8))
  }
  let saved: { state: unknown; door: Door } | null = null
  const key = newIdentity()
  const host = new HostSession(withIdentity(lined(hub.join()), { me: key, code, host: true }), {
    me: key.id, state: createGameRoom(game, code, key.id, 'Host') as never, epoch: 'e', tickMs: 0, save: (state, _e, door) => (saved = { state, door }),
  })
  const guest = (name: string, me: Identity = newIdentity(), trust: Trust = { host: null }) =>
    Object.assign(new ClientSession(withIdentity(lined(hub.join()), { me, code, host: false, trust }), { me: me.id, name, helloMs: 0 }), { key: me, trust })
  const guests = []
  await settle()
  // One after the other: checking who knocked first may take longer, so together they'd sit down in any order.
  for (let i = 0; i < n; i++) guests.push(guest(`G${i}`)), await settle()
  /** Somebody with a bare connection. */
  const evil = () => {
    const t = lined(hub.join()) as MemoryTransport, got: { m: Wire; from: string }[] = []
    t.onMessage((m, from) => got.push({ m, from }))
    return { t, got, send: (m: unknown, to?: string) => t.send(m as Wire, to) }
  }
  const names = () => (host.room as { players: { name: string }[] }).players.map((p) => p.name)
  return { hub, host, key, guests, guest, evil, settle, names, code, saved: () => saved! }
}
const view = (s: { getSnapshot(): { view: unknown } }) => s.getSnapshot().view as PlayerView

describe('a hostile guest', () => {
  it('cannot sit down in somebody else’s seat', async () => {
    const w = await world(3)
    w.host.send({ type: 'start' })
    await w.settle()
    expect(view(w.guests[0]).round).toBeTruthy()
    const e = w.evil()
    await w.settle()
    const victim = w.guests[0].key.id
    e.send({ k: 'hello', pid: victim, name: 'x' })
    e.send({ k: 'hello', pid: victim, name: 'x', sig: 'ab'.repeat(64) })
    // The victim's own proof, made for another line: the attacker is a guest too, and hears it.
    const proof = e.got.map((x) => x.m).find((m) => m.k === 'hello' && m.pid === victim)
    if (proof) e.send(proof)
    e.send({ k: 'intent', intent: { type: 'leave' } })
    await w.settle()
    expect(e.got.filter((x) => x.m.k === 'view')).toEqual([])
    expect(w.names()).toEqual(['Host', 'G0', 'G1', 'G2'])
  })

  it('cannot pass on a proof that was made for them', async () => {
    const w = await world(1)
    const e = w.evil()
    await w.settle()
    const late = w.guest('Late')
    await w.settle()
    const proof = e.got.map((x) => x.m).find((m) => m.k === 'hello' && m.pid === late.key.id) as Wire & { sig: string }
    expect(proof.sig).toMatch(/^[0-9a-f]{128}$/)
    e.send(proof)
    await w.settle()
    expect(e.got.some((x) => x.m.k === 'view')).toBe(false)
  })

  it('cannot play the host, lock anybody out, or hear what others do', async () => {
    const w = await world(2)
    const [a, b] = w.guests, e = w.evil()
    await w.settle()
    const theirs = e.got.map((x) => x.m).find((m) => m.k === 'host')!
    const fake = { k: 'view', epoch: 'zz', hostNow: 0, view: { ...view(a), seq: 999, players: [] } }
    for (const m of [theirs, { k: 'host', pid: newIdentity().id, sig: 'cd'.repeat(64) }, fake, { k: 'deny', reason: 'full' }, { k: 'closed' }, { k: 'event', e: 1 }]) e.send(m)
    await w.settle()
    expect(a.getSnapshot()).toMatchObject({ status: 'connected' })
    expect(view(a).players).toHaveLength(3)
    e.got.length = 0
    b.send({ type: 'rename', name: 'B' })
    await w.settle()
    expect(w.names()).toContain('B')
    expect(e.got.filter((x) => x.m.k === 'intent')).toEqual([])
  })

  it('with a key of their own still isn’t the host somebody met before, or the one in the invite', async () => {
    const w = await world(1)
    const evil = newIdentity()
    // First at the door: a second "host" in the same room.
    const hub = new MemoryHub()
    const fake = (code: string) => new HostSession(withIdentity(lined(hub.join()), { me: evil, code, host: true }), { me: evil.id, state: createGameRoom('imposter', code, evil.id, 'Evil') as never, epoch: 'x', tickMs: 0 })
    fake('ABCD')
    const invited = newIdentity()
    const s = new ClientSession(withIdentity(lined(hub.join()), { me: invited, code: 'ABCD', host: false, trust: { host: w.key.id.slice(0, MARK_LENGTH) } }), { me: invited.id, name: 'I', helloMs: 0 })
    for (let i = 0; i < 12; i++) hub.flush(), await new Promise((r) => setTimeout(r, 8))
    expect(s.getSnapshot().view).toBeNull()
    expect(w.guests[0].trust.host).toBe(w.key.id)
    // With the right link everything works, and the whole id is remembered.
    const trust: Trust = { host: w.key.id.slice(0, MARK_LENGTH), found: vi.fn() }
    const ok = w.guest('Ok', newIdentity(), trust)
    await w.settle()
    expect(view(ok).players).toHaveLength(3)
    expect(trust.found).toHaveBeenCalledWith(w.key.id)
  })

  it.each(GAME_IDS)('cannot break a room of %s with a message nobody knows', async (game) => {
    const w = await world(1, game)
    const send = (intent: unknown) => (w.guests[0] as unknown as { t: Transport }).t.send({ k: 'intent', intent } as Wire)
    for (const i of [{ type: 'whatever' }, {}, null, 7, { type: null }, { type: 'constructor' }, { type: 'rename', name: { a: 1 } }, { type: 'join' }, { type: 'vote' }, { type: 'bid', bid: null }]) send(i)
    await w.settle()
    expect(w.host.room).toMatchObject({ code: 'ABCD', hostId: w.key.id })
    expect((w.saved().state as { players: unknown[] }).players).toHaveLength(2)
    w.host.tick()
  })

  it('cannot come back once removed, until the host says so', async () => {
    const w = await world(3)
    const out = w.guests[2]
    w.host.send({ type: 'kick', target: out.key.id })
    await w.settle()
    expect(out.getSnapshot().status).toBe('removed')
    const seq = view(out).seq
    const again = w.guest('Again', out.key)
    w.host.send({ type: 'rename', name: 'Boss' })
    await w.settle()
    expect(view(out).seq).toBe(seq)
    expect(again.getSnapshot()).toMatchObject({ status: 'removed', view: null })
    expect(w.saved().door.removed).toEqual([out.key.id])
    w.host.setDoor({ removed: [] })
    const third = w.guest('Third', out.key)
    await w.settle()
    expect(third.getSnapshot().status).toBe('connected')
  })

  it('cannot get into a locked room, but its own people can come back', async () => {
    const w = await world(2)
    w.host.setDoor({ locked: true })
    const stranger = w.guest('Stranger')
    const back = w.guest('G0', w.guests[0].key)
    await w.settle()
    expect(stranger.getSnapshot()).toMatchObject({ status: 'locked', view: null })
    expect(back.getSnapshot().status).toBe('connected')
    expect(w.names()).toEqual(['Host', 'G0', 'G1'])
  })

  it('who was cleared away while offline may come back', async () => {
    const w = await world(2)
    const { key } = w.guests[1]
    w.guests[1].disconnect()
    await w.settle()
    w.host.send({ type: 'kick', target: key.id })
    const back = w.guest('G1', key)
    await w.settle()
    expect(back.getSnapshot().status).toBe('connected')
  })

  it('is one person per connection, with an id of the usual size', async () => {
    const hub = new MemoryHub()
    const host = new HostSession(hub.join(), { me: 'h', state: createGameRoom('imposter', 'ABCD', 'h', 'Host') as never, epoch: 'e', tickMs: 0 })
    const t = hub.join()
    hub.flush()
    for (const pid of ['__proto__', 'x'.repeat(5000), '', 'a#1', 7, null]) t.send({ k: 'hello', pid, name: 'x' } as never)
    hub.flush()
    expect((host.room as { players: unknown[] }).players).toHaveLength(1)
    const w = await world(0), e = w.evil(), key = newIdentity()
    // A page that signs properly, but wants two seats.
    const honest = withIdentity(e.t, { me: key, code: w.code, host: false })
    await w.settle()
    honest.send({ k: 'hello', pid: key.id, name: 'One' })
    await w.settle()
    honest.send({ k: 'hello', pid: newIdentity().id, name: 'Two' })
    await w.settle()
    expect(w.names()).toEqual(['Host', 'One'])
  })

  it('who floods the host is not listened to for a while', () => {
    const hub = new MemoryHub()
    const host = new HostSession(hub.join(), { me: 'h', state: createGameRoom('imposter', 'ABCD', 'h', 'Host') as never, epoch: 'e', tickMs: 0 })
    const t = hub.join()
    hub.flush()
    t.send({ k: 'hello', pid: 'g', name: 'g' })
    for (let i = 0; i < 3000; i++) t.send({ k: 'intent', intent: { type: 'rename', name: `n${i}` } as never })
    hub.flush()
    expect((host.room as { seq: number }).seq).toBeLessThan(1000)
  })
})

it('names a WebRTC line by both certificates, the same from both ends', () => {
  const a = 'v=0\r\na=fingerprint:sha-256 AA:BB\r\nm=x\r\na=fingerprint:sha-256 AA:BB\r\n', b = 'v=0\r\na=fingerprint:sha-256 cc:dd\r\n'
  expect(fingerprints(a, b)).toBe('sha-256 aa:bb|sha-256 cc:dd')
  expect(fingerprints(b, a)).toBe(fingerprints(a, b))
  expect(fingerprints(a, '')).toBe('')
})

const samples = import.meta.glob<{ sample: Sample }>('../game/*/sample.ts', { eager: true })
const MARK = 'SENTINEL'
const JUNK: unknown[] = [null, -1, 1e308, 0.5, '__proto__', 'constructor', [MARK], { [MARK]: 1 }, true, MARK.repeat(3000), [[{ a: MARK }]]]
/** Where in the state something of the guest's own making ended up, unless it's a short text. */
const strays = (o: unknown, at = ''): string[] =>
  o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => [...(k.includes(MARK) ? [`${at}.{key}`] : []), ...strays(v, `${at}.${k}`)]) : typeof o === 'string' && o.includes(MARK) && o.length > 400 ? [at] : []

it.each(GAME_IDS)('nothing a guest makes up gets into the state of %s', (game) => {
  let seed = 7, now = 1e6
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  const env = () => ({ now, rng }), sample = samples[`../game/${game}/sample.ts`]?.sample
  let s = createGameRoom(game, 'ABCD', 'p0', 'P0') as ReturnType<typeof createGameRoom>
  const act = (by: string, intent: unknown) => {
    s = reduceAny(s, { type: 'intent', by, intent: JSON.parse(JSON.stringify(intent)) }, env())
    for (const p of s.players) viewAny(s, p.id)
  }
  for (let i = 1; i < 5; i++) act(`p${i}`, { type: 'join', name: `P${i}` })
  const types = ['settings', 'ready', 'vote', 'guess', 'knock', 'bid', 'play', 'kontra', 're', 'seat', 'unseat', 'pick', 'finish', 'rename', 'next', 'report', 'autoplay']
  const spoil = (o: Record<string, unknown>) => {
    const keys = Object.keys(o).filter((k) => k !== 'type')
    const k = keys.length && rng() < 0.8 ? pick(keys) : pick(['name', 'n', 'id', 'at', 'text', 'x', 'target', 'extra', 'bid', 'pick', 'seat', 'on', 'ms', 'racer', 'outcome'])
    if (o[k] && typeof o[k] === 'object' && rng() < 0.6) spoil(o[k] as Record<string, unknown>)
    else o[k] = pick(JUNK)
  }
  for (let step = 0; step < 700; step++) {
    now += rng() * 900
    if (step % 7 === 0) act('p0', { type: 'start' })
    const by = pick(s.players).id, v = viewAny(s, by) as { bidOptions?: unknown[]; legal?: string[] }
    let good = (sample?.(v as never, rng) ?? { type: pick(types) }) as Record<string, unknown>
    if (game === 'schafkopf' && rng() < 0.6) good = v.bidOptions?.length ? { type: 'bid', bid: { contract: v.bidOptions[0] } } : v.legal?.length ? { type: 'play', card: v.legal[0] } : good
    if (by !== 'p0') {
      const bad = structuredClone(good)
      spoil(bad)
      act(by, bad)
    }
    if (step % 2) act(by, good)
    s = reduceAny(s, { type: 'tick' }, env())
    expect(strays(s), 'made up by a guest').toEqual([])
  }
  expect(s.players.length).toBeGreaterThan(0)
})
