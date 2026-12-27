// Writing a lie, and taking a piece out of the pan.
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { type MatchView, MAX_LIE } from '../../game/schmarrn/game'
import { dish, same } from '../../game/schmarrn/text'
import { lang, t } from '../../lang'
import { rich } from '../../lang/rich'
import { isHost, nameOf } from '../party/kit'
import { Fork, Zenzi } from './art'
import { Careful, EggTimer, Question, Rail } from './bits'
import { draft, saveDraft } from './memory'
import type { Screen } from './SchmarrnRoom'

type Props = Screen & { m: MatchView }

export function Write({ view, m, now, send }: Props) {
  const key = `${view.code}:${m.n}:${m.q}`
  const [text, setText] = useState(() => draft(key))
  // Someone who reloads after handing in sees what is in the pan, not an empty field.
  const [editing, setEditing] = useState(false)
  /** What I have just handed in, and how often I had been caught before that. */
  const [sent, setSent] = useState<{ close: number; text: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const plays = m.ids.includes(view.me)
  const writing = plays && (m.myLie === null || editing)

  // With a real keyboard one can type at once. On a phone the keyboard would jump up over the question.
  useEffect(() => {
    if (writing && matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true })
  }, [writing])

  const change = (x: string) => {
    setText(x)
    saveDraft(key, x)
  }
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!dish(text, m.lang)) return input.current?.focus()
    setSent({ close: m.myClose, text: dish(text, m.lang) })
    send({ type: 'lie', text })
  }
  // The host has answered: either the lie is in, or it was the truth.
  useEffect(() => {
    if (!sent) return
    if (m.myClose > sent.close) {
      setSent(null)
      change('')
      input.current?.focus()
    } else if (m.myLie !== null && sent.text.startsWith(m.myLie)) {
      setSent(null)
      setEditing(false)
    }
  }, [m.myClose, m.myLie, sent])

  // Time is almost up and there is something in the field: better that than nothing.
  const late = m.endsAt !== null && m.endsAt - now < 1200
  useEffect(() => {
    if (late && writing && text.trim()) send({ type: 'lie', text })
  }, [late])

  const caught = m.myClose > 0 && !text
  const left = MAX_LIE - [...text].length
  /** Zenzi's lie has been taken: is it still hers? */
  const [took, setTook] = useState(false)
  const hers = m.myTip !== null && same(text, m.myTip, m.lang)
  return (
    <>
      <div className="content sm-two">
        <div className="sm-side">
          <Question m={m}>
            <EggTimer endsAt={m.endsAt} total={view.settings.write * 1000} now={now} />
          </Question>
          {writing ? (
            <form className="sm-form" onSubmit={submit}>
              <label className="label" htmlFor="sm-lie">
                {t(caught ? 'Now a lie, please' : 'Your lie')}
              </label>
              <input
                id="sm-lie"
                ref={input}
                className="paper-input"
                value={text}
                maxLength={MAX_LIE}
                placeholder={t('Short, like a real answer')}
                autoComplete="off"
                autoCapitalize="off"
                enterKeyHint="send"
                onChange={(e) => change(e.target.value)}
              />
              {left <= 12 && (
                <p className="sm-left" role="status">
                  {left > 0 ? t(left === 1 ? '{n} letter left' : '{n} letters left', { n: left }) : t('That is as long as a lie can be')}
                </p>
              )}
              <button className="btn primary" type="submit">
                {t('Into the pan')}
              </button>
            </form>
          ) : plays ? (
            <div className="sm-served">
              <p className="label">{t('Your lie is in the pan')}</p>
              <p className="sm-piece s1 still">
                <span>{m.myLie}</span>
              </p>
              <button className="btn ghost small" onClick={() => setEditing(true)}>
                {t('Change it')}
              </button>
            </div>
          ) : (
            <p className="sm-says">{t('You are just in time to watch. The next question is yours too.')}</p>
          )}
        </div>
        <div className="sm-side">
          {writing && (
            <div className={`sm-help ${caught ? 'caught' : ''}`}>
              <Zenzi size={84} mood={caught ? 'wow' : m.myTip ? 'whisper' : 'smile'} />
              {caught ? (
                <p className="sm-says" role="alert">
                  {rich('<b>Psst. That is the truth.</b> Nobody else has noticed. Keep a straight face and write a lie.')}
                </p>
              ) : m.myTip ? (
                <div className="sm-says">
                  <p>
                    {hers
                      ? t('Like this, it brings half the plums. Change it, and you get them all.')
                      : took && text
                        ? t('Now it is your own lie, for all the plums.')
                        : rich('Try <b>“{lie}”</b>. It brings half the plums, or all of them if you change it.', { lie: m.myTip })}
                  </p>
                  {!hers && !(took && text) && (
                    <button className="btn secondary small" onClick={() => (setTook(true), change(m.myTip!), input.current?.focus())}>
                      {t('Take it')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="sm-says">
                  <p>{t('No idea? I can whisper you a lie, for half the plums.')}</p>
                  <button className="btn secondary small" onClick={() => send({ type: 'tip' })}>
                    {t('Help me lie')}
                  </button>
                </div>
              )}
            </div>
          )}
          <Rail view={view} m={m} busy={t('is cooking')} done={t('done')} />
          {isHost(view) && <Careful label={t("Don't wait any longer")} sure={t('Yes, everything into the pan')} onYes={() => send({ type: 'skip' })} />}
        </div>
      </div>
    </>
  )
}

/** Long words need smaller letters or a piece of their own row, so that nothing breaks in the middle. */
const fit = (text: string) => {
  const n = Math.max(...text.split(/[\s-]/).map((w) => w.length))
  return n > 13 || text.length > 32 ? 'wide' : n > 11 ? 'tight' : ''
}

/** All pieces in the pan. */
export function Pick({ view, m, now, send }: Props) {
  const plays = m.ids.includes(view.me)
  const waiting = m.ids.filter((id) => !m.done.includes(id) && view.players.find((p) => p.id === id)?.connected)
  return (
    <div className="content sm-two sm-pick-grid">
      <div className="sm-side">
        <Question m={m} small>
          <EggTimer endsAt={m.endsAt} total={view.settings.pick * 1000} now={now} />
        </Question>
        <p className="sm-todo" role="status">
          {!plays
            ? t('Watch them choose. You play from the next question on.')
            : m.myPick === null
              ? t('One of these is true. Take it.')
              : waiting.length > 1
                ? t('Taken. Waiting for {n} more.', { n: waiting.length })
                : waiting.length
                  ? t('Taken. Waiting for {name}.', { name: nameOf(view, waiting[0]) })
                  : t('Taken.')}
        </p>
      </div>
      <div className="sm-pan">
        <div className="sm-pan-in" lang={m.lang}>
          {m.options.map((text, i) => (
            <button
              key={i}
              className={`sm-piece s${i % 5} ${fit(text)} ${m.myPick === i ? 'on' : ''} ${m.mine === i ? 'mine' : ''}`}
              style={{ animationDelay: `${i * 60}ms` }}
              disabled={!plays || m.mine === i}
              aria-pressed={m.myPick === i}
              onClick={() => send({ type: 'pick', index: i })}
            >
              <span>
                {text}
                {m.mine === i && <small lang={lang}>{t('your lie')}</small>}
              </span>
              {m.myPick === i && <Fork className="sm-fork" />}
            </button>
          ))}
        </div>
      </div>
      <div className="sm-side sm-below">
        <Rail view={view} m={m} busy={t('is choosing')} done={t('has a piece')} />
        {isHost(view) && <Careful label={t("Don't wait any longer")} sure={t('Yes, take the pan off the stove')} onYes={() => send({ type: 'skip' })} />}
      </div>
    </div>
  )
}
