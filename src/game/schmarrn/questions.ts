// All questions of all categories, with stable ids: the host's phone remembers
// them so that a new evening does not start with last week's questions.
//
// These are the English ones. German and Bavarian ones, about the same facts and with the
// same ids, are in ui/schmarrn/decks, because everything here is in the bundle of the menu.
// The host's phone sends a handful of them when it starts a game (`readDeck`).
import { BOARISCH } from './boarisch'
import { SPRUECHE } from './sprueche'
import { dish, LANGUAGES, type Lang, MAX_LIE } from './text'
import { WIRKLICH } from './wirklich'

export type Cat = 'boarisch' | 'wirklich' | 'sprueche'
export const CATS: Cat[] = ['boarisch', 'wirklich', 'sprueche']

/** id, question, truth, also accepted as the truth, lies of the house, background */
export type Row = [id: string, q: string, a: string, ok: string[], house: string[], why: string]

export interface Question {
  id: string
  cat: Cat
  /** A dialect word ("boarisch") or a sentence with a blank `___` (the others). */
  q: string
  a: string
  ok: string[]
  house: string[]
  why: string
}

export const questionsFrom = (cat: Cat, rows: Row[]): Question[] => rows.map(([id, q, a, ok, house, why]) => ({ id: `${cat[0]}-${id}`, cat, q, a, ok, house, why }))

export const QUESTIONS: Question[] = [...questionsFrom('boarisch', BOARISCH), ...questionsFrom('wirklich', WIRKLICH), ...questionsFrom('sprueche', SPRUECHE)]

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]))
export const question = (id: string): Question => BY_ID.get(id)!
export const isQuestion = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id)

/** Questions in another language: what the host's phone has picked for this game. */
export interface Deck {
  lang: Lang
  questions: Question[]
}
export const MAX_DECK = 40

const text = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= max
const answer = (x: unknown): x is string => text(x, 80) && dish(x) !== ''
const texts = (x: unknown, from: number, to: number, max: number): x is string[] =>
  Array.isArray(x) && x.length >= from && x.length <= to && x.every((y) => text(y, max) && dish(y) !== '')

/** A deck off the wire, or null if anything about it is odd: then the English questions are played. */
export function readDeck(raw: unknown, cats: readonly Cat[]): Deck | null {
  const { lang, questions: list } = (raw ?? {}) as { lang?: unknown; questions?: unknown }
  const l = LANGUAGES.find((x) => x === lang)
  if (!l || !Array.isArray(list) || !list.length || list.length > MAX_DECK) return null
  const out: Question[] = []
  for (const x of list as (Partial<Record<keyof Question, unknown>> | null)[]) {
    if (typeof x !== 'object' || !x || !isQuestion(x.id) || out.some((o) => o.id === x.id)) return null
    const { id, q, a, ok, house, why } = x, cat = question(id).cat
    if (!text(q, 300) || !answer(a) || !texts(ok, 0, 40, 80) || !texts(house, 5, 8, 80) || !text(why, 300)) return null
    if (q.split('___').length > 2 || (cat !== 'boarisch' && !q.includes('___'))) return null
    if ([a, ...house].some((y) => [...dish(y, l)].length > MAX_LIE)) return null
    out.push({ id, cat, q, a, ok, house, why })
  }
  return cats.every((c) => out.some((q) => q.cat === c)) ? { lang: l, questions: out } : null
}
