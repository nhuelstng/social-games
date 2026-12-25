import { type ReactNode, useState } from 'react'
import type { GeheimratView, RoundView } from '../../game/geheimrat/game'
import { PowerPlan } from './bits'
import { minutes } from './words'

/** Everything that happened in public, latest first. */
export function Minutes({ view, r, children }: { view: GeheimratView; r: RoundView; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="gh-tool" onClick={() => setOpen(true)}>
        Minutes
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet pt-rules gh-minutes" role="dialog" aria-modal="true" aria-label="Minutes" onClick={(e) => e.stopPropagation()}>
            <h3>Minutes of the council</h3>
            {r.terms.length ? (
              <ol reversed>
                {[...r.terms].reverse().map((t) => (
                  <li key={t.n} value={t.n}>
                    {minutes(view, t).map((line, i) => (
                      <span key={i}>{line}</span>
                    ))}
                  </li>
                ))}
              </ol>
            ) : (
              <p>Nothing has been decided yet.</p>
            )}
            {r.phase !== 'over' && <PowerPlan powers={r.powers} />}
            <button className="btn primary" onClick={() => setOpen(false)}>
              Close
            </button>
            {children}
          </div>
        </div>
      )}
    </>
  )
}
