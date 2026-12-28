// Track as old maps print it: a dark line with dashes in it, here in the colours of
// whoever owns it. Teeth: a rack railway. Portals: a tunnel. Two bars: a bridge.
import { memo } from 'react'
import { t } from '../../lang'
import { EDGES, TOWNS } from '../../game/bockerl/land'
import type { Line } from '../../game/bockerl/rules'
import { COLOURS, CREAM, INK } from './art'
import { pt } from './Ground'

export type Look = 'built' | 'plan' | 'over' | 'lit' | 'dim'
export const Section = memo(function Section({ e, line, look = 'built', delay }: { e: number; line: Line; look?: Look; delay?: number }) {
  const x = EDGES[e], a = pt(x.a), b = pt(x.b), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy)
  const d = `M${a.x} ${a.y}L${b.x} ${b.y}`, turn = (Math.atan2(dy, dx) * 180) / Math.PI
  // One owner: colour and cream in turns. Several: their colours in turns.
  const bits = line.o.length > 1 ? line.o.map((i) => COLOURS[i]) : [COLOURS[line.o[0]], CREAM]
  const dash = len / (bits.length * Math.max(1, Math.round(len / (bits.length * 9))))
  const red = look === 'over'
  return (
    <g className={`bk-sec ${look} ${delay === undefined ? '' : 'fresh'}`} style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}>
      {look === 'lit' && <path d={d} stroke="#ffd766" strokeWidth="21" strokeLinecap="round" opacity=".75" />}
      {x.lie === 'mountain' && !line.t && <path d={d} stroke={INK} strokeWidth="15" strokeDasharray="1.800 4.200" />}
      <path d={d} stroke={red ? '#b5281d' : INK} strokeWidth="9" strokeLinecap="round" strokeDasharray={red ? '2 11' : undefined} />
      {!red && (
        <g strokeWidth="5.200">
          {bits.map((c, i) => (
            <path key={i} d={d} stroke={c} strokeDasharray={`${dash} ${dash * (bits.length - 1)}`} strokeDashoffset={-i * dash} />
          ))}
        </g>
      )}
      {line.t === 1 && !red && (
        <g transform={`translate(${a.x} ${a.y}) rotate(${turn})`}>
          <path d={`M12 0H${len - 12}`} stroke="#4a3c28" strokeWidth="14" opacity=".5" />
          <path d={`M13 0H${len - 13}`} stroke={CREAM} strokeWidth="1.500" strokeDasharray="3 3" />
          <path d={`M11 -7.500V7.500M${len - 11} -7.500V7.500`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {x.bridge && !red && line.t === 0 && (
        <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${turn})`} stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M-10 -9.500l2.500 2.500h15l2.500-2.500M-10 9.500l2.500-2.500h15l2.500 2.500" />
        </g>
      )}
    </g>
  )
}, (p, q) => p.e === q.e && p.look === q.look && p.delay === q.delay && p.line.t === q.line.t && p.line.o.join() === q.line.o.join())

/** Where the name stands: x and y from the town, and how the text is anchored. */
const NAME: Record<string, readonly [number, number, 'start' | 'middle' | 'end']> = {
  Nuremberg: [-10, -13, 'middle'], Amberg: [6, -12, 'middle'], Cham: [0, -12, 'middle'], Regensburg: [0, -14, 'middle'], Zwiesel: [0, -12, 'middle'],
  Nördlingen: [0, -12, 'middle'], Ingolstadt: [0, -12, 'middle'], Straubing: [4, 22, 'middle'], Landshut: [4, 22, 'middle'], Passau: [0, 24, 'middle'],
  Ulm: [0, 24, 'middle'], Augsburg: [0, -14, 'middle'], Munich: [0, -16, 'middle'], Altötting: [0, -12, 'middle'], Memmingen: [0, -12, 'middle'],
  Kempten: [0, 22, 'middle'], Rosenheim: [-4, 21, 'end'], Salzburg: [0, -14, 'middle'], Lindau: [2, -12, 'middle'], Füssen: [0, 22, 'middle'],
  Garmisch: [-2, 22, 'middle'], Kufstein: [5, 22, 'end'], Berchtesgaden: [2, 22, 'middle'], Innsbruck: [0, 23, 'middle'], Zell: [0, 22, 'middle'],
}
export const Towns = memo(function Towns({ open, lit }: { open: ReadonlySet<number>; lit?: ReadonlySet<number> }) {
  return (
    <>
      {TOWNS.map((x, i) => {
        const p = pt(x.at), [dx, dy, anchor] = NAME[x.name]
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`} className={lit ? (lit.has(i) ? 'bk-town lit' : 'bk-town dim') : 'bk-town'}>
            {!open.has(i) && (
              <g>
                <path d="M13 9V-12" stroke={INK} strokeWidth="2.200" />
                <path d="M13 -11h14l-4 4.500 4 4.500h-14z" fill="#f2b632" stroke={INK} strokeWidth="1.600" strokeLinejoin="round" />
              </g>
            )}
            <circle r={x.city ? 10 : 7} fill={CREAM} stroke={INK} strokeWidth={x.city ? 3 : 2.6} />
            <circle r={x.city ? 5 : 2.8} fill={INK} className="bk-lamp" />
            <text x={dx} y={dy} textAnchor={anchor} className={x.city ? 'city' : ''}>{t(x.name)}</text>
          </g>
        )
      })}
    </>
  )
})
