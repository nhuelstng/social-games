// One evening in one Boazn. `step` lets half a second pass, `act` is what somebody
// behind the bar does. Both change the bar they are given: the reducer hands in a copy.
import { SHOP } from './day'
import { isRegular, person } from './people'
import { GOODS, type Bar, type Good, type Guest, type Item, type Night, type NightIntent, type Note, type NoteKind, type Occasion } from './types'

export const STEP = 500
/** Official closing time. From here on it's "oane geht no": good money, and the neighbour is listening. */
export const SPERRSTUND = 85_000
/** Nobody sits longer than this. */
export const HARD_END = 120_000
/** Last orders may be called from here on. */
export const LAST_FROM = 60_000
export const DOOR_MS = 11_000
export const FINE = 50
export const DAMAGE = 25
export const TAXI = 8
/** Above this somebody is "gmiatlich": orders faster, tips better. */
export const MERRY = 45
/** Above this it gets dangerous. */
export const FULL = 75

const KICK: Record<Item, number> = { helles: 18, weiss: 19, schnaps: 24, spezi: -3, leberkas: -16, wasser: -18 }
const clamp = (x: number) => Math.max(0, Math.min(100, x))
type Rng = () => number

export const sitting = (n: Night) => n.guests.filter((g) => g.seat >= 0)
const at = (n: Night, seat: number) => n.guests.find((g) => g.seat === seat)
/** Two rows: the bar and the table behind it. Neighbours sit side by side in the same row. */
export const nextTo = (seat: number, stools: number) => [seat - 1, seat + 1].filter((s) => s >= 0 && s < stools && Math.floor(s / (stools / 2)) === Math.floor(seat / (stools / 2)))
export const neighbours = (n: Night, g: Guest, stools: number) => nextTo(g.seat, stools).map((s) => at(n, s)).filter((x): x is Guest => !!x)
/** After closing time everything costs half as much again, and nobody complains. */
export const drinkPrice = (item: Good, t: number) => (t >= SPERRSTUND ? Math.round(SHOP[item].price * 1.5) : SHOP[item].price)

function note(n: Night, kind: NoteKind, text: string, g: Guest | null = null, vars?: Note['vars']) {
  n.notes = [...n.notes, { id: n.n++, g: g?.id ?? null, kind, text, ...(vars && { vars }) }].slice(-7)
}
function like(b: Bar, who: string, d: number) {
  if (isRegular(who)) b.loyal[who] = clamp((b.loyal[who] ?? 0) + d)
}
const feel = (g: Guest, d: number) => void (g.mood = clamp(g.mood + d))
const drop = (n: Night, g: Guest) => {
  n.guests = n.guests.filter((x) => x !== g)
  if (n.fight && (n.fight.a === g.id || n.fight.b === g.id)) n.fight = null
}

/** Somebody pays and goes. */
function leave(b: Bar, g: Guest, rng: Rng, how: 'sent' | 'closing' | 'angry') {
  const n = b.night!, p = person(g.who)
  if (g.asleep) {
    // Whatever is in his pockets, and somebody has to get him home.
    const half = Math.floor(g.tab / 2), taxi = sitting(n).some((x) => x.who === 'zenz') ? 0 : TAXI
    b.money += half - taxi
    n.sum.taken += half
    n.sum.lost += taxi
    note(n, 'bad', taxi ? 'Taxi for {name}: −{n} €' : 'Zenz takes {name} home', null, { name: p.name, n: taxi })
    drop(n, g)
    return
  }
  if (how === 'sent' && g.pegel < MERRY) feel(g, -15)
  const tip = how === 'angry' ? 0 : Math.round(g.tab * p.tip * (g.mood / 100) * (n.occasion === 'payday' ? 1.8 : 1) * (g.pegel >= MERRY ? 1.3 : 1))
  let back = 0
  const owes = b.debts[g.who] ?? 0
  if (owes && how !== 'angry' && g.mood >= 45 && (n.occasion === 'payday' || rng() < p.honest)) {
    back = owes
    delete b.debts[g.who]
  }
  b.money += g.tab + tip + back
  n.sum.taken += g.tab
  n.sum.tips += tip
  n.sum.back += back
  like(b, g.who, how === 'angry' ? -14 : Math.round((g.mood - 40) / 3.5))
  n.sum[g.mood >= 50 ? 'happy' : 'angry']++
  const sum = g.tab + tip + back
  if (how === 'angry') note(n, 'bad', '{name} has had enough and leaves', null, { name: p.name })
  else if (sum) note(n, 'money', back ? '{name}: +{n} € (old Deckel {old} €)' : '{name}: +{n} €', null, { name: p.name, n: sum, old: back })
  drop(n, g)
}

function shut(b: Bar, rng: Rng, how: 'calls' | 'police') {
  const n = b.night!
  if (how === 'police') {
    b.money -= FINE
    n.sum.lost += FINE
    note(n, 'bad', 'Police! Fine: {n} €', null, { n: FINE })
    for (const g of sitting(n)) feel(g, -20)
  }
  n.fight = null
  // Zenz last, she still has to drive the others.
  for (const g of [...sitting(n)].sort((x, y) => Number(x.who === 'zenz') - Number(y.who === 'zenz'))) leave(b, g, rng, 'closing')
  n.guests = []
  n.queue = []
  n.noise = 0
  n.closed = how
}

function wish(b: Bar, g: Guest, stools: number, rng: Rng) {
  const n = b.night!, p = person(g.who)
  const patience = 15_000 * p.patience * (n.occasion === 'heat' ? 0.8 : 1)
  const span = { from: n.t, until: n.t + Math.round(patience) }
  if (g.pegel >= FULL && !n.fight) {
    const priest = sitting(n).some((x) => x.who === 'alois' && !x.asleep)
    for (const o of neighbours(n, g, stools)) {
      if (o.asleep || o.who === 'alois') continue
      const hot = p.foes.includes(o.who) ? 0.65 : g.who === 'kare' || o.who === 'kare' ? 0.45 : p.friends.includes(o.who) ? 0.04 : 0.16
      if (rng() < hot * (priest ? 0.2 : 1)) {
        n.fight = { a: g.id, b: o.id, until: n.t + 11_000 }
        o.want = null
        note(n, 'bad', '{a} and {b} are getting up!', null, { a: p.name, b: person(o.who).name })
        return
      }
    }
  }
  if (g.who === 'luggi' && g.pegel > 30 && g.song < n.t && rng() < 0.45) {
    g.song = n.t + 9000
    g.next = n.t + 6000
    note(n, 'say', 'Luggi sings!', g)
    return
  }
  const r = rng()
  if (p.lines.length && r < 0.3) g.want = { kind: 'talk', line: Math.floor(rng() * p.lines.length), flip: rng() < 0.5, ...span }
  else if (g.tab >= 12 && rng() < p.broke) g.want = { kind: 'tab', ...span }
  else if (g.pegel > MERRY && g.pegel < 90 && g.mood > 65 && sitting(n).length >= 3 && b.stock.helles >= sitting(n).length && rng() < 0.08) g.want = { kind: 'round', ...span }
  else g.want = { kind: 'item', item: order(g, n.occasion, rng), ...span }
}
function order(g: Guest, o: Occasion, rng: Rng): Good {
  const p = person(g.who)
  if (rng() < p.hungry + (o === 'funeral' ? 0.15 : 0) + (g.pegel > 55 ? 0.12 : 0)) return 'leberkas'
  if (o === 'heat' && rng() < 0.5) return p.drinks.includes('weiss') || rng() < 0.4 ? 'weiss' : 'spezi'
  if (o === 'funeral' && rng() < 0.4 && !p.drinks.includes('spezi')) return 'schnaps'
  if (o === 'football' && rng() < 0.4 && !p.drinks.includes('spezi')) return 'helles'
  return p.drinks[rng() < 0.65 ? 0 : Math.floor(rng() * p.drinks.length)]
}
const later = (n: Night, g: Guest, rng: Rng) => void (g.next = n.t + (g.pegel >= MERRY ? 3500 : 4500) + rng() * 4000)

export function step(b: Bar, stools: number, rng: Rng) {
  const n = b.night!
  if (n.closed) return
  n.t += STEP
  while (n.queue.length && n.queue[0].at <= n.t) {
    const { who } = n.queue.shift()!
    const tipsy = n.occasion === 'fete' ? 30 : b.plan.lure === 'free' ? 15 : 0
    const g: Guest = {
      id: n.n++, who, seat: -1, mood: 58 + Math.round((b.loyal[who] ?? 40) / 6) + (b.plan.lure === 'free' ? 10 : 0) - (n.occasion === 'funeral' ? 12 : 0),
      pegel: clamp(5 + rng() * 18 + tipsy + (who === 'kare' && n.sent ? 30 : 0) - (b.plan.lure === 'roast' ? 12 : 0)), tab: 0, want: null, next: n.t + DOOR_MS, asleep: false, song: 0,
    }
    n.guests.push(g)
    n.sum.guests++
  }
  for (const g of [...n.guests]) {
    if (!n.guests.includes(g)) continue
    if (g.seat < 0) {
      if (n.t < g.next) continue
      const free = Array.from({ length: stools }, (_, i) => i).filter((i) => !at(n, i))
      if (free.length) sit(n, g, free[Math.floor(rng() * free.length)], rng)
      else {
        like(b, g.who, -4)
        n.sum.angry++
        note(n, 'bad', 'No stool for {name}', null, { name: person(g.who).name })
        drop(n, g)
      }
      continue
    }
    if (g.asleep) continue
    g.pegel = clamp(g.pegel - 0.1)
    const p = person(g.who), by = neighbours(n, g, stools)
    let d = b.gear.includes('jukebox') ? -0.12 : -0.28
    for (const o of by) d += o.asleep ? -0.1 : p.friends.includes(o.who) ? 0.35 : p.foes.includes(o.who) ? -0.7 : 0
    if (by.some((o) => o.who === 'franzi')) d += 0.3
    if (g.who === 'gerda' && g.seat !== 0) d -= at(n, 0) ? 1 : 0.6
    if (g.who === 'huber' && n.noise > 50) d -= 1
    if (g.who !== 'huber' && n.guests.some((o) => o.song > n.t && o !== g)) d += p.foes.includes('luggi') ? -0.5 : 0.35
    if (n.occasion === 'football' && b.gear.includes('tv')) d += 0.2
    feel(g, d)
    if (n.fight && (n.fight.a === g.id || n.fight.b === g.id)) continue
    if (g.want && n.t >= g.want.until) {
      g.want = null
      feel(g, -18)
      later(n, g, rng)
      note(n, 'bad', '{name} is tired of waiting', g, { name: p.name })
    }
    if (g.mood <= 0) leave(b, g, rng, 'angry')
    else if (g.pegel >= 99.5) {
      g.asleep = true
      g.want = null
      note(n, 'bad', '{name} has fallen asleep', g, { name: p.name })
    } else {
      if (b.gear.includes('slot') && rng() < (g.who === 'done' ? 0.06 : g.pegel > 30 ? 0.01 : 0)) {
        b.money += 2
        n.sum.taken += 2
      }
      if (!g.want && n.t >= g.next) wish(b, g, stools, rng)
    }
  }
  if (n.fight && n.t >= n.fight.until) {
    const pair = n.guests.filter((g) => g.id === n.fight!.a || g.id === n.fight!.b)
    b.money -= DAMAGE
    n.sum.lost += DAMAGE
    note(n, 'bad', 'A brawl! Broken glass: −{n} €', null, { n: DAMAGE })
    for (const g of pair) {
      like(b, g.who, -8)
      n.sum.angry++
      drop(n, g)
    }
    n.fight = null
    n.noise = 100
    for (const g of sitting(n)) feel(g, -18)
  }
  let loud = sitting(n).reduce((a, g) => a + (g.asleep ? 4 : 3 + Math.max(0, g.pegel - 40) * 0.28) + (g.song > n.t ? 22 : 0), 0) * (6 / stools)
  loud += (b.gear.includes('jukebox') ? 6 : 0) + (b.plan.lure === 'music' ? 10 : 0) + (n.fight ? 30 : 0)
  if (b.gear.includes('door')) loud *= 0.67
  if (n.occasion === 'rain') loud *= 0.7
  n.noise = clamp(n.noise + (loud - n.noise) * 0.25)
  // Before closing time she only minds when it is really loud.
  const late = Math.max(0, (n.t - SPERRSTUND) / 1000)
  n.heat = clamp(n.heat + (late ? 0.25 + (n.noise / 100) * (1.2 + late * 0.09) : n.noise > 65 ? (n.noise - 65) * 0.025 : -0.25) * (n.watched ? 1.9 : 1) * n.nerves)
  if (n.heat >= 100) shut(b, rng, 'police')
  else if (n.t >= HARD_END) shut(b, rng, 'calls')
}

function sit(n: Night, g: Guest, seat: number, rng: Rng) {
  g.seat = seat
  g.next = n.t + 1200 + rng() * 2500
  if (g.who === 'gerda') feel(g, seat === 0 ? 14 : -10)
  else if (seat === 0 && n.guests.some((x) => x.who === 'gerda' && x.seat > 0)) note(n, 'say', 'Gerda gives you a look', g)
}

/** Returns false if it doesn't apply (any more). `tomorrow` is what gossip can give away. */
export function act(b: Bar, i: NightIntent, stools: number, rng: Rng, tomorrow: { occasion: Occasion; maybe: [Occasion, Occasion] } | null): boolean {
  const n = b.night
  if (!n || n.closed) return false
  if (i.type === 'close') {
    if (n.t < LAST_FROM) return false
    shut(b, rng, 'calls')
    return true
  }
  if (i.type === 'fight') {
    const f = n.fight
    if (!f) return false
    const [x, y] = [f.a, f.b].map((id) => n.guests.find((g) => g.id === id)!)
    const settle = () => {
      n.fight = null
      for (const g of [x, y]) later(n, g, rng)
    }
    if (i.how === 'calm') {
      if (rng() < 0.3 + (x.mood + y.mood) / 400 + (sitting(n).some((g) => g.who === 'alois') ? 0.3 : 0)) {
        note(n, 'good', '“Enough. Sit down.” They sit down.')
        settle()
      } else {
        f.until = Math.min(f.until - 3500, n.t + 6000)
        note(n, 'bad', '“You stay out of this!”')
      }
    } else if (i.how === 'shot') {
      if (b.stock.schnaps < 2) return false
      b.stock.schnaps -= 2
      for (const g of [x, y]) (g.pegel = clamp(g.pegel + 10)), feel(g, 12)
      note(n, 'good', 'Two Obstler on the house. Friends for life.')
      settle()
    } else if (i.how === 'out') {
      note(n, 'say', '{name} is out, and the bill never got paid.', null, { name: person(x.who).name })
      like(b, x.who, -8)
      n.sum.angry++
      feel(y, 5)
      settle()
      drop(n, x)
    } else return false
    return true
  }
  const g = n.guests.find((g) => g.id === i.g)
  if (!g) return false
  const p = person(g.who)
  if (i.type === 'seat') {
    if (g.seat >= 0 || !Number.isInteger(i.seat) || i.seat < 0 || i.seat >= stools || at(n, i.seat)) return false
    feel(g, 4)
    sit(n, g, i.seat, rng)
    return true
  }
  if (g.seat < 0) {
    if (i.type !== 'home') return false
    // Turned away at the door.
    like(b, g.who, -5)
    drop(n, g)
    return true
  }
  if (n.fight && (n.fight.a === g.id || n.fight.b === g.id)) return false
  if (i.type === 'home') {
    leave(b, g, rng, 'sent')
    return true
  }
  if (g.asleep) return false
  const w = g.want
  if (i.type === 'serve') {
    const { item } = i, asked = w?.kind === 'item' ? w.item : null
    if (item === 'wasser') {
      if (!asked && g.pegel < MERRY) return false
      g.pegel = clamp(g.pegel + KICK.wasser)
      feel(g, g.pegel > 60 ? -4 : -9)
      note(n, 'say', g.pegel > 60 ? '“Water? … Maybe you’re right.”' : '“Do I look like a flower?”', g)
    } else {
      if (!GOODS.includes(item) || !asked || b.stock[item] < 1) return false
      b.stock[item]--
      g.tab += drinkPrice(item, n.t)
      g.pegel = clamp(g.pegel + KICK[item] * (KICK[item] > 0 ? p.tender : 1))
      if (item === asked) feel(g, 11)
      else feel(g, item === 'leberkas' ? 2 : -10)
      if (item !== asked) note(n, 'say', item === 'leberkas' ? '“Well. If it’s warm.”' : '“That’s not what I said, but fine.”', g)
    }
    g.want = null
    later(n, g, rng)
    return true
  }
  if (i.type !== 'answer' || typeof i.yes !== 'boolean' || !w || w.kind === 'item') return false
  g.want = null
  later(n, g, rng)
  if (w.kind === 'talk') {
    // `yes` = the answer that stands first.
    const fits = i.yes !== w.flip
    feel(g, fits ? 18 : -12)
    if (fits && tomorrow && (!b.heard || g.who === 'rosi') && rng() < (g.who === 'rosi' ? 1 : 0.5)) {
      // Drunk people mix things up. Rosi never does.
      const wrong = g.who !== 'rosi' && g.pegel > 60 && rng() < 0.5
      const o = wrong ? tomorrow.maybe.find((m) => m !== tomorrow.occasion)! : tomorrow.occasion
      b.heard = { who: g.who, occasion: o }
      note(n, 'good', '{name} knows something about tomorrow', g, { name: p.name })
    } else note(n, fits ? 'good' : 'say', fits ? '“You understand me.”' : '“Hmpf.”', g)
  } else if (w.kind === 'tab') {
    if (i.yes) {
      b.debts[g.who] = (b.debts[g.who] ?? 0) + g.tab
      n.sum.owed += g.tab
      note(n, 'say', '{n} € on the Deckel', g, { n: g.tab })
      g.tab = 0
      feel(g, 14)
      like(b, g.who, 4)
    } else {
      b.money += g.tab
      n.sum.taken += g.tab
      note(n, 'money', '{name} pays {n} €, coin by coin', g, { name: p.name, n: g.tab })
      g.tab = 0
      feel(g, -14)
    }
  } else if (i.yes) {
    const all = sitting(n).filter((x) => !x.asleep && b.stock.helles > 0)
    for (const x of all) {
      if (b.stock.helles < 1) break
      b.stock.helles--
      g.tab += SHOP.helles.price
      const dry = person(x.who).drinks[0] === 'spezi'
      x.pegel = clamp(x.pegel + (dry ? 0 : KICK.helles * person(x.who).tender))
      feel(x, 16)
    }
    note(n, 'good', 'A round on {name}!', g, { name: p.name })
  } else feel(g, -8)
  return true
}
