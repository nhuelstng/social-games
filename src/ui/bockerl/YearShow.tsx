// The year as it happened: track is laid, the brass band plays, trains race, the till is
// counted. Every phone plays it from the same moment of the host's clock.
import { useMemo, useState } from 'react'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import type { BkIntent, TableView } from '../../game/bockerl/game'
import { TOWNS } from '../../game/bockerl/land'
import { type Line, payOf, prizes, type Report, type Trip, worth } from '../../game/bockerl/rules'
import { COLOURS, Crown, GoodIcon, INK } from './art'
import { Board, type Shown } from './Board'
import { pt } from './Ground'
import { openTowns, OrderMarks, Players, Skip } from './PlanDesk'
import { points, type Ride, Trains } from './Trains'
import { calendar, freight, town } from './words'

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
  for (const tb of r.trips) if (tb.path.length) by.set(tb.order.id, [...(by.get(tb.order.id) ?? []), tb])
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

export function YearShow({ tb, now, offset, isHost, send }: { tb: TableView; now: number; offset: number; isHost: boolean; send: (i: BkIntent) => void }) {
  const r = tb.last!, s = useMemo(() => script(r), [r.year])
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const [skipped, setSkipped] = useState(still)
  // Joined in the middle: what was laid before is simply there.
  const [begun] = useState(() => now - tb.since)
  const at = skipped ? Infinity : now - tb.since, over = at >= s.end
  const before = useMemo(() => {
    const lines: Record<number, Line> = { ...tb.lines }
    for (const b of r.built) {
      if (b.fresh) delete lines[b.e]
      else lines[b.e] = { t: b.dug.length ? 0 : lines[b.e].t, o: lines[b.e].o.filter((i) => !b.seats.includes(i)) }
    }
    return { lines, worths: tb.seats.map((_, i) => worth({ lines, express: tb.express, seats: tb.seats.map((s, k) => ({ ...s, money: r.sheets[k].before })) }, i)) }
  }, [r.year])
  const sections = useMemo((): Shown[] => Object.entries(tb.lines).map(([k, line]) => {
    const e = Number(k), wait = s.delay[e]
    return { e, line, delay: wait === undefined || skipped || begun > wait ? undefined : wait - begun }
  }), [tb.lines, skipped])
  const laid = at >= s.laid
  const open = useMemo(() => openTowns(laid ? tb : before), [laid])
  const act = s.acts.find((a) => at >= a.from && at < a.to)
  const rides = useMemo((): Ride[] => s.acts.flatMap((a, n) => a.trips.map((x) => {
    const start = tb.since + a.from + 250, best = Math.min(...a.trips.map((y) => (y.pay ? y.hours : Infinity)))
    const last = a.trips.length > 1 && !x.pay && a.trips.some((y) => y.order.id === x.order.id && y.pay)
    const lane = a.trips.length > 1 && !alone(a) ? a.trips.indexOf(x) - (a.trips.length - 1) / 2 : 0
    const base = { lane, key: `${n}-${x.seat}-${x.order.id}`, seat: x.seat, good: x.order.good, points: points(x.path, TOWNS[x.order.from].at), from: start, size: 1.45 }
    // Too late: exactly as far as it got when the winner arrived. Then home.
    return last ? { ...base, to: start + 5200, back: Math.min(0.96, best / x.hours) } : { ...base, to: start + 2600 }
  })), [r.year, tb.since])
  const playing = act ? rides.filter((x) => x.key.startsWith(`${s.acts.indexOf(act)}-`)) : []
  const race = act && act.trips.length > 1 && !alone(act)
  const arrived = act && at > act.from + 2700
  const name = (i: number) => (i === tb.me ? t('You') : tb.chairs[i].name), nameIn = (i: number) => (i === tb.me ? t('you') : tb.chairs[i].name)

  const mine = tb.me === null ? null : r.sheets[tb.me]
  const lost = tb.me === null ? [] : r.trips.filter((x) => x.seat === tb.me && !x.pay)
  const rows: [string, number][] = mine ? ([
    [t('Track'), -mine.track], [t('The second train'), -mine.train], [t('New partners'), mine.shares],
    [t('First into {towns}', { towns: listOf(r.opened.filter((o) => o.seats.includes(tb.me!)).map((o) => town(o.town))) }), mine.openings],
    [t('Orders'), mine.orders], [t('Tolls you paid'), -mine.paid], [t('Tolls you took'), mine.tolls], [t('Passengers'), mine.guests], [t('Parliament'), mine.aid], [t('Celebration'), -mine.feast], [t('From the King'), mine.thanks],
  ] as [string, number][]).filter(([, n]) => n) : []
  const ready = tb.me !== null && tb.chairs[tb.me].ready, last = tb.year > tb.years
  const waiting = tb.chairs.flatMap((c, i) => (c.id !== null && !c.ready && !c.away && i !== tb.me ? [c.name] : []))

  // Who has become the fastest on an express line, or shares it now.
  const news = useMemo(() => {
    const was = prizes({ lines: before.lines, express: tb.express, seats: tb.seats })
    return prizes(tb).flatMap((p, k) => (p.seats.length && p.seats.join() !== was[k].seats.join() ? [t(last ? 'Fastest from {a} to {b}: {who}, {n} h.' : 'Fastest from {a} to {b} now: {who}, {n} h.', { a: town(tb.express[k].a), b: town(tb.express[k].b), who: listOf(p.seats.map(nameIn)), n: p.hours })] : []))
  }, [r.year])
  let caption = <p className="bk-say">{t(r.built.length ? 'All over the country they are laying track.' : 'Nobody lays any track this year.')}</p>
  if (act && race) {
    const o = act.trips[0].order, won = act.trips.find((x) => x.pay)!
    caption = (
      <div className="bk-say">
        <p><GoodIcon good={o.good} /> <b>{t(!arrived ? 'A race for the {good}' : won.seat === tb.me ? 'You get the {good}: {n} M' : '{who} gets the {good}: {n} M', { who: name(won.seat), good: freight(o.good), n: payOf(o, r.news) })}</b></p>
        <ul>{[...act.trips].sort((a, b) => a.hours - b.hours).map((x) => <li key={x.seat} className={arrived && x.pay ? 'won' : ''}><i style={{ background: COLOURS[x.seat] }} />{name(x.seat)} <b>{x.hours} h</b></li>)}</ul>
        {arrived && act.trips.some((x) => x !== won && x.hours === won.hours) && <p>{t('Equally fast, so it goes to whoever has less.')}</p>}
      </div>
    )
  } else if (act)
    caption = (
      <div className="bk-say">
        <ul className="wide">{act.trips.map((x) => (
          <li key={`${x.seat}${x.order.id}`}><i style={{ background: COLOURS[x.seat] }} /><GoodIcon good={x.order.good} size={22} /> <span>{t('{who}: {good} to {town}', { who: name(x.seat), good: freight(x.order.good), town: town(x.order.to) })}</span> <b>{x.pay} M</b></li>
        ))}</ul>
      </div>
    )
  else if (r.feast.length && at >= s.king)
    caption = (
      <div className="bk-say">
        <p><Crown /> <b>{t(at < s.king + 1800 ? 'The King steps off the train' : r.feast[0].seat === tb.me ? 'He liked your party best' : 'He liked {name}’s party best', { name: tb.chairs[r.feast[0].seat].name })}</b></p>
        {at >= s.king + 1800 && <ul>{r.feast.map((f) => <li key={f.seat} className={f.got ? 'won' : ''}><i style={{ background: COLOURS[f.seat] }} />{f.got > 0 ? rich('{who}: {n} M spent, <b>{got} M back</b>', { who: name(f.seat), n: f.spent, got: f.got }) : t('{who}: {n} M spent', { who: name(f.seat), n: f.spent })}</li>)}</ul>}
      </div>
    )
  else if (at >= s.laid && r.opened.length)
    caption = <p className="bk-say">{rich('The first train ever in <b>{towns}</b>. Speeches, a brass band, and a purse from the mayor.', { towns: listOf(r.opened.map((o) => town(o.town))) })}</p>

  return (
    <div className="bk-desk">
      <Players tb={tb} worths={over ? undefined : before.worths} note={(i) => { const d = worth(tb, i) - before.worths[i]; return over ? `${d < 0 ? '−' : '+'}${Math.abs(d)}` : `${r.sheets[i].before} M` }} />
      <p className="bk-news"><b>{calendar(r.year)}.</b> {t(over ? 'That was the year.' : 'All plans come true at once.')}</p>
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
                <div><dt>{t('Till before')}</dt><dd>{mine.before} M</dd></div>
                {rows.map(([k, n]) => <div key={k}><dt>{k}</dt><dd className={n < 0 ? 'minus' : ''}>{n < 0 ? '−' : '+'}{Math.abs(n)}</dd></div>)}
                <div className="sum"><dt>{t('Till now')}</dt><dd>{mine.after} M</dd></div>
              </dl>
            ) : <p className="waiting">{t('You are in from the next game.')}</p>}
            {(lost.length > 0 || news.length > 0) && <p className="bk-lost">{news.map((x) => `${x} `)}{lost.map((x) => (x.path.length ? t('Too late for the {good} to {town}: {who} came first.', { good: freight(x.order.good), town: town(x.order.to), who: nameIn(r.trips.find((y) => y.order.id === x.order.id && y.pay)?.seat ?? 0) }) : t('No way to bring the {good}.', { good: freight(x.order.good) }))).join(' ')}</p>}
          </>
        ) : caption}
        <div className="bk-buttons">
          {!over ? (
            <button className="btn ghost small" onClick={() => setSkipped(true)}>{t('Straight to the till')}</button>
          ) : tb.me !== null && !ready ? (
            <button className="btn primary" onClick={() => send({ type: 'next', year: r.year })}>{last ? t('Who is the railway king?') : t('On to {year}', { year: calendar(tb.year) })}</button>
          ) : (
            <p className="waiting">{waiting.length ? t('Waiting for {name}…', { name: listOf(waiting) }) : t('Here we go…')}</p>
          )}
          {isHost && ready && waiting.length > 0 && <Skip onSkip={() => send({ type: 'skip' })} />}
        </div>
      </div>
    </div>
  )
}
