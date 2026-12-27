import { describe, expect, it } from 'vitest'
import type { PartyIntent } from '../party/party'
import { botId, botReport, type Dance, emptyReport, game, judged, LEAD_IN, type PlState, points, shownAt, slapsOf, standings } from './game'
import { Judge, Recorder } from './judge'
import { chart, ECHO, FIG_BARS, FIG_MIN, figSlots, figure, FIGS, LEVELS, sheet, slaps, slapsIn, SONGS, stock } from './songs'

const env = (now: number, x = 0.5) => ({ now, rng: () => x })
const act = (s: PlState, by: string, intent: object, now = 0) => game.reduce(s, { type: 'intent', by, intent: intent as PartyIntent }, env(now))
const tick = (s: PlState, now: number) => game.reduce(s, { type: 'tick' }, env(now))
function room(n: number, bots = 0) {
  let s = game.createRoom('ABCD', 'p0', 'P0')
  for (let i = 1; i < n; i++) s = act(s, `p${i}`, { type: 'join', name: `P${i}` })
  return act(s, 'p0', { type: 'settings', settings: { bots } })
}
const go = (s: PlState) => act(s, 'p0', { type: 'start' })
const perfect = (d: Dance, id: string, figs = [100, 100, 100]) => ({ ...emptyReport(), hits: [slapsOf(d, id).length, 0, 0, 0], figs })

describe.each(SONGS.map((s) => [s.id, s] as const))('song %s', (id, song) => {
  const sh = sheet(id)
  it('has full bars of known chords and notes', () => {
    for (const b of sh.bars) {
      expect([4, 6]).toContain(b.slots)
      expect(['C', 'F', 'G', 'A', 'B', 'D', 'E', 'Am', 'Dm']).toContain(b.chord)
      for (const n of [...b.notes, ...(b.up?.notes ?? [])]) expect(n).toMatch(/^([a-g]#?[2-6]|-|\.)(,([a-g]#?[2-6]|-|\.))?$/)
    }
    for (const t of [song.a, song.b, song.c]) if (t) expect(t.split('|')).toHaveLength(8)
  })
  it('has three figures, a beginning and an end, and plays every tune', () => {
    expect(new Set(sh.bars.filter((b) => b.fig >= 0).map((b) => b.fig)).size).toBe(FIGS)
    expect(sh.bars.filter((b) => b.part === 'copy')).toHaveLength(FIGS * FIG_BARS)
    for (const t of ['a', 'b', 'c'] as const) expect(sh.bars.some((b) => b.tune === t)).toBe(!!song[t])
    expect(sh.bars.filter((b) => b.part === 'dance' && b.last)).toHaveLength(8)
  })
  it('slaps on the eighths of the music', () => {
    for (const l of LEVELS) for (const s of slaps(id, l, [0, 1, 2].map((f) => stock(id, 3, f)))) {
      const b = [...sh.bars].reverse().find((b) => b.t <= s.t + 0.001)!
      const slot = (s.t - b.t) / b.slot
      expect(Math.abs(slot - Math.round(slot))).toBeLessThan(1e-6)
      expect(Math.round(slot)).toBeLessThan(b.slots)
    }
  })
  it('lasts about a minute and a half, bars back to back', () => {
    expect(sh.ms).toBeGreaterThan(60_000)
    expect(sh.ms).toBeLessThan(110_000)
    sh.bars.forEach((b, i) => i && expect(b.t).toBeCloseTo(sh.bars[i - 1].t + sh.bars[i - 1].slots * sh.bars[i - 1].slot, 6))
  })
  it('gets harder level by level, and stays possible', () => {
    const [easy, normal, hard] = LEVELS.map((l) => chart(id, l))
    expect(normal.length).toBeGreaterThan(easy.length * 1.3)
    expect(hard.length).toBeGreaterThan(normal.length * 1.2)
    for (const s of easy) expect([1, 2, 4]).toContain(s.lane)
    // One thumb for each side: never the same pad twice faster than 180 ms.
    for (const c of [easy, normal, hard]) c.forEach((s, i) => i && s.lane === c[i - 1].lane && expect(s.t - c[i - 1].t).toBeGreaterThan(180))
  })
  it('echoes a figure in step, and leaves time to copy it', () => {
    const p = stock(id, 5, 0)
    expect(p).toHaveLength(figSlots(id))
    expect(slapsIn(p)).toBeGreaterThanOrEqual(FIG_MIN)
    const [show, echo, copy] = (['show', 'echo', 'copy'] as const).map((w) => figure(id, 0, p, 'normal', w))
    expect(echo.map((s) => s.lane)).toEqual(show.map((s) => s.lane))
    expect(copy.map((s) => s.lane)).toEqual(show.map((s) => s.lane))
    const bars = sh.bars.filter((b) => b.fig === 0)
    // The same rhythm, only later. In a Zwiefacher too.
    const later = bars[ECHO].t - bars[0].t
    echo.forEach((s, i) => expect(s.t - show[i].t).toBeCloseTo(later, 6))
    expect(echo[0].t - show[0].t).toBeGreaterThanOrEqual(bars.slice(0, ECHO).reduce((n, b) => n + b.slots * b.slot, 0) - 700)
    expect(bars[FIG_BARS + ECHO].t - shownAt(id, 0)).toBeGreaterThan(1300)
    // Nothing else to slap meanwhile.
    const to = bars[bars.length - 1]
    expect(chart(id, 'hard').filter((s) => s.t >= bars[0].t && s.t < to.t + to.slots * to.slot)).toEqual([])
  })
})

const KNOWN = [
  ['landler', 0, 3867245952, 2032018825, 1001306095, 1363147901],
  ['polka', 1, 450389489, 2667866333, 954324377, 4216769868],
  ['zwiefach', 2, 1006296294, 2114896411, 416479053, 561383100],
  ['galopp', 3, 4213130723, 1784225467, 3089475454, 3647629482],
] as const
describe('the songs people know by heart', () => {
  // Taken before the later songs came. A new song in the middle of the list, or another
  // way to roll the dice, would change what everybody has practised.
  const print = (x: unknown) => [...JSON.stringify(x)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
  it.each(KNOWN)('%s has not changed', (id, i, tune, ...levels) => {
    const s = SONGS[i]
    expect(s.id).toBe(id)
    expect(print([s.bpm, s.a, s.b, sheet(s.id).bars.map((b) => [Math.round(b.t), b.slots, b.part, b.fig])])).toBe(tune)
    expect(LEVELS.map((l) => print(chart(s.id, l).map((x) => [Math.round(x.t), x.lane])))).toEqual(levels)
  })
})

describe('the judge', () => {
  const at = (t: number, lane: number, fig = -1) => ({ t, lane, fig })
  it('weighs how close a slap is', () => {
    const j = new Judge([at(1000, 1), at(2000, 2), at(3000, 3), at(4000, 0)])
    expect(j.tap(1, 1030)).toMatchObject({ kind: 0, err: 30 })
    expect(j.tap(2, 1920)).toMatchObject({ kind: 1, err: -80 })
    expect(j.tap(3, 3130)).toMatchObject({ kind: 2 })
    expect(j.sweep(4100)).toHaveLength(0)
    expect(j.sweep(4200)).toHaveLength(1)
    expect(j.report()).toMatchObject({ hits: [1, 1, 1, 1], stray: 0, streak: 0, best: 3 })
  })
  it('counts slaps on the wrong pad, but forgives the second hand of a clap', () => {
    const j = new Judge([at(1000, 4), at(2000, 1)])
    expect(j.tap(0, 990)).toMatchObject({ kind: 0 })
    expect(j.tap(3, 1010)).toBeNull()
    expect(j.tap(2, 2000)).toMatchObject({ kind: 'stray' })
    expect(j.report().stray).toBe(1)
  })
  it('takes the nearer of two quick slaps', () => {
    const j = new Judge([at(1000, 1), at(1200, 1)])
    expect(j.tap(1, 1130)).toMatchObject({ kind: 1, err: -70 })
  })
  it('learns figures on the way and goes on from what the host knows', () => {
    const j = new Judge([at(1000, 1)], { ...emptyReport(), hits: [5, 0, 0, 0], streak: 5, best: 5 })
    j.tap(1, 1000)
    j.learn([at(1000, 1), at(3000, 2, 0), at(3500, 2, 0)], 1500)
    j.tap(2, 3000)
    j.sweep(4000)
    expect(j.report()).toMatchObject({ hits: [7, 0, 0, 1], best: 7, figs: [50, null, null] })
  })
  it('hears a figure: slots, and two hands at once as a clap', () => {
    const r = new Recorder('polka', 0), bar = sheet('polka').bars.find((b) => b.fig === 0)!
    r.tap(1, bar.t + 20)
    r.tap(3, bar.t + 2 * bar.slot - 30)
    r.tap(0, bar.t + 3 * bar.slot)
    r.tap(2, bar.t + 3 * bar.slot + 25)
    expect(r.pattern()).toBe(`1.3c${'.'.repeat(12)}`)
  })
})

describe('a dance', () => {
  it('pays for accuracy, not for hammering on everything', () => {
    expect(points({ ...emptyReport(), hits: [100, 0, 0, 0] }, 100, 'normal')).toBe(1000)
    expect(points({ ...emptyReport(), hits: [100, 0, 0, 0], stray: 300 }, 100, 'normal')).toBe(0)
    expect(points({ ...emptyReport(), hits: [90, 10, 0, 0] }, 100, 'easy')).toBeGreaterThan(points({ ...emptyReport(), hits: [50, 30, 10, 10] }, 100, 'hard'))
  })
  it('lets everybody lead in turn', () => {
    let s = go(room(5))
    const first = s.dance!.figs.map((f) => f.leader)
    expect(new Set(first).size).toBe(FIGS)
    s = go(act(s, 'p0', { type: 'skip' }))
    const all = new Set([...first, ...s.dance!.figs.map((f) => f.leader)])
    expect(all.size).toBe(5)
  })
  it('takes a figure from its leader only, while it is shown, and helps out when there is none', () => {
    let s = go(room(3))
    const d = s.dance!, song = d.song, at = (i: number) => d.startsAt + shownAt(song, i)
    const mine = `12c3${'.'.repeat(figSlots(song) - 4)}`
    const lead = d.figs[0].leader!, other = d.figs[1].leader!
    expect(act(s, other, { type: 'figure', n: 1, fig: 0, pattern: mine }, at(0))).toBe(s)
    expect(act(s, lead, { type: 'figure', n: 1, fig: 0, pattern: 'x' }, at(0))).toBe(s)
    s = act(s, lead, { type: 'figure', n: 1, fig: 0, pattern: mine }, at(0))
    s = tick(s, at(0) + 600)
    expect(s.dance!.figs[0]).toEqual({ leader: lead, pattern: mine, fixed: true })
    expect(act(s, lead, { type: 'figure', n: 1, fig: 0, pattern: mine.replace('c', '.') }, at(0) + 700)).toBe(s)
    s = tick(s, at(1) + 600)
    expect(s.dance!.figs[1].leader).toBeNull()
    expect(slapsIn(s.dance!.figs[1].pattern)).toBeGreaterThanOrEqual(FIG_MIN)
  })
  it('believes only counts that can be true', () => {
    const s = go(room(2)), d = s.dance!, n = slapsOf(d, 'p1').length
    const send = (r: object, x = s) => act(x, 'p1', { type: 'report', n: 1, report: { ...emptyReport(), ...r } }, d.startsAt + 5000)
    expect(send({ hits: [n + 5, 5, 0, 0] })).toBe(s)
    expect(send({ hits: [1.5, 0, 0, 0] })).toBe(s)
    expect(send({ hits: [-1, 0, 0, 0] })).toBe(s)
    const t = send({ hits: [10, 0, 0, 0] })
    expect(judged(t.dance!.reports.p1)).toBe(10)
    expect(send({ hits: [4, 0, 0, 0] }, t)).toBe(t)
  })
  it('gives the leader points for a figure the others could not follow', () => {
    let r = go(room(3))
    const lead = r.dance!.figs[0].leader!
    for (const id of r.dance!.dancers) r = act(r, id, { type: 'report', n: 1, report: perfect(r.dance!, id, id === lead ? [100, 0, 0] : [40, 0, 0]) })
    const lines = standings(r.dance!, Infinity)
    expect(lines[0]).toMatchObject({ id: lead, bonus: 50 })
    expect(lines[1].bonus).toBe(0)
  })
  it('ends when everybody is done, or soon after the music', () => {
    let s = go(room(2))
    const end = LEAD_IN + sheet('landler').ms
    s = act(s, 'p0', { type: 'report', n: 1, report: perfect(s.dance!, 'p0'), done: true }, end - 100)
    s = tick(s, end + 500)
    expect(s.dance!.result).toBeNull()
    s = tick(s, end + 5000)
    expect(s.dance!.result!.map((l) => l.id)).toEqual(['p0', 'p1'])
    expect(s.tally.p0).toMatchObject({ songs: 1, wins: 1 })
    expect(s.tally.p1.wins).toBe(0)
  })
  it('has company that dances well enough, but can be beaten', () => {
    const s = go(room(1, 3)), d = s.dance!
    const got = [0, 1, 2].map((i) => points(botReport(d, botId(i), Infinity), slapsOf(d, botId(i)).length, 'normal'))
    for (const p of got) expect(p).toBeGreaterThan(300), expect(p).toBeLessThan(880)
    // Counts only grow while the song goes on.
    let last = -1
    for (let ms = 0; ms < 90_000; ms += 5000) {
      const n = judged(botReport(d, botId(0), ms))
      expect(n).toBeGreaterThanOrEqual(last)
      last = n
    }
  })
})
