// What this device shows of the match: the slide it is working out at the moment, or how
// everything lies. The thrower's own slide starts under the thumb, before the host has
// said anything; it comes out the same, and if the host saw something else, that is played.
import { type Match, replay, type SlideOf } from '../../game/eisstock/game'
import { type Bang, DT, type Lay, type Mover, type Shot, Slide } from '../../game/eisstock/ice'
import type { Thing } from './scene'

/** Everything lies still: so long to look at it. */
const LOOK = 0.7

export class Run {
  private slide: Slide | null = null
  private info: SlideOf | null = null
  private acc = 0
  private still = 0
  /** The last slide that was started here. */
  private shown: number
  /** Thrown here, and the host has not said so yet. */
  private mine = false
  private sent = 0
  private turns = new Map<string, number>()
  private gone = new Map<string, { t: number; b: Mover }>()
  private end: number

  constructor(private m: Match, now: number) {
    this.shown = 0
    this.end = m.end
    const s = m.slide
    // Came in the middle of a slide: jump to where it is now. An old one is over.
    if (s && now - s.at < s.ms) {
      this.start(s)
      for (let i = Math.floor((now - s.at) / 1000 / DT); i > 0 && !this.slide!.done; i--) this.slide!.step()
    } else this.shown = s?.n ?? 0
  }

  get busy() {
    return !!this.slide && this.still < LOOK
  }
  get moving() {
    return !!this.slide && !this.slide.done
  }
  get thrown() {
    return this.slide?.own ?? null
  }
  /** Whose slide is shown, or was last. */
  get last() {
    return this.info
  }

  sync(m: Match, now: number) {
    this.m = m
    if (m.end !== this.end) {
      this.end = m.end
      this.turns.clear()
      this.gone.clear()
    }
    const s = m.slide
    if (!s || s.n < this.shown) return
    if (s.n > this.shown) {
      if (now - s.at < s.ms + 4000) this.start(s)
      else this.shown = s.n
    } else if (this.mine) {
      this.mine = false
      const { shot, sweeps } = this.info!
      if (JSON.stringify([shot, sweeps]) !== JSON.stringify([s.shot, s.sweeps])) this.start(s)
    }
  }
  /** My own throw. */
  throwNow(shot: Shot, now: number) {
    const { m } = this, { turn } = m
    this.start({ n: turn.n, seat: turn.seat, id: m.each * m.sides - m.left.reduce((a, b) => a + b, 0), before: m.lay, shot, wind: turn.wind, sweeps: turn.sweeps.map(({ x, y }) => ({ x, y })), at: now, ms: 0 })
    this.mine = true
    this.sent = now
  }
  private start(s: SlideOf) {
    this.info = s
    this.shown = s.n
    this.slide = replay(this.m, s)
    this.acc = this.still = 0
    this.mine = false
  }

  /** Time passes; returns what happened. */
  update(dt: number, now: number): Bang[] {
    const { slide } = this, bangs: Bang[] = []
    for (const g of this.gone.values()) g.t += dt
    // The host never heard of my throw: it is still my turn, so pick it up again.
    if (this.mine && now - this.sent > 7000 && this.m.stage === 'aim' && this.m.turn.n === this.shown) {
      this.mine = false
      this.slide = this.info = null
      this.shown--
    }
    if (!slide) return bangs
    if (slide.done) {
      this.still += dt
      return bangs
    }
    // Whoever hears of it late plays it a little quicker, to be done with the others.
    const behind = this.info!.at + slide.steps * DT * 1000 < now - 350
    this.acc += Math.min(dt, 0.25) * (behind && !this.mine ? 1.15 : 1)
    while (this.acc >= DT && !slide.done) {
      this.acc -= DT
      slide.step()
      for (const b of slide.bangs) {
        bangs.push(b)
        if (b.k !== 'hit') continue
        // A knock off the middle sets things turning. Only to look at.
        for (const [kind, id] of [[b.a, b.ia], [b.b, b.ib]] as const) {
          const x = slide.all.find((q) => q.kind === kind && q.id === id)!
          if (kind === 'stock') this.spins.set(this.key(kind, id), (b.x - x.x) * 26 * Math.min(4, b.v))
        }
      }
    }
    for (const b of slide.all) {
      const k = this.key(b.kind, b.id), v = Math.sqrt(b.vx * b.vx + b.vy * b.vy)
      if (v > 0) this.turns.set(k, (this.turns.get(k) ?? 0) + (-b.w * 5 + (this.spins.get(k) ?? 0)) * Math.min(1, v / 2.5) * dt)
      if (b.gone && !this.gone.has(k)) this.gone.set(k, { t: 0, b: { ...b } })
    }
    return bangs
  }
  private spins = new Map<string, number>()

  private key = (kind: string, id: number) => (kind === 'stock' ? `${this.end}:${id}` : kind)

  /** How it lies, once the slide is over. */
  get lay(): Lay {
    const { m } = this
    return this.slide && (this.mine || m.slide?.n !== this.shown) ? this.slide.lay() : m.lay
  }
  things(): Thing[] {
    const thing = (kind: Thing['kind'], id: number, side: number, x: number, y: number): Thing => ({ key: this.key(kind, id), kind, side, x, y, turn: this.turns.get(this.key(kind, id)) ?? 0 })
    const out: Thing[] = []
    if (this.slide && !this.slide.done) {
      for (const b of this.slide.all) if (!b.gone) out.push(thing(b.kind, b.id, b.side, b.x, b.y))
    } else {
      const { lay } = this
      out.push(thing('daube', -1, -1, lay.daube.x, lay.daube.y), ...lay.stocks.map((s) => thing('stock', s.id, s.side, s.x, s.y)))
      if (lay.duck) out.push(thing('duck', -2, -1, lay.duck.x, lay.duck.y))
    }
    for (const [key, { t, b }] of this.gone) if (!out.some((o) => o.key === key)) out.push({ key, kind: b.kind, side: b.side, x: b.x, y: b.y, turn: this.turns.get(key) ?? 0, gone: t + 0.001, vx: b.vx, vy: b.vy })
    return out
  }
}
