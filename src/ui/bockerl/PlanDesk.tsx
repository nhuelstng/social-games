// Planning a year: draw, pick orders, say "done". What is drawn lives here and goes to the
// host after every stroke, so a reload or the end of the clock doesn't lose it.
import { useEffect, useMemo, useState } from 'react'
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
import { calendar, GOODS, headline, list, town } from './words'

/** Towns that have a railway. */
export const openTowns = (t: Pick<TableView, 'lines'>) => new Set(Object.keys(t.lines).flatMap((e) => [townAt(EDGES[Number(e)].a), townAt(EDGES[Number(e)].b)]).filter((x) => x >= 0))

/** While people think, a train of every railway shuttles over its longest stretch. */
export function shuttles(t: Pick<TableView, 'lines' | 'seats' | 'year'>, since: number): Ride[] {
  return t.seats.flatMap((_, seat) => {
    const mine = net(t, seat), start = [...mine].find((n) => townAt(n) >= 0)
    if (start === undefined) return []
    const cost = (e: number) => (t.lines[e]?.o.includes(seat) ? 1 : Infinity)
    const far = (from: number) => {
      const r = reach([from], cost), to = [...mine].filter((n) => townAt(n) >= 0).sort((a, b) => r.far[b] - r.far[a])[0]
      return { to, path: r.path(to) }
    }
    const a = far(start).to, way = far(a)
    return [{ key: `s${seat}`, seat, points: points(way.path, a), from: since - seat * 3700, to: since - seat * 3700 + way.path.length * 2600, loop: true, size: 0.9 }]
  })
}

export function Players({ t, note, worths }: { t: TableView; note?: (i: number) => string; worths?: number[] }) {
  return (
    <ul className="bk-players">
      {t.chairs.map((c, i) => (
        <li key={i} className={`${i === t.me ? 'me' : ''} ${c.away ? 'away' : ''}`} style={{ borderColor: COLOURS[i] }}>
          <Token colour={COLOURS[i]} />
          <b>{i === t.me ? 'You' : c.name}</b>
          <span className="bk-worth" title="Money and towns">{worths ? worths[i] : worth(t, i)}</span>
          <span className="bk-note">{note ? note(i) : c.away ? 'away' : c.ready ? 'done' : 'planning'}</span>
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
      <p>He gives {FEAST[0]} M to whoever celebrates most and {FEAST[1]}{'\u00a0'}M to the second. What you spend is gone either way.</p>
      <label className="bk-feast">
        <input type="range" min={0} max={most} value={Math.min(n, most)} aria-label="Marks for the celebration" onChange={(e) => setN(Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle} />
        <b>{Math.min(n, most)} M</b>
      </label>
      <button className="btn ghost small" onClick={() => (settle(), onClose())}>Close</button>
    </>
  )
}

export function PlanDesk({ t, now, offset, isHost, send }: { t: TableView; now: number; offset: number; isHost: boolean; send: (i: BkIntent) => void }) {
  const me = t.me
  const [plan, setPlan] = useState<Plan>(t.plan ?? nothing())
  /** The track before each stroke, for "undo". */
  const [past, setPast] = useState<Strip[][]>(() => (t.plan?.track.length ? [[]] : []))
  const [digging, setDigging] = useState(false)
  const [begin, setBegin] = useState<number | null>(null)
  /** An order, or one of the cards in front of them. */
  const [chosen, setChosen] = useState<number | 'express' | 'king' | null>(null)
  const [hint, setHint] = useState<{ text: string; at: number } | null>(null)
  const [asking, setAsking] = useState(false)
  const done = me !== null && t.chairs[me].ready

  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => setHint(null), 3200)
    return () => clearTimeout(id)
  }, [hint])

  // A new partner's plan can't break mine: lines and orders only change between years.
  const change = (next: Plan, ready = false) => {
    if (me === null) return
    const wrong = check(t, me, next)
    if (wrong) return setHint({ text: wrong === 'money' ? 'Not enough money for that.' : 'That doesn’t work.', at: now })
    setPlan(next)
    send({ type: 'plan', year: t.year, plan: next, ready })
  }
  const say = (text: string) => setHint({ text, at: now })
  const seat = me ?? 0, till = me === null ? 0 : t.seats[seat].money, left = till - (me === null ? 0 : planPrice(t, seat, plan))
  const lines = useMemo(() => (me === null ? t.lines : withPlan(t, me, plan.track)), [t, me, plan.track])
  const from = useMemo(() => {
    const n = me === null ? new Set<number>() : net({ lines }, me)
    if (!n.size && begin !== null) n.add(begin)
    return n
  }, [lines, me, begin])
  const open = useMemo(() => openTowns(t), [t.lines])

  /** A section drawn over again with the other pencil only costs the difference. */
  const cost = (s: Strip) => stripPrice(t, s) - (plan.track.some((o) => o.e === s.e) ? price(s.e, 0, t.news) : 0)
  const draw = (strips: Strip[]) => {
    setPast([...past, plan.track])
    change({ ...plan, track: [...plan.track.map((o) => strips.find((s) => s.e === o.e) ?? o), ...strips.filter((s) => !plan.track.some((o) => o.e === s.e))] })
  }
  /** Taking track back can leave a train without a way. */
  const undo = () => {
    const track = past.at(-1) ?? [], after = withPlan(t, seat, track)
    setPast(past.slice(0, -1))
    change({ ...plan, track, runs: plan.runs.filter((r) => way(after, seat, t.orders.find((o) => o.id === r.order)!, 1, t.news)) })
  }

  // ---------- orders ----------
  const trains = me === null ? 0 : t.seats[seat].trains + (plan.buy ? 1 : 0), idle = trains - plan.runs.length
  const orders = useMemo(() => [...t.orders].sort((a, b) => payOf(b, t.news) - payOf(a, t.news)), [t.orders, t.news])
  const ways = useMemo(() => Object.fromEntries(t.orders.map((o) => [o.id, me === null ? null : { fast: way(lines, me, o, 1, t.news), cheap: way(lines, me, o, 0, t.news) }])), [t, lines, me])
  const order = orders.find((o) => o.id === chosen) ?? null
  const run = plan.runs.find((r) => r.order === chosen)
  const missing = useMemo(() => {
    if (!order || me === null || ways[order.id]?.fast) return null
    const a = TOWNS[order.from].at, b = TOWNS[order.to].at
    // Nothing built yet: straight from one to the other.
    if (!from.size) return survey(t, me, plan.track, [a], b)
    const one = survey(t, me, plan.track, from, a)
    const ends = new Set([...from, ...one.flatMap((s) => [EDGES[s.e].a, EDGES[s.e].b])])
    return [...one, ...survey(t, me, [...plan.track, ...one], ends, b)]
  }, [order, me, ways, from, plan.track, t])
  const missingCost = missing?.reduce((n, s) => n + stripPrice(t, s), 0) ?? 0
  const toggle = (id: number, fast: 0 | 1) => {
    const others = plan.runs.filter((r) => r.order !== id)
    change({ ...plan, runs: run && run.fast === fast ? others : [...others, { order: id, fast }] })
  }
  /** The two fastest on each express line, with what I have planned. */
  const times = useMemo(() => t.express.map((x) => t.seats.flatMap((_, i) => {
    const w = express(i === me ? lines : t.lines, i, x)
    return w ? [{ i, hours: w.hours }] : []
  }).sort((a, b) => a.hours - b.hours || Number(b.i === me) - Number(a.i === me)).slice(0, 2)), [t, lines, me])
  const held = times.filter((l) => l[0]?.i === me).length
  const others = order && me !== null ? t.seats.flatMap((_, i) => {
    const w = i === me ? null : way(t.lines, i, order, 1, t.news)
    return w ? [{ i, hours: w.hours }] : []
  }).sort((a, b) => a.hours - b.hours) : []

  // ---------- picture ----------
  const sections = useMemo((): Shown[] => [
    ...Object.entries(t.lines).filter(([e]) => !plan.track.some((s) => s.e === Number(e))).map(([e, line]) => ({ e: Number(e), line })),
    ...plan.track.map((s) => ({ e: s.e, line: lines[s.e], look: 'plan' as const })),
  ], [t.lines, plan.track, lines])
  const rides = useMemo(() => shuttles(t, t.since), [t.lines, t.since])
  const path = order ? (run ? (run.fast ? ways[order.id]?.fast : ways[order.id]?.cheap) : ways[order.id]?.fast)?.path ?? [] : []

  const waiting = t.chairs.flatMap((c, i) => (c.id !== null && !c.ready && !c.away && i !== me ? [c.name] : []))
  const news = headline(t.news), ahead = headline(t.ahead), clock = t.endsAt === null ? null : t.endsAt - now
  const nothingYet = !plan.track.length && !plan.runs.length && !plan.buy && !plan.feast
  const finish = () => {
    const reachable = t.orders.some((o) => ways[o.id]?.fast && !plan.runs.some((r) => r.order === o.id))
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
      <Players t={t} />
      <p className="bk-news">
        {me !== null && !from.size && !done ? <><b>{calendar(t.year)}.</b> Tap a town to begin your line and tap or draw where it goes. Or pick an order below.</> : <><b>{news.head}.</b> {news.body}</>}
        {t.year < t.years && <span> Next year: {ahead.head.toLowerCase().replace('bavaria', 'Bavaria').replace('alps', 'Alps').replace('the king', 'the King').replace(/fair in .*/, () => `fair in ${town(t.ahead.town ?? 0)}`).replace('june', 'June')}.</span>}
      </p>
      <Board
        sections={sections} open={open}
        pencil={me === null || done ? null : { game: t, seat, track: plan.track, from, dig: digging, cost, money: left, onDraw: draw, onBegin: (at) => (setBegin(at), say(`You begin in ${town(townAt(at))}. Now tap where to go, or draw.`)), onHint: say }}
        over={chosen === 'express' ? <ExpressMarks lines={t.express} /> : order && <OrderMarks order={order} path={path} />}
        trains={<Trains rides={rides} offset={offset} />}
      >
        {clock !== null && <span className={`bk-clock ${clock < 20_000 ? 'late' : ''}`} role="timer">{formatClock(clock)}</span>}
        {hint && <p className="bk-hint" role="status">{hint.text}</p>}
      </Board>

      <div className={`bk-panel ${chosen !== null && !done ? 'reading' : ''}`}>
        {me === null ? (
          <p className="waiting">They are planning {calendar(t.year)}. You are in from the next game.</p>
        ) : done ? (
          <div className="bk-done">
            <p className="waiting">{waiting.length ? `Waiting for ${list(waiting)}…` : 'Here we go…'}</p>
            <button className="btn secondary small" onClick={() => change(plan, false)}>Change my plan</button>
          </div>
        ) : (
          <>
            <div className="bk-tools">
              <span className="bk-till" aria-label={`${left} marks left of ${till}`}>
                <b>{left} M</b>
                <small>{left === till ? 'in the till' : `left of ${till}`}</small>
              </span>
              <button className={`bk-tool ${digging ? 'on' : ''}`} aria-pressed={digging} onClick={() => (setDigging(!digging), say(digging ? 'New track goes over the hills again.' : 'Now you draw tunnels, new ones or under your old track.'))}>
                Tunnels
                <small>{digging ? 'on' : `${t.news.k === 'dynamite' ? COST.dig.hills / 2 : COST.dig.hills} or ${t.news.k === 'dynamite' ? COST.dig.mountain / 2 : COST.dig.mountain} M`}</small>
              </button>
              {t.seats[seat].trains < MOST_TRAINS && (
                <button className={`bk-tool ${plan.buy ? 'on' : ''}`} disabled={!plan.buy && left < TRAIN[1]} onClick={() => change({ ...plan, buy: !plan.buy, runs: plan.buy ? plan.runs.slice(0, t.seats[seat].trains) : plan.runs })}>
                  {plan.buy ? 'Train ordered' : '2nd train'}
                  <small>{TRAIN[1]} M</small>
                </button>
              )}
              <button className="bk-tool" onClick={undo} disabled={!plan.track.length}>
                Undo
                <small>last line</small>
              </button>
            </div>

            <div className="bk-orders" role="group" aria-label="Orders">
              {t.year === t.years && (
                <button className={`bk-order bk-blue ${chosen === 'king' ? 'sel' : ''} ${plan.feast ? 'on' : ''}`} aria-pressed={chosen === 'king'} onClick={() => pick('king')}>
                  <Crown />
                  <b className="bk-pay">{FEAST[0]}</b>
                  <span>The King</span>
                  <span>is coming</span>
                  <small>{plan.feast ? `${plan.feast} M for him` : 'how grand?'}</small>
                </button>
              )}
              <button className={`bk-order bk-blue ${chosen === 'express' ? 'sel' : ''}`} aria-pressed={chosen === 'express'} onClick={() => pick('express')}>
                <Stopwatch />
                <b className="bk-pay">{PRIZE}</b>
                <span>Three</span>
                <span>express lines</span>
                <small>{held ? `you lead ${held}` : 'be the fastest'}</small>
              </button>
              {orders.map((o) => {
                const w = ways[o.id]?.fast, on = plan.runs.some((r) => r.order === o.id)
                return (
                  <button key={o.id} className={`bk-order ${chosen === o.id ? 'sel' : ''} ${on ? 'on' : ''} ${w ? 'can' : ''}`} aria-pressed={chosen === o.id} onClick={() => pick(o.id)}>
                    <GoodIcon good={o.good} size={26} />
                    <b className="bk-pay">{payOf(o, t.news)}</b>
                    <span>{town(o.from)}</span>
                    <span>to {town(o.to)}</span>
                    <small style={on ? { background: COLOURS[seat], color: seat === 4 ? INK : '#fff' } : undefined}>{on ? 'your train' : w ? `${w.hours} h` : 'no track yet'}</small>
                  </button>
                )
              })}
            </div>

            <div className="bk-act">
              {chosen === 'king' ? (
                <Feast spent={plan.feast} most={left + plan.feast} onSpend={(feast) => change({ ...plan, feast })} onClose={() => setChosen(null)} />
              ) : chosen === 'express' ? (
                <>
                  <p>The fastest on own track <b>when it is all over</b> gets {PRIZE}{'\u00a0'}M. Tunnels help.</p>
                  <ul className="bk-express">
                    {t.express.map((x, k) => (
                      <li key={k}>
                        <i style={{ background: EXPRESS[k] }} />
                        <span>{town(x.a)}–{town(x.b)}</span>
                        <b>{times[k].length ? times[k].map((h) => <em key={h.i} style={{ borderColor: COLOURS[h.i] }}>{h.i === me ? 'You' : t.chairs[h.i].name} {h.hours} h</em>) : 'nobody yet'}</b>
                      </li>
                    ))}
                  </ul>
                  <button className="btn ghost small" onClick={() => setChosen(null)}>Close</button>
                </>
              ) : order ? (
                <>
                  <p>
                    <b>{GOODS[order.good]}</b> from {town(order.from)} to {town(order.to)} for <b>{payOf(order, t.news)} M</b>.{' '}
                    {others.length ? <>{list(others.map((x) => `${t.chairs[x.i].name} needs ${x.hours} h`))}.</> : 'Nobody else can get there yet.'}
                  </p>
                  <div className="bk-buttons">
                    {ways[order.id]?.fast ? (
                      run || idle > 0 ? (
                        <Ways fast={ways[order.id]!.fast!} cheap={ways[order.id]!.cheap!} run={run?.fast} onPick={(f) => toggle(order.id, f)} />
                      ) : (
                        <button className="btn secondary small" disabled>{trains > 1 ? 'Both trains are busy' : 'Your train is busy'}</button>
                      )
                    ) : (
                      <button className="btn secondary small" disabled={!missing || missingCost > left} onClick={() => missing && draw(missing)}>
                        {missingCost > left ? `Track would cost ${missingCost} M` : `Lay the track, ${missingCost} M`}
                      </button>
                    )}
                    <button className="btn ghost small" onClick={() => setChosen(null)}>Close</button>
                  </div>
                </>
              ) : (
                <>
                  <p className={asking ? '' : 'bk-tell'}>{!asking ? (plan.runs.length ? (idle ? 'One train still has nothing to do.' : 'All trains have work.') : 'Tap an order to see where it goes, and send a train.') : <>{nothingYet ? 'You have planned nothing. Save up this year?' : `${idle > 1 ? 'Your trains have' : 'A train has'} nothing to do. Tap an order to send it.`}</>}</p>
                  <button className="btn primary" onClick={finish}>
                    {asking ? 'Yes, done anyway' : `Done with ${calendar(t.year)}`}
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
  const text = (w: { hours: number; toll: number }) => `${w.hours} h, ${w.toll ? `${w.toll} M toll` : 'no toll'}`
  const option = (f: 0 | 1, name: string, w: { hours: number; toll: number }) => (
    <button className={`btn small bk-way ${run === f || (!two && run !== undefined) ? 'primary' : 'secondary'}`} onClick={() => onPick(two || run === undefined ? f : run)}>
      {run === f || (!two && run !== undefined) ? 'Call it back' : name}
      <small>{text(w)}</small>
    </button>
  )
  return two ? <>{option(1, 'Send it fast', fast)}{option(0, 'Send it cheap', cheap)}</> : option(1, 'Send a train', fast)
}

/** For the host: twice, so that nobody is cut off by accident. */
export function Skip({ onSkip }: { onSkip: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <button className="btn ghost small" onClick={() => (sure ? onSkip() : setSure(true))}>
      {sure ? 'Really go on without them?' : 'Go on without waiting'}
    </button>
  )
}
