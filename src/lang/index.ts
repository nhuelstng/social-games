// Everybody reads the game in the language they chose on their own device. The texts in
// the code are English, and at the same time what a translation is looked up by:
//
//   t('Waiting for {name}…', { name })          → a string
//   rich('Press <b>Look.</b>', { … })           → the same with tags, see rich.tsx
//
// So whatever the host sends in English can be shown in anybody's language, and what has
// no translation yet is English. The books are `de/<game>.json` and `bar/<game>.json`,
// loaded with the game (`Speaks`), and `core.json` for everything around the games.
// `lang.test.ts` finds what is missing in them.
//
// Call `t` when something is drawn, never while a module loads: the book isn't there yet.
export type Lang = 'en' | 'de' | 'bar'
export const LANGS: readonly { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'de', name: 'Deutsch' },
  { id: 'bar', name: 'Boarisch' },
]
export type Book = Record<string, string>
export type Vars = Record<string, string | number>

const KEY = 'sg:lang'
const isLang = (x: unknown): x is Lang => LANGS.some((l) => l.id === x)

/** `?lang=de` (for tests), then what was chosen here, then what the browser speaks. */
function detect(): Lang {
  if (typeof location === 'undefined') return 'en'
  const asked = new URLSearchParams(location.search).get('lang')
  if (isLang(asked)) return asked
  try {
    const saved = localStorage.getItem(KEY)
    if (isLang(saved)) return saved
  } catch {
    /* private window */
  }
  const own = (typeof navigator === 'undefined' ? '' : (navigator.languages?.[0] ?? navigator.language ?? '')).toLowerCase()
  return own.startsWith('bar') ? 'bar' : own.startsWith('de') ? 'de' : 'en'
}
/** Stays the same until the page is loaded again (but see `showIn`). */
export let lang: Lang = detect()

/** For this device. Loads the page again, which is also what a phone does when it wakes up: everybody keeps their seat. */
export function speak(l: Lang) {
  if (l === lang) return
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* then only the address remembers it */
  }
  const url = new URL(location.href)
  let kept: string | null = null
  try {
    kept = localStorage.getItem(KEY)
  } catch {
    /* private window */
  }
  if (kept === l) url.searchParams.delete('lang')
  else url.searchParams.set('lang', l)
  history.replaceState(null, '', url)
  location.reload()
}

const files = import.meta.glob<Book>('./{de,bar}/*.json', { import: 'default' })
const EMPTY: Book = {}
const loading = new Map<string, Promise<Book>>()
const loaded = new Map<string, Book>()

/** The book of a game (or `core`) in some language. Never fails: without a book it's English. */
export function loadBook(l: Lang, name: string): Promise<Book> {
  const id = `./${l}/${name}.json`, load = files[id]
  let p = loading.get(id)
  if (!p) {
    // `use` reads the two extra fields, and doesn't wait for a promise that has them.
    const done = (b: Book) => (loaded.set(id, b), Object.assign(p!, { status: 'fulfilled', value: b }), b)
    p = load ? load().then(done, () => done(EMPTY)) : Promise.resolve(EMPTY)
    if (!load) done(EMPTY)
    loading.set(id, p)
  }
  return p
}
const bookOf = (l: Lang, name: string | null) => (name && loaded.get(`./${l}/${name}.json`)) || EMPTY

let game: string | null = null
/** Whose texts come first. */
export const openBook = (name: string | null) => void (game = name)

/** `##` starts a note for the translator, for an English word that is two in another language. */
const plain = (text: string) => {
  const i = text.indexOf('##')
  return i < 0 ? text : text.slice(0, i)
}
const found = (l: Lang, text: string): string => (l === 'en' ? undefined : (bookOf(l, game)[text] ?? bookOf(l, 'core')[text])) ?? plain(text)
export const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => (Object.hasOwn(vars, k) ? String(vars[k]) : all)) : text)

/** For e2e tests, which put it on `window` before the page loads: what was looked up, and what came out of it. */
interface Log {
  asked: Set<string>
  said: Set<string>
  /** Draws the page as it is right now in another language, to take a picture. */
  show?: (l: Lang) => Promise<void>
}
export const log = (typeof window === 'undefined' ? undefined : (window as unknown as { __lang?: Log }).__lang)
/** Only for tests: players get a fresh page, so that no text of the old language is left anywhere. */
export async function showIn(l: Lang) {
  await Promise.all([loadBook(l, 'core'), game && loadBook(l, game)])
  lang = l
  document.documentElement.lang = l
}

/** The translation with its `{blanks}` and `<tags>` still in it. */
export function look(text: string): string {
  const out = found(lang, text)
  log?.asked.add(text)
  return out
}
export function t(text: string, vars?: Vars): string {
  const out = fill(look(text), vars)
  log?.said.add(out)
  return out
}
/** In a particular language, for what people have to say out loud to each other. `loadBook` first. */
export const tIn = (l: Lang, text: string, vars?: Vars): string => {
  const out = fill(found(l, text), vars)
  log?.asked.add(text)
  log?.said.add(out)
  return out
}

/** 1,234.5 or 1.234,5 */
export const num = (n: number, digits = 0): string => n.toLocaleString(lang === 'en' ? 'en' : 'de', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** "Anna, Ben and Cem" */
export const listOf = (names: readonly string[], none = ''): string =>
  names.length < 2 ? (names[0] ?? none) : t('{list} and {last}', { list: names.slice(0, -1).join(', '), last: names.at(-1)! })

/** Before anything is drawn. */
export async function prepare() {
  document.documentElement.lang = lang
  await loadBook(lang, 'core')
}
