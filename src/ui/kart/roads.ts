// Where the road is more than one strip on the land: side roads of forks,
// bridges, tunnels. Where they are is in game/kart/maps/.
import * as THREE from 'three'
import { type Fork, HALF } from '../../game/kart/track'
import { box, canvasTex, cyl, G, M, S, type Spot3, TEX } from './kit'
import { ripples } from './hazards'
import { C } from './palette'
import type { Site } from './world'

/** Thickness of a bridge. */
const DECK = 1.3

export function roads(site: Site, top: THREE.Material, verge: THREE.Material, rail: THREE.Material, posts: Spot3[]) {
  for (const f of site.track.def.forks ?? []) fork(site, f, top, verge, rail, posts)
  bridges(site)
}

function fork(site: Site, f: Fork, top: THREE.Material, verge: THREE.Material, rail: THREE.Material, posts: Spot3[]) {
  const { track } = site, { side } = f, step = track.len / track.n, { from, to } = f
  const at = (i: number) => track.branchAt(i * step, side) ?? { mid: HALF - f.w, island: null, fork: f, up: 0 }
  /** A ribbon between two distances on this side, whichever way round that is. */
  const strip = (a: (i: number) => number, b: (i: number) => number, y: number | ((far: number) => number), a0: number, b0: number, m: THREE.Material, cast = false, every = 1) => {
    const up = (u: number) => (typeof y === 'function' ? y(side > 0 ? u : 1 - u) : y), p = (i: number) => side * a(i), q = (i: number) => side * b(i)
    site.strip(side > 0 ? site.ribbon(p, q, up, 10, a0, b0, every) : site.ribbon(q, p, up, 10, a0, b0, every), m, cast)
  }
  strip((i) => Math.max(HALF - 0.4, at(i).mid - f.w), (i) => at(i).mid + f.w, 0.036, from, to, top)
  strip((i) => at(i).mid + f.w - 0.1, (i) => track.edge(i * step, side) + (track.openAt(i * step, side) ? 0 : 0.9), (u) => (u ? -0.05 : 0.05), from, to, verge)

  // Where the two are apart.
  let i0 = Math.ceil(from * track.n), i1 = Math.floor(to * track.n)
  while (i0 < i1 && !at(i0).island) i0++
  while (i1 > i0 && !at(i1).island) i1--
  const a0 = i0 / track.n, b0 = i1 / track.n, isle = (i: number) => at(Math.max(i0, Math.min(i1, i))).island!
  strip((i) => isle(i)[1] - 0.3, (i) => at(i).mid - f.w + 0.1, (u) => (u ? 0.05 : -0.05), a0, b0, verge)
  if (f.gap) {
    const wall = S(site.look.pit.wall, true), down = f.gap.deep + 2
    if (!track.bridgeAt(((from + to) / 2) * track.len)) for (const n of [0, 1]) strip((i) => isle(i)[n], (i) => isle(i)[n], (u) => (u ? 0 : -down), a0, b0, wall)
    if (f.gap.wet) {
      const p = (i: number) => side * (isle(i)[0] - 1.5), q = (i: number) => side * (isle(i)[1] + 1.5), paint = ripples(site.look.pit.water ?? '#3f9ec9')
      side > 0 ? site.lay(p, q, -f.gap.deep + 0.1, a0, b0, paint, 11, site.look.pit.glow) : site.lay(q, p, -f.gap.deep + 0.1, a0, b0, paint, 11, site.look.pit.glow)
    }
    const marks: [Spot3[], Spot3[]] = [[], []]
    for (let s = a0 * track.len, i = 0; s < b0 * track.len; s += 2.2, i++)
      for (const n of [0, 1]) {
        const q = track.spotAt(s, side * (isle(Math.round(s / step))[n] + (n ? 0.25 : -0.25)))
        marks[i % 2].push([q.x, q.y + 0.09, q.z, 1, track.along(s, side * isle(Math.round(s / step))[n])])
      }
    marks.forEach((list, i) => {
      const m = G()
      M(m, box(0.5, 0.16, 2.1), S(i ? '#fbf7ea' : '#d8303c'))
      site.scatter(m, list, { shadow: false, snow: false })
    })
  } else {
    strip((i) => isle(i)[0], (i) => isle(i)[1], 0.02, a0, b0, verge)
    for (const n of [0, 1]) {
      const line = (i: number) => isle(i)[n] + (n ? -0.12 : 0.12)
      for (const y of [0.5, 1.02]) site.strip(site.ribbon((i) => side * line(i), (i) => side * line(i), (u) => y + u * 0.2, 10, a0, b0, 2), rail, true)
      for (let i = i0; i <= i1; i += 5) {
        const q = track.spotAt(i * step, side * line(i))
        posts.push([q.x, q.y - 0.1, q.z, 1, Math.atan2(q.tx, q.tz)])
      }
    }
  }
  // The nose: seen from far away, and soft enough.
  const nose = G(), arrow = canvasTex(256, 128, (x) => {
    x.fillStyle = '#1f5fae'
    x.fillRect(0, 0, 256, 128)
    x.fillStyle = '#ffffff'
    for (const d of [-1, 1]) {
      x.beginPath()
      for (const [px, py] of [[8, 52], [60, 52], [60, 26], [112, 64], [60, 102], [60, 76], [8, 76]]) x.lineTo(128 + d * px, py)
      x.fill()
    }
  })
  M(nose, box(3.2, 1.7, 0.14), C.white, [0, 2.5, 0.09])
  M(nose, new THREE.PlaneGeometry(3, 1.5), TEX(arrow), [0, 2.5, 0], [0, Math.PI, 0])
  for (const x of [-1, 1]) M(nose, cyl(0.09, 0.09, 1.8, 6), C.iron, [x, 0.9, 0.1])
  for (let q = 0; q < 3; q++) M(nose, cyl(0.45, 0.45, 0.95, 10), S(q % 2 ? '#fbf7ea' : '#d8303c'), [(q - 1) * 0.95, 0.47, -0.6])
  const wide = (i: number) => isle(i)[1] - isle(i)[0], room = Math.min(4.2, wide(Math.round((i0 + i1) / 2)) - 0.3)
  let far = i0
  while (far < i1 && wide(far) < room) far++
  nose.scale.setScalar(room / 4.2)
  const [a, b] = isle(far)
  site.placeAt(nose, far / track.n, (side * (a + b)) / 2)
}

function bridges(site: Site) {
  const { track, look } = site, step = track.len / track.n, { deck, pillar, every = 30 } = look.bridge ?? { deck: '#b9b2a4', pillar: '#a49c8c' }, face = S(deck, true), dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(deck).multiplyScalar(0.42), side: THREE.DoubleSide })
  for (const b of track.def.bridges ?? []) {
    /** Each strip of road that hangs in the air: usually one, two beside the gap of a fork, three where a side road climbs. */
    const strips = (i: number): [number, number][] => {
      const s = i * step, lo = -track.edge(s, -1) - 0.4, hi = track.edge(s, 1) + 0.4, out: [number, number][] = []
      let from = lo
      for (const side of [-1, 1]) {
        const f = track.branchAt(s, side)
        if (!f?.island) continue
        const [a, c] = f.island.map((q) => q * side).sort((p, q) => p - q)
        out.push([from, a])
        if (!f.fork.gap) out.push([a, c])
        from = c
      }
      out.push([from, hi])
      while (out.length < 5) out.push([hi, hi])
      return out
    }
    const beside = (track.def.forks ?? []).filter((f) => (f.gap || f.rise) && f.to > b.from && f.from < b.to), count = 1 + beside.reduce((n, f) => n + (f.gap ? 1 : 2), 0)
    for (let n = 0; n < count; n++) {
      for (const e of [0, 1]) site.strip(site.ribbon((i) => strips(i)[n][e], (i) => strips(i)[n][e], (u) => (u ? 0 : -DECK), 10, b.from, b.to), face)
      site.strip(site.ribbon((i) => strips(i)[n][0], (i) => strips(i)[n][1], -DECK, 10, b.from, b.to), dark)
    }
    if (!pillar) continue
    const m = S(pillar), long = (b.to - b.from) * track.len, rows = Math.max(1, Math.round(long / every))
    const g = new THREE.Group()
    for (let q = 0; q < rows; q++) {
      const s = b.from * track.len + ((q + 0.5) / rows) * long, p = track.spotAt(s), ground = site.ground(p.x, p.z), h = p.y - DECK - ground
      // Not on the road below.
      if (h < 2 || track.around(p.x, p.z, 40).some((n) => Math.abs(track.gapS(n.s, s)) > 30 && Math.abs(n.lat) < track.edge(n.s, n.lat) + 5)) continue
      const post = G(g, [p.x, ground + h / 2 - 1, p.z], [0, Math.atan2(p.tx, p.tz), 0])
      M(post, box(9, h + 2, 2.6), m)
      M(post, box(17, 1.1, 3.4), m, [0, h / 2 + 0.4, 0])
    }
    site.put(g, false)
  }
}

export interface Tube {
  /** A place on the side road of a fork; 0 for the main road. */
  lat?: number
  wall: THREE.Material
  /** What you see from outside, and the ring around the way in. */
  shell: THREE.Material
  /** Height of the ceiling. */
  high?: number
  lamps?: string
}
/** Walls and an arched ceiling, `thick` metres outside of the fences. */
export function tube(site: Site, from: number, to: number, { lat = 0, wall, shell, high = 8.6, lamps }: Tube) {
  const { track } = site, i0 = Math.round(from * track.n), i1 = Math.round(to * track.n), pts = 13, straight = high * 0.55
  const profile = (i: number, thick: number): [number, number][] => {
    const s = (i / track.n) * track.len, { lo, hi } = track.laneAt(s, lat), mid = (lo + hi) / 2, half = (hi - lo) / 2 + 0.5 + thick
    return [[mid - half, -0.6], ...Array.from({ length: pts - 2 }, (_, q): [number, number] => {
      const a = Math.PI * (1 - q / (pts - 3))
      return [mid + Math.cos(a) * half, straight + Math.sin(a) * (high + thick - straight)]
    }), [mid + half, -0.6]]
  }
  const sweep = (thick: number) => {
    const pos: number[] = [], idx: number[] = []
    for (let i = i0, row = 0; i <= i1; i += 2, row++) {
      const s = (i / track.n) * track.len, { lo, hi } = track.laneAt(s, lat), floor = track.spotAt(s, (lo + hi) / 2).y
      for (const [l, y] of profile(i, thick)) {
        const p = track.spotAt(s, l)
        pos.push(p.x, floor + y, p.z)
      }
      if (row) for (let q = 0; q < pts - 1; q++) {
        const a = (row - 1) * pts + q, b = row * pts + q
        idx.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 === 0 ? [(Math.floor(i / 3) % pts) / (pts - 1), Math.floor(i / 3 / pts) / 6] : [])), 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  // No sun gets in there, so the wall shines a little by itself.
  const inner = sweep(0), outer = sweep(1.4), two = (m: THREE.Material, own = 0) => {
    const c = m.clone() as THREE.MeshLambertMaterial
    c.side = THREE.DoubleSide
    if (own) c.emissive.copy(c.color).multiplyScalar(own), (c.emissiveMap = c.map)
    return c
  }
  site.strip(inner, two(wall, 0.55))
  site.strip(outer, two(shell), true)
  // The rings at both ends.
  const ends: number[] = [], a = inner.attributes.position.array, b = outer.attributes.position.array, rows = a.length / 3 / pts
  for (const r of [0, rows - 1])
    for (let q = 0; q < pts - 1; q++) {
      const v = (list: ArrayLike<number>, n: number) => [0, 1, 2].map((c) => list[(r * pts + n) * 3 + c])
      ends.push(...v(a, q), ...v(b, q), ...v(a, q + 1), ...v(b, q), ...v(b, q + 1), ...v(a, q + 1))
    }
  const ring = new THREE.BufferGeometry()
  ring.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3))
  ring.setAttribute('uv', new THREE.Float32BufferAttribute(ends.flatMap((_, i) => (i % 3 ? [] : [0, 0])), 2))
  ring.setIndex(ends.flatMap((_, i) => (i % 3 ? [] : [i / 3])))
  ring.computeVertexNormals()
  site.strip(ring, two(shell))
  if (!lamps) return
  const spots: Spot3[] = [], lamp = G()
  M(lamp, box(0.5, 0.14, 2.6), new THREE.MeshBasicMaterial({ color: lamps }))
  for (let s = from * track.len + 5; s < to * track.len; s += 11) {
    const { lo, hi } = track.laneAt(s, lat), p = track.spotAt(s, (lo + hi) / 2)
    spots.push([p.x, p.y + high - 0.25, p.z, 1, track.along(s, (lo + hi) / 2)])
  }
  site.scatter(lamp, spots, { shadow: false, snow: false })
}
