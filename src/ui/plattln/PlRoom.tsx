import { useEffect, useRef, useState } from 'react'
import { judged, LOOKS, type PlIntent, type PlView, reportOf, slapsOf, TOP } from '../../game/plattln/game'
import { LEVELS, type Level, sheet, type Song, songOf, SONGS } from '../../game/plattln/songs'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Dancer } from './art'
import { getSound, setSound, SOUNDS, wake } from './band'
import { colourOf, DanceView, lookOf, nameIn } from './DanceView'
import './plattln.css'

type Intent = PlIntent | SeatIntent
type Screen = PartyScreen<PlView, Intent>
const running = (v: PlView | null) => !!v?.dance && !v.dance.result

export default function PlattlnRoom(props: GameRoomProps) {
  // A view is always a little older than it says. The highest offset comes from the one
  // that was quickest, and that is the best guess at the host's clock.
  const best = useRef(-Infinity)
  if (props.snap.view) best.current = Math.max(best.current, props.snap.clockOffset)
  useEffect(() => {
    addEventListener('pointerdown', wake)
    addEventListener('keydown', wake)
    return () => {
      removeEventListener('pointerdown', wake)
      removeEventListener('keydown', wake)
    }
  }, [])
  return (
    <PartyRoom<PlView, Intent>
      {...props}
      game="plattln"
      className={(v) => `pl-room ${running(v) ? 'pl-at-dance' : ''}`}
      where={(v) => v.dance && songOf(v.dance.song).name}
      art={<Dancer i={1} look="hosn" size={170} />}
      rules={<Rules />}
    >
      {(s) => {
        const d = s.view.dance
        if (!d) return <Lobby {...s} />
        if (d.result) return <Result key={d.n} {...s} />
        return <DanceView key={d.n} view={s.view} d={d} offset={best.current} send={s.send} />
      }}
    </PartyRoom>
  )
}

const LEVEL: Record<Level, string> = { easy: 'Gmiatlich (easy)', normal: 'Zünftig (normal)', hard: 'Narrisch (hard)' }
const LEVEL_TIP: Record<Level, string> = {
  easy: 'Two big pads, left and right.',
  normal: 'Four pads: shoe, thigh, thigh, shoe.',
  hard: 'Four pads, and hardly a moment without a slap.',
}

/** How it counts, and how fast. */
function beat(s: Song) {
  const { bars, ms } = sheet(s.id), perMinute = (bars.length * 60_000) / ms
  return `${[...new Set(bars.map((b) => `${b.slots / 2}/4`))].join(' and ')}, ${perMinute < 51 ? 'slow' : perMinute < 59 ? 'brisk' : 'fast'}`
}
function SongPick({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const host = isHost(view)
  const song = songOf(view.settings.song)
  return (
    <>
      <p className="label">Song</p>
      <p className="pl-about" aria-live="polite">{song.about}</p>
      <ul className="pl-songs" role="radiogroup" aria-label="Song">
        {SONGS.map((x) => (
          <li key={x.id}>
            <button role="radio" aria-checked={song === x} aria-label={x.name} disabled={!host} onClick={() => send({ type: 'settings', settings: { song: x.id } })}>
              <b>{x.name}</b>
              <span>{beat(x)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
function MyLevel({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const mine = view.levels[view.me] ?? 'easy'
  return (
    <>
      <Choice label="How hard for you" value={mine} onPick={(level) => send({ type: 'level', level })} options={LEVELS.map((l) => [l, LEVEL[l]] as const)} />
      <p className="pl-hint">{LEVEL_TIP[mine]} Top score {TOP[mine]}.</p>
    </>
  )
}
function MySound() {
  const [s, set] = useState(getSound)
  return (
    <>
      <Choice label="This device plays" value={s} options={SOUNDS} onPick={(x) => (setSound(x), set(x))} />
      <p className="pl-hint">All in one room? Then let one device play the band.</p>
    </>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), look = lookOf(view, view.me)
  return (
    <PartyLobby view={view} min={1} send={send} start="Strike up the band">
      <div className="pl-me">
        <Dancer i={colourOf(view, view.me)} look={look} size={132} />
        <div>
          <Choice label="You wear" value={look} options={LOOKS.map((l) => [l, l === 'hosn' ? 'Lederhosen' : 'Dirndl'] as const)} onPick={(l) => send({ type: 'look', look: l })} />
        </div>
      </div>
      <MyLevel view={view} send={send} />
      <SongPick view={view} send={send} />
      <Choice label="Dancers from the Verein" value={view.settings.bots} disabled={!host} onPick={(bots) => send({ type: 'settings', settings: { bots } })} options={[[0, 'none'], [1, '1'], [2, '2'], [3, '3']] as const} />
      <MySound />
    </PartyLobby>
  )
}

function Result({ view, send }: Screen) {
  const d = view.dance!, list = d.result!, host = isHost(view), settled = useSettled()
  const mine = list.find((l) => l.id === view.me)
  const r = mine && reportOf(d, view.me, Infinity), total = mine ? slapsOf(d, view.me).length : 0
  const evening = view.players.filter((p) => view.tally[p.id]).sort((a, b) => view.tally[b.id].points - view.tally[a.id].points)
  // Second, first, third: like on a podium.
  const podium = [list[1], list[0], list[2]]
  return (
    <>
      <div className="content pl-result">
        <h2>{list[0]?.points ? `${nameIn(view, list[0].id)} ${list[0].id === view.me ? '(you) ' : ''}danced best` : 'Nobody danced'}</h2>
        <div className="pl-podium" aria-hidden>
          {podium.map((l, i) => l && (
            <figure key={l.id} className={`p${[2, 1, 3][i]}`}>
              <Dancer i={colourOf(view, l.id)} look={lookOf(view, l.id)} size={i === 1 ? 160 : 125} pose={i === 1 ? { cheer: true, lane: -1 } : undefined} />
              <figcaption>{[2, 1, 3][i]}</figcaption>
            </figure>
          ))}
        </div>
        <ul className="slips scores">
          {list.map((l) => (
            <li key={l.id} className="slip">
              <span className="name">
                {nameIn(view, l.id)}
                {l.id === view.me && <span className="you"> (you)</span>}
              </span>
              <span className="meta">
                {d.levels[l.id]}
                {l.bonus > 0 && `, +${l.bonus} for a mean figure`}
              </span>
              <span className="pts">{l.points}</span>
            </li>
          ))}
        </ul>
        {r && (
          <p className="pl-count">
            Your slaps: <b>{r.hits[0]}</b> spot on, <b>{r.hits[1]}</b> good, <b>{r.hits[2]}</b> close, <b>{total - judged(r) + r.hits[3]}</b> missed
            {r.stray > 0 && <>, <b>{r.stray}</b> that nobody asked for</>}. Longest run: <b>{r.best}</b>.
          </p>
        )}
        {evening.length > 1 && view.tally[evening[0].id].songs > 1 && (
          <>
            <p className="label">The evening so far</p>
            <p className="pl-evening">{evening.map((p) => `${p.name} ${view.tally[p.id].points}`).join(' · ')}</p>
          </>
        )}
        <section className="settings">
          <MyLevel view={view} send={send} />
          <SongPick view={view} send={send} />
          <MySound />
        </section>
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>Next dance</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Back to the lobby</button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to pick the next song…</p>
        )}
      </div>
    </>
  )
}

function Rules() {
  return (
    <>
      <p>Slaps come down towards the line. Tap the pad below when they get there.</p>
      <ul>
        <li><b>Shoes</b> are on the outside, <b>thighs</b> on the inside. On “easy” there is only left and right.</li>
        <li>A long bar is a <b>clap</b>: tap any pad.</li>
        <li>The closer to the beat, the more points. Slaps nobody asked for cost some.</li>
        <li>Three times in a song somebody <b>makes up a figure</b>: four bars of whatever they like. Both hands at once make a clap. Two bars later the others see it, and then everybody has to dance it.</li>
        <li>If it’s yours, make it hard for them, but not for yourself: for everybody who copies it worse than you do, you get 25 extra points.</li>
      </ul>
      <p>On a keyboard: D, F, J, K, or the arrow keys. Space claps.</p>
      <p>A Schuhplattler is the dance from Upper Bavaria in which you slap your own thighs, knees and soles, to impress somebody. It works about half the time.</p>
    </>
  )
}
