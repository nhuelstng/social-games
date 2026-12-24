import { describe, expect, it } from 'vitest'
import { newMind, think } from '../bot'
import { VEHICLES } from '../catalog'
import { DT, gridKart, type Input, step } from '../physics'
import { FENCE, HALF } from '../track'
import { MAPS, trackOf } from '.'

// A new map only has to be listed in MAPS to be checked. The messages say what to change.
describe.each(MAPS.map((m) => [m.id, m] as const))('map %s', (id, def) => {
  const t = trackOf(id)
  const where = (i: number) => `at ${(i / t.n).toFixed(3)}`

  it('has a road that fits: length, bends, slopes, size', () => {
    expect(t.len).toBeGreaterThan(700)
    expect(t.len).toBeLessThan(2000)
    for (let i = 0; i < t.n; i++) {
      expect(Math.abs(t.k[i]), `bend too tight ${where(i)}`).toBeLessThan(1 / (FENCE + 1))
      expect(Math.abs(t.slope[i]), `too steep ${where(i)}`).toBeLessThan(0.3)
      expect(Math.max(Math.abs(t.x[i]), Math.abs(t.z[i])), `off the map ${where(i)}`).toBeLessThan(280)
    }
  })
  it('never comes so close to itself that two fences overlap', () => {
    for (let i = 0; i < t.n; i += 5)
      for (let j = i + 5; j < t.n; j += 5) {
        const along = Math.abs(t.gapS((i / t.n) * t.len, (j / t.n) * t.len))
        if (along > 60) expect(Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]), `road meets itself ${where(i)} and ${where(j)}`).toBeGreaterThan(FENCE * 2 + 2)
      }
  })
  it('starts on a straight long enough for the grid', () => {
    for (let s = -42; s < 25; s += 3) expect(Math.abs(t.spotAt(s).k), `bend on the grid, ${s} m from the line`).toBeLessThan(0.018)
  })
  it('locates points in road coordinates, with and without a hint', () => {
    for (let s = 3; s < t.len; s += 37) {
      const p = t.spotAt(s, 4)
      for (const hint of [undefined, s + 5]) {
        const at = t.locate(p.x, p.z, hint)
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
      expect(Math.abs(p.lat)).toBeLessThan(HALF - 1)
      expect(t.holeAt(p.s, p.lat, -1), `pickup over the hole at ${(p.s / t.len).toFixed(3)}`).toBeUndefined()
      for (const r of def.ramps) expect(Math.abs(t.gapS(p.s, (r.at * t.len) + r.len / 2)), `pickup on the ramp at ${r.at}`).toBeGreaterThan(r.len / 2 + 3)
    }
  })
  it('has an edge to fall off, slow ground, and rough land to cut across, all where there is room for them', () => {
    for (const list of [def.open, def.wide, def.soft]) expect(list?.length).toBeGreaterThan(0)
    for (const w of def.wide!)
      for (let f = w.from; f < w.to; f += 0.002) {
        const e = t.edge(f * t.len, w.side), bend = t.at(f).k * w.side, p = t.at(f, w.side * (e + 1)), near = t.spotAt(t.locate(p.x, p.z).s)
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
    for (const o of def.open!) for (const r of def.ramps) expect(r.at > o.to || r.at + r.len / t.len < o.from, `edge without a fence beside the ramp at ${r.at}`).toBe(true)
  })
  it('is safe for bots: on their own they fall off once in a blue moon', () => {
    let seed = 7, falls: string[] = [], laps = 0
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let n = 0; n < 8; n++) {
      const k = gridKart(t, n), mind = newMind(rnd), { stats } = VEHICLES[n * 2]
      for (let ms = 0; ms < 110_000 && k.lap < 3; ms += DT * 1000) for (const m of step(k, think(t, k, mind, ms, n % 2 ? 'wild' : 'normal', rnd), { track: t, stats, ms, flowers: 0 })) if (m === 'fall') falls.push((k.s / t.len).toFixed(3))
      laps += k.lap - 1
    }
    expect(laps).toBe(16)
    expect(falls.length, `falls at ${falls}`).toBeLessThanOrEqual(2)
  })
  it.each(VEHICLES.map((v) => v.id))('%s gets round in good time and flies off every ramp', (v) => {
    const k = gridKart(t, 0), mind = newMind(() => 0.5), { stats } = VEHICLES.find((x) => x.id === v)!, jumps: number[] = []
    let secs = 0
    for (; k.lap < 2 && secs < 120; secs += DT) for (const m of step(k, think(t, k, mind, secs * 1000, 'normal', () => 0.5), { track: t, stats, ms: secs * 1000, flowers: 0 })) if (m === 'air') jumps.push(k.s / t.len)
    expect(secs).toBeGreaterThan(t.len / 32)
    expect(secs).toBeLessThan(t.len / 22)
    expect(jumps, 'one jump per ramp, none anywhere else').toHaveLength(def.ramps.length)
    def.ramps.forEach((r, i) => expect(Math.abs(jumps[i] - (r.at + r.len / t.len))).toBeLessThan(0.01))
  })

  it('throws even a kart that creeps off a tall ramp clear of its edge, where the camera can see it', () => {
    for (const r of def.ramps.filter((r) => r.h > 3)) {
      const lip = r.at * t.len + r.len, at = t.spotAt(lip - 1)
      const k = Object.assign(gridKart(t, 0), { x: at.x, y: at.y, z: at.z, s: lip - 1, lat: 0, dir: Math.atan2(at.tx, at.tz), v: 5 })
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
      if (k.sunk > 0) expect(t.openAt(k.s, k.lat) || t.holeAt(k.s, k.lat) || def.specials[0].kind === 'vat', `fell ${where((k.s / t.len) * t.n)}`).toBeTruthy()
      else expect(Math.abs(k.lat)).toBeLessThanOrEqual(t.edge(k.s, k.lat))
      expect(k.y).toBeGreaterThan(t.spotAt(k.s).y - 25)
      expect(Number.isFinite(k.x + k.y + k.z + k.v)).toBe(true)
    }
  })
})
