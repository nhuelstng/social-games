// How games and results are put into words on screen.
import { SUIT_NAME } from '../../game/schafkopf/cards'
import type { Contract } from '../../game/schafkopf/types'

export function contractName(c: Contract): string {
  const tout = c.tout ? ' Tout' : ''
  switch (c.kind) {
    case 'sauspiel':
      return `Sauspiel on the ${SUIT_NAME[c.suit!]}-Sau`
    case 'wenz':
      return `Wenz${tout}`
    case 'geier':
      return `Geier${tout}`
    case 'farbwenz':
      return `${SUIT_NAME[c.suit!]}-Wenz${tout}`
    case 'solo':
      return `${SUIT_NAME[c.suit!]}-Solo${tout}`
    case 'sie':
      return 'Sie'
    case 'ramsch':
      return 'Ramsch'
  }
}

/** Short label for seat tags and the slate. */
export function contractShort(c: Contract): string {
  switch (c.kind) {
    case 'sauspiel':
      return `Sauspiel ${SUIT_NAME[c.suit!]}`
    case 'farbwenz':
      return `${SUIT_NAME[c.suit!]}-Wenz${c.tout ? ' Tout' : ''}`
    case 'solo':
      return `${SUIT_NAME[c.suit!]}-Solo${c.tout ? ' Tout' : ''}`
    default:
      return contractName(c)
  }
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
