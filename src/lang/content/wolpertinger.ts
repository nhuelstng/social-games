import { QUESTIONS } from '../../game/wolpertinger/questions'
import { ROLES } from '../../ui/wolpertinger/roles'
import { GONE, LAST_WORDS, QUIET } from '../../ui/wolpertinger/screens'

/** The names of the houses are the same in every language. */
export const texts: string[] = [
  ...QUESTIONS, ...GONE, ...QUIET, ...Object.values(LAST_WORDS),
  ...Object.values(ROLES).flatMap((r) => [r.a, r.name, r.you, r.rule, r.night]),
]
