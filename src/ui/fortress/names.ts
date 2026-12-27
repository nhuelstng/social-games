import { t } from '../../lang'
import { SIDE_NAMES } from '../../game/fortress/game'

/** Whose castle it is: a player's name stays as it is, the others have one in every language. */
export const sideName = (x: { name: string }) => (SIDE_NAMES.includes(x.name) ? t(x.name) : x.name)
