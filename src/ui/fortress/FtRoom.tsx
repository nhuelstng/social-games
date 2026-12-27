import { useEffect, useState } from 'react'
import { LEVELS, MINUTES, RIVALS, sidesFor, WAVES } from '../../game/fortress/game'
import { LANDS } from '../../game/fortress/land'
import type { FtIntent, FtSettings, FtState, FtView, Level, Mode, Siege } from '../../game/fortress/types'
import { COLORS } from '../bavaria/stage'
import '../bavaria/bavaria.css'
import { formatClock } from '../hooks'
import { sound } from '../kart/audio'
import { loadFont } from '../kart/kit'
import { Volume } from '../kart/Volume'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Crag } from './art'
import './fortress.css'
import { info } from './info'
import { Rules } from './rules'
import { SiegeView } from './SiegeView'

const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy-going', normal: 'Ambitious', hard: 'Ruthless' }
const MODE_NAMES: [Mode, string][] = [['hold', 'Hold the castle together'], ['feud', 'A castle each']]

export default function FtRoom(props: GameRoomProps) {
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
  const phase = (props.snap.view as FtView | null)?.run?.phase
  useEffect(() => {
    if (phase !== 'siege') setMenu(false)
  }, [phase])
  return (
    <PartyRoom<FtView, FtIntent>
      {...props}
      game="fortress"
      className={(v) => `bv-room ft-room bv-in-${v?.run?.phase ?? 'lobby'}`}
      backdrop={(v) => v?.run?.phase !== 'siege' && <Crag />}
      where={(v) => v.run && `siege ${v.run.n}`}
      art={<span className="ft-art" dangerouslySetInnerHTML={{ __html: info.icon }} />}
      rules={<Rules />}
    >
      {({ view, send }) => {
        const { run } = view
        if (!run) return <Lobby view={view} send={send} />
        if (run.phase === 'over') return <Chronicle key={run.n} view={view} run={run} send={send} />
        return <SiegeView key={run.n} room={props} view={view} run={run} menu={menu} onMenu={setMenu} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: { view: FtView; send: (i: FtIntent) => void }) {
  const host = isHost(view), s = view.settings, set = (settings: Partial<FtSettings>) => send({ type: 'settings', settings })
  const bots = s.mode === 'feud' ? sidesFor(view as unknown as FtState, () => 0.5).filter((x) => !x.ids.length).length : 0
  return (
    <PartyLobby view={view} min={1} start="To the castle" send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <Choice label="What it is about" value={s.mode} options={MODE_NAMES} disabled={!host} onPick={(mode) => set({ mode })} />
      <p className="bv-hint">{s.mode === 'hold' ? 'Everybody builds and commands in the same castle. Robber knights come in waves, the last one with a Lindwurm.' : 'Build up your own castle, then visit the neighbours. Whose lord falls is out.'}</p>
      <Choice label="The land" value={s.land} options={LANDS.map((m) => [m.id, m.name] as const)} disabled={!host} onPick={(land) => set({ land })} />
      <p className="bv-hint">{LANDS.find((m) => m.id === s.land)?.about}</p>
      {s.mode === 'hold' ? (
        <Choice label="Waves" value={s.waves} options={WAVES.map((n) => [n, String(n)] as const)} disabled={!host} onPick={(waves) => set({ waves })} />
      ) : (
        <>
          <Choice label="Castles of the computer" value={s.rivals} options={RIVALS.map((n) => [n, n ? String(n) : 'None'] as const)} disabled={!host} onPick={(rivals) => set({ rivals })} />
          {bots !== s.rivals && <p className="bv-hint">{bots > s.rivals ? `It will be ${bots}, or somebody would have nobody to fight.` : `There is room for ${bots || 'none'}.`}</p>}
          <Choice label="Who against whom" value={s.allied} options={[[false, 'Everyone for themselves'], [true, 'All against the computer']] as const} disabled={!host} onPick={(allied) => set({ allied })} />
          <Choice label="Length" value={s.minutes} options={MINUTES.map((m) => [m, m ? `${m} min` : 'To the last lord'] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
        </>
      )}
      <Choice label={s.mode === 'hold' ? 'The robbers are' : 'The neighbours are'} value={s.level} options={LEVELS.map((l) => [l, LEVEL_NAMES[l]] as const)} disabled={!host} onPick={(level) => set({ level })} />
      <Choice label="Pace" value={s.brisk} options={[[false, 'Calm'], [true, 'Brisk']] as const} disabled={!host} onPick={(brisk) => set({ brisk })} />
      <Volume />
    </PartyLobby>
  )
}

const HOW = { held: '', fell: '', last: 'as the last one standing', time: 'on points, when time was up', stopped: 'on points, when it was called off' }
function Chronicle({ view, run, send }: { view: FtView; run: Siege; send: (i: FtIntent) => void }) {
  const o = run.outcome!, settled = useSettled(), hold = run.mode === 'hold', mine = run.sides.find((x) => x.ids.includes(view.me)), me = !!mine && mine.team === o.team, won = run.sides.filter((x) => x.team === o.team)
  const rows = run.sides.map((x, i) => ({ ...x, t: o.tally[i], i })).filter((x) => !x.horde).sort((a, b) => +(b.team === o.team) - +(a.team === o.team) || b.t.score - a.t.score)
  useEffect(() => sound.finish(me || !mine ? 0 : 5), [])
  const waves = o.waves === 1 ? 'one wave' : `${o.waves} waves`, time = o.seconds > 0 ? formatClock(o.seconds * 1000) : null
  return (
    <>
      <div className="content bv-over">
        <h2>{hold ? (o.how === 'held' ? 'The castle stands!' : o.how === 'fell' ? 'The castle has fallen' : 'Called off') : o.team === null ? 'Nobody won' : me ? 'Victory!' : mine ? 'Defeat' : 'The feud is over'}</h2>
        <p className="bv-how">
          {hold ? (o.how === 'held' ? `All ${waves} beaten, Lindwurm included` : o.how === 'stopped' ? o.waves ? `The robbers go home, beaten in ${waves}` : 'The robbers go home before it got serious' : o.waves ? `You beat ${waves} of ${run.waves}` : 'The first wave was one too many') : o.team === null ? 'The lords go home and never speak of it again' : `${won.map((x) => x.name).join(' and ')} won ${HOW[o.how]}`}
          {time && `, in ${time}`}.
        </p>
        <ol className="bv-rows">
          {rows.map((x) => (
            <li key={x.i} className={x.team === o.team ? 'won' : ''}>
              <i style={{ background: COLORS[x.i] }} />
              <span className="bv-who">
                <b>{hold ? x.ids.map((id) => nameOf(view, id)).join(', ') || x.name : x.name}{!hold && x.ids.includes(view.me) && ' (you)'}</b>
                <small>At most {x.t.folk} people</small>
              </span>
              <span className="bv-points">{x.t.score}</span>
              <dl>
                <div><dt>Made</dt><dd>{x.t.made}</dd></div>
                <div><dt>Recruited</dt><dd>{x.t.raised}</dd></div>
                <div><dt>Beaten</dt><dd>{x.t.beaten}</dd></div>
                <div><dt>Lost</dt><dd>{x.t.lost}</dd></div>
              </dl>
            </li>
          ))}
        </ol>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{hold && o.how !== 'held' ? 'Build it up again' : 'Once more'}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Change the rules</button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to go on…</p>
        )}
      </div>
    </>
  )
}
