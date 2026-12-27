// The year as it happened: track is laid, the brass band plays, trains race, the till is
// counted. Every phone plays it from the same moment of the host's clock.
import { useMemo, useState } from 'react'
import type { BkIntent, TableView } from '../../game/bockerl/game'
import { TOWNS } from '../../game/bockerl/land'
import { type Line, payOf, prizes, type Report, type Trip, worth } from '../../game/bockerl/rules'
import { COLOURS, Crown, GoodIcon, INK } from './art'
import { Board, type Shown } from './Board'
import { pt } from './Ground'
import { openTowns, OrderMarks, Players, Skip } from './PlanDesk'
import { points, type Ride, Trains } from './Trains'
import { calendar, GOODS, list, town } from './words'

interface Act {
  from: number
  to: number
  trips: Trip[]
}
const LAY = 150, SOLO = 3800, RACE = 3900
/** When things happen, in ms from the start of the show. */
export function script(r: Report) {
  const count: Record<number, number> = {}, delay: Record<number, number> = {}
  let most = 0
  for (const b of r.built) {
    const n = Math.max(...b.seats.map((i) => (count[i] = (count[i] ?? 0) + 1)))
    delay[b.e] = 500 + Math.min(n * LAY, 3000)
    most = Math.max(most, delay[b.e])
  }
  const laid = most ? most + 700 : 300, party = laid + (r.opened.length ? 2400 : 0)
  const by = new Map<number, Trip[]>()
  for (const t of r.trips) if (t.path.length) by.set(t.order.id, [...(by.get(t.order.id) ?? []), t])
  const alone = [...by.values()].filter((l) => l.length === 1).flat(), races = [...by.values()].filter((l) => l.length > 1)
  const acts: Act[] = []
  let at = party
  if (alone.length) acts.push({ from: at, to: (at += SOLO), trips: alone })
  for (const trips of races) acts.push({ from: at, to: (at += RACE), trips })
  const king = at
  if (r.feast.length) at += 4600
  return { delay, laid, party, acts, king, end: at + 300 }
}

/** An act with trains that have nothing to do with each other. */
const alone = (a: Act) => a.trips.some((x) => x.order.id !== a.trips[0].order.id)

export function YearShow({ t, now, offset, isHost, send }: { t: TableView; now: number; offset: number; isHost: boolean; send: (i: BkIntent) => void }) {
  const r = t.last!, s = useMemo(() => script(r), [r.year])
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const [skipped, setSkipped] = useState(still)
  // Joined in the middle: what was laid before is simply there.
  const [begun] = useState(() => now - t.since)
  const at = skipped ? Infinity : now - t.since, over = at >= s.end
  const before = useMemo(() => {
    const lines: Record<number, Line> = { ...t.lines }
    for (const b of r.built) {
      if (b.fresh) delete lines[b.e]
      else lines[b.e] = { t: b.dug.length ? 0 : lines[b.e].t, o: lines[b.e].o.filter((i) => !b.seats.includes(i)) }
    }
    return { lines, worths: t.seats.map((_, i) => worth({ lines, express: t.express, seats: t.seats.map((s, k) => ({ ...s, money: r.sheets[k].before })) }, i)) }
  }, [r.year])
  const sections = useMemo((): Shown[] => Object.entries(t.lines).map(([k, line]) => {
    const e = Number(k), wait = s.delay[e]
    return { e, line, delay: wait === undefined || skipped || begun > wait ? undefined : wait - begun }
  }), [t.lines, skipped])
  const laid = at >= s.laid
  const open = useMemo(() => openTowns(laid ? t : before), [laid])
  const act = s.acts.find((a) => at >= a.from && at < a.to)
  const rides = useMemo((): Ride[] => s.acts.flatMap((a, n) => a.trips.map((x) => {
    const start = t.since + a.from + 250, best = Math.min(...a.trips.map((y) => (y.pay ? y.hours : Infinity)))
    const last = a.trips.length > 1 && !x.pay && a.trips.some((y) => y.order.id === x.order.id && y.pay)
    const lane = a.trips.length > 1 && !alone(a) ? a.trips.indexOf(x) - (a.trips.length - 1) / 2 : 0
    const base = { lane, key: `${n}-${x.seat}-${x.order.id}`, seat: x.seat, good: x.order.good, points: points(x.path, TOWNS[x.order.from].at), from: start, size: 1.45 }
    // Too late: exactly as far as it got when the winner arrived. Then home.
    return last ? { ...base, to: start + 5200, back: Math.min(0.96, best / x.hours) } : { ...base, to: start + 2600 }
  })), [r.year, t.since])
  const playing = act ? rides.filter((x) => x.key.startsWith(`${s.acts.indexOf(act)}-`)) : []
  const race = act && act.trips.length > 1 && !alone(act)
  const arrived = act && at > act.from + 2700
  const name = (i: number) => (i === t.me ? 'You' : t.chairs[i].name), nameIn = (i: number) => (i === t.me ? 'you' : t.chairs[i].name)

  const mine = t.me === null ? null : r.sheets[t.me]
  const lost = t.me === null ? [] : r.trips.filter((x) => x.seat === t.me && !x.pay)
  const rows: [string, number][] = mine ? ([
    ['Track', -mine.track], ['The second train', -mine.train], ['New partners', mine.shares],
    [`First into ${list(r.opened.filter((o) => o.seats.includes(t.me!)).map((o) => town(o.town)))}`, mine.openings],
    ['Orders', mine.orders], ['Tolls you paid', -mine.paid], ['Tolls you took', mine.tolls], ['Passengers', mine.guests], ['Parliament', mine.aid], ['Celebration', -mine.feast], ['From the King', mine.thanks],
  ] as [string, number][]).filter(([, n]) => n) : []
  const ready = t.me !== null && t.chairs[t.me].ready, last = t.year > t.years
  const waiting = t.chairs.flatMap((c, i) => (c.id !== null && !c.ready && !c.away && i !== t.me ? [c.name] : []))

  // Who has become the fastest on an express line, or shares it now.
  const news = useMemo(() => {
    const was = prizes({ lines: before.lines, express: t.express, seats: t.seats })
    return prizes(t).flatMap((p, k) => (p.seats.length && p.seats.join() !== was[k].seats.join() ? [`Fastest from ${town(t.express[k].a)} to ${town(t.express[k].b)}${last ? '' : ' now'}: ${list(p.seats.map(nameIn))}, ${p.hours} h.`] : []))
  }, [r.year])
  let caption = <p className="bk-say">{r.built.length ? 'All over the country they are laying track.' : 'Nobody lays any track this year.'}</p>
  if (act && race) {
    const o = act.trips[0].order, won = act.trips.find((x) => x.pay)!
    caption = (
      <div className="bk-say">
        <p><GoodIcon good={o.good} /> <b>{arrived ? `${name(won.seat)} ${won.seat === t.me ? 'get' : 'gets'} the ${GOODS[o.good].toLowerCase()}: ${payOf(o, r.news)} M` : `A race for the ${GOODS[o.good].toLowerCase()}`}</b></p>
        <ul>{[...act.trips].sort((a, b) => a.hours - b.hours).map((x) => <li key={x.seat} className={arrived && x.pay ? 'won' : ''}><i style={{ background: COLOURS[x.seat] }} />{name(x.seat)} <b>{x.hours} h</b></li>)}</ul>
        {arrived && act.trips.some((x) => x !== won && x.hours === won.hours) && <p>Equally fast, so it goes to whoever has less.</p>}
      </div>
    )
  } else if (act)
    caption = (
      <div className="bk-say">
        <ul className="wide">{act.trips.map((x) => (
          <li key={`${x.seat}${x.order.id}`}><i style={{ background: COLOURS[x.seat] }} /><GoodIcon good={x.order.good} size={22} /> <span>{name(x.seat)}: {GOODS[x.order.good].toLowerCase()} to {town(x.order.to)}</span> <b>{x.pay} M</b></li>
        ))}</ul>
      </div>
    )
  else if (r.feast.length && at >= s.king)
    caption = (
      <div className="bk-say">
        <p><Crown /> <b>{at < s.king + 1800 ? 'The King steps off the train' : `He liked ${r.feast[0].seat === t.me ? 'your' : `${t.chairs[r.feast[0].seat].name}’s`} party best`}</b></p>
        {at >= s.king + 1800 && <ul>{r.feast.map((f) => <li key={f.seat} className={f.got ? 'won' : ''}><i style={{ background: COLOURS[f.seat] }} />{name(f.seat)}: {f.spent} M spent{f.got > 0 && <>, <b>{f.got} M back</b></>}</li>)}</ul>}
      </div>
    )
  else if (at >= s.laid && r.opened.length)
    caption = <p className="bk-say">The first train ever in <b>{list(r.opened.map((o) => town(o.town)))}</b>. Speeches, a brass band, and a purse from the mayor.</p>

  return (
    <div className="bk-desk">
      <Players t={t} worths={over ? undefined : before.worths} note={(i) => { const d = worth(t, i) - before.worths[i]; return over ? `${d < 0 ? '−' : '+'}${Math.abs(d)}` : `${r.sheets[i].before} M` }} />
      <p className="bk-news"><b>{calendar(r.year)}.</b> {over ? 'That was the year.' : 'All plans come true at once.'}</p>
      <Board
        sections={sections} open={open} className="show"
        over={
          <>
            {act && race && <OrderMarks order={act.trips[0].order} path={act.trips.find((x) => x.pay)?.path ?? []} />}
            {laid && at < s.party && r.opened.map((o) => {
              const p = pt(TOWNS[o.town].at)
              return (
                <g key={o.town} transform={`translate(${p.x} ${p.y})`}>
                  <g className="bk-hurrah">
                    {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 -15V-26" stroke={i % 2 ? '#f2b632' : '#b5281d'} strokeWidth="4.500" strokeLinecap="round" transform={`rotate(${i * 36})`} />)}
                    <circle r="14" fill="#f2b632" stroke={INK} strokeWidth="2.200" />
                    <text y="5.500" className="bk-purse">{o.each}</text>
                  </g>
                </g>
              )
            })}
          </>
        }
        trains={<Trains key={act?.from ?? 0} rides={playing} offset={offset} />}
      />
      <div className="bk-panel bk-show-panel">
        {over ? (
          <>
            {mine ? (
              <dl className="bk-ledger">
                <div><dt>Till before</dt><dd>{mine.before} M</dd></div>
                {rows.map(([k, n]) => <div key={k}><dt>{k}</dt><dd className={n < 0 ? 'minus' : ''}>{n < 0 ? '−' : '+'}{Math.abs(n)}</dd></div>)}
                <div className="sum"><dt>Till now</dt><dd>{mine.after} M</dd></div>
              </dl>
            ) : <p className="waiting">You are in from the next game.</p>}
            {(lost.length > 0 || news.length > 0) && <p className="bk-lost">{news.map((x) => `${x} `)}{lost.map((x) => (x.path.length ? `Too late for the ${GOODS[x.order.good].toLowerCase()} to ${town(x.order.to)}: ${nameIn(r.trips.find((y) => y.order.id === x.order.id && y.pay)?.seat ?? 0)} came first.` : `No way to bring the ${GOODS[x.order.good].toLowerCase()}.`)).join(' ')}</p>}
          </>
        ) : caption}
        <div className="bk-buttons">
          {!over ? (
            <button className="btn ghost small" onClick={() => setSkipped(true)}>Straight to the till</button>
          ) : t.me !== null && !ready ? (
            <button className="btn primary" onClick={() => send({ type: 'next', year: r.year })}>{last ? 'Who is the railway king?' : `On to ${calendar(t.year)}`}</button>
          ) : (
            <p className="waiting">{waiting.length ? `Waiting for ${list(waiting)}…` : 'Here we go…'}</p>
          )}
          {isHost && ready && waiting.length > 0 && <Skip onSkip={() => send({ type: 'skip' })} />}
        </div>
      </div>
    </div>
  )
}
