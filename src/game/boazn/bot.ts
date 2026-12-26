// A landlord played by the computer: for empty places, and for whoever has lost the connection.
import { affordable, freshPlan, GEARS, LURE, SHOP, TRICK } from './day'
import { act, FULL, LAST_FROM, neighbours, nextTo, sitting, SPERRSTUND } from './night'
import { person, REGULARS } from './people'
import { GEAR, GOODS, LURES, TRICKS, type Bar, type Good, type Guest, type Night, type NightIntent, type Occasion, type Plan } from './types'

type Rng = () => number
/** What should be on the shelf when the doors open (for six stools). */
export const SHELF: Record<Good, number> = { helles: 20, weiss: 12, schnaps: 10, spezi: 7, leberkas: 6 }

export function planFor(b: Bar, others: number[], maybe: readonly Occasion[], stools: number, rng: Rng): Plan {
  let p = freshPlan()
  const add = (next: Plan) => affordable(b, next) && (p = next)
  const sure = b.heard ? [b.heard.occasion] : maybe
  for (const g of GOODS) {
    const more = sure.includes('heat') && (g === 'weiss' || g === 'spezi') ? 1.5 : sure.includes('funeral') && (g === 'schnaps' || g === 'leberkas') ? 1.5 : 1
    const need = SHELF[g] * more * (stools / 6) - b.stock[g]
    if (need > SHOP[g].n * 0.3) add({ ...p, buy: { ...p.buy, [g]: Math.min(4, Math.ceil(need / SHOP[g].n - 0.3)) } })
  }
  const want = GEAR.filter((g) => !b.gear.includes(g) && GEARS[g].cost + 45 < b.money)
  if (want.length && rng() < 0.7) add({ ...p, gear: want[Math.floor(rng() * want.length)] })
  // Whatever draws those who already like it here.
  const liked = LURES.map((l) => ({ l, v: REGULARS.filter((r) => r.lures.includes(l)).reduce((a, r) => a + (b.loyal[r.id] ?? 0), 0) / 6 + rng() * 40 - LURE[l].cost }))
  add({ ...p, lure: liked.sort((x, y) => y.v - x.v)[0].l })
  if (others.length && rng() < 0.3) {
    const kind = TRICKS[Math.floor(rng() * TRICKS.length)]
    if (b.money > 60 + TRICK[kind].cost) add({ ...p, trick: { kind, target: others[Math.floor(rng() * others.length)] } })
  }
  return p
}

function bestSeat(n: Night, g: Guest, stools: number): number {
  const p = person(g.who)
  let best = -1, top = -Infinity
  for (let s = 0; s < stools; s++) {
    if (n.guests.some((x) => x.seat === s)) continue
    let v = s === 0 ? (g.who === 'gerda' ? 50 : -8) : 0
    for (const k of nextTo(s, stools)) {
      const o = n.guests.find((x) => x.seat === k)
      if (o) v += p.foes.includes(o.who) || person(o.who).foes.includes(g.who) ? -20 : p.friends.includes(o.who) ? 10 : g.who === 'kare' || o.who === 'kare' ? -5 : 0
    }
    if (v > top) (top = v), (best = s)
  }
  return best
}

/** The one thing a sensible landlord would do now, or null. */
export function idea(b: Bar, stools: number, rng: Rng): NightIntent | null {
  const n = b.night
  if (!n || n.closed) return null
  if (n.fight) return { type: 'fight', how: b.stock.schnaps >= 2 ? 'shot' : rng() < 0.6 ? 'calm' : 'out' }
  if (n.t >= LAST_FROM && (n.heat > 62 || (n.t > SPERRSTUND && !sitting(n).length) || (n.t > SPERRSTUND + 14_000 && n.heat > 45))) return { type: 'close' }
  const door = n.guests.find((g) => g.seat < 0)
  if (door) {
    const seat = bestSeat(n, door, stools)
    if (seat >= 0) return { type: 'seat', g: door.id, seat }
    const ripe = [...sitting(n)].sort((x, y) => Number(y.asleep) * 200 + y.pegel - (Number(x.asleep) * 200 + x.pegel))[0]
    if (ripe && (ripe.asleep || ripe.pegel > 62)) return { type: 'home', g: ripe.id }
  }
  for (const g of [...sitting(n)].sort((x, y) => (x.want?.until ?? Infinity) - (y.want?.until ?? Infinity))) {
    if (g.asleep) continue
    const w = g.want
    if (!w) continue
    if (w.kind === 'talk') return { type: 'answer', g: g.id, yes: rng() < 0.8 ? !w.flip : w.flip }
    if (w.kind === 'tab') return { type: 'answer', g: g.id, yes: person(g.who).honest > 0.5 }
    if (w.kind === 'round') return { type: 'answer', g: g.id, yes: !sitting(n).some((x) => x.pegel > FULL) }
    if (w.item !== 'leberkas' && w.item !== 'spezi' && g.pegel + 20 * person(g.who).tender > 93) {
      if (b.stock.leberkas) return { type: 'serve', g: g.id, item: 'leberkas' }
      if (neighbours(n, g, stools).length || g.pegel > 84) return { type: 'serve', g: g.id, item: 'wasser' }
    }
    if (b.stock[w.item] > 0) return { type: 'serve', g: g.id, item: w.item }
    const other = (['helles', 'weiss', 'spezi', 'leberkas'] as const).find((x) => b.stock[x] > 0)
    return { type: 'serve', g: g.id, item: other ?? 'wasser' }
  }
  return null
}
/** Half a second behind the bar. `eager` = how likely the hands are free. */
export function tend(b: Bar, stools: number, rng: Rng, eager: number, tomorrow: Parameters<typeof act>[4]) {
  if (rng() > eager) return
  const i = idea(b, stools, rng)
  if (i) act(b, i, stools, rng, tomorrow)
}
