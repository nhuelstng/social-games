import { Fragment, type ReactNode } from 'react'
import { log, look } from './index'

type Piece = ReactNode | ((inside: ReactNode) => ReactNode)
const PLAIN = ['b', 'i', 'em', 'strong', 'small', 'br'] as const

/**
 * `t` for texts with something in the middle of them:
 *   rich('<b>Farm</b> {cost}: 1 point.', { cost: <Cost of="farm" /> })
 *   rich('A <red>Prussian</red> decree', { red: (x) => <span className="red">{x}</span> })
 * A tag without a piece of that name is an ordinary one: b, i, em, strong, small, br.
 */
export function rich(text: string, pieces: Record<string, Piece> = {}): ReactNode {
  const found = look(text)
  if (log) for (const part of found.split(/<\/?\w+\/?>|\{\w+\}/)) if (part.trim()) log.said.add(part.trim())
  return parse(found, pieces)
}

function parse(text: string, pieces: Record<string, Piece>): ReactNode {
  const out: ReactNode[] = []
  const token = /\{(\w+)\}|<(\w+)\/>|<(\w+)>(.*?)<\/\3>/gs
  let at = 0, key = 0
  for (const m of text.matchAll(token)) {
    if (m.index > at) out.push(text.slice(at, m.index))
    at = m.index + m[0].length
    const name = m[1] ?? m[2] ?? m[3], inside = m[4] === undefined ? null : parse(m[4], pieces)
    const Tag = m[1] ? undefined : PLAIN.find((p) => p === name)
    // `{b}` in the same text as `<b>` is somebody else, unless the piece takes what's inside.
    const piece = Tag && typeof pieces[name] !== 'function' ? undefined : pieces[name]
    out.push(
      <Fragment key={key++}>
        {typeof piece === 'function' ? piece(inside) : piece !== undefined ? piece : m[1] ? m[0] : Tag ? Tag === 'br' ? <br /> : <Tag>{inside}</Tag> : inside}
      </Fragment>,
    )
  }
  if (at < text.length) out.push(text.slice(at))
  return out.length === 1 ? out[0] : out
}
