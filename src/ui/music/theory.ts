// Notes and chords: from what a tune says to what should sound when.
import type { Chord, PickUp } from '../../game/plattln/songs'

const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
export const midi = (n: string) => 12 * (Number(n[n.length - 1]) + 1) + STEP[n[0]] + (n[1] === '#' ? 1 : 0)
export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

/** Root, third, fifth, and the seventh where there is one. */
export const CHORD: Record<Chord, readonly number[]> = {
  C: [0, 4, 7], F: [5, 9, 0], Am: [9, 0, 4], Dm: [2, 5, 9],
  G: [7, 11, 2, 5], D: [2, 6, 9, 0], A: [9, 1, 4, 7], B: [11, 3, 6, 9], E: [4, 8, 11, 2],
}
const mod = (x: number) => ((x % 12) + 12) % 12
export const inChord = (m: number, c: Chord) => CHORD[c].includes(mod(m))

/** A bar as far as the players care. */
export interface Measure {
  slots: number
  /** Place in the tune, 0 to 7. */
  at: number
  chord: Chord
  key: number
  notes: readonly string[]
  up?: PickUp
}
export interface Tone {
  /** As written, without the key. */
  m: number
  key: number
  /** Start and length in eighths. */
  at: number
  len: number
  /** Tune this is a pick-up to. */
  up?: 'a' | 'b' | 'c'
}

function read(notes: readonly string[], from: number, key: number, up?: Tone['up']): Tone[] {
  const out: Tone[] = []
  let on: Tone | null = null
  notes.forEach((token, i) => {
    const parts = token.split(',')
    parts.forEach((n, k) => {
      const at = from + i + k / parts.length, len = 1 / parts.length
      if (n === '-') {
        if (on) on.len += len
      } else if (n === '.') on = null
      else out.push((on = { m: midi(n), key, at, len, ...(up && { up }) }))
    })
  })
  return out
}

/** The tune in this bar. A pick-up takes over from whatever is still sounding. */
export function tones(b: Measure): Tone[] {
  const own = read(b.notes, 0, b.key)
  if (!b.up) return own
  const from = b.slots - b.up.notes.length
  return [...own.filter((x) => x.at < from).map((x) => ({ ...x, len: Math.min(x.len, from - x.at) })), ...read(b.up.notes, from, b.up.key, b.up.tune)]
}

/** The second voice: the nearest note of the chord that is at least a third lower. */
export function second(m: number, chord: Chord) {
  for (let x = m - 3; x > m - 12; x--) if (inChord(x, chord)) return x
  return m - 12
}

/** The notes of a chord as they fall within the octave from `low` up, lowest first. */
export const voicing = (chord: Chord, key: number, low: number, n = 3) =>
  CHORD[chord].slice(0, n).map((c) => low + mod(c + key - low)).sort((a, b) => a - b)
