// What the screens say about the table: who did what, and what a move would do.
import { card, drops, ROWS, type Row, VEREIN } from '../../game/gwand/cards'
import { type TableView, WIRT } from '../../game/gwand/game'
import { type Duel, type Happening, type Move, move, other, type Seat, total } from '../../game/gwand/rules'
import type { PartyView } from '../../game/party/party'
import { nameOf } from '../party/kit'

export const whoIs = (v: PartyView, id: string | null) => (id === null ? WIRT : nameOf(v, id))
export const nameAt = (v: PartyView, t: TableView, s: Seat) => whoIs(v, t.who[s])

const names = (ids: string[]) => {
  const n = new Map<string, number>()
  for (const c of ids) n.set(c, (n.get(c) ?? 0) + 1)
  const list = [...n].map(([c, k]) => (k > 1 ? `${k} × ${card(c).name}` : card(c).name))
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : (list[0] ?? '')
}
const the = (r: Row) => `${['at', 'on', 'with'][r]} the ${ROWS[r]}`
const at = (r: Row, whose: string) => `${['at', 'on', 'with'][r]} ${whose} ${ROWS[r]}`

/** "Mara plays Preiß" and what came of it. */
export function tell(v: PartyView, t: TableView, h: Happening): { head: string; more: string } {
  const you = t.seat === h.by
  const who = you ? 'You' : nameAt(v, t, h.by)
  const s = you ? '' : 's'
  const whose = (seat: Seat) => (seat === t.seat ? 'your' : seat === h.by ? 'their own' : `${nameAt(v, t, seat)}'s`)
  const verb = (word: string) => `${who} ${word}${s}`
  if (h.what === 'pass') return { head: you ? 'You pass' : `${who} passes`, more: 'Done for this round.' }
  const more: string[] = []
  const hit = drops(t.sides.map((x) => x.verein))
  const c = h.c ? card(h.c) : null
  if (h.what === 'leader') {
    const { leader } = VEREIN[t.sides[h.by].verein]
    if (h.row !== undefined) more.push(`Ein Prosit ${at(h.row, whose(h.by))}: the row counts double.`)
    if (h.other) more.push(`${card(h.other.c).name} is back in ${you ? 'your' : 'their'} hand.`)
    if (c) more.push(c.kind === 'clear' ? 'The sky is clear again.' : `${c.name}: everybody ${the(c.rows[0])} ${hit}.`)
    if (h.drew !== undefined) more.push(`${verb('draw')} a card.`)
    return { head: `${verb('call')} ${leader.name}`, more: more.join(' ') }
  }
  if (!c) return { head: '', more: '' }
  if (c.kind === 'guest') {
    if (c.ability === 'spy') more.push(`Sits down ${at(h.row!, whose(h.side!))}.`)
    if (h.other) more.push(`Brings back ${card(h.other.c).name}.`)
    if (h.along) more.push(`Brings ${h.along} more along.`)
    if (h.drew !== undefined) more.push(`${verb('draw')} ${h.drew === 1 ? 'one card' : `${h.drew} cards`}.`)
    if (h.hit?.length) more.push(`Sends ${names(h.hit.map((x) => x.c))} home.`)
    if (!more.length) more.push(`Sits down ${the(h.row!)}.`)
  } else if (c.kind === 'weather') more.push(`Everybody ${the(c.rows[0])} ${hit}.`)
  else if (c.kind === 'clear') more.push('The bad weather is over.')
  else if (c.kind === 'prosit') more.push(`${whose(h.by) === 'your' ? 'Your' : whose(h.by) === 'their own' ? 'Their' : whose(h.by)} ${ROWS[h.row!]} counts double.`)
  else if (c.kind === 'watschn') more.push(h.hit?.length ? `Sends ${names(h.hit.map((x) => x.c))} home.` : 'Hits nobody.')
  else if (h.other) more.push(c.kind === 'roast' ? `${card(h.other.c).name} is worth only 1 now.` : `${card(h.other.c).name} is back in ${you ? 'your' : 'their'} hand.`)
  return { head: `${verb('play')} ${c.name}`, more: more.join(' ') }
}

/**
 * Tries a move on a copy of the table. The decks are unknown here, so a
 * procession may turn out bigger (`more`).
 */
export function preview(t: TableView, m: Move): { mine: number; theirs: number; gone: string[]; more: boolean } | null {
  const me = t.seat
  if (me === null) return null
  const d = {
    ...t,
    turn: me,
    sides: t.sides.map((s, i) => ({ ...s, deck: [], hand: i === me ? t.hand : [{ k: 0, c: 'himmel' }], passed: false })),
  } as unknown as Duel
  // Someone whose hand is empty afterwards would pass by themselves, and the round would be counted.
  const x = move(d, me, m, { now: 0, rng: () => 0 })
  if (x === d) return null
  const diff = (s: Seat) => total(x.sides[s], x.weather) - total(d.sides[s], d.weather)
  const c = m.type === 'play' ? t.hand.find((h) => h.k === m.k) : undefined
  return {
    mine: diff(me),
    theirs: diff(other(me)),
    gone: (x.log.at(-1)?.hit ?? []).map((h) => h.c),
    more: !!c && card(c.c).ability === 'muster' && t.sides[me].deckLeft > 0,
  }
}
export { names as listNames }
