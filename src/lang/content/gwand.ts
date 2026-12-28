import { card, CARDS, DOES, ROWS, VEREIN, VEREINE } from '../../game/gwand/cards'
import { WIRT } from '../../game/gwand/game'
import { KIND } from '../../ui/gwand/bits'
import { OWN, SOMEBODYS, titleOf, YOUR } from '../../ui/gwand/talk'

export const texts: string[] = [
  WIRT, ...ROWS, ...Object.keys(CARDS).flatMap((c) => [card(c).name, card(c).line]), ...DOES, ...Object.values(KIND), ...YOUR, ...OWN, ...SOMEBODYS,
  ...VEREINE.flatMap((v) => [VEREIN[v].name, VEREIN[v].style, VEREIN[v].power, VEREIN[v].leader.name, VEREIN[v].leader.does, titleOf(v)]),
]
