// The tents, drawn as they are seen from above, one letter per metre:
//   # wall   . floor   , floor nobody but staff goes to   X way out   P where the crew starts
//   T tap   F barrels   S sink   B pretzels   R radishes   K spit   C counter   M music, not to be walked on
//   A block of 3 x 2 of `t` or `u` is a table with its benches (two letters, so neighbours can touch).
// The top row is the back wall. Everything else follows from the drawing.

export type TentId = 'dackl' | 'hirsch' | 'wolpi'
export interface TentDef {
  id: TentId
  name: string
  /** One line for the lobby. */
  about: string
  map: string[]
}

export const TENTS: TentDef[] = [
  {
    id: 'dackl',
    name: 'Dackl-Zelt',
    about: 'Small and cosy: everything you need is along one wall.',
    map: [
      '####################',
      '#FTTCCSCBRRCKKC....#',
      '#,,,,,,,,,,,,,,,...X',
      '#..........P.......X',
      '#..................#',
      '#.ttt..uuu..ttt.uuu#',
      '#.ttt..uuu..ttt.uuu#',
      '#..................#',
      '#..................#',
      '#.uuu..ttt..uuu.ttt#',
      '#.uuu..ttt..uuu.ttt#',
      '#..................#',
      '#..................#',
      '####################',
    ],
  },
  {
    id: 'hirsch',
    name: 'Zum röhrenden Hirschen',
    about: 'Beer on the left, food on the right, and the band in between.',
    map: [
      '######################',
      '#FTTTCS........CCKKRB#',
      '#,,,,,..........,,,,,#',
      '#.....P..MMMM.P......#',
      '#........MMMM........#',
      '#.ttt....MMMM....ttt.#',
      '#.ttt............ttt.#',
      '#......uuu..ttt......#',
      '#......uuu..ttt......#',
      '#.uuu............uuu.#',
      '#.uuu............uuu.#',
      '#......ttt..uuu......X',
      '#......ttt..uuu......X',
      '#....................#',
      '######################',
    ],
  },
  {
    id: 'wolpi',
    name: 'Wolpertinger-Festhalle',
    about: 'A counter splits the hall. Pass things across, or walk the long way round.',
    map: [
      '######################',
      '#KKRRB,......,FTTTTS.#',
      '#,,,,,,..PP..,,,,,,,.#',
      '#....................#',
      '#CCCC.CCCCCCCC.CCCC..#',
      '#....................#',
      '#.ttt.uuu..ttt.uuu...#',
      '#.ttt.uuu..ttt.uuu...X',
      '#....................X',
      '#....................#',
      '#.uuu.ttt..uuu.ttt...#',
      '#.uuu.ttt..uuu.ttt...#',
      '#....................#',
      '#....................#',
      '######################',
    ],
  },
]
export const isTentId = (x: unknown): x is TentId => TENTS.some((t) => t.id === x)

export type StationKind = 'T' | 'F' | 'S' | 'B' | 'R' | 'K' | 'C'
export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export interface Station extends Box {
  kind: StationKind
  /** Which one of its kind, counted in reading order: index into `taps`, `spits`, `counters`. */
  n: number
}
export class Tent {
  readonly w: number
  readonly h: number
  readonly stations: Station[] = []
  readonly tables: Box[] = []
  readonly exits: { x: number; y: number }[] = []
  readonly spawns: { x: number; y: number }[] = []
  /** Where the band stands. */
  readonly stage: Box | null
  private solid: Uint8Array
  private staff: Uint8Array
  private fields = new Map<string, Int16Array>()

  constructor(readonly def: TentDef) {
    const { map } = def
    this.w = map[0].length
    this.h = map.length
    this.solid = new Uint8Array(this.w * this.h)
    this.staff = new Uint8Array(this.w * this.h)
    const count: Record<string, number> = {}, taken = new Set<number>(), music: [number, number][] = []
    map.forEach((row, y) => {
      if (row.length !== this.w) throw new Error(`${def.id}: row ${y} is ${row.length} wide, not ${this.w}`)
      ;[...row].forEach((c, x) => {
        const i = y * this.w + x
        this.solid[i] = '.,P'.includes(c) ? 0 : 1
        this.staff[i] = c === ',' ? 1 : 0
        if (c === 'X') this.exits.push({ x: x + 0.5, y: y + 0.5 })
        if (c === 'P') this.spawns.push({ x: x + 0.5, y: y + 0.5 })
        if (c === 'M') music.push([x, y])
        if ('TFSBRKC'.includes(c)) {
          count[c] = (count[c] ?? -1) + 1
          this.stations.push({ kind: c as StationKind, n: count[c], x, y, w: 1, h: 1 })
        }
        if ((c === 't' || c === 'u') && !taken.has(i)) {
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 3; dx++) {
              if (map[y + dy]?.[x + dx] !== c) throw new Error(`${def.id}: half a table at ${x},${y}`)
              taken.add(i + dy * this.w + dx)
            }
          this.tables.push({ x, y, w: 3, h: 2 })
        }
      })
    })
    const xs = music.map((m) => m[0]), ys = music.map((m) => m[1])
    this.stage = music.length ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 } : null
  }

  isSolid(tx: number, ty: number) {
    return tx < 0 || ty < 0 || tx >= this.w || ty >= this.h || this.solid[ty * this.w + tx] === 1
  }
  /** The strip along the counters: guests respect it, mostly. */
  isStaff(tx: number, ty: number) {
    return this.staff[ty * this.w + tx] === 1
  }
  of(kind: StationKind) {
    return this.stations.filter((s) => s.kind === kind)
  }

  /** Pushes a circle out of everything solid. */
  resolve(p: { x: number; y: number }, r: number) {
    for (let pass = 0; pass < 2; pass++)
      for (let ty = Math.floor(p.y - r); ty <= Math.floor(p.y + r); ty++)
        for (let tx = Math.floor(p.x - r); tx <= Math.floor(p.x + r); tx++) {
          if (!this.isSolid(tx, ty)) continue
          const cx = Math.max(tx, Math.min(tx + 1, p.x)), cy = Math.max(ty, Math.min(ty + 1, p.y))
          const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy)
          if (d >= r) continue
          if (d > 1e-6) {
            p.x = cx + (dx / d) * r
            p.y = cy + (dy / d) * r
          } else {
            // The middle is inside: out through the nearest side that leads somewhere.
            const ways = [[tx - r, p.y, -1, 0], [tx + 1 + r, p.y, 1, 0], [p.x, ty - r, 0, -1], [p.x, ty + 1 + r, 0, 1]]
              .filter(([, , ox, oy]) => !this.isSolid(tx + ox, ty + oy))
              .sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))
            if (ways[0]) [p.x, p.y] = ways[0]
          }
        }
    return p
  }

  /** Steps to reach a box from every tile (-1: no way), for whoever has to find their way there. */
  field(goal: Box): Int16Array {
    const key = `${goal.x},${goal.y},${goal.w},${goal.h}`
    let f = this.fields.get(key)
    if (f) return f
    f = new Int16Array(this.w * this.h).fill(-1)
    const todo: [number, number][] = []
    const add = (x: number, y: number, d: number) => {
      if (this.isSolid(x, y) || f![y * this.w + x] >= 0) return
      f![y * this.w + x] = d
      todo.push([x, y])
    }
    const x0 = Math.floor(goal.x), y0 = Math.floor(goal.y)
    if (!this.isSolid(x0, y0)) add(x0, y0, 0)
    else
      for (let y = 0; y < goal.h; y++)
        for (let x = 0; x < goal.w; x++) for (const [dx, dy] of WAYS) add(x0 + x + dx, y0 + y + dy, 0)
    for (let i = 0; i < todo.length; i++) {
      const [x, y] = todo[i], d = f[y * this.w + x] + 1
      for (const [dx, dy] of WAYS) add(x + dx, y + dy, d)
    }
    // Drunks chase people around; keep the memory of old goals small.
    if (this.fields.size > 200) this.fields.clear()
    this.fields.set(key, f)
    return f
  }
  /** Which way from here towards the goal of `f`; null when there or lost. */
  towards(f: Int16Array, x: number, y: number): { x: number; y: number } | null {
    const tx = Math.floor(x), ty = Math.floor(y), here = f[ty * this.w + tx]
    if (this.isSolid(tx, ty) || here <= 0) return null
    let best = here, at: { x: number; y: number } | null = null
    for (const [dx, dy] of [...WAYS, ...CORNERS]) {
      const nx = tx + dx, ny = ty + dy
      if (this.isSolid(nx, ny) || this.isSolid(tx + dx, ty) || this.isSolid(tx, ty + dy)) continue
      const d = f[ny * this.w + nx] + (dx && dy ? 0.5 : 0)
      if (d < best) {
        best = d
        at = { x: nx + 0.5, y: ny + 0.5 }
      }
    }
    return at
  }
}
export const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const

const built = new Map<TentId, Tent>()
export function tentOf(id: TentId): Tent {
  let t = built.get(id)
  if (!t) built.set(id, (t = new Tent(TENTS.find((d) => d.id === id) ?? TENTS[0])))
  return t
}
/** Distance from a point to a box, and the nearest point of it. */
export function nearest(b: Box, x: number, y: number) {
  const px = Math.max(b.x, Math.min(b.x + b.w, x)), py = Math.max(b.y, Math.min(b.y + b.h, y))
  return { x: px, y: py, d: Math.hypot(px - x, py - y) }
}
