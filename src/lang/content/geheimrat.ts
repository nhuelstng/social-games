import { LOCAL, PRUSSIAN } from '../../game/geheimrat/decrees'
import { POWER, ROLE } from '../../ui/geheimrat/words'

export const texts: string[] = [...LOCAL, ...PRUSSIAN, ...[...Object.values(ROLE), ...Object.values(POWER)].flatMap((x) => Object.values(x))]
