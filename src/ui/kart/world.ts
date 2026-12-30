// The map engine: turns a Track and a MapLook into a world. Land, road, fences,
// ramps, start, bend signs, peaks and pickups are the same for every map and only
// change colour; what makes a map special is its `decor` (see ui/kart/maps/).
import * as THREE from 'three'
import type { DriverId } from '../../game/kart/catalog'
import type { RaceRuntime } from '../../game/kart/race'
import { type Drop, FENCE, HALF, type Track } from '../../game/kart/track'
import { bake, box, canvasTex, clamp, cyl, frost, G, M, rbox, rng, S, type Scatter, scatter, shape, slab, smooth, type Spot3, TAU, TEX, type V } from './kit'
import { hazards } from './hazards'
import { roads, type Tube, tube } from './roads'
import { buildFlower, C, wreath } from './models'
import { rauten, signBoard, signTex } from './props'
import { buildSpecials, type Moving } from './specials'

export { FENCE }
const SIZE = 640
/** How wide the drop beside an open edge is before the land comes up again. */
const pitWidth = (o: Drop) => (o.wet || o.deep < 10 ? 14 : 28)

type Paint = (x: CanvasRenderingContext2D, w: number, h: number) => void
export interface MapLook {
  /** Colours from straight up (0) to the horizon (0.7). */
  sky: [number, string][]
  fog: [color: string, near: number, far: number]
  light: { sky: string; ground: string; ambient: number; sun: string; power: number; from: V }
  land: {
    stripes: [string, string]
    dry: string
    rock: string
    /** A floor instead of meadows: a square that repeats every `every` metres. */
    floor?: { every: number; paint(x: CanvasRenderingContext2D, w: number, h: number): void }
  }
  /** Metres above or below the nearest road, once you are well away from it. */
  hills(x: number, z: number): number
  /** Metres it takes to get there; short means the road runs along an edge. */
  shore?: number
  lakes?: { x: number; z: number; rx: number; rz: number; up: number; color: string; /** Dig a hollow for it, where the land is anything but flat. */ dug?: boolean }[]
  peaks?: { top: string; rock: string; foot: string; snowline: number }
  road: {
    /** Paint your own surface instead of gravel: a square that repeats every 10 m, the width of the road across. */
    paint?(x: CanvasRenderingContext2D, w: number, h: number): void
    /** The square where the course runs across itself. */
    plaza?: Paint
    /** A line along both edges, for roads that look like the land beside them. */
    edge?: string
    /** Shines by itself in the dark. */
    glow?: boolean
    post?: string
    /** Boards of the ramps. */
    planks?: [string, string]
    base: string; rut: string; pebbles: string[]; verge: string; kerb: [string, string]; rail: string }
  /** Slow ground on the road, a square that repeats every 7 m, and what it throws up. */
  soft: { paint: Paint; dust: string }
  /** The rough land beside the road, a square of 9 m. */
  wild: Paint
  /** Where the fence is missing: the wall down, what lies at the bottom if it is wet, and what you read on the way. */
  pit: { wall: string; water?: string; /** What is down there shines, like lava. */ glow?: boolean; says: string; splash: string[] }
  /** Holes in the road: how it looks inside, and the rim. */
  hole?: { inside: string; rim: string }
  /** What comes rolling, the size of its rule, with the middle at the origin. */
  roller?: { build(): THREE.Object3D; says: string }
  /** What swings, hanging `PENDULUM` metres below the origin. */
  pendulum?: { build(): THREE.Object3D; says: string }
  /** The cars of a jam, 4.2 m long and 1.9 m wide, looking along +z. What you read when it opens, and after hitting one. */
  jam?: { cars(): THREE.Object3D[]; opens: string; says: string }
  toll?: { sign: [string, string]; says: string }
  /** Rock in the way: after the bang, and after driving into it too early. */
  blast?: { rock: string; says: string; shut: string }
  /** One of the two carriages of the train, half as long as it all, looking along +z. */
  train?: { car(front: boolean): THREE.Object3D; says: string }
  /** What glides across the water: something flat to drive on, with its deck at the origin. */
  boat?: { build(w: number, long: number): THREE.Object3D; water: string }
  /** Turning arms: one of them, `r` metres long from the origin along +z, and the post in the middle. */
  bar?: { arm(r: number): THREE.Object3D; hub(): THREE.Object3D; says: string }
  /** What comes down on a lane: 4.6 m along the road, 4.4 m wide, its underside at the origin. */
  press?: { build(i: number): THREE.Object3D; frame: string; says: string }
  /** Plates with their upper side at the origin, and what is under them. */
  plates?: { build(w: number, long: number): THREE.Object3D; pool: Paint; glow?: string }
  /** A post `r` metres around the origin. */
  bumper?: { build(r: number, i: number): THREE.Object3D; says: string }
  /** What you read on the way up, and the colours of the catapult. */
  launch?: { says: string; colors: [string, string] }
  /** A piece of a wall between two lanes, `every` metres long along +z and about 0.7 m wide. */
  rows?: { build(): THREE.Object3D; every: number }
  /** Water over the road, and what you read as you drive into it. */
  flood?: { water: string; says: string }
  /** The avalanche: what you read as it breaks loose and once it has you, and the shelters. */
  chase?: { warns: string; says: string; gallery: string; sign: [string, string] }
  /** What hits the marked spots, standing on the origin. It drops from above, or is there in a flash. */
  strike?: { build(): THREE.Object3D; falls: boolean; color: string; says: string; burst: string[] }
  /** Lays snow on every model. */
  frost?: string
  /** A snow line: between these two heights the land and everything on it turns white. */
  snow?: { from: number; full: number; color: string }
  banner: { front: string; back: string; bg?: string; frame?: string }
  /** What the wheels throw up. */
  dust: string
  /** Bridges: the deck, and what it stands on. Without `pillar` it doesn't need any. */
  bridge?: { deck: string; pillar?: string; every?: number }
  /** Who wanders across the road, and what you read after hitting one. */
  crosser: { build(): THREE.Object3D; voice: DriverId; says: string }
  /** Everything that only this map has. */
  decor(site: Site): void
}

/** What `decor` builds with. Positions are road coordinates: `f` = how far round the lap (0 … 1), `lat` = metres right of the centre line. */
export class Site {
  readonly rnd = rng(77)
  readonly root = new THREE.Group()
  /** Small things vanish when they'd be a few pixels high. */
  readonly parts: { o: THREE.Object3D; x: number; z: number; far: number }[] = []
  /** Ground that is taken; nothing is planted there. */
  private taken: { x: number; z: number; r: number }[] = []
  readonly movers: ((t: number) => void)[] = []
  private heights = new Float32Array(0)
  private seg = 1
  constructor(readonly track: Track, readonly look: MapLook, readonly detail: 0 | 1) {}

  /** Fewer copies on slow devices. */
  many = (n: number) => Math.round(n * (this.detail ? 1 : 0.55))
  at = (f: number, lat = 0) => this.track.at(f, lat)

  private add(o: THREE.Object3D, center: THREE.Vector3, radius: number, size = radius) {
    this.parts.push({ o, x: center.x, z: center.z, far: radius + size * 100 + 40 })
    if (o.parent !== this.root) this.root.add(o)
  }
  /** Add a finished model where it stands. */
  put<T extends THREE.Object3D>(o: T, snow = true): T {
    bake(o)
    if (snow && this.look.frost) frost(o, this.look.frost)
    else if (snow && this.look.snow && o.position.y > (this.look.snow.from + this.look.snow.full) / 2) frost(o, this.look.snow.color)
    const box = new THREE.Box3().setFromObject(o), b = box.getBoundingSphere(new THREE.Sphere())
    this.add(o, b.center, b.radius)
    this.taken.push({ x: b.center.x, z: b.center.z, r: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 })
    return o
  }
  /** Put one model beside (or over) the road, turned along it. Further out it stands on the land. */
  place<T extends THREE.Object3D>(o: T, f: number, lat: number, yaw = 0, y = 0): T {
    return this.placeAt(o, f, this.out(f, lat), yaw, y)
  }
  /** The same without looking for a fence: for the side road of a fork, and what stands between the two. */
  placeAt<T extends THREE.Object3D>(o: T, f: number, lat: number, yaw = 0, y = 0): T {
    const p = this.at(f, lat), out = Math.abs(lat) - this.track.edge(f * this.track.len, lat) > 5
    // The lowest corner decides, so nothing hovers on a slope.
    const floor = out ? Math.min(...[[0, 0], [4, 4], [4, -4], [-4, 4], [-4, -4]].map(([a, b]) => this.ground(p.x + a, p.z + b))) : p.y - this.track.rampAt(f * this.track.len, lat)
    o.position.set(p.x, floor + y, p.z)
    o.rotation.y = Math.atan2(p.tx, p.tz) + yaw
    return this.put(o)
  }
  /** Behind the fence stays behind the fence where that stands further out. */
  private out(f: number, lat: number) {
    return Math.abs(lat) > HALF ? lat + Math.sign(lat) * (this.track.edge(f * this.track.len, lat) - FENCE) : lat
  }
  /** Where there is nothing to stand on. */
  over(x: number, z: number) {
    const { track } = this
    if (!track.def.open) return false
    return track.around(x, z, 70).some((n) => {
      const pit = Math.abs(n.lat) > FENCE - 0.5 && !track.bridgeAt(n.s) && track.dropAt(n.s, n.lat)
      return !!pit && Math.abs(n.lat) < track.edge(n.s, n.lat) + pitWidth(pit) + 6
    })
  }
  /** On a road, or closer than `room` metres to the fence of one, whether it runs above or below. */
  private onRoad(x: number, z: number, room: number) {
    return this.track.around(x, z, 70).some((n) => Math.abs(n.lat) < this.track.edge(n.s, n.lat) + room)
  }
  /** Keep the ground around a point free. */
  reserve(x: number, z: number, r: number) {
    this.taken.push({ x, z, r })
  }
  /** Copies of a small model in a place of their own, never left out. */
  copies(root: THREE.Object3D, model: THREE.Object3D, spots: Spot3[]) {
    scatter(root, bake(model), spots, { shadow: false })
  }
  /** Many copies of one model at points in the world. */
  scatter(model: THREE.Object3D, spots: Spot3[], opt: Scatter & { snow?: boolean } = {}) {
    const line = opt.snow === false || this.look.frost ? undefined : this.look.snow
    if (line) {
      const high = (p: Spot3) => p[1] > (line.from + line.full) / 2, up = spots.filter(high)
      if (up.length) {
        // The ones up there get a white coat of their own.
        const white = bake(model).clone()
        white.traverse((o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).geometry = (o as THREE.Mesh).geometry.clone()))
        frost(white, line.color)
        this.scatter(white, up, { ...opt, snow: false })
        spots = spots.filter((p) => !high(p))
      }
      if (!spots.length) return
    }
    bake(model)
    if (this.look.frost && opt.snow !== false) frost(model, this.look.frost)
    const size = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere()).radius
    for (const im of scatter(this.root, model, spots, opt)) this.add(im, im.boundingSphere!.center, im.boundingSphere!.radius, size)
  }
  /** Spots beside the road for `scatter`, standing on the ground. Left out where there is none. */
  row(list: [f: number, lat: number, scale?: number, yaw?: number][]): Spot3[] {
    return list.flatMap(([f, lat, scale = 1, yaw = 0]): Spot3[] => {
      const q = this.at(f, this.out(f, lat))
      return this.over(q.x, q.z) || this.track.crossAt(f * this.track.len, 1.5) ? [] : [[q.x, this.ground(q.x, q.z), q.z, scale, Math.atan2(q.tx, q.tz) + yaw]]
    })
  }
  /** Random free points on dry land, `min` to `max` metres from the road. Call it after placing the big things. */
  beside(count: number, min: number, max: number, ok: (x: number, z: number) => boolean = () => true): V[] {
    const { track, rnd } = this, out: V[] = []
    for (let q = 0; q < count * 30 && out.length < count; q++) {
      const s = track.spotAt(rnd() * track.len), a = rnd() * TAU, d = min + rnd() * (max - min), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d
      if (track.around(x, z, 70).every((n) => n.d >= min + track.edge(n.s, n.lat) - FENCE) && this.free(x, z) && ok(x, z)) out.push([x, this.ground(x, z), z])
    }
    return out
  }
  /** `n` onlookers at the fence between two points of the lap, facing the road. */
  crowd(models: THREE.Object3D[], stands: [from: number, to: number, n: number][]) {
    for (const m of models) {
      const list = stands.flatMap(([a, b, n]) =>
        Array.from({ length: this.many(n) }, (): [number, number, number, number] => {
          const side = this.rnd() > 0.5 ? 1 : -1
          return [a + this.rnd() * (b - a), side * (FENCE + 1.2 + this.rnd() * 2.2), 0.95 + this.rnd() * 0.2, (side * Math.PI) / 2]
        }),
      )
      this.scatter(m, this.row(list), { shadow: this.detail > 0, hop: true, snow: false })
    }
  }
  /**
   * Buildings side by side along the road, fronts (+z) towards it. `w` and `d` are their width
   * and depth. Where one would not fit, there is a gap.
   */
  street(models: { o: THREE.Object3D; w: number; d: number }[], from: number, to: number, { sides = [1, -1], gap = 0.6, back = 1.6 } = {}) {
    const { track } = this, spots: Spot3[][] = models.map(() => [])
    for (const side of sides) {
      let n = Math.floor(this.rnd() * models.length)
      for (let f = from; f < to; ) {
        const { w, d } = models[n % models.length], mid = f + w / 2 / track.len, q = this.at(mid, side * (track.edge(mid * track.len, side) + back + d / 2))
        const corners = [-1, 0, 1].flatMap((a) => [-1, 1].map((b): [number, number] => [q.x + (q.tx * a * w - q.tz * b * d) / 2, q.z + (q.tz * a * w + q.tx * b * d) / 2]))
        const fits = corners.every(([x, z]) => !this.onRoad(x, z, 0.8)) && !track.bridgeAt(mid * track.len) && !corners.some(([x, z]) => this.over(x, z)) && this.free(q.x, q.z, Math.min(w, d) / 2 - 1.5)
        if (!fits) {
          f += 4 / track.len
          continue
        }
        spots[n % models.length].push([q.x, Math.min(...corners.map(([x, z]) => this.ground(x, z))), q.z, 1, Math.atan2(q.tx, q.tz) + (side * Math.PI) / 2])
        this.taken.push({ x: q.x, z: q.z, r: Math.min(w, d) / 2 })
        f += (w + gap) / track.len
        n += 1 + Math.floor(this.rnd() * (models.length - 1))
      }
    }
    models.forEach(({ o }, i) => spots[i].length && this.scatter(o, spots[i]))
  }
  /** Put a model at a point in the world, on the ground. */
  stand<T extends THREE.Object3D>(o: T, x: number, z: number, yaw = 0, y = 0): T {
    o.position.set(x, this.ground(x, z) + y, z)
    o.rotation.y = yaw
    return this.put(o)
  }
  sign(f: number, lat: number, text: string, sub: string, bg?: string) {
    this.place(signBoard(text, sub, bg), f, lat, lat > 0 ? 0.25 : -0.25)
  }
  /** Chequered band across the road. */
  band(f: number, to: number) {
    this.strip(this.ribbon(-HALF, HALF, 0.05, 4, f, to), TEX(rauten([4, 1, 1])))
  }
  /**
   * Shed to drive through. Built in slices that follow the road, so its walls can never
   * end up standing on it; keep it off the ramps.
   */
  tunnel(from: number, to: number, sign: [string, string, string], wall: THREE.Material = C.wood, roof: THREE.Material = C.roof) {
    const n = 6, slice = ((to - from) * this.track.len) / n, w = FENCE * 2 + 3, shed = new THREE.Group()
    const at = (f: number) => {
      const q = this.at(f), g = G(shed, [q.x, q.y - 0.2, q.z])
      g.rotation.set(-Math.atan(q.slope), Math.atan2(q.tx, q.tz), 0, 'YXZ')
      return g
    }
    for (let i = 0; i < n; i++) {
      const g = at(from + ((i + 0.5) / n) * (to - from))
      for (const s of [-1, 1]) {
        M(g, box(0.6, 7, slice + 0.3), wall, [s * (w / 2 + 0.2), 3.5, 0])
        M(g, box(w * 0.63, 0.4, slice + 1.1), roof, [s * w * 0.28, 10, 0], [0, 0, -s * 0.5])
      }
    }
    for (const f of [from, to]) {
      const g = at(f)
      M(g, slab(shape([[-w / 2, 0], [w / 2, 0], [w / 2, 0.5], [0, w * 0.289], [-w / 2, 0.5]]), 0.4), C.dark, [0, 6.6, -0.2])
      if (f === from) M(g, new THREE.PlaneGeometry(13, 2.6), TEX(signTex(...sign, 1024, 210)), [0, 8.7, -0.3], [0, Math.PI, 0])
    }
    this.put(shed)
  }
  /** A tube along the road with an arched ceiling, for real tunnels. `lat` picks the side road of a fork. */
  tube(from: number, to: number, look: Tube) {
    tube(this, from, to, look)
  }
  /** Something that moves by itself; gets the time in seconds. */
  tick(fn: (t: number) => void) {
    this.movers.push(fn)
  }

  free(x: number, z: number, room = 1.5) {
    const { track } = this
    if (track.around(x, z, 70).some((n, i) => (i || track.bridgeAt(n.s) || track.edge(n.s, n.lat) > FENCE) && Math.abs(n.lat) < track.edge(n.s, n.lat) + 1 + Math.max(0, room))) return false
    return !this.over(x, z) && !this.look.lakes?.some((l) => Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.15) && !this.taken.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + room)
  }
  /** Height of the land. */
  ground = (x: number, z: number) => {
    const { seg, heights } = this
    const fx = clamp((x / SIZE + 0.5) * seg, 0, seg - 0.001), fz = clamp((z / SIZE + 0.5) * seg, 0, seg - 0.001)
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = (a: number, b: number) => heights[b * (seg + 1) + a]
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
  }

  /** Strip along the road between two lateral offsets. */
  ribbon(a: number | ((i: number) => number), b: number | ((i: number) => number), y: number | ((u: number) => number), vLen: number, from = 0, to = 1, every = 1) {
    const { track } = this, n = track.n, pos: number[] = [], uv: number[] = [], idx: number[] = []
    const i0 = Math.round(from * n), i1 = Math.round(to * n), reps = Math.round(track.len / vLen)
    for (let i = i0, row = 0; i <= i1; i += every, row++) {
      const s = (i / n) * track.len
      for (const [u, l] of [[0, a], [1, b]] as const) {
        const lat = typeof l === 'function' ? l(i % n) : l, p = track.spotAt(s, lat)
        pos.push(p.x, p.y - track.rampAt(s, lat) + (typeof y === 'function' ? y(u) : y), p.z)
        uv.push(u, (i / n) * reps)
      }
      // Seen from above, `lat` grows to the right: wind the triangles to face up.
      if (row) {
        const q = row * 2 - 2
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  /** Flat ground along the road, painted in squares of `every` metres that ignore its bends. */
  lay(a: number | ((i: number) => number), b: number | ((i: number) => number), y: number, from: number, to: number, paint: Paint, every: number, glow = false) {
    const g = this.ribbon(a, b, y, 10, from, to), { position: p, uv } = g.attributes
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / every, p.getZ(i) / every)
    const tex = canvasTex(256, 256, paint, [1, 1])
    this.strip(g, TEX(tex, glow ? { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.75 } : {}))
  }
  /** Add a ribbon, cut into lengths that can be skipped when out of sight. */
  strip(g: THREE.BufferGeometry, m: THREE.Material, cast = false) {
    this.cut(g, m, Array.from({ length: Math.ceil(g.index!.count / 1200) }, (_, i) => g.index!.array.slice(i * 1200, i * 1200 + 1200)), cast)
  }
  /** One mesh per index list, all sharing the corners of `g`. */
  private cut(g: THREE.BufferGeometry, m: THREE.Material, lists: ArrayLike<number>[], cast: boolean) {
    const p = g.attributes.position, v = new THREE.Vector3()
    for (const list of lists) {
      const part = new THREE.BufferGeometry(), box = new THREE.Box3()
      for (const [k, a] of Object.entries(g.attributes)) part.setAttribute(k, a)
      part.setIndex(new THREE.BufferAttribute((p.count > 65535 ? Uint32Array : Uint16Array).from(list), 1))
      for (let i = 0; i < list.length; i++) box.expandByPoint(v.fromBufferAttribute(p, list[i]))
      part.boundingBox = box
      part.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
      const mesh = new THREE.Mesh(part, m)
      mesh.receiveShadow = true
      mesh.castShadow = cast
      this.root.add(mesh)
    }
  }

  // ---------- what every map has ----------
  /** Metres from a place on a bridge to its nearer end. */
  private ashore(s: number) {
    const { track } = this, b = track.def.bridges!.find((b) => track.wrapS(s - b.from * track.len) < (b.to - b.from) * track.len)!
    return Math.min(track.wrapS(s - b.from * track.len), track.wrapS(b.to * track.len - s))
  }
  /** The land has a corner every few metres, too few for the gap beside a side road. So it is dug out under both roads, too. */
  private trench(s: number, lat: number) {
    const b = this.track.branchAt(s, lat), far = b ? lat * b.fork.side : 0
    return b?.fork.gap && b.island && far > 2 && far < b.mid + b.fork.w - 1.5 ? b.fork.gap : undefined
  }
  land() {
    const { track, look, detail } = this, seg = (this.seg = detail ? 150 : 110), n = seg + 1
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), H = (this.heights = new Float32Array(n * n))
    const [g1, g2] = look.land.stripes.map((c) => new THREE.Color(c)), { floor } = look.land, deep = new THREE.Color(look.pit.wall).multiplyScalar(0.4), dry = new THREE.Color(look.land.dry), rock = new THREE.Color(look.land.rock), white = new THREE.Color(look.snow?.color), c = new THREE.Color()
    // As high as the land in the middle would be.
    const banks = (look.lakes ?? []).map((l) => track.at(track.locate(l.x, l.z).s / track.len).y * 0.9 + look.hills(l.x, l.z))
    for (let j = 0, i = 0; j < n; j++)
      for (let q = 0; q < n; q++, i++) {
        const x = (q / seg - 0.5) * SIZE, z = (j / seg - 0.5) * SIZE, roads = track.around(x, z, 95), firm = roads.filter((n) => !track.bridgeAt(n.s)), height = (n: { s: number; lat: number }) => track.spotAt(n.s, n.lat).y - track.rampAt(n.s, n.lat)
        // Under a road that winds up over itself, the lowest turn counts.
        const near = firm[0] ?? (roads.length ? roads.reduce((a, b) => (height(b) < height(a) ? b : a)) : track.locate(x, z)), y0 = height(near), road = track.spotAt(near.s), d = Math.hypot(road.x - x, road.z - z), air = !firm.length && track.bridgeAt(near.s)
        const edge = track.edge(near.s, near.lat), w = air ? 1 : smooth(edge + 1.5, edge + (look.shore ?? 34), d), pit = Math.abs(near.lat) > HALF - 2 && !air ? (track.dropAt(near.s, near.lat) ?? this.trench(near.s, near.lat)) : undefined
        // Rough land has a skin of its own; the coarse land stays well below it.
        // Between a high road and a low one the land slopes; it doesn't jump halfway.
        let base = y0
        if (track.def.bridges && firm.length > 1) {
          const pull = firm.map((n) => (1 / Math.max(1, n.d) - 1 / 96) ** 2)
          base = firm.reduce((a, n, i) => a + height(n) * pull[i], 0) / pull.reduce((a, b) => a + b)
        }
        let y = (y0 - (Math.abs(near.lat) > HALF && edge > FENCE ? 0.9 : 0.16)) * (1 - w) + (base * 0.9 + look.hills(x, z)) * w
        if (pit) y = Math.min(y, y + (y0 - pit.deep - (pit.wet ? 1.2 : 0) - y) * (1 - smooth(edge + pitWidth(pit), edge + pitWidth(pit) + 14, d)))
        // A bank of earth at both ends of a bridge, and a cutting where a road runs lower than the one next to it.
        for (const n of roads) if (track.bridgeAt(n.s)) y = Math.max(y, height(n) - 1.6 - 0.8 * Math.hypot(this.ashore(n.s), Math.max(0, n.d - track.edge(n.s, n.lat))))
        for (const n of roads) if (track.bridgeAt(n.s)) y = Math.min(y, height(n) - 1.2 + 0.9 * Math.max(0, n.d - track.edge(n.s, n.lat) - 1.5))
        for (const n of firm.slice(1)) y = Math.min(y, height(n) - 0.2 + 0.9 * Math.max(0, n.d - track.edge(n.s, n.lat) - 1.5))
        for (const [n, l] of (look.lakes ?? []).entries()) {
          const u = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz)
          if (l.dug && u < 1.5) y += (banks[n] - (u < 1 ? l.up + 0.4 : 0) * (1 - smooth(0.85, 1, u)) - y) * (1 - smooth(1.08, 1.5, u)) * smooth(edge + 2, edge + 7, d)
        }
        H[i] = y
        pos.set([x, y, z], i * 3)
        c.copy(Math.sin(d * 0.55) > 0 ? g1 : g2).lerp(dry, 0.35 + 0.35 * Math.sin(x * 0.043) * Math.sin(z * 0.05)) // mown stripes
        if (look.snow) c.lerp(white, smooth(look.snow.from, look.snow.full, y + Math.sin(x * 0.11) * 2.5 + Math.cos(z * 0.13) * 2.5))
        else if (y > 40) c.lerp(rock, smooth(40, 54, y))
        if (floor) c.set('#ffffff')
        // It gets darker on the way down, or snow at the bottom would look like snow next to you.
        if (pit) c.lerp(deep, 0.85 * smooth(1, Math.min(pit.deep, 12), y0 - y))
        c.toArray(col, i * 3)
      }
    const tiles: number[][] = Array.from({ length: 25 }, () => [])
    for (let j = 0; j < seg; j++)
      for (let q = 0; q < seg; q++) {
        const a = j * n + q
        tiles[Math.floor((j * 5) / seg) * 5 + Math.floor((q * 5) / seg)].push(a, a + n, a + 1, a + n, a + n + 1, a + 1)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(tiles.flat()), 1))
    g.computeVertexNormals()
    if (floor) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * n * 2 }, (_, i) => pos[(i >> 1) * 3 + (i % 2 ? 2 : 0)] / floor.every), 2))
    this.cut(g, floor ? TEX(canvasTex(512, 512, floor.paint, [1, 1]), { vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), tiles, false)
    for (const l of look.lakes ?? []) M(this.root, cyl(1, 1, 0.3, 36), S(l.color), [l.x, this.ground(l.x, l.z) + l.up, l.z], [0, 0, 0], [l.rx, 1, l.rz]).castShadow = false
  }

  road() {
    const { track, look } = this, { road } = look
    const top = canvasTex(512, 512, (x, w, h) => {
      if (road.paint) return road.paint(x, w, h)
      x.fillStyle = road.base
      x.fillRect(0, 0, w, h)
      const r = rng(3)
      for (const cx of [0.27, 0.73]) {
        const g = x.createLinearGradient((cx - 0.13) * w, 0, (cx + 0.13) * w, 0)
        g.addColorStop(0, `rgba(${road.rut},0)`)
        g.addColorStop(0.5, `rgba(${road.rut},.75)`)
        g.addColorStop(1, `rgba(${road.rut},0)`)
        x.fillStyle = g
        x.fillRect((cx - 0.13) * w, 0, 0.26 * w, h)
      }
      for (let i = 0; i < 1700; i++) {
        x.fillStyle = road.pebbles[i % road.pebbles.length]
        x.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 3.6)
      }
      if (road.edge) {
        x.fillStyle = road.edge
        for (const u of [0.035, 0.945]) x.fillRect(u * w, 0, 0.02 * w, h)
      }
    }, [1, 1])
    this.strip(this.ribbon(-HALF, HALF, 0.03, 10), TEX(top, road.glow ? { emissive: '#ffffff', emissiveMap: top, emissiveIntensity: 0.5 } : {}))
    const verge = S(road.verge), step = track.len / track.n
    for (const side of [-1, 1]) {
      const rim = (i: number) => {
        const b = track.branchAt(i * step, side)
        if (b) return side * (b.island ? b.island[0] + 0.3 : HALF)
        return side * (track.edge(i * step, side) + (track.openAt(i * step, side) ? 0 : 0.8 + Math.sin(i * 0.9) * 0.3))
      }
      const kerb = side * (HALF - 0.1)
      this.strip(side < 0 ? this.ribbon(rim, kerb, (u) => (u ? 0.05 : -0.05), 10) : this.ribbon(kerb, rim, (u) => (u ? -0.05 : 0.05), 10), verge)
    }
    const kerbs: [Spot3[], Spot3[]] = [[], []], posts: Spot3[] = []
    for (let i = 0; i < track.n; i++) {
      const s = (i / track.n) * track.len, yaw = Math.atan2(track.tx[i], track.tz[i])
      for (const side of [-1, 1]) {
        if (track.crossAt(s)) continue
        if (i % 2 === 0 && Math.abs(track.k[i]) > 0.008) {
          const q = track.spotAt(s, side * (HALF + 0.2))
          kerbs[(i / 2) % 2].push([q.x, q.y + 0.1, q.z, 1, yaw])
        }
        if (i % 5 === 0 && !track.openAt(s, side)) {
          const q = track.spotAt(s, side * (track.edge(s, side) + 0.15))
          posts.push([q.x, q.y - track.rampAt(s, side * FENCE) - 0.1, q.z, 1, yaw])
        }
      }
    }
    kerbs.forEach((list, i) => {
      const m = G()
      M(m, cyl(0.3, 0.3, 1.45, 6, true), S(road.kerb[i]), [0, -0.06, 0], [Math.PI / 2, 0, 0])
      this.scatter(m, list, { shadow: false })
    })
    const post = G()
    M(post, cyl(0.13, 0.15, 1.5, 5), road.post ? S(road.post) : C.wood, [0, 0.6, 0])
    const rail = S(road.rail, true)
    for (const side of [-1, 1]) {
      const at = (i: number) => side * (track.edge(i * step, side) + 0.12), near = (FENCE + 1.5) / track.len, gaps = [...(track.def.open ?? []).filter((o) => o.side !== -side), ...track.crossings.flatMap((c) => [c.a, c.b]).map((s) => ({ from: s / track.len - near, to: s / track.len + near }))].sort((a, b) => a.from - b.from)
      for (const [from, to] of [...gaps.map((o, i) => [i ? gaps[i - 1].to : 0, o.from]), [gaps.at(-1)?.to ?? 0, 1]]) for (const y of [0.5, 1.02]) this.strip(this.ribbon(at, at, (u) => y + u * 0.2, 10, from, to, 2), rail, true)
    }
    hazards(this)
    roads(this, TEX(top, road.glow ? { emissive: '#ffffff', emissiveMap: top, emissiveIntensity: 0.5 } : {}), verge, rail, posts)
    this.scatter(post, posts)
    this.plazas()

    const planks = road.planks?.map((c) => S(c)) ?? [C.wood, C.pale]
    for (const r of track.def.ramps) {
      const b = r.fork && track.branchAt(r.at * track.len, typeof r.fork === 'number' ? r.fork : 0), lat = b ? b.mid * b.fork.side : 0, half = b ? b.fork.w : HALF
      const n = 10, s0 = r.at * track.len, g = new THREE.Group()
      for (let i = 0; i < n; i++) {
        const s = s0 + ((i + 0.5) / n) * r.len, q = track.spotAt(s, lat), slope = (track.rampAt(s + 0.4, lat) - track.rampAt(s - 0.4, lat)) / 0.8 + q.slope
        const plank = M(g, box(half * 2 - 0.4, 0.14, r.len / n + 0.05), planks[i % 2], [q.x, q.y - 0.02, q.z])
        plank.rotation.set(-Math.atan(slope), Math.atan2(q.tx, q.tz), 0, 'YXZ')
      }
      const e = track.spotAt(s0 + r.len - 0.05, lat), lip = M(g, box(half * 2 - 0.4, r.h, 0.12), C.dark, [e.x, e.y - r.h * 0.5, e.z])
      lip.rotation.y = Math.atan2(e.tx, e.tz)
      this.put(g, false)
    }
  }

  /** Where the course runs across itself: one surface for both roads, and warning signs before it. */
  private plazas() {
    const { track, look } = this
    if (!track.crossings.length) return
    const { base, kerb } = look.road, tex = look.road.plaza ? canvasTex(512, 512, look.road.plaza) : canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = base
      x.fillRect(0, 0, w, h)
      // Hatched like a box junction: do not stop here.
      x.strokeStyle = kerb[1]
      x.lineWidth = 7
      for (let i = -8; i <= 8; i++) for (const d of [-1, 1]) {
        x.beginPath()
        x.moveTo((i * w) / 4, 0)
        x.lineTo((i * w) / 4 + d * w, h)
        x.stroke()
      }
      x.lineWidth = 14
      x.strokeStyle = kerb[0]
      x.strokeRect(7, 7, w - 14, h - 14)
    })
    const warn = canvasTex(128, 128, (x) => {
      x.fillStyle = '#c4202c'
      x.beginPath()
      for (const [px, py] of [[64, 6], [124, 114], [4, 114]]) x.lineTo(px, py)
      x.fill()
      x.fillStyle = '#ffffff'
      x.beginPath()
      for (const [px, py] of [[64, 32], [102, 102], [26, 102]]) x.lineTo(px, py)
      x.fill()
      x.strokeStyle = '#16181d'
      x.lineWidth = 9
      for (const d of [-1, 1]) {
        x.beginPath()
        x.moveTo(64 - d * 15, 58)
        x.lineTo(64 + d * 15, 94)
        x.stroke()
      }
    })
    const post = G(), spots: Spot3[] = [], mat = TEX(warn, { transparent: false, alphaTest: 0.5 })
    M(post, cyl(0.1, 0.12, 3, 6), C.iron, [0, 1.5, 0.05])
    M(post, new THREE.PlaneGeometry(2.6, 2.6), mat, [0, 3.6, 0], [0, Math.PI, 0])
    const top = TEX(tex, look.road.glow ? { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.5 } : {})
    for (const c of track.crossings) {
      const p = track.spotAt(c.a), g = G(this.root, [c.x, c.y + 0.065, c.z])
      g.rotation.set(-Math.atan(p.slope), Math.atan2(p.tx, p.tz), 0, 'YXZ')
      M(g, new THREE.PlaneGeometry(HALF * 2, HALF * 2), top, [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false
      for (const s of [c.a, c.b]) for (const side of [-1, 1]) {
        const q = track.spotAt(s - 24, side * (track.edge(s - 24, side) + 1.3))
        spots.push([q.x, q.y - 0.1, q.z, 1, Math.atan2(q.tx, q.tz)])
      }
    }
    this.scatter(post, spots, { snow: false })
  }

  start() {
    const { banner } = this.look, arch = G(), wood = banner.frame ? S(banner.frame) : C.wood
    for (const s of [-1, 1]) {
      M(arch, box(0.8, 7.8, 0.8), wood, [s * (FENCE + 0.7), 3.9, 0])
      M(arch, box(1.2, 0.6, 1.2), C.stone, [s * (FENCE + 0.7), 0.3, 0])
      M(arch, box(0.35, 2.6, 0.35), wood, [s * (FENCE - 0.6), 6.5, 0], [0, 0, s * 0.8])
      wreath(arch, 0, 0.8, 11).position.set(s * (FENCE + 0.7), 8.1, 0)
      M(arch, box(FENCE + 1.6, 0.35, 2), C.roof, [s * (FENCE / 2 + 0.6), 9.8, 0], [0, 0, -s * 0.16])
    }
    // Facing the grid: the kart looks along +z, so the readable side is -z.
    M(arch, box(FENCE * 2 + 2.4, 2.2, 0.5), C.gold, [0, 7.6, 0])
    M(arch, new THREE.PlaneGeometry(FENCE * 2 + 2.2, 2.1), TEX(signTex(banner.front, '', banner.bg)), [0, 7.6, -0.27], [0, Math.PI, 0])
    M(arch, new THREE.PlaneGeometry(FENCE * 2 + 2.2, 2.1), TEX(signTex(banner.back, '', banner.bg)), [0, 7.6, 0.27])
    this.place(arch, 0, 0)
    this.band(0, 0.0035)
  }

  /** Chevrons on the outside of the tight bends. */
  bends() {
    const { track } = this
    const tex = canvasTex(256, 128, (x) => {
      x.fillStyle = '#fbfaf2'
      x.fillRect(0, 0, 256, 128)
      x.fillStyle = '#a3202b'
      for (let i = 0; i < 3; i++) {
        x.beginPath()
        const o = 24 + i * 76
        x.moveTo(o, 14)
        x.lineTo(o + 30, 14)
        x.lineTo(o + 66, 64)
        x.lineTo(o + 30, 114)
        x.lineTo(o, 114)
        x.lineTo(o + 36, 64)
        x.fill()
      }
    })
    for (const dir of [1, -1]) {
      const spots: Spot3[] = []
      for (let i = 0; i < track.n; i += 11) {
        if (track.k[i] * dir < 0.031) continue
        const s = (i / track.n) * track.len, q = track.spotAt(s, -dir * (track.edge(s, -dir) + 1.1))
        if (track.openAt(s, -dir)) continue
        spots.push([q.x, q.y - 0.1, q.z, 1, Math.atan2(q.tx, q.tz) - dir * 0.75])
      }
      if (!spots.length) continue
      const g = G(), face = new THREE.PlaneGeometry(3.1, 1.5)
      M(g, box(3.2, 1.6, 0.12), C.dark, [0, 2.1, 0.08])
      if (dir < 0) face.attributes.uv.array.forEach((_, i, a) => i % 2 === 0 && ((a as Float32Array)[i] = 1 - (a as Float32Array)[i]))
      M(g, face, TEX(tex), [0, 2.1, 0], [0, Math.PI, 0])
      for (const s of [-1, 1]) M(g, cyl(0.09, 0.1, 1.6, 6), C.wood, [s * 1.1, 0.8, 0.05])
      this.scatter(g, spots)
    }
  }

  /** The mountains all around, as one mesh. */
  peaks() {
    if (!this.look.peaks) return
    const { rnd } = this, { top, rock, foot, snowline } = this.look.peaks, all = new THREE.Group(), c = new THREE.Color()
    const pos: number[] = [], col: number[] = []
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU, r = 410 + (i % 3) * 70 + rnd() * 25, h = 88 + rnd() * 62 + (i % 5 === 0 ? 45 : 0), turn = rnd() * 6
      const g = new THREE.ConeGeometry(98 + rnd() * 34, h, 9, 7).toNonIndexed(), q = g.attributes.position
      for (let j = 0; j < q.count; j++) {
        const y = q.getY(j), ph = Math.round(Math.atan2(q.getZ(j), q.getX(j)) * 10), f = 1 + 0.24 * Math.sin(ph * 1.7 + i * 3 + y * 0.09), u = (y + h / 2) / h
        q.setX(j, q.getX(j) * f)
        q.setZ(j, q.getZ(j) * f)
        c.set(u > snowline + 0.09 * Math.sin(ph * 2 + i) ? top : u > 0.24 ? rock : foot)
        col.push(c.r, c.g, c.b)
      }
      g.rotateY(turn).translate(Math.sin(a) * r, h / 2 + 2, Math.cos(a) * r)
      pos.push(...q.array)
      if (i % 5) continue
      const cross = G(all, [Math.sin(a) * r, h + 1, Math.cos(a) * r], [0, a, 0])
      M(cross, box(1.1, 14, 1.1), C.dark, [0, 6, 0])
      M(cross, box(7, 1.1, 1.1), C.dark, [0, 9, 0])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    this.root.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })), bake(all))
    all.children.forEach((m) => (m.castShadow = false))
  }
}

/** Item boxes or flowers: only those near a camera are turned and drawn. */
class Pickups {
  private ims: THREE.InstancedMesh[]
  private spots: V[]
  private o = new THREE.Object3D()
  constructor(readonly root: THREE.Group, track: Track, model: THREE.Object3D, places: { s: number; lat: number }[], up: number, private speed: number) {
    this.spots = places.map((b) => {
      const q = track.spotAt(b.s, b.lat)
      return [q.x, q.y + up, q.z]
    })
    this.ims = bake(model).children.map((c) => {
      const m = c as THREE.Mesh, im = new THREE.InstancedMesh(m.geometry, m.material, places.length)
      im.castShadow = im.receiveShadow = true
      im.frustumCulled = false
      root.add(im)
      return im
    })
  }
  tick(t: number, eyes: THREE.Vector3[], gone: (i: number) => boolean) {
    let n = 0
    this.spots.forEach(([x, y, z], i) => {
      if (gone(i) || !eyes.some((e) => (e.x - x) ** 2 + (e.z - z) ** 2 < 130 ** 2)) return
      this.o.position.set(x, y, z)
      this.o.rotation.y = t * this.speed + i * 0.7
      this.o.updateMatrix()
      for (const im of this.ims) im.setMatrixAt(n, this.o.matrix)
      n++
    })
    for (const im of this.ims) {
      im.count = n
      im.instanceMatrix.needsUpdate = true
    }
  }
}
function crate() {
  const g = G(), side = TEX(rauten())
  M(g, rbox(1.3, 1.3, 1.3, 0.1), C.wood)
  for (let q = 0; q < 4; q++) M(G(g, [0, 0, 0], [0, (q * Math.PI) / 2, 0]), new THREE.PlaneGeometry(1.04, 1.04), side, [0, 0, 0.66])
  return g
}

export class World {
  readonly root = new THREE.Group()
  readonly site: Site
  private pickups: [Pickups, Pickups] | null = null
  private steps: (() => void)[]
  private special: Moving | null = null
  constructor(readonly track: Track, readonly look: MapLook, detail: 0 | 1) {
    const s = (this.site = new Site(track, look, detail))
    this.root.add(s.root)
    this.steps = [
      () => s.land(),
      () => s.road(),
      () => (s.start(), s.bends(), s.peaks()),
      () => {
        const g = new THREE.Group()
        this.special = buildSpecials(s, g)
        this.root.add(bake(g))
      },
      () => look.decor(s),
      () => {
        const g = new THREE.Group()
        this.root.add(g)
        this.pickups = [new Pickups(g, track, crate(), track.boxes, 1.25, 1.4), new Pickups(g, track, buildFlower(), track.flowers, 0.85, 2)]
        // Nothing here moves except what was marked `live`.
        const freeze = (o: THREE.Object3D) => {
          if (o.userData.live) return
          o.updateMatrix()
          o.matrixAutoUpdate = false
          o.children.forEach(freeze)
        }
        freeze(this.root)
        this.root.updateMatrixWorld(true)
      },
    ]
  }
  /** Do the next bit of building; false when there is nothing left. */
  step() {
    this.steps.shift()?.()
    return this.steps.length > 0
  }
  tick(t: number, race: RaceRuntime, eyes: THREE.Vector3[]) {
    for (const f of this.site.movers) f(t)
    this.special?.(race.ms, t)
    this.pickups![0].tick(t, eyes, (i) => race.boxesOut[i])
    this.pickups![1].tick(t, eyes, (i) => race.flowerGone(i))
  }
  /** Before drawing one picture: leave out what is too small to see from there. */
  see({ x, z }: THREE.Vector3) {
    for (const p of this.site.parts) p.o.visible = (p.x - x) ** 2 + (p.z - z) ** 2 < p.far * p.far
  }
}

let last: World | null = null
/** The world of a map, kept from one race to the next. May not be finished: call `step`. */
export function worldOf(track: Track, look: MapLook, detail: 0 | 1): World {
  if (last?.track !== track || last.site.detail !== detail) last = new World(track, look, detail)
  return last
}
