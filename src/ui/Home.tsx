import { useRef, useState } from 'react'
import { t } from '../lang'
import { rich } from '../lang/rich'
import { linkTo } from '../app/route'
import { CODE_LENGTH, normalizeCode, savedName } from '../app/store'
import { LanguagePick } from '../lang/Speaks'
import { MAX_NAME } from '../game/imposter'
import { AgeLink } from './Age'
import { Scenery } from './art'
import type { GameInfo } from './games'
import { LegalLink } from './Legal'
import { Alps } from './kart/art'
import './kart/home.css'
import { partyUi } from './party'
import { GameRules, RulesSheet } from './Rules'
import { Sign } from './schafkopf/art'
import { useShare } from './share'

interface Props {
  invitedCode: string | null
  /** null: an invite link that doesn't say which game (older links). */
  game: GameInfo | null
  onCreate: (name: string) => void
  onJoin: (code: string, name: string) => void
  onBack: () => void
}

export function Home({ invitedCode, game, onCreate, onJoin, onBack }: Props) {
  const [name, setName] = useState(savedName)
  const [code, setCode] = useState(invitedCode ?? '')
  const [nudge, setNudge] = useState<'name' | 'code' | null>(null)
  const [rules, setRules] = useState(false)
  const party = partyUi(game?.id)
  const nameRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  const needName = () => {
    if (name.trim()) return false
    setNudge('name')
    nameRef.current?.focus()
    return true
  }
  const create = () => !needName() && onCreate(name.trim())
  const join = () => {
    if (needName()) return
    if (code.length !== CODE_LENGTH) {
      setNudge('code')
      codeRef.current?.focus()
      return
    }
    onJoin(code, name.trim())
  }

  return (
    <main className={`screen home ${game?.id === 'schafkopf' ? 'sk-home' : game?.id === 'kart' ? 'kt-home' : (party?.homeClass ?? 'zg-home')}`}>
      {game?.id === 'schafkopf' ? (
        <div className="sk-home-wall" aria-hidden>
          <Sign className="sk-home-sign" />
        </div>
      ) : game?.id === 'kart' ? (
        <Alps />
      ) : party ? (
        <party.Backdrop />
      ) : (
        <Scenery moon="top" />
      )}
      <div className="content">
        <LanguagePick className="corner" />
        <button className="link back-link" onClick={onBack}>
          ← {t('All games')}
        </button>
        <h1 className="title">{game?.name ?? t('Join a game')}</h1>
        {invitedCode ? (
          <p className="lede">
            {rich('You’re invited to room {code}. Enter your name to join.', { code: <b className="inline-code">{invitedCode}</b> })}
          </p>
        ) : (
          <p className="lede">{game && t(game.lede)}</p>
        )}
        {game && (
          <div className="home-links">
            <button className="link" aria-haspopup="dialog" onClick={() => setRules(true)}>
              {t('How to play')}
            </button>
            {!invitedCode && <ShareGame game={game} />}
            <AgeLink game={game} />
          </div>
        )}

        <label className="field">
          <span className="label">{t('Your name')}</span>
          <input
            ref={nameRef}
            className={`paper-input ${nudge === 'name' ? 'nudge' : ''}`}
            value={name}
            maxLength={MAX_NAME}
            autoComplete="nickname"
            enterKeyHint="go"
            placeholder={t('e.g. Mara')}
            onChange={(e) => (setName(e.target.value), setNudge(null))}
            onKeyDown={(e) => e.key === 'Enter' && (invitedCode ? join() : create())}
          />
        </label>
        {nudge && (
          <p className="form-error" role="alert">
            {t(nudge === 'name' ? 'Enter your name first.' : 'Enter the 4-letter room code.')}
          </p>
        )}

        {invitedCode ? (
          <>
            <button className="btn primary" onClick={join}>
              {t('Join room {code}', { code: invitedCode })}
            </button>
            <button className="btn ghost" onClick={create}>
              {t('Create my own room instead')}
            </button>
          </>
        ) : (
          <>
            <button className="btn primary" onClick={create}>
              {t('Create a room')}
            </button>
            <p className="label join-label">{t('Joining a friend’s room? Enter their code.')}</p>
            <div className="join-row">
              <input
                ref={codeRef}
                className={`paper-input code-input ${nudge === 'code' ? 'nudge' : ''}`}
                value={code}
                placeholder="ABCD"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                aria-label={t('Room code')}
                onChange={(e) => (setCode(normalizeCode(e.target.value)), setNudge(null))}
                onKeyDown={(e) => e.key === 'Enter' && join()}
              />
              <button className="btn secondary" onClick={join}>
                {t('Join')}
              </button>
            </div>
          </>
        )}
      </div>
      <footer className="page-foot">
        <LegalLink />
      </footer>
      {rules && game && (
        <RulesSheet onClose={() => setRules(false)}>
          <GameRules game={game.id} />
        </RulesSheet>
      )}
    </main>
  )
}

/** A link to this game's page, for people who are to look at it or open their own room. */
function ShareGame({ game }: { game: GameInfo }) {
  const [share, copied] = useShare({ title: game.name, text: `${game.name}: ${t(game.desc)}`, url: linkTo({ code: null, game: game.id }) })
  return (
    <button className="link" onClick={share}>
      <span aria-live="polite">{t(copied ? 'Link copied' : 'Share this game')}</span>
    </button>
  )
}
