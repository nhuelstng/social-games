import { listOf, t } from '../../lang'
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

export const pileText = (g: Goods) => listOf(GOODS.filter((k) => g[k]).map((k) => `${g[k]} ${t(GOOD_NAME[k])}`), t('nothing'))
export const who = (tb: TableView, i: number) => (i === tb.me ? t('You') : tb.seats[i].name)

export function tell(tb: TableView, n: News): string {
  const me = n.seat === tb.me, who = tb.seats[n.seat].name, to = n.to === undefined ? '' : tb.seats[n.to].name, us = n.to === tb.me
  switch (n.k) {
    case 'roll': {
      if (n.n === 7) return t(me ? 'You rolled a 7. Kneißl is about!' : '{who} rolled a 7. Kneißl is about!', { who })
      const mine = tb.me !== null && n.got ? n.got[tb.me] : null
      const rolled = t(me ? 'You rolled {n}.##dice' : '{who} rolled {n}.##dice', { who, n: n.n! })
      return mine ? `${rolled} ${total(mine) ? t('You get {goods}.', { goods: pileText(mine) }) : t('Nothing for you, but a Brotzeit.')}` : rolled
    }
    case 'farm': return t(me ? 'You have a new farm.' : '{who} has a new farm.', { who })
    case 'market': return t(me ? 'You have a market town now.' : '{who} has a market town now.', { who })
    case 'road': return t(me ? 'You built a road.' : '{who} built a road.', { who })
    case 'buy': return t(me ? 'You bought a card.' : '{who} bought a card.', { who })
    case 'card': {
      const played = t(me ? 'You played “{card}”.' : '{who} played “{card}”.', { who, card: t(CARD[n.card!].name) })
      return n.card === 'tithe' ? `${played} ${t('That makes {goods}.', { goods: `${n.n} ${t(GOOD_NAME[n.good!])}` })}` : played
    }
    case 'robber': return t(me ? 'You sent Kneißl somewhere else.' : '{who} sent Kneißl somewhere else.', { who })
    case 'steal': {
      const thing = n.good ? `1 ${t(GOOD_NAME[n.good])}` : t('something')
      return t(me ? 'You took {thing} from {to}.' : us ? '{who} took {thing} from you.' : '{who} took {thing} from {to}.', { who, to, thing })
    }
    case 'drop': return t(me ? 'You lost {n} goods to Kneißl.' : '{who} lost {n} goods to Kneißl.', { who, n: n.n! })
    case 'deal': return t(me ? 'You gave {to} {give} for {want}.' : us ? '{who} gave you {give} for {want}.' : '{who} gave {to} {give} for {want}.', { who, to, give: pileText(n.give!), want: pileText(n.want!) })
    case 'bank': return t(me ? 'You swapped {give} for {want}.' : '{who} swapped {give} for {want}.', { who, give: pileText(n.give!), want: pileText(n.want!) })
    case 'snack': return t(me ? 'You swapped three Brotzeiten for {thing}.' : '{who} swapped three Brotzeiten for {thing}.', { who, thing: `1 ${t(GOOD_NAME[n.good!])}` })
    case 'title': return n.title === 'road'
      ? t(me ? 'You have the longest road. 2 points!' : '{who} has the longest road. 2 points!', { who })
      : t(me ? 'The Maibaum now stands with you. 2 points!' : 'The Maibaum now stands with {who}. 2 points!', { who })
    default: return t(me ? 'You have won.' : '{who} has won.', { who })
  }
}
