// The day: what can be bought, put on the board outside, or done to the neighbours,
// and in the evening: who goes where.
import { shuffle } from '../party/party'
import { isRegular, person, REGULARS, STRANGERS } from './people'
import { GOODS, type Bar, type Gear, type Good, type Lure, type Night, type Occasion, type Plan, type Sum, type Trick } from './types'

export const SHOP: Record<Good, { name: string; pack: string; n: number; cost: number; price: number }> = {
  helles: { name: 'Helles', pack: 'crate', n: 12, cost: 16, price: 4 },
  weiss: { name: 'Weißbier', pack: 'crate', n: 8, cost: 13, price: 5 },
  schnaps: { name: 'Obstler', pack: 'bottle', n: 8, cost: 10, price: 4 },
  spezi: { name: 'Spezi', pack: 'crate', n: 8, cost: 7, price: 3 },
  leberkas: { name: 'Leberkas', pack: 'loaf', n: 6, cost: 10, price: 5 },
}
export const MAX_PACKS = 4
export const GEARS: Record<Gear, { name: string; cost: number; what: string }> = {
  jukebox: { name: 'Jukebox', cost: 90, what: 'Moods sink much slower. A little louder.' },
  slot: { name: 'Slot machine', cost: 80, what: 'Merry guests feed it with coins. Done feeds it anyway.' },
  tv: { name: 'Old TV', cost: 60, what: 'On football nights everybody wants to be here.' },
  door: { name: 'Padded door', cost: 70, what: 'The neighbour hears a third less.' },
  sign: { name: 'Neon sign', cost: 75, what: 'Two more strangers find in every night.' },
}
export const LURE: Record<Lure, { name: string; cost: number; what: string }> = {
  none: { name: 'Nothing special', cost: 0, what: 'Whoever comes, comes.' },
  cards: { name: 'Schafkopf night', cost: 5, what: 'Draws card players: Sepp, Girgl, Rosi, Kare, Done, Father Alois.' },
  music: { name: 'Zither and song', cost: 15, what: 'Draws Luggi, Franzi, Hans-Jürgen and Zenz. Louder.' },
  roast: { name: 'Roast pork', cost: 20, what: 'Draws Gerda, Rosi, Dr. Huber, Hans-Jürgen, Zenz, Father Alois. They arrive with something in their stomachs.' },
  free: { name: 'Free beer till seven', cost: 25, what: 'Three more guests, already in good spirits. Girgl, Done and Franzi won’t miss it.' },
}
export const TRICK: Record<Trick, { name: string; cost: number; what: string }> = {
  rumour: { name: 'Spread a rumour', cost: 12, what: '“They water down the beer there.” Fewer guests for them tonight.' },
  report: { name: 'Tip off the neighbour', cost: 10, what: 'Tonight she stands at the window with the phone in her hand.' },
  send: { name: 'Send Kare over', cost: 8, what: 'He goes there tonight, and he has had a few already.' },
}
export const OCCASION: Record<Occasion, { name: string; what: string }> = {
  quiet: { name: 'An ordinary evening', what: 'Nothing special. That’s what they come for.' },
  football: { name: 'Football night', what: 'Whoever has a TV has a full house. Helles!' },
  heat: { name: 'Heatwave', what: 'Everybody wants Weißbier and Spezi, and quickly.' },
  payday: { name: 'Payday', what: 'Old Deckel get paid, and the tips are good.' },
  funeral: { name: 'After the funeral', what: 'They come early and hungry, and need an Obstler.' },
  rain: { name: 'Pouring rain', what: 'Strangers come in to dry. The neighbour hears nothing but rain.' },
  fete: { name: 'Village fête', what: 'Fewer guests, and they’ve all had something already.' },
}
/** "wants a Helles": other languages need an article. */
export const wanted = (g: Good) => `${SHOP[g].name}##wanted`
export const OCCASIONS = Object.keys(OCCASION) as Occasion[]

export const RENT = 35
/** The brewery lends this much, so nobody is ever out of the game. */
export const CREDIT = 40

export const freshPlan = (): Plan => ({ buy: { helles: 0, weiss: 0, schnaps: 0, spezi: 0, leberkas: 0 }, gear: null, lure: 'none', trick: null, ready: [] })
export const planCost = (p: Plan) =>
  GOODS.reduce((a, g) => a + p.buy[g] * SHOP[g].cost, 0) + (p.gear ? GEARS[p.gear].cost : 0) + LURE[p.lure].cost + (p.trick ? TRICK[p.trick.kind].cost : 0)
export const affordable = (b: Bar, p: Plan) => planCost(p) <= Math.max(0, b.money + CREDIT)

export const emptySum = (): Sum => ({ taken: 0, tips: 0, lost: 0, owed: 0, back: 0, guests: 0, happy: 0, angry: 0 })

/** Two things it might be tonight, and which one it is. */
export function drawOccasion(rng: () => number, not?: Occasion): { occasion: Occasion; maybe: [Occasion, Occasion] } {
  const [a, b] = shuffle(OCCASIONS.filter((o) => o !== not), rng)
  return { occasion: rng() < 0.5 ? a : b, maybe: [a, b] }
}

/** How much a regular feels like going to this place tonight. */
export function pull(b: Bar, who: string, occasion: Occasion, rumour: boolean): number {
  const p = person(who)
  return (b.loyal[who] ?? 0) + (p.lures.includes(b.plan.lure) ? 32 : 0) + (b.plan.lure === 'free' ? 10 : 0) +
    (occasion === 'football' && b.gear.includes('tv') ? 40 : 0) + (who === 'done' && b.gear.includes('slot') ? 25 : 0) +
    (b.gear.includes('jukebox') ? 6 : 0) - (rumour ? 28 : 0) - Math.min(15, (b.debts[who] ?? 0) / 3)
}

/** Opens every door of the street: pays the plans, sorts out who sits where tonight. */
export function openUp(bars: Bar[], occasion: Occasion, stools: number, rng: () => number, nightLength: number): Bar[] {
  const aimed = (kind: Trick, id: number) => bars.filter((b) => b.plan.trick?.kind === kind && b.plan.trick.target === id)
  const open = bars.map((b) => ({
    ...b,
    money: b.money - planCost(b.plan) - RENT,
    stock: Object.fromEntries(GOODS.map((g) => [g, b.stock[g] + b.plan.buy[g] * SHOP[g].n])) as Bar['stock'],
    gear: b.plan.gear && !b.gear.includes(b.plan.gear) ? [...b.gear, b.plan.gear] : b.gear,
  }))
  // Room for everybody who might come; a bit more than there are stools, so somebody has to go home.
  const room = Math.round(stools * 1.6) + (occasion === 'fete' ? -2 : 0)
  const lists = open.map(() => [] as string[])
  const sent = open.findIndex((b) => aimed('send', b.id).length)
  for (const p of shuffle(REGULARS, rng)) {
    // Now and then somebody stays at home.
    if (rng() < (occasion === 'fete' ? 0.3 : 0.1) && p.id !== 'kare') continue
    let best = -1, top = -Infinity
    open.forEach((b, i) => {
      if (lists[i].length >= room) return
      const v = pull(b, p.id, occasion, aimed('rumour', b.id).length > 0) + rng() * 40 - lists[i].length * 3
      if (v > top) (top = v), (best = i)
    })
    if (p.id === 'kare' && sent >= 0) best = sent
    if (best >= 0) lists[best].push(p.id)
  }
  return open.map((b, i) => {
    const lured = b.plan.lure === 'free' ? 3 : 0, rumour = aimed('rumour', b.id).length > 0
    const strangers = Math.max(1, Math.round(stools * 1.35) - lists[i].length) + lured + (b.gear.includes('sign') ? 2 : 0) +
      (occasion === 'rain' ? 2 : 0) + (occasion === 'fete' ? -1 : 0) - (rumour ? 2 : 0)
    const passing = shuffle(STRANGERS, rng)
    const who = shuffle([...lists[i], ...Array.from({ length: Math.max(0, strangers) }, (_, k) => passing[k % passing.length].id)], rng)
    // The first ones wait at the door, the last ones come when the night is two thirds over.
    const span = nightLength * (occasion === 'funeral' ? 0.4 : 0.62), early = Math.ceil(stools / 2)
    const queue = who.map((w, k) => ({ who: w, at: Math.round(k < early ? 500 + k * 1800 : 9000 + ((k - early) / Math.max(1, who.length - early)) * span + rng() * 2500) })).sort((x, y) => x.at - y.at)
    const night: Night = {
      t: 0, occasion, guests: [], queue, noise: 0, heat: 0, fight: null, closed: null, watched: aimed('report', b.id).length > 0, nerves: 0.75 + rng() * 0.8, sent: aimed('send', b.id).length > 0, notes: [], n: 1, sum: emptySum(),
    }
    return { ...b, night, heard: null }
  })
}

/** Where somebody is at home: the place they like best, if they like it at all. */
export function homeOf(bars: Bar[], who: string): number | null {
  const top = [...bars].sort((a, b) => (b.loyal[who] ?? 0) - (a.loyal[who] ?? 0))
  const v = top[0]?.loyal[who] ?? 0
  return v >= 50 && (top.length < 2 || v > (top[1].loyal[who] ?? 0)) ? top[0].id : null
}
export const regularsOf = (bars: Bar[], id: number) => REGULARS.filter((p) => homeOf(bars, p.id) === id).map((p) => p.id)
export { isRegular }
