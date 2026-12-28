import { useEffect, useRef, useState } from 'react'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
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
import { Rules } from './rules'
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

export const LEVEL: Record<Level, string> = { easy: 'Gmiatlich (easy)', normal: 'Zünftig (normal)', hard: 'Narrisch (hard)' }
export const LEVEL_TIP: Record<Level, string> = {
  easy: 'Two big pads, left and right.',
  normal: 'Four pads: shoe, thigh, thigh, shoe.',
  hard: 'Four pads, and hardly a moment without a slap.',
}

/** How it counts, and how fast. */
function beat(s: Song) {
  const { bars, ms } = sheet(s.id), perMinute = (bars.length * 60_000) / ms
  return `${listOf([...new Set(bars.map((b) => `${b.slots / 2}/4`))])}, ${t(perMinute < 51 ? 'slow' : perMinute < 59 ? 'brisk' : 'fast')}`
}
function SongPick({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const host = isHost(view)
  const song = songOf(view.settings.song)
  return (
    <>
      <p className="label">{t('Song')}</p>
      <p className="pl-about" aria-live="polite">{t(song.about)}</p>
      <ul className="pl-songs" role="radiogroup" aria-label={t('Song')}>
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
      <Choice label={t('How hard for you')} value={mine} onPick={(level) => send({ type: 'level', level })} options={LEVELS.map((l) => [l, t(LEVEL[l])] as const)} />
      <p className="pl-hint">{t(LEVEL_TIP[mine])} {t('Top score {n}.', { n: TOP[mine] })}</p>
    </>
  )
}
function MySound() {
  const [s, set] = useState(getSound)
  return (
    <>
      <Choice label={t('This device plays')} value={s} options={SOUNDS.map(([id, name]) => [id, t(name)] as const)} onPick={(x) => (setSound(x), set(x))} />
      <p className="pl-hint">{t('All in one room? Then let one device play the band.')}</p>
    </>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), look = lookOf(view, view.me)
  return (
    <PartyLobby view={view} min={1} send={send} start={t('Strike up the band')}>
      <div className="pl-me">
        <Dancer i={colourOf(view, view.me)} look={look} size={132} />
        <div>
          <Choice label={t('You wear')} value={look} options={LOOKS.map((l) => [l, t(l === 'hosn' ? 'Lederhosen' : 'Dirndl')] as const)} onPick={(l) => send({ type: 'look', look: l })} />
        </div>
      </div>
      <MyLevel view={view} send={send} />
      <SongPick view={view} send={send} />
      <Choice label={t('Dancers from the Verein')} value={view.settings.bots} disabled={!host} onPick={(bots) => send({ type: 'settings', settings: { bots } })} options={[[0, t('none')], [1, '1'], [2, '2'], [3, '3']] as const} />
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
        <h2>{list[0]?.points ? t('{name} danced best', { name: `${nameIn(view, list[0].id)}${list[0].id === view.me ? ` (${t('you')})` : ''}` }) : t('Nobody danced')}</h2>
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
                {l.id === view.me && <span className="you"> ({t('you')})</span>}
              </span>
              <span className="meta">
                {t(d.levels[l.id])}
                {l.bonus > 0 && `, ${t('+{n} for a mean figure', { n: l.bonus })}`}
              </span>
              <span className="pts">{l.points}</span>
            </li>
          ))}
        </ul>
        {r && (
          <p className="pl-count">
            {rich(r.stray > 0
              ? 'Your slaps: <b>{spot}</b> spot on, <b>{good}</b> good, <b>{close}</b> close, <b>{missed}</b> missed, <b>{stray}</b> that nobody asked for. Longest run: <b>{best}</b>.'
              : 'Your slaps: <b>{spot}</b> spot on, <b>{good}</b> good, <b>{close}</b> close, <b>{missed}</b> missed. Longest run: <b>{best}</b>.',
            { spot: r.hits[0], good: r.hits[1], close: r.hits[2], missed: total - judged(r) + r.hits[3], stray: r.stray, best: r.best })}
          </p>
        )}
        {evening.length > 1 && view.tally[evening[0].id].songs > 1 && (
          <>
            <p className="label">{t('The evening so far')}</p>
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
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Next dance')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to pick the next song…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
