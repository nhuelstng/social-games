// Drawings travel as strokes in a short string, never as pictures: a drawing is
// 1 to 6 kB instead of 100, stays sharp on every screen, and can be drawn again
// line by line in the reveal.
//
// One stroke is a header character (colour and size) followed by its points, the
// first absolute, the rest as steps from the one before. A number takes one
// character up to ±30 and two beyond that. Strokes are joined with "|". The
// alphabet has nothing in it that JSON would have to escape.
//
// Everything here is pure geometry without a canvas, so host, phones and tests
// share it. What comes in over the wire goes through `inkOk` first.

/** The paper is GRID units wide and high, whatever the screen. */
export const GRID = 1000
export const COLOURS = 7
/** The colour index that rubs out instead of drawing. */
export const RUBBER = COLOURS
export const SIZES = 3
/**
 * Longest drawing in characters. Ten players on the whole trip make 40 drawings
 * and at most 5 drafts: 630 kB in the host's storage if everybody fills the paper.
 */
export const MAX_INK = 14_000

export interface Stroke {
  colour: number
  size: number
  /** x, y, x, y … in grid units */
  pts: number[]
}

// Printable ASCII without `"` and `\` (JSON escapes them), `|` (ours) and `<`.
const ABC = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter((c) => !'"\\|<'.includes(c)).join('')
const BASE = ABC.length // 90
const SHORT = 60
const LONGEST = SHORT + (BASE - SHORT) * BASE - 1
const VALUE = new Int16Array(128).fill(-1)
;[...ABC].forEach((c, i) => (VALUE[c.charCodeAt(0)] = i))

const put = (v: number) => (v < SHORT ? ABC[v] : ABC[SHORT + Math.floor((v - SHORT) / BASE)] + ABC[(v - SHORT) % BASE])
const zigzag = (v: number) => (v < 0 ? -2 * v - 1 : 2 * v)
const unzig = (v: number) => (v & 1 ? -(v + 1) / 2 : v / 2)

export function encodeStroke({ colour, size, pts }: Stroke): string {
  let out = ABC[colour * SIZES + size] + put(pts[0]) + put(pts[1])
  for (let i = 2; i < pts.length; i += 2) out += put(zigzag(pts[i] - pts[i - 2])) + put(zigzag(pts[i + 1] - pts[i - 1]))
  return out
}

export const encodeInk = (strokes: readonly Stroke[]) => strokes.map(encodeStroke).join('|')

/** The strokes, or null if this isn't a drawing. Never throws. */
export function decodeInk(ink: string): Stroke[] | null {
  if (!ink) return []
  const strokes: Stroke[] = []
  let at = 0
  const digit = () => (at < ink.length ? (VALUE[ink.charCodeAt(at++)] ?? -1) : -1)
  const number = () => {
    const a = digit()
    if (a < SHORT) return a
    const b = digit()
    return b < 0 ? -1 : SHORT + (a - SHORT) * BASE + b
  }
  while (at < ink.length) {
    const head = digit()
    if (head < 0 || head >= (COLOURS + 1) * SIZES) return null
    const pts: number[] = []
    let x = 0
    let y = 0
    do {
      const a = number()
      const b = number()
      if (a < 0 || b < 0 || a > LONGEST || b > LONGEST) return null
      x = pts.length ? x + unzig(a) : a
      y = pts.length ? y + unzig(b) : b
      if (x < 0 || y < 0 || x > GRID || y > GRID) return null
      pts.push(x, y)
    } while (at < ink.length && ink[at] !== '|')
    if (at < ink.length && ++at === ink.length) return null // a "|" with nothing after it
    strokes.push({ colour: Math.floor(head / SIZES), size: head % SIZES, pts })
  }
  return strokes
}

/** Is this, straight from the wire, a drawing with something on it that fits the budget? */
export function inkOk(x: unknown): x is string {
  if (typeof x !== 'string' || !x || x.length > MAX_INK) return false
  return !!decodeInk(x)?.some((s) => s.colour !== RUBBER)
}

// ---------- from finger to stroke ----------

const clamp = (v: number) => Math.min(GRID, Math.max(0, Math.round(v)))
/** Points are never further apart than this, so long lines can't bulge between them. */
const MAX_GAP = 110

/**
 * Leaves out every point the line does without (Douglas-Peucker), and rounds to
 * the grid. `slack` = how far off the line may be, in grid units: 1 is less than
 * half a pixel on a phone.
 */
export function simplify(raw: readonly number[], slack = 1): number[] {
  const n = raw.length / 2
  const keep = new Uint8Array(n)
  keep[0] = keep[n - 1] = 1
  const todo: [number, number][] = [[0, n - 1]]
  while (todo.length) {
    const [a, b] = todo.pop()!
    if (b - a < 2) continue
    const ax = raw[a * 2]
    const ay = raw[a * 2 + 1]
    const dx = raw[b * 2] - ax
    const dy = raw[b * 2 + 1] - ay
    const len2 = dx * dx + dy * dy
    let far = 0
    let worst = -1
    for (let i = a + 1; i < b; i++) {
      const px = raw[i * 2] - ax
      const py = raw[i * 2 + 1] - ay
      const t = len2 ? Math.min(1, Math.max(0, (px * dx + py * dy) / len2)) : 0
      const d = Math.hypot(px - t * dx, py - t * dy)
      if (d > worst) (worst = d), (far = i)
    }
    if (worst <= slack) {
      if (len2 <= MAX_GAP * MAX_GAP) continue
      far = (a + b) >> 1
    }
    keep[far] = 1
    todo.push([a, far], [far, b])
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    if (!keep[i]) continue
    const x = clamp(raw[i * 2])
    const y = clamp(raw[i * 2 + 1])
    const l = out.length
    if (!l || out[l - 2] !== x || out[l - 1] !== y) out.push(x, y)
  }
  return out
}

// ---------- from stroke to line ----------

/** A turn sharper than this (cosine) is a corner and stays one. */
const CORNER = Math.cos((68 * Math.PI) / 180)

/** Direction of the curve in point `i`, for a neighbour `d` away in curve time; null at ends and corners. */
function tangent(p: readonly number[], i: number): [number, number] | null {
  const n = p.length / 2
  if (i <= 0 || i >= n - 1) return null
  const ax = p[i * 2] - p[i * 2 - 2]
  const ay = p[i * 2 + 1] - p[i * 2 - 1]
  const bx = p[i * 2 + 2] - p[i * 2]
  const by = p[i * 2 + 3] - p[i * 2 + 1]
  const la = Math.hypot(ax, ay)
  const lb = Math.hypot(bx, by)
  if (!la || !lb || ax * bx + ay * by < CORNER * la * lb) return null
  const da = Math.sqrt(la)
  const db = Math.sqrt(lb)
  return [ax / da - (ax + bx) / (da + db) + bx / db, ay / da - (ay + by) / (da + db) + by / db]
}

/**
 * The smooth line from point `i` to `i + 1` (centripetal Catmull-Rom), as steps of
 * a few units appended to `out`, without its first point.
 */
export function bend(p: readonly number[], i: number, out: number[]) {
  const x0 = p[i * 2]
  const y0 = p[i * 2 + 1]
  const dx = p[i * 2 + 2] - x0
  const dy = p[i * 2 + 3] - y0
  const len = Math.hypot(dx, dy)
  if (!len) return
  const d = Math.sqrt(len)
  const a = tangent(p, i)
  const b = tangent(p, i + 1)
  let ax = a ? a[0] * d : dx
  let ay = a ? a[1] * d : dy
  let bx = b ? b[0] * d : dx
  let by = b ? b[1] * d : dy
  // towards an end or a corner the curve simply runs out
  if (!a && b) (ax = (3 * dx - bx) / 2), (ay = (3 * dy - by) / 2)
  if (a && !b) (bx = (3 * dx - ax) / 2), (by = (3 * dy - ay) / 2)
  const steps = Math.min(40, Math.ceil(len / 5))
  for (let k = 1; k <= steps; k++) {
    const t = k / steps
    const u = 1 - t
    const h1 = t * u * u
    const h2 = -t * t * u
    const e = t * t * (3 - 2 * t)
    out.push(x0 + dx * e + ax * h1 + bx * h2, y0 + dy * e + ay * h1 + by * h2)
  }
}

/** The whole smooth line of a stroke. */
export function curve(p: readonly number[]): number[] {
  const out = [p[0], p[1]]
  for (let i = 0; i < p.length / 2 - 1; i++) bend(p, i, out)
  return out
}

export function lengthOf(p: readonly number[]): number {
  let sum = 0
  for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
  return sum
}
