// Draws a running night. Reads the NightRuntime, never writes to it.
import { t } from '../../lang'
import type { NightRuntime } from '../../game/maibaum/night'
import { toPole } from '../../game/maibaum/move'
import { beam, CONE } from '../../game/maibaum/sim'
import { type Foe, type Mate, type Noise, THIEF, WATCH, type World } from '../../game/maibaum/types'
import { HALF, RING, type Spot } from '../../game/maibaum/village'
import { can, dog, garment, goose, lampPost, person, TEAM } from './figures'
import { bush, crown, FRONT, oval, paintVillage, poly, seeded } from './paint'
import { HEAR } from './words'

type G = CanvasRenderingContext2D
/** Pixels per metre of the painted village. */
const FINE = 40
const RAYS = 132
/** How far somebody sees by moonlight, for the picture. */
const FAR = 14

interface Ring {
  n: Noise
  age: number
}
export class NightScene {
  private g: G
  private ground: HTMLCanvasElement
  private crowns: HTMLCanvasElement
  private dark = document.createElement('canvas')
  private w = 1
  private h = 1
  private dpr = 1
  /** What the bars at the top cover. */
  private top = 60
  private bottom = 150
  private px = 40
  private cam: Spot | null = null
  private rings: Ring[] = []
  private feet = new Map<number, number>()
  private facing = new Map<number, boolean>()
  private wild = { geese: [] as number[], dogs: [] as number[] }
  private t = 0
  private shake = 0
  private lift = 0.35
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement, private rt: NightRuntime, low: boolean) {
    this.g = canvas.getContext('2d', { alpha: false })!
    const v = rt.village, make = (paint: (g: G) => void) => {
      const c = document.createElement('canvas'), k = low ? 24 : FINE
      c.width = v.w * k
      c.height = v.h * k
      const g = c.getContext('2d')!
      g.scale(k, k)
      paint(g)
      return c
    }
    this.ground = make((g) => paintVillage(g, v))
    this.crowns = make((g) => {
      for (const [x, y, w, h] of v.def.bushes) bush(g, x, y, w, h)
      for (const [i, [x, y]] of v.def.trees.entries()) crown(g, x, y, i)
    })
    this.wild.geese = v.def.geese.map(() => 0)
    this.wild.dogs = v.def.dogs.map(() => 0)
    this.low = low
  }
  private low: boolean

  resize(w: number, h: number, top: number, bottom: number) {
    this.w = w
    this.h = h
    this.top = top
    this.bottom = bottom
    this.dpr = this.low ? 1 : Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.dark.width = Math.ceil(w / 4)
    this.dark.height = Math.ceil(h / 4)
  }
  noise(n: Noise) {
    if (n.kind === 'refill') return
    this.rings.push({ n, age: 0 })
    if (this.rings.length > 30) this.rings.shift()
    const { def } = this.rt.village
    if (n.kind === 'geese') for (const [i, [x, y]] of def.geese.entries()) if (Math.hypot(x - n.x, y - n.y) < 4) this.wild.geese[i] = 2.6
    if (n.kind === 'dog') for (const [i, [x, y]] of def.dogs.entries()) if (Math.hypot(x - n.x, y - n.y) < 4) this.wild.dogs[i] = 1.2
    if (n.kind === 'bump' || n.kind === 'drop') this.shake = n.mine ? 0.25 : 0.1
  }
  /** Where a place of the village is on the screen. */
  project(p: Spot): [number, number] {
    const c = this.cam ?? p
    return [(p.x - c.x) * this.px + this.w / 2, (p.y - c.y) * this.px + this.midY]
  }
  private get midY() {
    return (this.top + this.h - this.bottom * 0.55) / 2
  }

  private aim(dt: number) {
    const { rt } = this, w = rt.world!, v = rt.village, me = rt.me, here = rt.here
    const narrow = Math.min(this.w / 11, (this.h - 150) / 14), wide = Math.min(this.w / 13.5, (this.h - 150) / 15)
    const px = Math.max(24, Math.min(50, me?.doing === 'hold' ? wide : narrow)), k = 1 - Math.exp(-dt * 3)
    this.px += (px - this.px) * (this.cam ? k : 1)
    let to: Spot = here ?? v.def.home
    if (me?.doing === 'hold') to = { x: rt.pole.x * 0.7 + to.x * 0.3, y: rt.pole.y * 0.7 + to.y * 0.3 }
    else if (me?.doing === 'caught' || w.stolen) to = rt.pole
    else if (here && here.v > 0.3) to = { x: to.x + Math.cos(here.dir) * 1.2, y: to.y + Math.sin(here.dir) * 1.2 }
    // Not further over the edge of the map than needed.
    const hw = this.w / 2 / this.px, up = this.midY / this.px, down = (this.h - this.midY) / this.px, m = 1.5
    const x = v.w + 2 * m < 2 * hw ? v.w / 2 : Math.max(hw - m, Math.min(v.w + m - hw, to.x)), y = v.h + 2 * m + 2 < up + down ? v.h / 2 : Math.max(up - m - 1, Math.min(v.h + m + 1 - down, to.y))
    if (!this.cam) this.cam = { x, y }
    const s = me?.doing === 'caught' ? k : 1 - Math.exp(-dt * 6)
    this.cam.x += (x - this.cam.x) * s
    this.cam.y += (y - this.cam.y) * s
  }

  frame(dt: number) {
    const { rt, g } = this, w = rt.world
    this.t += dt * 1000
    if (!w) {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = '#121a30'
      g.fillRect(0, 0, this.canvas.width, this.canvas.height)
      return
    }
    this.aim(dt)
    const v = rt.village, cam = this.cam!, s = this.px * this.dpr
    this.shake = Math.max(0, this.shake - dt)
    const jolt = this.calm ? 0 : this.shake * 0.35, ox = jolt * Math.sin(this.t / 13), oy = jolt * Math.cos(this.t / 17)
    const world = () => g.setTransform(s, 0, 0, s, (this.w / 2) * this.dpr - (cam.x + ox) * s, this.midY * this.dpr - (cam.y + oy) * s)
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#152731'
    g.fillRect(0, 0, this.canvas.width, this.canvas.height)
    world()
    g.drawImage(this.ground, 0, 0, v.w, v.h)

    const known = w.pole.know, atHome = known === 'home' && !w.pole.up
    if (atHome) this.chalk(g)
    this.lights(g, w)
    this.washing(g, w)
    for (const [i, [x, y]] of v.def.cans.entries()) can(g, x, y, (w.down & (1 << i)) > 0)
    for (const [i, [x, y]] of v.def.dogs.entries()) {
      this.wild.dogs[i] = Math.max(0, this.wild.dogs[i] - dt)
      g.fillStyle = '#8b93a5'
      g.fillRect(x - 0.7, y - 0.45, 0.08, 0.5)
      dog(g, x, y, this.t, this.wild.dogs[i] > 0, (rt.here?.x ?? 0) > x)
    }
    for (const [i, [x, y]] of v.def.geese.entries()) {
      this.wild.geese[i] = Math.max(0, this.wild.geese[i] - dt)
      const on = Math.min(1, this.wild.geese[i]), rng = seeded(i + 40)
      for (let n = 0; n < 5; n++) {
        const a = n * 1.26 + rng(), r = 0.5 + rng() * 0.5 + on * 0.5 * Math.abs(Math.sin(this.t / 300 + n))
        goose(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, this.t + n * 170, on, rng() < 0.5 !== on > 0.5)
      }
    }
    for (const [x, y] of v.def.lamps) lampPost(g, x, y)
    this.crew(g, w, dt)
    g.drawImage(this.crowns, 0, 0, v.w, v.h)
    this.smoke(g)
    this.darken(g, w)
    world()
    this.lanterns(g, w)
    this.names(g, w)
    this.sounds(g, dt)
    this.marks(g, w)
  }

  private chalk(g: G) {
    const { home } = this.rt.village.def
    g.strokeStyle = 'rgba(238,243,250,.55)'
    g.lineWidth = 0.13
    g.setLineDash([0.55, 0.28])
    g.beginPath()
    g.arc(home.x, home.y, RING, 0, 7)
    g.stroke()
    g.setLineDash([])
  }

  /** What can be seen from a place, as a path. */
  private sight(g: G, p: Spot, far: number, from = 0, to = Math.PI * 2) {
    const { village } = this.rt, n = Math.max(8, Math.round((RAYS * (to - from)) / (Math.PI * 2)))
    g.beginPath()
    if (to - from < 6) g.moveTo(p.x, p.y)
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n, dx = Math.cos(a), dy = Math.sin(a), d = village.ray(p.x, p.y, dx, dy, far)
      // A bit into the wall, so that the front of a house is not black.
      const r = d < far ? Math.min(far, d + (dy < 0 ? 1.7 : 0.5)) : far
      g.lineTo(p.x + dx * r, p.y + dy * r)
    }
    g.closePath()
  }
  /** Pools of light under the street lamps. */
  private lights(g: G, w: World) {
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (const [i, [x, y]] of this.rt.village.def.lamps.entries()) {
      const f = 0.96 + 0.04 * Math.sin(this.t / 90 + i * 2), s = g.createRadialGradient(x, y - 0.2, 0.1, x, y, 3.2 * f)
      s.addColorStop(0, 'rgba(255,186,92,.5)')
      s.addColorStop(0.5, 'rgba(255,160,70,.2)')
      s.addColorStop(1, 'rgba(255,150,60,0)')
      g.fillStyle = s
      g.fillRect(x - 3.4, y - 3.4, 6.8, 6.8)
    }
    g.restore()
    const me = this.rt.me
    if (w.side === WATCH && me && me.oil < 0.35) {
      // Here is more oil.
      g.strokeStyle = `rgba(255,214,130,${0.5 + 0.3 * Math.sin(this.t / 200)})`
      g.lineWidth = 0.08
      for (const [x, y] of this.rt.village.def.lamps) g.beginPath(), g.arc(x, y, 2, 0, 7), g.stroke()
    }
  }
  private washing(g: G, w: World) {
    for (const [i, [x1, y1, x2, y2]] of this.rt.village.def.lines.entries()) {
      const torn = (w.pole.dressed & (1 << i)) > 0, l = Math.hypot(x2 - x1, y2 - y1), up = 1.9
      g.strokeStyle = 'rgba(225,232,245,.75)'
      g.lineWidth = 0.04
      g.beginPath()
      if (torn) g.moveTo(x1, y1 - up), g.lineTo(x1 + 0.2, y1 - 0.3), g.moveTo(x2, y2 - up), g.lineTo(x2 - 0.15, y2 - 0.2)
      else g.moveTo(x1, y1 - up), g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - up + 0.5, x2, y2 - up)
      g.stroke()
      if (torn) continue
      const n = Math.floor(l / 0.95)
      for (let k = 0; k < n; k++) {
        const t = (k + 0.7) / (n + 0.4), x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t
        oval(g, x + 0.9, y + 0.3, 0.3, 0.12, 'rgba(6,9,24,.3)', 0.5)
        g.save()
        g.translate(x, y - up + t * (1 - t))
        if (Math.abs(x2 - x1) < 1) g.scale(0.8, 0.8)
        garment(g, k + i * 2, Math.sin(this.t / 700 + k * 1.7 + i))
        g.restore()
      }
    }
  }

  private crew(g: G, w: World, dt: number) {
    const { rt } = this, p = rt.pole, shown = w.pole.know !== 'gone', teams = new Map(rt.match.crew.map((c) => [c.slot, c.team]))
    const all = [...w.mates.filter((m) => m.doing !== 'caught').map((m) => ({ m: m as Mate | Foe, mate: true })), ...w.foes.map((m) => ({ m: m as Mate | Foe, mate: false }))]
      .map((x) => ({ ...x, at: rt.people.get(x.m.slot) ?? x.m })).sort((a, b) => a.at.y - b.at.y)
    const draw = ({ m, mate, at: q }: (typeof all)[number]) => {
      const hold = m.doing === 'hold', v = hold ? Math.min(2.2, m.v) : q.v, step = (this.feet.get(m.slot) ?? 0) + v * dt * 4.2
      this.feet.set(m.slot, step)
      const c = Math.cos(q.dir)
      if (Math.abs(c) > 0.25) this.facing.set(m.slot, c > 0)
      const thief = mate === (w.side === THIEF)
      if (m.slot === rt.slot) {
        g.strokeStyle = 'rgba(255,236,190,.85)'
        g.lineWidth = 0.07
        g.beginPath()
        g.ellipse(q.x, q.y + 0.02, 0.46, 0.24, 0, 0, 7)
        g.stroke()
      }
      person(g, q.x, q.y, {
        thief, team: teams.get(m.slot) ?? 0, look: m.slot, right: this.facing.get(m.slot) ?? true, walk: step, speed: Math.min(1, v / 2.6), t: this.t + m.slot * 400,
        carrying: hold, doing: m.doing === 'hand' || m.doing === 'giggle' || m.doing === 'tickle' ? m.doing : undefined, lamp: m.oil,
      })
      if ('prog' in m && m.prog > 0 && m.prog < 1 && m.slot !== rt.slot) this.bar(g, q, m.prog)
    }
    this.lift += ((w.pole.up ? 0.92 : w.pole.know === 'home' ? 0.5 : 0.14) - this.lift) * (1 - Math.exp(-dt * 9))
    // Those on the far side of the pole first, then the pole, then the others.
    const line = (q: Spot) => p.y + Math.sin(p.a) * ((q.x - p.x) * Math.cos(p.a) + (q.y - p.y) * Math.sin(p.a))
    const behind = shown ? all.filter((x) => x.at.y < line(x.at) || Math.abs(Math.cos(p.a)) < 0.3 && x.m.doing !== 'hold' && toPole(p, x.at) > 1.2) : all
    behind.forEach(draw)
    if (shown) this.pole(g, w, p)
    all.filter((x) => !behind.includes(x)).forEach(draw)
  }
  private bar(g: G, q: Spot, k: number) {
    g.fillStyle = 'rgba(12,16,34,.8)'
    g.fillRect(q.x - 0.5, q.y - 2.35, 1, 0.16)
    g.fillStyle = '#ffd27a'
    g.fillRect(q.x - 0.46, q.y - 2.31, 0.92 * k, 0.08)
  }

  /** The reason for all of this. */
  private pole(g: G, w: World, p: { x: number; y: number; a: number }) {
    const up = this.lift, fade = w.pole.know === 'last'
    g.save()
    g.translate(p.x, p.y)
    if (fade) g.globalAlpha = 0.45
    // Its shadow
    g.save()
    g.translate(0.3 + up * 0.5, 0.12 + up * 0.35)
    g.rotate(p.a)
    poly(g, [-HALF, -0.13, HALF, -0.07, HALF, 0.07, -HALF, 0.13], 'rgba(6,9,24,.5)')
    g.restore()
    g.translate(0, -up)
    g.save()
    g.rotate(p.a)
    poly(g, [-HALF, -0.16, HALF, -0.09, HALF, 0.09, -HALF, 0.16], '#eef2f8')
    // White and blue, once around and around.
    for (let x = -HALF + 0.15; x < HALF - 0.3; x += 0.62) {
      const r = 0.16 - ((x + HALF) / 8) * 0.07
      poly(g, [x, -r, x + 0.26, -r, x + 0.44, r, x + 0.18, r], '#3f7fc9')
    }
    // Shade on whichever side is down.
    const low = Math.cos(p.a) >= 0 ? 1 : -1
    poly(g, [-HALF, 0.16 * low, HALF, 0.09 * low, HALF, 0.025 * low, -HALF, 0.05 * low], 'rgba(16,22,58,.4)')
    oval(g, -HALF, 0, 0.07, 0.16, '#c9a77b')
    oval(g, HALF + 0.05, 0, 0.13, 0.13, '#e4c163')
    g.restore()
    // The signs of the guilds, and the wreath, hanging straight down whichever way it points.
    const dx = Math.cos(p.a), dy = Math.sin(p.a), sway = this.calm ? 0 : Math.sin(this.t / 260) * 0.05
    for (const [i, o] of [-1.9, -0.3, 1.5].entries()) {
      const x = dx * o, y = dy * o
      g.fillStyle = '#4a3a34'
      g.fillRect(x - 0.02, y, 0.04, 0.2)
      poly(g, [x - 0.17 + sway, y + 0.18, x + 0.17 + sway, y + 0.18, x + 0.17 + sway, y + 0.44, x + sway, y + 0.56, x - 0.17 + sway, y + 0.44], ['#b5455a', '#e0b14a', '#4f8a63'][i])
      oval(g, x + sway, y + 0.34, 0.07, 0.07, '#f8eed8')
    }
    const x = dx * 2.9, y = dy * 2.9
    g.lineWidth = 0.17
    g.strokeStyle = '#2f5f4c'
    g.beginPath()
    g.ellipse(x + sway, y + 0.2, 0.42, 0.34, 0, 0, 7)
    g.stroke()
    g.strokeStyle = '#4f8a63'
    g.lineWidth = 0.06
    g.setLineDash([0.12, 0.14])
    g.stroke()
    g.setLineDash([])
    for (const [i, c] of ['#b5455a', '#eef2f8', '#3f7fc9'].entries()) poly(g, [x + (i - 1) * 0.16, y + 0.5, x + (i - 1) * 0.16 + 0.09, y + 0.5, x + (i - 1) * 0.2 + sway * 3, y + 0.95], c)
    // Other people's washing.
    for (let i = 0, n = 0; i < 8; i++) {
      if (!(w.pole.dressed & (1 << i))) continue
      for (const k of [0, 1, 2]) {
        const o = -3.1 + ((n++ * 1.37) % 6.2)
        g.save()
        g.translate(dx * o, dy * o + 0.05)
        garment(g, k + i * 2, Math.sin(this.t / 240 + n * 1.3))
        g.restore()
      }
    }
    g.restore()
    if (w.pole.hand >= 0) {
      g.fillStyle = 'rgba(12,16,34,.85)'
      g.fillRect(p.x - 1.25, p.y - up - 1.05, 2.5, 0.3)
      g.fillStyle = w.side === THIEF ? '#ff7a5a' : '#ffd27a'
      g.fillRect(p.x - 1.18, p.y - up - 0.98, 2.36 * w.pole.save, 0.16)
    }
    if (fade) this.text(g, '?', p.x, p.y - 1.2, 0.9, '#ffe2a0')
  }

  private smoke(g: G) {
    if (this.calm) return
    for (const [i, [x, y, w, , kind]] of this.rt.village.def.houses.entries()) {
      if (kind > 1 || i % 2) continue
      for (let k = 0; k < 3; k++) {
        const t = (this.t / 4200 + k / 3 + i * 0.2) % 1
        oval(g, x + w * 0.5 + t * 1.8, y + 0.2 - t * 2.4, 0.15 + t * 0.5, 0.12 + t * 0.35, `rgba(150,170,205,${0.2 * (1 - t)})`)
      }
    }
  }

  /** Everything nobody of my side can see lies in the dark. */
  private darken(g: G, w: World) {
    const d = this.dark.getContext('2d')!, cam = this.cam!, s = this.px / 4
    d.setTransform(1, 0, 0, 1, 0, 0)
    d.globalCompositeOperation = 'source-over'
    d.clearRect(0, 0, this.dark.width, this.dark.height)
    d.fillStyle = 'rgba(8,12,34,.62)'
    d.fillRect(0, 0, this.dark.width, this.dark.height)
    d.setTransform(s, 0, 0, s, this.w / 8 - cam.x * s, this.midY / 4 - cam.y * s)
    d.globalCompositeOperation = 'destination-out'
    for (const m of w.mates) {
      if (m.doing === 'caught') continue
      const p = this.rt.people.get(m.slot) ?? m, far = w.side === THIEF ? FAR : FAR - 2.5
      this.sight(d, p, far)
      const s = d.createRadialGradient(p.x, p.y, 1, p.x, p.y, far)
      s.addColorStop(0, 'rgba(0,0,0,.95)')
      s.addColorStop(0.55, 'rgba(0,0,0,.75)')
      s.addColorStop(1, 'rgba(0,0,0,0)')
      d.fillStyle = s
      d.fill()
    }
    // Roofs all in one tone, however far the light gets.
    for (const { x, y, w, h } of this.rt.village.houses) {
      d.clearRect(x - 0.3, y - 0.3, w + 0.6, h - FRONT + 0.3)
      d.globalCompositeOperation = 'source-over'
      d.fillStyle = 'rgba(8,12,34,.34)'
      d.fillRect(x - 0.3, y - 0.3, w + 0.6, h - FRONT + 0.3)
      d.globalCompositeOperation = 'destination-out'
    }
    // Lamps and the sky over the meadows never go out.
    for (const [x, y] of this.rt.village.def.lamps) {
      const s = d.createRadialGradient(x, y, 0.2, x, y, 3)
      s.addColorStop(0, 'rgba(0,0,0,.6)')
      s.addColorStop(1, 'rgba(0,0,0,0)')
      d.fillStyle = s
      d.beginPath()
      d.arc(x, y, 3, 0, 7)
      d.fill()
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.imageSmoothingEnabled = true
    g.drawImage(this.dark, 0, 0, this.dark.width * 4, this.dark.height * 4)
  }
  private lanterns(g: G, w: World) {
    const all = (w.side === WATCH ? w.mates : w.foes).filter((m) => m.doing !== 'caught')
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (const m of all) {
      const p = this.rt.people.get(m.slot) ?? m, far = beam(m.oil), wob = this.calm ? 0 : Math.sin(this.t / 110 + m.slot) * 0.03
      this.sight(g, p, far, p.dir - CONE + wob, p.dir + CONE + wob)
      // Lanterns side by side share their glow, or the spot burns out to plain yellow.
      const crowd = all.filter((o) => Math.hypot(o.x - m.x, o.y - m.y) < 3).length ** 0.8
      const s = g.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, far), a = (0.12 + 0.24 * Math.min(1, m.oil * 2)) / crowd
      s.addColorStop(0, `rgba(255,208,120,${a + 0.12 / crowd})`)
      s.addColorStop(0.6, `rgba(255,178,84,${a * 0.75})`)
      s.addColorStop(0.93, `rgba(255,160,70,${a * 0.4})`)
      s.addColorStop(1, 'rgba(255,150,60,0)')
      g.fillStyle = s
      g.fill()
      const o = g.createRadialGradient(p.x, p.y - 0.7, 0.1, p.x, p.y - 0.4, 1.9)
      o.addColorStop(0, `rgba(255,196,104,${a})`)
      o.addColorStop(1, 'rgba(255,170,80,0)')
      g.fillStyle = o
      g.fillRect(p.x - 2, p.y - 2.4, 4, 4)
    }
    g.restore()
  }

  private text(g: G, s: string, x: number, y: number, size: number, fill: string, alpha = 1) {
    g.save()
    g.globalAlpha = alpha
    // Letters of less than a pixel come out crippled, so the scale has to do it.
    g.translate(x, y)
    g.scale(size / 40, size / 40)
    g.font = '700 40px "Cormorant Garamond", Georgia, serif'
    g.textAlign = 'center'
    g.lineWidth = 9
    g.lineJoin = 'round'
    g.strokeStyle = '#10162c'
    g.strokeText(s, 0, 0)
    g.fillStyle = fill
    g.fillText(s, 0, 0)
    g.restore()
  }
  private names(g: G, w: World) {
    const crew = this.rt.match.crew, line = 18 / this.px, taken: { x: number; y: number }[] = []
    for (const m of w.mates) {
      if (m.slot === this.rt.slot || m.doing === 'caught') continue
      const p = this.rt.people.get(m.slot) ?? m, c = crew.find((c) => c.slot === m.slot)
      if (!c) continue
      // Two in one bush: one name below the other.
      let y = p.y + 0.5
      for (const o of [...taken].sort((a, b) => a.y - b.y)) if (Math.abs(o.x - p.x) < line * 3.5 && Math.abs(o.y - y) < line) y = o.y + line
      taken.push({ x: p.x, y })
      this.text(g, c.name, p.x, y, 15 / this.px, c.bot ? '#c3cde2' : TEAM[c.team])
    }
  }

  /** What is heard is also seen: a ring where it came from, and the word for it. */
  private sounds(g: G, dt: number) {
    const me = this.rt.slot, edge = 26
    this.rings = this.rings.filter((r) => (r.age += dt) < 1.5)
    for (const { n, age } of this.rings) {
      const steps = n.kind === 'step' || n.kind === 'creak'
      if (n.mine && n.kind === 'step' && n.by !== me) continue
      const k = age / 1.5, out = 1 - (1 - k) ** 3, a = 1 - k
      const reach = n.mine ? Math.min(16, n.reach) : steps ? 1.5 : 2.8
      if (reach > 0) {
        g.strokeStyle = n.mine ? `rgba(160,205,255,${a * (steps ? 0.4 : 0.7)})` : `rgba(255,176,92,${a * 0.9})`
        g.lineWidth = n.mine ? 0.06 : 0.11
        for (const q of n.mine || steps ? [1] : [1, 0.6]) g.beginPath(), g.arc(n.x, n.y, Math.max(0.01, reach * out * q), 0, 7), g.stroke()
      }
      const say = HEAR[n.kind]
      if (!say || (n.mine && steps)) continue
      let [x, y] = this.project(n)
      y -= 26 + k * 22
      const cx = Math.max(edge + 26, Math.min(this.w - edge - 26, x)), cy = Math.max(this.top + 22, Math.min(this.h - this.bottom - 14, y)), away = Math.hypot(cx - x, cy - y)
      g.save()
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      const size = (n.kind === 'step' ? 17 : n.kind === 'creak' ? 19 : 25) * (1 + 0.35 * Math.max(0, 1 - age * 7))
      this.text(g, say, cx, cy, size, n.mine ? '#bcd6ff' : n.kind === 'whistle' || n.kind === 'caught' ? '#ffe2a0' : '#ffb35c', Math.min(1, a * 2.2))
      if (away > 14) {
        g.globalAlpha = Math.min(1, a * 2.2)
        this.arrow(g, cx + Math.sign(x - cx) * (cx !== x ? size * say.length * 0.27 + 9 : 0), cy - 6 + (cy !== y && cx === x ? Math.sign(y - cy) * 20 : 0), Math.atan2(y - cy, x - cx), '#ffb35c')
      }
      g.restore()
    }
  }
  private arrow(g: G, x: number, y: number, a: number, fill: string) {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    poly(g, [9, 0, -5, -7, -5, 7], '#10162c')
    poly(g, [7, 0, -3.5, -5, -3.5, 5], fill)
    g.restore()
  }
  /** Signposts at the edge of the screen for what matters now and is out of sight. */
  private marks(g: G, w: World) {
    const { rt } = this, me = rt.me, here = rt.here
    if (!me || !here || w.stolen) return
    const { def } = rt.village, list: { x: number; y: number; label: string; kind: 'pole' | 'road' | 'lamp' }[] = [], d = (p: Spot) => Math.hypot(p.x - here.x, p.y - here.y)
    if (w.side === THIEF && w.pole.up) for (const e of [...def.exits].sort((a, b) => d(a) - d(b)).slice(0, 3)) list.push({ x: e.x, y: e.y, label: t(e.name), kind: 'road' })
    if (me.doing !== 'hold' && w.pole.know !== 'gone') list.push({ x: rt.pole.x, y: rt.pole.y, label: w.side === THIEF || w.pole.know !== 'last' ? t('Maypole') : t('Seen here'), kind: 'pole' })
    if (w.side === WATCH && me.oil < 0.35) {
      const l = def.lamps.map(([x, y]) => ({ x, y })).sort((a, b) => d(a) - d(b))[0]
      list.push({ ...l, label: t('Light##lamp'), kind: 'lamp' })
    }
    g.save()
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    const spots: { x: number; y: number }[] = []
    for (const m of list) {
      const [x, y] = this.project(m), up = this.top + 78, b = this.h - this.bottom - 24, cx = Math.max(34, Math.min(this.w - 34, x)), cy = Math.max(up, Math.min(b, y))
      if (Math.hypot(cx - x, cy - y) < 12) continue
      // Two roads in one corner of the screen: the nearer one is enough.
      if (m.kind === 'road' && spots.some((o) => Math.abs(o.x - cx) < 96 && Math.abs(o.y - cy) < 44)) continue
      spots.push({ x: cx, y: cy })
      const a = Math.atan2(y - cy, x - cx)
      this.arrow(g, cx + Math.cos(a) * 24, cy + Math.sin(a) * 24, a, '#ffe2a0')
      oval(g, cx, cy, 17, 17, '#10162c')
      oval(g, cx, cy, 15, 15, m.kind === 'road' ? '#e8bf3c' : m.kind === 'lamp' ? '#7a4d1f' : '#dfe8f5')
      if (m.kind === 'pole') g.save(), g.translate(cx, cy), g.rotate(-0.9), poly(g, [-11, -2.4, 11, -1.6, 11, 1.6, -11, 2.4], '#3f7fc9'), poly(g, [-5, -2.2, -1, -2, 1, 2, -3, 2.2], '#fff'), oval(g, 7, 0, 3.4, 3.4, '#2f5f4c'), g.restore()
      else if (m.kind === 'lamp') oval(g, cx, cy, 6, 7, '#ffe2a0')
      else {
        g.fillStyle = '#20232c'
        g.font = '700 13px Karla, sans-serif'
        g.textAlign = 'center'
        g.fillText(`${Math.round(d(m))}`, cx, cy + 4.5)
      }
      const lx = Math.max(44, Math.min(this.w - 44, cx))
      this.text(g, m.label, lx, cy + (cy > this.h / 2 ? -22 : 31), 14, '#ffe2a0')
    }
    g.restore()
  }
}
