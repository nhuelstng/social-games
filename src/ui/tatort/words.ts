// The village. Every text is about one person, place or thing and has to go with all
// the others: that everybody left with `mark` on them, for example, is what most clues are made of.
// All of it is English; what is shown goes through `t` (say.ts), and the books are in src/lang.
import type { Person, Place, Thing, Trait } from '../../game/tatort/data'

interface PersonText {
  /** What everybody calls them, and what the clues say. */
  name: string
  full: string
  job: string
  she: boolean
  about: string
  /** Why they are not here tonight. */
  away: string
  /** The last word, if it was them. */
  last: string
}

export const PERSON: Record<Person, PersonText> = {
  vroni: {
    name: 'Vroni', full: 'Vroni Huber', job: 'postwoman', she: true,
    about: 'Reads every postcard before she delivers it. For safety.',
    away: 'is still on her round. It is a long postcard.',
    last: 'I would have sent a card first. But you know how long the post takes.',
  },
  loisl: {
    name: 'Loisl', full: 'Loisl Kranz', job: 'sexton', she: false,
    about: 'Rings the bells by feeling. Noon has been at half past ten before.',
    away: 'is up a ladder in the church with a light bulb.',
    last: 'I rang the bell for it. Nobody noticed. Nobody ever does.',
  },
  burgl: {
    name: 'Burgl', full: 'Burgl Stangl', job: 'baker', she: true,
    about: 'The angrier she is, the more salt is on the pretzels. Today they are white.',
    away: 'has to be up at two and went to bed.',
    last: 'Come by in the morning, all of you. The pretzels are on me. Mind the salt.',
  },
  pfnuer: {
    name: 'Pfnür', full: 'Dr. Ignaz Pfnür', job: 'vet', she: false,
    about: 'Also treats people, if they hold still.',
    away: 'is with a cow. It is twins.',
    last: 'It hardly hurt. I say that to the cows as well.',
  },
  zenz: {
    name: 'Zenz', full: 'Zenz Obermoser', job: 'pensioner', she: true,
    about: 'Eighty-four. Hears nothing, knows everything.',
    away: 'says she did not hear the invitation.',
    last: 'I am eighty-four. What will you do, send me to bed without supper?',
  },
  girgl: {
    name: 'Girgl', full: 'Girgl Haslinger', job: 'mole catcher', she: false,
    about: 'Has never seen a mole. Says that is how good he is.',
    away: 'has seen something move under the lawn.',
    last: 'And you all kept looking at the ground.',
  },
  fanny: {
    name: 'Fanny', full: 'Fanny Edlinger', job: 'choir leader', she: true,
    about: 'Sings louder as soon as somebody else is talking.',
    away: 'has choir practice. The whole valley knows.',
    last: 'And now all together, please. In E flat.',
  },
  bartl: {
    name: 'Bartl', full: 'Bartl Riedmair', job: 'fire captain', she: false,
    about: 'The last real fire was in 1987. He misses it.',
    away: 'is polishing the fire engine. The left side.',
    last: 'At least the siren got some use.',
  },
  rosa: {
    name: 'Rosa', full: 'Rosa Zirngibl', job: 'hairdresser', she: true,
    about: 'Knows one haircut and every secret.',
    away: 'has a perm that cannot be left alone.',
    last: 'All my life I told everybody everything. The one time I keep quiet, it comes out anyway.',
  },
  korbinian: {
    name: 'Korbinian', full: 'Father Korbinian', job: 'priest', she: false,
    about: 'Forgives everything. Forgets nothing.',
    away: 'is writing a sermon about people like us.',
    last: 'I have confessed already. To myself. I was very strict.',
  },
  toni: {
    name: 'Toni', full: 'Toni Gschwendtner', job: 'ski instructor', she: false,
    about: 'Ski instructor all year round. In summer he explains it.',
    away: 'is waiting on the slope for snow.',
    last: 'It is all in the hips. I have been saying so for years.',
  },
  lena: {
    name: 'Lena', full: 'Lena Moosrainer', job: 'farmer', she: true,
    about: 'Forty cows, all with names. One is called after her ex.',
    away: 'has forty cows to say good night to.',
    last: 'Somebody has to milk at five. Can we do the arrest after that?',
  },
  schorsch: {
    name: 'Schorsch', full: 'Schorsch Wimmer', job: 'gamekeeper', she: false,
    about: 'Has been after the same stag since 2003. They are friends now.',
    away: 'is meeting the stag.',
    last: 'The stag would have understood.',
  },
  traudl: {
    name: 'Traudl', full: 'Traudl Bichler', job: 'teacher', she: true,
    about: 'Taught the whole village to read. In some cases she regrets it.',
    away: 'has two piles of homework and a bottle of red to get through.',
    last: 'I only ask that you write it down without spelling mistakes.',
  },
  hias: {
    name: 'Hias', full: 'Hias Angerer', job: 'shepherd', she: false,
    about: 'Counts sheep for a living and keeps falling asleep at it.',
    away: 'got as far as sheep number forty.',
    last: 'I counted to a hundred first, to calm down. At sixty I fell asleep. Then I did it.',
  },
  levke: {
    name: 'Levke', full: 'Levke Petersen', job: 'the new one', she: true,
    about: 'Moved here from Hamburg in 1991. Still the new one.',
    away: 'was not told that we meet tonight. Again.',
    last: 'Over thirty years I have lived here. Now at last you all know my name.',
  },
}

interface PlaceText {
  name: string
  the: string
  at: string
  /** What people have on them who come from there. */
  mark: string
  /** How one can tell that it did not happen there. Somebody was there, all the same. */
  quiet: string
  /** What somebody was doing there and would rather not say. */
  why: [string, string]
}

export const PLACE: Record<Place, PlaceText> = {
  boathouse: {
    name: 'boathouse', the: 'the boathouse', at: 'in the boathouse', mark: 'wet feet',
    quiet: 'The ducks in the boathouse put up with one visitor. At two they scream. Nobody heard a scream.',
    why: ['I practise rowing there, on dry land. I cannot swim, and everybody thinks I can.', 'I was feeding the swan. There is a sign that says one must not. I put up the sign.'],
  },
  belfry: {
    name: 'belfry', the: 'the belfry', at: 'up in the belfry', mark: 'a ringing in the ears',
    quiet: 'With two people on it, the old floor of the belfry sets off the big bell. The big bell kept quiet.',
    why: ['It is the only spot with a signal. I was voting for a singing show. Eleven times.', 'I had binoculars. I only wanted to see who has the new garden furniture.'],
  },
  smithy: {
    name: 'smithy', the: 'the smithy', at: 'in the smithy', mark: 'soot up to the elbows',
    quiet: 'There is a tower of two hundred horseshoes in the smithy, for a bet. It is still standing. A quarrel would have brought it down.',
    why: ['I was grilling a sausage over the forge. I am supposed to be on a diet.', 'I was melting down the cup I won in 2012. It said "participant" on it.'],
  },
  hayloft: {
    name: 'hayloft', the: 'the hayloft', at: 'in the hayloft', mark: 'hay in the hair',
    quiet: 'The hay in the hayloft is stacked so badly that one sneeze brings it all down. It is still up.',
    why: ['I was hiding from the choir. They need a second tenor, and they know where I live.', 'I was reading a romance. The one with the count and the stable girl. I cried at the end.'],
  },
  cheese: {
    name: 'cheese cellar', the: 'the cheese cellar', at: 'in the cheese cellar', mark: 'a smell of old cheese',
    quiet: 'Sixty wheels of cheese stand on edge in the cheese cellar. All sixty were still standing in the morning.',
    why: ['I was talking to the Emmentaler. It is a good listener.', 'I had a spoon. I make the holes a little bigger every week, and nobody has noticed since 2015.'],
  },
  sauna: {
    name: 'sauna', the: 'the sauna', at: 'in the sauna', mark: 'a face like a boiled crayfish',
    quiet: 'The glass door of the sauna falls out when anybody so much as raises their voice. It is still in.',
    why: ['I was there in my winter coat. My heating has been broken since October, and I am too proud to say so.', 'I was drying my washing. It is quick, and everything smells of birch.'],
  },
  confessional: {
    name: 'confessional', the: 'the confessional', at: 'in the confessional', mark: 'the pattern of the little grille on one cheek',
    quiet: 'Every word said in the confessional can be heard by the ladies who do the church flowers. All they heard was snoring.',
    why: ['I was asleep. It is dark, it is quiet, and nobody dares to knock.', 'I sat on the wrong side. I just wanted to hear something new for once.'],
  },
  alley: {
    name: 'bowling alley', the: 'the bowling alley', at: 'at the bowling alley', mark: 'a squashed thumb',
    quiet: 'The machine at the bowling alley counts every bang by itself. That night it counted nine pins and nothing else.',
    why: ['I was moving the pins closer together. Our team has not won since 2011.', 'I was playing against myself. I lost, and I had cheated.'],
  },
  bees: {
    name: 'bee house', the: 'the bee house', at: 'at the bee house', mark: 'three fresh bee stings',
    quiet: 'The bees cannot stand shouting. At the bee house they hummed all evening, in the best of moods.',
    why: ['I sing to the bees. They are the only ones who have never asked me to stop.', 'I had an empty jar and a spoon. Let us say I was borrowing.'],
  },
  fire: {
    name: 'fire station', the: 'the fire station', at: 'at the fire station', mark: 'water in both boots',
    quiet: 'At the fire station the alarm goes off as soon as a second person coughs. It is new. It was silent.',
    why: ['I was sliding down the pole. Fourteen times. I would do it again.', 'I was sitting in the fire engine and making the noise with my mouth.'],
  },
  greenhouse: {
    name: 'greenhouse', the: 'the greenhouse', at: 'in the greenhouse', mark: 'a tomato in every pocket',
    quiet: 'The greenhouse has four hundred panes of glass. I counted them the next morning. Four hundred.',
    why: ['I was tying tomatoes from the supermarket to my plants. People had begun to ask.', 'I was playing cards with the geraniums. They let me win.'],
  },
  museum: {
    name: 'museum', the: 'the village museum', at: 'in the village museum', mark: 'a smell of mothballs',
    quiet: 'The dust in the village museum is older than the exhibits. One person had walked through it, and nobody had fallen into it.',
    why: ['I was lying in the farmer\'s bed from 1780. It is the best mattress in the village.', 'I was bringing back a spoon that my grandfather stole there. By mistake I now have a fork as well.'],
  },
}

interface ThingText {
  name: string
  the: string
  /** What it leaves on the person who carries it. */
  mark: string
  /** How one can tell that it was not done with this. */
  clean: string
  /** Why somebody had it with them. */
  why: string
  /** How it went. */
  blow: string
}

export const THING: Record<Thing, ThingText> = {
  tuba: {
    name: 'tuba', the: 'the tuba', mark: 'a red ring around the mouth',
    clean: 'I looked at the tuba next morning. Not one new dent, and I know all the old ones by name.',
    why: 'I am learning it in secret, for the jubilee. It is not going well.',
    blow: 'The tuba gave one last low note. Some say it was the most beautiful it ever played.',
  },
  ladle: {
    name: 'soup ladle', the: 'the soup ladle', mark: 'goulash up the sleeve',
    clean: 'The soup ladle was still full. Nobody hits anything with a full ladle. Not with that goulash.',
    why: 'You never know when there is soup.',
    blow: 'The ladle went "bong". The soup of the day was cancelled.',
  },
  trout: {
    name: 'frozen trout', the: 'the frozen trout', mark: 'fish scales on the gloves',
    clean: 'The frozen trout still has its nose. After a proper blow, the nose is the first thing to go.',
    why: 'I told everybody I caught it myself. It has a barcode, and I was looking for somewhere to lose it.',
    blow: 'By midnight the weapon had thawed. It was eaten with parsley butter before anybody thought of it.',
  },
  stone: {
    name: 'curling stone', the: 'the curling stone', mark: 'one arm longer than the other',
    clean: 'The curling stone leaves a hole in whatever it lands on, and in the floor under that. There was no hole in the floor.',
    why: 'It is my foot warmer. One puts it on the stove first.',
    blow: 'The curling stone slid beautifully. On the ice it would have been the winner.',
  },
  pretzel: {
    name: 'stale pretzel', the: 'the stale pretzel', mark: 'salt all down the front',
    clean: 'The stale pretzel has not lost a single grain of salt. I counted, there was nothing on television.',
    why: 'I have been working on it since Candlemas. I am nearly through the first bend.',
    blow: 'The pretzel was from February and as hard as the north face of the Watzmann. It did not even crumble.',
  },
  cowbell: {
    name: 'cowbell', the: 'the cowbell', mark: 'a soft clonk at every step',
    clean: 'One blow with the cowbell, and the whole valley sits up in bed. The whole valley slept.',
    why: 'My family wants to be able to hear where I am.',
    blow: 'The cowbell rang once. Three cows came home.',
  },
  gnome: {
    name: 'garden gnome', the: 'the garden gnome', mark: 'red paint on the fingers',
    clean: 'The garden gnome still has its fishing rod, and that breaks off if you only look at it.',
    why: 'It is not mine. I was helping it to a better garden.',
    blow: 'The gnome went on smiling. Everybody agrees that this was the worst part.',
  },
  clock: {
    name: 'cuckoo clock', the: 'the cuckoo clock', mark: 'a coat that went "cuckoo"',
    clean: 'The cuckoo clock has not been a minute out since. After a blow like that, the cuckoo would come out backwards.',
    why: 'It is from the Black Forest. I did not want to be seen with it.',
    blow: 'The cuckoo called nine times. Then, quietly, once more.',
  },
  accordion: {
    name: 'accordion', the: 'the accordion', mark: 'a pinched thumb and a plaster on it',
    clean: 'You cannot swing the accordion without a terrible chord. I have good ears. There was no chord.',
    why: 'I was going to serenade somebody. Then I saw that the light was already out.',
    blow: 'It was a clean C major. Nobody had expected that.',
  },
  salami: {
    name: 'salami', the: 'the salami', mark: 'a cloud of garlic',
    clean: 'The salami was as straight as a candle next morning. After a blow like that it would have a bend.',
    why: 'Officially I have been a vegetarian since New Year.',
    blow: 'It was the good salami, the one from the shop window. The butcher wept.',
  },
  ski: {
    name: 'left ski', the: 'the left ski', mark: 'ski wax on the fingers',
    clean: 'The left ski got stuck in every door that evening. To hit anything with it, one needs a run-up.',
    why: 'I have been looking for the right one since 1996.',
    blow: 'It was the left ski. The right one has never been found.',
  },
  hymnal: {
    name: 'big hymn book', the: 'the big hymn book', mark: 'candle wax on the cuffs',
    clean: 'There is a pressed edelweiss in the big hymn book, from 1911. One knock, and it is crumbs. It is not crumbs.',
    why: 'I cut a hole in it, years ago, for my sandwich.',
    blow: 'The hymn book fell open at number 257, all twelve verses of it.',
  },
}

/** `the` and `without` are for asking: "Who knows anything about …?" */
export const TRAIT: Record<Trait, { yes: string; no: string; short: string; not: string; the: string; without: string }> = {
  hat: { yes: 'wears a hat', no: 'does not wear a hat', short: 'hat', not: 'no hat', the: 'the hat', without: 'people with no hat' },
  glasses: { yes: 'wears glasses', no: 'does not wear glasses', short: 'glasses', not: 'no glasses', the: 'the glasses', without: 'people with no glasses' },
  dog: { yes: 'has a dog', no: 'does not have a dog', short: 'dog', not: 'no dog', the: 'the dog', without: 'people with no dog' },
}
