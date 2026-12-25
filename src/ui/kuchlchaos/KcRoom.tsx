import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ctlOf } from '../../game/kuchlchaos/controls'
import { COUNTDOWN_MS, MIN, shiftPlan } from '../../game/kuchlchaos/game'
import type { AwardKey, Best, KcIntent, KcView, Pace, RunView } from '../../game/kuchlchaos/types'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Mass, Wall } from './art'
import { HAPPENINGS } from './Events'
import './kuchlchaos.css'
import { Pic } from './pics'
import { Shift } from './Shift'
import { isMuted, onMuted, play, setMuted, wake } from './sound'

const PACES: [Pace, string][] = [['gentle', 'Sunday lunch'], ['regular', 'Saturday night'], ['wiesn', 'Last hour at the Wiesn']]
const paceName = (p: Pace) => PACES.find((x) => x[0] === p)![1]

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
    <button className={big ? 'chip' : 'kc-tool'} aria-pressed={!muted} aria-label={big ? undefined : muted ? 'Sound is off' : 'Sound is on'} onClick={flip}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M3 9 H7 L13 4 V20 L7 15 H3Z" fill="currentColor" />
        {muted ? (
          <path d="M16 9 L22 15 M22 9 L16 15" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5 C18 10.5 18 13.5 16 15.5 M18.5 5.5 C22.5 9 22.5 15 18.5 18.5" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        )}
      </svg>
      {big && (muted ? 'Sound is off' : 'Sound is on')}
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
      {state === 'ask' ? 'Allow shaking' : state === 'granted' ? 'Shaking allowed' : 'No shaking, rubbing works too'}
    </button>
  )
}

// ---------- the room ----------

const RULES = (
  <>
    <ol>
      <li>Your slip shows an order. The thing it needs is mostly on somebody else’s phone, so shout it.</li>
      <li>Listen to the others. If you have what they shout for, press, turn or pull it.</li>
      <li>The sausage shows the time left. When the Dackel has eaten it, the guests get grumpy.</li>
      <li>Touching something nobody asked for annoys them as well.</li>
      <li>Do enough orders and the next shift starts: faster, with new panels, and from shift 2 on with surprises.</li>
      <li>When the Maß is empty, the kitchen closes.</li>
    </ol>
  </>
)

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
      where={(v) => v.run && `shift ${v.run.shift}`}
      art={<Mass mood={70} />}
      rules={RULES}
    >
      {({ view, now, send }) => <Screens view={view} now={now + drift} send={send} />}
    </PartyRoom>
  )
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
  if (!run) return <Lobby view={view} send={send} />
  if (run.phase === 'report') return <Report view={view} run={run} send={send} />
  if (run.phase === 'break' && run.startsAt - now > COUNTDOWN_MS) return <Break view={view} run={run} now={now} send={send} />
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
      <button className="kc-tool" aria-label="Close the kitchen" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M4 8 H20 V21 H4Z" fill="currentColor" />
          <path d="M8 8 L12 3 L16 8" stroke="currentColor" strokeWidth="2.2" fill="none" />
          <path d="M8 13 H16 M8 17 H16" stroke="#fffaf0" strokeWidth="2" />
        </svg>
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Close the kitchen?</h3>
            <p>The shift is still running. This ends the evening for everyone.</p>
            <button className="btn primary" onClick={() => (setOpen(false), send({ type: 'skip' }))}>
              Close and see the report
            </button>
            <button className="btn" onClick={() => (setOpen(false), send({ type: 'lobby' }))}>
              Back to the lobby
            </button>
            <button className="btn ghost" onClick={() => setOpen(false)}>
              Keep cooking
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Lobby({ view, send }: Omit<ScreenProps, 'now'>) {
  const host = isHost(view)
  const { pace } = view.settings
  const best = view.best[pace]
  return (
    <PartyLobby view={view} min={MIN} start="Open the kitchen" send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <Choice
        label="How busy is it?"
        value={pace}
        options={PACES}
        disabled={!host}
        onPick={(p) => send({ type: 'settings', settings: { pace: p } })}
      />
      <p className="label">This phone</p>
      <div className="chips">
        <SoundSwitch big />
        <MotionSwitch />
      </div>
      <p className="kc-intro">
        Orders on your phone, buttons on theirs. <b>Shout.</b>
        {best && (
          <>
            {' '}
            Best in this room: shift {best.shift}, {best.orders} orders.
          </>
        )}
      </p>
    </PartyLobby>
  )
}

const FIRST: [string, string][] = [
  ['speech', 'Shout the order on your slip. Somebody else has the button.'],
  ['bell', 'Listen for the things on your panel. They want them now.'],
  ['handle', 'Hands off what nobody asked for. The guests notice.'],
]

function Break({ view, run, now, send }: ScreenProps & { run: RunView }) {
  const { seat, shift } = run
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
            <p className="label">{shift === 1 ? 'The guests are thirsty' : `Shift ${shift - 1} done, ${run.total} orders so far`}</p>
            <h2>Shift {shift}</h2>
            <p className="kc-goal">
              Do <b>{run.goal}</b> orders before the Maß is empty.
            </p>
          </div>
        </div>
        {shift === 1 ? (
          <ol className="kc-first">
            {FIRST.map(([pic, text]) => (
              <li key={pic}>
                <Pic name={pic} />
                <span>{text}</span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            {news && (
              <section className="kc-news">
                <span className="flagged">New this shift</span>
                <Pic name={news.pic} />
                <div>
                  <h3>{news.title}</h3>
                  <p>{news.how}</p>
                </div>
              </section>
            )}
            <ul className="kc-changes">
              <li>New panels, a fresh Maß.</li>
              <li>
                {secs(plan.ms)} seconds per order instead of {secs(before.ms)}.
              </li>
              {plan.panel > before.panel && <li>{plan.panel} things on every panel.</li>}
              {!news && <li>No new surprises. You have seen them all.</li>}
              {plan.events > before.events && shift > 2 && <li>{plan.events} surprises instead of {before.events}.</li>}
            </ul>
          </>
        )}
        {seat && (
          <div className="kc-yours">
            <p className="label">On your panel</p>
            <p>
              {seat.panel.map((c) => (
                <span key={c.id}>
                  <Pic name={ctlOf(c.key).pic} />
                  {ctlOf(c.key).name}
                </span>
              ))}
            </p>
          </div>
        )}
      </div>
      <div className="actions">
        {seat && !seat.ready ? (
          <button className="btn primary" onClick={() => send({ type: 'ready' })}>
            Ready ({left})
          </button>
        ) : (
          <p className="waiting">
            {seat && waiting.length
              ? `Waiting for ${waiting.slice(0, 3).map((id) => nameOf(view, id)).join(', ')}${waiting.length > 3 ? ' and others' : ''}… ${left}`
              : 'Here we go!'}
          </p>
        )}
        {isHost(view) && seat?.ready && waiting.length > 0 && (
          <button className="btn ghost" onClick={() => send({ type: 'skip' })}>
            Start without waiting
          </button>
        )}
      </div>
    </>
  )
}

// ---------- the report ----------

const secs = (ms: number) => (ms / 1000).toFixed(1)
const AWARDS: Record<AwardKey, { title: string; pic: string; why: (n: number) => string }> = {
  hands: { title: 'Kitchen octopus', pic: 'handshake', why: (n) => `${n} orders done with those hands` },
  voice: { title: 'Loudest voice in the valley', pic: 'horn', why: (n) => `got ${n} shouts through` },
  fast: { title: 'Quicker than the Dackel', pic: 'dackel', why: (n) => `fastest order: ${secs(n)} seconds` },
  close: { title: 'Nerves of butter', pic: 'butter', why: (n) => `saved one with ${secs(n)} seconds left` },
  own: { title: 'Talks to the stove', pic: 'pot', why: (n) => `gave ${n} orders to nobody else` },
  fumble: { title: 'Butterfingers of the evening', pic: 'fish', why: (n) => `${n} things nobody had asked for` },
  wind: { title: 'Shouted into the wind', pic: 'cloud', why: (n) => `${n} orders eaten by the Dackel` },
  tuba: { title: 'Tuba toucher', pic: 'tuba', why: (n) => (n === 1 ? 'bumped into the band' : `bumped into the band ${n} times`) },
  steady: { title: 'Calm as a cow', pic: 'cow', why: (n) => (n ? `only ${n} wrong ${n === 1 ? 'move' : 'moves'}` : 'not one wrong move') },
  ladle: { title: 'Held the ladle', pic: 'soup', why: () => 'and held it very well' },
}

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
            <p className="label">{closed ? 'The Maß is empty, the guests are off to the pizzeria' : 'The kitchen is closed'}</p>
            <h2>You got to shift {run.shift}</h2>
            <p className="kc-goal">
              <b>{run.total}</b> {run.total === 1 ? 'order' : 'orders'} done, {paceName(pace)}
            </p>
            {run.record && <span className="kc-record">Room record!</span>}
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
                  <h3>{w.title}</h3>
                  <p>{w.why(a.n)}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <dl className="kc-bests">
          <div>
            <dt>Best in this room</dt>
            <dd>{room ? `Shift ${room.shift}, ${room.orders} orders` : 'none yet'}</dd>
          </div>
          <div>
            <dt>Best on this phone{device.record ? ' (new!)' : ''}</dt>
            <dd>{device.best ? `Shift ${device.best.shift}, ${device.best.orders} orders` : 'none yet'}</dd>
          </div>
        </dl>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              Open again
            </button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to open again…</p>
        )}
      </div>
    </>
  )
}
