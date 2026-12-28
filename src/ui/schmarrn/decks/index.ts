// The questions in German and Bavarian. Only the host's phone loads them, and only the
// language that is played; what it sends to the reducer is just enough for one game.
import { langOf, type SchmarrnIntent, type Settings } from '../../../game/schmarrn/game'
import { type Cat, CATS, type Deck, type Question, questionsFrom, type Row } from '../../../game/schmarrn/questions'
import type { Lang } from '../../../game/schmarrn/text'
import { seen } from '../memory'

const files: Partial<Record<Lang, () => Promise<{ rows: Record<Cat, Row[]> }>>> = {
  de: () => import('./de'),
  bar: () => import('./bar'),
}

/** All of them, or null for English (which the reducer has itself) and without a connection. */
export async function questionsIn(lang: Lang): Promise<Question[] | null> {
  try {
    const rows = (await files[lang]?.())?.rows
    return rows ? CATS.flatMap((c) => questionsFrom(c, rows[c])) : null
  } catch {
    return null
  }
}

/** For every category enough for the whole game: new ones first, then those that were `seen` the longest ago. */
export function handful(all: Question[], cats: readonly Cat[], rounds: number, seen: readonly string[], rng = Math.random): Question[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]))
  return cats.flatMap((c) =>
    all
      .filter((q) => q.cat === c)
      .map((q) => ({ q, by: age.get(q.id) ?? rng() }))
      .sort((a, b) => a.by - b.by)
      .slice(0, rounds)
      .map((x) => x.q),
  )
}

export async function deckFor(s: Settings, seen: readonly string[]): Promise<Deck | undefined> {
  const lang = langOf(s), all = await questionsIn(lang)
  return all ? { lang, questions: handful(all, s.cats, s.rounds, seen) } : undefined
}

/** Starts a game with questions that this phone hasn't had for the longest time. */
export async function light(s: Settings, send: (i: SchmarrnIntent) => void) {
  const known = seen()
  send({ type: 'start', seen: known, deck: await deckFor(s, known) })
}
