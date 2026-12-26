// The computer's villages, and those of players who are away for a while. Runs on the
// host only and gives commands like anybody else, so it may be as random as it likes.
// It keeps nothing in mind between two thoughts: what it is up to can be seen on the map.
import {
  ageCost, bedsIn, type BuildingId, buildingCost, BUILDINGS, type Cost, PEOPLES, POP_MAX, POWER_AGE, POWER_COST, POWERS, raises, STORYTELLERS, TAKES_IN, techAge, TECHS, TECH_IDS, type UnitId, UNITS,
} from './catalog'
import { type Building, boxOf, HZ, isMade, type QueueKey, type Sim, type Unit } from './sim'
import { gap } from './path'
import type { Cmd, Level } from './types'

/** `peace`: minutes before they attack anybody. */
const MIND = {
  easy: { every: 26, folk: [10, 15, 19, 20], wave: 10, oldest: 3, lines: 1, spare: 1.5, peace: 9 },
  normal: { every: 14, folk: [13, 22, 28, 32], wave: 18, oldest: 4, lines: 2, spare: 1.15, peace: 0 },
  hard: { every: 7, folk: [15, 28, 36, 40], wave: 24, oldest: 4, lines: 4, spare: 1, peace: 0 },
} as const

const isFighter = (u: Unit) => UNITS[u.k].cls !== 'folk' && u.k !== 'dackl'
const plus = (a: Cost, b: Cost): Cost => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]]
const FREE: Cost = [0, 0, 0, 0]

/** What this village does now; mostly nothing. Call it every tick. */
export function think(sim: Sim, own: number, level: Level, rng: () => number): Cmd[] {
  const mind = MIND[level], { s } = sim, p = s.players[own]
  if (p.out || s.over || (s.t + own * 3) % mind.every) return []
  return plan(sim, own, level, rng)
}
/** The same without waiting for one's turn. */
export const plan = (sim: Sim, own: number, level: Level, rng: () => number): Cmd[] => new Mayor(sim, own, level, rng).plan()

class Mayor {
  private out: Cmd[] = []
  private mind
  private p
  private people
  private units: Unit[]
  private folk: Unit[]
  private houses: Building[]
  private hof: Building | undefined
  /** Put aside for the next age. */
  private keep: Cost = FREE
  private left: number[]
  /** Villagers who already got a job in this round of thinking. */
  private busy = new Set<number>()

  constructor(private sim: Sim, private own: number, level: Level, private rng: () => number) {
    this.mind = MIND[level]
    this.p = sim.s.players[own]
    this.people = sim.side(own).people
    this.units = sim.s.units.filter((u) => u.own === own)
    this.folk = this.units.filter((u) => u.k === 'leit')
    this.houses = sim.s.buildings.filter((b) => b.own === own)
    this.hof = this.houses.find((b) => b.k === 'hof' && isMade(b))
    this.left = [...this.p.res]
  }

  plan(): Cmd[] {
    if (!this.hof) return []
    this.grow()
    this.build()
    this.employ()
    this.recruit()
    this.study()
    this.lead()
    this.wonder()
    this.magic()
    return this.out
  }

  private made = (k: BuildingId) => this.houses.filter((b) => b.k === k && isMade(b))
  private count = (k: BuildingId) => this.houses.filter((b) => b.k === k).length
  /** Can we pay this and still have what we are saving? */
  private afford(cost: Cost, keep = this.keep) {
    const need = plus(cost, keep)
    return cost.every((c, i) => !c || this.left[i] >= need[i])
  }
  private spend(cost: Cost, c: Cmd) {
    cost.forEach((n, i) => (this.left[i] -= n))
    this.out.push(c)
  }

  /** Villagers, and the next age once there are enough of them. */
  private grow() {
    const { sim, own, p, mind } = this, hof = this.hof!
    const goal = mind.folk[p.age - 1], coming = this.houses.reduce((n, b) => n + b.queue.filter((q) => q.k === 'leit').length, 0), n = this.folk.length + coming
    // A new age is no use to a village that can't defend it.
    if (p.age < mind.oldest && n >= goal * 0.85 && this.units.filter(isFighter).length >= (p.age - 1) * 5 && !sim.queued(own, 'age')) {
      const cost = ageCost(this.people, p.age + 1)
      if (this.afford(cost, FREE)) return this.spend(cost, { c: 'age', b: hof.id })
      this.keep = cost
    }
    if (n < goal && hof.queue.length < 2 && this.afford(UNITS.leit.cost, n < goal * 0.95 ? FREE : this.keep)) this.spend(UNITS.leit.cost, { c: 'train', b: hof.id, k: 'leit' })
    // Soldiers are cheaper: without putting this aside, there would never be enough for a villager.
    else if (n < goal && !hof.queue.length) this.keep = plus(this.keep, UNITS.leit.cost)
  }

  /** A place for a house, as close as possible, with room to walk around it. */
  private spot(k: BuildingId, x: number, y: number, max: number, margin = 1): { x: number; y: number } | null {
    const { sim, own } = this, { size } = BUILDINGS[k], n = sim.land.n
    let best = Infinity, out = null
    const cx = Math.round(x - size / 2), cy = Math.round(y - size / 2)
    for (let j = -max; j <= max; j++) for (let i = -max; i <= max; i++) {
      const d = i * i + j * j
      if (d >= best || d > max * max || !sim.fits(own, k, cx + i, cy + j)) continue
      let ok = true
      if (margin) for (let b = -1; b <= size && ok; b++) for (let a = -1; a <= size && ok; a++) {
        const q = (cy + j + b) * n + cx + i + a
        if (sim.used[q] || sim.grid.solid[q]) ok = false
      }
      if (ok) (best = d), (out = { x: cx + i, y: cy + j })
    }
    return out
  }
  private put(k: BuildingId, x: number, y: number, max: number, hands = 1, margin = 1) {
    const cost = buildingCost(this.people, k)
    if (BUILDINGS[k].age > this.p.age || !this.afford(cost, k === 'haus' || k === 'stadl' || k === 'acker' ? FREE : this.keep)) return false
    const at = this.spot(k, x, y, max, margin)
    if (!at) return false
    // Whoever is closest and not in the middle of building something.
    const crew = this.folk.filter((u) => u.o !== 'build' && !this.busy.has(u.id)).sort((a, b) => (a.x - at.x) ** 2 + (a.y - at.y) ** 2 - (b.x - at.x) ** 2 - (b.y - at.y) ** 2).slice(0, hands)
    if (!crew.length) return false
    crew.forEach((u) => this.busy.add(u.id))
    this.spend(cost, { c: 'build', ids: crew.map((u) => u.id), k, ...at })
    return true
  }
  /** Behind the square, seen from the middle of the land; `side` 1 is in front. */
  private yard(side: number, off = 0): [number, number] {
    const h = this.hof!, mid = this.sim.land.n / 2, cx = h.x + 2, cy = h.y + 2, dx = mid - cx, dy = mid - cy, d = Math.sqrt(dx * dx + dy * dy) || 1
    return [cx + (dx / d) * side * 7 - (dy / d) * off, cy + (dy / d) * side * 7 + (dx / d) * off]
  }

  private build() {
    const { sim, own, p, mind } = this, open = this.houses.filter((b) => !isMade(b)), folk = this.folk.length
    // Sites nobody works on any more.
    for (const b of open) if (!this.folk.some((u) => u.o === 'build' && u.t === b.id)) {
      const u = this.folk.find((u) => u.o !== 'build' && !this.busy.has(u.id))
      if (u) this.busy.add(u.id), this.out.push({ c: 'go', ids: [u.id], x: b.x, y: b.y, t: b.id })
    }
    const pop = sim.pop(own), beds = sim.beds(own) + open.reduce((n, b) => n + bedsIn(this.people, b.k), 0)
    if (beds < POP_MAX && pop + 3 + p.age * 3 > beds) this.put('haus', ...this.yard(-1, (this.rng() - 0.5) * 14), 12)
    if (open.filter((b) => b.k !== 'acker').length > 1) return
    const { lines } = mind, want: [BuildingId, number, number][] = [
      ['schiess', 1, 9], ['wirtshaus', 1, 12], ['stall', p.age >= 2 ? 1 : 0, 14], ['schmiede', p.age >= 2 ? 1 : 0, 16],
      ['turm', p.age >= 2 ? 1 : 0, 17], ['schiess', p.age >= 3 ? Math.min(3, lines) : lines > 2 ? 2 : 1, 20], ['stall', p.age >= 3 ? Math.min(2, lines) : 1, 24], ['turm', lines > 1 ? p.age : 1, 24],
      ['wirtshaus', p.age >= 4 && lines > 2 ? 2 : 1, 30],
    ]
    for (const [k, n, from] of want) {
      if (folk < Math.min(from, mind.folk[p.age - 1]) || this.count(k) >= n) continue
      const front = k === 'schiess' || k === 'stall' || k === 'turm'
      if (this.put(k, ...this.yard(front ? 1.25 : -0.9, (this.rng() - 0.5) * 16), 12, 2)) return
      // First things first.
      if (n === 1 && !this.count(k) && k !== 'turm') return
    }
    // Damage, once it's quiet.
    if (sim.s.t - p.raid > 15 * HZ) {
      const hurt = this.houses.find((b) => isMade(b) && b.hp < sim.hpOf(b) * 0.7 && !this.folk.some((u) => u.o === 'build' && u.t === b.id)), u = this.folk.find((u) => !this.busy.has(u.id) && u.o !== 'build')
      if (hurt && u) this.busy.add(u.id), this.out.push({ c: 'go', ids: [u.id], x: hurt.x, y: hurt.y, t: hurt.id })
    }
  }

  /** What each villager brings home: food, wood, salt, stories. */
  private employ() {
    const { p, left, keep } = this, inn = this.made('wirtshaus')
    const want = [[0.58, 0.42, 0, 0], [0.5, 0.31, 0.13, 0.06], [0.42, 0.28, 0.19, 0.11], [0.4, 0.24, 0.25, 0.11]][p.age - 1]
    // Less of what lies around, more of what is short or being saved for.
    const share = want.map((w, i) => w * (keep[i] > left[i] ? 1.5 : left[i] > keep[i] + 400 ? 0.35 : left[i] > keep[i] + 200 ? 0.7 : left[i] < 80 ? 1.4 : 1))
    if (keep[2] > left[2] && !share[2]) share[2] = 0.15
    if (!inn.length) share[3] = 0
    const sum = share.reduce((a, b) => a + b, 0), have = [0, 0, 0, 0], at: Unit[][] = [[], [], [], []], idle: Unit[] = []
    for (const u of this.folk) {
      if (this.busy.has(u.id) || u.o === 'build') continue
      if (u.o === 'work') have[u.cr]++, at[u.cr].push(u)
      else if (u.o === 'idle' || u.o === 'run') idle.push(u)
    }
    const n = this.folk.length, lack = (i: number) => (share[i] / sum) * n - have[i]
    const most = () => [0, 1, 2, 3].reduce((a, b) => (lack(b) > lack(a) ? b : a))
    // One a time may change jobs, if it is worth it.
    const to = most(), from = [0, 1, 2, 3].reduce((a, b) => (lack(b) < lack(a) ? b : a))
    if (!idle.length && lack(to) > 1.5 && lack(from) < -1.5) {
      const u = at[from].find((u) => u.cn < 2) ?? at[from][0]
      if (u) have[from]--, idle.push(u)
    }
    for (const u of idle.slice(0, 6)) {
      const first = most()
      for (const kind of [first, 0, 1, 2]) if (this.job(u, kind)) {
        have[kind]++
        break
      }
    }
  }
  private job(u: Unit, kind: number): boolean {
    const { sim, own } = this, drops = this.houses.filter((b) => TAKES_IN.includes(b.k))
    if (kind === 3) {
      const b = this.made('wirtshaus').find((b) => sim.workers(b.id) < STORYTELLERS)
      if (b) this.out.push({ c: 'go', ids: [u.id], x: b.x, y: b.y, t: b.id })
      return !!b
    }
    const { nodes } = sim.land, k = [1, 0, 2][kind]
    let best = Infinity, t = -1
    nodes.forEach((o, i) => {
      if (o.k !== k || sim.s.nodes[i] <= 0 || !sim.open(i)) return
      let d = Infinity
      for (const b of drops) d = Math.min(d, gap(o.x, o.y, boxOf(b)))
      d += this.rng() * 1.5 + (Math.abs(o.x - u.x) + Math.abs(o.y - u.y)) * 0.05
      if (d < best) (best = d), (t = i)
    })
    if (kind === 0 && best > 7) {
      const free = this.houses.filter((b) => b.k === 'acker' && !sim.workers(b.id) && !this.folk.some((f) => f.o === 'build' && f.t === b.id) && !this.out.some((c) => c.c === 'go' && c.t === b.id))[0]
      if (free) return this.out.push({ c: 'go', ids: [u.id], x: free.x, y: free.y, t: free.id }) > 0
      if (this.count('acker') < 24) {
        const drop = drops[Math.floor(this.rng() * drops.length)], h = boxOf(this.count('acker') < 8 ? this.hof! : drop)
        if (this.put('acker', (h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, 7, 1, 0)) return true
      }
    }
    if (t < 0 || best > 45) return false
    const o = nodes[t]
    if (best > 4.5 && kind && !this.houses.some((b) => b.k === 'stadl' && !isMade(b))) this.put('stadl', o.x, o.y, 5, 1, 0)
    if (this.busy.has(u.id)) return true
    if (!sim.s.players[own].seen[o.y * sim.land.n + o.x] && best > 30) return false
    return this.out.push({ c: 'go', ids: [u.id], x: o.x, y: o.y, t: -(t + 1) }) > 0
  }

  private recruit() {
    const { sim, own, mind, people } = this, foes = sim.s.units.filter((u) => sim.foes(own, u.own) && isFighter(u))
    const share = (cls: string) => foes.filter((u) => UNITS[u.k].cls === cls).length / Math.max(6, foes.length)
    const mine = (k: UnitId) => this.units.filter((u) => u.k === k).length + this.houses.reduce((n, b) => n + b.queue.filter((q) => q.k === k).length, 0)
    // With enemies at the door nobody saves up.
    const h = this.hof!, alarm = foes.some((u) => gap(u.x, u.y, boxOf(h)) < 11), army = this.units.filter(isFighter).length
    const keep = alarm || army < 4 ? FREE : this.keep
    if (sim.beds(own) - sim.pop(own) <= 0) return
    for (const b of this.houses) {
      if (!isMade(b) || b.k === 'hof' || b.queue.length >= (mind.lines > 2 ? 2 : 1)) continue
      const { special } = PEOPLES[people]
      const score = (k: UnitId) => {
        switch (UNITS[k].cls) {
          case 'myth': return 5
          case 'siege': return mine('boeller') < 1 + mind.lines ? 2.5 : 0
          case 'holy': return mine('pfarrer') < 1 + Math.round(share('myth') * 8) ? 1.2 + share('myth') * 5 : 0
          case 'foot': return 1 + share('horse') * 2 + (k === special ? 1 : 0)
          case 'shot': return 1 + share('foot') * 1.4 + (k === special ? 1 : 0)
          default: return 1.1 + share('shot') * 1.6 + share('siege') + (k === special ? 1 : 0)
        }
      }
      const list = raises(people, b.k).filter((k) => UNITS[k].age <= this.p.age).map((k) => [k, score(k) * (0.6 + this.rng() * 0.8)] as const).filter((x) => x[1] > 0).sort((a, c) => c[1] - a[1])
      for (const [k] of list) {
        const cost = sim.costOf(own, k)
        if (!this.afford(cost, keep)) continue
        this.spend(cost, { c: 'train', b: b.id, k })
        break
      }
    }
  }

  private study() {
    const { sim, own, p } = this
    for (const k of TECH_IDS) {
      const b = this.made(TECHS[k].from as BuildingId)[0]
      if (!b || p.tech[k] >= 3 || techAge(p.tech[k]) > p.age || b.queue.length > 1 || sim.queued(own, k as QueueKey)) continue
      const cost = sim.costOf(own, k), k2 = this.mind.spare
      if (this.afford([cost[0] * k2, cost[1] * k2, cost[2] * k2, 0])) return this.spend(cost, { c: 'tech', b: b.id, k })
    }
    // Too much of one thing, too little of another.
    if (p.age >= 2) for (const give of [0, 1, 2]) for (const get of [0, 1, 2])
      if (give !== get && this.left[give] > 500 + this.keep[give] && this.left[get] < 80) return void this.out.push({ c: 'trade', give: (['food', 'wood', 'salt'] as const)[give], get: (['food', 'wood', 'salt'] as const)[get] })
  }

  /** The army: defend, take shrines, and go visiting once there are enough. */
  private lead() {
    const { sim, own, mind } = this, h = this.hof!, hx = h.x + 2, hy = h.y + 2
    const army = this.units.filter(isFighter), far = (u: { x: number; y: number }, x: number, y: number) => Math.sqrt((u.x - x) ** 2 + (u.y - y) ** 2)
    const [rx, ry] = this.yard(1.7)
    for (const b of this.houses) if (isMade(b) && b.k !== 'hof' && b.k !== 'acker' && raises(this.people, b.k).length && far({ x: b.rx, y: b.ry }, rx, ry) > 4) this.out.push({ c: 'rally', b: b.id, x: rx, y: ry })
    // Somebody at the door?
    let guest: Unit | undefined, close = 13
    for (const u of sim.s.units) if (sim.foes(own, u.own) && u.k !== 'dackl') for (const b of this.houses) {
      const d = gap(u.x, u.y, boxOf(b))
      if (d < close && (far(u, hx, hy) < 24)) (close = d), (guest = u)
    }
    const free = army.filter((u) => u.o === 'idle' && !u.f)
    if (guest) {
      const ids = army.filter((u) => far(u, hx, hy) < 40 && !u.f && (u.o === 'idle' || (u.o === 'go' && far({ x: u.ox, y: u.oy }, guest!.x, guest!.y) > 9))).map((u) => u.id)
      if (ids.length) this.out.push({ c: 'go', ids, x: guest.x, y: guest.y })
      return
    }
    const home = free.filter((u) => far(u, hx, hy) < 20), out = army.filter((u) => far(u, hx, hy) >= 20)
    const size = (list: Unit[]) => list.reduce((n, u) => n + UNITS[u.k].pop, 0)
    const full = sim.pop(own) >= Math.min(sim.beds(own), POP_MAX) - 2, wave = mind.wave * (this.p.age > 2 ? 1.5 : 1)
    // Somebody who can hardly defend themselves doesn't get the time to recover.
    const next = sim.s.buildings.filter((b) => b.k === 'hof' && sim.foes(own, b.own)).sort((a, b) => far(a, hx, hy) - far(b, hx, hy))[0]
    const theirs = next ? size(sim.s.units.filter((u) => u.own === next.own && isFighter(u))) : 0, easy = size(home) >= 8 && size(army) > theirs * 1.7 + 4
    const target = (x: number, y: number) => {
      let best = Infinity, to: Building | undefined
      for (const b of sim.s.buildings) if (sim.foes(own, b.own) && b.k !== 'acker') {
        const d = far({ x: b.x, y: b.y }, x, y) - (b.k === 'hof' ? 6 : 0) - (b.k === 'wunder' ? 60 : 0)
        if (d < best) (best = d), (to = b)
      }
      return to
    }
    const go = (list: Unit[]) => {
      const x = list.reduce((a, u) => a + u.x, 0) / list.length, y = list.reduce((a, u) => a + u.y, 0) / list.length, to = target(x, y)
      if (to) this.out.push({ c: 'go', ids: list.map((u) => u.id), x: to.x + 1, y: to.y + 1 })
    }
    if (sim.s.t >= mind.peace * 60 * HZ && home.length && (easy || size(home) >= wave || (full && size(home) >= 8) || size(out) >= wave * 0.8 && size(home) >= 5)) go(home)
    else if (home.length >= 4) {
      // Shrines nearby, three at a time.
      const { shrines } = sim.land, i = shrines.map((_, i) => i).filter((i) => {
        const o = sim.s.shrines[i].own
        return (o < 0 || sim.foes(own, o)) && !army.some((u) => (u.o === 'go' && far({ x: u.ox, y: u.oy }, shrines[i].x, shrines[i].y) < 5) || far(u, shrines[i].x, shrines[i].y) < 5)
      }).sort((a, b) => far(shrines[a], hx, hy) - far(shrines[b], hx, hy))[0]
      if (i !== undefined && far(shrines[i], hx, hy) < sim.land.n * 0.5) this.out.push({ c: 'go', ids: home.slice(0, 3).map((u) => u.id), x: shrines[i].x + 1.5, y: shrines[i].y + 1.5 })
    }
    // Those out there: go on while there are enough of them, otherwise come home.
    const atShrine = (u: Unit) => sim.land.shrines.some((p) => far(u, p.x, p.y) < 5)
    const away = out.filter((u) => u.o === 'idle' && !u.f)
    if (away.length) {
      if (easy || size(out) >= wave * 0.4) go(away.filter((u) => !atShrine(u) || size(out) > wave).length ? away.filter((u) => !atShrine(u) || size(out) > wave) : away)
      else {
        const back = away.filter((u) => !atShrine(u))
        if (back.length) this.out.push({ c: 'go', ids: back.map((u) => u.id), x: rx, y: ry, run: true })
      }
    }
    // The dog has a look around.
    const dog = this.units.find((u) => u.k === 'dackl' && u.o === 'idle')
    if (dog) this.out.push({ c: 'go', ids: [dog.id], x: 3 + this.rng() * (sim.land.n - 6), y: 3 + this.rng() * (sim.land.n - 6) })
  }

  private wonder() {
    const cost = buildingCost(this.people, 'wunder')
    if (this.p.age < 4 || this.count('wunder') || !cost.every((c, i) => this.left[i] >= c * 1.2)) return
    this.put('wunder', ...this.yard(-1.2), 16, 8)
  }

  private magic() {
    const { sim, own, p } = this, k = PEOPLES[this.people].power, def = POWERS[k]
    if (p.age < POWER_AGE || p.res[3] < POWER_COST || sim.s.t < p.power) return
    if (k === 'fugger') {
      // Not at the expense of a creature.
      if (p.age < 3 || p.res[3] > 110) this.out.push({ c: 'power', x: this.hof!.x, y: this.hof!.y })
      return
    }
    let best = 4, at: Unit | undefined
    for (const u of this.units.filter((u) => isFighter(u) && u.f)) {
      const foe = sim.unit(u.f), x = foe?.x ?? u.x, y = foe?.y ?? u.y
      let n = 0
      sim.near(x, y, def.radius, (o) => (n += sim.foes(own, o.own) === (k !== 'freibier') ? UNITS[o.k].pop : 0))
      if (n > best) (best = n), (at = foe && k !== 'freibier' ? foe : u)
    }
    if (at) this.out.push({ c: 'power', x: at.x, y: at.y })
  }
}
