// The prize-giving. Nobody loses at Stille Post: everybody gets a stamp of their
// own for something they really were the most, or the least, of.
import type { PlayerId } from '../party/party'
import { decodeInk, lengthOf, RUBBER } from './ink'

export type AwardKind =
  | 'horn' | 'lunch' | 'rubber' | 'lost' | 'intact' | 'rainbow' | 'express' | 'snail' | 'inkpot' | 'thrifty' | 'novel' | 'telegram' | 'steady'

export interface Award {
  to: PlayerId
  kind: AwardKind
  /** Stamps, seconds, strokes, words … whatever the kind counts. */
  n: number
}

/** What the prize-giving needs to know of a link; the full one is in game.ts. */
interface Work {
  by: PlayerId
  text?: string
  ink?: string
  auto?: boolean
  ms: number
}

/** Every sentence has these, so they say nothing about it: English, German, Bavarian. */
const SMALL = new Set(
  ('the and with who his her its has for that ' +
  'der die das den dem des ein eine einen einem einer eines und mit auf aus bei von vom zum zur für ist hat wird sich sein seine seinen seinem seiner ihr ihre ihren ihrem ihrer ' +
  'oan oana fia san hod werd eam sei seim seina eana wos').split(' '),
)
const words = (t: string) => t.toLowerCase().match(/\p{L}{3,}/gu)?.filter((w) => !SMALL.has(w)) ?? []

/** Share of the first sentence's words that are still there in the last one. */
export function survived(first: string, last: string): number {
  const a = new Set(words(first))
  const b = new Set(words(last))
  return a.size ? [...a].filter((w) => b.has(w)).length / a.size : 0
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export function giveAwards(ids: PlayerId[], chains: { owner: PlayerId; links: Work[] }[], likes: { to: PlayerId }[]): Award[] {
  const stats = ids.map((id) => {
    const all = chains.flatMap((c) => c.links).filter((l) => l.by === id)
    const own = all.filter((l) => !l.auto)
    const pictures = own.flatMap((l) => (l.ink ? [decodeInk(l.ink) ?? []] : []))
    const texts = own.flatMap((l) => (l.text ? [l.text] : []))
    const chain = chains.find((c) => c.owner === id)?.links ?? []
    const [first, last] = [chain[0]?.text, chain.length > 1 ? chain[chain.length - 1].text : undefined]
    return {
      id,
      likes: likes.filter((l) => l.to === id).length,
      missed: all.length - own.length,
      rubbed: pictures.flat().filter((s) => s.colour === RUBBER).length,
      colours: mean(pictures.map((p) => new Set(p.filter((s) => s.colour !== RUBBER).map((s) => s.colour)).size)),
      ink: mean(pictures.map((p) => p.reduce((sum, s) => sum + (s.colour === RUBBER ? 0 : lengthOf(s.pts)), 0))),
      strokes: mean(pictures.map((p) => p.length)),
      seconds: mean(own.map((l) => l.ms / 1000)),
      letters: mean(texts.map((t) => t.length)),
      words: mean(texts.map((t) => t.split(' ').length)),
      kept: first && last ? survived(first, last) : null,
    }
  })
  type Stats = (typeof stats)[number]
  const got: Award[] = []
  const most = Math.max(0, ...stats.map((s) => s.likes))
  if (most) for (const s of stats) if (s.likes === most) got.push({ to: s.id, kind: 'horn', n: most })

  /** Whoever is really on top gets it, unless they already have one: then nobody does. */
  const give = (kind: AwardKind, score: (s: Stats) => number | null, least = -Infinity, n: (s: Stats) => number | null = score) => {
    let best: Stats | null = null
    for (const s of stats) {
      const v = score(s)
      if (v !== null && v >= least && (!best || v > score(best)!)) best = s
    }
    if (best && !got.some((a) => a.to === best.id)) got.push({ to: best.id, kind, n: Math.round((n(best) ?? 0) * 100) / 100 })
  }
  const minus = (v: number | null) => (v === null ? null : -v)
  give('lunch', (s) => s.missed, 1)
  give('rubber', (s) => s.rubbed, 3)
  give('intact', (s) => s.kept, 0.5)
  give('lost', (s) => minus(s.kept), 0, (s) => s.kept)
  give('rainbow', (s) => s.colours, 4)
  give('inkpot', (s) => s.ink, 0, (s) => s.strokes)
  give('novel', (s) => s.letters, 0, (s) => s.words)
  give('express', (s) => minus(s.seconds), -Infinity, (s) => s.seconds)
  give('thrifty', (s) => minus(s.ink), -Infinity, (s) => s.strokes)
  give('snail', (s) => s.seconds)
  give('telegram', (s) => (s.words !== null && s.words <= 4.5 ? minus(s.letters) : null), -Infinity, (s) => s.words)
  for (const s of stats) if (!got.some((a) => a.to === s.id)) got.push({ to: s.id, kind: 'steady', n: chains.flatMap((c) => c.links).filter((l) => l.by === s.id).length })
  return got
}
