// Names and sentences.
import { FIRST } from '../../game/bockerl/game'
import { TOWNS } from '../../game/bockerl/land'
import type { Good, News } from '../../game/bockerl/rules'

export const GOODS: Record<Good, string> = {
  beer: 'Beer', salt: 'Salt', cheese: 'Cheese', hops: 'Hops', glass: 'Glass', granite: 'Granite', toys: 'Tin toys',
  timber: 'Timber', pilgrims: 'Pilgrims', guests: 'Summer guests', grain: 'Grain', marble: 'Marble',
}
export const calendar = (year: number) => FIRST + year - 1
export const town = (t: number) => TOWNS[t].name

/** What the paper says: a headline and what it means for the plan. */
export function headline(n: News): { head: string; body: string } {
  switch (n.k) {
    case 'quiet':
      return { head: 'Nothing new in Bavaria', body: 'A quiet year.' }
    case 'snow':
      return { head: 'Snow until June', body: 'Rack railways take twice as long.' }
    case 'dynamite':
      return { head: 'Dynamite on sale', body: 'Tunnels at half price.' }
    case 'timber':
      return { head: 'Timber to spare', body: 'Bridges cost nothing.' }
    case 'fair':
      return { head: `Big fair in ${town(n.town ?? 0)}`, body: `Orders from or to ${town(n.town ?? 0)} pay 6 M more.` }
    case 'king':
      return { head: 'The King is travelling', body: 'Nobody pays tolls.' }
    case 'guests':
      return { head: 'Everybody wants to see the Alps', body: 'Passengers pay double.' }
  }
}
export const list = (names: string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
