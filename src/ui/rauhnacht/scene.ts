// Draws a running night. Reads the NightRuntime, never writes to it. The village is
// painted once; what moves, the light and the snow come on top in every frame.
import { t } from '../../lang'
import type { Place } from '../../game/rauhnacht/map'
import type { NightRuntime } from '../../game/rauhnacht/night'
import { FIRE, SIGHT } from '../../game/rauhnacht/sim'
import type { News, World } from '../../game/rauhnacht/types'
import type { Spot } from '../../game/maibaum/village'
import { FRONT, oval, poly, seeded } from '../maibaum/paint'
import { doll, person } from './figures'

type G = CanvasRenderingContext2D
const RAYS = 150
const INK = '#171a36'

function paintGround(g: G, { village, fires, def: { snow } }: Place) {
  const { w, h, def } = village, rng = seeded(12)
  g.fillStyle = snow
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 420; i++) oval(g, rng() * w, rng() * h, 0.5 + rng() * 2, 0.3 + rng() * 0.9, rng() < 0.5 ? 'rgba(236,242,252,.35)' : 'rgba(130,148,196,.16)', rng() * 0.6 - 0.3)
  // Trodden ways from the well to the fires.
  g.lineCap = 'round'
  for (const [width, tone] of [[1.9, 'rgba(142,156,198,.3)'], [1.1, 'rgba(120,132,176,.28)']] as const) {
    g.strokeStyle = tone
    g.lineWidth = width
    for (const [x, y] of fires) g.beginPath(), g.moveTo(def.home.x, def.home.y), g.quadraticCurveTo(def.home.x + (x - def.home.x) * 0.2, y, x, y), g.stroke()
  }
  oval(g, def.home.x, def.home.y, 4.4, 3.9, 'rgba(126,140,184,.32)')
  ice(g, def, rng)
  for (const { x, y, w, h } of village.houses) poly(g, [x + w, y + 0.6, x + w + 1.5, y + 1.7, x + w + 1.5, y + h + 0.9, x + 1.2, y + h + 0.9, x, y + h], 'rgba(52,62,118,.32)')
  for (const [x, y, w, h] of def.low) {
    g.fillStyle = 'rgba(52,62,118,.3)'
    g.fillRect(x + 0.2, y + 0.2, w, h)
    g.fillStyle = '#5b4754'
    g.fillRect(x, y - 0.4, w, h + 0.3)
    g.fillStyle = '#f0f4fc'
    g.fillRect(x - 0.05, y - 0.5, w + 0.1, Math.max(0.2, h - 0.15))
  }
  for (const [i, [x, y, w, h, kind]] of def.houses.entries()) house(g, x, y, w, h, kind, seeded(i + 3))
  // The well
  const { x, y } = def.home
  oval(g, x + 0.3, y + 0.35, 1.35, 1.1, 'rgba(52,62,118,.35)')
  oval(g, x, y, 1.25, 1.1, '#7d7f98')
  oval(g, x, y - 0.18, 1.2, 1, '#f0f4fc')
  oval(g, x, y - 0.12, 0.85, 0.68, '#232847')
}
/** Too thin to walk on: dark cracks, and planks where one can cross. */
function ice(g: G, def: Place['village']['def'], rng: () => number) {
  // Banks first, or they would show where two pieces meet.
  g.fillStyle = '#eef4fc'
  for (const [x, y, w, h] of def.water) g.fillRect(x - 0.35, y - 0.35, w + 0.7, h + 0.7)
  g.fillStyle = '#6fa3c4'
  for (const [x, y, w, h] of [...def.water, ...def.bridges]) g.fillRect(x, y, w, h)
  g.lineWidth = 0.05
  for (const [x, y, w, h] of def.water)
    for (let i = 0; i < (w * h) / 2.2; i++) {
      const a = x + 0.3 + rng() * (w - 0.6), b = y + 0.3 + rng() * (h - 0.6), to = (q: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, q + (rng() - 0.5) * 2.6))
      g.strokeStyle = i % 3 ? 'rgba(226,242,252,.6)' : 'rgba(40,78,118,.5)'
      g.beginPath()
      g.moveTo(a, b)
      g.lineTo(to(a, x, x + w), to(b, y, y + h))
      g.stroke()
    }
  for (const [x, y, w, h] of def.bridges) {
    const across = def.water.some(([a, b, , d]) => b < y + h && b + d > y && (Math.abs(a - x - w) < 0.6)) // the stream runs sideways, people go up and down
    g.fillStyle = 'rgba(30,40,90,.4)'
    g.fillRect(x + 0.2, y + 0.25, w, h)
    for (let q = 0; q < (across ? h : w) - 0.05; q += 0.4) {
      g.fillStyle = Math.round(q / 0.4) % 2 ? '#7a5c4c' : '#8a6a56'
      if (across) g.fillRect(x, y + q, w, 0.37)
      else g.fillRect(x + q, y, 0.37, h)
    }
    g.fillStyle = '#f0f4fc'
    if (across) g.fillRect(x - 0.08, y, 0.2, h), g.fillRect(x + w - 0.12, y, 0.2, h)
    else g.fillRect(x, y - 0.08, w, 0.2), g.fillRect(x, y + h - 0.12, w, 0.2)
  }
}
function house(g: G, x: number, y: number, w: number, h: number, kind: number, rng: () => number) {
  const wall = ['#8a6a5c', '#c9b28f', '#d9d2cc', '#6b4f4a', '#8f8ea6'][kind], base = y + h, top = base - FRONT
  g.fillStyle = wall
  g.fillRect(x, top, w, FRONT)
  g.fillStyle = 'rgba(28,26,66,.28)'
  g.fillRect(x, top, w, 0.4)
  if (kind === 4) return wing(g, x, y, w, h, rng)
  const door = x + w * (0.4 + rng() * 0.2)
  g.fillStyle = '#3c2c38'
  g.fillRect(door, base - 1.02, 0.62, 1.02)
  for (let q = x + 0.5; q < x + w - 0.8; q += 1.35) {
    if (Math.abs(q - door) < 0.85) continue
    g.fillStyle = '#4a3644'
    g.fillRect(q - 0.06, base - 1.06, 0.66, 0.66)
    g.fillStyle = rng() < 0.6 && kind !== 3 ? '#ffc56b' : '#39406e'
    g.fillRect(q, base - 1, 0.54, 0.54)
    g.fillStyle = '#4a3644'
    g.fillRect(q + 0.24, base - 1, 0.06, 0.54)
  }
  // Snow on the roof, the ridge along the longer side.
  g.fillStyle = '#e3eaf8'
  g.fillRect(x - 0.3, y - 0.3, w + 0.6, h - FRONT + 0.5)
  g.fillStyle = 'rgba(112,130,186,.38)'
  if (w >= h) g.fillRect(x - 0.3, y + (h - FRONT) / 2, w + 0.6, (h - FRONT) / 2 + 0.2)
  else g.fillRect(x + w / 2, y - 0.3, w / 2 + 0.3, h - FRONT + 0.5)
  g.fillStyle = '#f8fbff'
  for (let q = x - 0.3; q < x + w; q += 0.7) oval(g, q + 0.4, top + 0.18, 0.42, 0.13 + rng() * 0.12, '#f8fbff')
  if (kind === 2) {
    g.fillStyle = '#8d8aa0'
    g.fillRect(x + w / 2 - 0.8, y - 0.1, 1.6, 1.5)
    poly(g, [x + w / 2 - 1, y, x + w / 2, y - 2, x + w / 2 + 1, y], '#54506f')
    g.fillStyle = '#e8c15a'
    g.fillRect(x + w / 2 - 0.05, y - 2.6, 0.1, 0.7)
    g.fillRect(x + w / 2 - 0.22, y - 2.42, 0.44, 0.1)
  } else {
    g.fillStyle = '#6d5560'
    g.fillRect(x + w * 0.7, y + 0.1, 0.6, 0.75)
    oval(g, x + w * 0.7 + 0.3, y + 0.1, 0.36, 0.15, '#fff')
  }
}
/** Part of the monastery: arches below, a plain roof above, no smoke from any chimney. */
function wing(g: G, x: number, y: number, w: number, h: number, rng: () => number) {
  const base = y + h, n = Math.max(1, Math.floor(w / 1.3)), step = w / n
  for (let i = 0; i < n; i++) {
    const c = x + (i + 0.5) * step
    g.fillStyle = rng() < 0.18 ? '#ffc56b' : '#34365c'
    g.beginPath()
    g.moveTo(c - 0.3, base - 0.1)
    g.lineTo(c - 0.3, base - 0.75)
    g.arc(c, base - 0.75, 0.3, Math.PI, 0)
    g.lineTo(c + 0.3, base - 0.1)
    g.fill()
  }
  g.fillStyle = '#dfe5f5'
  g.fillRect(x - 0.1, y - 0.1, w + 0.2, h - FRONT + 0.25)
  g.fillStyle = 'rgba(112,122,176,.4)'
  if (w >= h) g.fillRect(x - 0.1, y + (h - FRONT) / 2, w + 0.2, (h - FRONT) / 2 + 0.1)
  else g.fillRect(x + w / 2, y - 0.1, w / 2 + 0.1, h - FRONT + 0.25)
}
function fir(g: G, x: number, y: number, size: number) {
  oval(g, x + 0.4, y + 0.2, size * 0.75, size * 0.3, 'rgba(52,62,118,.35)')
  for (const [k, up] of [[1, 0], [0.76, 0.6], [0.5, 1.15]]) {
    poly(g, [x - size * 0.62 * k, y - up * size, x, y - (up + 1.05) * size, x + size * 0.62 * k, y - up * size], '#33506a')
    poly(g, [x - size * 0.36 * k, y - (up + 0.42) * size, x, y - (up + 1.05) * size, x + size * 0.3 * k, y - (up + 0.5) * size, x, y - (up + 0.38) * size], '#eef3fc')
  }
}
function paintTrees(g: G, { village }: Place) {
  const { w, h, def } = village, rng = seeded(77), rim: number[][] = []
  for (let i = 0; i < 170; i++) {
    const a = rng(), b = rng() * 2.9, [x, y] = [[a * w, b], [a * w, h - b + 1], [b, a * h], [w - b, a * h]][i % 4]
    rim.push([x, y, 0.9 + rng() * 0.6])
  }
  for (const [x, y, bw, bh] of def.bushes) {
    for (let i = 0; i < 9; i++) oval(g, x + rng() * bw, y + rng() * bh, 0.6, 0.48, i % 2 ? '#5f6f96' : '#7384ab')
    for (let i = 0; i < 7; i++) oval(g, x + rng() * bw, y - 0.2 + rng() * bh * 0.7, 0.42, 0.22, '#eef3fc')
  }
  for (const [x, y, s] of [...rim, ...def.trees.map(([x, y]) => [x, y + 0.3, 1.15])].sort((a, b) => a[1] - b[1])) fir(g, x, y, s)
}

export class NightScene {
  private g: G
  private ground: HTMLCanvasElement
  private crowns: HTMLCanvasElement
  private dark = document.createElement('canvas')
  private w = 1
  private h = 1
  private dpr = 1
  private midY = 1
  private px = 40
  private cam: Spot | null = null
  private t = 0
  private feet = new Map<number, number>()
  private facing = new Map<number, boolean>()
  private puffs: { x: number; y: number; age: number; kind: News['kind'] }[] = []
  private flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() }))
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement, private rt: NightRuntime, private low: boolean) {
    this.g = canvas.getContext('2d', { alpha: false })!
    const { place } = rt, { village } = place, make = (paint: (g: G, p: Place) => void) => {
      const c = document.createElement('canvas'), k = low ? 22 : 40, g = c.getContext('2d')!
      c.width = village.w * k
      c.height = village.h * k
      g.scale(k, k)
      paint(g, place)
      return c
    }
    this.ground = make(paintGround)
    this.crowns = make(paintTrees)
  }
  /** `top` and `bottom`: what bars and buttons cover. */
  resize(w: number, h: number, top: number, bottom: number) {
    this.w = w
    this.h = h
    this.midY = (top + h - bottom * 0.55) / 2
    this.dpr = this.low ? 1 : Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.dark.width = Math.ceil(w / 4)
    this.dark.height = Math.ceil(h / 4)
    // Everything somebody can see should fit on the screen, more or less.
    this.px = Math.max(25, Math.min(54, w / 12, (h - 120) / 14))
  }
  news(n: News) {
    this.puffs.push({ x: n.x, y: n.y, age: 0, kind: n.kind })
  }

  frame(dt: number) {
    const { g, rt } = this, w = rt.world, me = rt.body, { village } = rt.place
    this.t += dt
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#39436f'
    g.fillRect(0, 0, this.canvas.width, this.canvas.height)
    if (!w || !me) return
    this.cam ??= { x: me.x, y: me.y }
    const ease = 1 - Math.exp(-dt * 7)
    this.cam.x += (me.x - this.cam.x) * ease
    this.cam.y += (me.y - this.cam.y) * ease
    const s = this.px * this.dpr, cam = this.cam
    const world = () => g.setTransform(s, 0, 0, s, (this.w / 2) * this.dpr - cam.x * s, this.midY * this.dpr - cam.y * s)
    world()
    g.drawImage(this.ground, 0, 0, village.w, village.h)
    this.tracks(g, w)
    for (const [i, [x, y]] of this.rt.place.fires.entries()) this.fire(g, x, y, (w.fires & (1 << i)) > 0, i)
    for (const d of w.dolls) doll(g, d.x, d.y, w.found.find((f) => f.slot === d.slot)?.role ?? null, d.slot)
    this.crew(g, w, dt)
    for (const b of w.balls) {
      oval(g, b.x, b.y + 0.05, 0.16, 0.08, 'rgba(24,30,66,.3)')
      for (let k = 3; k >= 0; k--) oval(g, b.x - Math.cos(b.dir) * k * 0.24, b.y - 0.75 - Math.sin(b.dir) * k * 0.24, 0.17 - k * 0.02, 0.17 - k * 0.02, k ? `rgba(230,224,240,${0.6 - k * 0.15})` : '#6a5470')
    }
    g.drawImage(this.crowns, 0, 0, village.w, village.h)
    this.clouds(g, dt)
    this.darken(w, me)
    world()
    this.names(g, w)
    this.snow(g, dt)
    this.marks(g, w, me)
  }

  private tracks(g: G, w: World) {
    for (const q of w.tracks) {
      const a = 1 - q.age, sx = -Math.sin(q.dir) * 0.11, sy = Math.cos(q.dir) * 0.11, cx = Math.cos(q.dir) * 0.2, cy = Math.sin(q.dir) * 0.2, tone = q.hot ? `rgba(224,72,36,${0.35 + a * 0.65})` : `rgba(74,86,142,${0.1 + a * 0.55})`
      if (q.hot) oval(g, q.x, q.y, 0.42, 0.34, `rgba(255,140,70,${a * 0.4})`)
      oval(g, q.x + sx, q.y + sy, 0.15, 0.08, tone, q.dir)
      oval(g, q.x - sx + cx, q.y - sy + cy, 0.15, 0.08, tone, q.dir)
    }
  }
  private fire(g: G, x: number, y: number, on: boolean, i: number) {
    if (on) {
      const s = g.createRadialGradient(x, y, 0.2, x, y, FIRE.safe)
      s.addColorStop(0, 'rgba(255,176,84,.62)')
      s.addColorStop(0.9, 'rgba(255,150,70,.2)')
      s.addColorStop(1, 'rgba(255,150,70,0)')
      oval(g, x, y, FIRE.safe, FIRE.safe, s as unknown as string)
    }
    oval(g, x + 0.12, y + 0.08, 0.5, 0.22, 'rgba(24,30,66,.35)')
    g.strokeStyle = '#3a3348'
    g.lineWidth = 0.08
    for (const k of [-0.28, 0, 0.28]) g.beginPath(), g.moveTo(x + k * 0.7, y - 0.4), g.lineTo(x + k, y + (k ? 0 : 0.08)), g.stroke()
    poly(g, [x - 0.46, y - 0.62, x + 0.46, y - 0.62, x + 0.26, y - 0.3, x - 0.26, y - 0.3], '#4b4260')
    oval(g, x, y - 0.62, 0.46, 0.15, on ? '#ff9a3c' : '#2b2740')
    if (!on) return
    const f = this.calm ? 0 : Math.sin(this.t * 9 + i) * 0.07
    poly(g, [x - 0.3, y - 0.62, x - 0.12 + f, y - 1.15, x, y - 0.88, x + 0.1 - f, y - 1.36, x + 0.3, y - 0.62], '#ff8a2e')
    poly(g, [x - 0.16, y - 0.62, x + f, y - 1, x + 0.16, y - 0.62], '#ffe08a')
    for (let k = 0; k < 3; k++) {
      const q = (this.t / 3 + k / 3) % 1
      oval(g, x + Math.sin(q * 5 + i) * 0.3, y - 1.2 - q * 2.2, 0.16 + q * 0.4, 0.13 + q * 0.3, `rgba(240,236,250,${0.3 * (1 - q)})`)
    }
  }
  private crew(g: G, w: World, dt: number) {
    const { rt } = this, b = rt.body!, mine = { slot: rt.slot, deed: w.me.deed, x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy) }
    const all = [mine, ...w.people.map((p) => ({ ...p, ...(rt.people.get(p.slot) ?? {}) }))].sort((a, b) => a.y - b.y)
    for (const p of all) {
      const walk = (this.feet.get(p.slot) ?? 0) + p.v * dt * 4.2, c = Math.cos(p.dir)
      this.feet.set(p.slot, walk)
      if (Math.abs(c) > 0.25) this.facing.set(p.slot, c > 0)
      if (p === mine) {
        g.strokeStyle = '#fff2c4'
        g.lineWidth = 0.07
        g.beginPath()
        g.ellipse(p.x, p.y, 0.52, 0.27, 0, 0, 7)
        g.stroke()
        // Where a ball would go.
        if (w.me.alive && w.me.cool <= 0) poly(g, [0.95, 0, 0.68, -0.14, 0.68, 0.14].map((_, i, a) => (i % 2 ? p.y + a[i - 1] * Math.sin(p.dir) + a[i] * Math.cos(p.dir) : p.x + a[i] * Math.cos(p.dir) - a[i + 1] * Math.sin(p.dir))), '#fff2c4')
      }
      person(g, p.x, p.y, { look: p.slot, right: this.facing.get(p.slot) ?? true, walk, speed: Math.min(1, p.v / 2.6), busy: p.deed !== 'none', gendarm: p.slot === rt.round.gendarm, ghost: p === mine && !w.me.alive })
      // Dark hands at work: anybody close enough sees it.
      if (p.deed === 'hex') for (let k = 0; k < 5; k++) oval(g, p.x + Math.cos(this.t * 5 + k * 1.26) * 0.7, p.y - 0.7 + Math.sin(this.t * 5 + k * 1.26) * 0.4, 0.13, 0.13, 'rgba(120,28,70,.8)')
    }
  }
  private clouds(g: G, dt: number) {
    this.puffs = this.puffs.filter((p) => (p.age += dt) < 0.9)
    for (const p of this.puffs) {
      if (p.kind !== 'hit' && p.kind !== 'straw') continue
      const k = p.age / 0.9
      for (let i = 0; i < 7; i++) oval(g, p.x + Math.cos(i * 0.9) * k * 0.9, p.y - 0.8 + Math.sin(i * 0.9) * k * 0.7, 0.2 + k * 0.25, 0.2 + k * 0.2, p.kind === 'hit' ? `rgba(120,96,130,${0.7 * (1 - k)})` : `rgba(232,192,98,${0.9 * (1 - k)})`)
    }
  }

  /** What my lantern doesn't reach, or a house hides. */
  private darken(w: World, me: Spot) {
    const d = this.dark.getContext('2d')!, s = this.px / 4, cam = this.cam!, { g } = this
    if (!w.me.alive || w.over) return
    d.setTransform(1, 0, 0, 1, 0, 0)
    d.globalCompositeOperation = 'source-over'
    d.clearRect(0, 0, this.dark.width, this.dark.height)
    d.fillStyle = 'rgba(20,22,58,.8)'
    d.fillRect(0, 0, this.dark.width, this.dark.height)
    d.setTransform(s, 0, 0, s, this.w / 8 - cam.x * s, this.midY / 4 - cam.y * s)
    d.globalCompositeOperation = 'destination-out'
    const far = SIGHT + 0.6
    d.beginPath()
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), l = this.rt.place.village.ray(me.x, me.y, dx, dy, far)
      // A bit into the wall, so that the front of a house is not black.
      const r = l < far ? Math.min(far, l + (dy < 0 ? 1.8 : 0.5)) : far
      d.lineTo(me.x + dx * r, me.y + dy * r)
    }
    d.closePath()
    const glow = d.createRadialGradient(me.x, me.y, 1, me.x, me.y, far)
    glow.addColorStop(0, 'rgba(0,0,0,1)')
    glow.addColorStop(0.72, 'rgba(0,0,0,.92)')
    glow.addColorStop(1, 'rgba(0,0,0,0)')
    d.fillStyle = glow
    d.fill()
    // Fires are seen from afar, but not who stands there.
    for (const [i, [x, y]] of this.rt.place.fires.entries()) if (w.fires & (1 << i)) {
      const f = d.createRadialGradient(x, y - 0.6, 0.1, x, y - 0.6, 1.5)
      f.addColorStop(0, 'rgba(0,0,0,.8)')
      f.addColorStop(1, 'rgba(0,0,0,0)')
      d.fillStyle = f
      d.fillRect(x - 1.5, y - 2.1, 3, 3)
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.drawImage(this.dark, 0, 0, this.dark.width * 4, this.dark.height * 4)
  }

  private text(g: G, s: string, x: number, y: number, size: number, fill: string) {
    g.save()
    // Letters of less than a pixel come out crippled, so the scale has to do it.
    g.translate(x, y)
    g.scale(size / 40, size / 40)
    g.font = '700 40px Karla, sans-serif'
    g.textAlign = 'center'
    g.lineWidth = 9
    g.lineJoin = 'round'
    g.strokeStyle = INK
    g.strokeText(s, 0, 0)
    g.fillStyle = fill
    g.fillText(s, 0, 0)
    g.restore()
  }
  private names(g: G, w: World) {
    const name = (slot: number) => this.rt.round.crew.find((c) => c.slot === slot)?.name ?? ''
    for (const p of w.people) {
      const at = this.rt.people.get(p.slot) ?? p
      this.text(g, name(p.slot), at.x, at.y + 0.55, 14 / this.px, w.pack.includes(p.slot) ? '#ff9c86' : p.slot === this.rt.round.gendarm ? '#ffdc84' : '#fff')
    }
    for (const d of w.dolls) this.text(g, d.slot < 0 ? '?' : name(d.slot), d.x, d.y + 0.75, (d.slot < 0 ? 20 : 13) / this.px, '#ffe2a0')
  }
  private snow(g: G, dt: number) {
    if (this.calm) return
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    for (const f of this.flakes) {
      f.y = (f.y + dt * 0.06 * f.s) % 1
      f.x = (f.x + dt * 0.015 * Math.sin(this.t + f.s * 9) + 1) % 1
      oval(g, f.x * this.w, f.y * this.h, f.s * 1.7, f.s * 1.7, 'rgba(255,255,255,.65)')
    }
  }
  /** The way to the nearest bowl that wants lighting. */
  private marks(g: G, w: World, me: Spot) {
    if (!w.me.alive || w.over) return
    const out = this.rt.place.fires.filter((_, i) => !(w.fires & (1 << i))).map(([x, y]) => ({ x, y, d: Math.hypot(x - me.x, y - me.y) })).sort((a, b) => a.d - b.d)[0]
    if (!out) return
    const x = (out.x - this.cam!.x) * this.px + this.w / 2, y = (out.y - this.cam!.y) * this.px + this.midY
    const cx = Math.max(34, Math.min(this.w - 34, x)), cy = Math.max(150, Math.min(this.h - 215, y))
    if (Math.hypot(cx - x, cy - y) < 12) return
    const a = Math.atan2(y - cy, x - cx)
    g.save()
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.translate(cx, cy)
    g.save()
    g.rotate(a)
    poly(g, [30, 0, 17, -9, 17, 9], '#ffc56b')
    g.restore()
    oval(g, 0, 0, 16, 16, INK)
    poly(g, [-6, 7, -7, -1, -2, -9, 1, -3, 5, -7, 7, 1, 5, 7], '#ffb04c')
    this.text(g, t('Fire bowl'), 0, y > this.h / 2 ? -22 : 32, 13, '#ffe2a0')
    g.restore()
  }
}
