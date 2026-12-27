// Where one can walk, on the ground and on top of the walls. Everything here follows from
// the state (which buildings stand where), so it is never saved.
//
// A place is a tile on one of two floors: 0 the ground, 1 the top of walls, towers and
// gatehouses. Up leads the way through one's own towers and gatehouses, or over a ladder,
// whoever put it there. Down one gets anywhere, on a rope.
import { FORD, type Land, ROCK, WATER } from './land'
import { type Box, gap } from '../bavaria/path'

export type { Box }
export { gap }
export const FREE = 0, SOLID = 1, WALL = 2, PALE = 3, GATE = 4, TOWER = 5, TREE = 6
const STEP = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const
const UP = 4, DOWN = 5
/** What it is worth to go around instead of through: on foot, and with a ram or trebuchet. */
const BREACH = [[0, 14, 46, 9, 40, 95], [0, 4, 11, 2, 7, 26]]

export interface Field {
  /** For every place, the next one towards the goal; -1 at the goal and where there is no way. */
  next: Int32Array
  cost: Float64Array
}

export class Ways {
  readonly n: number
  /** What stands on a tile, whose team it is, its id, and whether a ladder leans on it. */
  readonly kind: Uint8Array
  readonly team: Int8Array
  readonly ladder: Uint8Array
  /** Water and rock. */
  private never: Uint8Array
  /** Goes up whenever something changed. */
  version = 0
  private cost: Float64Array
  private from: Int32Array
  private stamp: Int32Array
  private shut: Int32Array
  private run = 0
  private heapI: Int32Array
  private heapF: Float64Array
  private size = 0
  private fields = new Map<string, { v: number; f: Field }>()

  constructor(private land: Land) {
    const m = land.n * land.n
    this.n = land.n
    this.kind = new Uint8Array(m)
    this.team = new Int8Array(m)
    this.ladder = new Uint8Array(m)
    this.never = Uint8Array.from(land.tiles, (t) => (t === WATER || t === ROCK ? 1 : 0))
    this.cost = new Float64Array(m * 2)
    this.from = new Int32Array(m * 2)
    this.stamp = new Int32Array(m * 2)
    this.shut = new Int32Array(m * 2)
    this.heapI = new Int32Array(m * 20)
    this.heapF = new Float64Array(m * 20)
  }
  set(i: number, kind: number, team = -1) {
    this.kind[i] = kind
    this.team[i] = team
    this.ladder[i] = 0
    this.version++
  }
  lean(i: number) {
    this.ladder[i] = 1
    this.version++
  }
  /** Can somebody of this team stand on tile `i`? */
  stands(i: number, l: number, team: number) {
    const k = this.kind[i]
    return l ? k === WALL || k === GATE || k === TOWER : !this.never[i] && (k === FREE || (k === GATE && this.team[i] === team))
  }
  tile = (x: number, y: number) => Math.floor(y) * this.n + Math.floor(x)
  inside = (x: number, y: number) => x >= 0 && y >= 0 && x < this.n && y < this.n
  blocked(x: number, y: number, l: number, team: number) {
    return !this.inside(x, y) || !this.stands(this.tile(x, y), l, team)
  }
  ford = (x: number, y: number) => this.land.tiles[this.tile(x, y)] === FORD
  private up(j: number, team: number) {
    const k = this.kind[j]
    return ((k === GATE || k === TOWER) && this.team[j] === team) || (this.ladder[j] > 0 && k >= WALL)
  }
  /** Is there a straight line from here to there, shoulders included? */
  clear(x0: number, y0: number, x1: number, y1: number, l: number, team: number) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy)
    if (d < 0.01) return true
    const steps = Math.ceil(d * 4), sx = (-dy / d) * 0.27, sy = (dx / d) * 0.27
    for (let k = 1; k <= steps; k++) {
      const x = x0 + (dx * k) / steps, y = y0 + (dy * k) / steps
      if (this.blocked(x, y, l, team) || (k < steps && (this.blocked(x + sx, y + sy, l, team) || this.blocked(x - sx, y - sy, l, team)))) return false
    }
    return true
  }
  /** The nearest place one can stand on that floor. */
  nearest(x: number, y: number, l: number, team: number, max = 9): { x: number; y: number } | null {
    if (!this.blocked(x, y, l, team)) return { x, y }
    const i = Math.floor(x), j = Math.floor(y)
    let best = Infinity, out = null
    for (let r = 1; r <= max && !out; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r || this.blocked(i + a, j + b, l, team)) continue
      const d = (i + a + 0.5 - x) ** 2 + (j + b + 0.5 - y) ** 2
      if (d < best) (best = d), (out = { x: i + a + 0.5, y: j + b + 0.5 })
    }
    return out
  }
  /** Places for a group: the tile itself and what is around it, without jumping over walls. */
  spots(x: number, y: number, l: number, team: number, count: number): { x: number; y: number }[] {
    const first = this.nearest(x, y, l, team), out: { x: number; y: number }[] = [], { n } = this
    if (!first) return out
    const seen = new Set([this.tile(first.x, first.y)]), wave = [...seen]
    for (let q = 0; q < wave.length && out.length < count; q++) {
      const i = wave[q], cx = i % n, cy = Math.floor(i / n)
      out.push({ x: cx + 0.5, y: cy + 0.5 })
      // On a wall two share a tile, or the line gets very long.
      if (l && out.length < count) (out[out.length - 1] = { x: cx + 0.3, y: cy + 0.36 }), out.push({ x: cx + 0.7, y: cy + 0.64 })
      for (const [dx, dy] of STEP.slice(0, 4)) {
        const a = cx + dx, b = cy + dy, j = b * n + a
        if (a < 0 || b < 0 || a >= n || b >= n || seen.has(j) || !this.stands(j, l, team)) continue
        seen.add(j)
        wave.push(j)
      }
    }
    return out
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
   * Corners to walk to, [x, y, floor, …], until within `reach` of the box on floor `goal`
   * (-1: either). `null` if there is no way.
   */
  route(x: number, y: number, l: number, box: Box, reach: number, goal: number, team: number): number[] | null {
    const { n, cost, from, stamp, shut } = this, m = n * n, run = ++this.run
    const ahead = (q: number) => Math.max(0, gap(((q % m) % n) + 0.5, Math.floor((q % m) / n) + 0.5, box) - reach)
    const start = l * m + this.tile(x, y)
    this.size = 0
    cost[start] = 0
    from[start] = -1
    stamp[start] = run
    this.push(start, ahead(start))
    let end = -1
    const offer = (q: number, i: number, c: number) => {
      if (shut[q] === run || (stamp[q] === run && cost[q] <= c)) return
      stamp[q] = run
      cost[q] = c
      from[q] = i
      this.push(q, c + ahead(q))
    }
    while (this.size) {
      const q = this.pop()
      if (shut[q] === run) continue
      shut[q] = run
      const lv = q >= m ? 1 : 0, i = q % m
      if ((goal < 0 || goal === lv) && ahead(q) === 0) {
        end = q
        break
      }
      const cx = i % n, cy = Math.floor(i / n)
      for (let d = 0; d < 8; d++) {
        const [dx, dy] = STEP[d], a = cx + dx, b = cy + dy
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const j = b * n + a
        if (this.stands(j, lv, team) && (d < 4 || (this.stands(cy * n + a, lv, team) && this.stands(b * n + cx, lv, team)))) offer(lv * m + j, q, cost[q] + (d < 4 ? 1 : Math.SQRT2) * (this.land.tiles[j] === FORD ? 1.6 : 1))
        if (d >= 4) continue
        if (!lv && this.up(j, team)) offer(m + j, q, cost[q] + UP)
        if (lv && this.stands(j, 0, team)) offer(j, q, cost[q] + DOWN)
      }
    }
    if (end < 0) return null
    const line: number[] = []
    for (let q = end; q >= 0; q = from[q]) line.push(q)
    line.reverse()
    // Straighten: skip every corner one can see past, but never the foot or the top of a stair.
    const out: number[] = []
    let ax = x, ay = y
    for (let k = 1; k < line.length; k++) {
      const q = line[k], lv = q >= m ? 1 : 0, next = line[k + 1], nl = next === undefined ? -1 : next >= m ? 1 : 0
      const was = line[k - 1] >= m ? 1 : 0
      if (nl === lv && was === lv && this.clear(ax, ay, ((next % m) % n) + 0.5, Math.floor((next % m) / n) + 0.5, lv, team)) continue
      ax = ((q % m) % n) + 0.5
      ay = Math.floor((q % m) / n) + 0.5
      out.push(ax, ay, lv)
    }
    return out
  }

  /** For storming: from everywhere to one spot, through walls where that is worth it. */
  field(x: number, y: number, team: number, engine: boolean): Field {
    const key = `${Math.floor(x)}/${Math.floor(y)}/${team}/${+engine}`, old = this.fields.get(key)
    if (old && old.v === this.version) return old.f
    const { n } = this, m = n * n, f = old?.f ?? { next: new Int32Array(m * 2), cost: new Float64Array(m * 2) }, { next, cost } = f, run = ++this.run, price = BREACH[+engine]
    next.fill(-1)
    cost.fill(Infinity)
    /** Extra for getting onto this tile of the ground, Infinity if never. */
    const toll = (j: number) => {
      const k = this.kind[j]
      if (this.never[j] || k === TREE) return Infinity
      if (k === FREE || (k === GATE && this.team[j] === team)) return this.land.tiles[j] === FORD ? 0.6 : 0
      return this.team[j] === team ? Infinity : price[k]
    }
    const goal = this.tile(x, y)
    this.size = 0
    cost[goal] = 0
    this.push(goal, 0)
    const offer = (q: number, to: number, c: number) => {
      if (c >= cost[q]) return
      cost[q] = c
      next[q] = to
      this.push(q, c)
    }
    while (this.size) {
      const q = this.pop()
      if (this.shut[q] === run) continue
      this.shut[q] = run
      const lv = q >= m ? 1 : 0, i = q % m, cx = i % n, cy = Math.floor(i / n), here = lv ? 0 : toll(i)
      if (here === Infinity) continue
      for (let d = 0; d < 8; d++) {
        const [dx, dy] = STEP[d], a = cx + dx, b = cy + dy
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const j = b * n + a
        // Who could have come from tile j to here?
        if (lv) {
          if (d < 4 ? this.stands(j, 1, team) : this.stands(j, 1, team) && this.stands(cy * n + a, 1, team) && this.stands(b * n + cx, 1, team)) offer(m + j, q, cost[q] + (d < 4 ? 1 : Math.SQRT2))
          if (d < 4 && this.up(i, team) && this.stands(j, 0, team)) offer(j, q, cost[q] + UP)
          continue
        }
        const t = toll(j)
        if (t < Infinity && (d < 4 || (here < 1 && t < 1 && toll(cy * n + a) < 1 && toll(b * n + cx) < 1))) offer(j, q, cost[q] + (d < 4 ? 1 : Math.SQRT2) + here)
        if (!engine && d < 4 && here < 1 && this.stands(j, 1, team)) offer(m + j, q, cost[q] + DOWN)
      }
    }
    if (this.fields.size > 24) this.fields.clear()
    this.fields.set(key, { v: this.version, f })
    return f
  }
}
