// Is everything there in German and Bavarian? Reads the code, collects what is looked up
// with `t`, `tIn` and `rich`, adds `content/<game>.ts`, and compares with the books.
// It also finds text that goes to the screen without being looked up at all.
//
//   npx vitest run src/lang -t hock           one game
//   LANG_OUT=/tmp/x npx vitest run src/lang   writes what is missing to /tmp/x/<game>.json
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSync } from 'vite'
import { describe, expect, it, vi } from 'vitest'
import { GAME_IDS } from '../game/registry'

vi.hoisted(() => {
  vi.stubGlobal('location', { search: '', hash: '', pathname: '/', origin: '' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
})

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = process.env.LANG_OUT

/** Whose book a file reads from. */
function bookFor(file: string): string {
  if (/^ui\/(Round\.tsx|imposter\/)/.test(file) || file === 'game/words.ts') return 'imposter'
  // Every game uses these.
  if (/^ui\/kart\/(Volume|Stick)\.tsx$/.test(file)) return 'core'
  const id = file.match(/^(?:ui|game)\/([\w-]+)\//)?.[1]
  return id && GAME_IDS.includes(id) ? id : 'core'
}

interface Node {
  type: string
  start: number
  [k: string]: unknown
}
const isNode = (x: unknown): x is Node => !!x && typeof x === 'object' && typeof (x as Node).type === 'string'
/** Something to read, not a room code or a ×. */
const LETTERS = /\p{Ll}{2}/u
const SHOWN = ['aria-label', 'aria-valuetext', 'aria-description', 'placeholder', 'title', 'alt', 'label']

const asked: Record<string, Set<string>> = {}
const raw: Record<string, string[]> = {}
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|^lang\/content\//.test(f))
for (const file of files) {
  const text = readFileSync(join(SRC, file), 'utf8'), book = bookFor(file)
  const keys = (asked[book] ??= new Set()), bad = (raw[book] ??= [])
  const at = (n: Node) => `${relative('.', join('src', file))}:${text.slice(0, n.start).split('\n').length}`
  /** The literal texts an argument can be. */
  const literals = (n: Node): void => {
    if (n.type === 'Literal' && typeof n.value === 'string') keys.add(n.value)
    else if (n.type === 'ConditionalExpression') (literals(n.consequent as Node), literals(n.alternate as Node))
    else if (n.type === 'LogicalExpression') (literals(n.left as Node), literals(n.right as Node))
    else if (n.type === 'ParenthesizedExpression' || n.type === 'TSNonNullExpression' || n.type === 'TSAsExpression') literals(n.expression as Node)
    else if (n.type === 'TemplateLiteral' || n.type === 'BinaryExpression') bad.push(`${at(n)} looks up a text that is put together; use {blanks}`)
  }
  const visit = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(visit)
    if (!isNode(n)) return
    if (n.type === 'CallExpression') {
      const name = (n.callee as Node).name, args = n.arguments as Node[]
      if ((name === 't' || name === 'rich' || name === 'look') && args[0]) literals(args[0])
      if (name === 'tIn' && args[1]) literals(args[1])
    }
    if (n.type === 'JSXText' && LETTERS.test(n.value as string)) bad.push(`${at(n)} ${JSON.stringify((n.value as string).trim().slice(0, 50))}`)
    if (n.type === 'JSXAttribute' && SHOWN.includes(String((n.name as Node).name))) {
      const v = n.value as Node | null, x = (v?.type === 'JSXExpressionContainer' ? v.expression : v) as Node | null
      if (x?.type === 'Literal' && LETTERS.test(String(x.value))) bad.push(`${at(n)} ${(n.name as Node).name}=${JSON.stringify(x.value)}`)
      if (x?.type === 'TemplateLiteral' && (x.quasis as { value: { cooked: string } }[]).some((q) => LETTERS.test(q.value.cooked))) bad.push(`${at(n)} ${(n.name as Node).name}: a template with words in it`)
    }
    for (const k in n) if (k !== 'type' && k !== 'parent') visit(n[k])
  }
  visit(parseSync(join(SRC, file), text).program as unknown)
}

const content = import.meta.glob<{ texts: string[] }>('./content/*.ts')
const read = (l: string, book: string): Record<string, string> => {
  const f = join(SRC, 'lang', l, `${book}.json`)
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
}
/** What has to be in a translation as well. */
const marks = (s: string) => [...new Set(s.replace(/##.*/s, '').match(/\{\w+\}|<\w+\/?>/g) ?? [])].sort().join(' ')

describe.each(['core', ...GAME_IDS])('%s', (book) => {
  it('has no text that goes past the books', () => {
    expect(raw[book] ?? []).toEqual([])
  })
  it('is there in German and Bavarian', async () => {
    const need = new Set([...(asked[book] ?? []), ...((await content[`./content/${book}.ts`]?.())?.texts ?? [])])
    // What stands around the games is in `core`, and every game may use it.
    if (book !== 'core') for (const k of Object.keys(read('de', 'core'))) if (!Object.hasOwn(read('de', book), k)) need.delete(k)
    const wrong: Record<string, unknown> = {}
    for (const l of ['de', 'bar']) {
      const has = read(l, book)
      wrong[`${l} missing`] = [...need].filter((k) => !has[k]?.trim())
      wrong[`${l} not used any more`] = Object.keys(has).filter((k) => !need.has(k))
      wrong[`${l} has other blanks or tags`] = Object.keys(has).filter((k) => marks(k) !== marks(has[k]))
    }
    if (OUT) {
      mkdirSync(OUT, { recursive: true })
      writeFileSync(join(OUT, `${book}.json`), JSON.stringify({ raw: raw[book] ?? [], ...wrong }, null, 1))
    }
    expect(Object.fromEntries(Object.entries(wrong).filter(([, v]) => (v as string[]).length))).toEqual({})
  })
})
