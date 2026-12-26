// The land a battle is fought over, grown from a seed: the same seed gives every device
// the same map. Four-fold symmetric, so all four corners are equally good.
// Only + - * / and sqrt here and in the simulation: those are exact everywhere, sin isn't.
export type MapId = 'voralpen' | 'bergtal' | 'donau'
export const MAPS: { id: MapId; name: string; about: string }[] = [
  { id: 'voralpen', name: 'Foothills', about: 'Meadows, woods and lakes. Room for everybody.' },
  { id: 'bergtal', name: 'Mountain valleys', about: 'Rock between the villages. Whoever holds the passes holds the land.' },
  { id: 'donau', name: 'River country', about: 'Two rivers meet in the middle. You cross at the fords.' },
]
export const isMap = (x: unknown): x is MapId => MAPS.some((m) => m.id === x)

export const GRASS = 0, WATER = 1, ROCK = 2, FORD = 3
export const NODE_KINDS = ['wood', 'food', 'salt'] as const
/** A tree, a patch of mushrooms, a salt rock: one tile each. */
export interface Node {
  x: number
  y: number
  k: 0 | 1 | 2
  amount: number
}
export interface Land {
  id: MapId
  /** Tiles along each side. */
  n: number
  tiles: Uint8Array
  nodes: Node[]
  /** Middle of the village square, for up to four villages. */
  starts: { x: number; y: number }[]
  /** Wayside shrines: hold one and it tells you stories. */
  shrines: { x: number; y: number }[]
}

export const seeded = (seed: number) => {
  let s = (seed % 2147483646) + 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Smooth random hills, 0 to 1. */
function noise(rnd: () => number, cells: number) {
  const w = cells + 2, g = Float64Array.from({ length: w * w }, rnd)
  return (u: number, v: number) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y)
    const fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy)
    return lerp(lerp(g[j * w + i], g[j * w + i + 1], a), lerp(g[(j + 1) * w + i], g[(j + 1) * w + i + 1], a), b)
  }
}

const cache = new Map<string, Land>()
export function landOf(id: MapId, seed: number, villages: number): Land {
  const n = villages > 2 ? 84 : 66, key = `${id}/${seed}/${n}`
  let land = cache.get(key)
  if (!land) {
    if (cache.size > 3) cache.clear()
    cache.set(key, (land = grow(id, seed, n)))
  }
  return land
}

function grow(id: MapId, seed: number, n: number): Land {
  const rnd = seeded(seed), tiles = new Uint8Array(n * n), taken = new Uint8Array(n * n), nodes: Node[] = []
  const quarter = (x: number, y: number): [number, number][] => [[x, y], [n - 1 - y, x], [n - 1 - x, n - 1 - y], [y, n - 1 - x]]
  const around = (f: (u: number, v: number) => number) => (x: number, y: number) => quarter(x, y).reduce((a, [p, q]) => a + f(p / n, q / n), 0) / 4
  const low = around(noise(rnd, 5)), wood = around(noise(rnd, 9)), fine = around(noise(rnd, 16))
  const s = Math.round(n * 0.2), mid = (n - 1) / 2
  const starts = [[s, s], [n - 1 - s, s], [n - 1 - s, n - 1 - s], [s, n - 1 - s]].map(([x, y]) => ({ x, y }))
  const far = (x: number, y: number, p: { x: number; y: number }) => Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2)
  const home = (x: number, y: number) => Math.min(...starts.map((p) => far(x, y, p)))
  const at = (x: number, y: number) => y * n + x
  /** Averages of four are never far from the middle: rank them instead. */
  const rank = (f: (x: number, y: number) => number) => {
    const v = Float64Array.from({ length: n * n }, (_, i) => f(i % n, Math.floor(i / n))), sorted = [...v].sort((a, b) => a - b)
    return (share: number) => ({ v, cut: sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] })
  }
  const ground = rank((x, y) => low(x, y) + fine(x, y) * 0.25)

  if (id === 'donau') {
    // Water between the villages, with fords, and an island in the middle.
    const ford = 0.2 * n
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = Math.abs(x - mid), dy = Math.abs(y - mid), along = Math.max(dx, dy), across = Math.min(dx, dy)
      const wide = 2.1 + (fine(x, y) - 0.5) * 5
      if (across > Math.max(1.2, wide) || along < 7) continue
      tiles[at(x, y)] = Math.abs(along - ford) < 2.6 || Math.abs(along - n * 0.4) < 2.6 ? FORD : WATER
    }
  } else {
    const { v, cut } = ground(id === 'bergtal' ? 0.77 : 0.88), pond = ground(id === 'bergtal' ? 0.03 : 0.1).cut
    for (let i = 0; i < n * n; i++) tiles[i] = v[i] > cut ? ROCK : v[i] < pond ? WATER : GRASS
    // The mountains stand between neighbours, so there is something to walk around.
    if (id === 'bergtal')
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = Math.abs(x - mid), dy = Math.abs(y - mid), along = Math.max(dx, dy), across = Math.min(dx, dy)
        if (across < 2.6 + (fine(x, y) - 0.5) * 7 && along > 9 && Math.abs(along - n * 0.29) > 3) tiles[at(x, y)] = ROCK
      }
  }
  // Clear ground around the villages and the middle, and a way from each to the other.
  const clear = (x: number, y: number, r: number, keep = false) => {
    for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++)
      if (i > 0 && j > 0 && i < n - 1 && j < n - 1 && far(i, j, { x, y }) <= r && !(keep && tiles[at(i, j)] === FORD)) tiles[at(i, j)] = id === 'donau' && tiles[at(i, j)] === WATER ? FORD : GRASS
  }
  for (const p of starts) clear(p.x, p.y, 11)
  clear(mid, mid, 5.5)
  for (const p of starts) for (let t = 0; t <= 40; t++) clear(lerp(p.x, mid, t / 40), lerp(p.y, mid, t / 40), 2.6, true)
  if (id !== 'donau') {
    const gate = id === 'bergtal' ? mid - n * 0.29 : mid
    for (let k = 0; k < 4; k++) for (let t = 0; t <= 60; t++) {
      const u = lerp(s, n - 1 - s, t / 60), bow = lerp(s, gate === mid ? s : gate, 1 - Math.abs(t - 30) / 30)
      const [x, y] = quarter(u, bow)[k]
      clear(x, y, 2.4, true)
    }
  }

  const shrines = [{ x: Math.round(mid), y: Math.round(mid) }]
  // Between neighbours, but where one can stand.
  let best = -1, spot = [Math.round(mid), Math.round(n * 0.2)]
  for (let y = 4; y < mid - 8; y++) for (let x = Math.round(mid - 4); x <= mid + 4; x++) {
    let open = 0
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) open += tiles[at(x + i, y + j)] === GRASS ? 1 : 0
    const v = open - Math.abs(x - mid) * 0.6 - Math.abs(y - n * 0.22) * 0.25
    if (v > best) (best = v), (spot = [x, y])
  }
  for (const [x, y] of quarter(spot[0], spot[1])) shrines.push({ x, y })
  for (const p of shrines.slice(1)) clear(p.x, p.y, 2)

  // ---------- what grows and what lies around ----------
  for (const p of shrines) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) taken[at(p.x + i, p.y + j)] = 1
  const free = (x: number, y: number) => x > 0 && y > 0 && x < n - 1 && y < n - 1 && tiles[at(x, y)] === GRASS && !taken[at(x, y)]
  const plant = (x: number, y: number, k: Node['k'], amount: number) => {
    const spots = quarter(x, y)
    // All four or none.
    if (!spots.every(([a, b]) => free(a, b)) || new Set(spots.map(([a, b]) => at(a, b))).size < 4) return false
    for (const [a, b] of spots) {
      taken[at(a, b)] = 1
      nodes.push({ x: a, y: b, k, amount })
    }
    return true
  }
  /** A clump of `count` that spreads out from a spot. */
  const clump = (x: number, y: number, count: number, k: Node['k'], amount: number, loose = 0) => {
    const spots: [number, number, number][] = []
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) spots.push([x + i, y + j, i * i + j * j + rnd() * (2 + loose)])
    spots.sort((a, b) => a[2] - b[2])
    for (const [a, b] of spots) if (count > 0 && plant(a, b, k, amount)) count--
  }
  // Every village starts with the same: mushrooms, salt and two woods within reach.
  const turn = rnd() < 0.5 ? 1 : -1
  const near = (a: number, b: number): [number, number] => (turn > 0 ? [s + a, s + b] : [s + b, s + a])
  clump(...near(6, -1), 7, 1, 160)
  clump(...near(-7, 1), 5, 2, 420)
  clump(...near(1, 9), 16, 0, 110, 3)
  clump(...near(3, -9), 14, 0, 110, 3)
  clump(...near(-7, -7), 12, 0, 110, 3)
  // More of everything further out.
  const wild = (count: number, k: Node['k'], amount: number, lots: number, from: number, to: number) => {
    for (let tries = 0; lots > 0 && tries < 300; tries++) {
      const x = 3 + Math.floor(rnd() * (mid - 3)), y = 3 + Math.floor(rnd() * (mid - 3)), h = home(x, y)
      if (h < from || h > to || !free(x, y) || nodes.some((o) => o.k > 0 && far(x, y, o) < 7)) continue
      clump(x, y, count, k, amount)
      lots--
    }
  }
  wild(6, 1, 160, n > 70 ? 3 : 2, 12, 99)
  wild(5, 2, 420, n > 70 ? 3 : 2, 12, 99)
  const { v, cut } = rank((x, y) => wood(x, y) + fine(x, y) * 0.5)(id === 'voralpen' ? 0.74 : 0.8)
  for (let y = 1; y < n / 2; y++) for (let x = 1; x < n / 2; x++) if (v[at(x, y)] > cut && home(x, y) > 11.5 && rnd() < 0.82) plant(x, y, 0, 110)

  const land: Land = { id, n, tiles, nodes, starts, shrines }
  unlock(land)
  return land
}

/** Fell whatever cuts the villages or shrines off from each other. */
function unlock({ n, tiles, nodes, starts, shrines }: Land) {
  const wood = new Map(nodes.map((o, i) => [o.y * n + o.x, i])), cost = new Int32Array(n * n).fill(1 << 28), from = new Int32Array(n * n).fill(-1)
  const first = starts[0].y * n + starts[0].x
  cost[first] = 0
  const wave = [[first], [] as number[]]
  // Trees cost one step, open ground nothing: a search in rings.
  for (let c = 0; wave[0].length && c < 40; c++) {
    const next: number[] = []
    for (let q = 0; q < wave[0].length; q++) {
      const i = wave[0][q], x = i % n
      if (cost[i] < c) continue
      for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) {
        if (j < 0 || j >= n * n || tiles[j] === WATER || tiles[j] === ROCK) continue
        const v = c + (wood.has(j) ? 1 : 0)
        if (v >= cost[j]) continue
        cost[j] = v
        from[j] = i
        ;(v > c ? next : wave[0]).push(j)
      }
    }
    wave[0] = next
  }
  const drop = new Set<number>()
  for (const p of [...starts, ...shrines]) for (let i = p.y * n + p.x, k = 0; i >= 0 && k < n * n; i = from[i], k++) if (wood.has(i)) drop.add(wood.get(i)!)
  if (drop.size) nodes.splice(0, nodes.length, ...nodes.filter((_, i) => !drop.has(i)))
}
