// Free text against free text: is this the truth, did two people have the same
// idea, and how does an answer have to look so that it gives nobody away?
//
// The whole table writes in the language of the questions, so everything here takes it:
// articles, numbers and endings are different ones in each.

export const LANGUAGES = ['en', 'de', 'bar'] as const
export type Lang = (typeof LANGUAGES)[number]

export const MAX_LIE = 40

/** Two to twelve. One is an article, in German at least. */
const NUMBERS: Record<Lang, string> = {
  en: 'two three four five six seven eight nine ten eleven twelve',
  de: 'zwei drei vier fünf sechs sieben acht neun zehn elf zwölf',
  bar: 'zwoa drei viere fünfe sechse siebn achte neune zehne ölfe zwöife',
}
const DIGITS = Object.fromEntries(LANGUAGES.map((l) => {
  // People from Munich also type German. And `words` asks after it has dealt with the umlauts.
  const lists = l === 'bar' ? [NUMBERS.de, NUMBERS.bar] : [NUMBERS[l]]
  const all = lists.flatMap((x) => x.split(' ').map((w, i) => [w, String(i + 2)] as const))
  return [l, new Map(all.flatMap(([w, n]) => [[w, n], [w.replace(/[öü]/g, (c) => (c === 'ö' ? 'o' : 'u')), n]] as const))]
})) as Record<Lang, Map<string, string>>
const digits = (w: string, l: Lang) => DIGITS[l].get(w) ?? w

const GERMAN = "der|die|das|den|dem|des|eine?|einen|einem|einer|eines|ne|nen|nem|ner|n"
const ARTICLE: Record<Lang, RegExp> = {
  en: /^(?:(?:an?|the|to)\s+)+(?=\S)/i,
  de: new RegExp(`^(?:(?:${GERMAN})\\s+)+(?=\\S)`, 'i'),
  bar: new RegExp(`^(?:(?:${GERMAN}|a|an|am|ana|oa|oan|oam|oana|da|de|as|s)\\s+|[ds]'\\s*)+(?=\\S)`, 'i'),
}

/**
 * How every answer is shown, the truth included: capitals, no quotes, no full
 * stop, no article in front, numbers as digits. '' if nothing is left.
 */
export function dish(raw: string, l: Lang = 'en'): string {
  const t = raw
    .normalize('NFC')
    .replace(/[’‘´`]/g, "'")
    .replace(/[^\p{L}\p{N}' ,&%.:/-]/gu, ' ')
    .replace(/(^|\s)'+|'+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,:/&'-]+|[\s.,:/&'-]+$/g, '')
    .replace(ARTICLE[l], '')
  const words = t.split(' ').map((w) => DIGITS[l].get(w.toLowerCase()) ?? w)
  return /[\p{L}\p{N}]/u.test(t) ? words.join(' ').toUpperCase() : ''
}

// Small words that don't make it a different answer.
const FILLER_EN = 'a an the to of is it its their his her your my our some any very really just in on at with for der die das den dem ein eine einen'
const FILLER_DE =
  'der die das den dem des ein eine einen einem einer eines es ist sind sein seine seinen seinem seiner ihr ihre ihren ihrem ihrer mein meine dein deine unser unsere ' +
  'sehr ganz wirklich nur so zu zum zur im in ins am an ans auf aufs mit fur von vom'
const FILLER_BAR =
  'a oa oan oam oana ana da de d as s is san sei seina seim mei dei unsa gor gar bloss so wia z zua am an auf aufm aufn mitm fia vo wo'
const set = (...x: string[]) => new Set(x.join(' ').split(' '))
const FILLER: Record<Lang, Set<string>> = { en: set(FILLER_EN), de: set(FILLER_DE), bar: set(FILLER_DE, FILLER_BAR) }

const singular = (w: string) =>
  w.length > 4 && w.endsWith('ies')
    ? w.slice(0, -3) + 'y'
    : w.length > 4 && /(o|ch|sh|x|ss)es$/.test(w)
      ? w.slice(0, -2)
      : w.length > 3 && /[^s]s$/.test(w)
        ? w.slice(0, -1)
        : w

/** German words bend at the end, more than once if need be: Steinen, Steine, Stein. At least three letters stay. */
const ENDING: Record<'de' | 'bar', RegExp> = {
  de: /(?<=.{3})(?:ern|en|er|em|es|[en])$|(?<=.{4})s$/,
  bar: /(?<=.{3})(?:ern|en|er|em|es|[aen])$|(?<=.{4})s$/,
}
function stem(w: string, l: Lang): string {
  if (l === 'en') return singular(w)
  for (let before = ''; before !== w; ) [before, w] = [w, w.replace(ENDING[l], '')]
  return w
}

/** The words that carry the meaning, spelled in one way. */
function words(raw: string, l: Lang): string[] {
  const all = (l === 'bar' ? raw.replace(/(^|\s)[ds]['’‘´`]\s*(?=\S)/gi, '$1') : raw)
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[äöü]/g, (c) => ({ ä: 'a', ö: 'o', ü: 'u' })[c]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    // ae, oe, ue typed on an English keyboard. In German not after a vowel (Bauer, neue), but in Haeuser.
    .replace(l === 'en' ? /([aou])e(?=[bcdfghjklmnpqrstvwxyz]\p{L})/gu : /(?<![aeiouq])([aou])e(?=[bcdfghjklmnpqrstvwxyz]|(?<=ae)u)/gu, '$1')
    .replace(/['’‘´`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => digits(w, l))
  const kept = all.filter((w) => !FILLER[l].has(w))
  return (kept.length ? kept : all).map((w) => stem(w, l))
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
function alike(a: string, b: string, l: Lang): boolean {
  if (a === b) return true
  if (/\d/.test(a + b)) return false
  // German words have lost their endings, so what is left counts for more.
  const n = Math.max(a.length, b.length) - (l === 'en' ? 0 : 1)
  const max = n < 6 ? 0 : n < 10 ? 1 : 2
  return max > 0 && distance(a, b, max) <= max
}

/** The same answer, apart from spelling, articles, plural and word order. */
export function same(a: string, b: string, l: Lang = 'en'): boolean {
  const x = words(a, l), y = words(b, l)
  return alike(x.join(''), y.join(''), l) || (x.length === y.length && alike([...x].sort().join(''), [...y].sort().join(''), l))
}

/** Is this the truth, or the truth with one more word on it ("fresh yeast")? */
export function isTruth(text: string, truths: string[], l: Lang = 'en'): boolean {
  const mine = words(text, l)
  return truths.some((t) => {
    if (same(text, t, l)) return true
    const w = words(t, l)
    return mine.length === w.length + 1 && w.join('').length > (l === 'en' ? 3 : 2) && w.every((x) => mine.some((m) => alike(m, x, l)))
  })
}
