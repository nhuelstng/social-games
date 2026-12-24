// Puts strokes on a canvas so that they look like ink: the line is a bit broader
// across the nib than along it, starts and ends thinner, and is drawn as many
// short pieces of slightly different width. All from the geometry, so the same
// drawing looks the same on every phone and in the saved letter.
import { bend, curve, GRID, lengthOf, RUBBER, type Stroke } from '../../game/stille-post/ink'

export const PAPER = '#fffaf0'
export const COLOUR_NAMES = ['Ink', 'Red', 'Yellow', 'Green', 'Blue', 'Brown', 'Pink'] as const
export const PALETTE = ['#23262f', '#c62f26', '#f2b50c', '#4c8c3a', '#2467b0', '#7d4b2a', '#ef9f9a'] as const
export const SIZE_NAMES = ['Fine', 'Medium', 'Broad'] as const
/** Line width in grid units. */
export const WIDTHS = [8, 18, 44] as const
const RUBBER_WIDTHS = [26, 56, 110] as const
/** How much the direction of the line changes its width. */
const NIB = [0.26, 0.22, 0.08] as const

export const widthOf = (s: Pick<Stroke, 'colour' | 'size'>) => (s.colour === RUBBER ? RUBBER_WIDTHS : WIDTHS)[s.size]

/** Sets the canvas to the sharpness of the screen; drawing is then in grid units. */
export function prepare(canvas: HTMLCanvasElement, css: number): CanvasRenderingContext2D {
  const px = Math.max(1, Math.round(css * Math.min(3, devicePixelRatio || 1)))
  if (canvas.width !== px) canvas.width = canvas.height = px
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(px / GRID, 0, 0, px / GRID, 0, 0)
  return ctx
}

export const wipe = (ctx: CanvasRenderingContext2D) => ctx.clearRect(0, 0, GRID, GRID)

const taper = (d: number, over: number) => {
  const t = Math.min(1, d / over)
  return 0.42 + 0.58 * t * (2 - t)
}

/** A pen on the paper. Feed it the smooth line piece by piece. */
export class Nib {
  private run = 0
  private w: number
  private base: number
  private rub: boolean
  constructor(
    private ctx: CanvasRenderingContext2D,
    private s: Pick<Stroke, 'colour' | 'size'>,
    public x: number,
    public y: number,
  ) {
    this.base = widthOf(s)
    this.rub = s.colour === RUBBER
    this.w = this.base * 0.7
  }

  private ready() {
    const { ctx, rub, s } = this
    ctx.globalCompositeOperation = rub ? 'destination-out' : 'source-over'
    ctx.strokeStyle = ctx.fillStyle = rub ? '#000' : PALETTE[s.colour]
    ctx.lineCap = 'round'
  }

  dot() {
    this.ready()
    this.ctx.beginPath()
    this.ctx.arc(this.x, this.y, this.base * (this.rub ? 0.5 : 0.62), 0, 7)
    this.ctx.fill()
    this.done()
  }

  /** `left` = how much line is still to come, if known: it gets thinner towards the end. */
  to(x: number, y: number, left = Infinity) {
    const { ctx, base, rub, s } = this
    const dx = x - this.x
    const dy = y - this.y
    const d = Math.hypot(dx, dy)
    if (!d) return
    this.run += d
    if (rub) this.w = base
    else {
      const over = Math.min(base * 2, 46)
      const across = Math.abs(dx + dy) / d / Math.SQRT2 // 1 across the nib, 0 along it
      const want = base * (1 - NIB[s.size] + 2 * NIB[s.size] * across) * Math.min(taper(this.run, over), taper(left, over))
      this.w += (want - this.w) * Math.min(1, d / (base * 0.6 + 2))
    }
    this.ready()
    ctx.lineWidth = this.w
    ctx.beginPath()
    ctx.moveTo(this.x, this.y)
    ctx.lineTo(x, y)
    ctx.stroke()
    this.x = x
    this.y = y
    this.done()
  }

  /** The newest bit of a line that is still being drawn; the curve goes over it a moment later. */
  hint(x: number, y: number) {
    const { ctx } = this
    this.ready()
    ctx.lineWidth = this.w
    ctx.beginPath()
    ctx.moveTo(this.x, this.y)
    ctx.lineTo(x, y)
    ctx.stroke()
    this.done()
  }

  private done() {
    this.ctx.globalCompositeOperation = 'source-over'
  }
}

export function paintStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  const line = curve(s.pts)
  const nib = new Nib(ctx, s, line[0], line[1])
  if (line.length < 4) return nib.dot()
  let left = lengthOf(line)
  for (let i = 2; i < line.length; i += 2) {
    left -= Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1])
    nib.to(line[i], line[i + 1], left)
  }
}

export function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[]) {
  wipe(ctx)
  for (const s of strokes) paintStroke(ctx, s)
}

/** A stroke under the finger. `pts` grows; `draw` adds what is new. */
export class LiveStroke {
  readonly pts: number[]
  readonly since = performance.now()
  private nib: Nib
  private bent = 0
  constructor(
    ctx: CanvasRenderingContext2D,
    readonly pen: Pick<Stroke, 'colour' | 'size'>,
    x: number,
    y: number,
  ) {
    this.pts = [x, y]
    this.nib = new Nib(ctx, pen, x, y)
  }
  draw() {
    const n = this.pts.length / 2
    const out: number[] = []
    // the direction in a point depends on the one after it, so the curve stays two behind
    while (this.bent < n - 2) bend(this.pts, this.bent++, out)
    for (let i = 0; i < out.length; i += 2) this.nib.to(out[i], out[i + 1])
    if (n > 1) this.nib.hint(this.pts[n * 2 - 2], this.pts[n * 2 - 1])
    else this.nib.dot()
  }
}

/** Draws a picture again, stroke by stroke, in fast motion. */
export class Replay {
  readonly ms: number
  private lines: { s: Stroke; line: number[]; from: number; length: number }[] = []
  private total = 0
  private i = 0
  private k = 2
  private spent = 0
  private nib: Nib | null = null
  /** Where the pen is, in grid units. */
  tip: [number, number] = [GRID / 2, GRID / 2]

  constructor(
    private ctx: CanvasRenderingContext2D,
    strokes: readonly Stroke[],
  ) {
    for (const s of strokes) {
      const line = curve(s.pts)
      const length = lengthOf(line)
      // every stroke costs a little extra: lifting the pen
      this.lines.push({ s, line, from: this.total, length })
      this.total += length + 90
    }
    this.ms = Math.min(6500, Math.max(1600, 900 + this.total * 0.32))
    wipe(ctx)
  }

  /** Draws up to `t` (0..1). True once everything is there. */
  to(t: number): boolean {
    const upTo = this.total * Math.min(1, t)
    for (; this.i < this.lines.length; this.i++) {
      const { s, line, from, length } = this.lines[this.i]
      if (t < 1 && from > upTo) return false
      if (!this.nib) {
        this.nib = new Nib(this.ctx, s, line[0], line[1])
        this.k = 2
        this.spent = 0
        this.tip = [line[0], line[1]]
        if (line.length < 4) this.nib.dot()
      }
      for (; this.k < line.length; this.k += 2) {
        if (t < 1 && from + this.spent > upTo) return false
        const x = line[this.k]
        const y = line[this.k + 1]
        this.spent += Math.hypot(x - this.nib.x, y - this.nib.y)
        this.nib.to(x, y, length - this.spent)
        this.tip = [x, y]
      }
      this.nib = null
    }
    return true
  }
}
