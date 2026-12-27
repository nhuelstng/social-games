import { RANK_NAME, SUIT_NAME } from '../../game/schafkopf/cards'
import { LEVEL, NUMBERS, SIGN } from '../../ui/watten/words'

export const texts: string[] = [
  ...NUMBERS.slice(3), ...Object.values(SUIT_NAME), ...Object.values(RANK_NAME), ...Object.values(LEVEL),
  ...Object.values(SIGN).flatMap((s) => [s.does, s.says, s.chip]),
]
