import { TENTS } from '../../game/wiesn/tents'
import { COUNT } from '../../ui/wiesn/ShiftView'
import { SAY } from '../../ui/wiesn/words'
import { AWARDS, CROWDS, HEADS } from '../../ui/wiesn/WzRoom'

export const texts: string[] = [
  ...TENTS.flatMap((x) => [x.name, x.about]), ...CROWDS.map(([, x]) => x), ...AWARDS.flatMap(([, title, what]) => [title, what]), ...HEADS, ...COUNT, ...Object.values(SAY),
]
