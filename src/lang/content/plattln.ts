import { LEVELS, SONGS } from '../../game/plattln/songs'
import { SOUNDS } from '../../ui/plattln/band'
import { WORD } from '../../ui/plattln/DanceView'
import { LEVEL, LEVEL_TIP } from '../../ui/plattln/PlRoom'

export const texts: string[] = [...SONGS.map((s) => s.about), ...LEVELS, ...Object.values(LEVEL), ...Object.values(LEVEL_TIP), ...SOUNDS.map((s) => s[1]), ...WORD]
