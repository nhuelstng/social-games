import { FILLER_TEXTS } from '../../game/stille-post/fillers'
import { IDEAS } from '../../game/stille-post/ideas'
import { REACTION_NAMES } from '../../ui/stille-post/art'
import { COLOUR_NAMES, SIZE_NAMES } from '../../ui/stille-post/paint'
import { PACES } from '../../ui/stille-post/PostRoom'
import { DID, I_DID, PRIZES, STEADY } from '../../ui/stille-post/words'
import { STILL } from '../../ui/stille-post/Work'

export const texts: string[] = [
  ...IDEAS, ...FILLER_TEXTS,
  ...Object.values(REACTION_NAMES), ...COLOUR_NAMES, ...SIZE_NAMES,
  ...PACES.map(([, name]) => name),
  ...Object.values(DID), ...Object.values(I_DID), ...Object.values(STILL).flat(),
  ...[...Object.values(PRIZES), ...STEADY].map((p) => p.title),
]
