import { listOf, t } from '../../lang'
import { GOODS, type Goods, type Sign, total } from '../../game/gmoa/board'
import type { TableView } from '../../game/gmoa/game'
import type { Extra, Favour, Honour, Law } from '../../game/gmoa/laws'
import type { House, News } from '../../game/gmoa/rules'
import { GOOD_NAME, SIGN_NAME } from './art'

export const FAVOUR: Record<Favour, { name: string; text: string }> = {
  kneissl: { name: 'A word with Kneißl', text: 'He goes to any field you like, and what he takes there is for you.' },
  help: { name: 'Many hands', text: 'The neighbours chip in: in this turn up to two goods may be missing when you build.' },
  frog: { name: 'The weather frog', text: 'Choose a weather. Your fields bear once more, and only yours.' },
  trader: { name: 'The horse trader', text: 'In this turn the market swaps three times one for one.' },
  kirta: { name: 'Kirta', text: 'A Brotzeit for everybody, and four for you.' },
  collect: { name: 'Passing the hat', text: 'Everybody with at least as many points as you gives you one good, of what they have most of.' },
  path: { name: 'The shortcut', text: 'Build a road for free.' },
}
export const HOUSE: Record<House, { name: string; text: string }> = {
  stadl: { name: 'Barn', text: '+1 point. The fields around it bear twice as much, and three more goods keep over the winter.' },
  wirt: { name: 'Tavern', text: '+1 point. A Brotzeit with every page, whoever tears it off, and one more vote at the council.' },
  kapelle: { name: 'Chapel', text: '+2 points. Kneißl respects it: he takes nothing there, and the farm harvests while he hides next to it.' },
}
export const LAW: Record<Law, { name: string; text: string }> = {
  alm: { name: 'Everybody up to the Alm', text: 'Fields with cheese bear one more.' },
  brew: { name: 'Right to brew', text: 'Fields with hops bear one more.' },
  forest: { name: 'Free firewood', text: 'Fields with wood bear one more.' },
  roads: { name: 'Gravel will do', text: 'Roads need no salt.' },
  market: { name: 'Free market', text: 'The market takes two of a kind for one of anything.' },
  america: { name: 'Kneißl sails to America', text: 'He is away for the year: he takes nothing and blocks nothing.' },
  snacks: { name: 'Bigger Brotzeiten', text: 'Two Brotzeiten are enough for any one good.' },
  farms: { name: 'Come and settle', text: 'Farms cost one cheese less.' },
  poor: { name: 'The poor box', text: 'With every page, whoever has the fewest points gets a Brotzeit.' },
  sunday: { name: 'Sunday, all year', text: 'The market is closed. Only the traders at the passes still swap.' },
  barns: { name: 'Everybody gets a cellar', text: 'Three more goods keep over the next winter.' },
  favours: { name: 'One hand washes the other', text: 'Favours need no cheese.' },
  chapels: { name: 'The bishop is coming', text: 'Chapels cost one cheese less.' },
  taverns: { name: 'No closing time', text: 'Taverns give two Brotzeiten with every page.' },
}
export const HONOUR: Record<Honour, { name: string; text: string }> = {
  road: { name: 'The mail coach', text: 'Longest road in one piece, from 5.' },
  maibaum: { name: 'The Maibaum', text: 'Most favours called in, from 3. With so many friends the pole goes up by itself.' },
  deals: { name: 'The Stammtisch', text: 'Most deals with neighbours, from 3.' },
  alm: { name: 'The Alm crown', text: 'Farms at the most different cheese fields, from 3.' },
  brew: { name: 'Master brewer', text: 'Farms at the most different hop fields, from 3.' },
  fire: { name: 'Fire brigade', text: 'Most barns, taverns and chapels, from 3.' },
  speech: { name: 'The big speech', text: 'Most Brotzeiten handed round at the council, from 4.' },
  victim: { name: 'Kneißl’s favourite', text: 'Robbed most often, from 3 times. At least there’s a song about it.' },
  weather: { name: 'Weatherproof', text: 'First with farms in every weather there is.' },
  passes: { name: 'Friend of the traders', text: 'Farms at the most passes, from 2.' },
}
export const EXTRA: Record<Exclude<Extra, null>, string> = {
  kneissl: 'Kneißl is about',
  market: 'Market day: 2 for 1',
  snack: 'Two Brotzeiten for you',
  kirta: 'Kirta: a Brotzeit for all',
}
/** What farmers say. As true as all of them. */
export const SAYING: Record<Sign, readonly [string, string, string]> = {
  sun: ['When the sun shines on the dung, summer songs are being sung.', 'Blue at breakfast, that we know: noon is hot. I told you so.', 'Hens that nap beside the wall say: no rain today at all.'],
  rain: ['If the rooster crows in rain, he gets wet, and crows again.', 'Rain in May and boots that leak: soggy socks for half a week.', 'When it rains on hay and hat, you got up late. And that was that.'],
  wind: ['Wind that takes your washing down dresses half the next-door town.', 'If the scarecrow starts to run, catch him quick, you’ve only one.', 'Hold your hat and hold your hen: what flies off won’t come again.'],
  fog: ['Fog so thick you lose the cow? She knows the way home anyhow.', 'Fog that settles on the lake stays for coffee, stays for cake.', 'Greet politely in the grey: it was a post you met today.'],
  storm: ['Thunder grumbling like the cook: there’ll be soup, so go and look.', 'Thunder over roof and yard: now the dog is not on guard.', 'Lightning in the evening sky: fetch the washing while it’s dry.'],
  frost: ['Frost that comes as late as May: the Ice Saints are here to stay.', 'Ice upon the trough today? Cows take tea then, so they say.', 'If your moustache starts to freeze, don’t blame summer. Shut up, please.'],
}

export const pileText = (g: Goods) => listOf(GOODS.filter((k) => g[k]).map((k) => `${g[k]} ${t(GOOD_NAME[k])}`), t('nothing'))
export const who = (tb: TableView, i: number) => (i === tb.me ? t('You') : tb.seats[i].name)

export function tell(tb: TableView, n: News): string {
  const me = n.seat === tb.me, who = tb.seats[n.seat].name, to = n.to === undefined ? '' : tb.seats[n.to].name, us = n.to === tb.me
  const mine = tb.me !== null && n.got ? n.got[tb.me] : null
  switch (n.k) {
    case 'page': {
      const torn = t(me ? 'Your page: {sign}.' : '{who} tears off a page: {sign}.', { who, sign: t(SIGN_NAME[n.page!.sign]) })
      return mine ? `${torn} ${total(mine) ? t('You get {goods}.', { goods: pileText(mine) }) : t('Nothing for you, but a Brotzeit.')}` : torn
    }
    case 'farm': return t(me ? 'You have a new farm.' : '{who} has a new farm.', { who })
    case 'house': return t(n.house === 'stadl' ? (me ? 'You built a barn.' : '{who} built a barn.') : n.house === 'wirt' ? (me ? 'You opened a tavern.' : '{who} opened a tavern.') : me ? 'You built a chapel.' : '{who} built a chapel.', { who })
    case 'road': return t(me ? 'You built a road.' : '{who} built a road.', { who })
    case 'buy': return t(me ? 'Somebody owes you a favour now.' : 'Somebody owes {who} a favour now.', { who })
    case 'favour': {
      const played = t(me ? 'You call in “{favour}”.' : '{who} calls in “{favour}”.', { who, favour: t(FAVOUR[n.favour!].name) })
      return n.got ? `${played} ${t('That makes {goods}.', { goods: pileText(n.got[n.seat]) })}` : played
    }
    case 'kneissl': {
      if (n.from === undefined) return t('Kneißl moves on and finds nothing.')
      const thing = `1 ${t(GOOD_NAME[n.good!])}`, from = tb.seats[n.from].name
      return t(n.from === tb.me ? 'Kneißl brings {to} {thing} from you.' : us ? 'Kneißl brings you {thing} from {from}.' : 'Kneißl brings {to} {thing} from {from}.', { thing, from, to })
    }
    case 'spoil': return t(me ? 'You had no room for {n} goods.' : '{who} had no room for {n} goods.', { who, n: n.n! })
    case 'deal': return t(me ? 'You gave {to} {give} for {want}.' : us ? '{who} gave you {give} for {want}.' : '{who} gave {to} {give} for {want}.', { who, to, give: pileText(n.give!), want: pileText(n.want!) })
    case 'bank': return t(me ? 'You swapped {give} for {want}.' : '{who} swapped {give} for {want}.', { who, give: pileText(n.give!), want: pileText(n.want!) })
    case 'snack': return t(me ? 'You swapped {n} Brotzeiten for {thing}.' : '{who} swapped {n} Brotzeiten for {thing}.', { who, n: n.n!, thing: `1 ${t(GOOD_NAME[n.good!])}` })
    case 'honour': return t(me ? '“{honour}” is yours. 2 points!' : '“{honour}” goes to {who}. 2 points!', { who, honour: t(HONOUR[n.honour!].name) })
    case 'winter': return t('Winter. The Gmoa meets in the tavern.')
    case 'law': return t('New law, {a} votes to {b}: {law}.', { a: n.votes![0], b: n.votes![1], law: t(LAW[n.law!].name) })
    default: return t(me ? 'You have won.' : '{who} has won.', { who })
  }
}
