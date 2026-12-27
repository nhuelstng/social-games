import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dice } from '../../game/plattln/songs'
import { GAME_IDS } from '../../game/registry'
import { arrange } from './arrange'
import { type Cue, poolFor, program } from './jukebox'
import { fits } from './instruments'
import { PIECES, STYLES, SUITED, suits } from './pieces'
import { tones } from './theory'

const kept = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)) })
const { RoomMusic } = await import('./room')

const listen = (choice: string, seconds: number, seed = 1) => {
  const run = program(poolFor(choice, 'x'), dice(seed)), out: Cue[] = []
  for (let t = 0; t < seconds; ) {
    const c = run.next().value as Cue
    out.push(c)
    t += (c.bar.slots * 30) / c.piece.bpm
  }
  return out
}

describe('the choice', () => {
  it('has about three pieces in every style, and names for all', () => {
    for (const s of STYLES) expect(PIECES.filter((p) => p.style === s.id).length, s.id).toBeGreaterThanOrEqual(3)
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(PIECES.length)
    expect(new Set(PIECES.map((p) => p.name)).size).toBe(PIECES.length)
  })
  it('knows what suits every game there is, and those on their way', () => {
    for (const g of [...GAME_IDS, 'watten', 'eisstock', 'maibaum', 'bockerl', 'tatort']) if (g !== 'plattln') expect(SUITED, g).toContain(g)
    for (const g of [...SUITED, 'something new', 'constructor']) expect(STYLES.map((s) => s.id)).toContain(suits(g))
    expect(suits('geheimrat')).toBe('schleich')
  })
  it('turns a choice into pieces, and nonsense into what suits the game', () => {
    expect(poolFor('any', 'x')).toHaveLength(PIECES.length)
    expect(poolFor('fuchs', 'x').map((p) => p.id)).toEqual(['fuchs'])
    expect(poolFor('stubn', 'x').every((p) => p.style === 'stubn')).toBe(true)
    for (const c of ['auto', 'gone', '']) expect(poolFor(c, 'geheimrat').every((p) => p.style === 'schleich')).toBe(true)
  })
})

describe('an evening', () => {
  it('changes pieces, plays all of them, and never the same twice in a row', () => {
    const got = listen('any', 3600 * 1.2), order = got.map((c) => c.piece.id).filter((x, i, a) => x !== a[i - 1])
    expect(new Set(order).size).toBe(PIECES.length)
  })
  it.each(PIECES.map((p) => p.id))('%s alone for half an hour: whole bars, other parts, other players, notes they can play', (id) => {
    const got = listen(id, 1800), p = PIECES.find((x) => x.id === id)!
    expect(new Set(got.map((c) => `${c.part} ${c.how.lead}`)).size).toBeGreaterThan(p.c ? 4 : 3)
    expect(new Set(got.filter((c) => c.part === 'a').map((c) => c.bar.key)).size).toBeGreaterThan(1)
    for (const c of got) {
      if (!c.part) continue
      for (const n of tones(c.bar)) if (!n.up) expect(fits(c.how.lead!, n.m + n.key), `${c.part} ${c.how.lead} ${n.m + n.key}`).toBe(true)
    }
    // No eight bars exactly like the eight before them, more than once in a while.
    const parts = got.filter((c) => c.bar.at === 0 && c.part).map((c) => JSON.stringify([c.part, c.how, c.bar.key]))
    expect(parts.filter((x, i) => x === parts[i - 1]).length).toBeLessThan(parts.length * 0.1)
  })
  it('never needs more than a phone has', () => {
    for (const p of PIECES) for (const c of listen(p.id, 600)) {
      const hits = arrange(c.bar, c.how)
      for (let t = 0; t < c.bar.slots; t += 0.5) expect(hits.filter((h) => h.m && h.at <= t && h.at + h.len > t).length).toBeLessThanOrEqual(10)
    }
  })
})

describe('the settings', () => {
  beforeEach(() => kept.clear())
  it('are silent until asked, and remembered', () => {
    const a = new RoomMusic(), seen = vi.fn()
    expect([a.on, a.choice, a.volume]).toEqual([false, 'auto', 0.5])
    a.subscribe(seen)
    a.setOn(true)
    a.setChoice('stubn')
    a.setVolume(0.3)
    expect(seen).toHaveBeenCalledTimes(3)
    const b = new RoomMusic()
    expect([b.on, b.choice, b.volume]).toEqual([true, 'stubn', 0.3])
    b.setOn(false)
    expect(new RoomMusic().on).toBe(false)
  })
  it('survive nonsense and a private window', () => {
    kept.set('sg:music:volume', 'loud')
    expect(new RoomMusic().volume).toBe(0.5)
    vi.stubGlobal('localStorage', undefined)
    const a = new RoomMusic()
    a.setOn(true)
    expect(a.on).toBe(true)
  })
})
