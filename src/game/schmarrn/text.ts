// Free text against free text: is this the truth, did two people have the same
// idea, and how does an answer have to look so that it gives nobody away?

export const MAX_LIE = 40

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const digits = (w: string) => {
  const n = NUMBERS.indexOf(w)
  return n > 1 ? String(n) : w
}

/**
 * How every answer is shown, the truth included: capitals, no quotes, no full
 * stop, no article in front, numbers as digits. '' if nothing is left.
 */
export function dish(raw: string): string {
  const t = raw
    .normalize('NFC')
    .replace(/[’‘´`]/g, "'")
    .replace(/[^\p{L}\p{N}' ,&%.:/-]/gu, ' ')
    .replace(/(^|\s)'+|'+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,:/&'-]+|[\s.,:/&'-]+$/g, '')
    .replace(/^(?:(?:an?|the|to)\s+)+(?=\S)/i, '')
  const words = t.split(' ').map((w) => digits(w.toLowerCase()) === w.toLowerCase() ? w : digits(w.toLowerCase()))
  return /[\p{L}\p{N}]/u.test(t) ? words.join(' ').toUpperCase() : ''
}

// Small words that don't make it a different answer.
const FILLER = new Set(
  'a an the to of is it its their his her your my our some any very really just in on at with for der die das den dem ein eine einen'.split(' '),
)

const stem = (w: string) =>
  w.length > 4 && w.endsWith('ies')
    ? w.slice(0, -3) + 'y'
    : w.length > 4 && /(o|ch|sh|x|ss)es$/.test(w)
      ? w.slice(0, -2)
      : w.length > 3 && /[^s]s$/.test(w)
        ? w.slice(0, -1)
        : w

/** The words that carry the meaning, spelled in one way. */
function words(raw: string): string[] {
  const all = raw
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[äöü]/g, (c) => ({ ä: 'a', ö: 'o', ü: 'u' })[c]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/([aou])e(?=[bcdfghjklmnpqrstvwxyz]\p{L})/gu, '$1') // ae, oe, ue typed on an English keyboard
    .replace(/['’‘´`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => digits(w))
  const kept = all.filter((w) => !FILLER.has(w))
  return (kept.length ? kept : all).map(stem)
}

/** Edits between two strings, swapped neighbours count as one. Gives up above `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + same)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1)
    }
    ;[before, row] = [row, next]
  }
  return row[b.length]
}

/** Short words have to match exactly, a horse is not a house. Numbers always do. */
function alike(a: string, b: string): boolean {
  if (a === b) return true
  if (/\d/.test(a + b)) return false
  const n = Math.max(a.length, b.length)
  const max = n < 6 ? 0 : n < 10 ? 1 : 2
  return max > 0 && distance(a, b, max) <= max
}

/** The same answer, apart from spelling, articles, plural and word order. */
export function same(a: string, b: string): boolean {
  const x = words(a), y = words(b)
  return alike(x.join(''), y.join('')) || (x.length === y.length && alike([...x].sort().join(''), [...y].sort().join('')))
}

/** Is this the truth, or the truth with one more word on it ("fresh yeast")? */
export function isTruth(text: string, truths: string[]): boolean {
  const mine = words(text)
  return truths.some((t) => {
    if (same(text, t)) return true
    const w = words(t)
    return mine.length === w.length + 1 && w.join('').length > 3 && w.every((x) => mine.some((m) => alike(m, x)))
  })
}
