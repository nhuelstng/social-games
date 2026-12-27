import { type ReactNode, useState } from 'react'
import { t } from '../../lang'
import type { GeheimratView, RoundView } from '../../game/geheimrat/game'
import { PowerPlan } from './bits'
import { minutes } from './words'

/** Everything that happened in public, latest first. */
export function Minutes({ view, r, children }: { view: GeheimratView; r: RoundView; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="gh-tool" onClick={() => setOpen(true)}>
        {t('Minutes')}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet pt-rules gh-minutes" role="dialog" aria-modal="true" aria-label={t('Minutes')} onClick={(e) => e.stopPropagation()}>
            <h3>{t('Minutes of the council')}</h3>
            {r.terms.length ? (
              <ol reversed>
                {[...r.terms].reverse().map((term) => (
                  <li key={term.n} value={term.n}>
                    {minutes(view, term).map((line, i) => (
                      <span key={i}>{line}</span>
                    ))}
                  </li>
                ))}
              </ol>
            ) : (
              <p>{t('Nothing has been decided yet.')}</p>
            )}
            {r.phase !== 'over' && <PowerPlan powers={r.powers} />}
            <button className="btn primary" onClick={() => setOpen(false)}>
              {t('Close')}
            </button>
            {children}
          </div>
        </div>
      )}
    </>
  )
}
