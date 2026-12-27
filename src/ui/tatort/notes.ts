// The notebook. It belongs to this phone: nobody else ever gets to see it, not even the
// host. One case at a time, kept through a reload.
import { useEffect, useMemo, useState } from 'react'
import type { MatchView } from '../../game/tatort/game'
import { type Cat, CATS, type Clue, rulesOut } from '../../game/tatort/logic'

/** 1 = crossed out, 2 = certain. */
export type Mark = 1 | 2
export interface Notes {
  key: string
  /** `p3` = the deed was (not) at place 3; `s1p3` = suspect 1 was (not) there. */
  marks: Record<string, Mark>
  /** Mats and alibis that have been taken down. */
  noted: string[]
  text: string
}

export const cell = (a: Cat, x: number, b: Cat, y: number) => (CATS.indexOf(a) < CATS.indexOf(b) ? `${a}${x}${b}${y}` : `${b}${y}${a}${x}`)

/** What a clue means in the notebook. */
export function marksOf(c: Clue, cast: MatchView['cast']): Record<string, Mark> {
  if (c.k === 'link' && !c.no) return { [cell(c.a, c.x, c.b, c.y)]: 2 }
  const { apart, notIt } = rulesOut(c, cast)
  return Object.fromEntries([...apart.map(([a, x, b, y]) => [cell(a, x, b, y), 1]), ...notIt.map(([a, x]) => [`${a}${x}`, 1])])
}

/**
 * Nobody starts from nothing: one's own evening, and that it wasn't oneself. The culprit's
 * notebook claims the same, in case somebody looks over their shoulder.
 */
function first(m: MatchView): Notes {
  const marks: Record<string, Mark> = {}
  if (m.mine) {
    for (const b of ['p', 't', 'q'] as const) marks[cell('s', m.mine.s, b, m.mine[b])] = 2
    for (const a of CATS) marks[`${a}${m.mine[a]}`] = 1
  }
  return { key: m.key, marks, noted: [], text: '' }
}

const at = (me: string) => `sg:tatort:notes:${me}`

function load(m: MatchView, me: string): Notes {
  try {
    const n = JSON.parse(localStorage.getItem(at(me)) ?? 'null') as Notes | null
    if (n?.key === m.key && n.marks && Array.isArray(n.noted) && typeof n.text === 'string') return n
  } catch {
    /* private window, or not ours */
  }
  return first(m)
}

export interface Book extends Notes {
  /** What a cell shows: a mark of one's own, or what follows because its row or column has a ring. */
  see: (id: string, siblings: string[]) => Mark | 'follows' | undefined
  tap: (id: string) => void
  note: (id: string, marks: Record<string, Mark>) => void
  write: (text: string) => void
}

export function useBook(m: MatchView, me: string): Book {
  const [notes, setNotes] = useState(() => load(m, me))
  useEffect(() => {
    try {
      localStorage.setItem(at(me), JSON.stringify(notes))
    } catch {
      /* private window: then only until a reload */
    }
  }, [notes, me])
  return useMemo(() => {
    const { marks } = notes
    return {
      ...notes,
      see: (id, siblings) => marks[id] ?? (siblings.some((s) => s !== id && marks[s] === 2) ? 'follows' : undefined),
      tap: (id) =>
        setNotes((n) => {
          const { [id]: was, ...rest } = n.marks
          return { ...n, marks: was === 2 ? rest : { ...n.marks, [id]: was === 1 ? 2 : 1 } }
        }),
      // What is marked already stays, only a ring goes over a cross.
      note: (id, more) =>
        setNotes((n) => ({
          ...n,
          noted: [...n.noted.filter((x) => x !== id), id],
          marks: { ...more, ...n.marks, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v === 2)) },
        })),
      write: (text) => setNotes((n) => ({ ...n, text: text.slice(0, 2000) })),
    }
  }, [notes])
}

/** Something half done that should survive a reload, for one step of one case. */
export function useDraft<T>(key: string, start: T, ok: (x: unknown) => x is T): [T, (x: T) => void] {
  const name = `sg:tatort:${key}`
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(name)
      const x: unknown = saved === null ? start : JSON.parse(saved)
      return ok(x) ? x : start
    } catch {
      return start
    }
  })
  return [
    value,
    (x) => {
      setValue(x)
      try {
        sessionStorage.setItem(name, JSON.stringify(x))
      } catch {
        /* private window */
      }
    },
  ]
}

const SEEN = 'sg:tatort:told'
/** Stories told on this phone, the longest ago first. */
export function told(): string[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
    return Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}
export function remember(story: string) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...told().filter((x) => x !== story), story]))
  } catch {
    /* private window */
  }
}
