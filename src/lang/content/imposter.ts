import { about, CATEGORIES, CHOICES, gloss } from '../../game/words'

const names = [...Object.keys(CATEGORIES), ...Object.keys(CHOICES)]
/** A Bavarian word stays as it is in every language; its explanation doesn't. */
export const texts: string[] = [
  ...names, ...names.flatMap((c) => about(c) ?? []),
  ...Object.values(CATEGORIES).flat().map((w) => gloss(w) ?? w),
]
