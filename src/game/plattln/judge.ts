// How well was that slapped? Runs on the device of whoever is slapping.
import { emptyReport, type Report, WORTH } from './game'
import { CLAP, FIG_BARS, figSlots, FIGS, sheet, type Slap, type SongId } from './songs'

/** How far off a slap may be, in ms: spot on, good, just about. */
export const WINDOW = [50, 100, 150] as const
/** The other hand of a clap may be this late or early. */
const BOTH = 120

export type Verdict = { kind: 0 | 1 | 2; err: number; slap: Slap } | { kind: 'stray' } | null

export class Judge {
  private todo: Slap[]
  private lastClap = -1e9
  private readonly r: Report
  private readonly fig = Array.from({ length: FIGS }, () => ({ n: 0, got: 0 }))
  /** How early or late, for getting to know the device. */
  readonly errs: number[] = []

  constructor(slaps: readonly Slap[], from: Report = emptyReport()) {
    this.todo = [...slaps]
    this.r = structuredClone(from)
  }

  /** The figures become known on the way. What is over by `ms` stays as it is. */
  learn(slaps: readonly Slap[], ms: number) {
    const open = new Set(this.todo.map((s) => `${s.t} ${s.lane}`))
    this.todo = slaps.filter((s) => s.t > ms + WINDOW[2] || open.has(`${s.t} ${s.lane}`))
  }

  /** What is still to come, for drawing. */
  get ahead(): readonly Slap[] {
    return this.todo
  }

  tap(lane: number, ms: number, free = false): Verdict {
    let best: Slap | null = null
    for (const s of this.todo) {
      if (s.t > ms + WINDOW[2]) break
      if (s.lane !== lane && s.lane !== CLAP) continue
      if (Math.abs(s.t - ms) <= WINDOW[2] && (!best || Math.abs(s.t - ms) < Math.abs(best.t - ms))) best = s
    }
    if (!best) {
      if (free || Math.abs(ms - this.lastClap) < BOTH) return null
      this.r.stray++
      this.r.streak = 0
      return { kind: 'stray' }
    }
    const err = ms - best.t, off = Math.abs(err)
    const kind = off <= WINDOW[0] ? 0 : off <= WINDOW[1] ? 1 : 2
    if (best.lane === CLAP) this.lastClap = ms
    this.errs.push(err)
    this.count(best, kind)
    return { kind, err, slap: best }
  }

  /** Slaps whose time is over. */
  sweep(ms: number): Slap[] {
    const late = this.todo.filter((s) => s.t < ms - WINDOW[2])
    for (const s of late) this.count(s, 3)
    return late
  }

  private count(s: Slap, k: 0 | 1 | 2 | 3) {
    this.todo = this.todo.filter((x) => x !== s)
    this.r.hits[k]++
    this.r.streak = k === 3 ? 0 : this.r.streak + 1
    this.r.best = Math.max(this.r.best, this.r.streak)
    const f = this.fig[s.fig]
    if (!f) return
    f.n++
    f.got += WORTH[k]
    if (!this.todo.some((x) => x.fig === s.fig)) this.r.figs[s.fig] = Math.round(f.got / f.n)
  }

  report(): Report {
    return structuredClone(this.r)
  }
  get streak() {
    return this.r.streak
  }
}

/** Writes down the figure somebody is making up. */
export class Recorder {
  private readonly slots: { t: number; c: string; at: number }[] = []
  constructor(readonly song: SongId, readonly fig: number) {
    for (const b of sheet(song).bars.filter((b) => b.fig === fig).slice(0, FIG_BARS))
      for (let i = 0; i < b.slots; i++) this.slots.push({ t: b.t + i * b.slot, c: '.', at: 0 })
  }
  /** Notes a slap at the nearest eighth. False if it is outside the figure. */
  tap(lane: number, ms: number): boolean {
    const { slots } = this, width = slots[1].t - slots[0].t
    let best = slots[0]
    for (const s of slots) if (Math.abs(s.t - ms) < Math.abs(best.t - ms)) best = s
    if (Math.abs(best.t - ms) > width) return false
    best.c = lane === CLAP || (best.c !== '.' && best.c !== `${lane}` && ms - best.at < 90) ? 'c' : `${lane}`
    best.at = ms
    return true
  }
  pattern() {
    return this.slots.map((s) => s.c).join('').padEnd(figSlots(this.song), '.')
  }
}
