import { FORMS, noted } from '../../ui/tatort/say'
import { fromMe, STORY, toYou } from '../../ui/tatort/stories'
import { PERSON, PLACE, THING, TRAIT } from '../../ui/tatort/words'

const forms = (text: string, of: readonly string[]) => of.map((f) => noted(text, f))
export const texts: string[] = [
  ...Object.values(PERSON).flatMap((p) => [...forms(p.name, FORMS.person), p.full, p.job, p.about, p.away, p.last]),
  ...Object.values(PLACE).flatMap((p) => [p.name, ...forms(p.the, FORMS.place), p.at, p.mark, p.quiet, ...p.why]),
  ...Object.values(THING).flatMap((x) => [x.name, ...forms(x.the, FORMS.thing), x.mark, x.clean, x.why, x.blow]),
  ...Object.values(TRAIT).flatMap((x) => [x.yes, x.no, x.short, x.not, x.the, x.without]),
  ...Object.values(STORY).flatMap(({ quarrels, ...s }) => [
    ...Object.values(s),
    ...quarrels.flatMap((q) => [q.short, ...forms(q.about, FORMS.quarrel), toYou(q.line), fromMe(q.line)]),
  ]),
]
