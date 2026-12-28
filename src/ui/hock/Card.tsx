import type { ReactNode } from 'react'
import { t } from '../../lang'
import type { RoundScreen } from './HockRoom'
import { KIND } from './words'

/** The printed card in the middle of the table. */
export function Card({ m, r, timer, children }: RoundScreen & { timer?: ReactNode; children: ReactNode }) {
  const k = KIND[r.kind]
  return (
    <article className={`hk-card k-${r.kind}`} style={{ '--k': k.color } as React.CSSProperties}>
      <header>
        <b>{k.name}</b>
        <span>{m.at} / {m.of}</span>
        {timer}
      </header>
      {r.phase === 'ask' && <p className="hk-how">{t(k.how)}</p>}
      {children}
    </article>
  )
}
