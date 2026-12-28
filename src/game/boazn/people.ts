// Who sits in a Boazn. Regulars have a name, a history and opinions; everybody
// else is somebody who happened to walk past. All of it is data: a new regular
// is one entry here and a face in ui/boazn/faces.tsx.
import type { Good, Lure } from './types'

export interface Line {
  say: string
  /** What they want to hear, and what they don't. */
  right: string
  wrong: string
}
export interface Person {
  id: string
  name: string
  /** One line for the card: what a landlord should know. */
  quirk: string
  /** What they order, first = favourite. */
  drinks: Good[]
  /** Chance that an order is something to eat. */
  hungry: number
  /** How much a drink does: 1 = usual. */
  tender: number
  /** Chance that an old Deckel is paid. */
  honest: number
  /** Chance to ask for the Deckel. */
  broke: number
  /** Share of the bill as a tip, at best. */
  tip: number
  patience: number
  lures: Lure[]
  friends: string[]
  foes: string[]
  lines: Line[]
}

const P = (p: Partial<Person> & Pick<Person, 'id' | 'name' | 'quirk' | 'drinks'>): Person => ({
  hungry: 0.15, tender: 1, honest: 0.7, broke: 0.1, tip: 0.2, patience: 1, lures: [], friends: [], foes: [], lines: [], ...p,
})

export const REGULARS: Person[] = [
  P({
    id: 'sepp', name: 'Sepp', quirk: 'Drove the number 19 tram for 40 years. Helles, nothing else. Can’t stand Hans-Jürgen.',
    drinks: ['helles'], lures: ['cards'], friends: ['girgl'], foes: ['hansj'], patience: 1.2,
    lines: [
      { say: 'The new trams have no soul.', right: 'You could hear the old ones sing.', wrong: 'But they’re on time.' },
      { say: 'Do you know how many doors I closed in my life?', right: 'Tell me, Sepp.', wrong: 'You told me yesterday.' },
      { say: 'They want to rename my stop!', right: 'Over my dead body.', wrong: 'The new name is nice, though.' },
    ],
  }),
  P({
    id: 'gerda', name: 'Gerda', quirk: 'The first stool is hers. Has been since 1987. Anywhere else, she sulks.',
    drinks: ['weiss', 'schnaps'], lures: ['roast'], friends: ['rosi'], foes: ['luggi'],
    lines: [
      { say: 'Everything used to be better.', right: 'Even the weather.', wrong: 'The toilets weren’t.' },
      { say: 'Do I look tired?', right: 'You? You look like Saturday.', wrong: 'A little, yes.' },
      { say: 'That curtain needs washing.', right: 'You’re right. Tomorrow.', wrong: 'That curtain holds the wall up.' },
    ],
  }),
  P({
    id: 'girgl', name: 'Girgl', quirk: 'Holds his beer like nobody else and pays like nobody else: hardly ever.',
    drinks: ['helles', 'schnaps'], tender: 0.7, honest: 0.25, broke: 0.75, tip: 0.05, lures: ['cards', 'free'], friends: ['sepp'], patience: 1.3,
    lines: [
      { say: 'I’ve got a deal coming up. A big one.', right: 'Then the next one’s on you, Girgl.', wrong: 'Like the snails?' },
      { say: 'My wife says I’m never home.', right: 'She knows where you are, though.', wrong: 'She’s right.' },
      { say: 'Lend me a tenner till Monday?', right: 'Which Monday?', wrong: 'No.' },
    ],
  }),
  P({
    id: 'rosi', name: 'Rosi', quirk: 'Knows everything about everybody. What she says about tomorrow is true.',
    drinks: ['schnaps', 'weiss'], honest: 0.9, tip: 0.2, lures: ['cards', 'roast'], friends: ['gerda'],
    lines: [
      { say: 'I’m not one to talk, but…', right: 'But?', wrong: 'Then don’t.' },
      { say: 'Guess who I saw at the notary’s.', right: 'No! With whom?', wrong: 'None of our business.' },
      { say: 'You didn’t hear it from me.', right: 'Hear what? Come closer.', wrong: 'I don’t like gossip.' },
    ],
  }),
  P({
    id: 'kare', name: 'Kare', quirk: 'Has a short fuse. Don’t let him get full next to anybody, least of all Luggi.',
    drinks: ['helles', 'schnaps'], hungry: 0.2, lures: ['cards'], foes: ['luggi', 'hansj'], patience: 0.75,
    lines: [
      { say: 'What are you looking at?', right: 'At my best customer.', wrong: 'At you.' },
      { say: 'The referee was blind on Saturday!', right: 'Blind and bought.', wrong: 'It was a clear foul.' },
      { say: 'My neighbour parks on my lawn.', right: 'That’s an outrage.', wrong: 'Is there still lawn under it?' },
    ],
  }),
  P({
    id: 'luggi', name: 'Luggi', quirk: 'Two beers and he sings. The guests love it, the neighbour doesn’t.',
    drinks: ['helles', 'weiss'], tender: 1.1, lures: ['music'], friends: ['franzi'], foes: ['kare'],
    lines: [
      { say: 'I nearly was on television once.', right: 'They’d be lucky to have you.', wrong: 'On the crime show?' },
      { say: 'Shall I sing something?', right: 'Something quiet, Luggi. From the heart.', wrong: 'Please, no.' },
      { say: 'A song is like a dumpling.', right: 'Round, and it stays with you.', wrong: 'What? No it isn’t.' },
    ],
  }),
  P({
    id: 'hansj', name: 'Hans-Jürgen', quirk: 'From up north. Drinks half beer, half lemonade, and tips like a king. Sepp and Kare have opinions.',
    drinks: ['spezi', 'weiss'], honest: 1, tip: 0.6, lures: ['roast', 'music'], foes: ['sepp', 'kare'], patience: 0.8,
    lines: [
      { say: 'Where I come from, this is called a pub.', right: 'And here it’s called home.', wrong: 'Then go back there.' },
      { say: 'Did I say “Griaß di” correctly?', right: 'Like a native. From very far away.', wrong: 'No.' },
      { say: 'Is that a real stag up there?', right: 'He is. Just very patient.', wrong: 'It’s plastic.' },
    ],
  }),
  P({
    id: 'huber', name: 'Frau Dr. Huber', quirk: 'Retired judge, tips well. If it gets loud she passes sentence and leaves.',
    drinks: ['weiss', 'schnaps'], honest: 1, tip: 0.45, lures: ['roast'], friends: ['alois'], foes: ['luggi'],
    lines: [
      { say: 'In my courtroom it was quieter.', right: 'In your courtroom there was no Helles.', wrong: 'There’s the door, Your Honour.' },
      { say: 'I once sent this place’s owner to prison.', right: 'He speaks highly of you.', wrong: 'That was my father.' },
      { say: 'Objection. This glass is not full.', right: 'Sustained. I’ll top it up.', wrong: 'It is full.' },
    ],
  }),
  P({
    id: 'zenz', name: 'Zenz', quirk: 'Drives the taxi, so only Spezi. Eats for two, and takes a sleeper home for free.',
    drinks: ['spezi'], hungry: 0.5, honest: 0.9, lures: ['roast', 'music'], patience: 0.9,
    lines: [
      { say: 'You wouldn’t believe who I drove today.', right: 'Did they pay?', wrong: 'I probably wouldn’t.' },
      { say: 'Three hours at the station. Three!', right: 'Sit down. You’ve earned a warm one.', wrong: 'Try the app.' },
      { say: 'People leave the strangest things in a taxi.', right: 'What was it this time?', wrong: 'Did you find my umbrella?' },
    ],
  }),
  P({
    id: 'done', name: 'Done', quirk: 'One more coin and the machine will pay. With a slot machine, half his wages end up in it.',
    drinks: ['helles', 'spezi'], broke: 0.35, honest: 0.55, lures: ['free', 'cards'], tender: 0.9,
    lines: [
      { say: 'I can feel it. Today is the day.', right: 'You said that with such conviction.', wrong: 'It never is.' },
      { say: 'Three cherries. Three! In 1994.', right: 'The whole street heard the coins.', wrong: 'And since then?' },
      { say: 'There’s a system to it.', right: 'Don’t tell anybody.', wrong: 'Yes. You lose.' },
    ],
  }),
  P({
    id: 'alois', name: 'Father Alois', quirk: 'The parish priest. While he sits here, hardly anybody dares to fight.',
    drinks: ['schnaps', 'weiss'], honest: 0.95, tip: 0.1, lures: ['cards', 'roast'], friends: ['huber'], patience: 1.3,
    lines: [
      { say: 'This stays between us and the Lord.', right: 'He’s had worse, Father.', wrong: 'It’s on the bill, though.' },
      { say: 'I don’t see these people on Sundays.', right: 'They pray here, Father. Quietly.', wrong: 'Me neither.' },
      { say: 'Tomorrow I preach about temperance.', right: 'Then you need to know the enemy.', wrong: 'Bold.' },
    ],
  }),
  P({
    id: 'franzi', name: 'Franzi', quirk: 'Student. Broke, can’t take much, but brings life into the place: everybody around her cheers up.',
    drinks: ['weiss', 'helles', 'schnaps'], tender: 1.35, broke: 0.4, honest: 0.8, lures: ['music', 'free'], friends: ['luggi'],
    lines: [
      { say: 'I’m writing my thesis about this place.', right: 'Chapter one: the stool.', wrong: 'Please don’t.' },
      { say: 'Exam tomorrow at eight.', right: 'Then drink this one slowly.', wrong: 'So you’ll fail.' },
      { say: 'Is this vintage or just old?', right: 'It’s from before there was a difference.', wrong: 'It’s dirty.' },
    ],
  }),
]
export const STRANGERS: Person[] = [
  P({ id: 'post', name: 'The postman', quirk: 'Up since four. One or two and he’s off.', drinks: ['helles', 'spezi'], tender: 1.2 }),
  P({ id: 'plumber', name: 'The plumber', quirk: 'Hungry and thirsty, in that order.', drinks: ['helles'], hungry: 0.4, tip: 0.3 }),
  P({ id: 'tourist', name: 'A tourist', quirk: 'Wanted to see something authentic.', drinks: ['weiss', 'schnaps'], tender: 1.3, tip: 0.5, patience: 0.8 }),
  P({ id: 'bowler', name: 'A bowler', quirk: 'The rest of the club is on its way. Supposedly.', drinks: ['helles', 'schnaps'], tender: 0.9 }),
  P({ id: 'nurse', name: 'The night nurse', quirk: 'Starts at ten. Spezi, please.', drinks: ['spezi'], hungry: 0.4, tip: 0.3 }),
  P({ id: 'groom', name: 'A runaway groom', quirk: 'Doesn’t want to talk about it.', drinks: ['schnaps', 'helles'], tip: 0.5, tender: 1.1 }),
]
const ALL = new Map([...REGULARS, ...STRANGERS].map((p) => [p.id, p]))
export const person = (id: string): Person => ALL.get(id) ?? STRANGERS[0]
/** What fits under a face. */
export const short = (id: string) => person(id).name.replace(/^(Father|Frau Dr\.|The night|The|A runaway|A) /, '').replace(/^./, (c) => c.toUpperCase())
/** The name inside a sentence: other languages put an article there ("da Sepp"). */
export const within = (name: string) => `${name}##in a sentence`
export const isRegular = (id: string) => REGULARS.some((p) => p.id === id)
