// The music, as data: tunes, bars, who plays, and what to slap when. Everything here
// follows from the song alone, so every device plays the same thing and the host knows
// how many slaps there were. All tunes were written for this game.
//
// A tune is eight bars in eighths: chord, then six tokens for a 3/4 bar or four for a
// 2/4 bar. `-` holds the note, `.` is a rest. A Zwiefacher simply mixes the two.
//   c#5       sharps, where the chord wants them
//   c5,d5     two sixteenths in one eighth, so `c5 -,d5` is a dotted eighth and a sixteenth
//   g4 > ...  what stands before the `>` are pick-up notes: they sound at the end of
//             whatever bar comes before the tune
// Tunes are written in C, or in A minor, and `key` moves them. A third tune `c` may sit
// in a key of its own (`trio`). `form` says what comes after what: tunes, and `*` for a
// figure. The last tune of a song is always a little faster.
// Slaps use the same grid, one character per eighth:
//   0 left shoe, 1 left thigh, 2 right thigh, 3 right shoe, c clap, . nothing
//
// The order of SONGS is part of the slaps (`chart`): add new songs at the end.

export const LEVELS = ['easy', 'normal', 'hard'] as const
export type Level = (typeof LEVELS)[number]
export type SongId = 'landler' | 'polka' | 'zwiefach' | 'galopp' | 'boarisch' | 'wind' | 'marsch' | 'jodler' | 'tuba' | 'verzwickt'

/** Chords by name. G, A, B, D and E come with their seventh: they always want to go somewhere. */
export type Chord = 'C' | 'F' | 'G' | 'A' | 'B' | 'D' | 'E' | 'Am' | 'Dm'
/** Who can play. How they sound is in `ui/music/instruments.ts`. */
export type Inst = 'accordion' | 'clarinet' | 'trumpet' | 'flugel' | 'horns' | 'tuba' | 'voice' | 'zither' | 'hackbrett' | 'guitar' | 'pizz' | 'spiel'
export interface Band {
  /** Who has the tune in each part, and in the very last one. */
  a: Inst
  b: Inst
  c?: Inst
  last?: Inst
  /** The second voice below the tune. */
  second?: Inst
  /** The chords: the pah after the oom. */
  pah: Inst
  bass?: Inst
  /** Has something to say when the tune takes a breath. */
  fill?: Inst
  drums?: 'soft' | 'kit' | 'march' | 'bell' | 'brush'
}
/** What a tune needs to be played, here or by the jukebox (`ui/music`). */
export interface Tune {
  name: string
  /** Quarters per minute. */
  bpm: number
  /** Semitones up or down from how it is written. */
  key: number
  a: string
  b: string
  c?: string
  /** Semitones between the third tune and the others. */
  trio?: number
  band: Band
}
export interface Song extends Tune {
  id: SongId
  about: string
  form?: string
}
/** Everything old: tune, tune, figure, twice over, then a last round. */
const FORM = 'a a * b b * a * b'

export const SONGS: readonly Song[] = [
  {
    id: 'landler', name: 'Da Gmiatliche', about: 'A slow Ländler. Good for a first try.', bpm: 144, key: 5,
    a: 'C g4 - c5 - e5 - | C g5 - - - e5 - | G d5 - g4 - b4 - | G d5 - - - . . | G f5 - d5 - b4 - | G g4 - a4 - b4 - | C c5 - e5 - d5 - | C c5 - - - . .',
    b: 'F a5 - g5 f5 e5 f5 | F a5 - c5 - f5 - | C g5 - f5 e5 d5 e5 | C g5 - c5 - e5 - | G d5 - e5 d5 c5 b4 | G a4 - b4 - d5 - | C c5 - g4 - e5 - | C c5 - - - . .',
    band: { a: 'accordion', b: 'clarinet', last: 'accordion', second: 'accordion', pah: 'guitar', fill: 'zither', drums: 'soft' },
  },
  {
    id: 'polka', name: 'Blechschaden', about: 'A polka. One, two, one, two, no excuses.', bpm: 116, key: 3,
    a: 'C e5 g5 g5 e5 | C c5 - e5 - | G d5 f5 f5 d5 | G b4 - g4 - | G d5 f5 f5 d5 | G b4 d5 g5 f5 | C e5 g5 e5 d5 | C c5 - . .',
    b: 'F a5 a5 c6 a5 | F f5 - a5 - | C g5 g5 c6 g5 | C e5 - g5 - | G f5 e5 d5 e5 | G f5 a5 g5 f5 | C e5 d5 c5 b4 | C c5 - c6 -',
    band: { a: 'trumpet', b: 'clarinet', last: 'trumpet', second: 'flugel', pah: 'horns', fill: 'clarinet', drums: 'kit' },
  },
  {
    id: 'zwiefach', name: 'Da Verdrahte', about: 'A Zwiefacher: three beats, then two, then three. Count, or trust your feet.', bpm: 164, key: 0,
    a: 'C c5 - e5 - g5 - | C g5 - e5 - c5 - | G d5 - b4 - | C c5 - e5 - | G b4 - d5 - g5 - | G f5 - d5 - b4 - | G a4 - b4 - | C c5 - - -',
    b: 'F f5 - a5 - c6 - | F c6 - a5 - f5 - | C g5 - e5 - | C c5 - e5 - | G g5 f5 e5 d5 c5 b4 | G d5 - f5 - d5 - | G b4 - d5 - | C c5 - - -',
    band: { a: 'clarinet', b: 'accordion', last: 'clarinet', second: 'accordion', pah: 'accordion', fill: 'hackbrett', drums: 'soft' },
  },
  {
    id: 'galopp', name: 'D’ Kuah is aus', about: 'The cow is out. Run.', bpm: 146, key: -5,
    a: 'C g4 c5 e5 c5 | C g5 - g5 - | F a5 g5 f5 a5 | C g5 - e5 - | G d5 e5 f5 d5 | C e5 f5 g5 e5 | G d5 c5 b4 d5 | C c5 - c5 .',
    b: 'G b4 d5 g5 d5 | G b4 - d5 - | C c5 e5 g5 e5 | C c5 - e5 - | F f5 a5 c6 a5 | C g5 e5 c5 e5 | G d5 g5 f5 d5 | C c5 - c6 .',
    band: { a: 'accordion', b: 'trumpet', second: 'accordion', pah: 'horns', fill: 'clarinet', drums: 'bell' },
  },
  {
    id: 'boarisch', name: 'Drei Schritt und Hupf', about: 'A Boarischer. Three steps and a hop. Even the mayor can do it.', bpm: 96, key: 2,
    a: 'g4 > C c5 -,d5 e5 c5 | G d5 b4 g4 - | G d5 -,e5 f5 d5 | C e5 c5 g4 - | C c5 -,d5 e5 g5 | F a5 - a5,g5 f5 | G g5 f5,e5 d5 b4 | C c5 e5 c5 .',
    b: 'C e5 e5 g5 - | C c5,d5 e5,f5 g5 - | F a5 a5 c6 - | C g5 - e5 - | G d5 d5 f5 - | C e5 - g5 e5 | G f5 d5 b4 d5 | C c5 g5 c5 .',
    c: 'C e5 - - f5 | C g5 - e5 - | G f5 - - e5 | G d5 - b4 - | F a5 - - g5 | C g5 - e5 - | G d5 e5 f5 b4 | C c5 - - .',
    trio: -7, form: 'a a * b b * c * a',
    band: { a: 'clarinet', b: 'accordion', c: 'flugel', last: 'clarinet', second: 'accordion', pah: 'zither', fill: 'zither', drums: 'soft' },
  },
  {
    id: 'wind', name: 'Da Wind draht', about: 'A fast Ländler in minor. Weather is coming over the ridge.', bpm: 176, key: -2,
    a: 'Am e5 - a4 b4 c5 d5 | Am e5 - a5 - e5 - | Dm f5 - d5 e5 f5 g5 | Am e5 - c5 - a4 - | Dm f5 - a5 - f5 - | Am e5 d5 c5 - e5 - | E d5 c5 b4 - g#4 - | Am a4 - - - . .',
    b: 'C g5 - e5 - c5 - | G d5 - d5 e5 f5 - | C e5 - g5 - c6 - | E b5 - g#5 - e5 - | Dm a5 - f5 - d5 - | Am c5 d5 e5 - a5 - | E g#5 - e5 - b4 - | Am a4 - a5 - . .',
    c: 'C e5 - g5 - e5 - | F f5 - a5 - f5 - | C e5 - g5 - c6 - | G b5 - - a5 g5 - | F a5 - - g5 f5 - | C g5 - e5 - c5 - | G d5 e5 f5 - b4 - | C c5 - - - . .',
    trio: -3, form: 'a a * b b * c * a b',
    band: { a: 'clarinet', b: 'accordion', c: 'hackbrett', last: 'clarinet', second: 'accordion', pah: 'guitar', fill: 'hackbrett', drums: 'soft' },
  },
  {
    id: 'marsch', name: 'Da Vorstand kimmt', about: 'A march for the brass. The chairman enters, slowly, on purpose.', bpm: 112, key: -2,
    a: 'g4,g4 > C c5 -,c5 c5 e5 | C g5 - e5 - | G f5 -,f5 f5 d5 | G b4 - g4 - | C c5 -,c5 e5 g5 | F c6 - a5 f5 | G g5 -,f5 d5 b4 | C c5 - c5 .',
    b: 'G g4 b4 d5 g5 | G f5 - d5 - | C g4 c5 e5 g5 | C e5 - c5 - | A c#5 e5 g5 e5 | Dm a5 - f5 d5 | G b4,c5 d5,e5 f5 d5 | C c5 - c5 .',
    c: 'C g4 - c5 - | C e5 - - d5 | F c5 - a4 - | C g4 - - - | D a4 - d5 - | G f5 - - e5 | G d5 - b4 - | C c5 - - .',
    trio: 5, form: 'a a * b b * c * c',
    band: { a: 'trumpet', b: 'clarinet', c: 'flugel', last: 'trumpet', second: 'flugel', pah: 'horns', fill: 'clarinet', drums: 'march' },
  },
  {
    id: 'jodler', name: 'Drent und herent', about: 'A waltz with a yodel, over there and over here. The echo is the better singer.', bpm: 138, key: -3,
    a: 'g4 b4 > C c5 - - d5 e5 - | C g5 - - - e5 - | F a5 - f5 - c5 - | C e5 - - - - - | Dm f5 - - e5 d5 - | G b4 - d5 - g5 - | G f5 e5 d5 - b4 - | C c5 - - - . .',
    b: 'C g4 - e5 - g4 - | C e5 - g5 - - - | G g4 - f5 - g4 - | G f5 - d5 - - - | C c5 - g5 - c5 - | F a5 - c6 - - - | G g5 - f5 d5 b4 - | C c5 - - - . .',
    band: { a: 'zither', b: 'voice', second: 'accordion', pah: 'guitar', fill: 'hackbrett', drums: 'soft' },
  },
  {
    id: 'tuba', name: 'D’ Tuba derf aa', about: 'The tuba gets the tune for once. Slow, so it can breathe.', bpm: 88, key: 3,
    a: 'C c3 . e3 . | C g3 g3 e3 . | F a3 . c4 . | C g3 - - . | G f3 . d3 . | D e3 - f#3 - | G g3 - f3,e3 d3 | C c3 . c2 .',
    b: 'g4,a4 > G b4,c5 d5,c5 b4 d5 | G g5 . g5 . | C e5,f5 g5,f5 e5 c5 | C c6 - g5 . | F a5 -,g5 f5 a5 | C g5 -,f5 e5 g5 | G f5 d5 b4 d5 | C c5 . c5 .',
    form: 'a a * b * a * b',
    band: { a: 'tuba', b: 'clarinet', second: 'accordion', pah: 'horns', fill: 'clarinet', drums: 'soft' },
  },
  {
    id: 'verzwickt', name: 'Da Verzwickte', about: 'Three, three, two, three. The band has stopped explaining it.', bpm: 172, key: 0,
    a: 'g4 > C g5 - - e5 c5 e5 | F a5 - - f5 c5 f5 | G g5 - d5 - | C e5 - - - c5 d5 | C e5 - - g5 e5 c5 | Dm d5 - - f5 d5 a4 | G b4 - d5 - | C c5 - - - . .',
    b: 'C c6 - g5 - | C e5 - g5 - | F a5 - c6 a5 f5 a5 | C g5 - - - e5 - | A c#5 - e5 - | Dm f5 - d5 - | G b4 c5 d5 e5 f5 d5 | C c5 - - - . .',
    band: { a: 'hackbrett', b: 'clarinet', last: 'accordion', second: 'accordion', pah: 'accordion', fill: 'hackbrett', drums: 'soft' },
  },
]
export const songOf = (id: SongId) => SONGS.find((s) => s.id === id)!

export type Part = 'intro' | 'dance' | 'show' | 'watch' | 'copy' | 'end'
export interface Bar {
  /** Start, in ms from the beginning of the song. */
  t: number
  /** Eighths in it: 6 or 4. */
  slots: number
  /** Length of one eighth in ms. */
  slot: number
  part: Part
  /** Number of the figure, for `show`, `watch` and `copy`. */
  fig: number
  /** Which of its four bars this is; in `dance` the place in the tune. */
  at: number
  /** Which time through the tune, so slaps repeat like the tune does. */
  tune: 'a' | 'b' | 'c' | ''
  /** How often this tune has been played before. */
  turn: number
  /** The last tune and everything after it. */
  last: boolean
  chord: Chord
  /** Semitones from how it is written to how it sounds. */
  key: number
  notes: readonly string[]
  /** Pick-up to what comes next, at the end of this bar. */
  up?: PickUp
}
export interface PickUp {
  notes: readonly string[]
  key: number
  tune: 'a' | 'b' | 'c'
}

export interface Sheet {
  song: Song
  bars: Bar[]
  /** Length in ms. */
  ms: number
}

/** Figures in a song: one shows, everybody copies. */
export const FIGS = 3
export const FIG_BARS = 4
/** The others see a figure this many bars after it was danced: time for it to arrive, and still in step. */
export const ECHO = 2

/** A tune in bars, and its pick-up. */
export function parse(s: string) {
  const [up, all] = s.includes('>') ? s.split('>') : ['', s]
  const bars = all.split('|').map((b) => {
    const [chord, ...notes] = b.trim().split(/\s+/)
    return { chord: chord as Chord, notes }
  })
  return { up: up.trim() ? up.trim().split(/\s+/) : [], bars }
}
/** Home, and the chord that leads back there. */
export const home = (t: Tune): readonly [Chord, Chord] => (parse(t.a).bars[7].chord === 'Am' ? ['Am', 'E'] : ['C', 'G'])

const sheets = new Map<SongId, Sheet>()
export function sheet(id: SongId): Sheet {
  const known = sheets.get(id)
  if (known) return known
  const song = songOf(id), tunes = { a: parse(song.a), b: parse(song.b), c: parse(song.c ?? song.a) }
  const a = tunes.a.bars, [one, five] = home(song)
  const bars: Bar[] = [], turns = { a: 0, b: 0, c: 0 }
  let t = 0, slot = 30_000 / song.bpm, last = false, key = song.key
  const add = (part: Part, slots: number, more: Partial<Bar>) => {
    bars.push({ t, slots, slot, part, fig: -1, at: 0, tune: '', turn: 0, last, chord: one, key, notes: [], ...more })
    t += slots * slot
  }
  /** Into a tune: its key, and its pick-up in the bar before. */
  const into = (tune: 'a' | 'b' | 'c') => {
    key = song.key + (tune === 'c' ? (song.trio ?? 0) : 0)
    if (tunes[tune].up.length) bars[bars.length - 1].up = { notes: tunes[tune].up, key, tune }
  }
  const dance = (tune: 'a' | 'b' | 'c') => {
    into(tune)
    tunes[tune].bars.forEach((x, at) => add('dance', x.notes.length, { ...x, tune, at, turn: turns[tune] }))
    turns[tune]++
  }
  const round = [one, five, five, one]
  const figure = (fig: number) => {
    key = song.key
    // `show` and `watch` together are as long as the echo needs.
    for (let i = 0; i < FIG_BARS + ECHO; i++) add(i < FIG_BARS ? 'show' : 'watch', a[i % 4].notes.length, { fig, at: i, chord: round[i % 4] })
    into('a')
    for (let i = 0; i < FIG_BARS; i++) add('copy', a[i].notes.length, { fig, at: i, turn: fig, chord: a[i].chord, notes: a[i].notes })
  }
  add('intro', a[0].notes.length, {})
  add('intro', a[1].notes.length, { at: 1, chord: five })
  const form = (song.form ?? FORM).split(' ')
  let fig = 0
  form.forEach((x, i) => {
    if (x === '*') return figure(fig++)
    if (i === form.length - 1) {
      last = true
      slot /= 1.09
    }
    dance(x as 'a' | 'b' | 'c')
  })
  add('end', a[0].notes.length, {})
  const made = { song, bars, ms: t }
  sheets.set(id, made)
  return made
}

/** Eighths in a figure of this song. */
export const figSlots = (id: SongId) => sheet(id).bars.filter((b) => b.part === 'copy' && b.fig === 0).reduce((n, b) => n + b.slots, 0)

// ---------- slaps ----------

/** Per level and metre: bars to choose from, and bars that end a phrase. */
const MOVES: Record<Level, Record<4 | 6, { go: string[]; stop: string[] }>> = {
  easy: {
    6: { go: ['1.....', '1...2.', '2...1.', '1.2...', '2.1...'], stop: ['1.2.1.', '2.1.2.'] },
    4: { go: ['1...', '2...', '1.2.', '2.1.'], stop: ['1.2.', '2.1.'] },
  },
  normal: {
    6: { go: ['1.2.1.', '1.2.3.', '2.1.0.', '121.3.', 'c.1.2.', '1.212.', '2.1.2.'], stop: ['c.c...', '12c...', '1.2.c.'] },
    4: { go: ['1.2.', '2.1.', '12c.', '1.3.', '2.0.', '1.21'], stop: ['c.c.', '12c.'] },
  },
  hard: {
    6: { go: ['121212', '12.210', '1.2130', 'c12c21', '012321', '1213.3', '2120.0'], stop: ['1212c.', '0.3.c.', '12.cc.'] },
    4: { go: ['1212', '0123', '3210', '12c3', '21c0', '1.23', 'c1c2'], stop: ['12c.', 'cc3.', '1.c.'] },
  },
}

/** Small, fast, the same everywhere. */
export function dice(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Slap {
  /** When, in ms from the beginning of the song. */
  t: number
  /** 0 to 3, or 4 for a clap. */
  lane: number
  /** Figure it belongs to, or -1. */
  fig: number
}
const LANE = '0123c'
export const CLAP = 4
/** Beginners have two big pads: whatever is on the left, and whatever is on the right. */
const forLevel = (c: string, level: Level) => (level !== 'easy' ? c : c === '0' ? '1' : c === '3' ? '2' : c)

/** Leaves out what one thumb can't do: the same pad again within 180 ms. */
const thumbs = (l: Slap[]) => {
  const out: Slap[] = []
  for (const s of l) {
    const last = out[out.length - 1]
    if (!last || last.lane !== s.lane || s.t - last.t > 180) out.push(s)
  }
  return out
}

const charts = new Map<string, Slap[]>()
/** The slaps of the dance itself, without the figures. The same for a song every time, so it can be learnt. */
export function chart(id: SongId, level: Level): Slap[] {
  const key = `${id} ${level}`, known = charts.get(key)
  if (known) return known
  const { bars } = sheet(id), moves = MOVES[level]
  const steps: Record<string, string> = {}
  for (const tune of ['a', 'b', 'c'] as const) {
    if (!bars.some((b) => b.tune === tune)) continue
    const rng = dice(SONGS.findIndex((s) => s.id === id) * 97 + LEVELS.indexOf(level) * 13 + '_abc'.indexOf(tune))
    const own = bars.filter((b) => b.tune === tune).slice(0, 8)
    // Two phrases of four: a step, the same again, something new, and a stop.
    for (const from of [0, 4]) {
      const first: Record<number, string> = {}
      for (let i = 0; i < 4; i++) {
        const { slots } = own[from + i], m = moves[slots as 4 | 6]
        const pick = (l: string[]) => l[Math.floor(rng() * l.length)]
        const s = i === 3 ? pick(m.stop) : i === 1 && first[slots] ? first[slots] : pick(m.go.filter((x) => x !== first[slots]))
        first[slots] ??= s
        steps[`${tune}${from + i}`] = s
      }
    }
  }
  const out: Slap[] = []
  for (const b of bars) {
    const s = b.part === 'dance' ? steps[b.tune + b.at] : b.part === 'end' ? 'c.....' : ''
    for (let i = 0; i < Math.min(s.length, b.slots); i++) if (s[i] !== '.') out.push({ t: b.t + i * b.slot, lane: LANE.indexOf(s[i]), fig: -1 })
  }
  const made = thumbs(out)
  charts.set(key, made)
  return made
}

/** A figure as slaps, at the place where it is copied (or shown, or watched). */
export function figure(id: SongId, fig: number, pattern: string, level: Level, when: 'show' | 'echo' | 'copy' = 'copy'): Slap[] {
  const all = sheet(id).bars.filter((b) => b.fig === fig)
  const bars = when === 'copy' ? all.slice(FIG_BARS + ECHO) : all.slice(0, FIG_BARS), first = all.slice(0, FIG_BARS)
  // The echo keeps the lengths of the bars it repeats: in a Zwiefacher the ones it falls into are others.
  const later = when === 'echo' ? all[ECHO].t - all[0].t : 0
  const out: Slap[] = []
  let from = 0
  bars.forEach((b, k) => {
    const len = first[k].slots
    for (let i = 0; i < len; i++) {
      const c = pattern[from + i] ?? '.'
      if (c !== '.') out.push({ t: b.t + later + i * b.slot, lane: LANE.indexOf(forLevel(c, level)), fig })
    }
    from += len
  })
  // Two pads in one for beginners can mean the same thumb twice in a row.
  return level === 'easy' ? out.filter((s, i) => !i || s.lane !== out[i - 1].lane || s.t - out[i - 1].t > 260) : out
}

/** Slaps a figure needs. With fewer, nobody would notice it. */
export const FIG_MIN = 4
export const slapsIn = (pattern: string) => [...pattern].filter((c) => c !== '.').length
/** Is this what a figure looks like? */
export const isPattern = (id: SongId, x: unknown): x is string => typeof x === 'string' && x.length === figSlots(id) && /^[0-3c.]+$/.test(x)

/** What the Verein dances when nobody else has an idea. */
export function stock(id: SongId, seed: number, fig: number): string {
  const rng = dice(seed + fig * 7919), bars = sheet(id).bars.filter((b) => b.fig === fig).slice(0, FIG_BARS)
  const pick = (l: string[]) => l[Math.floor(rng() * l.length)]
  return bars.map((b, i) => pick(MOVES.normal[b.slots as 4 | 6][i === 3 ? 'stop' : 'go'])).join('')
}

/** Everything one dancer has to slap, in order. `patterns` are the figures as far as they are known. */
export const slaps = (id: SongId, level: Level, patterns: readonly string[]) =>
  [...chart(id, level), ...patterns.flatMap((p, i) => figure(id, i, p, level))].sort((a, b) => a.t - b.t)
