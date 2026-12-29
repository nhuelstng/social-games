import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../../lang'
import { LanguagePick } from '../../lang/Speaks'
import { LegalLink } from '../Legal'
import { TEAMS } from '../../game/kart/catalog'
import { missing, playsAlone } from '../../game/kart/kart'
import { type KartIntent, type KartView, ownerOf, type Race } from '../../game/kart/types'
import { isOut, type Session, type Snapshot } from '../../net/session'
import { useWakeLock } from '../hooks'
import { Connecting, Status } from '../Room'
import { Bell } from './art'
import { sound } from './audio'
import { Garage } from './Garage'
import { loadFont } from './kit'
import { RaceView } from './RaceView'
import { Pic } from './Pic'
import { assign, type Binding, hasTouch, loadBindings, pads, saveBindings, settle } from './hands'
import { RulesSheet } from '../Rules'
import { HandsList } from './Hands'
import { Rules } from './rules'
import { MyName, seatsOf } from './Seats'
import { Ready, ReadyCount } from './Ready'
import { StickSide } from './Stick'
import { TeamMark, TeamScore } from './Side'
import { Volume } from './Volume'
import { clock } from './words'
import './kart.css'

interface Props {
  code: string
  session: Session
  snap: Snapshot
  onLeave: () => void
}

export default function KartRoom({ code, session, snap, onLeave }: Props) {
  const { status } = snap
  const view = snap.view?.game === 'kart' ? (snap.view as unknown as KartView) : null
  const [menu, setMenu] = useState<false | 'main' | 'hands' | 'rules'>(false)
  useWakeLock(true)
  const send = (i: KartIntent) => session.send(i)
  const race = view?.race ?? null
  const gone = isOut(status)
  const isHost = session.isHost
  const [saved, setSaved] = useState(() => loadBindings(code))
  const seats = view ? seatsOf(view) : [0]
  const bindings = useMemo(() => settle(seats, saved), [seats.join(), saved])
  const bind = (n: number, b: Binding | null) => {
    const { [n]: _, ...rest } = bindings
    const next = b ? assign(seats, bindings, n, b) : rest
    setSaved(next)
    saveBindings(code, next)
  }
  // From the sofa: the start button on any gamepad gets the next race going.
  const canStart = isHost && !!view && !menu && !gone && (!race || !!race.results) && !missing(view)
  const go = useRef(() => {})
  go.current = () => send({ type: 'start' })
  useEffect(() => {
    if (!canStart) return
    let was = true
    const t = setInterval(() => {
      const down = pads().some((p) => p.buttons[9]?.pressed)
      if (down && !was && !document.querySelector('.kt-veil')) go.current()
      was = down
    }, 60)
    return () => clearInterval(t)
  }, [canStart])

  // Alone, the race waits while the menu is open. A host who reloads with it open goes on, too.
  const paused = race?.pausedAt != null
  const halt = !!menu && !!view && playsAlone(view)
  useEffect(() => {
    if (isHost && race && !race.results && halt !== paused) send({ type: 'pause', on: halt })
  }, [isHost, race?.n, !race?.results, halt, paused])

  // Sound needs a tap first; any tap in the room will do.
  useEffect(() => {
    void loadFont()
    addEventListener('pointerup', sound.unlock)
    addEventListener('keydown', sound.unlock)
    return () => {
      removeEventListener('pointerup', sound.unlock)
      removeEventListener('keydown', sound.unlock)
    }
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('kt-lock', !!race && !gone)
    return () => document.documentElement.classList.remove('kt-lock')
  }, [!!race, gone])

  return (
    <main className={`kt-screen ${race && !gone ? 'racing' : ''}`}>
      {view && race && !gone ? (
        <RaceView session={session} view={view} race={race} bindings={bindings} onMenu={() => setMenu('main')} />
      ) : (
        <>
          <header className="kt-bar">
            <span className="kt-brand">
              <Bell /> {'Almabtrieb'}
            </span>
            <Status status={status} />
            <button className="kt-link" onClick={() => setMenu('main')}>
              {t('Menu')}
            </button>
          </header>
          {view && !gone ? <Garage view={view} send={send} bindings={bindings} onBind={bind} /> : <Connecting code={code} status={status} onLeave={onLeave} art={<Bell size={110} />} />}
        </>
      )}
      {view && race?.results && !gone && <Results view={view} race={race} send={send} onLeave={() => setMenu('main')} />}

      {menu === 'hands' && view && (
        <div className="kt-veil" onClick={() => setMenu(false)}>
          <div className="kt-sheet" role="dialog" aria-modal="true" aria-label={t('Controls')} onClick={(e) => e.stopPropagation()}>
            <h3>{t('Who steers with what')}</h3>
            <HandsList view={view} seats={seats} bindings={bindings} onBind={bind} />
            <button className="kt-btn" onClick={() => setMenu(false)}>
              {t(race && !race.results ? 'Back to the race' : 'Done')}
            </button>
          </div>
        </div>
      )}
      {menu === 'rules' && (
        <RulesSheet onClose={() => setMenu(false)}>
          <Rules />
        </RulesSheet>
      )}
      {menu === 'main' && (
        <div className="kt-veil" onClick={() => setMenu(false)}>
          <div className="kt-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{t('Room {code}', { code })}</h3>
            {paused && <p>{t('The race is paused.')}</p>}
            {view && !gone && (
              <div className="kt-seat">
                <MyName view={view} send={send} />
              </div>
            )}
            <button className="kt-btn" onClick={() => setMenu(false)}>
              {t(race && !race.results ? 'Back to the race' : 'Stay')}
            </button>
            {race && !race.results && isHost && (
              <button className="kt-btn quiet" onClick={() => (setMenu(false), send({ type: 'lobby' }))}>
                {t('Stop the race for everyone')}
              </button>
            )}
            {race && document.fullscreenEnabled && !document.fullscreenElement && (
              <button className="kt-btn quiet" onClick={() => (setMenu(false), void document.documentElement.requestFullscreen().catch(() => {}))}>
                {t('Full screen')}
              </button>
            )}
            {view && !gone && (
              <button className="kt-btn quiet" onClick={() => setMenu('hands')}>
                {t('Controls')}
              </button>
            )}
            <button className="kt-btn quiet" onClick={() => setMenu('rules')}>
              {t('How to play')}
            </button>
            {hasTouch() && <StickSide />}
            <Volume />
            <LanguagePick className="kt-lang" />
            <button className="kt-btn quiet" onClick={onLeave}>
              {t(isHost ? 'Close the room' : 'Leave the room')}
            </button>
            <p>{t(isHost ? 'You are the host. If you close the room, the game ends for everyone.' : 'If you leave, a local takes over your kart. You can come back with the same code.')}</p>
            <LegalLink className="on-sheet" />
          </div>
        </div>
      )}
    </main>
  )
}

function Results({ view, race, send, onLeave }: { view: KartView; race: Race; send: (i: KartIntent) => void; onLeave: () => void }) {
  const isHost = view.me === view.hostId
  const host = view.players.find((p) => p.id === view.hostId)
  const results = race.results!
  const ours = (id: string) => ownerOf(id) === view.me
  const mine = results.findIndex((r) => ours(race.racers[r.racer].id))
  const humans = view.players.filter((p) => race.racers.some((r) => r.id === p.id))
  const shared = race.racers.filter((r) => ours(r.id)).length > 1
  const { teams } = race, side = race.racers.find((r) => ours(r.id))?.team, lacks = missing(view)
  const title = teams ? (teams.won === side && !shared ? t('Zünftig! {name} won', { name: t(TEAMS[teams.won].name) }) : t('{name} won', { name: t(TEAMS[teams.won].name) })) : mine === 0 ? (shared ? t('Zünftig! {name} won', { name: race.racers[results[0].racer].name }) : t('Zünftig! You won')) : t(mine > 0 && mine < 3 ? 'On the podium' : mine >= 0 && !shared ? 'Home, all in one piece' : mine >= 0 ? 'Everybody’s home' : 'The race is over')
  return (
    <div className="kt-results">
      <div className="kt-sheet wide" role="dialog" aria-label={t('Results')}>
        <h2>{title}</h2>
        {teams && <TeamScore points={teams.points} mine={shared ? undefined : side} />}
        <ol className="kt-board">
          {results.map((r, i) => {
            const x = race.racers[r.racer]
            return (
              <li key={r.racer} className={`${ours(x.id) ? 'me' : ''} p${i + 1}`}>
                <b className="kt-rank">{i + 1}</b>
                <Pic of={`face:${x.driver}`} />
                <span className="kt-name">
                  {x.team !== undefined && <TeamMark of={x.team} />}
                  {x.name}
                  {r.wreath && <em>{t('full wreath +1')}</em>}
                </span>
                <span className="kt-t">{r.ms === null ? t('still out') : clock(r.ms)}</span>
                <span className="kt-pts">+{r.points}</span>
              </li>
            )
          })}
        </ol>
        {teams && view.teamWins && view.teamWins[0] + view.teamWins[1] > 1 && (
          <p className="kt-total">{t('Races won: {scores}', { scores: TEAMS.map((x, n) => `${t(x.name)} ${view.teamWins![n]}`).join(' · ') })}</p>
        )}
        {humans.length > 1 && view.racesRun > 1 && (
          <p className="kt-total">
            {t('After {n} races: {scores}', {
              n: view.racesRun,
              scores: [...view.players]
                .sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))
                .map((p) => `${p.name} ${view.scores[p.id] ?? 0}`)
                .join(' · '),
            })}
          </p>
        )}
        {isHost && <ReadyCount view={view} />}
        {isHost ? (
          <div className="kt-row">
            <button className="kt-btn go" disabled={lacks === 'team'} onClick={() => (sound.unlock(), send({ type: 'start' }))}>
              {t(lacks === 'team' ? 'Each side needs somebody' : 'Race again')}
            </button>
            <button className="kt-btn" onClick={() => send({ type: 'lobby' })}>
              {t('Change karts')}
            </button>
          </div>
        ) : (
          <>
            <p className="kt-hostnote">{t('Waiting for {name} to go on…', { name: host?.name ?? t('the host') })}</p>
            <div className="kt-row">
              <Ready view={view} send={send} />
              <button className="kt-btn quiet" onClick={onLeave}>
                {t('Leave')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
