import { type ReactNode, Suspense, use } from 'react'
import { lang, LANGS, loadBook, openBook, speak, t } from './index'

/** Everything inside can use the texts of this game. Waits for its book; English never waits. */
export function Speaks({ game, children, fallback = null }: { game: string | null; children: ReactNode; fallback?: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <Opened game={game}>{children}</Opened>
    </Suspense>
  )
}
function Opened({ game, children }: { game: string | null; children: ReactNode }) {
  use(loadBook(lang, game ?? 'core'))
  openBook(game)
  return children
}

/** English, Deutsch, Boarisch: for this device only. */
export function LanguagePick({ className = '' }: { className?: string }) {
  return (
    <div className={`lang-pick ${className}`} role="radiogroup" aria-label={t('Your language')}>
      {LANGS.map((l) => (
        <button key={l.id} role="radio" aria-checked={l.id === lang} lang={l.id} onClick={() => speak(l.id)}>
          {l.name}
        </button>
      ))}
    </div>
  )
}
