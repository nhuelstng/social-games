import { SPOT } from '../../ui/gmoa/LandMap'
import { NAMES } from '../../ui/gmoa/Table'
import { GOOD_NAME, SIGN_NAME } from '../../ui/gmoa/art'
import { VALLEY } from '../../ui/gmoa/GmRoom'
import { EXTRA, FAVOUR, HONOUR, HOUSE, LAW, SAYING } from '../../ui/gmoa/words'

export const texts: string[] = [
  ...Object.values(GOOD_NAME), ...Object.values(SIGN_NAME), ...Object.values(EXTRA), ...Object.values(SAYING).flat(), ...VALLEY.map(([, name]) => name),
  ...[FAVOUR, HOUSE, LAW, HONOUR].flatMap((x) => Object.values(x)).flatMap((c) => [c.name, c.text]),
  ...NAMES, ...Object.values(SPOT),
]
