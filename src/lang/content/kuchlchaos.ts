import { capText, CONTROLS, stepText } from '../../game/kuchlchaos/controls'
import { INSPECTIONS } from '../../game/kuchlchaos/game'
import { HAPPENINGS } from '../../ui/kuchlchaos/Events'
import { AWARDS, FIRST, PACES } from '../../ui/kuchlchaos/words'

/** What is shouted, and therefore looked up in the language of the kitchen. */
const shouted: string[] = [
  ...CONTROLS.flatMap((c) => [c.name, c.cap && capText(c), c.say, ...c.steps.map((_, i) => stepText(c, i))].flat()),
  ...INSPECTIONS.flatMap((x) => [x.name, ...x.steps.map((_, i) => stepText(x, i))]),
].filter((x) => x && !/^\d/.test(x))
export const texts: string[] = [
  ...shouted,
  ...Object.values(HAPPENINGS).flatMap((h) => [h.title, h.how, h.good, h.bad].filter(Boolean)),
  ...PACES.map((p) => p[1]), ...FIRST.map((f) => f[1]), ...Object.values(AWARDS).map((a) => a.title),
]
