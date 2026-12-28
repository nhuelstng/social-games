import { describe, expect, it } from 'vitest'
import { newMind, think } from '../bot'
import { VEHICLES } from '../catalog'
import { DT, gridKart, type Input, step } from '../physics'
import { CLEAR, FENCE, HALF } from '../track'
import { MAPS, trackOf } from '.'

// A new map only has to be listed in MAPS to be checked. The messages say what to change.
describe.each(MAPS.map((m) => [m.id, m] as const))('map %s', (id, def) => {
  const t = trackOf(id)
  const where = (i: number) => `at ${(i / t.n).toFixed(3)}`

  it('has a road that fits: length, bends, slopes, size', () => {
    expect(t.len).toBeGreaterThan(700)
    expect(t.len).toBeLessThan(3000)
    for (let i = 0; i < t.n; i++) {
      expect(Math.abs(t.k[i]), `bend too tight ${where(i)}`).toBeLessThan(1 / (FENCE + 1))
      expect(Math.abs(t.slope[i]), `too steep ${where(i)}`).toBeLessThan(0.3)
      expect(Math.max(Math.abs(t.x[i]), Math.abs(t.z[i])), `off the map ${where(i)}`).toBeLessThan(280)
    }
  })
  it('never comes so close to itself that two fences overlap, unless one is a bridge high above the other', () => {
    const s = (i: number) => (i / t.n) * t.len
    /** From the middle of one road towards the other, how far does its fence stand out? */
    const reach = (i: number, j: number) => t.edge(s(i), (t.x[j] - t.x[i]) * -t.tz[i] + (t.z[j] - t.z[i]) * t.tx[i])
    for (let i = 0; i < t.n; i += 5)
      for (let j = i + 5; j < t.n; j += 5) {
        const apart = Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j])
        const both = reach(i, j) + reach(j, i)
        if (apart > both + 2 || Math.abs(t.gapS(s(i), s(j))) < Math.max(60, both * 2.2)) continue
        // Two roads at the same height may cross, but squarely, on the level and on a straight.
        if (t.crossings.some((c) => (Math.abs(t.gapS(c.a, s(i))) < 45 && Math.abs(t.gapS(c.b, s(j))) < 45) || (Math.abs(t.gapS(c.b, s(i))) < 45 && Math.abs(t.gapS(c.a, s(j))) < 45))) continue
        const [low, high] = t.y[i] < t.y[j] ? [i, j] : [j, i], at = `${where(low)} and ${where(high)}`
        expect(t.y[high] - t.y[low], `road meets itself ${at}`).toBeGreaterThan(CLEAR)
        expect(t.bridgeAt(s(high)), `the upper road needs a bridge ${at}`).toBe(true)
        expect(t.rampAt(s(low)), `a ramp under the bridge ${at}`).toBe(0)
      }
  })
  it('crosses itself squarely, on the level, with nothing in the way', () => {
    for (const c of t.crossings) {
      const [p, q] = [c.a, c.b].map((x) => t.spotAt(x)), name = `crossing at ${(c.a / t.len).toFixed(3)} and ${(c.b / t.len).toFixed(3)}`
      expect(Math.abs(p.tx * q.tx + p.tz * q.tz), `${name} is too slanted`).toBeLessThan(0.4)
      expect(Math.abs(p.y - q.y), `${name}: one road is higher`).toBeLessThan(0.3)
      for (const x of [c.a, c.b])
        for (let d = -16; d <= 16; d += 2) {
          expect(Math.abs(t.spotAt(x + d).k), `${name} is in a bend`).toBeLessThan(0.02)
          expect(t.rampAt(x + d) || t.forksAt(x + d).length || t.openAt(x + d, 1) || t.openAt(x + d, -1) || t.bridgeAt(x + d), `${name} has something else there`).toBeFalsy()
        }
    }
  })
  it('forks where there is room: apart, no steeper than a road, and with a way back', () => {
    const list = def.forks ?? []
    list.forEach((f, i) => {
      expect((f.to - f.from) * t.len, 'too short to swing out, climb and come back').toBeGreaterThan(2 * (30 + (f.off - HALF) * 2) + (f.rise ? 40 : 10))
      expect(f.off - f.w, 'no room for an island').toBeGreaterThan(HALF + 4)
      for (const o of list.slice(i + 1).filter((o) => o.side === f.side)) expect(o.from - f.to).toBeGreaterThan(35 / t.len)
      for (let q = f.from; q < f.to; q += 0.002) {
        const b = t.branchAt(q * t.len, f.side)!, e = t.edge(q * t.len, f.side)
        expect(e * t.at(q).k * f.side, `the side road at ${q.toFixed(3)} reaches past the middle of the bend`).toBeLessThan(0.85)
        expect(Math.abs(t.at(q, b.mid * f.side).slope), `side road too steep at ${q.toFixed(3)}`).toBeLessThan(0.33)
      }
      // A kart that keeps to the side road gets through it, in about the same time.
      const run = (leave: boolean) => {
        const s0 = t.wrapS(f.from * t.len - 38), p = t.spotAt(s0), k = Object.assign(gridKart(t, 0), { x: p.x, y: p.y, z: p.z, s: s0, lat: 0, dir: Math.atan2(p.tx, p.tz), v: 25 }), mind = { ...newMind(() => 0.5), fork: f, leave }
        let ms = 0, apart = 0
        // The best of several starts: what is in the way there comes and goes.
        for (; ms < 60_000 && t.gapS(k.s, f.to * t.len) > 0; ms += DT * 1000) {
          step(k, think(t, k, mind, ms, 'wild', () => 0.5), { track: t, stats: VEHICLES[0].stats, ms, flowers: 0 })
          if (t.offMain(k.s, k.lat)) apart += DT
        }
        return { ms, apart }
      }
      const out = run(true), main = run(false)
      expect(out.apart, `nobody gets onto the side road at ${f.from}`).toBeGreaterThan(2)
      expect(main.apart).toBe(0)
      expect(out.ms / main.ms, `one way of the fork at ${f.from} is no use`).toBeGreaterThan(0.7)
      expect(out.ms / main.ms, `one way of the fork at ${f.from} is no use`).toBeLessThan(1.4)
    })
  })
  it('starts on a straight long enough for the grid', () => {
    for (let s = -46; s < 25; s += 3) expect(Math.abs(t.spotAt(s).k), `bend on the grid, ${s} m from the line`).toBeLessThan(0.018)
  })
  it('locates points in road coordinates, with and without a hint', () => {
    for (let s = 3; s < t.len; s += 37) {
      const p = t.spotAt(s, 4)
      for (const hint of [undefined, s + 5]) {
        // Where the course crosses itself, a point belongs to both roads.
        const at = hint ? t.locate(p.x, p.z, hint) : t.around(p.x, p.z, 12).sort((a, b) => Math.abs(t.gapS(s, a.s)) - Math.abs(t.gapS(s, b.s)))[0]
        expect(Math.abs(t.gapS(s, at.s))).toBeLessThan(0.6)
        expect(at.lat).toBeCloseTo(4, 0)
      }
    }
  })
  it('keeps pickups on the road and off the ramps, and few enough for one packet', () => {
    expect(t.boxes.length).toBeGreaterThanOrEqual(15)
    expect(t.boxes.length).toBeLessThanOrEqual(40)
    expect(t.flowers.length).toBeLessThanOrEqual(64)
    for (const p of [...t.boxes, ...t.flowers]) {
      const b = t.laneAt(p.s, p.lat).branch
      expect(b ? Math.abs(Math.abs(p.lat) - b.mid) - b.fork.w : Math.abs(p.lat) - HALF, `pickup beside the road at ${(p.s / t.len).toFixed(3)}, ${p.lat.toFixed(1)}`).toBeLessThan(-1)
      expect(t.holeAt(p.s, p.lat, -1), `pickup over the hole at ${(p.s / t.len).toFixed(3)}`).toBeUndefined()
      for (const r of def.ramps) expect(Math.abs(t.gapS(p.s, (r.at * t.len) + r.len / 2)), `pickup on the ramp at ${r.at}`).toBeGreaterThan(r.len / 2 + 3)
    }
  })
  it('has an edge to fall off, slow ground, and rough land to cut across, all where there is room for them', () => {
    for (const list of [def.open, def.wide, def.soft]) expect(list?.length).toBeGreaterThan(0)
    for (const w of def.wide!)
      for (let f = w.from; f < w.to; f += 0.002) {
        const e = t.edge(f * t.len, w.side), bend = t.at(f).k * w.side, p = t.at(f, w.side * (e + 1)), near = t.spotAt(t.locate(p.x, p.z, f * t.len).s)
        expect(Math.hypot(near.x - p.x, near.z - p.z), `the rough land at ${f.toFixed(3)} runs into the road beside it`).toBeGreaterThan(e - 3)
        if (e > FENCE + 2) expect(e * bend, `the rough land at ${f.toFixed(3)} reaches past the middle of the bend, at most ${(0.9 / bend).toFixed(1)} fit`).toBeLessThan(0.91)
      }
    // Along the inner fence a kart moves on steadily, it doesn't skip metres of the lap.
    for (const w of def.wide!)
      for (let s = w.from * t.len; s < w.to * t.len; s++) {
        const lat = w.side * (t.edge(s, w.side * 9) - 0.6), a = t.spotAt(s, lat), b = t.spotAt(s + 1, lat)
        expect(Math.abs(t.gapS(t.locate(a.x, a.z, s).s, t.locate(b.x, b.z, s).s)), `along the fence at ${(s / t.len).toFixed(3)}`).toBeLessThan(2.5)
      }
    // Always a way past.
    for (let s = 0; s < t.len; s += 2) expect([-5, 0, 5].some((lat) => !t.softAt(s, lat) && !t.holeAt(s, lat, -1)), `blocked at ${(s / t.len).toFixed(3)}`).toBe(true)
    for (const o of def.open!) for (const r of def.ramps.filter((r) => !r.fork)) expect(r.at > o.to || r.at + r.len / t.len < o.from, `edge without a fence beside the ramp at ${r.at}`).toBe(true)
  })
  it('is safe for bots: on their own they fall off once in a blue moon', () => {
    let seed = 7, falls: string[] = [], laps = 0
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let n = 0; n < 8; n++) {
      const k = gridKart(t, n), mind = newMind(rnd), { stats } = VEHICLES[n * 2]
      for (let ms = 0; ms < 60_000 + t.len * 55 && k.lap < 3; ms += DT * 1000) for (const m of step(k, think(t, k, mind, ms, n % 2 ? 'wild' : 'normal', rnd), { track: t, stats, ms, flowers: 0 })) if (m === 'fall') falls.push((k.s / t.len).toFixed(3))
      laps += k.lap - 1
    }
    expect(laps).toBe(16)
    // On average one or fewer; the odd seed has three.
    expect(falls.length, `falls at ${falls}`).toBeLessThanOrEqual(3)
  }, 20_000)
  it.each(VEHICLES.map((v) => v.id))('%s gets round in good time and flies off every ramp', (v) => {
    const k = gridKart(t, 0), mind = newMind(() => 0.5), { stats } = VEHICLES.find((x) => x.id === v)!, jumps: number[] = []
    let secs = 0
    for (; k.lap < 2 && secs < 200; secs += DT) for (const m of step(k, think(t, k, mind, secs * 1000, 'normal', () => 0.5), { track: t, stats, ms: secs * 1000, flowers: 0 })) if (m === 'air') jumps.push(k.s / t.len)
    expect(secs).toBeGreaterThan(t.len / 32)
    expect(secs).toBeLessThan(t.len / 22)
    expect(jumps, 'one jump per ramp, none anywhere else').toHaveLength(def.ramps.filter((r) => !r.fork).length)
    def.ramps.filter((r) => !r.fork).forEach((r, i) => expect(Math.abs(jumps[i] - (r.at + r.len / t.len))).toBeLessThan(0.01))
  })

  it('throws even a kart that creeps off a tall ramp clear of its edge, where the camera can see it', () => {
    for (const r of def.ramps.filter((r) => r.h > 3)) {
      const lip = r.at * t.len + r.len, b = r.fork && t.branchAt(lip, r.fork === true ? 0 : r.fork), lat = b ? b.mid * b.fork.side : 0, at = t.spotAt(lip - 1, lat)
      const k = Object.assign(gridKart(t, 0), { x: at.x, y: at.y, z: at.z, s: lip - 1, lat, dir: Math.atan2(at.tx, at.tz), v: 5 })
      let landed = 0
      for (let i = 0; i < 240 && !landed; i++) if (step(k, { steer: 0, drift: false, gas: false, brake: false }, { track: t, stats: VEHICLES[0].stats, ms: 0, flowers: 0 }).includes('land')) landed = t.gapS(lip, k.s)
      expect(landed, `metres past the edge of the ramp at ${r.at}`).toBeGreaterThan(9)
    }
  })
  it('never loses anyone, whatever they press: the fence holds, or the hook brings them back', () => {
    let seed = 5
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let i: Input = { steer: 0, drift: false, gas: true, brake: false }
    const k = gridKart(t, 0)
    for (let n = 0; n < 60 * 90; n++) {
      if (n % 20 === 0) i = { steer: rnd() * 2 - 1, drift: rnd() > 0.5, gas: rnd() > 0.2, brake: rnd() > 0.9 }
      step(k, i, { track: t, stats: VEHICLES[0].stats, ms: (n * 1000) / 60, flowers: 0 })
      if (k.sunk > 0) expect(t.dropAt(k.s, k.lat) || t.holeAt(k.s, k.lat) || def.specials.some((x) => x.kind === 'vat' || x.kind === 'ferry' || x.kind === 'plates'), `fell ${where((k.s / t.len) * t.n)}`).toBeTruthy()
      else expect(Math.abs(k.lat)).toBeLessThanOrEqual(t.edge(k.s, k.lat))
      expect(k.y).toBeGreaterThan(t.spotAt(k.s, k.lat).y - 25)
      expect(Number.isFinite(k.x + k.y + k.z + k.v)).toBe(true)
    }
  })
})
