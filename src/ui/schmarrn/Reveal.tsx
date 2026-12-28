// Piece by piece: who took it, then who cooked it, and at last the truth.
// The host's clock says which beat it is; here are only the lids and the shouting.
import type { MatchView } from '../../game/schmarrn/game'
import { t } from '../../lang'
import { isHost } from '../party/kit'
import { Cloche, type Mood, Zenzi } from './art'
import { listed, Names, Plums, Question } from './bits'
import type { Screen } from './SchmarrnRoom'

export function Reveal({ view, m, send }: Screen & { m: MatchView }) {
  const piece = m.drumroll ? null : m.shown.at(-1)!
  const before = m.drumroll ? m.shown : m.shown.slice(0, -1)
  const known = piece?.kind ?? null
  const truth = known === 'truth'
  const mine = piece?.index === m.mine
  const took = !!piece?.taken.includes(view.me)

  const mood: Mood = m.drumroll ? 'sly' : known === 'house' ? 'laugh' : truth ? (piece!.taken.length ? 'smile' : 'laugh') : known ? 'wow' : 'smile'
  const says = m.drumroll
    ? t('Quiet, please. And the truth is…')
    : !known
      ? took
        ? t('You took this one. Did it taste good?')
        : mine
          ? t('I know whose this is. Not a word.')
          : t('{who} took this one.', { who: listed(view, piece!.taken).replace(/^./, (c) => c.toUpperCase()) })
      : truth
        ? piece!.taken.length
          ? took
            ? t('You found it. Here, have some plums.')
            : t('And somebody even found it!')
          : t('Not one of you. I cook for people who swallow anything.')
        : known === 'house'
          ? took
            ? t('Ha! That one was mine. I will have a plum back.')
            : t('Ha! That one was mine.')
          : mine
            ? t('They swallowed it! Look innocent.')
            : piece!.by.length > 1
              ? t('Two cooks, the same lie. That is a bit worrying.')
              : took
                ? t('Swallowed whole. My condolences.')
                : t('Nicely cooked.')

  return (
    <div className="content sm-show">
      <Question m={m} small />
      <div className={`sm-stage ${truth ? 'true' : ''}`} aria-live="polite">
        {truth && <Sugar />}
        <div className="sm-plate" />
        {piece && (
          <p key={`p${piece.index}`} className={`sm-piece big s${piece.index % 5}`}>
            <span lang={m.lang}>{m.options[piece.index]}</span>
          </p>
        )}
        {/* the lid comes down with every new piece and lifts at once, or rattles until the truth is out */}
        <Cloche key={m.drumroll || truth ? 'lid' : `lid${piece!.index}`} className={`sm-cloche ${m.drumroll ? 'rattle' : 'lift'}`} />
        {known && !truth && (
          <p className="sm-stamp">{t('Schmarrn!')}</p>
        )}
        {truth && <p className="sm-stamp true">{t('True!')}</p>}
      </div>

      <div className="sm-facts">
        {piece && (
          <div className="sm-fact" key={`t${piece.index}`}>
            <span className="label">{t(truth ? 'Found by' : 'Swallowed by')}</span>
            <div className="sm-names">
              {piece.taken.length ? <Names view={view} ids={piece.taken} /> : <span className="sm-nobody">{t('nobody at all')}</span>}
              {truth && piece.taken.length > 0 && <Plums n={m.double ? 6 : 3} />}
            </div>
          </div>
        )}
        {known && !truth && (
          <div className="sm-fact pop" key={`c${piece!.index}`}>
            <span className="label">{t('Cooked by')}</span>
            <div className="sm-names">{known === 'house' ? <span className="sm-name zenzi">{t('Zenzi herself')}</span> : <Names view={view} ids={piece!.by} plums={piece!.earned} />}</div>
          </div>
        )}
      </div>

      <div className="sm-talk">
        <Zenzi size={96} mood={mood} ladle={m.drumroll} className={m.drumroll ? 'drum' : known === 'house' ? 'shake' : ''} />
        <p className="sm-says" key={says}>
          {says}
        </p>
      </div>

      {before.length > 0 && (
        <ul className="sm-leftovers" aria-label={t('Lies so far')}>
          {before.map((x) => (
            <li key={x.index} lang={m.lang}>
              {m.options[x.index]}
            </li>
          ))}
        </ul>
      )}
      {isHost(view) && (
        <button className="link sm-careful" onClick={() => send({ type: 'skip' })}>
          {t('Faster')}
        </button>
      )}
    </div>
  )
}

/** Powdered sugar from above. Fixed places, so that it looks the same on every phone. */
export function Sugar({ n = 46 }: { n?: number }) {
  return (
    <div className="sm-sugar" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1 + 1) % 1
        const size = 3 + r(2) * 7
        return (
          <i
            key={i}
            style={{ left: `${r(1) * 100}%`, width: size, height: size, animationDelay: `${r(3) * 1.6}s`, animationDuration: `${1.8 + r(4) * 1.6}s` }}
          />
        )
      })}
    </div>
  )
}
