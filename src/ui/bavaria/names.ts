import { t } from '../../lang'
import { MAYORS } from '../../game/bavaria/game'

/** Whose village it is: a player's name stays as it is, the mayors have one in every language. */
export const sideName = (x: { name: string }) => (MAYORS.includes(x.name) ? t(x.name) : x.name)
