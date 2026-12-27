// A steward: runs a castle for the computer, and for players who are away. Needs no memory of
// its own, everything it decides follows from the state of things. Not part of the simulation:
// only the host asks, what comes out are commands like anybody else's.
import { BUILDINGS, type BuildingId, FOODS, type Good, GOOD, HZ, LOT, REALM, type UnitId, UNITS } from './catalog'
import { IRON, STONE } from './land'
import { type House, ix, type Sim, type Unit } from './sim'
import type { Cmd, Level } from './types'

/** Half the side of the square of walls. */
const R = 10
interface Skill {
  /** Seconds between two decisions. */
  every: number
  /** First attack, and soldiers it takes. */
  from: number
  army: number
  /** Never more soldiers than that. */
  cap: number
  wall: BuildingId
  /** Hands that stay at work in peace, and beds there will be. */
  hands: number
  beds: number
}
const SKILL: Record<Level, Skill> = {
  easy: { every: 3, from: 840, army: 12, cap: 20, wall: 'palisade', hands: 14, beds: 34 },
  normal: { every: 1.5, from: 600, army: 20, cap: 42, wall: 'wall', hands: 20, beds: 58 },
  hard: { every: 0.8, from: 560, army: 32, cap: 64, wall: 'wall', hands: 27, beds: 74 },
}
export function think(sim: Sim, own: number, level: Level, rng: () => number): Cmd[] {
  const every = Math.round(SKILL[level].every * HZ)
  return (sim.s.t + own * 3) % every || sim.run.sides[own].horde ? [] : plan(sim, own, level, rng)
}

/** Where the walls go: gates towards the enemy, towers at the corners. */
function ring(sim: Sim, own: number) {
  const home = sim.keep(own)!, hx = home.x + 2, hy = home.y + 3, mid = sim.land.n / 2, hold = sim.run.mode === 'hold'
  const east = hold || hx < mid, south = hold || hy < mid
  const gates = [[east ? hx + R - 1 : hx - R, hy - 1], [hx - 1, south ? hy + R - 1 : hy - R]]
  const towers = [[hx - R, hy - R], [hx + R - 1, hy - R], [hx + R - 1, hy + R - 1], [hx - R, hy + R - 1], [east ? hx - R : hx + R - 1, hy - 1], [hx - 1, south ? hy - R : hy + R - 1]]
  const walls: [number, number][] = []
  for (let i = -R; i <= R; i++) walls.push([hx + i, hy - R], [hx + i, hy + R], [hx - R, hy + i], [hx + R, hy + i])
  const taken = (x: number, y: number) => {
    const d = Math.max(Math.abs(x - hx), Math.abs(y - hy))
    // The wall itself, a lane behind it, and the ways through the gates.
    return (d >= R - 2 && d <= R + 1) || (Math.abs(y - hy + 0.5) < 1.6 && (east ? x > hx + 6 : x < hx - 6)) || (Math.abs(x - hx + 0.5) < 1.6 && (south ? y > hy + 6 : y < hy - 6))
  }
  return { hx, hy, gates, towers, walls, taken }
}

export function plan(sim: Sim, own: number, level: Level, rng: () => number): Cmd[] {
  const { s, land } = sim, p = s.lords[own], home = sim.keep(own), out: Cmd[] = [], skill = SKILL[level]
  if (!p || p.out || !home) return out
  const r = ring(sim, own), has = (k: BuildingId) => sim.count(own, k), good = (g: Good) => p.goods[ix(g)], folk = sim.folk(own), idle = sim.idle(own), beds = sim.beds(own), food = sim.food(own), sec = s.t / HZ
  const mine = s.units.filter((u) => u.own === own), foes = s.units.filter((u) => sim.foes(u.own, own)), hold = sim.run.mode === 'hold'

  /** The best place for something close to a wish, with room to walk around it. */
  const spot = (k: BuildingId, wx: number, wy: number, far = 16): [number, number] | null => {
    const { size, open } = BUILDINGS[k]
    let best = Infinity, at: [number, number] | null = null
    for (let y = Math.max(2, Math.floor(wy - far)); y <= wy + far; y++) for (let x = Math.max(2, Math.floor(wx - far)); x <= wx + far; x++) {
      const d = Math.abs(x + size / 2 - wx) + Math.abs(y + size / 2 - wy) + Math.max(0, Math.abs(x - r.hx) + Math.abs(y - r.hy) - 14) * 0.3
      if (d >= best || (x + size / 2 - r.hx) ** 2 + (y + size / 2 - r.hy) ** 2 > (REALM - 1) ** 2) continue
      let ok = true
      for (let j = -1; j <= size && ok; j++) for (let i = -1; i <= size && ok; i++) {
        const edge = i < 0 || j < 0 || i === size || j === size
        if (!edge && r.taken(x + i, y + j)) ok = false
        const b = sim.building(sim.used[(y + j) * land.n + x + i])
        if (b && (!edge || !open) && (!BUILDINGS[b.k].open || !edge)) ok = false
      }
      // In front of the keep is the fire.
      if (!ok || (x < home.x + 5 && x + size > home.x - 1 && y < home.y + 8 && y + size > home.y + 3)) continue
      if (sim.why(own, k, x, y)) continue
      best = d
      at = [x, y]
    }
    return at
  }
  const ore = (k: number): [number, number] | null => {
    let best = REALM, at: [number, number] | null = null
    for (let i = 0; i < land.tiles.length; i++) if (land.tiles[i] === k && !sim.used[i]) {
      const x = i % land.n, y = Math.floor(i / land.n), d = Math.hypot(x - r.hx, y - r.hy)
      if (d < best) (best = d), (at = [x, y])
    }
    return at
  }
  const woods = (): [number, number] | null => {
    let best = -Infinity, at: [number, number] | null = null
    const alive = land.trees.filter((o, i) => s.trees[i] > 0 && Math.hypot(o.x - r.hx, o.y - r.hy) < REALM)
    for (let q = 0; q < alive.length; q += 3) {
      const o = alive[q], v = alive.reduce((a, t) => a + (Math.abs(t.x - o.x) < 6 && Math.abs(t.y - o.y) < 6 ? 1 : 0), 0) * 0.35 - Math.hypot(o.x - r.hx, o.y - r.hy)
      if (v > best) (best = v), (at = [o.x, o.y])
    }
    return at
  }
  /** Something for the economy. True: ordered, or worth saving up for. */
  const want = (k: BuildingId, n: number): boolean => {
    if (has(k) >= n) return false
    if (!sim.can(own, BUILDINGS[k].cost)) return true
    const pile = sim.closest(own, 'stockpile', home.x, home.y) ?? home
    const wish = k === 'woodcutter' ? woods() : k === 'quarry' ? ore(STONE) : k === 'mine' ? ore(IRON) : BUILDINGS[k].open || k === 'house' ? [r.hx - 3 + rng() * 4, r.hy + 5] : [pile.x + 2, pile.y + 5]
    const at = wish && spot(k, wish[0], wish[1], k === 'quarry' || k === 'mine' ? 7 : 16)
    if (!at) return false
    out.push({ c: 'build', k, x: at[0], y: at[1] })
    return true
  }

  // ---------- the household ----------
  const rich = p.gold > 260, crowd = idle < 8 && folk >= beds - 3 && beds < skill.beds
  void (
    want('woodcutter', 2) || want('orchard', 1) || want('quarry', 1) || want('woodcutter', 3) || want('market', 1) || want('orchard', 2)
    || (crowd && want('house', has('house') + 1)) || want('barracks', 1) || want('bowyer', 1) || want('dairy', 1) || (sec > 120 && want('spearmaker', 1))
    || want('hopfield', 1) || want('brewery', 1) || want('tavern', 1) || (folk > 24 && (want('quarry', 2) || want('wheatfield', 2) || want('mill', 1) || want('bakery', 1)))
    || (folk > 26 && (want('mine', 1) || want('smithy', 1))) || (level !== 'easy' && folk > 30 && (want('chapel', 1) || want('kennel', 1) || want('maypole', 1) || want('dairy', 2) || want('tavern', 2) || want('bowyer', 2)))
    || (!hold && sec > skill.from - 240 && want('yard', 1)) || (sim.holds(own, 'stock') > sim.room(own, 'stock') - 20 && want('stockpile', has('stockpile') + 1))
  )
  const tax = p.mood > 97 ? 4 : p.mood > 88 ? 3 : p.mood > 64 ? 2 : p.mood > 52 || p.gold < 40 ? 1 : 0
  if (tax !== p.tax && (tax < p.tax || p.mood > 70 || p.tax < 2)) out.push({ c: 'tax', n: tax })
  const ration = food < 6 ? p.ration : food < folk * 0.5 ? 1 : food > folk * 2.2 && p.mood < 75 ? 3 : food > folk * 1.2 || p.ration < 2 ? 2 : p.ration
  if (ration !== p.ration) out.push({ c: 'ration', n: ration })
  if (has('market')) {
    const buy = (g: Good, below: number, purse: number) => good(g) < below && p.gold > purse + GOOD[g].price * LOT && (out.push({ c: 'trade', g, sell: false }), true)
    // A full stockpile without wood has no room for the way out of it.
    const stuck = good('wood') < 10 && sim.room(own, 'stock') - sim.holds(own, 'stock') < 8
    const spare: Partial<Record<Good, number>> = { wood: 85, stone: stuck ? 40 : 100, iron: 25, wheat: 40, flour: 30, hops: 30, beer: 30, bows: 25, spears: 25 }
    if (!(food < folk * 0.4 && buy('bread', 99, 0)) && !buy('wood', 14, 20) && !(rich && (buy('stone', 25, 120) || buy('spears', 1, 200) || buy('bows', 1, 220) || buy('swords', 1, 260)))) {
      const g = (Object.keys(spare) as Good[]).find((g) => good(g) > spare[g]!) ?? FOODS.find((g) => good(g) > 70)
      if (g) out.push({ c: 'trade', g, sell: true })
    }
  }

  // ---------- walls ----------
  const wall = BUILDINGS[skill.wall].cost, mat: Good = wall.stone ? 'stone' : 'wood', keepBack = mat === 'wood' ? 25 : 2
  if (sec > 60 && has('quarry')) {
    const piece = (k: BuildingId, list: number[][]) => list.find(([x, y]) => sim.used[y * land.n + x] === 0 && !sim.why(own, k, x, y))
    const gate = piece('gate', r.gates), tower = level === 'easy' && sec < 600 ? undefined : piece('tower', r.towers)
    const gaps = r.walls.filter(([x, y]) => sim.used[y * land.n + x] === 0)
    if (gate) {
      if (sim.can(own, BUILDINGS.gate.cost)) out.push({ c: 'build', k: 'gate', x: gate[0], y: gate[1] })
    } else if (tower && (mat === 'wood' || gaps.length < 50 || has('tower') < 2)) {
      if (sim.can(own, BUILDINGS.tower.cost)) out.push({ c: 'build', k: 'tower', x: tower[0], y: tower[1] })
    } else {
      let left = Math.min(8, good(mat) - keepBack)
      for (const [x, y] of gaps) if (left > 0 && !sim.why(own, skill.wall, x, y)) out.push({ c: 'line', k: skill.wall, x, y, u: x, v: y }), left--
    }
  }
  if (rng() < 0.08 && s.houses.some((b) => b.own === own && b.hp < BUILDINGS[b.k].hp * 0.85)) out.push({ c: 'mend' })

  // ---------- soldiers ----------
  const soldiers = mine.filter((u) => UNITS[u.k].from), n = (k: UnitId) => soldiers.filter((u) => u.k === k).length
  const close = foes.filter((u) => UNITS[u.k].cls !== 'folk' && Math.hypot(u.x - r.hx, u.y - r.hy) < (UNITS[u.k].cls === 'engine' ? 32 : R + 9)), danger = close.length > 0
  if (has('barracks') && (danger ? folk > 11 : folk > skill.hands)) {
    const max = hold ? 60 : skill.cap
    const k = soldiers.length >= max ? null : good('swords') >= 1 ? 'sword' : good('bows') >= 1 && n('bow') < 12 + sec / 90 ? 'bow' : good('spears') >= 1 ? 'spear' : null
    if (k && sim.can(own, UNITS[k].cost!)) out.push({ c: 'recruit', k })
  }
  // Archers go up, evenly over towers and gates.
  const posts = s.houses.filter((b) => b.own === own && (b.k === 'tower' || b.k === 'gate'))
  if (posts.length) {
    const load = (b: House) => soldiers.filter((u) => u.k === 'bow' && Math.hypot((u.l || u.o === 'go' ? u.ox : 0) - b.x - 1, (u.l || u.o === 'go' ? u.oy : 0) - b.y - 1) < 2.2).length
    const low = soldiers.filter((u) => u.k === 'bow' && u.o === 'idle' && !u.l).slice(0, 3)
    const near = (b: House) => (close.length ? Math.min(...close.map((u) => Math.hypot(u.x - b.x, u.y - b.y))) * 0.4 : 0)
    if (low.length) {
      const b = posts.reduce((a, c) => (load(c) * 3 + near(c) < load(a) * 3 + near(a) ? c : a))
      if (load(b) < 6) out.push({ c: 'go', ids: low.map((u) => u.id), x: b.x + 0.5 + rng(), y: b.y + 0.5 + rng(), l: 1 })
    }
  }
  if (danger) {
    if (close.some((u) => Math.hypot(u.x - r.hx, u.y - r.hy) < R + 5) && s.houses.some((b) => b.own === own && b.k === 'kennel' && b.till <= s.t)) out.push({ c: 'dogs' })
    // Those on foot meet whoever has come through.
    const few = close.filter((u) => UNITS[u.k].cls !== 'engine').length < 5
    const inside = close.filter((u) => !u.l && (Math.max(Math.abs(u.x - r.hx), Math.abs(u.y - r.hy)) < R - 0.5 || u.k === 'ram' || (few && u.k === 'trebuchet')))
    const free = soldiers.filter((u) => (u.k === 'spear' || u.k === 'sword') && u.o === 'idle' && !u.f)
    if (inside.length && free.length) {
      const t = inside.reduce((a, c) => (Math.hypot(c.x - r.hx, c.y - r.hy) < Math.hypot(a.x - r.hx, a.y - r.hy) ? c : a))
      out.push({ c: 'go', ids: free.map((u) => u.id), x: t.x, y: t.y, t: t.id })
    }
  }
  const [gx, gy] = r.gates[1], my = gy > r.hy ? gy - 2 : gy + 3
  if (Math.abs(p.mx - gx - 1) + Math.abs(p.my - my) > 1) out.push({ c: 'muster', x: gx + 1, y: my })

  // ---------- off to somebody else's castle ----------
  if (!hold && !danger) {
    const away = soldiers.filter((u) => u.o === 'storm'), here = soldiers.filter((u) => u.o === 'idle' && !u.l), size = skill.army + Math.min(14, Math.max(0, sec - skill.from) / 90)
    if (has('yard') && soldiers.length > size * 0.6 && idle > 0) {
      if (n('ladder') < (level === 'hard' ? 5 : 3) && sim.can(own, UNITS.ladder.cost!)) out.push({ c: 'recruit', k: 'ladder' })
      else if (n('ram') < 2 && level !== 'easy' && sim.can(own, UNITS.ram.cost!)) out.push({ c: 'recruit', k: 'ram' })
      else if (n('trebuchet') < 2 && level === 'hard' && sim.can(own, UNITS.trebuchet.cost!)) out.push({ c: 'recruit', k: 'trebuchet' })
    }
    const goals = sim.run.sides.map((x, i) => i).filter((i) => sim.foes(i, own) && !s.lords[i].out && sim.keep(i))
    if (sec > skill.from && !away.length && here.length >= size * 0.8 && goals.length) {
      // Whoever has the fewest soldiers has it coming.
      const guard = (i: number) => s.units.reduce((a: number, u: Unit) => a + (u.own === i && UNITS[u.k].from ? 1 : 0), 0) + Math.hypot(sim.keep(i)!.x - home.x, sim.keep(i)!.y - home.y) * 0.3
      out.push({ c: 'storm', ids: here.map((u) => u.id), own: goals.reduce((a, b) => (guard(b) < guard(a) ? b : a)) })
    }
  }
  return out
}
