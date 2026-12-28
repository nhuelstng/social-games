// How games and results are put into words on screen.
import { SUIT_NAME } from '../../game/schafkopf/cards'
import type { Contract } from '../../game/schafkopf/types'
import { t } from '../../lang'

const suitOf = (c: Contract) => t(SUIT_NAME[c.suit!])
const maybeTout = (c: Contract, game: string) => (c.tout ? t('{game} Tout', { game }) : game)

export function contractName(c: Contract): string {
  switch (c.kind) {
    case 'sauspiel':
      return t('Sauspiel on the {suit}-Sau', { suit: suitOf(c) })
    case 'wenz':
      return maybeTout(c, t('Wenz'))
    case 'geier':
      return maybeTout(c, t('Geier'))
    case 'farbwenz':
      return maybeTout(c, t('{suit}-Wenz', { suit: suitOf(c) }))
    case 'solo':
      return maybeTout(c, t('{suit}-Solo', { suit: suitOf(c) }))
    case 'sie':
      return t('Sie')
    case 'ramsch':
      return t('Ramsch')
  }
}

/** Short label for seat tags and the slate. */
export function contractShort(c: Contract): string {
  switch (c.kind) {
    case 'sauspiel':
      return t('Sauspiel {suit}', { suit: suitOf(c) })
    default:
      return contractName(c)
  }
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
