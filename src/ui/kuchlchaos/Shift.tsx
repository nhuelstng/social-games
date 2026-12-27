// The kitchen while it's busy: rail with the slip, Maß, progress, panel.
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ctlOf, phrase } from '../../game/kuchlchaos/controls'
import { COUNTDOWN_MS, GRACE } from '../../game/kuchlchaos/game'
import type { Echo, KcIntent, KcView, OrderView, RunView, SeatView } from '../../game/kuchlchaos/types'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { nameOf } from '../party/kit'
import { Mass, Sausage, SleepingOma, Steam } from './art'
import { EventLayer, HAPPENINGS } from './Events'
import { buzz, play } from './sound'
import { Plate } from './Things'
import { useTongue } from './words'

interface Props {
  view: KcView
  run: RunView
  now: number
  send: (i: KcIntent) => void
  tools: ReactNode
}

/** True for `ms` after `key` changed; not on the first look, so a reload doesn't replay old news. */
function useFresh(key: number | undefined, ms: number): boolean {
  const seen = useRef(key)
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (seen.current === key) return
    seen.current = key
    setFresh(true)
    const timer = setTimeout(() => setFresh(false), ms)
    return () => clearTimeout(timer)
  }, [key, ms])
  return fresh
}

function SlipText({ order }: { order: Pick<OrderView, 'key' | 'want'> }) {
  const { tongue, sung } = useTongue()
  const [before, value, after] = phrase(ctlOf(order.key), order.want, sung)
  const long = before.length + value.length + after.length
  return (
    <p lang={tongue} className={`kc-say ${long > 27 ? 'long' : ''}`}>
      {before}
      {value && <mark>{value}</mark>}
      {after}
    </p>
  )
}

/** The pass: my slip, clipped to the rail. The one before falls off with a stamp on it. */
function Rail({ seat, frozen, now }: { seat: SeatView; frozen: number | null; now: number }) {
  const { order, slip } = seat
  const last = useRef<OrderView | null>(null)
  const [gone, setGone] = useState<{ order: OrderView; end: string } | null>(null)
  useEffect(() => {
    const before = last.current
    last.current = order
    if (!before || before.id === order?.id || slip?.id !== before.id) return
    setGone({ order: before, end: slip.end })
    if (slip.end === 'done') (play('done'), buzz(40))
    if (slip.end === 'late') (play('late'), buzz([60, 50, 120]))
  }, [order, slip])
  useEffect(() => {
    if (!gone) return
    const timer = setTimeout(() => setGone(null), 750)
    return () => clearTimeout(timer)
  }, [gone])
  const at = frozen ?? now
  const left = order ? (order.until - at) / (order.until - order.from) : 0
  return (
    <div className="kc-rail">
      <div className="bar" aria-hidden />
      {order && !(gone && at < order.from) && (
        <div className="kc-slip" key={order.id} data-key={order.key} data-want={order.want}>
          <span className="peg" aria-hidden />
          <span className="kc-shout">{t(frozen !== null ? 'On hold' : 'Shout it!')}</span>
          <div aria-live="assertive">
            <SlipText order={order} />
          </div>
          <Sausage left={left} still={frozen !== null} />
        </div>
      )}
      {!order && !gone && <div className="kc-slip empty">{t('Next order is on its way…')}</div>}
      {gone && (
        <div className={`kc-slip leaving ${gone.end}`} key={`x${gone.order.id}`} aria-hidden>
          <span className="peg" />
          <span className="kc-shout">{t('Shout it!')}</span>
          <SlipText order={gone.order} />
          <span className="stamp">{t(gone.end === 'done' ? 'Done!' : gone.end === 'late' ? 'Too late' : 'Cancelled')}</span>
        </div>
      )}
    </div>
  )
}

/** Wide things first when there are five, so the panel comes out even. */
const WIDE = ['slider', 'swipe', 'dial', 'switch', 'tap', 'hold', 'button', 'pull']

function Panel({ seat, send, closed }: { seat: SeatView; send: (i: KcIntent) => void; closed: boolean }) {
  // What this hand has set, until the host has dealt with it (`ack`). Without this a view that
  // was on its way already would turn a dial back for a blink.
  const [mine, setMine] = useState<Record<number, { v: number; n: number; at: number }>>({})
  const count = useRef(0)
  const { ack } = seat
  const latest = useRef({ send, ack })
  latest.current = { send, ack }
  const use = useCallback((ctl: number, v: number) => {
    const n = (count.current = Math.max(count.current, latest.current.ack) + 1)
    setMine((m) => ({ ...m, [ctl]: { v, n, at: Date.now() } }))
    latest.current.send({ type: 'do', ctl, v, n })
  }, [])

  const { hand } = seat
  const fresh = useFresh(hand?.n, 1_000)
  useEffect(() => {
    if (!fresh || !hand) return
    play(hand.ok ? 'hand' : 'oops')
    if (!hand.ok) buzz([30, 40, 30])
  }, [fresh, hand?.n])

  const order = useMemo(() => {
    const ids = [...seat.panel]
    if (ids.length !== 5) return ids
    const rank = (key: string) => WIDE.indexOf(ctlOf(key).kind)
    const first = ids.reduce((a, b) => (rank(b.key) < rank(a.key) ? b : a))
    return [first, ...ids.filter((x) => x !== first)]
  }, [seat.panel])

  return (
    <div className={`kc-panel n${order.length}`} key={order.map((x) => x.id).sort().join()} inert={closed}>
      {order.map((x, i) => {
        const m = mine[x.id]
        return (
          <Plate
            key={x.id}
            id={x.id}
            name={x.key}
            v={m && m.n > ack && Date.now() - m.at < 1_500 ? m.v : x.v}
            wide={order.length === 5 && i === 0}
            verdict={fresh && hand?.ctl === x.id ? hand : null}
            onUse={use}
          />
        )
      })}
    </div>
  )
}

function echoText(view: KcView, e: Echo): string {
  const some = e.who.slice(0, 2).map((id) => nameOf(view, id))
  const names = e.who.length > 2 ? t('{names} and others', { names: some.join(', ') }) : listOf(some, t('Somebody'))
  const h = HAPPENINGS[e.kind]
  return e.ok ? t(h.good) : h.bad && t(h.bad, { names })
}

export function Shift({ view, run, now, send, tools }: Props) {
  const { seat, event } = run
  const counting = run.phase === 'break'
  const left = run.startsAt - now
  const digit = Math.max(1, Math.min(3, Math.ceil((left / COUNTDOWN_MS) * 3)))
  const frozen = event && run.frozen ? event.from : null

  // Don't let a slip that has run out hang there until the host's next look at the clock.
  const until = seat?.order?.until
  const late = until !== undefined && frozen === null && !counting && now > until + GRACE + 30
  const id = seat?.order?.id
  useEffect(() => {
    if (late) send({ type: 'nudge' })
  }, [late, id])

  useEffect(() => {
    if (counting) play('tick')
  }, [counting, digit])
  const began = useRef(counting)
  useEffect(() => {
    if (began.current && !counting) play('go')
    began.current = counting
  }, [counting])

  const echo = useFresh(run.echo?.id, 2_200)
  useEffect(() => {
    if (!echo || !run.echo) return
    if (run.echo.kind === 'prosit' && run.echo.ok) play('clink')
    else if (run.echo.kind !== 'swap') play(run.echo.ok ? 'done' : 'late')
  }, [echo])

  // A dent in the Maß is worth a flinch.
  const mood = useRef(run.mood)
  const [dent, setDent] = useState(0)
  useEffect(() => {
    if (run.mood < mood.current - 2) setDent((n) => n + 1)
    mood.current = run.mood
  }, [run.mood])

  if (!seat) return <Watching view={view} run={run} />
  const whisper = event?.kind === 'whisper'
  return (
    <div className={`kc-stage ${counting ? 'counting' : ''}`} data-event={event?.kind}>
      <Steam mood={run.mood} />
      <div className="kc-hud">
        <div className="kc-mood" key={dent} data-dent={dent > 0}>
          <Mass mood={run.mood} />
        </div>
        {counting ? (
          <div className="kc-rail">
            <div className="bar" aria-hidden />
            <div className="kc-slip empty">{t('Look at your panel. The others will shout for these.')}</div>
          </div>
        ) : (
          <Rail seat={seat} frozen={frozen} now={now} />
        )}
      </div>
      <div className="kc-line">
        {whisper ? (
          <div className="kc-whisper" role="alert">
            <SleepingOma />
            <span>
              {rich('<b>Oma is asleep.</b> Whisper!')}
            </span>
          </div>
        ) : (
          <Progress run={run} />
        )}
        {tools}
      </div>
      <Panel seat={seat} send={send} closed={counting || frozen !== null} />
      {event && !whisper && <EventLayer key={event.id} view={view} event={event} now={now} send={send} />}
      {counting && (
        <div className="kc-count" aria-live="assertive">
          <span key={digit}>{digit}</span>
        </div>
      )}
      {echo && run.echo && !event && (
        <div className={`kc-echo ${run.echo.ok ? 'ok' : 'no'}`} role="status">
          {echoText(view, run.echo)}
        </div>
      )}
    </div>
  )
}

function Progress({ run }: { run: RunView }) {
  const f = run.goal ? Math.min(1, run.done / run.goal) : 0
  return (
    <div className="kc-progress" role="progressbar" aria-valuemin={0} aria-valuemax={run.goal} aria-valuenow={run.done} aria-label={t('Orders this shift')}>
      <div className="track">
        <div className="fill" style={{ transform: `scaleX(${f})` }} />
      </div>
      <span>
        {rich('<b>{n}</b> of {goal} orders', { n: run.done, goal: run.goal })}
      </span>
    </div>
  )
}

function Watching({ view, run }: { view: KcView; run: RunView }) {
  return (
    <div className="content center kc-watching">
      <Mass mood={run.mood} />
      <h2>{t('The kitchen is full')}</h2>
      <p className="lede">
        {t('Shift {n} is running without you. You get your own panel when the next one starts. Until then: heckle.', { n: run.shift })}
      </p>
      <Progress run={run} />
      <p className="kc-crew">{run.crew.map((id) => nameOf(view, id)).join(', ')}</p>
    </div>
  )
}
