// Races over a bad network, measured: what each player gets to see and feel. For tests.
import { MemoryHub, type Line } from '../../net/memory'
import { ClientSession, HostSession, type Session } from '../../net/session'
import { createKartRoom } from './kart'
import type { Input } from './physics'
import { RaceRuntime } from './race'
import type { KartIntent, KartState, KartView } from './types'

export interface Report {
  /** Metres between where others are drawn and where they are: half of the time, 95 % of it. */
  off: [half: number, most: number]
  /** Frames per minute and kart in which somebody else visibly skips. */
  skips: number
  /** How often a player's own kart was moved by more than it can drive. */
  yanks: number
  /** Ms from the host's ruling to the moment the victim learns of a hit: half, and 95 %. Without those
   * ruled while one of the two was cut off: nothing gets through then, however good the code is. */
  hits: [half: number, most: number]
  /** Fast kB/s that the host and a client send. */
  up: [host: number, client: number]
  finished: number
}
const GAS: Input = { steer: 0, drift: false, gas: true, brake: false }
const at = (xs: number[], q: number) => (xs.length ? Math.round([...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] * 100) / 100 : 0)

/** `line` says how good the connection of device `i` is (0 = host) `s` seconds into the race. */
export function drive(clients: number, line: (i: number, s: number) => Line, secs = 50, laps = 3): Report {
  type S = Session<KartView, KartIntent>
  const hub = new MemoryHub(), w = { now: 1_000_000 }, ids: string[] = []
  let dice = 11
  const rng = () => (dice = (dice * 16807) % 2147483647) / 2147483647
  const join = () => {
    const t = hub.join()
    ids.push(t.id)
    return t
  }
  hub.now = w.now
  const host = new HostSession<KartState, KartView, KartIntent>(join(), { me: 'h', state: createKartRoom('ABCD', 'h', 'H'), epoch: '1', now: () => w.now, rng: () => 0.37, tickMs: 0 })
  const all: S[] = [host, ...Array.from({ length: clients }, (_, i) => new ClientSession<KartView, KartIntent>(join(), { me: `c${i + 1}`, name: `C${i + 1}`, helloMs: 0, now: () => w.now - 700 * (i + 1) }))]
  hub.flush()
  host.send({ type: 'settings', settings: { laps } })
  host.send({ type: 'start' })
  hub.flush()
  const start = host.room.race!.startAt
  hub.line = (id) => line(ids.indexOf(id), (w.now - start) / 1000)
  const ruled = new Map<string, (number | null)[]>(), hits: number[] = []
  const rs: RaceRuntime[] = all.map((s, i) => {
    // As on the page: the clock of a session is taken once, the race looks after it from there.
    const offset = s.getSnapshot().clockOffset
    const r = new RaceRuntime(s.getSnapshot().view!.race!, { rt: s.rt, isHost: s.isHost, me: i ? `c${i}` : 'h', level: 'normal', send: (x) => s.send(x), now: () => w.now - 700 * i + offset, rng })
    r.autopilot = true
    s.subscribe(() => { const v = s.getSnapshot().view; if (v?.race) r.setRace(v.race) })
    r.onHappening = (h) => {
      if (h.kind !== 'event' || h.e.t !== 'hit') return
      const key = `${h.e.r}`
      if (i === 0) {
        const cut = (a: number) => line(a, (w.now - start) / 1000).cut
        ruled.set(key, [...(ruled.get(key) ?? []), cut(0) || cut(rs.findIndex((x) => `${x.mine}` === key)) ? null : w.now])
      } else if (r.drivers.some((d) => `${d.racer}` === key)) {
        const at = ruled.get(key)?.shift()
        if (at) hits.push(w.now - at)
      }
    }
    return r
  })
  const off: number[] = []
  let skips = 0, yanks = 0, seen = 0
  const before = rs.map((r) => r.shown.map((s) => ({ ...s }))), step = rs.map((r) => r.shown.map(() => [0, 0]))
  for (; w.now < start + secs * 1000 && !host.room.race!.results; ) {
    w.now += 1000 / 60
    hub.now = w.now
    rs.forEach((r) => r.update(1 / 60, GAS))
    if (Math.round(w.now / 16) % 20 === 0) rs.forEach((r) => { const it = r.item(); if (it && it !== 'rolling') r.useItem(false) })
    hub.flush()
    if (w.now < start + 3000) continue
    rs.forEach((r, a) => {
      r.shown.forEach((s, i) => {
        const p = before[a][i], q = step[a][i], dx = s.x - p.x, dz = s.z - p.z, mine = i === r.mine
        const jolt = Math.hypot(dx - q[0], dz - q[1])
        if (w.now > start + 3100 && !s.hung && !p.hung) {
          if (mine) yanks += +(Math.hypot(dx, dz) > 2)
          else if (r.race.racers[i].bot === false) (seen += 1 / 3600), (skips += +(jolt > 0.6))
        }
        before[a][i] = { ...s }
        step[a][i] = [dx, dz]
      })
      if (Math.round(w.now) % 5 === 0) for (const b of rs) if (b !== r && b.finishedMs === null) off.push(Math.hypot(r.shown[b.mine].x - b.kart!.x, r.shown[b.mine].z - b.kart!.z))
    })
  }
  const kb = (i: number) => Math.round((hub.bytes.get(ids[i]) ?? 0) / 100 / ((w.now - start) / 1000 + 6)) / 10
  return { off: [at(off, 0.5), at(off, 0.95)], skips: Math.round((skips / seen) * 10) / 10, yanks, hits: [at(hits, 0.5), at(hits, 0.95)], up: [kb(0), kb(1)], finished: Object.keys(host.room.race!.finished).length }
}

export const LINES = {
  good: () => ({ ms: 12, jitter: 6, loss: 0.002 }),
  'busy wifi': () => ({ ms: 25, jitter: 60, loss: 0.05 }),
  mobile: () => ({ ms: 45, jitter: 80, loss: 0.08 }),
  'one player on a terrible line': (i) => (i === 1 ? { ms: 140, jitter: 200, loss: 0.25 } : { ms: 12, jitter: 6, loss: 0.002 }),
  'one player gone for 4 s, twice': (i, s) => ({ ms: 20, jitter: 15, loss: 0.01, cut: i === 1 && ((s > 12 && s < 16) || (s > 30 && s < 34)) }),
  'host drops out for 1.5 s, now and then': (i, s) => ({ ms: 20, jitter: 15, loss: 0.01, cut: i === 0 && s % 12 > 10.5 }),
} satisfies Record<string, (i: number, s: number) => Line>
