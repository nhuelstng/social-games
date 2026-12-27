// The jukebox: turns pieces into an evening. A piece comes round with its parts in
// another order and other people playing each time, and after a few rounds the next one
// has its turn. `program` decides that and is pure; `Jukebox` puts it on an audio clock.
import { home, type Inst, parse } from '../../game/plattln/songs'
import { arrange, type How } from './arrange'
import { fits, Orchestra } from './instruments'
import { type Piece, PIECES, styleOf, suits } from './pieces'
import { type Measure, tones } from './theory'

type Part = 'a' | 'b' | 'c'
export interface Cue {
  piece: Piece
  bar: Measure
  how: How
  /** Which part this belongs to; '' for the bars in between. */
  part: Part | ''
}

const parts = (p: Piece) => (p.c ? (['a', 'b', 'c'] as const) : (['a', 'b'] as const))
const keyOf = (p: Piece, x: Part | '') => p.key + (x === 'c' ? (p.trio ?? 0) : 0)

/** Who can play this part, in this key. */
function players(p: Piece, x: Part, shift: number): Inst[] {
  const m = parse(p[x]!).bars.flatMap((b) => tones({ ...b, slots: b.notes.length, at: 0, key: 0 }).map((n) => n.m + keyOf(p, x) + shift))
  const all = [...new Set([p.band[x] ?? p.band.a, ...p.more])].filter((i) => m.every((n) => fits(i, n)))
  return all.length ? all : [p.band[x] ?? p.band.a]
}

/** Bar after bar, for as long as somebody listens. */
export function* program(pool: readonly Piece[], rng: () => number): Generator<Cue> {
  const pick = <T>(l: readonly T[]) => l[Math.floor(rng() * l.length)]
  let bag: Piece[] = [], piece: Piece | null = null, shift = 0
  for (;;) {
    // Everything once before anything twice, and never the same one twice in a row.
    if (!bag.length) bag = [...pool]
    const next: Piece = pick(bag.length > 1 ? bag.filter((p) => p !== piece) : bag)
    bag = bag.filter((p) => p !== next)
    // The only piece moves to another key instead.
    shift = next === piece ? pick([-2, 0, 1, 2].filter((x) => x !== shift)) : 0
    piece = next
    const p = next, [one, five] = home(p), two = ![p.a, p.b].some((t) => parse(t).bars.some((b) => b.notes.length > 4))
    const slots = parse(p.a).bars[0].notes.length
    const base = { pah: p.band.pah, bass: p.band.bass, style: p.comp, two }
    const idle = (at: number, last = false): Cue => ({ piece: p, part: '', how: { ...base, lead: null, drums: null }, bar: { slots, at, chord: at % 2 && !last ? five : one, key: p.key + shift, notes: [] } })
    let before: Cue[] = [idle(0), idle(1)]
    const rounds = 5 + Math.floor(rng() * 3), had: Part[] = [], heard = new Map<Part, Inst>()
    for (let i = 0; i < rounds; i++) {
      const open = parse(p[had[had.length - 1] ?? 'a']!).bars[7].chord === five
      const last = i === rounds - 1
      // Begins and ends with the first tune; what stops on the way home has to go there.
      const choice = i === 0 || last || (open && had.length) ? (['a'] as const) : parts(p).filter((x) => !(had[had.length - 1] === x && had[had.length - 2] === x) && (x !== 'a' || had[had.length - 1] !== 'a' || rng() < 0.4))
      const x: Part = pick(choice.length ? choice : parts(p))
      const who = players(p, x, shift), lead = pick(who.length > 1 ? who.filter((w) => w !== heard.get(x)) : who)
      had.push(x)
      heard.set(x, lead)
      const full = last || (i > 1 && rng() < 0.3), loner = i > 0 && !full && rng() < 0.2
      const how: How = {
        ...base,
        lead,
        pah: loner && p.comp !== 'pluck' ? null : base.pah,
        second: full || (i > 0 && rng() < 0.6) ? p.band.second : null,
        twin: full && who.length > 1 && lead !== 'tuba' ? who.find((w) => w !== lead) : null,
        fill: rng() < 0.7 ? p.band.fill : null,
        drums: i > 0 && !loner && (full || rng() < 0.65) ? p.band.drums : null,
        full,
      }
      const { up, bars } = parse(p[x]!), key = keyOf(p, x) + shift
      const end = before[before.length - 1]
      if (up.length) {
        end.bar = { ...end.bar, up: { notes: up, key, tune: x } }
        end.how = { ...end.how, next: lead }
      }
      yield* before
      before = bars.map((b, at) => ({ piece: p, part: x, how, bar: { ...b, at, slots: b.notes.length, key } }))
      // Now and then everybody listens to the bass for two bars.
      if (!last && !(parse(p[x]!).bars[7].chord === five) && rng() < 0.25) {
        yield* before
        before = [idle(0), idle(1)]
      }
    }
    yield* before
    // A last chord and a breath.
    yield idle(0, true)
    if (pool.length > 1) yield { ...idle(0, true), how: { ...base, pah: null, bass: null, lead: null }, bar: { slots, at: 8, chord: one, key: 0, notes: [] } }
  }
}

/** What to play for a choice. `auto` follows the game; anything unknown does too. */
export function poolFor(choice: string, game: string): readonly Piece[] {
  if (choice === 'any') return PIECES
  const one = PIECES.filter((p) => p.id === choice)
  if (one.length) return one
  const style = styleOf(choice)?.id ?? suits(game)
  return PIECES.filter((p) => p.style === style)
}

/** Bars are put on the clock this long before they sound; hidden pages and busy phones are late. */
const AHEAD = 1.2

export class Jukebox {
  private band: Orchestra | null = null
  private run: Generator<Cue> | null = null
  private ready: Cue | null = null
  private at = 0
  private want = ''
  /** What is playing now. */
  piece: Piece | null = null
  onPiece: (() => void) | null = null
  /** Above 1 is faster. */
  pace = 1

  /** `room`: with reverb. Leave it out where something else needs the processor. */
  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode, private readonly room = true) {}

  /** Plays this from now on. Asking for what is already playing changes nothing. */
  play(choice: string, game: string) {
    const pool = poolFor(choice, game), want = pool.map((p) => p.id).join()
    if (want === this.want) return
    this.start(want, pool)
  }
  /** On to something else, within the same choice. */
  skip() {
    const pool = PIECES.filter((p) => this.want.split(',').includes(p.id)), rest = pool.filter((p) => p !== this.piece)
    if (!pool.length) return
    const next = program(pool, Math.random)
    if (rest.length) {
      // The first bar tells which piece it is; take a program that starts elsewhere.
      let run = next, first = run.next().value as Cue
      for (let i = 0; i < 40 && first.piece === this.piece; i++) (run = program(pool, Math.random)), (first = run.next().value as Cue)
      this.start(this.want, pool, run, first)
    } else this.start(this.want, pool, next)
  }
  private start(want: string, pool: readonly Piece[], run = program(pool, Math.random), first: Cue | null = null) {
    this.stop()
    this.want = want
    this.run = run
    this.ready = first
    this.at = this.ctx.currentTime + 0.25
    this.tick()
  }
  stop() {
    this.band?.stop(0.4)
    this.band = this.run = this.ready = null
    this.want = ''
    this.show(null)
  }
  get playing() {
    return !!this.run
  }
  private show(p: Piece | null) {
    if (this.piece === p) return
    this.piece = p
    this.onPiece?.()
  }

  /** Call this a few times a second. */
  tick(ahead = AHEAD) {
    if (!this.run) return
    const now = this.ctx.currentTime
    // After a long break it goes on where it was.
    if (this.at < now) this.at = now + 0.05
    this.band ??= new Orchestra(this.ctx, this.out, this.room)
    while (this.at < now + ahead) {
      const c = this.ready ?? (this.run.next().value as Cue)
      this.ready = null
      this.show(c.piece)
      const e = 30 / c.piece.bpm / this.pace
      for (const h of arrange(c.bar, c.how)) this.band.play(h, Math.max(now, this.at + h.at * e + (h.role === 'drum' ? 0 : Math.random() * 0.006)), h.len * e)
      this.at += c.bar.slots * e
    }
  }
}
