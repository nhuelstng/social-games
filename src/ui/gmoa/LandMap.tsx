// The land as a picture one can tap. While something is to be placed, a tap picks the
// nearest place that is allowed, so nobody has to hit a corner exactly.
import { type KeyboardEvent, memo, type MouseEvent, useRef } from 'react'
import { t } from '../../lang'
import { chance, shape } from '../../game/gmoa/board'
import type { TableView } from '../../game/gmoa/game'
import { COLOURS, Farm, GOOD_NAME, GoodIcon, HEX, Maibaum, Robber, Tile } from './art'

const X = 52, Y = 30

/** What a place on the map is called, to be read out. */
export const SPOT: Record<Pick['kind'], string> = { farm: 'place {n} for a farm', market: 'place {n} for a market town', road: 'place {n} for a road', robber: 'field {n} for the robber' }

export type Pick = { kind: 'farm' | 'market' | 'road' | 'robber'; spots: number[] }

const Ground = memo(function Ground({ land }: { land: TableView['land'] }) {
  const s = shape(land.size)
  return (
    <>
      {s.hexes.map((h, i) => (
        <g key={i} transform={`translate(${h.x * X} ${h.y * Y})`}>
          <Tile terrain={land.hexes[i].terrain} />
        </g>
      ))}
    </>
  )
}, (a, b) => JSON.stringify(a.land) === JSON.stringify(b.land))

export function LandMap({ tb, pick, chosen, onChoose }: { tb: TableView; pick: Pick | null; chosen: number | null; onChoose: (at: number) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const { land } = tb, s = shape(land.size)
  const w = land.size === 'big' ? 740 : 640, h = land.size === 'big' ? 790 : 610
  const corner = (c: number) => ({ x: s.corners[c].x * X, y: s.corners[c].y * Y })
  const middle = (e: number) => {
    const a = corner(s.edges[e].a), b = corner(s.edges[e].b)
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
  }
  const place = (at: number) => (!pick ? { x: 0, y: 0 } : pick.kind === 'road' ? middle(at) : pick.kind === 'robber' ? { x: s.hexes[at].x * X, y: s.hexes[at].y * Y } : corner(at))
  const tap = (e: MouseEvent) => {
    const m = svg.current?.getScreenCTM()
    if (!pick || !m) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    const near = pick.spots.map((at) => [at, Math.hypot(place(at).x - p.x, place(at).y - p.y)] as const).sort((a, b) => a[1] - b[1])[0]
    if (near && near[1] < 75) onChoose(near[0])
  }
  const n = tb.dice ? tb.dice[0] + tb.dice[1] : 0
  const lit = tb.stage.k === 'main' || tb.stage.k === 'drop'
  const colour = COLOURS[tb.turn]
  const road = (e: number, c: string, extra = '') => {
    const m = middle(e)
    return (
      <g key={e} transform={`translate(${m.x} ${m.y}) rotate(${m.turn})`} className={extra}>
        <path d="M-20 0H20" stroke="#2a2018" strokeWidth="15" />
        <path d="M-20 0H20" stroke={c} strokeWidth="9.500" />
      </g>
    )
  }
  // The pole stands next to the oldest farm of whoever has it.
  const home = tb.maibaum === null ? undefined : Object.keys(tb.farms).find((c) => tb.farms[Number(c)].seat === tb.maibaum)
  return (
    <svg ref={svg} className={`gm-map ${pick ? 'picking' : ''}`} viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} onClick={tap} role="group" aria-label={t('The land')}>
      <defs>
        <clipPath id="gm-hex">
          <path d={HEX} />
        </clipPath>
      </defs>
      {land.gates.map((g) => {
        const m = middle(g.edge), a = corner(s.edges[g.edge].a), b = corner(s.edges[g.edge].b), hex = s.hexes[s.edges[g.edge].hexes[0]]
        const dx = m.x - hex.x * X, dy = m.y - hex.y * Y, len = Math.hypot(dx, dy), x = m.x + (dx / len) * 29, y = m.y + (dy / len) * 29
        return (
          <g key={g.edge} aria-label={g.good ? t('Traders take 2 {good} for 1', { good: t(GOOD_NAME[g.good]) }) : t('Traders take 3 for 1')}>
            <path d={`M${a.x} ${a.y}L${x} ${y}L${b.x} ${b.y}`} stroke="#c9a977" strokeWidth="9" strokeLinejoin="round" fill="none" strokeDasharray="1 11" strokeLinecap="round" />
            <circle cx={x} cy={y} r="19" fill="#fdf3d9" stroke="#2a2018" strokeWidth="2.500" />
            {g.good && (
              <svg x={x - 11} y={y - 17} width="22" height="23">
                <GoodIcon good={g.good} />
              </svg>
            )}
            <text x={x} y={g.good ? y + 15 : y + 7} className="gm-gate" fontSize={g.good ? 13 : 19}>{g.good ? '2:1' : '3:1'}</text>
          </g>
        )
      })}
      <Ground land={land} />
      {s.hexes.map((p, i) => {
        const { n: num } = land.hexes[i]
        if (!num) return null
        const hot = chance(num) === 5
        return (
          <g key={i} transform={`translate(${p.x * X} ${p.y * Y})`} className={lit && num === n ? (i === tb.robber ? 'gm-robbed' : 'gm-lit') : ''}>
            <circle r="18.500" fill="#fdf3d9" stroke="#2a2018" strokeWidth="2.200" />
            <text y="4.500" className="gm-num" fill={hot ? '#b3261c' : '#2a2018'}>{num}</text>
            {Array.from({ length: chance(num) }, (_, k) => (
              <circle key={k} cx={(k - (chance(num) - 1) / 2) * 5} cy="11" r="1.700" fill={hot ? '#b3261c' : '#2a2018'} />
            ))}
          </g>
        )
      })}
      <g strokeLinecap="round">{Object.entries(tb.roads).map(([e, i]) => road(Number(e), COLOURS[i], 'gm-new'))}</g>
      {home !== undefined && (
        <g transform={`translate(${corner(Number(home)).x + 19} ${corner(Number(home)).y + 12}) scale(1.100)`} className="gm-new">
          <Maibaum />
        </g>
      )}
      {Object.entries(tb.farms).map(([c, f]) => (
        <g key={`${c}${f.market}`} transform={`translate(${corner(Number(c)).x} ${corner(Number(c)).y}) scale(1.250)`}>
          <g className="gm-new">
            <Farm colour={COLOURS[f.seat]} market={f.market} />
          </g>
        </g>
      ))}
      <g className="gm-robber" style={{ transform: `translate(${s.hexes[tb.robber].x * X + 28}px, ${s.hexes[tb.robber].y * Y + 4}px)` }}>
        <Robber />
      </g>
      {pick?.spots.map((at) => {
        const p = place(at), on = chosen === at
        const press = (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          onChoose(at)
        }
        return (
          <g key={at} role="button" tabIndex={0} aria-pressed={on} aria-label={t(SPOT[pick.kind], { n: at })} className={`gm-spot ${pick.kind === 'robber' ? 'field' : ''} ${on ? 'on' : ''}`} onKeyDown={press}>
            {on && pick.kind !== 'robber' ? (
              pick.kind === 'road' ? (
                <g strokeLinecap="round">{road(at, colour)}</g>
              ) : (
                <g transform={`translate(${p.x} ${p.y}) scale(1.350)`}>
                  <Farm colour={colour} market={pick.kind === 'market'} />
                </g>
              )
            ) : null}
            <circle cx={p.x} cy={p.y} r={pick.kind === 'robber' ? 42 : pick.kind === 'market' ? 27 : on ? 27 : 13} />
          </g>
        )
      })}
    </svg>
  )
}
