import { CAT } from '../../ui/schmarrn/bits'

/** The questions themselves are not in the books: they are written anew in every language, see ui/schmarrn/decks. */
export const texts: string[] = Object.values(CAT).flatMap((c) => [c.name, c.about, c.ask])
