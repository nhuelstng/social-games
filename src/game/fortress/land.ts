// The land around the castles, grown from a seed: the same seed gives every device the same
// land. Only + - * / and sqrt in here: those are exact everywhere, sin isn't.
import { seeded } from '../bavaria/land'

export type LandId = 'anger' | 'fluss' | 'fels'
export const LANDS: { id: LandId; name: string; about: string }[] = [
  { id: 'anger', name: 'Open meadows', about: 'Room to build, and room for visitors to come from anywhere.' },
  { id: 'fluss', name: 'River bend', about: 'Water all around the castle. Whoever wants in has to use the fords.' },
  { id: 'fels', name: 'Crags', about: 'Rock on all sides, with a few passes worth walling up.' },
]
export const isLand = (x: unknown): x is LandId => LANDS.some((m) => m.id === x)

export const GRASS = 0, WATER = 1, ROCK = 2, FORD = 3, STONE = 4, IRON = 5
export interface Land {
  id: LandId
  /** Tiles along each side. */
  n: number
  tiles: Uint8Array
  /** One tile each. */
  trees: { x: number; y: number }[]
  /** Top left corner of every keep. */
  starts: { x: number; y: number }[]
  /** Where strangers arrive, with the direction as people would say it. */
  entries: { x: number; y: number; name: string }[]
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function noise(rnd: () => number, cells: number) {
  const w = cells + 2, g = Float64Array.from({ length: w * w }, rnd)
  return (u: number, v: number) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy)
    return lerp(lerp(g[j * w + i], g[j * w + i + 1], a), lerp(g[(j + 1) * w + i], g[(j + 1) * w + i + 1], a), b)
  }
}
const cache = new Map<string, Land>()
/** `castles`: 1 for the one in the middle, up to 4 in the corners. */
export function landOf(id: LandId, seed: number, castles: number): Land {
  const key = `${id}/${seed}/${castles === 1 ? 1 : castles > 2 ? 4 : 2}`
  let land = cache.get(key)
  if (!land) {
    if (cache.size > 3) cache.clear()
    cache.set(key, (land = grow(id, seed, castles)))
  }
  return land
}

function grow(id: LandId, seed: number, castles: number): Land {
  const one = castles === 1, n = castles > 2 ? 92 : 76, rnd = seeded(seed), mid = (n - 1) / 2, tiles = new Uint8Array(n * n)
  const at = (x: number, y: number) => y * n + x
  // Four-fold symmetric, so that no castle has a better place than the others.
  const turn = (x: number, y: number): [number, number][] => [[x, y], [n - 1 - y, x], [n - 1 - x, n - 1 - y], [y, n - 1 - x]]
  const even = (f: (u: number, v: number) => number) => (x: number, y: number) => (one ? f(x / n, y / n) : turn(x, y).reduce((a, [p, q]) => a + f(p / n, q / n), 0) / 4)
  const big = even(noise(rnd, 6)), wood = even(noise(rnd, 10)), fine = even(noise(rnd, 18))
  const s = Math.round(n * 0.25)
  const hearts = one ? [[Math.round(mid), Math.round(mid)]] : [[s, s], [n - 1 - s, s], [n - 1 - s, n - 1 - s], [s, n - 1 - s]]
  const far = (x: number, y: number, a: number, b: number) => Math.sqrt((x - a) ** 2 + (y - b) ** 2)
  const home = (x: number, y: number) => Math.min(...hearts.map(([a, b]) => far(x, y, a, b)))
  const rank = (f: (x: number, y: number) => number) => {
    const v = Float64Array.from({ length: n * n }, (_, i) => f(i % n, Math.floor(i / n))), sorted = [...v].sort((a, b) => a - b)
    return (share: number) => ({ v, cut: sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] })
  }
  const ground = rank((x, y) => big(x, y) + fine(x, y) * 0.3), hills = ground(id === 'fels' ? 0.74 : id === 'anger' ? 0.93 : 0.96), pond = ground(id === 'anger' ? 0.06 : 0.02).cut
  for (let i = 0; i < n * n; i++) tiles[i] = hills.v[i] > hills.cut ? ROCK : hills.v[i] < pond ? WATER : GRASS
  if (id === 'fluss') for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const wide = 1.9 + (fine(x, y) - 0.5) * 3
    if (one ? Math.abs(home(x, y) - 21 - (wood(x, y) - 0.5) * 9) < wide : Math.min(Math.abs(x - mid), Math.abs(y - mid)) < Math.max(1.3, wide)) tiles[at(x, y)] = WATER
  }
  if (id === 'fels' && one) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.abs(home(x, y) - 22 - (wood(x, y) - 0.5) * 8) < 2.6) tiles[at(x, y)] = ROCK

  const clean = new Uint8Array(n * n)
  const clear = (x: number, y: number, r: number, bare = false) => {
    for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n || far(i, j, x, y) > r) continue
      const q = at(i, j)
      tiles[q] = tiles[q] === WATER && !bare ? FORD : tiles[q] === FORD && !bare ? FORD : GRASS
      clean[q] = 1
    }
  }
  const way = (a: number, b: number, c: number, d: number, r: number) => {
    const steps = Math.ceil(far(a, b, c, d))
    for (let t = 0; t <= steps; t++) clear(lerp(a, c, t / steps), lerp(b, d, t / steps), r)
  }
  const entries: Land['entries'] = []
  const DIRS: [number, number, string][] = [[0, -1, 'north'], [1, 0, 'east'], [0, 1, 'south'], [-1, 0, 'west'], [1, -1, 'north-east'], [1, 1, 'south-east'], [-1, 1, 'south-west'], [-1, -1, 'north-west']]
  if (one) for (const [dx, dy, name] of DIRS.slice(0, id === 'anger' ? 8 : 4)) {
    const x = Math.round(mid + dx * (mid - 3)), y = Math.round(mid + dy * (mid - 3))
    entries.push({ x, y, name })
    way(x, y, mid, mid, 2.2)
  }
  else {
    for (const [x, y] of hearts) way(x, y, mid, mid, 2.4)
    for (let k = 0; k < 4; k++) way(hearts[k][0], hearts[k][1], hearts[(k + 1) % 4][0], hearts[(k + 1) % 4][1], 2)
    clear(mid, mid, 5, true)
  }
  for (const [x, y] of hearts) clear(x, y, one ? 14 : 13, true)

  // ---------- rock worth breaking ----------
  const patch = (x: number, y: number, r: number, k: number) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = x + i, b = y + j
      if (a > 1 && b > 1 && a < n - 2 && b < n - 2 && Math.abs(i) + Math.abs(j) < r * 2) (tiles[at(a, b)] = k), (clean[at(a, b)] = 1)
    }
  }
  const flip = rnd() < 0.5
  const near = (a: number, b: number, r: number, k: number) => {
    if (flip) [a, b] = [b, a]
    if (one) patch(hearts[0][0] + a, hearts[0][1] + b, r, k)
    else for (const [x, y] of turn(s + a, s + b)) patch(x, y, r, k)
  }
  near(-14, 5, 2, STONE)
  near(one ? 14 : -14, one ? 6 : -4, 2, STONE)
  near(5, -14, 1, IRON)
  near(-5, one ? 14 : -14, 1, IRON)

  // ---------- woods ----------
  const trees: Land['trees'] = [], taken = new Uint8Array(n * n)
  const plant = (x: number, y: number, wild = false) => {
    const spots = one ? [[x, y] as [number, number]] : turn(x, y)
    for (const [a, b] of spots) if (a < 1 || b < 1 || a > n - 2 || b > n - 2 || tiles[at(a, b)] !== GRASS || taken[at(a, b)] || (wild && clean[at(a, b)])) return
    for (const [a, b] of spots) if (!taken[at(a, b)]) (taken[at(a, b)] = 1), trees.push({ x: a, y: b })
  }
  const grove = (a: number, b: number, count: number) => {
    if (flip) [a, b] = [b, a]
    const spots: [number, number, number][] = []
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) spots.push([hearts[0][0] + a + i, hearts[0][1] + b + j, i * i + j * j + rnd() * 6])
    spots.sort((p, q) => p[2] - q[2] || p[1] - q[1] || p[0] - q[0])
    for (const [x, y] of spots.slice(0, count)) if (tiles[at(x, y)] === GRASS) plant(x, y)
  }
  grove(14, -5, 20)
  grove(-12, -12, 16)
  if (one) grove(7, 15, 20), grove(-14, 14, 14)
  else grove(5, 14, 18)
  const w = rank((x, y) => wood(x, y) + fine(x, y) * 0.5)(id === 'fels' ? 0.72 : 0.68)
  for (let y = 1; y < (one ? n : Math.ceil(n / 2)); y++) for (let x = 1; x < (one ? n : Math.ceil(n / 2)); x++) if (w.v[at(x, y)] > w.cut && home(x, y) > 15 && rnd() < 0.7) plant(x, y, true)
  return { id, n, tiles, trees, starts: hearts.map(([x, y]) => ({ x: x - 2, y: y - 3 })), entries }
}
