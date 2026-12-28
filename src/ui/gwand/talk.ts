// What the screens say about the table: who did what, and what a move would do.
import { card, type CardDef, doing, drops, ROWS, type Row, THE, VEREIN, type VereinId } from '../../game/gwand/cards'
import { type TableView, WIRT } from '../../game/gwand/game'
import { type Duel, type Happening, type Move, move, other, type Seat, total } from '../../game/gwand/rules'
import type { PartyView } from '../../game/party/party'
import { listOf, t } from '../../lang'
import { nameOf } from '../party/kit'

export const whoIs = (v: PartyView, id: string | null) => (id === null ? t(WIRT) : nameOf(v, id))
export const nameAt = (v: PartyView, x: TableView, s: Seat) => whoIs(v, x.who[s])

/** "2 × Tubist and Der Kini" */
const names = (ids: string[]) => {
  const n = new Map<string, number>()
  for (const c of ids) n.set(c, (n.get(c) ?? 0) + 1)
  return listOf([...n].map(([c, k]) => (k > 1 ? `${k} × ${t(card(c).name)}` : t(card(c).name))))
}
/** Whose row it is, by row. */
export const YOUR = ['at your Stammtisch', 'on your Tanzboden', 'with your Musi']
export const OWN = ['at their own Stammtisch', 'on their own Tanzboden', 'with their own Musi']
export const SOMEBODYS = ["at {name}'s Stammtisch", "on {name}'s Tanzboden", "with {name}'s Musi"]

export const opens = (v: PartyView, x: TableView) => (x.seat === x.first ? t('You open.') : t('{name} opens.', { name: nameAt(v, x, x.first) }))
/** "The Mayor" on a button. */
export const titleOf = (id: VereinId) => VEREIN[id].leader.name.replace('The ', '')

/** What a card does, in the language of this phone. */
export const does = (c: CardDef, at?: readonly VereinId[]) => doing(c, at, t)

/** "Mara plays Preiß" and what came of it. */
export function tell(v: PartyView, x: TableView, h: Happening): { head: string; more: string } {
  const you = x.seat === h.by, name = nameAt(v, x, h.by)
  const place = (r: Row, seat: Seat) => (seat === x.seat ? t(YOUR[r]) : seat === h.by ? t(OWN[r]) : t(SOMEBODYS[r], { name: nameAt(v, x, seat) }))
  if (h.what === 'pass') return { head: you ? t('You pass') : t('{name} passes', { name }), more: t('Done for this round.') }
  const more: string[] = []
  const c = h.c ? card(h.c) : null
  const back = () => more.push(t(you ? '{card} is back in your hand.' : '{card} is back in their hand.', { card: t(card(h.other!.c).name) }))
  const everybody = (r: Row) => ({ place: t(THE[r]), drops: t(drops(x.sides.map((s) => s.verein))) })
  if (h.what === 'leader') {
    const leader = t(VEREIN[x.sides[h.by].verein].leader.name)
    if (h.row !== undefined) more.push(t('Ein Prosit {place}: the row counts double.', { place: place(h.row, h.by) }))
    if (h.other) back()
    if (c) more.push(c.kind === 'clear' ? t('The sky is clear again.') : t('{card}: everybody {place} {drops}.', { card: t(c.name), ...everybody(c.rows[0]) }))
    if (h.drew !== undefined) more.push(you ? t('You draw a card.') : t('{name} draws a card.', { name }))
    return { head: you ? t('You call {leader}', { leader }) : t('{name} calls {leader}', { name, leader }), more: more.join(' ') }
  }
  if (!c) return { head: '', more: '' }
  const home = () => t('Sends {names} home.', { names: names(h.hit!.map((x) => x.c)) })
  if (c.kind === 'guest') {
    if (c.ability === 'spy') more.push(t('Sits down {place}.', { place: place(h.row!, h.side!) }))
    if (h.other) more.push(t('Brings back {card}.', { card: t(card(h.other.c).name) }))
    if (h.along) more.push(t('Brings {n} more along.', { n: h.along }))
    if (h.drew !== undefined)
      more.push(you ? t(h.drew === 1 ? 'You draw one card.' : 'You draw {n} cards.', { n: h.drew }) : t(h.drew === 1 ? '{name} draws one card.' : '{name} draws {n} cards.', { name, n: h.drew }))
    if (h.hit?.length) more.push(home())
    if (!more.length) more.push(t('Sits down {place}.', { place: t(THE[h.row!]) }))
  } else if (c.kind === 'weather') more.push(t('Everybody {place} {drops}.', everybody(c.rows[0])))
  else if (c.kind === 'clear') more.push(t('The bad weather is over.'))
  else if (c.kind === 'prosit') more.push(t(you ? 'Your {row} counts double.' : 'Their {row} counts double.', { row: t(ROWS[h.row!]) }))
  else if (c.kind === 'watschn') more.push(h.hit?.length ? home() : t('Hits nobody.'))
  else if (h.other && c.kind === 'roast') more.push(t('{card} is worth only 1 now.', { card: t(card(h.other.c).name) }))
  else if (h.other) back()
  return { head: you ? t('You play {card}', { card: t(c.name) }) : t('{name} plays {card}', { name, card: t(c.name) }), more: more.join(' ') }
}

/**
 * Tries a move on a copy of the table. The decks are unknown here, so a
 * procession may turn out bigger (`more`).
 */
export function preview(x: TableView, m: Move): { mine: number; theirs: number; gone: string[]; more: boolean } | null {
  const me = x.seat
  if (me === null) return null
  const d = {
    ...x,
    turn: me,
    sides: x.sides.map((s, i) => ({ ...s, deck: [], hand: i === me ? x.hand : [{ k: 0, c: 'himmel' }], passed: false })),
  } as unknown as Duel
  // Someone whose hand is empty afterwards would pass by themselves, and the round would be counted.
  const after = move(d, me, m, { now: 0, rng: () => 0 })
  if (after === d) return null
  const diff = (s: Seat) => total(after.sides[s], after.weather) - total(d.sides[s], d.weather)
  const c = m.type === 'play' ? x.hand.find((h) => h.k === m.k) : undefined
  return {
    mine: diff(me),
    theirs: diff(other(me)),
    gone: (after.log.at(-1)?.hit ?? []).map((h) => h.c),
    more: !!c && card(c.c).ability === 'muster' && x.sides[me].deckLeft > 0,
  }
}
export { names as listNames }
