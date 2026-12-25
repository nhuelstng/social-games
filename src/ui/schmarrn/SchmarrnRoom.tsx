import { useEffect, useLayoutEffect } from 'react'
import type { SeatIntent } from '../../game/party/party'
import { type Cat, CATS, FELL_FOR_ZENZI, FOOLED, FOOLED_WITH_HELP, type SchmarrnIntent, type SchmarrnView, TRUTH } from '../../game/schmarrn/game'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Zenzi } from './art'
import { CAT, Plums } from './bits'
import { remember, seen } from './memory'
import { Pick, Write } from './Play'
import { Reveal } from './Reveal'
import { Podium, Score } from './Score'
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
      where={(v) => v.match && (v.match.phase === 'podium' ? 'the bill' : v.match.double ? 'last question' : `question ${v.match.n} of ${v.match.of}`)}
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
  const set = (settings: Partial<SchmarrnView['settings']>) => send({ type: 'settings', settings })
  const toggle = (c: Cat) => {
    const next = cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c]
    if (next.length) set({ cats: next })
  }
  return (
    <PartyLobby view={view} min={3} send={(i) => send(i.type === 'start' ? { type: 'start', seen: seen() } : i)} start="Light the stove">
      <div className="sm-lobby-zenzi">
        <Zenzi size={92} ladle />
        <p className="sm-says">
          {host ? 'What are we cooking tonight? Tap what goes into the pan.' : `${nameOf(view, view.hostId)} picks the menu. You practise a straight face.`}
        </p>
      </div>
      <p className="label">Questions</p>
      <div className="sm-cats" role="group" aria-label="Questions">
        {CATS.map((c) => (
          <button key={c} className={`sm-cat ${cats.includes(c) ? 'on' : ''}`} aria-pressed={cats.includes(c)} disabled={!host} onClick={() => toggle(c)}>
            <b>{CAT[c].name}</b>
            <span>{CAT[c].about}</span>
            <i aria-hidden>{cats.includes(c) ? '✓' : ''}</i>
          </button>
        ))}
      </div>
      <Choice label="How many" value={rounds} disabled={!host} onPick={(v) => set({ rounds: v })} options={[[4, '4'], [6, '6'], [8, '8'], [12, '12']]} />
      <Choice label="Time to write a lie" value={write} disabled={!host} onPick={(v) => set({ write: v })} options={[[45, '45 s'], [75, '75 s'], [120, '2 min']]} />
      <Choice label="Time to choose" value={pick} disabled={!host} onPick={(v) => set({ pick: v })} options={[[20, '20 s'], [35, '35 s'], [60, '1 min']]} />
    </PartyLobby>
  )
}

function Rules() {
  return (
    <>
      <p>A question comes up. The true answer sounds made up, so you make one up that sounds true.</p>
      <ol>
        <li>Everybody writes a lie. Short, like a real answer.</li>
        <li>All lies and the truth go into one pan. Take the piece you believe.</li>
        <li>Zenzi, the cook, shows who took what, who cooked it, and which one was true.</li>
      </ol>
      <ul className="sm-price">
        <li>
          <Plums n={TRUTH} /> for finding the truth
        </li>
        <li>
          <Plums n={FOOLED} /> for everybody who swallows your lie
        </li>
        <li>
          <Plums n={FOOLED_WITH_HELP} /> instead, if Zenzi whispered it to you
        </li>
        <li>
          <Plums n={FELL_FOR_ZENZI} /> if you swallow a lie of Zenzi's own
        </li>
      </ul>
      <p>The last question counts double. You cannot take your own piece. If two of you write the same lie, both get the plums.</p>
    </>
  )
}
