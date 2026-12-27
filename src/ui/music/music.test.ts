import { describe, expect, it } from 'vitest'
import { home, parse, SONGS, type Tune } from '../../game/plattln/songs'
import { arrange, type Hit } from './arrange'
import { fits } from './instruments'
import { PIECES } from './pieces'
import { CHORD, inChord, midi, second, tones } from './theory'

const ALL: [string, Tune][] = [...SONGS.map((s) => [s.id, s] as [string, Tune]), ...PIECES.filter((p) => !SONGS.some((s) => s.id === p.id)).map((p) => [p.id, p] as [string, Tune])]
const bars = (t: string) => parse(t).bars.map((b, at) => ({ ...b, at, key: 0, slots: b.notes.length }))
const TOKEN = /^([a-g]#?[2-6]|-|\.)(,([a-g]#?[2-6]|-|\.))?$/

describe.each(ALL)('the tunes of %s', (id, t) => {
  const parts = (['a', 'b', 'c'] as const).filter((p) => t[p]).map((p) => ({ p, src: t[p]!, bars: bars(t[p]!), who: t.band[p]! }))
  it('are eight bars of notes and chords we know', () => {
    for (const x of parts) {
      expect(x.bars).toHaveLength(8)
      expect(x.who).toBeTruthy()
      for (const b of x.bars) {
        expect([4, 6, 8]).toContain(b.slots)
        expect(Object.keys(CHORD)).toContain(b.chord)
        for (const n of b.notes) expect(n).toMatch(TOKEN)
      }
      for (const n of parse(x.src).up) expect(n).toMatch(TOKEN)
    }
  })
  it('sit on the chords: first beats with one leaning note at most, and nearly every other beat', () => {
    let on = 0, all = 0
    for (const x of parts) expect(x.bars.filter((b) => tones(b).some((n) => n.at === 0 && !inChord(n.m, b.chord))).length, x.p).toBeLessThanOrEqual(1)
    for (const x of parts) for (const b of x.bars) for (const n of tones(b)) {
      if (n.at % 2) continue
      all++
      on += +inChord(n.m, b.chord)
    }
    // The first song of all runs down in steps, so more of its beats are passing notes.
    expect(on / all).toBeGreaterThan(id === 'landler' ? 0.75 : 0.9)
  })
  // A yodel is made of leaps, from the chest to the head and back.
  it('can be sung: no wild leaps, no more than an octave and a half', () => {
    for (const x of parts) {
      const m = x.bars.flatMap((b) => tones(b).map((n) => n.m))
      const wild = m.filter((n, i) => i && Math.abs(n - m[i - 1]) > 9)
      expect(wild.length, x.p).toBeLessThanOrEqual(x.who === 'voice' ? 4 : 2)
      m.forEach((n, i) => i && expect(Math.abs(n - m[i - 1]), `${x.p} ${i}`).toBeLessThanOrEqual(12))
      expect(Math.max(...m) - Math.min(...m)).toBeLessThanOrEqual(x.who === 'tuba' ? 24 : 19)
      expect(new Set(m).size).toBeGreaterThan(4)
    }
  })
  it('come home, or lead back there', () => {
    const [one, five] = home(t)
    for (const x of parts) {
      const last = x.bars[7], n = tones(last)
      if (last.chord === five) {
        expect(x.p).toBe('b')
        continue
      }
      // A trio in major in the middle of a piece in minor has a home of its own.
      expect(last.chord).toBe(x.p === 'c' ? 'C' : one)
      expect(n[n.length - 1].m % 12).toBe(CHORD[last.chord][0])
    }
  })
  it('have a second voice that never rubs', () => {
    for (const x of parts) for (const b of x.bars) for (const n of tones(b)) {
      const s = second(n.m, b.chord)
      expect(n.m - s).toBeGreaterThanOrEqual(3)
      expect(n.m - s).toBeLessThanOrEqual(12)
      if (inChord(n.m, b.chord)) expect(inChord(s, b.chord)).toBe(true)
    }
  })
  it('stay where the instruments can play', () => {
    for (const x of parts) {
      const key = t.key + (x.p === 'c' ? (t.trio ?? 0) : 0)
      for (const b of x.bars) for (const n of tones(b)) expect(fits(x.who, n.m + key), `${x.p} ${x.who} ${n.m + key}`).toBe(true)
    }
  })
  it('never have two players a semitone apart on a beat, unless the chord does', () => {
    for (const x of parts) for (const b of x.bars) {
      const two = !parts.some((y) => y.bars.some((z) => z.slots > 4))
      const style = 'comp' in t ? (t.comp as 'oompah') : 'oompah'
      const hits = arrange({ ...b, key: t.key }, { lead: x.who, second: t.band.second, fill: t.band.fill, twin: 'accordion', pah: t.band.pah, drums: 'kit', two, style, full: true })
      const now = (at: number) => hits.filter((h): h is Hit => h.m > 0 && h.at <= at && h.at + h.len > at)
      for (let at = 0; at < b.slots; at += 2) {
        const on = now(at)
        for (const h of on) for (const o of on) {
          const gap = Math.abs(h.m - o.m) % 12
          if ((gap === 1 || gap === 11) && inChord(h.m - t.key, b.chord) && inChord(o.m - t.key, b.chord)) throw new Error(`${x.p}${b.at + 1}@${at}: ${h.role} ${h.m} and ${o.role} ${o.m}`)
          if ((gap === 1 || gap === 11) && h.role === 'fill') throw new Error(`fill rubs in ${x.p}${b.at + 1}`)
        }
      }
    }
  })
})

describe('notes', () => {
  it('read sharps, sixteenths and pick-ups', () => {
    expect(midi('c4')).toBe(60)
    expect(midi('g#5')).toBe(80)
    const b = { slots: 4, at: 0, chord: 'C' as const, key: 0, notes: ['c5', '-,d5', 'e5', '-'] }
    expect(tones(b).map((n) => [n.at, n.len])).toEqual([[0, 1.5], [1.5, 0.5], [2, 2]])
    expect(tones({ ...b, up: { notes: ['g4'], key: 5, tune: 'c' } }).map((n) => [n.m + n.key, n.at, n.len])).toEqual([[72, 0, 1.5], [74, 1.5, 0.5], [76, 2, 1], [72, 3, 1]])
  })
})
