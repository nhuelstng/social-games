import { describe, expect, it } from 'vitest'
import { VEHICLES } from './catalog'
import { MAPS, type MapId, trackOf } from './maps'
import { DT, gridKart, type Input, type Kart, type Moment, step } from './physics'
import { bite, crest, type Special } from './special'

const GAS: Input = { steer: 0, drift: false, gas: true, brake: false }
/** Puts a kart on the road `before` metres ahead of a point and drives it for some seconds, held in its lane. */
function ride(id: MapId, at: number, before: number, lat: number, { v = 26, secs = 3, ms = 0, input = GAS, lane = true, star = 0 } = {}) {
  const track = trackOf(id), s = at * track.len - before, p = track.spotAt(s, lat)
  const k: Kart = { ...gridKart(track, 0), x: p.x, y: p.y, z: p.z, s: track.wrapS(s), lat, dir: Math.atan2(p.tx, p.tz), v, lap: 1, star }
  const seen: Moment[] = [], path: { s: number; lat: number; y: number; v: number; sunk: number }[] = []
  for (let t = 0; t < secs; t += DT) {
    const here = track.spotAt(k.s + 8, lat), steer = lane ? Math.max(-1, Math.min(1, 2 * Math.atan2(Math.sin(k.dir - Math.atan2(here.x - k.x, here.z - k.z)), Math.cos(k.dir - Math.atan2(here.x - k.x, here.z - k.z))))) : input.steer
    seen.push(...step(k, { ...input, steer }, { track, stats: VEHICLES[0].stats, flowers: 0, ms: ms + t * 1000 }))
    path.push({ s: track.gapS(at * track.len, k.s), lat: k.lat, y: k.y - track.spotAt(k.s).y, v: k.v, sunk: k.sunk })
  }
  return { k, seen, path, track, gone: path.at(-1)!.s }
}
const special = <K extends Special['kind']>(id: MapId, kind: K) => trackOf(id).def.special as Extract<Special, { kind: K }>

describe('what makes each course special', () => {
  it('is different everywhere', () => {
    expect(new Set(MAPS.map((m) => m.special.kind)).size).toBe(MAPS.length)
  })
  it('Almabtrieb: haystacks throw you up, the lane between them does not', () => {
    const x = special('alm', 'hay')
    const hit = ride('alm', x.at, 25, x.lats[0]), miss = ride('alm', x.at, 25, 0)
    expect(hit.seen).toContain('bounce')
    expect(Math.max(...hit.path.map((p) => p.y))).toBeGreaterThan(1.8)
    expect(miss.seen).not.toContain('bounce')
  })
  it('Rauhnacht: on ice the kart turns less but the bells ring sooner', () => {
    const x = special('rauhnacht', 'ice'), input = { ...GAS, steer: 1, drift: true }
    const bell = (at: number) => ride('rauhnacht', at, 0, -6, { input, lane: false, secs: 0.5 }).seen.includes('bell1')
    expect(bell(x.from + 0.002)).toBe(true)
    expect(bell(0.02)).toBe(false)
    const turned = (at: number) => {
      const { k, track } = ride('rauhnacht', at, 0, 0, { input: { ...GAS, steer: 1 }, lane: false, secs: 0.4 }), p = track.at(at)
      return Math.abs(k.dir - Math.atan2(p.tx, p.tz))
    }
    expect(turned(x.from + 0.002)).toBeLessThan(turned(0.02) * 0.6)
  })
  it('München: the stream pushes to the right, and the wave gives a push forward', () => {
    const x = special('muenchen', 'stream'), dry = ride('muenchen', x.at, 1, -4, { lane: false, secs: 0.5, ms: 1970 })
    expect(crest(1970)).toBeGreaterThan(3)
    expect(dry.seen).not.toContain('surf')
    const wet = dry.path.at(-1)!.lat
    expect(wet).toBeGreaterThan(-3)
    expect(ride('muenchen', x.at, 1, crest(1970), { secs: 0.6, ms: 1970 }).seen).toContain('surf')
  })
  it('Wiesn: the disc is quicker on the side that turns your way', () => {
    const x = special('wiesn', 'disc'), right = ride('wiesn', x.at, 20, 4.6, { secs: 1.6 }), left = ride('wiesn', x.at, 20, -4.6, { secs: 1.6 })
    expect(right.seen).toContain('disc')
    expect(left.seen).not.toContain('disc')
    expect(right.gone).toBeGreaterThan(left.gone + 5)
  })
  it('Garmisch: only a good jump lands beyond the line', () => {
    const { ramps, special: _ } = trackOf('garmisch').def, r = ramps[0]
    expect(ride('garmisch', r.at, 20, 0, { v: 31, secs: 4 }).seen).toContain('telemark')
    expect(ride('garmisch', r.at, 1, 0, { v: 9, secs: 4 }).seen).not.toContain('telemark')
  })
  it('Luja sog i: a jump lasts twice as long up there', () => {
    const { ramps, special: x } = trackOf('himmel').def, high = ramps[2], low = ramps[0]
    expect(x.kind).toBe('float')
    const time = (at: number) => ride('himmel', at, 10, 0, { v: 28, secs: 4 }).path.filter((p) => p.y > 0.05).length * DT
    expect(time(high.at)).toBeGreaterThan(time(low.at) * 1.6)
  })
  it('Kasladen: only the holes let you through, and nobody is stuck for long', () => {
    for (const w of special('kasladen', 'cheese').walls) {
      for (const h of w.holes) expect(ride('kasladen', w.at, 12, h.lat, { secs: 0.7 }).seen, `hole at ${h.lat}`).not.toContain('cheese')
      for (const lat of [-7.5, -1, 0.5, 7.5]) {
        const inHole = w.holes.some((h) => Math.abs(h.lat - lat) < h.r - 0.9)
        const r = ride('kasladen', w.at, 12, lat, { lane: false, secs: 4 })
        if (!inHole) expect(r.seen, `rind at ${lat}`).toContain('cheese')
        // Hands off the wheel: the cheese slides you to a hole by itself.
        expect(r.gone, `from ${lat}`).toBeGreaterThan(1)
      }
      expect(ride('kasladen', w.at, 12, 7.5, { secs: 0.7, star: 5 }).gone, 'Edelweiß goes through anything').toBeGreaterThan(2)
    }
  })
  it('Sudhaus: the planks hold, next to them you go for a swim and are fished out in front of one', () => {
    const x = special('sudhaus', 'vat')
    for (const p of x.planks) {
      const dry = ride('sudhaus', x.at, 15, p.lat, { secs: 2.2 })
      expect(dry.seen).not.toContain('splash')
      expect(dry.gone).toBeGreaterThan(x.len)
    }
    const wet = ride('sudhaus', x.at, 15, 0, { lane: false, secs: 2.4 })
    expect(wet.seen).toEqual(expect.arrayContaining(['splash', 'fished']))
    expect(Math.min(...wet.path.map((p) => p.y))).toBeLessThan(-1.2)
    expect(wet.gone).toBeLessThan(x.len / 2)
    expect(x.planks.some((p) => Math.abs(p.lat - wet.k.lat) < p.w / 2)).toBe(true)
    expect(wet.k).toMatchObject({ lap: 1, air: false, sunk: 0 })
  })
  it('Christkindlesmarkt: one mouth is always open, a shut one spins you', () => {
    const x = special('christkindl', 'jaws')
    for (let ms = 0; ms < x.every * 1000; ms += 50) expect(x.lats.filter((_, i) => bite(x, i, ms) >= x.shut).length, `at ${ms} ms`).toBeGreaterThanOrEqual(1)
    x.lats.forEach((lat, i) => {
      // Arrive in the middle of a bite, and just after it.
      const start = (part: number) => ((((part - i / x.lats.length) % 1) + 1) % 1) * x.every * 1000 + x.every * 1000 - (10 / 26) * 1000
      expect(ride('christkindl', x.at, 10, lat, { secs: 0.6, ms: start(x.shut / 2) }).seen).toContain('crunch')
      expect(ride('christkindl', x.at, 10, lat, { secs: 0.6, ms: start((1 + x.shut) / 2) }).seen).not.toContain('crunch')
    })
  })
  it('Bräustüberl: the fist throws up whoever is on the ground, once', () => {
    const x = special('stueberl', 'fist'), mid = (x.from + x.to) / 2
    const r = ride('stueberl', mid, 14, 0, { secs: 1.5, ms: x.every * 1000 - 500 })
    expect(r.seen.filter((m) => m === 'thump')).toHaveLength(1)
    expect(Math.max(...r.path.map((p) => p.y))).toBeGreaterThan(1.5)
    expect(ride('stueberl', mid, 14, 0, { secs: 0.9, ms: 200 }).seen).not.toContain('thump')
  })
})
