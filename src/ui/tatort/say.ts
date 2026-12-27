// Turns clues into what is printed on a beer mat: what somebody noticed, which is for
// fun, and the fact, which is what counts and always sounds the same.
import { has, type Trait } from '../../game/tatort/data'
import type { Clue } from '../../game/tatort/logic'
import type { MatchView } from '../../game/tatort/game'
import { STORY } from './stories'
import { PERSON, PLACE, THING, TRAIT } from './words'

export type Setting = Pick<MatchView, 'story' | 'cast' | 'places' | 'things' | 'quarrels' | 'seats'>

export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const personOf = (m: Setting, s: number) => PERSON[m.cast[s]]
export const placeOf = (m: Setting, p: number) => PLACE[m.places[p]]
export const thingOf = (m: Setting, t: number) => THING[m.things[t]]
export const quarrelOf = (m: Setting, q: number) => STORY[m.story].quarrels[m.quarrels[q]]

/** "Vroni (Mara)": the villager and who plays them. */
export const withPlayer = (m: Setting, s: number) => (m.seats[s] ? `${personOf(m, s).name} (${m.seats[s].name})` : personOf(m, s).name)

const list = (xs: string[]) => `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`

/** What the clue says, plainly. */
export function fact(m: Setting, c: Clue): string {
  const did = (cat: 's' | 'p' | 't' | 'q', x: number, no: boolean) =>
    cat === 'p'
      ? `${no ? 'was not' : 'was'} ${placeOf(m, x).at}`
      : cat === 't'
        ? `${no ? 'did not have' : 'had'} ${thingOf(m, x).the}`
        : `${no ? 'was not' : 'was'} angry about ${quarrelOf(m, x).about}`
  switch (c.k) {
    case 'link':
      return `${c.a === 's' ? withPlayer(m, c.x) : `Whoever ${did(c.a, c.x, false)}`} ${did(c.b, c.y, c.no)}.`
    case 'trait':
      return `Whoever ${did(c.a, c.x, false)} ${TRAIT[c.trait][c.no ? 'no' : 'yes']}.`
    case 'pair':
      return `Either ${withPlayer(m, c.s[0])} or ${withPlayer(m, c.s[1])} ${did(c.a, c.x, false)}.`
    case 'not':
      return c.a === 'p'
        ? `It did not happen ${placeOf(m, c.x).at}.`
        : c.a === 't'
          ? `It was not done with ${thingOf(m, c.x).the}.`
          : `It was not about ${quarrelOf(m, c.x).about}.`
    case 'few':
      return c.a === 'p' ? `It happened ${list(c.xs.map((x) => placeOf(m, x).at))}.` : `It was done with ${list(c.xs.map((x) => thingOf(m, x).the))}.`
    case 'who':
      return `The culprit ${TRAIT[c.trait][c.no ? 'no' : 'yes']}.`
  }
}

const of = (xs: string[], v: number) => xs[v % xs.length]

/** How somebody came to know it. `found` = they looked around there themselves. */
export function story(m: Setting, c: Clue, found = false): string {
  const st = STORY[m.story]
  if (found && c.k === 'link' && c.a === 'p') {
    const at = placeOf(m, c.x).at
    return c.b === 't'
      ? `I looked under everything ${at}. There is no doubt about what was here: that is a print of ${thingOf(m, c.y).the}.`
      : `I found a crumpled piece of paper ${at}. Three pages, underlined twice, all about ${quarrelOf(m, c.y).about}.`
  }
  switch (c.k) {
    case 'link': {
      const { v, no } = c
      if (c.a === 's') {
        const n = personOf(m, c.x)
        const [he, him] = n.she ? ['she', 'her'] : ['he', 'him']
        if (c.b === 'p') {
          const p = placeOf(m, c.y)
          return no
            ? of([
                `Everybody who has been ${p.at} comes back with ${p.mark}. I looked at ${n.name} very closely. Nothing.`,
                `I asked ${n.name} what it looks like ${p.at} these days. ${upper(he)} had no idea.`,
                `${n.name} and ${p.the}? They have not been on speaking terms since the flood.`,
              ], v)
            : of([
                `I saw ${n.name} sneak off at five to nine. Later ${he} had ${p.mark}. You only get that ${p.at}.`,
                `I was passing ${p.the} at nine and heard a sneeze. I would know ${n.name}'s sneeze anywhere.`,
              ], v)
        }
        if (c.b === 't') {
          const t = thingOf(m, c.y)
          return no
            ? of([
                `Anybody who carries ${t.the} about ends up with ${t.mark}. ${n.name} had nothing of the kind.`,
                `I offered ${n.name} ${t.the} once. ${upper(he)} would not touch it with gloves on.`,
              ], v)
            : of([
                `${n.name} had ${t.mark}. Nobody gets that from knitting.`,
                `${n.name} came towards me in the dark and said it was not what it looked like. It looked like ${t.the}.`,
              ], v)
        }
        const g = quarrelOf(m, c.y).about
        return no
          ? of([
              `I mentioned ${g} to ${n.name}. ${upper(he)} shrugged and ordered a radish.`,
              `${n.name} has a list of complaints, on paper. I have read it. No word about ${g}.`,
            ], v)
          : of([
              `Give ${n.name} two beers and you hear all about ${g}. Give ${him} three and you hear it twice.`,
              `I asked ${n.name} how things were. I got an hour and ten minutes about ${g}.`,
            ], v)
      }
      if (c.a === 'p' && c.b === 't') {
        const [p, t] = [placeOf(m, c.x), thingOf(m, c.y)]
        return no
          ? of([
              `I bumped into somebody who was just coming from ${p.the}. Too dark for a face. But ${t.mark}? No, nothing like that.`,
              `Something was rustling about ${p.at}. I know what ${t.the} sounds like, and that was not it.`,
            ], v)
          : of([
              `Somebody came from ${p.the} in the dark and brushed past me. All I noticed was ${t.mark}.`,
              `I looked through a crack ${p.at}. All I could see was a pair of legs and ${t.the}.`,
              `I heard it quite clearly through the wall of ${p.the}. That was ${t.the}. I have an ear for such things.`,
              `Next morning there was a mark on the floor ${p.at}, exactly the size and shape of ${t.the}.`,
            ], v)
      }
      const g = quarrelOf(m, c.y).about
      if (c.a === 'p') {
        const p = placeOf(m, c.x)
        return no
          ? `Somebody was having a loud argument with nobody ${p.at}. I listened to the end. ${upper(g)} never came up.`
          : of([
              `Somebody had written it in the dirt with one finger ${p.at}, all in capitals. It was about ${g}.`,
              `I heard a voice from ${p.the}, muttering. It went on and on about ${g}.`,
              `Somebody had left a letter of complaint ${p.at}. Unfinished, nine pages so far, all about ${g}.`,
            ], v)
      }
      const t = thingOf(m, c.x)
      return no
        ? `Somebody was walking along with ${t.the}. I called "${g}!" after them, as a test. They did not even turn round.`
        : of([
            `Somebody went past my window with ${t.the}, cursing about ${g}.`,
            `There was a note tied to ${t.the}. Four pages, all about ${g}.`,
            `Somebody stood at the crossroads and talked to ${t.the}. The only subject was ${g}.`,
          ], v)
    }
    case 'trait':
      return sign(m, c.a, c.x, c.trait, c.no, c.v)
    case 'pair': {
      const [a, b] = c.s.map((s) => personOf(m, s).name)
      if (c.a === 'p') {
        const p = placeOf(m, c.x)
        return of([
          `From behind, in the dark, ${a} and ${b} look exactly alike. One of the two was on the way to ${p.the}.`,
          `Somebody said good evening on the way to ${p.the}. That was ${a}'s voice, or ${b}'s. They have both had a cold since Sunday.`,
          `There is a visitors' book ${p.at}, and it got wet. The last name in it is ${a} or ${b}.`,
        ], c.v)
      }
      const t = thingOf(m, c.x)
      return of([
        `I lent ${t.the} to somebody that evening. It was ${a} or ${b}. I had been to the beer garden, so do not press me.`,
        `I saw ${t.the} go by above the hedge. Under it was either ${a} or ${b}. It is rather a high hedge.`,
        `Somebody with ${t.the} asked me the time. That was ${a} or ${b}. I have mixed those two up since school.`,
      ], c.v)
    }
    case 'not':
      if (c.a === 'p') return placeOf(m, c.x).quiet
      if (c.a === 't') return thingOf(m, c.x).clean
      return of([
        `There was shouting before the bang, and I heard every word. Nobody said anything about ${quarrelOf(m, c.x).about}.`,
        `The business of ${quarrelOf(m, c.x).about} was settled that very afternoon, with a crate of beer and a handshake. I was the witness.`,
        `There was an unsigned note on my doormat. "Sorry about everything. It had nothing to do with ${quarrelOf(m, c.x).about}."`,
      ], c.v)
    case 'few':
      return c.a === 'p'
        ? `There was dirt on ${st.dirt}. The school put it under the microscope. Three places have dirt like that.`
        : `The doctor took a plaster cast of ${st.dent} and went round the whole village with it. It fits three things.`
    case 'who':
      return {
        hat: c.no ? 'Right after the bang I saw somebody run off across the moonlight. The hair was all over the place. No hat.' : 'Right after the bang I saw somebody run off across the moonlight, holding on to a hat with one hand.',
        glasses: c.no ? 'Whoever ran off after the bang jumped over every puddle, in pitch darkness. Somebody with eyes like that needs no glasses.' : 'Whoever ran off after the bang ran straight into the lime tree. There was the print of a pair of glasses in the bark.',
        dog: c.no ? 'After the bang somebody ran right past our cat, and she let them stroke her. She does not do that when people smell of dog.' : 'After the bang I heard running. Two feet, and then four paws.',
      }[c.trait]
  }
}

/** Hat, glasses or dog, and where they were noticed. */
function sign(m: Setting, a: 'p' | 't' | 'q', x: number, trait: Trait, no: boolean, v: number): string {
  const [at, the, g] = [a === 'p' ? placeOf(m, x).at : '', a === 'p' ? placeOf(m, x).the : a === 't' ? thingOf(m, x).the : '', a === 'q' ? quarrelOf(m, x).about : '']
  if (a === 'p')
    return of(
      no
        ? {
            hat: [`It was drizzling at nine. Whoever came from ${the} had wet hair, so there cannot have been a hat.`, `A pigeon dropped something on somebody's head ${at}. With a hat on, there would have been less shouting.`],
            glasses: [`Somebody ${at} was reading the small print on a bar of chocolate. In the dark, at arm's length, without glasses.`, `I waved to somebody ${at} from half a mile away, and they waved back at once. Nobody does that with glasses.`],
            dog: [`The cat slept ${at} all evening. She would never do that with a dog about.`, `In the morning a whole sausage was lying on the floor ${at}. So there had not been a dog.`],
          }[trait]
        : {
            hat: [`There is a nail ${at}, and at nine there was a hat on it. Still warm.`, `Somebody bumped their head ${at}, and said it was a good thing they had a hat on.`],
            glasses: [`Somebody left a little cloth ${at}. The kind you clean glasses with.`, `I saw somebody ${at} from across the road. The moon was shining in a pair of glasses.`],
            dog: [`There were paw prints all the way to ${the}. And next to them, shoes.`, `From ${the} I heard a voice say "Sit!". And then I heard somebody sit.`],
          }[trait],
      v,
    )
  if (a === 't')
    return {
      hat: no ? `I saw a shadow on the wall with ${the} in its hand. No hat on the shadow.` : `I saw a shadow on the wall with ${the} in its hand. The shadow wore a hat.`,
      glasses: no ? `Somebody with ${the} stopped and read the small print on the bus timetable, by moonlight. Nobody with glasses can do that.` : `Somebody with ${the} stopped under my lamp and polished a pair of glasses.`,
      dog: no ? `My dog ran up to whoever had ${the}, and did not sniff at the trouser leg. So there is no other dog.` : `There were dog hairs on ${the}. We do not have that colour.`,
    }[trait]
  return {
    hat: no ? `Somebody was grumbling about ${g} right under my balcony. I could see the parting from above. No hat.` : `Somebody was grumbling about ${g} right under my balcony. All I could see from above was the hat.`,
    glasses: no ? `Somebody told me about ${g} for an hour, eye to eye. I would have remembered glasses.` : `Somebody got so worked up about ${g} that their glasses steamed up.`,
    dog: no ? `Whoever was grumbling about ${g} is afraid of dogs and crossed the road because of ours. So: no dog.` : `Whoever was grumbling about ${g} kept stopping. At every tree. That is what one does with a dog.`,
  }[trait]
}

/** What to ask the others about, going by one's own mat. */
export function topics(m: Setting, c: Clue): string[] {
  const word = (cat: 's' | 'p' | 't' | 'q', x: number) =>
    cat === 's' ? personOf(m, x).name : cat === 'p' ? placeOf(m, x).the : cat === 't' ? thingOf(m, x).the : quarrelOf(m, x).about
  switch (c.k) {
    case 'link':
      return [word(c.a, c.x), word(c.b, c.y)]
    case 'trait':
    case 'pair':
      return [word(c.a, c.x)]
    case 'not':
      return [word(c.a, c.x)]
    case 'few':
      return c.xs.slice(0, 2).map((x) => word(c.a, x))
    case 'who':
      return [c.no ? `people with ${TRAIT[c.trait].not}` : `the ${TRAIT[c.trait].short}`]
  }
}

export const traitsOf = (m: Setting, s: number) =>
  [true, false].flatMap((yes) => (['hat', 'glasses', 'dog'] as const).flatMap((t) => (has(m.cast[s], t) === yes ? [TRAIT[t][yes ? 'short' : 'not']] : [])))
/** Everybody has two excuses for every place; which one depends on who they are. */
export const excuse = (m: Setting, s: number, p: number) => placeOf(m, p).why[(m.cast[s].length + p) % 2]
