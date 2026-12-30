import { describe, expect, it } from 'vitest'
import { VEHICLES } from './catalog'
import { MAPS, type MapId, trackOf } from './maps'
import { bump, draft, DT, gridKart, type Input, type Kart, type Moment, SAFE_S, step } from './physics'
import { FALL_S, LIFT_S } from './fall'
import { FENCE } from './track'
import { AWASH, barGap, bite, chaseAt, drowned, GAP, lanesOf, level, pieces, sheltered, SNOW, strikeIn, blow, boatAt, crest, depth, fuse, gateUp, jam, JAM, lane as rescueLane, longish, MOUTH, passable, plateAt, pressAt, rollers, type Special, swingAt, trainAt } from './special'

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
const any = <K extends Special['kind']>(id: MapId, kind: K) => trackOf(id).def.specials.find((x) => x.kind === kind) as Extract<Special, { kind: K }>
const special = <K extends Special['kind']>(id: MapId, kind: K) => trackOf(id).def.specials[0] as Extract<Special, { kind: K }>

/** The first moment for which `is` holds. */
const when = (is: (ms: number) => boolean) => {
  for (let ms = 0; ms < 60_000; ms += 20) if (is(ms)) return ms
  throw new Error('never happens')
}
describe('what makes each course special', () => {
  it('is different everywhere', () => {
    expect(new Set(MAPS.map((m) => m.specials[0].kind)).size).toBe(MAPS.length)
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
    const { ramps } = trackOf('garmisch').def, r = ramps[0]
    expect(ride('garmisch', r.at, 20, 0, { v: 31, secs: 4 }).seen).toContain('telemark')
    expect(ride('garmisch', r.at, 1, 0, { v: 9, secs: 4 }).seen).not.toContain('telemark')
  })
  it('Luja sog i: a jump lasts twice as long up there', () => {
    const { ramps, specials: [x] } = trackOf('himmel').def, high = ramps[2], low = ramps[0]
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
    const wet = ride('sudhaus', x.at, 15, 0, { lane: false, secs: 3 })
    expect(wet.seen).toEqual(expect.arrayContaining(['splash', 'back']))
    expect(Math.min(...wet.path.map((p) => p.y))).toBeLessThan(-1.2)
    expect(wet.gone).toBeLessThan(x.len / 2)
    expect(x.planks.some((p) => Math.abs(p.lat - wet.k.lat) < p.w / 2)).toBe(true)
    expect(wet.k).toMatchObject({ lap: 1, sunk: 0 })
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
  it('Stau am Brenner: the cars stand in your way until the lane down the middle opens', () => {
    const x = special('brenner', 'jam'), track = trackOf('brenner'), row = 3, shut = x.every * 200, open = x.every * 700
    expect(rescueLane(x, row, shut)).toBe(0)
    expect(rescueLane(x, row, open)).toBe(1)
    const at = x.from + (row * JAM.row) / track.len, car = (ms: number) => jam(track, x, ms)[row * 2 + 1].lat
    expect(car(open) - car(shut)).toBeGreaterThan(3)
    const bumper = ride('brenner', at, 6, car(shut), { secs: 1, ms: shut }), alley = ride('brenner', at, 6, 0, { secs: 1, ms: open })
    expect(bumper.seen).toContain('honk')
    expect(alley.seen).not.toContain('honk')
    expect(alley.gone).toBeGreaterThan(bumper.gone + 8)
  })
  it('Stau am Brenner: one toll gate is always up, a shut one costs speed', () => {
    const x = any('brenner', 'toll'), at = (ms: number) => x.lats.map((_, i) => gateUp(x, i, ms))
    for (let ms = 0; ms < 8000; ms += 50) expect(at(ms)).toContain(true)
    const ms = Array.from({ length: 80 }, (_, i) => i * 50).find((t) => !gateUp(x, 1, t) && !gateUp(x, 1, t + 400))!
    const i = [0, 2].find((q) => gateUp(x, q, ms) && gateUp(x, q, ms + 300))!
    expect(ride('brenner', x.at, 3, 0, { secs: 0.4, ms }).seen).toContain('barrier')
    expect(ride('brenner', x.at, 3, x.lats[i], { secs: 0.3, ms }).seen).not.toContain('barrier')
  })
  it('Stau am Brenner: the rock shuts one lane, and whoever waits in front of it flies when it goes up', () => {
    const x = any('brenner', 'blast'), blow = x.every * x.shut * 1000
    expect(fuse(x, blow - 1000)).toMatchObject({ shut: true })
    expect(fuse(x, blow - 1000).secs).toBeCloseTo(1)
    const wait = ride('brenner', x.at, 8, x.lat, { secs: 2, ms: blow - 1000 })
    expect(wait.seen).toContain('rock')
    expect(wait.seen).toContain('blast')
    expect(wait.gone).toBeGreaterThan(5)
    expect(ride('brenner', x.at, 8, x.lat, { secs: 0.8, ms: blow + 100 }).seen).not.toContain('rock')
    // Bots know: with the fuse still long they take the other tunnel.
    const track = trackOf('brenner'), f = track.def.forks!.find((q) => q.from < x.at && q.to > x.at)!, k = { ...gridKart(track, 0), s: f.from * track.len - 20, v: 28 }
    expect(passable(track, f, k, 0)).toBe(false)
    expect(passable(track, f, k, blow + 100)).toBe(true)
  })
  it('Neuschwanstein: the swans carry you, the water beside them does not', () => {
    const x = special('schloss', 'ferry'), b = x.boats[1], ms = b.every * 250 - 700
    expect(ride('schloss', x.at, 2, boatAt(b, ms + 500), { secs: 1.2, ms }).seen).not.toContain('fall')
    const between = (boatAt(x.boats[0], ms) + boatAt(b, ms)) / 2
    const swim = ride('schloss', x.at, 2, between, { secs: FALL_S + LIFT_S + 1, ms })
    expect(swim.seen).toEqual(expect.arrayContaining(['fall', 'splash', 'back']))
    expect(swim.path.some((p) => p.s < 0 && p.sunk === 0)).toBe(true)
  })
  it('Salzbergwerk: the slide is faster than your wheels and leads you back to the middle', () => {
    const x = special('salz', 'slide'), top = ride('salz', x.from, 3, 4, { secs: 2 }), road = ride('salz', 0.03, 3, 4, { secs: 2 })
    expect(top.seen).toContain('slide')
    expect(top.gone).toBeGreaterThan(road.gone + 6)
    const loose = ride('salz', (x.from + x.to) / 2, 0, 5, { lane: false, secs: 0.5 }).path
    expect(Math.abs(loose.at(-1)!.lat)).toBeLessThan(7)
  })
  it('Stammstrecke: the train knocks you off its track, waits at the platform, and is gone for a while', () => {
    const track = trackOf('stamm')
    for (const x of track.def.specials) {
      if (x.kind !== 'train') continue
      const len = (x.to - x.from) * track.len, ms = ((len * 0.25) / x.v) * 1000, at = x.to - (len * 0.25) / track.len
      expect(trainAt(track, x, ms)).toMatchObject({ stands: false })
      expect(trainAt(track, x, ((len * 0.5) / x.v + x.wait / 2) * 1000)).toMatchObject({ stands: true })
      expect(trainAt(track, x, x.every * 999)).toBeNull()
      const hit = ride('stamm', at, 12, x.lat, { secs: 0.7, ms })
      expect(hit.seen).toContain('train')
      expect(Math.abs(hit.k.lat)).toBeLessThan(Math.abs(x.lat))
      expect(ride('stamm', at, 12, -x.lat, { secs: 0.7, ms }).seen).not.toContain('train')
      expect(ride('stamm', at, 12, x.lat, { secs: 0.7, ms, star: 4 }).seen).not.toContain('train')
    }
  })
})

describe('the complex courses', () => {
  it('Maggus Dungeon: a skewer sears whoever it sweeps over, and there is always a moment to get past', () => {
    const [b] = special('dungeon', 'bars').posts, every = Math.abs(b.every) * 1000, runs = (lat: number) => Array.from({ length: 24 }, (_, i) => ride('dungeon', b.at, 10, lat, { secs: 0.75, ms: (i / 24) * every }).seen.includes('seared'))
    expect(barGap(b, 0, 0, 0)).toBe(0)
    expect(barGap(b, 3, 0, 0)).toBeCloseTo(0)
    expect(barGap(b, 0, 3, every / 4)).toBeCloseTo(0)
    for (const lat of [-5, 5]) {
      expect(runs(lat)).toContain(true)
      expect(runs(lat)).toContain(false)
    }
    // Hugging the edge of the road, out of its reach.
    expect(runs(7.9)).not.toContain(true)
  })
  it('Maggus Dungeon: one lane is always free of the rubber stamps, and the others hurt', () => {
    for (const x of trackOf('dungeon').def.specials) {
      if (x.kind !== 'press') continue
      const free = (ms: number) => x.lats.map((_, i) => pressAt(x, i, ms) >= x.down)
      for (let ms = 0; ms < x.every * 1000; ms += 40) expect(free(ms)).toContain(true)
      // Under it as it lands, in front of it when it is down, and past it once it is up.
      const at = (u: number) => u * x.every * 1000 + x.every * 1000 - 380
      expect(ride('dungeon', x.at, 10, x.lats[0], { secs: 0.6, ms: at(0.01) }).seen).toContain('stamped')
      expect(ride('dungeon', x.at, 10, x.lats[0], { secs: 0.6, ms: at(x.down * 0.6) }).seen).toContain('fence')
      const clear = ride('dungeon', x.at, 10, x.lats[0], { secs: 0.6, ms: at((1 + x.down) / 2) })
      expect(clear.seen).not.toContain('stamped')
      expect(clear.gone).toBeGreaterThan(4)
    }
  })
  it.each(['dungeon', 'flipper'] as const)('%s: every row of plates keeps two of three up, and one lane carries you all the way', (id) => {
    const x = any(id, 'plates')
    for (let ms = 0; ms < x.every * 1000; ms += 100) {
      for (let row = 0; row < x.len / x.row; row++) expect(x.cols.filter((_, c) => plateAt(x, row, c, ms) >= x.gone).length).toBeGreaterThanOrEqual(2)
      const over = x.cols.map((lat) => ride(id, x.at, 8, lat, { secs: 2.1, ms }))
      expect(over.some((r) => !r.seen.includes('fall') && r.gone > x.len), `at ${ms} ms`).toBe(true)
    }
    const all = x.cols.flatMap((lat) => [0, 1, 2, 3].map((q) => ride(id, x.at, 8, lat, { secs: 2.1, ms: q * x.every * 250 }).seen.includes('fall')))
    expect(all).toContain(true)
  })
  it('Wirtshausflipper: bumpers throw you off to the side you came from, and nobody gets stuck on one', () => {
    const x = special('flipper', 'bumpers')
    for (const b of x.spots) for (const off of [-1.4, 0, 1.4]) {
      const r = ride('flipper', b.at, 14, b.lat + off, { secs: 3 })
      expect(r.seen, `${b.at}`).toContain('bumper')
      expect(r.gone, `${b.at} from ${off}`).toBeGreaterThan(6)
    }
  })
  it('Zehn Minuten: take-off carries you over the first crossing', () => {
    const track = trackOf('flughafen'), x = special('flughafen', 'launch'), p = x.spots[1]
    const r = ride('flughafen', p.at, 20, p.lat, { secs: 3 }), next = Math.min(...track.crossings.flatMap((c) => [c.a, c.b]).map((s) => s - p.at * track.len).filter((d) => d > 0))
    expect(r.seen).toContain('launch')
    expect(r.path.filter((q) => Math.abs(q.s - next) < 6).every((q) => q.y > 2)).toBe(true)
    expect(r.seen).toContain('land')
  })
  it('where a course crosses itself, karts from the other road can hit you', () => {
    for (const { id } of MAPS) {
      const track = trackOf(id)
      for (const c of track.crossings) {
        const [p, q] = [track.spotAt(c.a), track.spotAt(c.b)], k = { ...gridKart(track, 0), x: p.x, y: p.y, z: p.z }
        expect(bump(k, 1, { x: q.x + 0.5, y: q.y, z: q.z, weight: 1 }), id).toBeGreaterThan(0)
      }
    }
    expect(trackOf('flughafen').crossings).toHaveLength(4)
  })
  it('a road can split into three, each with fences of its own', () => {
    for (const id of ['dungeon', 'flipper', 'flughafen'] as const) {
      const track = trackOf(id), [a, b] = track.def.forks!, s = ((a.from + a.to) / 2) * track.len
      expect(track.forksAt(s)).toEqual([a, b])
      const lanes = [-22, 0, 22].map((lat) => track.laneAt(s, lat))
      expect(lanes.map((l) => l.branch?.fork)).toEqual([a, undefined, b])
      expect(lanes[0].hi).toBeLessThan(lanes[1].lo)
      expect(lanes[1].hi).toBeLessThan(lanes[2].lo)
      expect(lanes[1].hi - lanes[1].lo).toBeGreaterThan(17)
    }
  })
})

describe('side roads', () => {
  const all = MAPS.flatMap((m) => (m.forks ?? []).map((f) => ({ id: m.id as MapId, f })))
  it('carry you at their own height, and nothing on the main road reaches you there', () => {
    for (const { id, f } of all) {
      const track = trackOf(id), s = ((f.from + f.to) / 2) * track.len, { mid } = track.branchAt(s, f.side)!
      expect(track.laneAt(s, f.side * mid).branch, id).toBeTruthy()
      expect(track.laneAt(s, 0).branch, id).toBeFalsy()
      expect(track.offMain(s, f.side * mid), id).toBe(true)
      expect(track.spotAt(s, f.side * mid).y - track.spotAt(s, 0).y, id).toBeCloseTo((f.rise ?? 0) + track.rampAt(s, f.side * mid) - track.rampAt(s, 0), 1)
    }
  })
  it('let you fall into a gap beside them, and the hook puts you back on the road you were on', () => {
    const gaps = all.filter(({ f }) => f.gap)
    expect(gaps.length).toBeGreaterThan(1)
    for (const { id, f } of gaps) {
      const track = trackOf(id), at = f.from + (f.to - f.from) * 0.6, b = track.branchAt(at * track.len, f.side)!, side = f.side * b.mid
      // Steering off the side road, towards the main one.
      const p = track.spotAt(at * track.len, side), k: Kart = { ...gridKart(track, 0), x: p.x, y: p.y, z: p.z, s: at * track.len, lat: side, dir: Math.atan2(p.tx, p.tz) + f.side * 0.9, v: 20, lap: 1 }
      const seen: Moment[] = []
      for (let t = 0; t < FALL_S + LIFT_S + 1.1; t += DT) seen.push(...step(k, { ...GAS, gas: false }, { track, stats: VEHICLES[0].stats, flowers: 0, ms: 0 }))
      expect(seen, id).toEqual(expect.arrayContaining(['fall', 'hooked', 'back']))
      expect(k.sunk, id).toBeLessThanOrEqual(0)
      expect(track.laneAt(k.s, k.lat).branch?.fork, id).toBe(f)
    }
  })
})

describe('going over the edge', () => {
  const out = (id: MapId, at: number, side: number, more = {}) => ride(id, at, 0, side * 10, { lane: false, secs: 4, ...more })
  it('Aloisius hooks you and puts you back a little before, facing the right way', () => {
    for (const { id, open } of MAPS)
      for (const o of open ?? []) {
        const at = (o.from + o.to) / 2, side = o.side || 1, track = trackOf(id), p = track.at(at)
        const k: Kart = { ...gridKart(track, 0), ...track.spotAt(at * track.len, side * 9), s: at * track.len, lat: side * 9, dir: Math.atan2(p.tx, p.tz) - side * 0.8, v: 24, lap: 2 }
        const seen: [number, Moment][] = []
        let t = 0
        for (; t < 5 && !seen.some(([, m]) => m === 'back'); t += DT) step(k, GAS, { track, stats: VEHICLES[0].stats, flowers: 0, ms: t * 1000 }).forEach((m) => seen.push([t, m]))
        const when = (m: Moment) => seen.find((x) => x[1] === m)?.[0] ?? NaN, name = `${id} at ${at.toFixed(2)}`
        expect(seen.map((x) => x[1]).filter((m) => ['fall', 'splash', 'plop', 'hooked', 'back'].includes(m)), name).toEqual(o.deep < 9 ? ['fall', o.wet ? 'splash' : 'plop', 'hooked', 'back'] : ['fall', 'hooked', 'back'])
        expect(when('back') - when('fall'), name).toBeCloseTo(FALL_S + LIFT_S, 1)
        const gap = track.gapS(at * track.len, k.s), here = track.spotAt(k.s)
        expect(gap, name).toBeLessThan(15)
        expect(gap, name).toBeGreaterThan(-70)
        expect(Math.abs(k.lat), name).toBeLessThan(5)
        expect(Math.cos(k.dir - Math.atan2(here.tx, here.tz)), name).toBeGreaterThan(0.99)
        expect(k, name).toMatchObject({ lap: 2, sunk: 0 })
      }
  })
  it('happens only where the fence is missing', () => {
    expect(out('alm', 0.38, -1).seen).toContain('fall')
    expect(out('alm', 0.38, 1).seen).not.toContain('fall')
  })
  it('keeps the lap when the hook puts you back across the line', () => {
    const base = trackOf('alm'), track = Object.assign(Object.create(Object.getPrototypeOf(base)), base, { def: { ...base.def, open: [{ from: 0, to: 0.03, side: -1, deep: 16 }], wide: [], soft: [] } }) as typeof base
    const p = track.spotAt(3, -10)
    const k: Kart = { ...gridKart(track, 0), x: p.x, y: p.y, z: p.z, s: 3, lat: -10, dir: Math.atan2(p.tx, p.tz) + 1, v: 15, lap: 2 }
    const before = track.progress(k)
    for (let t = 0; t < 2.4; t += DT) step(k, { ...GAS, gas: false }, { track, stats: VEHICLES[0].stats, flowers: 0, ms: 0 })
    expect(k.sunk).toBe(0)
    expect(Math.abs(track.progress(k) - before)).toBeLessThan(20)
  })
  it('a hole swallows you too, unless you jump it or pass beside it', () => {
    for (const { id, holes } of MAPS)
      for (const h of holes ?? []) {
        expect(ride(id, h.at, 12, h.lat, { secs: 1 }).seen, `${id} ${h.at}`).toContain('fall')
        const beside = h.lat > 0 ? h.lat - h.w / 2 - 2 : h.lat + h.w / 2 + 2
        expect(ride(id, h.at, 12, beside, { secs: 1 }).seen, `${id} ${h.at}`).not.toContain('fall')
      }
  })
})

describe('slow ground', () => {
  it('soft patches and rough land halve the speed, but not that of a boost or an Edelweiß', () => {
    for (const { id, soft, wide } of MAPS) {
      // In rough land from just behind the arrows, if there are any.
      const pads = MAPS.find((m) => m.id === id)!.specials.flatMap((x) => (x.kind === 'pads' ? x.spots : [])), after = (x: { from: number; to: number }) => Math.max(x.from + 0.025, ...pads.filter((p) => p.at > x.from && p.at < x.to && Math.abs(p.lat) > 10).map((p) => p.at + 0.004))
      const places = [...(soft ?? []).map((x) => ({ ...x, l: Math.min(...x.lat.map(Math.abs)) > 10 ? (x.lat[0] + x.lat[1]) / 2 : (Math.max(-7.5, x.lat[0]) + Math.min(7.5, x.lat[1])) / 2 })), ...(wide ?? []).map((x) => ({ from: after(x), to: x.to, l: x.side * 12 }))]
      for (const x of places) {
        const last = (more = {}) => ride(id, x.from, -1, x.l, { secs: 0.7, ...more }).path.at(-1)!.v
        const slow = last()
        expect(slow, `${id} ${x.from}`).toBeLessThan(23)
        expect(last({ star: 5 }) - slow, `${id} ${x.from}`).toBeGreaterThan(4)
      }
    }
  })
  it('says so when you get in', () => {
    const x = trackOf('alm').def.soft![0]
    expect(ride('alm', x.from, 10, -4, { secs: 1 }).seen).toContain('slow')
    expect(ride('alm', x.from, 10, 4, { secs: 1 }).seen).not.toContain('slow')
  })
})

describe('the other things on the road', () => {
  it('every pad pushes', () => {
    for (const { id, specials } of MAPS)
      for (const x of specials) if (x.kind === 'pads') for (const p of x.spots) expect([0, 700, 1400].flatMap((ms) => ride(id, p.at, 6, p.lat, { secs: 0.6, ms }).seen), `${id} ${p.at}`).toContain('pad')
  })
  it('whatever comes rolling knocks you over in its lane and nowhere else', () => {
    for (const { id, specials } of MAPS)
      for (const x of specials) {
        if (x.kind !== 'roll') continue
        const track = trackOf(id), half = (((x.to - x.from) * track.len) / x.v) * 500, o = rollers(track, x, half + 500)[0], at = o.s / track.len, free = [-6.5, -2, 0, 2, 6.5].find((l) => x.lats.every((q) => Math.abs(q - l) > x.r + 1.5))
        expect(ride(id, at, 10, o.lat, { secs: 0.6, ms: half + 500 }).seen, id).toContain('rolled')
        if (free !== undefined) expect(ride(id, at, 10, free, { secs: 0.6, ms: half + 500 }).seen, `${id} at ${free}`).not.toContain('rolled')
      }
  })
  it('nothing that rolls appears or vanishes on the road: it comes over the fence or out of a tunnel, and bites only once it is there', () => {
    for (const { id, specials } of MAPS)
      for (const x of specials) {
        if (x.kind !== 'roll') continue
        const track = trackOf(id), round = (((x.to - x.from) * track.len) / x.v) * 1000
        let last = rollers(track, x, 0)
        for (let ms = 50; ms < round + 100; ms += 50) {
          const now = rollers(track, x, ms)
          now.forEach((o, i) => {
            const q = last[i], hidden = (r: typeof o) => r.y < -x.r * 1.9 && (longish(x) || Math.abs(r.lat) > FENCE + x.r)
            if (o.u < q.u) return expect(hidden(o) && hidden(q), `${id}: seen as it starts over`).toBe(true)
            expect(Math.hypot(o.lat - q.lat, o.y - q.y, track.gapS(o.s, q.s)), `${id}: jumps`).toBeLessThan(1.8)
            // Over the fence, not through it.
            if (!longish(x) && Math.abs(Math.abs(o.lat) - FENCE) < 0.4) expect(o.y, id).toBeGreaterThan(1)
          })
          last = now
        }
        // Drive into the place where it turns up, just as it does.
        expect(ride(id, x.to, 10, x.lats[0], { secs: 0.7, ms: round - 380 }).seen, id).not.toContain('rolled')
      }
  })
  it('a train is down in its tunnel at both ends of its track', () => {
    for (const { id, specials } of MAPS)
      for (const x of specials) {
        if (x.kind !== 'train') continue
        const track = trackOf(id)
        expect(ride(id, x.to, 10, x.lat, { secs: 0.6, ms: x.every * 1000 - 100 }).seen, id).not.toContain('train')
        const len = (x.to - x.from) * track.len
        expect([0, MOUTH, len / 2, len - MOUTH].map((d) => depth(d, len - d))).toEqual([expect.closeTo(-5.1), 0, 0, 0])
      }
  })
  it('leaves you alone for a moment after a spin or a fall', () => {
    const x = any('alm', 'roll'), track = trackOf('alm'), ms = (((x.to - x.from) * track.len) / x.v) * 500, o = rollers(track, x, ms)[0], p = track.spotAt(o.s, o.lat)
    const k: Kart = { ...gridKart(track, 0), x: p.x, y: p.y, z: p.z, s: o.s, lat: o.lat, dir: Math.atan2(p.tx, p.tz), v: 5, spin: DT / 2 }
    const go = (n: number) => Array.from({ length: n }, () => step(k, { ...GAS, gas: false }, { track, stats: VEHICLES[0].stats, flowers: 0, ms })).flat()
    expect(go(2)).not.toContain('rolled')
    expect(k.safe).toBeCloseTo(SAFE_S, 1)
    Object.assign(k, { x: p.x, z: p.z, s: o.s, lat: o.lat, v: 0, safe: 0 })
    expect(go(2)).toContain('rolled')
  })
  it('the pendulum takes along who is under it', () => {
    for (const id of ['wiesn', 'christkindl'] as const) {
      const x = any(id, 'pendulum'), quarter = x.every * 250, then = (10 / 26) * 1000
      expect(swingAt(x, quarter)).toBeCloseTo(x.reach)
      expect(ride(id, x.at, 10, 6.5, { secs: 0.6, ms: quarter - then }).seen).toContain('swung')
      expect(ride(id, x.at, 10, -6.5, { secs: 0.6, ms: quarter - then }).seen).not.toContain('swung')
    }
  })
  it('the wind blows both ways, with a calm between, and an Edelweiß stands firm', () => {
    const x = any('garmisch', 'wind'), mid = (x.from + x.to) / 2, gust = x.every * 250 - 400
    const drift = (ms: number, star = 0) => ride('garmisch', mid, 10, 0, { lane: false, secs: 0.8, ms, star }).k.lat
    expect([0.25, 0.75, 0].map((u) => Math.round(blow(x, u * x.every * 1000)) + 0)).toEqual([1, -1, 0])
    expect(drift(gust) - drift(gust, 5)).toBeGreaterThan(2)
    expect(drift(gust + x.every * 500) - drift(gust, 5)).toBeLessThan(-2)
  })
  it('one belt is quick, the other runs against you', () => {
    const x = any('sudhaus', 'belt'), far = (lat: number) => ride('sudhaus', x.from, -1, lat, { secs: 0.8 }).gone
    const [slow, fast] = [...x.lanes].sort((a, b) => a.v - b.v)
    expect(far(fast.lat) - far(slow.lat)).toBeGreaterThan(9)
  })
})
describe('trellises, water, snow, lightning and pretzels', () => {
  it('rows: you stay in your lane until the next gap, and nobody gets stuck on a post', () => {
    const x = special('hallertau', 'rows'), track = trackOf('hallertau'), long = (x.to - x.from) * track.len
    expect(lanesOf(x).map((l) => Math.round(l * 10) / 10)).toEqual([-5.3, 0, 5.4])
    const parts = pieces(track, x)
    expect(parts).toHaveLength(x.gaps.length + 1)
    expect(parts[1][0] - parts[0][1]).toBeCloseTo(GAP)
    expect(parts.at(-1)![1]).toBeCloseTo(long)
    // Steering hard at it from the middle lane: along the posts, not through them.
    const r = ride('hallertau', x.from, 0, 0, { secs: 1, input: { ...GAS, steer: 1 }, lane: false })
    const inside = r.path.filter((p) => p.s > 3 && p.s < parts[0][1] - 1)
    expect(inside.length).toBeGreaterThan(10)
    expect(Math.max(...inside.map((p) => Math.abs(p.lat)))).toBeLessThan(2.7)
    expect(r.seen).toContain('fence')
    for (const lat of x.lats) expect(ride('hallertau', x.from, 12, lat, { lane: false, secs: 4 }).gone, `head on into the post at ${lat}`).toBeGreaterThan(20)
  })
  it('flood: the road goes under and comes up again; the castle road stays dry', () => {
    const x = special('passau', 'flood'), track = trackOf('passau'), f = track.def.forks![0]
    const high = when((ms) => level(x, ms) > 0.99 && level(x, ms + 2500) > 0.99), low = when((ms) => level(x, ms) < 0.01 && level(x, ms + 2500) < 0.01)
    const at = (ms: number, lat: number) => ride('passau', (x.from + x.to) / 2, 25, lat, { ms, secs: 2 })
    const wet = at(high, 0), dry = at(low, 0), up = at(high, f.side * f.off)
    expect(dry.gone).toBeGreaterThan(wet.gone + 8)
    expect(up.gone).toBeGreaterThan(wet.gone + 8)
    expect(ride('passau', x.from, 10, 0, { ms: high, secs: 1 }).seen).toContain('flood')
    expect(dry.seen).not.toContain('flood')
    // Bots look ahead.
    const k = ride('passau', f.from, 20, 0, { secs: DT }).k
    expect(drowned(track, f, k, high)).toBe(true)
    let share = 0
    for (let ms = 0; ms < x.every * 1000; ms += 100) share += level(x, ms) > AWASH ? 100 / x.every / 1000 : 0
    expect(share, 'under water for less than half of the time').toBeLessThan(0.5)
  })
  it('avalanche: it rolls over whoever is too slow, except in a gallery', () => {
    const x = special('zugspitze', 'chase'), track = trackOf('zugspitze'), start = x.from * track.len
    // Standing around 40 m before a gallery, and inside of it.
    const [a, b] = x.safe[1], hit = (f: number) => {
      const d = track.gapS(start, f * track.len), ms = when((ms) => (chaseAt(track, x, ms) ?? 1e9) > d - 6 && (chaseAt(track, x, ms) ?? 1e9) < d - 4)
      return ride('zugspitze', f, 0, 0, { ms, secs: 0.8, v: 5 })
    }
    expect(hit(a - 0.02).seen).toContain('swept')
    expect(sheltered(track, x, ((a + b) / 2) * track.len)).toBe(true)
    expect(hit((a + b) / 2 - 0.003).seen).not.toContain('swept')
    // It is gone before the next one comes, with time to get down in between.
    expect(((x.to - x.from) * track.len + SNOW) / x.v).toBeLessThan(x.every - 1.5)
    expect(ride('zugspitze', x.from, -30, 0, { ms: x.every * 1000 - 3000, secs: 1 }).seen).toContain('alarm')
  })
  it('lightning: it hits the ring at the end of the warning, and nothing beside it', () => {
    const x = any('zugspitze', 'strike'), i = 1, ms = when((ms) => strikeIn(x, i, ms) < 0.12)
    const at = (lat: number, star = 0) => ride('zugspitze', x.spots[i].at, 1, lat, { ms, secs: 0.3, v: 8, star }).seen
    expect(at(x.spots[i].lat)).toContain('struck')
    expect(at(x.spots[i].lat, 5)).not.toContain('struck')
    expect(at(x.spots[i].lat - 6)).not.toContain('struck')
    expect(ride('zugspitze', x.spots[i].at, 1, x.spots[i].lat, { ms: ms - 1000, secs: 0.3, v: 8 }).seen).not.toContain('struck')
  })
  it('rings: everyone who takes the jump in the right lane can fly through one', () => {
    for (const m of MAPS)
      for (const x of m.specials)
        if (x.kind === 'rings')
          for (const p of x.spots) {
            const seen = [25, 27.5, 30, 33].filter((v) => ride(m.id, p.at, 60, p.lat, { v, secs: 4 }).seen.includes('ring'))
            expect(seen.length, `${m.id}, ring at ${p.at}`).toBeGreaterThanOrEqual(2)
          }
  })
  it('slipstream: a second behind somebody is a little quicker, beside them is not', () => {
    const track = trackOf('hallertau')
    const top = (aside: number) => {
      const { k } = ride('hallertau', 0, 0, 0, { secs: DT })
      const seen: boolean[] = []
      for (let t = 0; t < 2.4; t += DT) {
        const p = track.spotAt(k.s + 8, aside)
        seen.push(draft(k, [{ ...p, dir: Math.atan2(p.tx, p.tz), v: k.v }]))
        step(k, GAS, { track, stats: VEHICLES[0].stats, flowers: 0, ms: 0 })
      }
      return { v: k.v, times: seen.filter(Boolean).length }
    }
    const behind = top(0), beside = top(5)
    expect(behind.times).toBe(1)
    expect(beside.times).toBe(0)
    expect(behind.v).toBeGreaterThan(beside.v * 1.03)
    expect(behind.v).toBeLessThan(beside.v * 1.1)
  })
})
