// All cards and the four clubs ("Verein") that bring them. Data only; what the
// abilities do is in rules.ts, what the people look like in ui/gwand/people.tsx.
// The balance test in gwand.test.ts plays the clubs against each other: change
// a strength, and it tells you who got too strong.

export const ROWS = ['Stammtisch', 'Tanzboden', 'Musi'] as const
export type Row = 0 | 1 | 2
const TABLE: Row[] = [0]
const DANCE: Row[] = [1]
const BAND: Row[] = [2]
const EITHER: Row[] = [0, 1]

export type Ability =
  /** Sits down with the other side and brings you two cards. */
  | 'spy'
  /** Fetches somebody back who has already gone home. */
  | 'medic'
  /** Same people side by side multiply each other. */
  | 'bond'
  /** Brings everybody of the same `group` along, from hand and deck. */
  | 'muster'
  /** One more for everybody else in the row. */
  | 'cheer'
  /** Sends the strongest of the row across home, if that row is worth 10 or more. */
  | 'slap'

export type Kind = 'guest' | 'weather' | 'clear' | 'prosit' | 'watschn' | 'brotzeit' | 'roast'

export interface CardDef {
  id: string
  name: string
  kind: Kind
  /** Guests: where they may sit. Weather: the row it hits. */
  rows: Row[]
  power: number
  ability?: Ability
  group?: string
  /** Prominenz: nothing touches them but a roast. */
  star?: boolean
  /** One line under the picture. */
  line: string
}

const guest = (id: string, name: string, rows: Row[], power: number, line: string, more: Partial<CardDef> = {}): CardDef => ({
  id, name, kind: 'guest', rows, power, line, ...more,
})
const special = (id: string, name: string, kind: Kind, line: string, rows: Row[] = []): CardDef => ({ id, name, kind, rows, power: 0, line })

const LIST: CardDef[] = [
  // ---------- for everybody ----------
  special('schnee', 'Schneetreiben', 'weather', 'Snow in the beer garden. In May.', TABLE),
  special('regen', 'Platzregen', 'weather', 'The dance floor is a pond now.', DANCE),
  special('foehn', 'Föhn', 'weather', 'Warm wind from the Alps. The whole band has a headache.', BAND),
  special('himmel', 'Weißblauer Himmel', 'clear', 'As the good Lord and the tourist office intended.'),
  special('prosit', 'Ein Prosit', 'prosit', 'Everybody knows the words. There are four.'),
  special('watschn', 'Watschnbaum', 'watschn', 'It has fallen over. It always hits the biggest.'),
  special('brotzeit', 'Brotzeit', 'brotzeit', 'Come home, there is Obatzda.'),
  special('roast', 'Derblecken', 'roast', 'A roast from the pulpit. The famous laugh the loudest and die inside.'),
  guest('kini', 'Der Kini', DANCE, 10, 'Built three castles, paid for none. Sadly missed.', { star: true }),
  guest('aloisius', 'Aloisius', BAND, 7, 'An angel on duty. Should have delivered a letter in 1911.', { star: true, ability: 'medic' }),
  guest('zenzi', 'Zenzi', TABLE, 8, 'Cooks for ninety. Nobody has ever sent anything back.', { star: true }),
  guest('wolpertinger', 'Wolpertinger', EITHER, 9, 'Does not exist. Eats your pretzel anyway.', { star: true }),

  // ---------- Oberland: many, and all in step ----------
  guest('plattler', 'Schuhplattler', DANCE, 4, 'Slaps his own thighs, so that nobody else has to.', { ability: 'bond' }),
  guest('schuetz', 'Gebirgsschütz', TABLE, 3, 'Guards the mountains. Nobody has stolen one yet.', { ability: 'muster', group: 'schuetz' }),
  guest('tuba', 'Tubist', BAND, 5, 'Two of them, and the plaster comes off the church.', { ability: 'bond' }),
  guest('sennerin', 'Sennerin', DANCE, 4, 'Her herb schnapps has brought back worse cases than you.', { ability: 'medic' }),
  guest('holzknecht', 'Holzknecht', TABLE, 6, 'Fells a spruce before breakfast. Breakfast is also a spruce.'),
  guest('bergfuehrer', 'Bergführer', EITHER, 6, '"Another ten minutes." He has said so for two hours.'),
  guest('schneiderin', 'Schneiderin', DANCE, 3, 'Lets out your waistband without a word. Everybody stands taller.', { ability: 'cheer' }),
  guest('alphorn', 'Alphornbläser', BAND, 6, 'Four metres of horn, one note, no mercy.'),
  guest('preiss', 'Preiß', TABLE, 5, 'Orders a small beer. You are glad to send him over.', { ability: 'spy' }),
  guest('huberbauer', 'Der Huberbauer', TABLE, 10, 'Owns the valley, the hill and the opinion.', { star: true }),

  // ---------- Kloster: nobody is ever really gone ----------
  guest('novize', 'Novize', TABLE, 2, 'Vowed silence. Hums.', { ability: 'muster', group: 'novize' }),
  guest('braubruder', 'Braubruder', TABLE, 4, 'Beer is bread, and fasting is a question of definition.', { ability: 'bond' }),
  guest('kraeuter', 'Kräuterschwester', DANCE, 2, 'Fifty-two herbs. She will not say which one did it.', { ability: 'medic' }),
  guest('apotheker', 'Bruder Apotheker', BAND, 2, 'Prescribes a spoonful. The spoon is a ladle.', { ability: 'medic' }),
  guest('chor', 'Chorbub', BAND, 3, 'Sings like an angel, spits like a camel.', { ability: 'bond' }),
  guest('gloeckner', 'Glöckner', BAND, 6, 'WHAT?'),
  guest('organist', 'Organist', BAND, 3, 'Slips a polka into the Kyrie. Everybody notices, nobody tells.', { ability: 'cheer' }),
  guest('mesner', 'Mesner', EITHER, 4, 'Knows where the communion wine is, and how much of it was.'),
  guest('oberin', 'Schwester Oberin', DANCE, 6, 'Raises one eyebrow. The room sits up straight.'),
  guest('pilger', 'Pilger', TABLE, 4, 'On his way to Santiago. Has been "just resting" here since Easter.', { ability: 'spy' }),
  guest('barnabas', 'Bruder Barnabas', TABLE, 9, 'Speaks for two hours without notes. You are in it.', { star: true }),

  // ---------- Minga: famous friends and somebody else's bill ----------
  guest('bedienung', 'Bedienung', TABLE, 5, 'Fourteen Maß, two arms, no time for this.', { ability: 'bond' }),
  guest('schaeffler', 'Schäffler', DANCE, 3, 'Danced the plague away. Comes back every seven years to check.', { ability: 'muster', group: 'schaeffler' }),
  guest('influencer', 'Influencerin', DANCE, 4, 'Her Dirndl is a cooperation. So is her smile.', { ability: 'spy' }),
  guest('justus', 'BWL Justus', TABLE, 5, 'Has a table. Knows a guy. Is Papa paying? Papa is paying.', { ability: 'spy' }),
  guest('surferin', 'Eisbachsurferin', EITHER, 6, 'Dripping since May. Refuses a towel.'),
  guest('marktfrau', 'Marktfrau', DANCE, 7, 'You touched the tomato. You bought the tomato.'),
  guest('grantler', 'Grantler', TABLE, 7, 'Everything was better before. Before was also bad.'),
  guest('kontrolleur', 'Kontrolleur', BAND, 5, '"Tickets, please." The strongest men turn pale.', { ability: 'slap' }),
  guest('reporter', 'Klatschreporter', DANCE, 2, 'One line in his column, and everybody is somebody.', { ability: 'cheer' }),
  guest('dj', 'DJ Weißwurscht', BAND, 7, 'Only until twelve o’clock, then he goes off.'),
  guest('kindl', 'Münchner Kindl', BAND, 9, 'A monk, a child, a woman, a logo. Do not ask.', { star: true }),
  guest('stenz', 'Der Stenz', EITHER, 8, 'Open shirt, open bill. "A bisserl was geht immer."', { star: true }),

  // ---------- Franken: not Bavarian, thank you ----------
  guest('bratwurst', 'Drei im Weggla', TABLE, 4, 'Three small sausages in one roll. Never two, never four.', { ability: 'muster', group: 'bratwurst' }),
  guest('winzer', 'Winzer', DANCE, 6, 'Bottles wine in a flask that will not stand up either.', { ability: 'bond' }),
  guest('kerwabursch', 'Kerwabursch', DANCE, 5, 'Put up the village tree. Sleeps under it, so nobody steals it.', { ability: 'bond' }),
  guest('lebkuchen', 'Lebkuchenbäckerin', DANCE, 4, 'One bite, and it is Christmas. Even for the fallen.', { ability: 'medic' }),
  guest('rauchbier', 'Rauchbierbrauer', BAND, 6, 'Beer that tastes of ham. After the third they carry the strongest out.', { ability: 'slap' }),
  guest('nachtwaechter', 'Nachtwächter', TABLE, 8, 'Hear, ye people: it is ten, and you are still here.'),
  guest('karpfen', 'Karpfen', BAND, 7, 'Months with an R only. Sings with his mouth wide open.'),
  guest('zwetschgen', 'Zwetschgenmännla', DANCE, 3, 'A little man made of prunes. Brings luck, keeps for years.', { ability: 'cheer' }),
  guest('prinz', 'Faschingsprinz', EITHER, 6, 'Rules for one week and needs fifty-one to recover.'),
  guest('oberbayer', 'Oberbayer', DANCE, 5, 'Sent over as a gesture of peace. They can keep him.', { ability: 'spy' }),
  guest('duerer', 'Der Dürer', TABLE, 10, 'Painted a hare. Everybody has the hare.', { star: true }),
  guest('christkind', 'Christkind', BAND, 9, 'Elected for two years. Opens the market, closes every argument.', { star: true }),
]

export const CARDS: Readonly<Record<string, CardDef>> = Object.fromEntries(LIST.map((c) => [c.id, c]))
export const card = (id: string): CardDef => CARDS[id]

export const VEREINE = ['oberland', 'kloster', 'minga', 'franken'] as const
export type VereinId = (typeof VEREINE)[number]

export interface Verein {
  id: VereinId
  name: string
  /** How it plays, in one line. */
  style: string
  /** Works all by itself, the whole game. */
  power: string
  leader: { name: string; does: string; needs: 'row' | 'gone' | 'sky' | null }
  /** Card id → how many. */
  deck: Readonly<Record<string, number>>
}

export const VEREIN: Readonly<Record<VereinId, Verein>> = {
  oberland: {
    id: 'oberland',
    name: 'Oberland',
    style: 'Strong in groups. Put the same people side by side.',
    power: 'When you win a round, you draw a card.',
    leader: { name: 'The Mayor', does: 'Taps a keg: Ein Prosit in one of your rows.', needs: 'row' },
    deck: {
      plattler: 3, schuetz: 3, tuba: 2, sennerin: 1, holzknecht: 1, bergfuehrer: 1, schneiderin: 1, alphorn: 1, preiss: 1,
      huberbauer: 1, zenzi: 1, wolpertinger: 1,
      prosit: 1, brotzeit: 1, watschn: 1, himmel: 1, foehn: 1, regen: 1,
    },
  },
  kloster: {
    id: 'kloster',
    name: 'Kloster',
    style: 'Whoever goes home comes back. Be patient.',
    power: 'After every round one of your guests stays, drawn by lot.',
    leader: { name: 'The Abbot', does: 'Takes a guest who has gone home back into your hand, but never Prominenz.', needs: 'gone' },
    deck: {
      novize: 3, braubruder: 2, kraeuter: 1, apotheker: 1, chor: 2, gloeckner: 1, organist: 1, mesner: 1, oberin: 1, pilger: 1,
      barnabas: 1, aloisius: 1,
      roast: 1, prosit: 1, brotzeit: 1, himmel: 1, schnee: 1, regen: 1,
    },
  },
  minga: {
    id: 'minga',
    name: 'Minga',
    style: 'Famous friends, and spies who fill your hand.',
    power: 'A draw counts as a win for you.',
    leader: { name: 'The Festwirt', does: 'Finds you a place in the tent: draw a card.', needs: null },
    deck: {
      bedienung: 2, schaeffler: 3, influencer: 1, justus: 1, surferin: 1, marktfrau: 1, grantler: 1, kontrolleur: 1, reporter: 1, dj: 1,
      kindl: 1, stenz: 1, kini: 1,
      prosit: 1, brotzeit: 1, watschn: 1, himmel: 1, foehn: 1, schnee: 1,
    },
  },
  franken: {
    id: 'franken',
    name: 'Franken',
    style: 'Bring bad weather. Yours mind it only half as much.',
    power: 'Weather halves your guests. Everybody else drops to 1.',
    leader: { name: 'The Wine Queen', does: 'Orders the weather: any of the three, or a clear sky.', needs: 'sky' },
    deck: {
      bratwurst: 3, winzer: 2, kerwabursch: 3, lebkuchen: 1, rauchbier: 1, nachtwaechter: 1, karpfen: 1, zwetschgen: 1, prinz: 1, oberbayer: 1,
      duerer: 1, christkind: 1,
      wolpertinger: 1, prosit: 1, brotzeit: 1, schnee: 1, regen: 1, foehn: 1,
    },
  },
}

/** The weather cards by the row they hit, then the clear sky: what the Wine Queen chooses from. */
export const SKY = ['schnee', 'regen', 'foehn', 'himmel'] as const

export const ABILITY: Readonly<Record<Ability, { name: string; text: string }>> = {
  spy: { name: 'Spy', text: 'Sits down with the others and counts for them. You draw two cards.' },
  medic: { name: 'Pick-me-up', text: 'Brings back one of your guests who has gone home, but never Prominenz.' },
  bond: { name: 'Spezln', text: 'Two of them in a row count double each, three count triple.' },
  muster: { name: 'Procession', text: 'Brings all the others along, from your hand and your deck.' },
  cheer: { name: 'Life of the party', text: 'Everybody else in the row gets one more.' },
  slap: { name: 'Bouncer', text: 'Sends the strongest guest in the row opposite home, if that row is worth 10 or more.' },
}

const KIND_TEXT: Readonly<Record<Exclude<Kind, 'guest' | 'weather'>, string>> = {
  clear: 'Ends all bad weather.',
  prosit: 'One of your rows counts double for this round. Prominenz does not sing along.',
  watschn: 'Sends the strongest guests home, on both sides. Yours too.',
  brotzeit: 'Take one of your guests back into your hand, to play them again later. Prominenz stays seated.',
  roast: 'One guest over there is worth only 1 from now on. The only thing that works on Prominenz.',
}

/** How hard the weather hits. Franken only mind it by half, so say so wherever they are at the table. */
export const drops = (at: readonly VereinId[] = []) =>
  at.length && at.every((v) => v === 'franken') ? 'counts only half' : at.includes('franken') ? 'drops to 1, Franken only to half' : 'drops to 1'

/** Where a row is, by row. */
export const THE = ['at the Stammtisch', 'on the Tanzboden', 'with the Musi']
/** Everything a card can say about itself, for the translations. */
export const DOES = [
  ...THE, 'counts only half', 'drops to 1, Franken only to half', 'drops to 1', 'Everybody {place} {drops}, on both sides, for this round.',
  'Prominenz: no weather, no Prosit, no Watschn touches them.', ...Object.values(KIND_TEXT), ...Object.values(ABILITY).flatMap((a) => [a.name, a.text]),
]
type Say = (text: string, vars?: Record<string, string>) => string
const english: Say = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k])

/** What a card does, in plain words. `at`: the clubs at this table. `say` puts it into another language. */
export function doing(c: CardDef, at?: readonly VereinId[], say: Say = english): string {
  if (c.kind === 'weather') return say('Everybody {place} {drops}, on both sides, for this round.', { place: say(THE[c.rows[0]]), drops: say(drops(at)) })
  if (c.kind !== 'guest') return say(KIND_TEXT[c.kind])
  const what = c.ability ? say(ABILITY[c.ability].text) : ''
  return c.star ? `${say('Prominenz: no weather, no Prosit, no Watschn touches them.')}${what && ` ${what}`}` : what
}
