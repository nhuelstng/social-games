// All questions of all categories, with stable ids: the host's phone remembers
// them so that a new evening does not start with last week's questions.
import { BOARISCH } from './boarisch'
import { SPRUECHE } from './sprueche'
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

const from = (cat: Cat, rows: Row[]): Question[] => rows.map(([id, q, a, ok, house, why]) => ({ id: `${cat[0]}-${id}`, cat, q, a, ok, house, why }))

export const QUESTIONS: Question[] = [...from('boarisch', BOARISCH), ...from('wirklich', WIRKLICH), ...from('sprueche', SPRUECHE)]

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]))
export const question = (id: string): Question => BY_ID.get(id)!
export const isQuestion = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id)
