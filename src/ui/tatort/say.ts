// Turns clues into what is printed on a beer mat: what somebody noticed, which is for
// fun, and the fact, which is what counts and always sounds the same.
//
// The host only sends which clue it is, so everybody reads it in their own language. In
// some of them a word changes with its place in the sentence: `form` looks up the one that
// is needed there, e.g. "the boathouse##from" = "aus dem Bootshaus". In English they are all the same.
import { t, type Vars } from '../../lang'
import { has, type Trait } from '../../game/tatort/data'
import type { Clue } from '../../game/tatort/logic'
import type { MatchView } from '../../game/tatort/game'
import { STORY } from './stories'
import { PERSON, PLACE, THING, TRAIT } from './words'

export type Setting = Pick<MatchView, 'story' | 'cast' | 'places' | 'things' | 'quarrels' | 'seats'>

export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Something put into the beginning of a sentence gets its capital here. */
export const tidy = (s: string) => s.replace(/\b(um|auf) as /g, '$1s ').replace(/(^|[.!?]\s+)([„“]?)(\p{Ll})/gu, (_, a: string, b: string, c: string) => a + b + c.toUpperCase())

export const personOf = (m: Setting, s: number) => PERSON[m.cast[s]]
export const placeOf = (m: Setting, p: number) => PLACE[m.places[p]]
export const thingOf = (m: Setting, x: number) => THING[m.things[x]]
export const quarrelOf = (m: Setting, q: number) => STORY[m.story].quarrels[m.quarrels[q]]

/** nom, acc, dat = the case; from, to = with the word before it; because = after "wegen". */
export const FORMS = {
  person: ['nom', 'acc', 'dat'], place: ['nom', 'acc', 'dat', 'from', 'to'], thing: ['nom', 'acc', 'dat'], quarrel: ['acc', 'because'],
} as const
type Form<K extends keyof typeof FORMS> = (typeof FORMS)[K][number]
export const noted = (text: string, form: string) => `${text}##${form}`
const form = (text: string, f: string) => {
  const key = noted(text, f)
  return t(key)
}
export const who = (m: Setting, s: number, f: Form<'person'>) => form(personOf(m, s).name, f)
export const at = (m: Setting, p: number) => t(placeOf(m, p).at)
export const place = (m: Setting, p: number, f: Form<'place'>) => form(placeOf(m, p).the, f)
export const thing = (m: Setting, x: number, f: Form<'thing'>) => form(thingOf(m, x).the, f)
export const quarrel = (m: Setting, q: number, f: Form<'quarrel'>) => form(quarrelOf(m, q).about, f)

/** "Vroni (Mara)": the villager and who plays them. */
export const withPlayer = (m: Setting, s: number) => who(m, s, 'nom') + (m.seats[s] ? ` (${m.seats[s].name})` : '')

const list = (xs: string[]) => t('{list} or {last}', { list: xs.slice(0, -1).join(', '), last: xs[xs.length - 1] })

/** What the clue says, plainly. */
export const fact = (m: Setting, c: Clue): string => tidy(plainly(m, c))
function plainly(m: Setting, c: Clue): string {
  switch (c.k) {
    case 'link': {
      const { a, x, b, y, no } = c
      const first: Vars = a === 's' ? { who: withPlayer(m, x) } : a === 'p' ? { at: at(m, x) } : { thing: thing(m, x, 'acc') }
      if (b === 'p') return t(no ? '{who} was not {at}.' : '{who} was {at}.', { ...first, at: at(m, y) })
      if (b === 't') {
        const v = { ...first, thing: thing(m, y, 'acc') }
        return a === 's'
          ? t(no ? '{who} did not have {thing}.' : '{who} had {thing}.', v)
          : t(no ? 'Whoever was {at} did not have {thing}.' : 'Whoever was {at} had {thing}.', v)
      }
      const v = { ...first, quarrel: quarrel(m, y, 'because') }
      return a === 's'
        ? t(no ? '{who} was not angry about {quarrel}.' : '{who} was angry about {quarrel}.', v)
        : a === 'p'
          ? t(no ? 'Whoever was {at} was not angry about {quarrel}.' : 'Whoever was {at} was angry about {quarrel}.', v)
          : t(no ? 'Whoever had {thing} was not angry about {quarrel}.' : 'Whoever had {thing} was angry about {quarrel}.', v)
    }
    case 'trait': {
      const trait = t(TRAIT[c.trait][c.no ? 'no' : 'yes'])
      return c.a === 'p'
        ? t('Whoever was {at} {trait}.', { at: at(m, c.x), trait })
        : c.a === 't'
          ? t('Whoever had {thing} {trait}.', { thing: thing(m, c.x, 'acc'), trait })
          : t('Whoever was angry about {quarrel} {trait}.', { quarrel: quarrel(m, c.x, 'because'), trait })
    }
    case 'pair': {
      const [a, b] = c.s.map((s) => withPlayer(m, s))
      return c.a === 'p' ? t('Either {a} or {b} was {at}.', { a, b, at: at(m, c.x) }) : t('Either {a} or {b} had {thing}.', { a, b, thing: thing(m, c.x, 'acc') })
    }
    case 'not':
      return c.a === 'p'
        ? t('It did not happen {at}.', { at: at(m, c.x) })
        : c.a === 't'
          ? t('It was not done with {thing}.', { thing: thing(m, c.x, 'dat') })
          : t('It was not about {quarrel}.', { quarrel: quarrel(m, c.x, 'acc') })
    case 'few':
      return c.a === 'p' ? t('It happened {places}.', { places: list(c.xs.map((x) => at(m, x))) }) : t('It was done with {things}.', { things: list(c.xs.map((x) => thing(m, x, 'dat'))) })
    case 'who':
      return t('The culprit {trait}.', { trait: t(TRAIT[c.trait][c.no ? 'no' : 'yes']) })
  }
}

/** One of several wordings, already looked up. */
const of = (xs: string[], v: number) => xs[v % xs.length]

/** How somebody came to know it. `found` = they looked around there themselves. */
export const story = (m: Setting, c: Clue, found = false): string => tidy(tale(m, c, found))
function tale(m: Setting, c: Clue, found: boolean): string {
  const st = STORY[m.story]
  if (found && c.k === 'link' && c.a === 'p')
    return c.b === 't'
      ? t('I looked under everything {at}. There is no doubt about what was here: that is a print of {thing}.', { at: at(m, c.x), thing: thing(m, c.y, 'dat') })
      : t('I found a crumpled piece of paper {at}. Three pages, underlined twice, all about {quarrel}.', { at: at(m, c.x), quarrel: quarrel(m, c.y, 'acc') })
  switch (c.k) {
    case 'link': {
      const { v, no, x, y } = c
      if (c.a === 's') {
        const { she } = personOf(m, x)
        const [nom, acc, dat] = FORMS.person.map((f) => who(m, x, f))
        if (c.b === 'p') {
          const here = at(m, y)
          const mark = t(placeOf(m, y).mark)
          return no
            ? of([
                t('Everybody who has been {at} comes back with {mark}. I looked at {who} very closely. Nothing.', { at: here, mark, who: acc }),
                t(she ? 'I asked {who} what it looks like {at} these days. She had no idea.' : 'I asked {who} what it looks like {at} these days. He had no idea.', { who: acc, at: here }),
                t('{who} and {place}? They have not been on speaking terms since the flood.', { who: nom, place: place(m, y, 'nom') }),
              ], v)
            : of([
                t(she ? 'I saw {who} sneak off at five to nine. Later she had {mark}. You only get that {at}.' : 'I saw {who} sneak off at five to nine. Later he had {mark}. You only get that {at}.', { who: acc, mark, at: here }),
                t('I was passing {place} at nine and heard a sneeze. I would know {who}\'s sneeze anywhere.', { place: place(m, y, 'dat'), who: nom }),
              ], v)
        }
        if (c.b === 't') {
          const mark = t(thingOf(m, y).mark)
          return no
            ? of([
                t('Anybody who carries {thing} about ends up with {mark}. {who} had nothing of the kind.', { thing: thing(m, y, 'acc'), mark, who: nom }),
                t(she ? 'I offered {who} {thing} once. She would not touch it with gloves on.' : 'I offered {who} {thing} once. He would not touch it with gloves on.', { who: dat, thing: thing(m, y, 'acc') }),
              ], v)
            : of([
                t('{who} had {mark}. Nobody gets that from knitting.', { who: nom, mark }),
                t('{who} came towards me in the dark and said it was not what it looked like. It looked like {thing}.', { who: nom, thing: thing(m, y, 'nom') }),
              ], v)
        }
        const g = quarrel(m, y, 'acc')
        return no
          ? of([
              t(she ? 'I mentioned {quarrel} to {who}. She shrugged and ordered a radish.' : 'I mentioned {quarrel} to {who}. He shrugged and ordered a radish.', { quarrel: g, who: acc }),
              t('{who} has a list of complaints, on paper. I have read it. No word about {quarrel}.', { who: nom, quarrel: g }),
            ], v)
          : of([
              t(she ? 'Give {who} two beers and you hear all about {quarrel}. Give her three and you hear it twice.' : 'Give {who} two beers and you hear all about {quarrel}. Give him three and you hear it twice.', { who: dat, quarrel: g }),
              t('I asked {who} how things were. I got an hour and ten minutes about {quarrel}.', { who: acc, quarrel: g }),
            ], v)
      }
      if (c.a === 'p' && c.b === 't') {
        const here = at(m, x)
        const mark = t(thingOf(m, y).mark)
        const it = thing(m, y, 'nom')
        return no
          ? of([
              t('I bumped into somebody who was just coming from {place}. Too dark for a face. But {mark}? No, nothing like that.', { place: place(m, x, 'from'), mark }),
              t('Something was rustling about {at}. I know what {thing} sounds like, and that was not it.', { at: here, thing: it }),
            ], v)
          : of([
              t('Somebody came from {place} in the dark and brushed past me. All I noticed was {mark}.', { place: place(m, x, 'from'), mark }),
              t('I looked through a crack {at}. All I could see was a pair of legs and {thing}.', { at: here, thing: it }),
              t('I heard it quite clearly through the wall of {place}. That was {thing}. I have an ear for such things.', { place: place(m, x, 'dat'), thing: it }),
              t('Next morning there was a mark on the floor {at}, exactly the size and shape of {thing}.', { at: here, thing: it }),
            ], v)
      }
      const g = quarrel(m, y, 'acc')
      if (c.a === 'p') {
        const here = at(m, x)
        return no
          ? t('Somebody was having a loud argument with nobody {at}. I listened to the end. {quarrel} never came up.', { at: here, quarrel: g })
          : of([
              t('Somebody had written it in the dirt with one finger {at}, all in capitals. It was about {quarrel}.', { at: here, quarrel: g }),
              t('I heard a voice from {place}, muttering. It went on and on about {quarrel}.', { place: place(m, x, 'from'), quarrel: g }),
              t('Somebody had left a letter of complaint {at}. Unfinished, nine pages so far, all about {quarrel}.', { at: here, quarrel: g }),
            ], v)
      }
      const it = thing(m, x, 'dat')
      return no
        ? t('Somebody was walking along with {thing}. I called "{quarrel}!" after them, as a test. They did not even turn round.', { thing: it, quarrel: g })
        : of([
            t('Somebody went past my window with {thing}, cursing about {quarrel}.', { thing: it, quarrel: g }),
            t('There was a note tied to {thing}. Four pages, all about {quarrel}.', { thing: it, quarrel: g }),
            t('Somebody stood at the crossroads and talked to {thing}. The only subject was {quarrel}.', { thing: it, quarrel: g }),
          ], v)
    }
    case 'trait':
      return sign(m, c.a, c.x, c.trait, c.no, c.v)
    case 'pair': {
      const [a, b] = c.s.map((s) => who(m, s, 'nom'))
      if (c.a === 'p') {
        const to = place(m, c.x, 'to')
        return of([
          t('From behind, in the dark, {a} and {b} look exactly alike. One of the two was on the way to {place}.', { a, b, place: to }),
          t('Somebody said good evening on the way to {place}. That was {a}\'s voice, or {b}\'s. They have both had a cold since Sunday.', { place: to, a: who(m, c.s[0], 'dat'), b: who(m, c.s[1], 'dat') }),
          t('There is a visitors\' book {at}, and it got wet. The last name in it is {a} or {b}.', { at: at(m, c.x), a, b }),
        ], c.v)
      }
      const it = thing(m, c.x, 'acc')
      return of([
        t('I lent {thing} to somebody that evening. It was {a} or {b}. I had been to the beer garden, so do not press me.', { thing: it, a, b }),
        t('I saw {thing} go by above the hedge. Under it was either {a} or {b}. It is rather a high hedge.', { thing: it, a, b }),
        t('Somebody with {thing} asked me the time. That was {a} or {b}. I have mixed those two up since school.', { thing: thing(m, c.x, 'dat'), a, b }),
      ], c.v)
    }
    case 'not':
      if (c.a === 'p') return t(placeOf(m, c.x).quiet)
      if (c.a === 't') return t(thingOf(m, c.x).clean)
      return of([
        t('There was shouting before the bang, and I heard every word. Nobody said anything about {quarrel}.', { quarrel: quarrel(m, c.x, 'acc') }),
        t('The business of {quarrel} was settled that very afternoon, with a crate of beer and a handshake. I was the witness.', { quarrel: quarrel(m, c.x, 'because') }),
        t('There was an unsigned note on my doormat. "Sorry about everything. It had nothing to do with {quarrel}."', { quarrel: quarrel(m, c.x, 'acc') }),
      ], c.v)
    case 'few':
      return c.a === 'p'
        ? t('There was dirt on {dirt}. The school put it under the microscope. Three places have dirt like that.', { dirt: t(st.dirt) })
        : t('The doctor took a plaster cast of {dent} and went round the whole village with it. It fits three things.', { dent: t(st.dent) })
    case 'who':
      return {
        hat: t(c.no ? 'Right after the bang I saw somebody run off across the moonlight. The hair was all over the place. No hat.' : 'Right after the bang I saw somebody run off across the moonlight, holding on to a hat with one hand.'),
        glasses: t(c.no ? 'Whoever ran off after the bang jumped over every puddle, in pitch darkness. Somebody with eyes like that needs no glasses.' : 'Whoever ran off after the bang ran straight into the lime tree. There was the print of a pair of glasses in the bark.'),
        dog: t(c.no ? 'After the bang somebody ran right past our cat, and she let them stroke her. She does not do that when people smell of dog.' : 'After the bang I heard running. Two feet, and then four paws.'),
      }[c.trait]
  }
}

/** Hat, glasses or dog, and where they were noticed. */
function sign(m: Setting, a: 'p' | 't' | 'q', x: number, trait: Trait, no: boolean, v: number): string {
  if (a === 'p') {
    const here = { at: at(m, x) }
    return of(
      no
        ? {
            hat: [t('It was drizzling at nine. Whoever came from {place} had wet hair, so there cannot have been a hat.', { place: place(m, x, 'from') }), t('A pigeon dropped something on somebody\'s head {at}. With a hat on, there would have been less shouting.', here)],
            glasses: [t('Somebody {at} was reading the small print on a bar of chocolate. In the dark, at arm\'s length, without glasses.', here), t('I waved to somebody {at} from half a mile away, and they waved back at once. Nobody does that with glasses.', here)],
            dog: [t('The cat slept {at} all evening. She would never do that with a dog about.', here), t('In the morning a whole sausage was lying on the floor {at}. So there had not been a dog.', here)],
          }[trait]
        : {
            hat: [t('There is a nail {at}, and at nine there was a hat on it. Still warm.', here), t('Somebody bumped their head {at}, and said it was a good thing they had a hat on.', here)],
            glasses: [t('Somebody left a little cloth {at}. The kind you clean glasses with.', here), t('I saw somebody {at} from across the road. The moon was shining in a pair of glasses.', here)],
            dog: [t('There were paw prints all the way to {place}. And next to them, shoes.', { place: place(m, x, 'to') }), t('From {place} I heard a voice say "Sit!". And then I heard somebody sit.', { place: place(m, x, 'from') })],
          }[trait],
      v,
    )
  }
  if (a === 't') {
    const it = { thing: thing(m, x, 'dat') }
    return {
      hat: t(no ? 'I saw a shadow on the wall with {thing} in its hand. No hat on the shadow.' : 'I saw a shadow on the wall with {thing} in its hand. The shadow wore a hat.', it),
      glasses: t(no ? 'Somebody with {thing} stopped and read the small print on the bus timetable, by moonlight. Nobody with glasses can do that.' : 'Somebody with {thing} stopped under my lamp and polished a pair of glasses.', it),
      dog: no ? t('My dog ran up to whoever had {thing}, and did not sniff at the trouser leg. So there is no other dog.', { thing: thing(m, x, 'acc') }) : t('There were dog hairs on {thing}. We do not have that colour.', it),
    }[trait]
  }
  const g = { quarrel: quarrel(m, x, 'acc') }
  return {
    hat: t(no ? 'Somebody was grumbling about {quarrel} right under my balcony. I could see the parting from above. No hat.' : 'Somebody was grumbling about {quarrel} right under my balcony. All I could see from above was the hat.', g),
    glasses: t(no ? 'Somebody told me about {quarrel} for an hour, eye to eye. I would have remembered glasses.' : 'Somebody got so worked up about {quarrel} that their glasses steamed up.', g),
    dog: t(no ? 'Whoever was grumbling about {quarrel} is afraid of dogs and crossed the road because of ours. So: no dog.' : 'Whoever was grumbling about {quarrel} kept stopping. At every tree. That is what one does with a dog.', g),
  }[trait]
}

/** What to ask the others about, going by one's own mat. */
export function topics(m: Setting, c: Clue): string[] {
  const word = (cat: 's' | 'p' | 't' | 'q', x: number) => (cat === 's' ? who : cat === 'p' ? place : cat === 't' ? thing : quarrel)(m, x, 'acc')
  switch (c.k) {
    case 'link':
      return [word(c.a, c.x), word(c.b, c.y)]
    case 'trait':
    case 'pair':
    case 'not':
      return [word(c.a, c.x)]
    case 'few':
      return c.xs.slice(0, 2).map((x) => word(c.a, x))
    case 'who':
      return [t(TRAIT[c.trait][c.no ? 'without' : 'the'])]
  }
}

export const traitsOf = (m: Setting, s: number) =>
  [true, false].flatMap((yes) => (['hat', 'glasses', 'dog'] as const).flatMap((x) => (has(m.cast[s], x) === yes ? [t(TRAIT[x][yes ? 'short' : 'not'])] : [])))
/** Everybody has two excuses for every place; which one depends on who they are. */
export const excuse = (m: Setting, s: number, p: number) => t(placeOf(m, p).why[(m.cast[s].length + p) % 2])
