import { useEffect, useState } from 'react'
import { AGES, PEOPLE_IDS, PEOPLES, POWERS, UNITS } from '../../game/bavaria/catalog'
import { LEVELS, MINUTES, RIVALS } from '../../game/bavaria/game'
import { MAPS } from '../../game/bavaria/land'
import type { Battle, BvIntent, BvSettings, BvView, Level, Mode } from '../../game/bavaria/types'
import { formatClock } from '../hooks'
import { sound } from '../kart/audio'
import { loadFont } from '../kart/kit'
import { Volume } from '../kart/Volume'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Arms, OldMap, PowerIcon } from './art'
import { BattleView } from './BattleView'
import { COLORS } from './scene'
import './bavaria.css'

const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy-going', normal: 'Ambitious', hard: 'Ruthless' }
const MODE_NAMES: [Mode, string][] = [['solo', 'Everyone for themselves'], ['together', 'All against the computer'], ['pairs', 'Two against two']]


export const RULES = (
  <>
    <ol>
      <li>Villagers gather food, wood and salt and carry it to the village square or a barn. Keep raising more of them.</li>
      <li>In the Wirtshaus they tell stories. That earns lore, which pays for your creature and your miracle. Shrines on the map earn lore too.</li>
      <li>Farmhouses have the beds. No beds, no new people.</li>
      <li>At the square you move on through four ages. Each brings new buildings and fighters.</li>
      <li>Pitchforks beat riders, riders beat shooters, shooters beat pitchforks. Cannons beat buildings, priests beat creatures.</li>
      <li>Lose your last village square and you are out. In the Age of Kings you can also win by building your wonder and keeping it for three minutes.</li>
    </ol>
    <p><b>Touch:</b> tap to pick, tap again to send. Twice on somebody picks all of their kind. Drag to look around, hold and drag to draw a frame.</p>
    <p><b>Mouse:</b> left button picks or draws a frame, right button sends. Wheel to zoom, WASD or the edge to look around. H: home, I: idle villager, F: all fighters, 1 to 9: buttons, Esc: never mind.</p>
  </>
)

export default function BvRoom(props: GameRoomProps) {
  const [menu, setMenu] = useState(false)
  // Sound needs a tap first; any tap in the room will do.
  useEffect(() => {
    void loadFont()
    addEventListener('pointerup', sound.unlock)
    addEventListener('keydown', sound.unlock)
    return () => {
      removeEventListener('pointerup', sound.unlock)
      removeEventListener('keydown', sound.unlock)
    }
  }, [])
  const phase = (props.snap.view as BvView | null)?.run?.phase
  useEffect(() => {
    if (phase !== 'battle') setMenu(false)
  }, [phase])
  return (
    <PartyRoom<BvView, BvIntent>
      {...props}
      game="bavaria"
      className={(v) => `bv-room bv-in-${v?.run?.phase ?? 'lobby'}`}
      backdrop={(v) => v?.run?.phase !== 'battle' && <OldMap />}
      where={(v) => v.run && `battle ${v.run.n}`}
      art={<Arms of="oberbayern" className="big" />}
      rules={RULES}
    >
      {({ view, send }) => {
        const { run } = view
        if (!run) return <Lobby view={view} send={send} />
        if (run.phase === 'over') return <Chronicle key={run.n} view={view} run={run} send={send} />
        return <BattleView key={run.n} room={props} view={view} run={run} menu={menu} onMenu={setMenu} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: { view: BvView; send: (i: BvIntent) => void }) {
  const host = isHost(view), s = view.settings, mine = view.picks[view.me] ?? null, online = view.players.filter((p) => p.connected).length
  const set = (settings: Partial<BvSettings>) => send({ type: 'settings', settings })
  const p = mine && PEOPLES[mine]
  const least = s.mode === 'pairs' ? 4 - online : s.mode === 'together' || online < 2 ? 1 : 0, bots = Math.min(4 - online, Math.max(s.rivals, least))
  return (
    <PartyLobby view={view} min={1} start="To battle" send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <p className="label">Your people</p>
      <div className="bv-peoples" role="radiogroup" aria-label="Your people">
        {PEOPLE_IDS.map((id) => {
          const others = view.players.filter((q) => q.id !== view.me && view.picks[q.id] === id)
          return (
            <button key={id} role="radio" aria-checked={mine === id} className={mine === id ? 'on' : ''} onClick={() => send({ type: 'pick', people: id })}>
              <Arms of={id} />
              <b>{PEOPLES[id].name}</b>
              {others.length > 0 && <small>{others.map((q) => q.name).join(', ')}</small>}
            </button>
          )
        })}
      </div>
      {p ? (
        <div className="bv-about" key={mine}>
          <p>{p.about}</p>
          <ul>{p.perks.map((x) => <li key={x}>{x}</li>)}</ul>
          <dl>
            <div><dt>{UNITS[p.special].name}</dt><dd>{UNITS[p.special].about}</dd></div>
            <div><dt>{UNITS[p.creature].name}</dt><dd>{UNITS[p.creature].about}</dd></div>
            <div><dt><PowerIcon of={p.power} />{POWERS[p.power].name}</dt><dd>{POWERS[p.power].about}</dd></div>
          </dl>
        </div>
      ) : (
        <p className="bv-hint">No choice yet? Then you get whoever is left.</p>
      )}
      <Choice label="The land" value={s.map} options={MAPS.map((m) => [m.id, m.name] as const)} disabled={!host} onPick={(map) => set({ map })} />
      <p className="bv-hint">{MAPS.find((m) => m.id === s.map)?.about}</p>
      <Choice label="Who against whom" value={s.mode} options={MODE_NAMES} disabled={!host} onPick={(mode) => set({ mode })} />
      <Choice label="Villages of the computer" value={s.rivals} options={RIVALS.map((n) => [n, n ? String(n) : 'None'] as const)} disabled={!host} onPick={(rivals) => set({ rivals })} />
      {bots !== s.rivals && <p className="bv-hint">{bots > s.rivals ? `It will be ${bots}, or somebody would have nobody to fight.` : `There is room for ${bots || 'none'}.`}</p>}
      <Choice label="They are" value={s.level} options={LEVELS.map((l) => [l, LEVEL_NAMES[l]] as const)} disabled={!host} onPick={(level) => set({ level })} />
      <Choice label="Length" value={s.minutes} options={MINUTES.map((m) => [m, m ? `${m} min` : 'To the last square'] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <Choice label="Pace" value={s.brisk} options={[[false, 'Calm'], [true, 'Brisk']] as const} disabled={!host} onPick={(brisk) => set({ brisk })} />
      <Volume />
    </PartyLobby>
  )
}

const HOW = { last: 'the last village standing', wonder: 'by building a wonder', time: 'on points, when time was up', stopped: 'on points, when it was called off' }
function Chronicle({ view, run, send }: { view: BvView; run: Battle; send: (i: BvIntent) => void }) {
  const o = run.outcome!, settled = useSettled(), won = run.sides.filter((x) => x.team === o.team), mine = run.sides.find((x) => x.id === view.me), me = mine && mine.team === o.team
  const rows = run.sides.map((x, i) => ({ ...x, t: o.tally[i], i })).sort((a, b) => +(b.team === o.team) - +(a.team === o.team) || b.t.score - a.t.score)
  useEffect(() => sound.finish(me || !mine ? 0 : 5), [])
  return (
    <>
      <div className="content bv-over">
        <h2>{o.team === null ? 'Nobody won' : me ? 'Victory!' : mine ? 'Defeat' : 'The battle is over'}</h2>
        <p className="bv-how">
          {o.team === null ? 'The villages go home and never speak of it again.' : `${won.map((x) => x.name).join(' and ')} won as ${HOW[o.how]}`.replace('won as by', 'won by').replace('won as on', 'won on')}
          {o.seconds > 0 && `, after ${formatClock(o.seconds * 1000)}`}.
        </p>
        <ol className="bv-rows">
          {rows.map((x) => (
            <li key={x.i} className={x.team === o.team ? 'won' : ''}>
              <Arms of={x.people} />
              <span className="bv-who">
                <b><i style={{ background: COLORS[x.i] }} />{x.name}{x.id === view.me && ' (you)'}</b>
                <small>{PEOPLES[x.people].name}, {AGES[Math.max(1, x.t.age) - 1].name}</small>
              </span>
              <span className="bv-points">{x.t.score}</span>
              <dl>
                <div><dt>Gathered</dt><dd>{x.t.gathered}</dd></div>
                <div><dt>Raised</dt><dd>{x.t.raised}</dd></div>
                <div><dt>Beaten</dt><dd>{x.t.beaten}</dd></div>
                <div><dt>Lost</dt><dd>{x.t.lost}</dd></div>
                <div><dt>Razed</dt><dd>{x.t.razed}</dd></div>
              </dl>
            </li>
          ))}
        </ol>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>Fight again</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Change the rules</button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to go on…</p>
        )}
      </div>
    </>
  )
}
