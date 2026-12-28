// The end: night falls over the map, and one line after the other lights up, the poorest
// first. The last one belongs to the railway king.
import { useMemo, useState } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import type { BkIntent, BkView, TableView } from '../../game/bockerl/game'
import { lineWorth, net, prizeOf, ranking, townsOf } from '../../game/bockerl/rules'
import { isHost, nameOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { COLOURS, Token } from './art'
import { Board, type Shown } from './Board'
import { SHEET } from './Ground'
import { openTowns, shuttles } from './PlanDesk'
import { Trains } from './Trains'
import { marks } from './words'

const DUSK = 1400, EACH = 3000, CROWN = 4200

export function Finale({ view, tb, now, offset, send }: { view: BkView; tb: TableView; now: number; offset: number; send: (i: BkIntent) => void }) {
  const order = useMemo(() => [...ranking(tb)].reverse(), [tb.round]), n = order.length
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const [skipped, setSkipped] = useState(still)
  const at = skipped ? Infinity : now - tb.since - DUSK, end = (n - 1) * EACH + CROWN
  const turn = Math.min(n - 1, Math.floor(at / EACH)), over = at >= end, who = turn >= 0 ? order[turn] : null
  const crowned = turn === n - 1
  const towns = useMemo(() => new Set(who ? townsOf(net(tb, who.seat)) : []), [who?.seat])
  const sections = useMemo((): Shown[] => Object.entries(tb.lines).map(([e, line]) => ({ e: Number(e), line, look: who && line.o.includes(who.seat) ? 'lit' : 'dim' })), [who?.seat])
  const open = useMemo(() => openTowns(tb), [tb.round])
  const rides = useMemo(() => shuttles(tb, tb.since).filter((r) => (over ? true : r.seat === who?.seat)).map((r) => (crowned && r.seat === who?.seat ? { ...r, king: true, size: 1.7 } : r)), [who?.seat, crowned, over])
  const count = who ? Math.round(who.worth * Math.min(1, (at - turn * EACH) / 1300)) : 0
  const name = (seat: number) => (seat === tb.me ? t('You') : tb.chairs[seat].name)

  return (
    <div className="bk-desk bk-finale">
      <Board
        sections={sections} open={open} lit={who ? towns : undefined} className="night"
        over={crowned && !still && <Fireworks colour={COLOURS[who!.seat]} />}
        trains={<Trains key={`${turn}${over}`} rides={rides} offset={offset} />}
      />
      <div className="bk-panel bk-end-panel">
        {over ? <End view={view} tb={tb} send={send} /> : (
          <>
            {!who ? <p className="bk-say">{t('Night falls over {year}. Let us see what you have built.', { year: 1879 + tb.years })}</p> : (
              <div className={`bk-lightup ${crowned ? 'king' : ''}`} key={turn}>
                <Token colour={COLOURS[who.seat]} />
                <p>{crowned ? rich('The railway king: <b>{name}</b>', { name: name(who.seat) }) : <b>{name(who.seat)}</b>}</p>
                <strong>{count}</strong>
                <small>{t(towns.size === 1 ? '{money} M in the till, {n} town for {line} M, express lines for {express} M' : '{money} M in the till, {n} towns for {line} M, express lines for {express} M', { money: who.money, n: towns.size, line: lineWorth(tb, who.seat), express: prizeOf(tb, who.seat) })}</small>
              </div>
            )}
            <button className="btn ghost small" onClick={() => setSkipped(true)}>{t('Straight to the result')}</button>
          </>
        )}
      </div>
    </div>
  )
}

function End({ view, tb, send }: { view: BkView; tb: TableView; send: (i: BkIntent) => void }) {
  const settled = useSettled(), list = ranking(tb), top = list[0].seat
  return (
    <>
      <h2>{t(top === tb.me ? 'You are the railway king' : '{name} is the railway king', { name: tb.chairs[top].name })}</h2>
      <ul className="slips scores bk-result">
        {list.map(({ seat, worth, money }) => {
          const c = tb.chairs[seat], n = townsOf(net(tb, seat)).length
          return (
            <li key={seat} className="slip">
              <Token colour={COLOURS[seat]} />
              <span className="name">
                {c.name}
                {seat === tb.me && <span className="you"> ({t('you')})</span>}
                <small>{[
                  `${money} M`, t(n === 1 ? '{n} town' : '{n} towns', { n }), t(tb.seats[seat].done === 1 ? '{n} order' : '{n} orders', { n: tb.seats[seat].done }),
                  t('express {marks}', { marks: marks(prizeOf(tb, seat)) }), c.id && view.wins[c.id] > 1 && t('king {n} times', { n: view.wins[c.id] }),
                ].filter(Boolean).join(', ')}</small>
              </span>
              <span className="pts">{worth}</span>
            </li>
          )
        })}
      </ul>
      {isHost(view) ? (
        <div className="bk-buttons">
          <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Another game')}</button>
          <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Lobby##button')}</button>
        </div>
      ) : <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>}
    </>
  )
}

const SKY = [[0.2, 0.2, 0], [0.7, 0.14, 0.7], [0.45, 0.36, 1.3], [0.85, 0.42, 1.9], [0.12, 0.52, 2.4], [0.6, 0.62, 2.9]] as const
function Fireworks({ colour }: { colour: string }) {
  return (
    <g className="bk-fire">
      {SKY.map(([a, b, d], i) => (
        <g key={i} transform={`translate(${SHEET.x + a * SHEET.w} ${SHEET.y + b * SHEET.h})`}>
          <g style={{ animationDelay: `${d}s` }}>
            {Array.from({ length: 14 }, (_, k) => (
              <path key={k} d="M0 -14V-58M0 -66v-.1" stroke={k % 2 ? '#ffe28a' : i % 2 ? colour : '#fff'} strokeWidth="5" strokeLinecap="round" transform={`rotate(${(k * 360) / 14})`} />
            ))}
          </g>
        </g>
      ))}
    </g>
  )
}
