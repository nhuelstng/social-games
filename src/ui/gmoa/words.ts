import { GOODS, type Goods, total } from '../../game/gmoa/board'
import type { TableView } from '../../game/gmoa/game'
import type { Card, News } from '../../game/gmoa/rules'
import { GOOD_NAME } from './art'

export const CARD: Record<Card, { name: string; text: string }> = {
  lads: { name: 'The lads', text: 'They chase Kneißl to a place you choose, and you take one good from somebody there. Whoever has sent them out most often, at least three times, gets the Maibaum.' },
  hands: { name: 'Everybody lends a hand', text: 'Build two roads for free.' },
  harvest: { name: 'Good harvest', text: 'Take any two goods.' },
  tithe: { name: 'Tithe', text: 'Name a good. Everybody hands you all they have of it.' },
  chapel: { name: 'Chapel', text: 'One point. The others only find out at the end.' },
}

export const pileText = (g: Goods) => GOODS.filter((k) => g[k]).map((k) => `${g[k]} ${GOOD_NAME[k]}`).join(' and ') || 'nothing'
export const who = (t: TableView, i: number) => (i === t.me ? 'You' : t.seats[i].name)
const whom = (t: TableView, i: number) => (i === t.me ? 'you' : t.seats[i].name)
/** "You have", "Mara has". */
const verb = (t: TableView, i: number, one: string, other: string) => `${who(t, i)} ${i === t.me ? one : other}`

export function tell(t: TableView, n: News): string {
  const s = n.seat
  switch (n.k) {
    case 'roll': {
      if (n.n === 7) return `${who(t, s)} rolled a 7. Kneißl is about!`
      const mine = t.me !== null && n.got ? n.got[t.me] : null
      return `${who(t, s)} rolled ${n.n}.${mine ? (total(mine) ? ` You get ${pileText(mine)}.` : ' Nothing for you, but a Brotzeit.') : ''}`
    }
    case 'farm': return `${verb(t, s, 'have', 'has')} a new farm.`
    case 'market': return `${verb(t, s, 'have', 'has')} a market town now.`
    case 'road': return `${who(t, s)} built a road.`
    case 'buy': return `${who(t, s)} bought a card.`
    case 'card': return `${who(t, s)} played “${CARD[n.card!].name}”.${n.card === 'tithe' ? ` That makes ${n.n} ${GOOD_NAME[n.good!]}.` : ''}`
    case 'robber': return `${who(t, s)} sent Kneißl somewhere else.`
    case 'steal': return `${who(t, s)} took ${n.good ? `1 ${GOOD_NAME[n.good]}` : 'something'} from ${whom(t, n.to!)}.`
    case 'drop': return `${who(t, s)} lost ${n.n} goods to Kneißl.`
    case 'deal': return `${who(t, s)} gave ${whom(t, n.to!)} ${pileText(n.give!)} for ${pileText(n.want!)}.`
    case 'bank': return `${who(t, s)} swapped ${pileText(n.give!)} for ${pileText(n.want!)}.`
    case 'snack': return `${who(t, s)} swapped three Brotzeiten for 1 ${GOOD_NAME[n.good!]}.`
    case 'title': return n.title === 'road' ? `${verb(t, s, 'have', 'has')} the longest road. 2 points!` : `The Maibaum now stands with ${whom(t, s)}. 2 points!`
    default: return `${verb(t, s, 'have', 'has')} won.`
  }
}
