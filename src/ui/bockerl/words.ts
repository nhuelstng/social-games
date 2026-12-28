// Names and sentences.
import { lang, t } from '../../lang'
import { FIRST } from '../../game/bockerl/game'
import { TOWNS } from '../../game/bockerl/land'
import type { Good, News } from '../../game/bockerl/rules'

export const GOODS: Record<Good, string> = {
  beer: 'Beer', salt: 'Salt', cheese: 'Cheese', hops: 'Hops', glass: 'Glass', granite: 'Granite', toys: 'Tin toys',
  timber: 'Timber', pilgrims: 'Pilgrims', guests: 'Summer guests', grain: 'Grain', marble: 'Marble',
}
export const calendar = (year: number) => FIRST + year - 1
export const town = (i: number) => t(TOWNS[i].name)
/** Goods in the middle of a sentence. */
export const freight = (g: Good) => (lang === 'en' ? GOODS[g].toLowerCase() : t(GOODS[g]))
/** With a space that doesn't break. */
export const marks = (n: number) => `${n}\u00a0M`

/** What the paper says: a headline and what it means for the plan. `ahead` is the news of the coming year. */
export function headline(n: News): { head: string; body: string; ahead: string } {
  switch (n.k) {
    case 'quiet':
      return { head: t('Nothing new in Bavaria'), body: t('A quiet year.'), ahead: t('Next year: nothing new in Bavaria.') }
    case 'snow':
      return { head: t('Snow until June'), body: t('Rack railways take twice as long.'), ahead: t('Next year: snow until June.') }
    case 'dynamite':
      return { head: t('Dynamite on sale'), body: t('Tunnels at half price.'), ahead: t('Next year: dynamite on sale.') }
    case 'timber':
      return { head: t('Timber to spare'), body: t('Bridges cost nothing.'), ahead: t('Next year: timber to spare.') }
    case 'fair': {
      const where = { town: town(n.town ?? 0) }
      return { head: t('Big fair in {town}', where), body: t('Orders from or to {town} pay 6 M more.', where), ahead: t('Next year: big fair in {town}.', where) }
    }
    case 'king':
      return { head: t('The King is travelling'), body: t('Nobody pays tolls.'), ahead: t('Next year: the King is travelling.') }
    case 'guests':
      return { head: t('Everybody wants to see the Alps'), body: t('Passengers pay double.'), ahead: t('Next year: everybody wants to see the Alps.') }
  }
}
