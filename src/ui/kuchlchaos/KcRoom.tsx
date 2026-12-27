import { type ReactNode, Suspense, use, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ctlOf } from '../../game/kuchlchaos/controls'
import { COUNTDOWN_MS, MIN, shiftPlan } from '../../game/kuchlchaos/game'
import type { Best, KcIntent, KcView, Pace, RunView } from '../../game/kuchlchaos/types'
import { type Lang, lang, LANGS, loadBook, t } from '../../lang'
import { rich } from '../../lang/rich'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Mass, Wall } from './art'
import { HAPPENINGS } from './Events'
import { Rules } from './rules'
import './kuchlchaos.css'
import { Pic } from './pics'
import { Shift } from './Shift'
import { isMuted, onMuted, play, setMuted, wake } from './sound'
import { AWARDS, FIRST, paceName, PACES, Tongue, useTongue } from './words'

// ---------- best on this device ----------

const BEST_KEY = 'sg:kc:best'
type Bests = Partial<Record<Pace, Best>>
function loadBest(): Bests {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}')
    return x && typeof x === 'object' ? (x as Bests) : {}
  } catch {
    return {}
  }
}
const beats = (a: Best, b: Best | null | undefined) => !b || a.shift > b.shift || (a.shift === b.shift && a.orders > b.orders)

// ---------- this phone ----------

function SoundSwitch({ big = false }: { big?: boolean }) {
  const muted = useSyncExternalStore(onMuted, isMuted)
  const flip = () => {
    setMuted(!muted)
    wake()
    if (muted) setTimeout(() => play('done'), 60)
  }
  return (
    <button className={big ? 'chip' : 'kc-tool'} aria-pressed={!muted} aria-label={big ? undefined : t(muted ? 'Sound is off' : 'Sound is on')} onClick={flip}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M3 9 H7 L13 4 V20 L7 15 H3Z" fill="currentColor" />
        {muted ? (
          <path d="M16 9 L22 15 M22 9 L16 15" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5 C18 10.5 18 13.5 16 15.5 M18.5 5.5 C22.5 9 22.5 15 18.5 18.5" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        )}
      </svg>
      {big && t(muted ? 'Sound is off' : 'Sound is on')}
    </button>
  )
}

type AskMotion = { requestPermission?: () => Promise<'granted' | 'denied'> }
/** iPhones only report shaking after being asked, and only ask when tapped. */
function MotionSwitch() {
  const ask = 'DeviceMotionEvent' in window ? (DeviceMotionEvent as unknown as AskMotion).requestPermission : undefined
  const [state, setState] = useState<'ask' | 'granted' | 'denied'>('ask')
  if (!ask) return null
  return (
    <button
      className="chip"
      disabled={state !== 'ask'}
      onClick={() => ask.call(DeviceMotionEvent).then(setState, () => setState('denied'))}
    >
      {t(state === 'ask' ? 'Allow shaking' : state === 'granted' ? 'Shaking allowed' : 'No shaking, rubbing works too')}
    </button>
  )
}

// ---------- the room ----------

export default function KcRoom(props: GameRoomProps) {
  // Every view says what time it is at the host, minus the time it took to arrive. The best
  // guess is the quickest one so far; following each of them would make the sausages twitch.
  const { clockOffset } = props.snap
  const best = useRef(clockOffset)
  if (clockOffset > best.current || clockOffset < best.current - 1_500) best.current = clockOffset
  const drift = best.current - clockOffset

  useEffect(() => {
    addEventListener('pointerdown', wake)
    addEventListener('keydown', wake)
    return () => {
      removeEventListener('pointerdown', wake)
      removeEventListener('keydown', wake)
    }
  }, [])

  return (
    <PartyRoom<KcView, KcIntent>
      {...props}
      game="kuchlchaos"
      className={(v) => `kc-room kc-${v?.run?.phase ?? 'lobby'}`}
      backdrop={(v) => <Wall shelf={!v?.run} />}
      where={(v) => v.run && t('shift {n}', { n: v.run.shift })}
      art={<Mass mood={70} />}
      rules={<Rules />}
    >
      {({ view, now, send }) => <Screens view={view} now={now + drift} send={send} />}
    </PartyRoom>
  )
}

/** What is shouted sounds the same on every phone, whatever else that phone speaks. */
function Kitchen({ speech, children }: { speech: Lang; children: ReactNode }) {
  use(loadBook(speech, 'kuchlchaos'))
  return <Tongue value={speech}>{children}</Tongue>
}

interface ScreenProps {
  view: KcView
  now: number
  send: (i: KcIntent) => void
}

function Screens({ view, now, send }: ScreenProps) {
  const { run } = view
  // The report is worth a fanfare, or a trombone.
  const phase = run?.phase
  const was = useRef(phase)
  useEffect(() => {
    if (was.current === 'shift' && phase === 'break') play('won')
    if (was.current === 'shift' && phase === 'report') play('lost')
    was.current = phase
  }, [phase])
  const speech = view.settings.speech ?? 'en'
  useEffect(() => void loadBook(speech, 'kuchlchaos'), [speech])
  if (!run) return <Lobby view={view} send={send} />
  if (run.phase === 'report') return <Report view={view} run={run} send={send} />
  const reading = run.phase === 'break' && run.startsAt - now > COUNTDOWN_MS
  return (
    <Suspense fallback={null}>
      <Kitchen speech={speech}>{reading ? <Break view={view} run={run} now={now} send={send} /> : <Working view={view} run={run} now={now} send={send} />}</Kitchen>
    </Suspense>
  )
}

function Working({ view, run, now, send }: ScreenProps & { run: RunView }) {
  return (
    <Shift
      view={view}
      run={run}
      now={now}
      send={send}
      tools={
        <>
          <SoundSwitch />
          {isHost(view) && <HostTools send={send} />}
        </>
      }
    />
  )
}

function HostTools({ send }: { send: (i: KcIntent) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="kc-tool" aria-label={t('Close the kitchen')} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M4 8 H20 V21 H4Z" fill="currentColor" />
          <path d="M8 8 L12 3 L16 8" stroke="currentColor" strokeWidth="2.2" fill="none" />
          <path d="M8 13 H16 M8 17 H16" stroke="#fffaf0" strokeWidth="2" />
        </svg>
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{t('Close the kitchen?')}</h3>
            <p>{t('The shift is still running. This ends the evening for everyone.')}</p>
            <button className="btn primary" onClick={() => (setOpen(false), send({ type: 'skip' }))}>
              {t('Close and see the report')}
            </button>
            <button className="btn" onClick={() => (setOpen(false), send({ type: 'lobby' }))}>
              {t('Back to the lobby')}
            </button>
            <button className="btn ghost" onClick={() => setOpen(false)}>
              {t('Keep cooking')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Lobby({ view, send }: Omit<ScreenProps, 'now'>) {
  const host = isHost(view)
  const { pace, speech } = view.settings
  const best = view.best[pace]
  // A new kitchen speaks like the phone of whoever opened it.
  useEffect(() => {
    if (host && !speech) send({ type: 'settings', settings: { speech: lang } })
  }, [host, speech])
  return (
    <PartyLobby view={view} min={MIN} start={t('Open the kitchen')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <Choice
        label={t('How busy is it?')}
        value={pace}
        options={PACES.map(([p]) => [p, paceName(p)] as const)}
        disabled={!host}
        onPick={(p) => send({ type: 'settings', settings: { pace: p } })}
      />
      <Choice
        label={t('What do you shout in?')}
        value={speech ?? 'en'}
        options={LANGS.map((l) => [l.id, l.name] as const)}
        disabled={!host}
        onPick={(l) => send({ type: 'settings', settings: { speech: l } })}
      />
      <p className="label">{t('This phone')}</p>
      <div className="chips">
        <SoundSwitch big />
        <MotionSwitch />
      </div>
      <p className="kc-intro">
        {rich('Orders on your phone, buttons on theirs. <b>Shout.</b>')}
        {best && <> {t('Best in this room: shift {n}, {orders} orders.', { n: best.shift, orders: best.orders })}</>}
      </p>
    </PartyLobby>
  )
}

function Break({ view, run, now, send }: ScreenProps & { run: RunView }) {
  const { seat, shift } = run
  const { sung } = useTongue()
  const crew = run.crew.length
  const plan = shiftPlan(shift, crew, view.settings.pace)
  const before = shiftPlan(Math.max(1, shift - 1), crew, view.settings.pace)
  const secs = (ms: number) => Math.round(ms / 1000)
  const waiting = run.crew.filter((id) => !run.ready.includes(id) && view.players.find((p) => p.id === id)?.connected)
  const news = run.news && HAPPENINGS[run.news]
  const left = Math.max(0, Math.ceil((run.startsAt - now - COUNTDOWN_MS) / 1000))
  return (
    <>
      <div className="content kc-breather">
        <div className="kc-board-head">
          <Mass mood={100} />
          <div>
            <p className="label">{shift === 1 ? t('The guests are thirsty') : t('Shift {n} done, {orders} orders so far', { n: shift - 1, orders: run.total })}</p>
            <h2>{t('Shift {n}', { n: shift })}</h2>
            <p className="kc-goal">
              {rich('Do <b>{n}</b> orders before the Maß is empty.', { n: run.goal })}
            </p>
          </div>
        </div>
        {shift === 1 ? (
          <ol className="kc-first">
            {FIRST.map(([pic, text]) => (
              <li key={pic}>
                <Pic name={pic} />
                <span>{t(text)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            {news && (
              <section className="kc-news">
                <span className="flagged">{t('New this shift')}</span>
                <Pic name={news.pic} />
                <div>
                  <h3>{t(news.title)}</h3>
                  <p>{t(news.how)}</p>
                </div>
              </section>
            )}
            <ul className="kc-changes">
              <li>{t('New panels, a fresh Maß.')}</li>
              <li>{t('{n} seconds per order instead of {before}.', { n: secs(plan.ms), before: secs(before.ms) })}</li>
              {plan.panel > before.panel && <li>{t('{n} things on every panel.', { n: plan.panel })}</li>}
              {!news && <li>{t('No new surprises. You have seen them all.')}</li>}
              {plan.events > before.events && shift > 2 && <li>{t('{n} surprises instead of {before}.', { n: plan.events, before: before.events })}</li>}
            </ul>
          </>
        )}
        {seat && (
          <div className="kc-yours">
            <p className="label">{t('On your panel')}</p>
            <p>
              {seat.panel.map((c) => (
                <span key={c.id}>
                  <Pic name={ctlOf(c.key).pic} />
                  {sung(ctlOf(c.key).name)}
                </span>
              ))}
            </p>
          </div>
        )}
      </div>
      <div className="actions">
        {seat && !seat.ready ? (
          <button className="btn primary" onClick={() => send({ type: 'ready' })}>
            {t('Ready ({n})', { n: left })}
          </button>
        ) : (
          <p className="waiting">
            {seat && waiting.length
              ? t(waiting.length > 3 ? 'Waiting for {names} and others… {n}' : 'Waiting for {names}… {n}', { names: waiting.slice(0, 3).map((id) => nameOf(view, id)).join(', '), n: left })
              : t('Here we go!')}
          </p>
        )}
        {isHost(view) && seat?.ready && waiting.length > 0 && (
          <button className="btn ghost" onClick={() => send({ type: 'skip' })}>
            {t('Start without waiting')}
          </button>
        )}
      </div>
    </>
  )
}

// ---------- the report ----------

const reached = (b: Best | null) => (b ? t('Shift {n}, {orders} orders', { n: b.shift, orders: b.orders }) : t('none yet'))

function Report({ view, run, send }: { view: KcView; run: RunView; send: (i: KcIntent) => void }) {
  const settled = useSettled()
  const { pace } = view.settings
  const mine: Best = { shift: run.shift, orders: run.total }
  // Looked up before this run goes in, and only once.
  const [device] = useState(() => {
    const all = loadBest()
    const old = all[pace] ?? null
    if (run.total > 0 && beats(mine, old)) {
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify({ ...all, [pace]: mine }))
      } catch {
        /* then it stays between us */
      }
      return { best: mine, record: !!old }
    }
    return { best: old, record: false }
  })
  const room = view.best[pace]
  const closed = run.mood <= 0
  return (
    <>
      <div className="content kc-report">
        <div className="head">
          <Mass mood={run.mood} />
          <div>
            <p className="label">{t(closed ? 'The Maß is empty, the guests are off to the pizzeria' : 'The kitchen is closed')}</p>
            <h2>{t('You got to shift {n}', { n: run.shift })}</h2>
            <p className="kc-goal">
              {rich(run.total === 1 ? '<b>{n}</b> order done, {pace}' : '<b>{n}</b> orders done, {pace}', { n: run.total, pace: paceName(pace) })}
            </p>
            {run.record && <span className="kc-record">{t('Room record!')}</span>}
          </div>
        </div>
        <ul className="kc-awards">
          {run.awards.map((a, i) => {
            const w = AWARDS[a.key]
            return (
              <li key={a.id} className={a.id === view.me ? 'me' : ''} style={{ animationDelay: `${0.35 + i * 0.22}s` }}>
                <Pic name={w.pic} />
                <div>
                  <b>{nameOf(view, a.id)}</b>
                  <h3>{t(w.title)}</h3>
                  <p>{w.why(a.n)}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <dl className="kc-bests">
          <div>
            <dt>{t('Best in this room')}</dt>
            <dd>{reached(room)}</dd>
          </div>
          <div>
            <dt>{t(device.record ? 'Best on this phone (new!)' : 'Best on this phone')}</dt>
            <dd>{reached(device.best)}</dd>
          </div>
        </dl>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              {t('Open again')}
            </button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to open again…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
