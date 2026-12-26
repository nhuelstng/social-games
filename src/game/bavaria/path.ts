// Finding a way over the tiles. Everything here is derived from the state, so it is
// never saved: which tiles are blocked, and scratch space for the search.
import { FORD, GRASS, type Land } from './land'

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const
const DIAG = Math.SQRT2

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Distance from a point to a box; 0 inside. */
export function gap(x: number, y: number, b: Box) {
  const dx = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0, dy = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0
  return Math.sqrt(dx * dx + dy * dy)
}

export class Grid {
  readonly n: number
  /** Things that stand on a tile; 0 = free. Water and rock never go away. */
  readonly solid: Uint8Array
  private cost: Float64Array
  private from: Int32Array
  private stamp: Int32Array
  private shut: Int32Array
  private run = 0
  private heapI: Int32Array
  private heapF: Float64Array
  private size = 0

  constructor(readonly land: Land) {
    const m = land.n * land.n
    this.n = land.n
    this.solid = Uint8Array.from(land.tiles, (t) => (t === GRASS || t === FORD ? 0 : 1))
    this.cost = new Float64Array(m)
    this.from = new Int32Array(m)
    this.stamp = new Int32Array(m)
    this.shut = new Int32Array(m)
    this.heapI = new Int32Array(m * 8)
    this.heapF = new Float64Array(m * 8)
  }
  /** Is this spot off limits? Outside counts as well. */
  blocked(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    return !(i >= 0 && j >= 0 && i < this.n && j < this.n) || this.solid[j * this.n + i] > 0
  }
  ford(x: number, y: number) {
    return this.land.tiles[Math.floor(y) * this.n + Math.floor(x)] === FORD
  }
  /** The free tile next to a spot, itself if it is free. */
  nearest(x: number, y: number, max = 12): { x: number; y: number } | null {
    if (!this.blocked(x, y)) return { x, y }
    const i = Math.floor(x), j = Math.floor(y)
    let best = Infinity, out = null
    for (let r = 1; r <= max && !out; r++)
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r || this.blocked(i + a, j + b)) continue
        const dx = i + a + 0.5 - x, dy = j + b + 0.5 - y, d = dx * dx + dy * dy
        if (d < best) (best = d), (out = { x: i + a + 0.5, y: j + b + 0.5 })
      }
    return out
  }
  /** Can somebody walk straight from here to there, shoulders included? */
  clear(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy)
    if (d < 0.01) return true
    const steps = Math.ceil(d * 4), sx = (-dy / d) * 0.28, sy = (dx / d) * 0.28
    for (let k = 1; k <= steps; k++) {
      const x = x0 + (dx * k) / steps, y = y0 + (dy * k) / steps
      if (this.blocked(x, y) || (k < steps && (this.blocked(x + sx, y + sy) || this.blocked(x - sx, y - sy)))) return false
    }
    return true
  }

  private push(i: number, f: number) {
    const { heapI: I, heapF: F } = this
    let k = this.size++
    while (k > 0) {
      const p = (k - 1) >> 1
      if (F[p] <= f) break
      ;(I[k] = I[p]), (F[k] = F[p])
      k = p
    }
    ;(I[k] = i), (F[k] = f)
  }
  private pop() {
    const { heapI: I, heapF: F } = this, top = I[0], i = I[--this.size], f = F[this.size]
    let k = 0
    for (;;) {
      let c = 2 * k + 1
      if (c >= this.size) break
      if (c + 1 < this.size && F[c + 1] < F[c]) c++
      if (F[c] >= f) break
      ;(I[k] = I[c]), (F[k] = F[c])
      k = c
    }
    ;(I[k] = i), (F[k] = f)
    return top
  }

  /**
   * Corners to walk to, one after the other, until within `reach` of the box; as close
   * as one can get if there is no way. [x, y, x, y, …]
   */
  route(x: number, y: number, box: Box, reach: number): number[] {
    const { n, cost, from, stamp, shut } = this, run = ++this.run
    const ahead = (i: number) => Math.max(0, gap((i % n) + 0.5, Math.floor(i / n) + 0.5, box) - reach)
    const start = Math.floor(y) * n + Math.floor(x)
    this.size = 0
    cost[start] = 0
    from[start] = -1
    stamp[start] = run
    this.push(start, ahead(start))
    let end = start, close = ahead(start)
    while (this.size) {
      const i = this.pop()
      if (shut[i] === run) continue
      shut[i] = run
      const h = ahead(i)
      if (h < close) (close = h), (end = i)
      if (h === 0) break
      const cx = i % n, cy = Math.floor(i / n)
      for (const [dx, dy] of DIRS) {
        const a = cx + dx, b = cy + dy
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const j = b * n + a
        if (this.solid[j] || shut[j] === run) continue
        // Not between two trees that touch at the corner.
        if (dx && dy && (this.solid[cy * n + a] || this.solid[b * n + cx])) continue
        const c = cost[i] + (dx && dy ? DIAG : 1) * (this.land.tiles[j] === FORD ? 1.6 : 1)
        if (stamp[j] === run && cost[j] <= c) continue
        stamp[j] = run
        cost[j] = c
        from[j] = i
        this.push(j, c + ahead(j))
      }
    }
    const tiles: number[] = []
    for (let i = end; i >= 0; i = from[i]) tiles.push(i)
    tiles.reverse()
    // Straighten: skip every corner one can see past.
    const out: number[] = []
    let ax = x, ay = y
    for (let k = 1; k < tiles.length; k++) {
      const next = k + 1 < tiles.length ? tiles[k + 1] : -1
      if (next >= 0 && this.clear(ax, ay, (next % n) + 0.5, Math.floor(next / n) + 0.5)) continue
      ax = (tiles[k] % n) + 0.5
      ay = Math.floor(tiles[k] / n) + 0.5
      out.push(ax, ay)
    }
    return out
  }
}
