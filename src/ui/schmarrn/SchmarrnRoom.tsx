import { useEffect, useLayoutEffect } from 'react'
import type { SeatIntent } from '../../game/party/party'
import { type Cat, CATS, langOf, type SchmarrnIntent, type SchmarrnView } from '../../game/schmarrn/game'
import { lang, LANGS, t } from '../../lang'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Zenzi } from './art'
import { CAT } from './bits'
import { light, questionsIn } from './decks'
import { remember } from './memory'
import { Pick, Write } from './Play'
import { Reveal } from './Reveal'
import { Podium, Score } from './Score'
import { Rules } from './rules'
import './schmarrn.css'

type Intent = SchmarrnIntent | SeatIntent
export type Screen = PartyScreen<SchmarrnView, Intent>

export default function SchmarrnRoom(props: GameRoomProps) {
  // The host's phone remembers which questions it has already served, over all rooms.
  const view = props.snap.view as SchmarrnView | null
  const served = props.session.isHost && view?.game === 'schmarrn' ? view.match?.answer?.id : null
  useEffect(() => {
    if (served) remember(served)
  }, [served])

  return (
    <PartyRoom<SchmarrnView, Intent>
      {...props}
      game="schmarrn"
      className={(v) => `sm-room sm-at-${v?.match?.phase ?? 'lobby'}`}
      backdrop={
        <div className="sm-kitchen" aria-hidden>
          <div className="sm-cloth" />
        </div>
      }
      where={(v) => v.match && (v.match.phase === 'podium' ? t('the bill') : v.match.double ? t('last question') : t('question {n} of {of}', { n: v.match.n, of: v.match.of }))}
      art={<Zenzi size={150} ladle mood="wow" />}
      rules={<Rules />}
    >
      {(screen) => <Phase {...screen} />}
    </PartyRoom>
  )
}

function Phase(s: Screen) {
  const m = s.view.match
  // A new key per question, so that drafts and animations start fresh.
  const key = m ? `${m.n}${m.q}` : ''
  // The host has just scrolled down the lobby: the question must not open above the screen.
  useLayoutEffect(() => {
    // In braces: new browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0)
  }, [key, m?.phase])
  switch (m?.phase) {
    case undefined:
      return <Lobby {...s} />
    case 'write':
      return <Write key={key} {...s} m={m} />
    case 'pick':
      return <Pick key={key} {...s} m={m} />
    case 'reveal':
      return <Reveal key={key} {...s} m={m} />
    case 'score':
      return <Score key={key} {...s} m={m} />
    case 'podium':
      return <Podium {...s} m={m} />
  }
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view)
  const { cats, rounds, write, pick } = view.settings
  const spoken = langOf(view.settings)
  const set = (settings: Partial<SchmarrnView['settings']>) => send({ type: 'settings', settings })
  // The questions start out in the language of the host's phone, and follow it until somebody chooses.
  useEffect(() => {
    if (host && view.settings.phone !== lang) set({ phone: lang })
  }, [])
  // So that nobody waits for them later.
  useEffect(() => {
    if (host) void questionsIn(spoken)
  }, [host, spoken])
  const toggle = (c: Cat) => {
    const next = cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c]
    if (next.length) set({ cats: next })
  }
  return (
    <PartyLobby view={view} min={3} send={(i) => (i.type === 'start' ? void light(view.settings, send) : send(i))} start={t('Light the stove')}>
      <div className="sm-lobby-zenzi">
        <Zenzi size={92} ladle />
        <p className="sm-says">
          {host
            ? t('What are we cooking tonight? Tap what goes into the pan.')
            : t('{name} picks the menu. You practise a straight face.', { name: nameOf(view, view.hostId) })}
        </p>
      </div>
      <p className="label">{t('Questions')}</p>
      <div className="sm-cats" role="group" aria-label={t('Questions')}>
        {CATS.map((c) => (
          <button key={c} className={`sm-cat ${cats.includes(c) ? 'on' : ''}`} aria-pressed={cats.includes(c)} disabled={!host} onClick={() => toggle(c)}>
            <b>{t(CAT[c].name)}</b>
            <span>{t(CAT[c].about)}</span>
            <i aria-hidden>{cats.includes(c) ? '✓' : ''}</i>
          </button>
        ))}
      </div>
      <Choice label={t('Language of the questions')} value={spoken} disabled={!host} onPick={(v) => set({ lang: v })} options={LANGS.map((l) => [l.id, l.name])} />
      <Choice label={t('How many')} value={rounds} disabled={!host} onPick={(v) => set({ rounds: v })} options={[[4, '4'], [6, '6'], [8, '8'], [12, '12']]} />
      <Choice label={t('Time to write a lie')} value={write} disabled={!host} onPick={(v) => set({ write: v })} options={[[45, t('{n} s', { n: 45 })], [75, t('{n} s', { n: 75 })], [120, t('{n} min', { n: 2 })]]} />
      <Choice label={t('Time to choose')} value={pick} disabled={!host} onPick={(v) => set({ pick: v })} options={[[20, t('{n} s', { n: 20 })], [35, t('{n} s', { n: 35 })], [60, t('{n} min', { n: 1 })]]} />
    </PartyLobby>
  )
}
