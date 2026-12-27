// Planning a year: draw, pick orders, say "done". What is drawn lives here and goes to the
// host after every stroke, so a reload or the end of the clock doesn't lose it.
import { useEffect, useMemo, useState } from 'react'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { survey } from '../../game/bockerl/bot'
import type { BkIntent, TableView } from '../../game/bockerl/game'
import { EDGES, reach, townAt, TOWNS } from '../../game/bockerl/land'
import {
  check, COST, express, FEAST, MOST_TRAINS, net, nothing, type Order, payOf, type Plan, planPrice, price, PRIZE, stripPrice, type Strip, TRAIN, way, withPlan, worth,
} from '../../game/bockerl/rules'
import { formatClock } from '../hooks'
import { COLOURS, Crown, GoodIcon, GoodMark, INK, Stopwatch, Token } from './art'
import { Board, type Shown } from './Board'
import { pt } from './Ground'
import { points, type Ride, Trains } from './Trains'
import { calendar, GOODS, headline, marks, town } from './words'

/** Towns that have a railway. */
export const openTowns = (tb: Pick<TableView, 'lines'>) => new Set(Object.keys(tb.lines).flatMap((e) => [townAt(EDGES[Number(e)].a), townAt(EDGES[Number(e)].b)]).filter((x) => x >= 0))

/** While people think, a train of every railway shuttles over its longest stretch. */
export function shuttles(tb: Pick<TableView, 'lines' | 'seats' | 'year'>, since: number): Ride[] {
  return tb.seats.flatMap((_, seat) => {
    const mine = net(tb, seat), start = [...mine].find((n) => townAt(n) >= 0)
    if (start === undefined) return []
    const cost = (e: number) => (tb.lines[e]?.o.includes(seat) ? 1 : Infinity)
    const far = (from: number) => {
      const r = reach([from], cost), to = [...mine].filter((n) => townAt(n) >= 0).sort((a, b) => r.far[b] - r.far[a])[0]
      return { to, path: r.path(to) }
    }
    const a = far(start).to, way = far(a)
    return [{ key: `s${seat}`, seat, points: points(way.path, a), from: since - seat * 3700, to: since - seat * 3700 + way.path.length * 2600, loop: true, size: 0.9 }]
  })
}

export function Players({ tb, note, worths }: { tb: TableView; note?: (i: number) => string; worths?: number[] }) {
  return (
    <ul className="bk-players">
      {tb.chairs.map((c, i) => (
        <li key={i} className={`${i === tb.me ? 'me' : ''} ${c.away ? 'away' : ''}`} style={{ borderColor: COLOURS[i] }}>
          <Token colour={COLOURS[i]} />
          <b>{i === tb.me ? t('You') : c.name}</b>
          <span className="bk-worth" title={t('Money and towns')}>{worths ? worths[i] : worth(tb, i)}</span>
          <span className="bk-note">{note ? note(i) : t(c.away ? 'away' : c.ready ? 'done' : 'planning')}</span>
        </li>
      ))}
    </ul>
  )
}

/** Marks for one order: where from, where to, and the way the train would take. */
export function OrderMarks({ order, path }: { order: Order; path: number[] }) {
  const a = pt(TOWNS[order.from].at), b = pt(TOWNS[order.to].at), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.22
  return (
    <g className="bk-marks">
      {path.length ? (
        path.map((e) => {
          const p = pt(EDGES[e].a), q = pt(EDGES[e].b)
          return <path key={e} d={`M${p.x} ${p.y}L${q.x} ${q.y}`} className="bk-glow" />
        })
      ) : (
        <path d={`M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`} className="bk-wish" />
      )}
      {[a, b].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="19" className="bk-ring" />)}
      <g transform={`translate(${a.x - 2} ${a.y - 34})`}>
        <path d="M0 21l-7-8h14z" fill="#fff6df" stroke={INK} strokeWidth="2" />
        <circle r="15" fill="#fff6df" stroke={INK} strokeWidth="2.2" />
        <GoodMark good={order.good} scale={0.85} />
      </g>
      <g transform={`translate(${b.x + 2} ${b.y - 10})`}>
        <path d="M0 0V-31" stroke={INK} strokeWidth="3" />
        <path d="M0 -32H24V-16H0z" fill="#b5281d" stroke={INK} strokeWidth="2" />
        <path d="M0 -32h8v8H0zm16 0h8v8h-8zM8 -24h8v8H8z" fill="#fff6df" />
      </g>
    </g>
  )
}

/** One colour each, on the map and in the list. */
const EXPRESS = ['#b5281d', '#1f55a8', '#7a4a12']
function ExpressMarks({ lines }: { lines: TableView['express'] }) {
  return (
    <g className="bk-marks">
      {lines.map((x, k) => {
        const a = pt(TOWNS[x.a].at), b = pt(TOWNS[x.b].at), bend = Math.hypot(b.x - a.x, b.y - a.y) * 0.1 * (k - 1)
        return (
          <g key={k} stroke={EXPRESS[k]}>
            <path d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + bend} ${(a.y + b.y) / 2 + bend} ${b.x} ${b.y}`} className="bk-wish" style={{ stroke: EXPRESS[k], strokeWidth: 6 }} />
            {[a, b].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="19" className="bk-ring" style={{ stroke: EXPRESS[k] }} />)}
          </g>
        )
      })}
    </g>
  )
}

/** A secret bet. The slider only tells the host when the thumb lets go. */
function Feast({ spent, most, onSpend, onClose }: { spent: number; most: number; onSpend: (n: number) => void; onClose: () => void }) {
  const [n, setN] = useState(spent)
  const settle = () => n !== spent && onSpend(n)
  return (
    <>
      <p>{t('He gives {first} M to whoever celebrates most and {second} to the second. What you spend is gone either way.', { first: FEAST[0], second: marks(FEAST[1]) })}</p>
      <label className="bk-feast">
        <input type="range" min={0} max={most} value={Math.min(n, most)} aria-label={t('Marks for the celebration')} onChange={(e) => setN(Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle} />
        <b>{Math.min(n, most)} M</b>
      </label>
      <button className="btn ghost small" onClick={() => (settle(), onClose())}>{t('Close')}</button>
    </>
  )
}

export function PlanDesk({ tb, now, offset, isHost, send }: { tb: TableView; now: number; offset: number; isHost: boolean; send: (i: BkIntent) => void }) {
  const me = tb.me
  const [plan, setPlan] = useState<Plan>(tb.plan ?? nothing())
  /** The track before each stroke, for "undo". */
  const [past, setPast] = useState<Strip[][]>(() => (tb.plan?.track.length ? [[]] : []))
  const [digging, setDigging] = useState(false)
  const [begin, setBegin] = useState<number | null>(null)
  /** An order, or one of the cards in front of them. */
  const [chosen, setChosen] = useState<number | 'express' | 'king' | null>(null)
  const [hint, setHint] = useState<{ text: string; at: number } | null>(null)
  const [asking, setAsking] = useState(false)
  const done = me !== null && tb.chairs[me].ready

  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => setHint(null), 3200)
    return () => clearTimeout(id)
  }, [hint])

  // A new partner's plan can't break mine: lines and orders only change between years.
  const change = (next: Plan, ready = false) => {
    if (me === null) return
    const wrong = check(tb, me, next)
    if (wrong) return setHint({ text: t(wrong === 'money' ? 'Not enough money for that.' : 'That doesn’t work.'), at: now })
    setPlan(next)
    send({ type: 'plan', year: tb.year, plan: next, ready })
  }
  const say = (text: string) => setHint({ text, at: now })
  const seat = me ?? 0, till = me === null ? 0 : tb.seats[seat].money, left = till - (me === null ? 0 : planPrice(tb, seat, plan))
  const lines = useMemo(() => (me === null ? tb.lines : withPlan(tb, me, plan.track)), [tb, me, plan.track])
  const from = useMemo(() => {
    const n = me === null ? new Set<number>() : net({ lines }, me)
    if (!n.size && begin !== null) n.add(begin)
    return n
  }, [lines, me, begin])
  const open = useMemo(() => openTowns(tb), [tb.lines])

  /** A section drawn over again with the other pencil only costs the difference. */
  const cost = (s: Strip) => stripPrice(tb, s) - (plan.track.some((o) => o.e === s.e) ? price(s.e, 0, tb.news) : 0)
  const draw = (strips: Strip[]) => {
    setPast([...past, plan.track])
    change({ ...plan, track: [...plan.track.map((o) => strips.find((s) => s.e === o.e) ?? o), ...strips.filter((s) => !plan.track.some((o) => o.e === s.e))] })
  }
  /** Taking track back can leave a train without a way. */
  const undo = () => {
    const track = past.at(-1) ?? [], after = withPlan(tb, seat, track)
    setPast(past.slice(0, -1))
    change({ ...plan, track, runs: plan.runs.filter((r) => way(after, seat, tb.orders.find((o) => o.id === r.order)!, 1, tb.news)) })
  }

  // ---------- orders ----------
  const trains = me === null ? 0 : tb.seats[seat].trains + (plan.buy ? 1 : 0), idle = trains - plan.runs.length
  const orders = useMemo(() => [...tb.orders].sort((a, b) => payOf(b, tb.news) - payOf(a, tb.news)), [tb.orders, tb.news])
  const ways = useMemo(() => Object.fromEntries(tb.orders.map((o) => [o.id, me === null ? null : { fast: way(lines, me, o, 1, tb.news), cheap: way(lines, me, o, 0, tb.news) }])), [tb, lines, me])
  const order = orders.find((o) => o.id === chosen) ?? null
  const run = plan.runs.find((r) => r.order === chosen)
  const missing = useMemo(() => {
    if (!order || me === null || ways[order.id]?.fast) return null
    const a = TOWNS[order.from].at, b = TOWNS[order.to].at
    // Nothing built yet: straight from one to the other.
    if (!from.size) return survey(tb, me, plan.track, [a], b)
    const one = survey(tb, me, plan.track, from, a)
    const ends = new Set([...from, ...one.flatMap((s) => [EDGES[s.e].a, EDGES[s.e].b])])
    return [...one, ...survey(tb, me, [...plan.track, ...one], ends, b)]
  }, [order, me, ways, from, plan.track, tb])
  const missingCost = missing?.reduce((n, s) => n + stripPrice(tb, s), 0) ?? 0
  const toggle = (id: number, fast: 0 | 1) => {
    const others = plan.runs.filter((r) => r.order !== id)
    change({ ...plan, runs: run && run.fast === fast ? others : [...others, { order: id, fast }] })
  }
  /** The two fastest on each express line, with what I have planned. */
  const times = useMemo(() => tb.express.map((x) => tb.seats.flatMap((_, i) => {
    const w = express(i === me ? lines : tb.lines, i, x)
    return w ? [{ i, hours: w.hours }] : []
  }).sort((a, b) => a.hours - b.hours || Number(b.i === me) - Number(a.i === me)).slice(0, 2)), [tb, lines, me])
  const held = times.filter((l) => l[0]?.i === me).length
  const others = order && me !== null ? tb.seats.flatMap((_, i) => {
    const w = i === me ? null : way(tb.lines, i, order, 1, tb.news)
    return w ? [{ i, hours: w.hours }] : []
  }).sort((a, b) => a.hours - b.hours) : []

  // ---------- picture ----------
  const sections = useMemo((): Shown[] => [
    ...Object.entries(tb.lines).filter(([e]) => !plan.track.some((s) => s.e === Number(e))).map(([e, line]) => ({ e: Number(e), line })),
    ...plan.track.map((s) => ({ e: s.e, line: lines[s.e], look: 'plan' as const })),
  ], [tb.lines, plan.track, lines])
  const rides = useMemo(() => shuttles(tb, tb.since), [tb.lines, tb.since])
  const path = order ? (run ? (run.fast ? ways[order.id]?.fast : ways[order.id]?.cheap) : ways[order.id]?.fast)?.path ?? [] : []

  const waiting = tb.chairs.flatMap((c, i) => (c.id !== null && !c.ready && !c.away && i !== me ? [c.name] : []))
  const news = headline(tb.news), ahead = headline(tb.ahead), clock = tb.endsAt === null ? null : tb.endsAt - now
  const nothingYet = !plan.track.length && !plan.runs.length && !plan.buy && !plan.feast
  const finish = () => {
    const reachable = tb.orders.some((o) => ways[o.id]?.fast && !plan.runs.some((r) => r.order === o.id))
    if (!asking && (nothingYet || (idle > 0 && reachable))) return setAsking(true)
    setAsking(false)
    setChosen(null)
    change(plan, true)
  }
  const pick = (id: number | 'express' | 'king') => {
    setChosen(chosen === id ? null : id)
    setAsking(false)
  }

  return (
    <div className="bk-desk">
      <Players tb={tb} />
      <p className="bk-news">
        {me !== null && !from.size && !done ? rich('<b>{year}.</b> Tap a town to begin your line and tap or draw where it goes. Or pick an order below.', { year: calendar(tb.year) }) : <><b>{news.head}.</b> {news.body}</>}
        {tb.year < tb.years && <span> {ahead.ahead}</span>}
      </p>
      <Board
        sections={sections} open={open}
        pencil={me === null || done ? null : { game: tb, seat, track: plan.track, from, dig: digging, cost, money: left, onDraw: draw, onBegin: (at) => (setBegin(at), say(t('You begin in {town}. Now tap where to go, or draw.', { town: town(townAt(at)) }))), onHint: say }}
        over={chosen === 'express' ? <ExpressMarks lines={tb.express} /> : order && <OrderMarks order={order} path={path} />}
        trains={<Trains rides={rides} offset={offset} />}
      >
        {clock !== null && <span className={`bk-clock ${clock < 20_000 ? 'late' : ''}`} role="timer">{formatClock(clock)}</span>}
        {hint && <p className="bk-hint" role="status">{hint.text}</p>}
      </Board>

      <div className={`bk-panel ${chosen !== null && !done ? 'reading' : ''}`}>
        {me === null ? (
          <p className="waiting">{t('They are planning {year}. You are in from the next game.', { year: calendar(tb.year) })}</p>
        ) : done ? (
          <div className="bk-done">
            <p className="waiting">{waiting.length ? t('Waiting for {name}…', { name: listOf(waiting) }) : t('Here we go…')}</p>
            <button className="btn secondary small" onClick={() => change(plan, false)}>{t('Change my plan')}</button>
          </div>
        ) : (
          <>
            <div className="bk-tools">
              <span className="bk-till" aria-label={t('{n} marks left of {all}', { n: left, all: till })}>
                <b>{left} M</b>
                <small>{left === till ? t('in the till') : t('left of {n}', { n: till })}</small>
              </span>
              <button className={`bk-tool ${digging ? 'on' : ''}`} aria-pressed={digging} onClick={() => (setDigging(!digging), say(t(digging ? 'New track goes over the hills again.' : 'Now you draw tunnels, new ones or under your old track.')))}>
                {t('Tunnels')}
                <small>{digging ? t('on') : t('{a} or {b} M', { a: tb.news.k === 'dynamite' ? COST.dig.hills / 2 : COST.dig.hills, b: tb.news.k === 'dynamite' ? COST.dig.mountain / 2 : COST.dig.mountain })}</small>
              </button>
              {tb.seats[seat].trains < MOST_TRAINS && (
                <button className={`bk-tool ${plan.buy ? 'on' : ''}`} disabled={!plan.buy && left < TRAIN[1]} onClick={() => change({ ...plan, buy: !plan.buy, runs: plan.buy ? plan.runs.slice(0, tb.seats[seat].trains) : plan.runs })}>
                  {t(plan.buy ? 'Train ordered' : '2nd train')}
                  <small>{TRAIN[1]} M</small>
                </button>
              )}
              <button className="bk-tool" onClick={undo} disabled={!plan.track.length}>
                {t('Undo')}
                <small>{t('last line')}</small>
              </button>
            </div>

            <div className="bk-orders" role="group" aria-label={t('Orders')}>
              {tb.year === tb.years && (
                <button className={`bk-order bk-blue ${chosen === 'king' ? 'sel' : ''} ${plan.feast ? 'on' : ''}`} aria-pressed={chosen === 'king'} onClick={() => pick('king')}>
                  <Crown />
                  <b className="bk-pay">{FEAST[0]}</b>
                  <span>{t('The King##is coming')}</span>
                  <span>{t('is coming##the King')}</span>
                  <small>{plan.feast ? t('{n} M for him', { n: plan.feast }) : t('how grand?')}</small>
                </button>
              )}
              <button className={`bk-order bk-blue ${chosen === 'express' ? 'sel' : ''}`} aria-pressed={chosen === 'express'} onClick={() => pick('express')}>
                <Stopwatch />
                <b className="bk-pay">{PRIZE}</b>
                <span>{t('Three##express lines')}</span>
                <span>{t('express lines##three')}</span>
                <small>{held ? t('you lead {n}', { n: held }) : t('be the fastest')}</small>
              </button>
              {orders.map((o) => {
                const w = ways[o.id]?.fast, on = plan.runs.some((r) => r.order === o.id)
                return (
                  <button key={o.id} className={`bk-order ${chosen === o.id ? 'sel' : ''} ${on ? 'on' : ''} ${w ? 'can' : ''}`} aria-pressed={chosen === o.id} onClick={() => pick(o.id)}>
                    <GoodIcon good={o.good} size={26} />
                    <b className="bk-pay">{payOf(o, tb.news)}</b>
                    <span>{town(o.from)}</span>
                    <span>{t('to {town}', { town: town(o.to) })}</span>
                    <small style={on ? { background: COLOURS[seat], color: seat === 4 ? INK : '#fff' } : undefined}>{on ? t('your train') : w ? `${w.hours} h` : t('no track yet')}</small>
                  </button>
                )
              })}
            </div>

            <div className="bk-act">
              {chosen === 'king' ? (
                <Feast spent={plan.feast} most={left + plan.feast} onSpend={(feast) => change({ ...plan, feast })} onClose={() => setChosen(null)} />
              ) : chosen === 'express' ? (
                <>
                  <p>{rich('The fastest on own track <b>when it is all over</b> gets {marks}. Tunnels help.', { marks: marks(PRIZE) })}</p>
                  <ul className="bk-express">
                    {tb.express.map((x, k) => (
                      <li key={k}>
                        <i style={{ background: EXPRESS[k] }} />
                        <span>{town(x.a)}–{town(x.b)}</span>
                        <b>{times[k].length ? times[k].map((h) => <em key={h.i} style={{ borderColor: COLOURS[h.i] }}>{h.i === me ? t('You') : tb.chairs[h.i].name} {h.hours} h</em>) : t('nobody yet')}</b>
                      </li>
                    ))}
                  </ul>
                  <button className="btn ghost small" onClick={() => setChosen(null)}>{t('Close')}</button>
                </>
              ) : order ? (
                <>
                  <p>
                    {rich('<b>{good}</b> from {from} to {to} for <b>{n} M</b>.', { good: t(GOODS[order.good]), from: town(order.from), to: town(order.to), n: payOf(order, tb.news) })}{' '}
                    {others.length ? <>{listOf(others.map((x) => t('{name} needs {n} h', { name: tb.chairs[x.i].name, n: x.hours })))}.</> : t('Nobody else can get there yet.')}
                  </p>
                  <div className="bk-buttons">
                    {ways[order.id]?.fast ? (
                      run || idle > 0 ? (
                        <Ways fast={ways[order.id]!.fast!} cheap={ways[order.id]!.cheap!} run={run?.fast} onPick={(f) => toggle(order.id, f)} />
                      ) : (
                        <button className="btn secondary small" disabled>{t(trains > 1 ? 'Both trains are busy' : 'Your train is busy')}</button>
                      )
                    ) : (
                      <button className="btn secondary small" disabled={!missing || missingCost > left} onClick={() => missing && draw(missing)}>
                        {t(missingCost > left ? 'Track would cost {n} M' : 'Lay the track, {n} M', { n: missingCost })}
                      </button>
                    )}
                    <button className="btn ghost small" onClick={() => setChosen(null)}>{t('Close')}</button>
                  </div>
                </>
              ) : (
                <>
                  <p className={asking ? '' : 'bk-tell'}>{t(!asking ? (plan.runs.length ? (idle ? 'One train still has nothing to do.' : 'All trains have work.') : 'Tap an order to see where it goes, and send a train.')
                    : nothingYet ? 'You have planned nothing. Save up this year?' : idle > 1 ? 'Your trains have nothing to do. Tap an order to send it.' : 'A train has nothing to do. Tap an order to send it.')}</p>
                  <button className="btn primary" onClick={finish}>
                    {asking ? t('Yes, done anyway') : t('Done with {year}', { year: calendar(tb.year) })}
                  </button>
                </>
              )}
            </div>
          </>
        )}
        {isHost && (done || me === null) && waiting.length > 0 && <Skip onSkip={() => send({ type: 'skip' })} />}
      </div>
    </div>
  )
}

function Ways({ fast, cheap, run, onPick }: { fast: { hours: number; toll: number }; cheap: { hours: number; toll: number }; run?: 0 | 1; onPick: (fast: 0 | 1) => void }) {
  const two = cheap.toll < fast.toll && cheap.hours > fast.hours
  const text = (w: { hours: number; toll: number }) => (w.toll ? t('{h} h, {n} M toll', { h: w.hours, n: w.toll }) : t('{h} h, no toll', { h: w.hours }))
  const option = (f: 0 | 1, name: string, w: { hours: number; toll: number }) => (
    <button className={`btn small bk-way ${run === f || (!two && run !== undefined) ? 'primary' : 'secondary'}`} onClick={() => onPick(two || run === undefined ? f : run)}>
      {run === f || (!two && run !== undefined) ? t('Call it back') : name}
      <small>{text(w)}</small>
    </button>
  )
  return two ? <>{option(1, t('Send it fast'), fast)}{option(0, t('Send it cheap'), cheap)}</> : option(1, t('Send a train'), fast)
}

/** For the host: twice, so that nobody is cut off by accident. */
export function Skip({ onSkip }: { onSkip: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <button className="btn ghost small" onClick={() => (sure ? onSkip() : setSure(true))}>
      {t(sure ? 'Really go on without them?' : 'Go on without waiting')}
    </button>
  )
}
