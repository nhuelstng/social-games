// The temps: they carry, tap and roast like everybody else, with the same single
// button. Also plays for tests, which is how the takings a shift needs were found.
import { deedAt, fits, type Verb, wanted } from './act'
import { weightOf } from './move'
import { type Box, nearest, type StationKind, type Tent } from './tents'
import { GOODS, type Good, type Input, type Load, type Waiter, type World } from './types'

/** Something to do somewhere. `verb` is what the button should say there. */
interface Errand {
  key: string
  at: Box
  verb: Verb | null
}
export interface Mind {
  errand: Errand | null
  /** The table they are collecting an order for, or -1. */
  table: number
  /** The button is down. */
  held: boolean
  think: number
  stuck: number
  px: number
  py: number
  detour: number
}
export const newMind = (): Mind => ({ errand: null, table: -1, held: false, think: 0, stuck: 0, px: 0, py: 0, detour: 0 })

const boxAt = (x: number, y: number): Box => ({ x: Math.floor(x), y: Math.floor(y), w: 1, h: 1 })
const goods = (l: Load) => GOODS.reduce((a, g) => a + l[g], 0)

export function think(tent: Tent, w: World, slot: number, minds: Map<number, Mind>, dt: number): Input {
  const me = w.waiters.find((p) => p.slot === slot), rest: Input = { x: 0, y: 0, act: false, whistle: false }
  if (!me) return rest
  let m = minds.get(slot)
  if (!m) minds.set(slot, (m = newMind()))
  m.think -= dt
  if (m.think <= 0) {
    m.think = 0.2
    m.errand = plan(tent, w, me, m, [...minds].filter(([s]) => s !== slot).map(([, x]) => x))
    m.stuck = m.errand && Math.hypot(me.x - m.px, me.y - m.py) < 0.05 && !me.prog ? m.stuck + 1 : 0
    m.px = me.x
    m.py = me.y
    if (m.stuck > 6) (m.detour = 0.7), (m.stuck = 0)
  }
  const e = m.errand
  if (!e) return rest
  const p = nearest(e.at, me.x, me.y)
  let gx = p.x, gy = p.y, there = p.d < 0.6
  if (!there) {
    const step = tent.towards(tent.field(e.at), me.x, me.y)
    if (step) (gx = step.x), (gy = step.y)
  }
  let x = gx - me.x, y = gy - me.y
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  if (m.detour > 0) {
    m.detour -= dt
    ;[x, y] = [-y, x]
    there = false
  }
  // Somebody in the way: whistle, or go gently.
  let whistle = false, pace = there ? 0.3 : 1
  if (weightOf(me.load) > 0)
    for (const d of w.drunks) {
      const ox = d.x - me.x, oy = d.y - me.y, far = Math.hypot(ox, oy)
      if (d.mood === 'held' || far > 1.9 || (ox * x + oy * y) / far < 0.3) continue
      if (me.breath <= 0) whistle = true
      if (far < 1.5) pace = Math.min(pace, 0.28)
    }
  if (weightOf(me.load) > 0 && w.puddles.some((q) => Math.hypot(q.x - me.x, q.y - me.y) < 1)) pace = Math.min(pace, 0.45)
  const deed = e.verb && deedAt(tent, w, me), ready = !!deed && deed.verb === e.verb && `${deed.verb}${deed.n}` === e.key
  m.held = ready
  return { x: x * pace, y: y * pace, act: ready, whistle }
}

function plan(tent: Tent, w: World, me: Waiter, m: Mind, others: Mind[]): Errand | null {
  const weight = weightOf(me.load), far = (b: Box) => tent.field(b)[Math.floor(me.y) * tent.w + Math.floor(me.x)] + 1
  const taken = (key: string) => others.some((o) => o.errand?.key === key)
  const station = (kind: StationKind, verb: Verb, ok: (n: number) => boolean = () => true): Errand | null => {
    const all = tent.of(kind).filter((s) => ok(s.n)).map((s) => ({ s, key: `${verb}${s.n}` }))
    // Two at one tap are slower than two at two.
    all.sort((a, b) => far(a.s) + (taken(a.key) ? 4 : 0) - far(b.s) - (taken(b.key) ? 4 : 0))
    return all[0] ? { key: all[0].key, at: all[0].s, verb } : null
  }
  const door = () => {
    const x = [...tent.exits].sort((a, b) => far(boxAt(a.x, a.y)) - far(boxAt(b.x, b.y)))[0]
    return x ? { key: 'door', at: boxAt(x.x, x.y), verb: null } : null
  }
  if (me.drag) return door()
  if (me.load.keg) return station('T', 'mount', (n) => w.taps[n].level <= 0 && !w.taps[n].fresh) ?? station('F', 'stow')

  // An order in the making: collect what is missing, then bring it.
  const open = (n: number) => w.tables[n]?.phase === 'order'
  const source: Record<Good, () => Errand | null> = {
    beer: () => (w.clean > 0 ? station('T', 'fill', (n) => w.taps[n].level > 0) : null),
    brezn: () => station('B', 'brezn'),
    radi: () => station('R', 'radi'),
    hendl: () => station('K', 'hendl', (n) => w.spits[n].phase === 'done'),
  }
  const roast = () => station('K', 'skewer', (n) => w.spits[n].phase === 'cold' && !taken(`skewer${n}`)) ?? station('K', 'scrape', (n) => w.spits[n].phase === 'burnt' && !taken(`scrape${n}`))
  if (m.table >= 0 && !open(m.table)) m.table = -1
  if (m.table < 0) {
    const todo = w.tables.map((t, n) => ({ t, n, b: tent.tables[n] })).filter(({ n }) => open(n) && !others.some((o) => o.table === n))
    // What I carry already comes first, then whoever has waited longest.
    todo.sort((a, b) => +wanted(b.t, me.load) - +wanted(a.t, me.load) || a.t.patience - b.t.patience)
    if (todo[0] && (goods(me.load) === 0 || wanted(todo[0].t, me.load))) m.table = todo[0].n
  }
  const drunk = () => {
    const d = w.drunks.filter((d) => d.mood !== 'held' && !taken(`grab${d.id}`)).sort((a, b) => +(b.mood === 'rowdy') - +(a.mood === 'rowdy') || Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]
    return d ? { d, e: { key: `grab${d.id}`, at: boxAt(d.x, d.y), verb: 'grab' as const } } : null
  }
  if (weight === 0) {
    const pest = drunk()
    if (pest && (pest.d.mood === 'rowdy' || w.drunks.length > 2) && !others.some((o) => o.errand?.verb === 'grab' || o.errand?.key === 'door')) return pest.e
    const tap = w.taps.findIndex((t, n) => t.level <= 0 && !(t.fresh ? taken(`hammer${n}`) : others.some((o) => o.errand?.verb === 'mount' || o.errand?.verb === 'keg')))
    if (tap >= 0) return w.taps[tap].fresh ? station('T', 'hammer', (n) => n === tap) : station('F', 'keg')
    if (w.tables.some((t) => t.want.hendl > 0)) {
      const r = roast()
      if (r && !w.spits.some((s) => s.phase === 'done' || s.phase === 'roast')) return r
    }
  }
  if (m.table >= 0) {
    const t = w.tables[m.table], serve: Errand = { key: `serve${m.table}`, at: tent.tables[m.table], verb: 'serve' }
    if (me.load.empty) return station('S', 'wash')
    for (const g of ['hendl', 'radi', 'brezn', 'beer'] as const)
      if (me.load[g] < t.want[g] && fits(me.load, g)) {
        const from = source[g]()
        if (from) return from
      }
    if (wanted(t, me.load)) return serve
  }
  if (goods(me.load) > 0) return station('C', 'put', (n) => weightOf(w.counters[n]) + weight <= 10)
  const near = (list: { n: number }[]) => list.sort((a, b) => far(tent.tables[a.n]) - far(tent.tables[b.n]))[0]
  const tip = near(w.tables.map((t, n) => ({ t, n })).filter(({ t, n }) => t.tip > 0 && !taken(`tip${n}`)))
  if (tip) return { key: `tip${tip.n}`, at: tent.tables[tip.n], verb: null }
  const dirty = near(w.tables.map((t, n) => ({ t, n })).filter(({ t, n }) => t.empty > 0 && !taken(`clear${n}`)))
  if (dirty && fits(me.load, 'empty') && weight < 7) return { key: `clear${dirty.n}`, at: tent.tables[dirty.n], verb: 'clear' }
  if (me.load.empty) return station('S', 'wash')
  const pest = drunk()
  if (pest) return pest.e
  const wet = w.puddles.find((p) => !taken(`mop${p.id}`))
  if (wet) return { key: `mop${wet.id}`, at: boxAt(wet.x, wet.y), verb: 'mop' }
  return roast()
}
