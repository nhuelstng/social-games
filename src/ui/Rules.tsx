// How to play: the same text on a game's page, before anybody has opened a room, and in the room.
import { type ComponentType, lazy, type ReactNode, Suspense, useEffect } from 'react'
import { t } from '../lang'
import { LanguagePick, Speaks } from '../lang/Speaks'
import { LegalLink } from './Legal'
import type { GameId } from '../game/registry'

/** Every folder in here with a `rules.tsx` that exports `Rules`. Only loaded once somebody wants to read them. */
const found = import.meta.glob<{ Rules: ComponentType }>('./*/rules.tsx')
const NoRules = () => <p>{t('The rules didn’t load. Check your connection and reload the page.')}</p>
const TEXT = Object.fromEntries(
  Object.entries(found).map(([path, load]) => [path.split('/')[1], lazy(() => load().then((m) => ({ default: m.Rules }), () => ({ default: NoRules })))]),
) as Partial<Record<GameId, ComponentType>>

export function RulesSheet({ title = t('How to play'), onClose, children }: { title?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet pt-rules" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
        <LanguagePick />
        <button className="btn primary" onClick={onClose}>
          {t('Got it')}
        </button>
        <LegalLink className="on-sheet" />
      </div>
    </div>
  )
}

export function GameRules({ game }: { game: GameId }) {
  const Text = TEXT[game] ?? NoRules
  return (
    <Suspense fallback={<p>{t('One moment…')}</p>}>
      <Speaks game={game} fallback={<p>{t('One moment…')}</p>}>
        <Text />
      </Speaks>
    </Suspense>
  )
}
