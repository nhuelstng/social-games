// Who plays what in a bar. Pure: from a bar of a tune to a list of notes, so it can be
// tested, and played by Plattln's band and by the jukebox alike.
import type { Band, Inst } from '../../game/plattln/songs'
import { CHORD, type Measure, second, tones, voicing } from './theory'

export type Drum = 'kick' | 'snare' | 'brush' | 'hat' | 'crash' | 'bell' | 'tick'
export interface Hit {
  who: Inst | Drum
  /** What it is for: tune, second voice, the same tune on another instrument, chords, bass, fill, drums. */
  role: 'tune' | 'second' | 'twin' | 'pah' | 'bass' | 'fill' | 'drum'
  /** As it sounds. 0 for drums. */
  m: number
  /** Start and length in eighths. */
  at: number
  len: number
  /** 0 to 1. */
  v: number
}

/** How a bar is played this time round. */
export interface How {
  /** Who has the tune. null: nobody, just the accompaniment. */
  lead: Inst | null
  /** Who has the tune after the bar line, for the pick-up. */
  next?: Inst | null
  second?: Inst | null
  /** Plays along with the tune. */
  twin?: Inst | null
  fill?: Inst | null
  drums?: Band['drums'] | null
  pah: Inst | null
  bass?: Inst | null
  /** `oompah` as in the beer tent, `pluck` for quiet strings, `sneak` for the dark. */
  style?: 'oompah' | 'pluck' | 'sneak'
  /** 2/4 throughout: the chords come between the beats. In a Zwiefacher they come on them. */
  two?: boolean
  /** Everybody at full strength. */
  full?: boolean
}

const near = (m: number, low: number) => low + ((((m - low) % 12) + 12) % 12)

export function arrange(b: Measure, how: How): Hit[] {
  const out: Hit[] = [], { slots } = b
  const add = (who: Hit['who'] | null | undefined, role: Hit['role'], m: number, at: number, len: number, v: number) => {
    if (who) out.push({ who, role, m, at, len, v })
  }
  const tune = tones(b), style = how.style ?? 'oompah', drum = (who: Drum, at: number, v: number) => add(who, 'drum', 0, at, 0.5, v)
  const low = how.lead === 'tuba' && !!b.notes.length

  // ----- the tune, and what goes with it
  for (const x of tune) {
    const lead = x.up ? (how.next ?? how.lead) : how.lead
    if (!lead) continue
    const m = x.m + x.key, strong = x.at % 2 === 0
    add(lead, 'tune', m, x.at, x.len, strong ? 1 : 0.88)
    if (lead === 'tuba' || x.up) continue
    if (how.twin && how.twin !== lead) add(how.twin, 'twin', m, x.at, x.len, 0.45)
    // Sixteenths are too quick for two.
    if (x.len >= 1) add(how.second, 'second', second(x.m, b.chord) + x.key, x.at, x.len, how.full ? 0.62 : 0.5)
  }
  // Something to say while the tune holds its breath at the end of a phrase.
  const end = Math.max(0, ...tune.map((x) => (x.up ? slots : x.at + 1)))
  if (how.fill && (b.at === 3 || b.at === 7) && b.notes.length && slots - end >= 2) {
    const from = Math.ceil(end), high = voicing(b.chord, b.key, 67)
    const run = [...high, high[0] + 12]
    for (let i = from; i < slots; i++) add(how.fill, 'fill', run[(i - from) % run.length], i, 1, 0.55)
  }

  // ----- the bass and the chords
  const root = near(CHORD[b.chord][0] + b.key, 34), fifth = root + (root > 40 ? -5 : 7)
  // Three at once: whoever is used to playing the tune has to hold back.
  const pah = voicing(b.chord, b.key, 55), v = (how.full ? 1 : 0.82) * (how.pah === 'horns' || how.pah === 'guitar' ? 1 : 0.45), stop = b.at === 7 && b.notes.length > 0
  if (style === 'pluck') {
    add(how.bass ?? 'guitar', 'bass', root + (root < 40 ? 12 : 0), 0, slots, 0.8)
    const up = [...pah, pah[1]]
    for (let i = 1; i < slots && !(stop && i > 3); i++) add(how.pah, 'pah', up[(i - 1) % 4], i, 2, (i % 2 ? 0.66 : 0.84) * v)
  } else if (style === 'sneak') {
    const line = slots === 8 ? [[0, root], [3, fifth], [4, root], [6, fifth]] : [[0, root], [4, fifth]]
    for (const [at, m] of stop ? line.slice(0, 1) : line) add(how.bass ?? 'pizz', 'bass', m, at, 1, at ? 0.75 : 1)
    for (const at of slots === 8 ? [2, 5] : [2]) for (const m of pah) add(how.pah, 'pah', m, at, 0.6, 0.7 * v)
  } else {
    const off = how.two ? [1, 3] : slots === 6 ? [2, 4] : [2]
    for (const at of off) if (!(stop && at === off[off.length - 1])) for (const m of pah) add(how.pah, 'pah', m, at, how.two ? 0.55 : 0.75, v)
    // While the tuba has the tune, nobody is left for the bass.
    if (!low) {
      add(how.bass ?? 'tuba', 'bass', b.at % 2 && !how.two && !stop ? fifth : root, 0, how.two ? 1 : 1.6, 1)
      if (how.two) add(how.bass ?? 'tuba', 'bass', stop ? root : fifth, 2, 1, 0.9)
      // Three steps up into the second half.
      else if (b.at === 3 && slots === 6 && how.full) for (const [i, m] of [[2, root + 12 > 48 ? root : root + 12], [4, fifth]]) add(how.bass ?? 'tuba', 'bass', m, i, 1, 0.75)
    }
  }

  // ----- the drums. Never where a slap would be mistaken for one: thin, and higher up.
  const kit = how.drums
  if (kit === 'brush') {
    for (let i = 0; i < slots; i += 2) drum('tick', i, i % 4 ? 0.8 : 0.45)
    if (slots === 8) drum('tick', 7, 0.35)
  } else if (kit) {
    drum('kick', 0, 1)
    if (how.two) {
      drum('kick', 2, 0.8)
      for (const i of [1, 3]) drum(kit === 'soft' ? 'brush' : 'hat', i, 0.8)
    } else for (let i = 2; i < slots; i += 2) drum(kit === 'soft' ? 'brush' : 'hat', i, 0.8)
    if (kit === 'march') {
      drum('snare', 1, 0.7)
      for (const i of [2.5, 3]) drum('snare', i, 0.6)
    } else if (kit === 'kit' && how.full) for (let i = how.two ? 1 : 2; i < slots; i += 2) drum('snare', i, 0.5)
    if (kit === 'bell' && b.at % 2 === 0) drum('bell', 0, 0.8), drum('bell', slots - 1, 0.5)
    if (how.full && kit !== 'soft' && b.at === 0) drum('crash', 0, 0.8)
    if (stop && slots === 4 && kit !== 'soft') for (const i of [2.5, 3, 3.5]) drum('snare', i, 0.5)
  }
  return out
}
