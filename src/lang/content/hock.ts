import { CARDS } from '../../game/hock/cards'
import { AWARD, GLASS, KIND } from '../../ui/hock/words'

/** The names of the cards are Bavarian in every language. */
export const texts: string[] = [
  ...Object.values(CARDS).flat().flatMap(([text, , options = []]) => [text, ...options]),
  ...Object.values(KIND).map((k) => k.how),
  ...Object.values(AWARD).map((a) => a.title),
  ...Object.values(GLASS),
]
