import { GAMES, KINDS } from '../../ui/games'
import { STYLES } from '../../ui/music/pieces'
import { SAYS, WORD } from '../../ui/Network'
import { OUT } from '../../ui/Room'
import { OOMPAH_NAME } from '../../ui/kart/Volume'

/** Texts that are looked up from data, so that nobody sees them in the code as `t('…')`. */
export const texts: string[] = [
  ...GAMES.flatMap((g) => [g.short, g.desc, g.lede, ...(g.age ? [g.age[1]] : [])]),
  ...KINDS.map((k) => k.name),
  ...STYLES.map((s) => s.about),
  ...Object.values(SAYS).flatMap((s) => [s.title, s.text]),
  ...Object.values(WORD),
  OOMPAH_NAME,
  'No internet', 'Room closed', ...Object.values(OUT).flatMap((o) => Object.values(o)), 'Reconnecting…', 'Connecting…',
]
