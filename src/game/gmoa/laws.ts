// What makes one evening in the Gmoa different from the next, as data: the pages of the
// calendar, the laws the council votes on, the honours, and the favours one can call in.
// A new one is a line here, its effect in rules.ts, and its words in ui/gmoa/words.ts.
import { type Good, mixed, type Sign, SIGNS } from './board'

/** What a page brings besides the weather. */
export type Extra = 'kneissl' | 'market' | 'snack' | 'kirta' | null
export interface Page {
  sign: Sign
  extra: Extra
  /** Which of the farmers' sayings stands on it. */
  say: number
}
const EXTRAS: Extra[] = ['kneissl', 'kneissl', 'kneissl', 'market', 'market', 'snack', 'snack', 'kirta', null, null, null, null]
export const MONTHS = 12
export const SAYINGS = 3
/** Twelve pages: every weather twice, so nobody has a field that never bears. */
export function year(rng: () => number): Page[] {
  const extras = mixed(EXTRAS, rng), first = Math.floor(rng() * SAYINGS)
  return mixed([...SIGNS, ...SIGNS].map((sign, i) => ({ sign, extra: extras[i], say: (first + (i < SIGNS.length ? 0 : 1)) % SAYINGS })), rng)
}

export const LAWS = ['alm', 'brew', 'forest', 'roads', 'market', 'america', 'snacks', 'farms', 'poor', 'sunday', 'barns', 'favours', 'chapels', 'taverns'] as const
export type Law = (typeof LAWS)[number]
/** These make a kind of field yield one more. */
export const PLUS: Partial<Record<Law, Good>> = { alm: 'cheese', brew: 'hops', forest: 'wood' }

/** Three of them are up for grabs in each game: 2 points for whoever has most, from `min` on. */
export const HONOURS = { road: 5, maibaum: 3, deals: 3, alm: 3, brew: 3, fire: 3, speech: 4, victim: 3, weather: 6, passes: 2 } as const
export type Honour = keyof typeof HONOURS
export const HONOUR_KINDS = Object.keys(HONOURS) as Honour[]
export const HONOUR_POINTS = 2

export const FAVOURS = ['kneissl', 'help', 'frog', 'trader', 'kirta', 'collect', 'path'] as const
export type Favour = (typeof FAVOURS)[number]
export const FAVOUR_COPIES = 3
