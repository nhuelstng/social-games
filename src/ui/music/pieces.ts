// What the jukebox can play. The tunes are written like Plattln's songs, see the head of
// `game/plattln/songs.ts`; bars with eight eighths are in 4/4. All of it was written for
// these games. A new piece is one entry here.
import { type Inst, type Song, SONGS, type Tune } from '../../game/plattln/songs'
import type { How } from './arrange'

export type StyleId = 'blasmusi' | 'wirtshaus' | 'stubn' | 'schleich'
export const STYLES: readonly { id: StyleId; name: string; about: string }[] = [
  { id: 'blasmusi', name: 'Blasmusi', about: 'Brass band, marches and polkas' },
  { id: 'wirtshaus', name: 'Wirtshaus', about: 'Accordion at the next table' },
  { id: 'stubn', name: 'Stubnmusi', about: 'Zither and Hackbrett, quiet' },
  { id: 'schleich', name: 'Auf Zehaspitzn', about: 'On tiptoe, for bluffing' },
]

export interface Piece extends Tune {
  id: string
  style: StyleId
  /** How the accompaniment goes. */
  comp: NonNullable<How['style']>
  /** Others who may take the tune when it comes round again. */
  more: readonly Inst[]
}

/** One of Plattln's songs, taken over by the jukebox. */
const from = (id: Song['id'], style: StyleId, more: readonly Inst[], change: Partial<Piece> = {}): Piece => {
  const { name, bpm, key, a, b, c, trio, band } = SONGS.find((s) => s.id === id)!
  return { id, style, comp: 'oompah', more, name, bpm, key, a, b, ...(c && { c, trio }), band, ...change }
}

export const PIECES: readonly Piece[] = [
  // ---------- brass ----------
  from('marsch', 'blasmusi', ['clarinet', 'flugel']),
  from('polka', 'blasmusi', ['clarinet', 'flugel'], { bpm: 108 }),
  from('galopp', 'blasmusi', ['trumpet', 'clarinet'], { bpm: 130 }),
  {
    id: 'festzelt', name: 'Reihe siebn, Tisch drei', style: 'blasmusi', comp: 'oompah', bpm: 104, key: -1,
    a: 'g4,g4 > C e5 -,e5 c5 g4 | C e5 g5 e5 - | G d5 -,d5 b4 g4 | G d5 f5 d5 - | C e5 -,e5 c5 e5 | F a5 g5,f5 a5 c6 | G b5 g5 f5 d5 | C c5 - c5 .',
    b: 'F c5 f5 a5 f5 | F a5 - f5 - | C g4 c5 e5 g5 | C g5 - e5 - | D d5 f#5 a5 f#5 | G g5 - d5 - | G f5,e5 d5,c5 b4 d5 | C c5 - . .',
    more: ['clarinet', 'flugel'],
    band: { a: 'trumpet', b: 'flugel', second: 'flugel', pah: 'horns', fill: 'clarinet', drums: 'kit' },
  },
  // ---------- the inn ----------
  from('landler', 'wirtshaus', ['clarinet', 'zither']),
  from('boarisch', 'wirtshaus', ['accordion', 'flugel']),
  from('jodler', 'wirtshaus', ['clarinet', 'accordion']),
  {
    id: 'letzte', name: 'De letzte Maß', style: 'wirtshaus', comp: 'oompah', bpm: 122, key: 0,
    a: 'g4 > C e5 - - d5 e5 - | A g5 - - e5 c#5 - | Dm f5 - - e5 d5 - | G d5 - b4 - g4 - | G f5 - - d5 b4 - | C e5 - g5 - e5 - | G d5 - - e5 b4 - | C c5 - - - . .',
    b: 'F a5 - - g5 a5 - | C g5 - e5 - - - | G f5 - - e5 f5 - | C e5 - c5 - - - | A e5 - c#5 - g5 - | Dm f5 - d5 - - - | G b4 - d5 - f5 - | C e5 - c5 - . .',
    more: ['clarinet', 'accordion'],
    band: { a: 'accordion', b: 'clarinet', second: 'accordion', pah: 'guitar', fill: 'zither', drums: 'soft' },
  },
  {
    id: 'halbe', name: 'No a Halbe', style: 'wirtshaus', comp: 'oompah', bpm: 118, key: -3,
    a: 'C c5,d5 e5 g5 e5 | C c5 g4 c5 - | F a5 f5,g5 a5 f5 | C g5 - e5 - | G d5,e5 f5 d5 b4 | C e5,f5 g5 e5 c5 | G g5 f5,e5 d5 b4 | C c5 g4 c5 .',
    b: 'G g4,a4 b4 d5 b4 | G d5 - g5 - | C c5,d5 e5 g5 e5 | C g5 - c6 - | A e5 c#5 e5 g5 | Dm f5 - a5 - | G g5,f5 d5 b4 d5 | C c5 - c5 .',
    more: ['accordion', 'hackbrett'],
    band: { a: 'accordion', b: 'clarinet', second: 'accordion', pah: 'guitar', fill: 'accordion', drums: 'soft' },
  },
  // ---------- the parlour ----------
  {
    id: 'kachel', name: 'Am Kachelofen', style: 'stubn', comp: 'pluck', bpm: 96, key: -3,
    a: 'C e5 - - g5 e5 c5 | G d5 - - - - - | G f5 - - d5 b4 - | C e5 - - - - - | F a5 - - f5 c5 - | C g5 - - e5 c5 - | G d5 - e5 d5 b4 - | C c5 - - - - -',
    b: 'Am e5 - a4 - e5 - | E d5 - g#4 - d5 - | Am c5 - - b4 a4 - | E b4 - - - e5 - | F f5 - c5 - f5 - | C e5 - g4 - e5 - | G d5 - - c5 b4 - | C c5 - - - - -',
    more: ['clarinet', 'hackbrett'],
    band: { a: 'zither', b: 'zither', second: 'zither', pah: 'guitar', bass: 'guitar', fill: 'hackbrett' },
  },
  {
    id: 'schnee', name: 'Es schneibt', style: 'stubn', comp: 'pluck', bpm: 112, key: 2,
    a: 'Am a4 c5 e5 a5 e5 c5 | F a4 c5 f5 a5 f5 c5 | C g4 c5 e5 g5 e5 c5 | G g4 b4 d5 g5 - - | Dm a4 d5 f5 a5 f5 d5 | Am c5 e5 a5 c6 - - | E b5 g#5 e5 d5 b4 g#4 | Am a4 - - - - -',
    b: 'C e5 - g5 - - - | G d5 - g5 - - - | Am c5 - e5 - a5 - | E g#5 - e5 - - - | F a5 - g5 - f5 - | Dm f5 - e5 - d5 - | E d5 - b4 - g#4 - | Am a4 - - - - -',
    more: ['hackbrett', 'zither'],
    band: { a: 'hackbrett', b: 'zither', second: 'zither', pah: 'guitar', bass: 'guitar' },
  },
  {
    id: 'bach', name: 'Da Bach hinterm Haus', style: 'stubn', comp: 'pluck', bpm: 76, key: -1,
    a: 'g4 > C c5,e5 g5 e5 c5 | F f5,a5 c6 a5 f5 | C g5 e5,d5 c5 e5 | G d5 - - g4 | C c5,e5 g5 e5 c5 | Dm d5,f5 a5 f5 d5 | G g5 f5,d5 b4 d5 | C c5 - - .',
    b: 'G b4 - d5 g5 | C e5 - c5 - | A c#5 - e5 g5 | Dm f5 - d5 - | F a5 -,g5 f5 a5 | C g5 -,f5 e5 c5 | G d5 b4,c5 d5 b4 | C c5 - - .',
    more: ['zither', 'clarinet'],
    band: { a: 'hackbrett', b: 'clarinet', second: 'zither', pah: 'guitar', bass: 'guitar', fill: 'zither' },
  },
  // ---------- in the dark ----------
  {
    id: 'zehen', name: 'De knarzende Stiagn', style: 'schleich', comp: 'sneak', bpm: 108, key: -2,
    a: 'Am a4 . c5 . e5 - - d#5 | Am e5 . c5 . a4 . . . | Dm d5 . f5 . a5 - - g#5 | Dm a5 . f5 . d5 . . . | E e5 . g#5 . b5 - - a5 | E g#5 . e5 . d5 . b4 . | E b4 . d5 . g#4 . . . | Am a4 . . . a4 . . .',
    b: 'F f5 - - e5 f5 - a5 - | C e5 - - d5 e5 - g5 - | Dm d5 - - c5 d5 - f5 - | Am c5 - - b4 c5 - e5 - | Dm f5 - a5 - f5 - d5 - | Am e5 - c5 - a4 - - - | B d#5 - f#5 - a5 - f#5 - | E g#5 - - - e5 . . .',
    more: ['spiel', 'pizz'],
    band: { a: 'clarinet', b: 'zither', second: 'pizz', pah: 'pizz', bass: 'pizz', fill: 'spiel', drums: 'brush' },
  },
  {
    id: 'fuchs', name: 'Da Fuchs geht um', style: 'schleich', comp: 'sneak', bpm: 126, key: 0,
    a: 'Am e5 . c5 . a4 . | E e5 . b4 . g#4 . | Am c5 . e5 . a5 . | Dm f5 - - - d5 . | Dm a5 . f5 . d5 . | Am e5 . c5 . a4 . | E b4 c5 d5 . g#4 . | Am a4 - - - . .',
    b: 'Am a4 - - b4 c5 d5 | Am e5 - - - - - | B f#5 - - e5 d#5 b4 | E e5 - - - g#5 - | Dm a5 - - g5 f5 e5 | Am e5 - - d5 c5 - | E b4 - g#4 - d5 - | Am a4 - - - . .',
    more: ['hackbrett', 'pizz'],
    band: { a: 'spiel', b: 'clarinet', second: 'pizz', pah: 'guitar', bass: 'pizz', fill: 'spiel', drums: 'brush' },
  },
  {
    id: 'tuer', name: 'Zwischn zwoa Türn', style: 'schleich', comp: 'sneak', bpm: 116, key: 3,
    a: 'Am a4 - - b4 c5 - a4 - | E g#4 - - a4 b4 - e4 - | E b4 - - c5 d5 - b4 - | Am c5 - - - a4 - - - | Dm d5 - - e5 f5 - d5 - | Am c5 - - d5 e5 - a5 - | E g#5 - e5 - d5 - b4 - | Am a4 - . . a4 . . .',
    b: 'C g5 . e5 . g5 - - . | G f5 . d5 . b4 - - . | C e5 . c5 . e5 - - . | E d5 . b4 . g#4 - - . | F a4 - c5 - f5 - a5 - | Am e5 - - d5 c5 - a4 - | B b4 - d#5 - f#5 - a5 - | E g#5 - - - e5 . . .',
    more: ['zither', 'clarinet'],
    band: { a: 'clarinet', b: 'spiel', second: 'pizz', pah: 'guitar', bass: 'pizz', fill: 'spiel', drums: 'brush' },
  },
]
export const styleOf = (id: string) => STYLES.find((s) => s.id === id)

/** What suits a game, for everybody who does not want to choose. */
const SUITS: Record<string, StyleId> = {
  // cards
  schafkopf: 'stubn', gwand: 'stubn', watten: 'stubn',
  // bluffing, and secrets
  imposter: 'schleich', geheimrat: 'schleich', wolpertinger: 'schleich', tatort: 'schleich', rauhnacht: 'schleich',
  // drawing, writing, thinking
  'stille-post': 'stubn', gmoa: 'stubn', bockerl: 'stubn', schmarrn: 'wirtshaus',
  // work and beer
  boazn: 'wirtshaus', kuchlchaos: 'wirtshaus', eisstock: 'wirtshaus', hock: 'wirtshaus',
  // everything loud
  kart: 'blasmusi', wiesn: 'blasmusi', bavaria: 'blasmusi', fortress: 'blasmusi', maibaum: 'blasmusi',
}
/** For a game nobody has thought about yet. */
export const suits = (game: string): StyleId => (Object.hasOwn(SUITS, game) ? SUITS[game] : 'wirtshaus')
export const SUITED = Object.keys(SUITS)
