import { type PlaceId, placeOf } from '../../game/rauhnacht/map'

/** A carved mask with ram's horns, dark on cream. */
export const MASK = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M20 22C6 22 2 10 12 4c-2 8 4 10 12 10M44 22c14 0 18-12 8-18 2 8-4 10-12 10" fill="#b9a283" stroke="#26223a" stroke-width="3.500" stroke-linejoin="round"/>
  <path d="M18 18c8-6 20-6 28 0 3 14 0 30-14 42C18 48 15 32 18 18z" fill="#7d4a3a" stroke="#26223a" stroke-width="3.500" stroke-linejoin="round"/>
  <path d="m22 29 8 4-7 3zM42 29l-8 4 7 3z" fill="#ffd27a"/>
  <path d="M23 45c6 4 12 4 18 0l-3 6-3-3-3 5-3-5-3 3z" fill="#f4ead2"/>
  <path d="M32 34v8" stroke="#26223a" stroke-width="3" stroke-linecap="round"/>
</svg>`

/** The village from the edge of the wood, with somebody who should not be there. */
export function Snowfield() {
  return (
    <div className="rn-field" aria-hidden>
      <svg viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice">
        <path d="M0 110 120 40l90 60 130-80 120 84 110-66 130 70 100-38v170H0z" fill="#39406e" />
        <path d="M0 150c140-50 260-20 400-34s260-30 400 14v110H0z" fill="#7c8bb8" />
        {[[210, 96, 74], [318, 104, 58], [500, 92, 80], [612, 104, 60]].map(([x, y, w], i) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d={`M4 26h${w - 8}v36H4z`} fill="#4b3f55" />
            <path d={`M-6 30 ${w / 2} -4 ${w + 6} 30z`} fill="#e9eef8" />
            <path d={`M${w * 0.26} 38h12v13h-12zM${w * 0.6} 38h12v13h-12z`} fill={i === 2 ? '#5a4f68' : '#ffc56b'} />
          </g>
        ))}
        <path d="M0 180c180-34 330 10 480-6s230-22 320 4v62H0z" fill="#cfd9ee" />
        {[30, 90, 700, 760].map((x) => (
          <path key={x} d={`M${x} 214V150m0 8-24 34h48zm0-26-18 30h36z`} fill="#232949" stroke="#232949" strokeWidth="6" />
        ))}
        <g className="rn-lurk" fill="#1d1a30">
          <path d="M388 224c0-40 6-54 24-54s24 14 24 54z" />
          <circle cx="412" cy="162" r="13" />
          <path d="M401 156c-16 0-20-14-10-22 0 9 6 11 14 13zM423 156c16 0 20-14 10-22 0 9-6 11-14 13z" />
          <path d="m404 161 6 3-6 2zM420 161l-6 3 6 2z" fill="#ffb347" />
        </g>
      </svg>
    </div>
  )
}

const ROOF = ['#8a6a5c', '#c9b28f', '#e8dfd4', '#6b4f4a', '#77769a']
/** A place on a small map, for the lobby. */
export function Plan({ id }: { id: PlaceId }) {
  const { village: { def, w, h }, fires } = placeOf(id), rect = ([x, y, a, b]: readonly number[], fill: string) => <rect key={`${x},${y}`} x={x} y={y} width={a} height={b} fill={fill} />
  return (
    <svg viewBox={`2 2 ${w - 4} ${h - 4}`} preserveAspectRatio="xMidYMid slice" className="rn-plan" aria-hidden>
      <path d={`M0 0h${w}v${h}H0z`} fill={placeOf(id).def.snow} />
      {def.water.map((r) => rect(r, '#4f88b0'))}
      {def.bridges.map((r) => rect(r, '#7a5c4c'))}
      {def.bushes.map((r) => rect(r, '#7384ab'))}
      {def.low.map((r) => rect(r, '#5b4754'))}
      {def.trees.map(([x, y]) => <path key={`${x},${y}`} d={`M${x - 1} ${y + 0.8}h2l-1-2.600z`} fill="#33506a" />)}
      {def.houses.map((r) => rect(r, ROOF[r[4]]))}
      <circle cx={def.home.x} cy={def.home.y} r="1.300" fill="#232847" stroke="#fff" strokeWidth=".5" />
      {fires.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="1" fill="#f07a24" stroke="#fff" strokeWidth=".35" />)}
    </svg>
  )
}
