import { useEffect, useState } from 'react'
import { cratesOf, MINUTES, PER_SIDE, SIZES, TEAMS, thievesOf, winnerOf } from '../../game/maibaum/game'
import { MAPS } from '../../game/maibaum/maps'
import type { Crew, Deeds, Match, MbIntent, MbView, NightResult, Team } from '../../game/maibaum/types'
import { formatClock } from '../hooks'
import { StickSide } from '../kart/Stick'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Crate, Hill, Plan } from './art'
import { NightView } from './NightView'
import { NoDirect } from './NoDirect'
import { sound, useMuted } from './sound'
import './mb.css'

const RULES = (
  <>
    <p>One village steals, the other keeps watch. Then you swap. Whoever takes home more crates of beer wins.</p>
    <h4>Thieves</h4>
    <ol>
      <li>Push the stick gently (or hold Shift) and nobody hears you. Running is loud.</li>
      <li>It takes two to lift the pole. Everybody pushes their own end: stand still, and the pole swings around you.</li>
      <li>Get the middle of it over the border, anywhere. It passes over fences and water, you don’t.</li>
      <li>Geese, the dog, milk cans and washing lines give you away. A pebble makes noise somewhere else.</li>
      <li>If they catch you, you sit in the Wirtshaus for a while and then sneak back in.</li>
    </ol>
    <h4>Watch</h4>
    <ol>
      <li>You see what your lantern shines on, and you hear more than you see. Fill it up under a street lamp.</li>
      <li>Nobody guards right next to the pole, that would be rude: keep out of the chalk ring until it has been moved.</li>
      <li>Grab thieves when you reach them. Each one makes the pole a crate cheaper.</li>
      <li>By custom, a pole with a watchman’s hand on it may not be taken. Hold on for three seconds and it goes home, two crates cheaper.</li>
      <li>But you are ticklish. If a thief tickles you, you have to let go.</li>
    </ol>
    <p>Keyboard: arrows or WASD to walk, Shift to sneak, Space for the button. Gamepads work too.</p>
  </>
)

export default function MbRoom(props: GameRoomProps) {
  const [menu, setMenu] = useState(false)
  // Sound needs a tap first; any tap in the room will do.
  useEffect(() => {
    addEventListener('pointerup', sound.unlock)
    addEventListener('keydown', sound.unlock)
    return () => {
      removeEventListener('pointerup', sound.unlock)
      removeEventListener('keydown', sound.unlock)
    }
  }, [])
  const phase = (props.snap.view as MbView | null)?.match?.phase
  useEffect(() => {
    if (phase !== 'night') setMenu(false)
  }, [phase])
  return (
    <PartyRoom<MbView, MbIntent>
      {...props}
      game="maibaum"
      className={(v) => `mb-room mb-in-${v?.match?.phase ?? 'lobby'}`}
      backdrop={(v) => v?.match?.phase !== 'night' && <Hill />}
      where={(v) => v.match && `night ${v.match.night + 1} of 2`}
      rules={RULES}
    >
      {({ view, send, now }) => {
        const m = view.match
        if (!m) return <Lobby view={view} send={send} detour={props.snap.detour} />
        if (m.phase !== 'night') return <Dawn key={m.n} view={view} m={m} send={send} />
        if (!view.key) return <Asleep m={m} now={now} />
        return (
          <>
            <NightView session={props.session} view={view} match={m} status={props.snap.status} onMenu={() => setMenu(true)} />
            {menu && <NightMenu {...props} host={isHost(view)} send={send} onClose={() => setMenu(false)} />}
          </>
        )
      }}
    </PartyRoom>
  )
}

function SoundSwitch() {
  const muted = useMuted()
  return (
    <button className="mb-switch" role="switch" aria-checked={!muted} onClick={sound.toggle}>
      <i />
      Sound on this device
    </button>
  )
}

function NightMenu({ code, host, send, onClose, onLeave }: GameRoomProps & { host: boolean; send: (i: MbIntent) => void; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet mb-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Room {code}</h3>
        <button className="btn primary" onClick={onClose}>
          Back into the night
        </button>
        <details>
          <summary>How to play</summary>
          <div className="pt-rules">{RULES}</div>
        </details>
        <SoundSwitch />
        <StickSide />
        {host && (
          <button className="btn small" onClick={() => (sure ? (onClose(), send({ type: 'skip' })) : setSure(true))}>
            {sure ? 'Yes, end this night for everybody' : 'End the night now'}
          </button>
        )}
        <button className="btn ghost" onClick={onLeave}>
          {host ? 'Close the room for everyone' : 'Leave the room'}
        </button>
        {!host && <p>The computer carries on for you. Come back with the same code.</p>}
      </div>
    </div>
  )
}

function Lobby({ view, send, detour }: { view: MbView; send: (i: MbIntent) => void; detour?: boolean }) {
  const host = isHost(view), s = view.settings, map = MAPS.find((m) => m.id === s.map)
  const set = (settings: Partial<MbView['settings']>) => send({ type: 'settings', settings })
  const of = (t: Team | null) => view.players.filter((p) => (Object.hasOwn(view.villages, p.id) ? view.villages[p.id] : null) === t)
  const nobody = of(null), mine = Object.hasOwn(view.villages, view.me) ? view.villages[view.me] : null
  return (
    <PartyLobby view={view} min={1} start="Into the night" send={send as Parameters<typeof PartyLobby>[0]['send']}>
      {detour && <NoDirect />}
      <p className="label">Where do you belong?</p>
      <div className="mb-teams">
        {([0, 1] as const).map((t) => (
          <button key={t} className={`mb-team t${t} ${mine === t ? 'on' : ''}`} aria-pressed={mine === t} disabled={mine !== t && of(t).length >= PER_SIDE} onClick={() => send({ type: 'village', team: t })}>
            <b>{TEAMS[t]}</b>
            <span>{of(t).map((p) => p.name).join(', ') || 'Tap to join'}</span>
          </button>
        ))}
      </div>
      <p className="mb-about">
        {nobody.length ? `${nobody.map((p) => p.name).join(', ')} will be placed where people are missing. ` : ''}Neighbours from the computer fill up both villages. All of you in one village? Then you play together against them.
      </p>
      <p className="label">Which village?</p>
      <div className="mb-maps" role="radiogroup" aria-label="Village">
        {MAPS.map((m) => (
          <button key={m.id} role="radio" aria-checked={m.id === s.map} className={m.id === s.map ? 'on' : ''} disabled={!host} onClick={() => set({ map: m.id })}>
            <Plan id={m.id} />
            <b>{m.name}</b>
            <small>{{ simple: 'Easy to get around', medium: 'With a brook', hard: 'Tight corners' }[m.level]}</small>
          </button>
        ))}
      </div>
      <p className="mb-about">{map?.about}</p>
      <Choice label="People per village" value={s.size} options={SIZES.map((n) => [n, String(n)] as const)} disabled={!host} onPick={(size) => set({ size })} />
      <Choice label="Length of a night" value={s.minutes} options={MINUTES.map((n) => [n, `${n} min`] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <SoundSwitch />
      {(view.wins[0] > 0 || view.wins[1] > 0) && (
        <p className="mb-about">
          Won so far: {TEAMS[0]} <b>{view.wins[0]}</b>, {TEAMS[1]} <b>{view.wins[1]}</b>
        </p>
      )}
    </PartyLobby>
  )
}

/** For somebody who came when both villages were full. */
function Asleep({ m, now }: { m: Match; now: number }) {
  return (
    <div className="content center">
      <h2>They are out there right now</h2>
      <p className="lede">Both villages are complete tonight. As soon as a place is free, or in the next match, you are in.</p>
      <p className="mb-left">{formatClock(Math.max(0, m.endsAt - now))}</p>
      <p className="label">until dawn</p>
    </div>
  )
}

const AWARDS: [keyof Deeds, string, (n: number) => string, number][] = [
  ['saved', 'Guardian of the pole', (n) => `saved it ${n === 1 ? 'once' : `${n} times`}`, 1],
  ['tickled', 'Quick fingers', (n) => `tickled ${n} ${n === 1 ? 'watchman' : 'watchmen'} off the pole`, 1],
  ['caught', 'Long arm', (n) => `caught ${n} ${n === 1 ? 'thief' : 'thieves'}`, 1],
  ['carried', 'Strong shoulder', (n) => `carried it for ${n} m`, 3],
  ['noise', 'Alarm bell', (n) => `woke half the village ${n === 1 ? 'once' : `${n} times`}`, 1],
]
/** Each title goes to whoever did it most; nobody gets a second while somebody has none. */
function awards(m: Match, r: NightResult) {
  const out: { crew: Crew; title: string; what: string }[] = []
  for (const [k, title, say, least] of AWARDS) {
    const best = [...m.crew].sort((a, b) => (r.deeds[b.slot]?.[k] ?? 0) - (r.deeds[a.slot]?.[k] ?? 0)).find((c) => (r.deeds[c.slot]?.[k] ?? 0) >= least && !out.some((o) => o.crew === c))
    if (best) out.push({ crew: best, title, what: say(r.deeds[best.slot][k]) })
  }
  return out
}

function Dawn({ view, m, send }: { view: MbView; m: Match; send: (i: MbIntent) => void }) {
  const r = m.results[m.night]!, thieves = thievesOf(m), settled = useSettled(m.phase === 'final' ? 2600 : 1500), final = m.phase === 'final', winner = winnerOf(m)
  const mine = m.crew.find((c) => c.id === view.me)?.team
  useEffect(() => {
    sound.play('dawn')
    const t = setTimeout(() => sound.play(final && winner !== null && winner !== mine ? 'lost' : 'stolen', 0.8), 1100)
    return () => clearTimeout(t)
  }, [])
  const story = r.stolen
    ? `${TEAMS[thieves]} carried the pole over the border after ${formatClock(r.secs * 1000)}.`
    : r.far > 24
      ? `${TEAMS[thieves]} got it ${r.far} percent of the way. The rest of the beer stays where it is.`
      : `${TEAMS[thieves]} hardly moved it. ${TEAMS[1 - thieves]} slept badly for nothing.`
  return (
    <>
      <div className="content center mb-dawn">
        <h2>{final ? (winner === null ? 'Even. Drink it together' : `${TEAMS[winner]} wins!`) : r.stolen ? 'Stolen!' : 'The pole stays home'}</h2>
        <p className="lede">{story}</p>
        <div className="mb-stacks">
          {([0, 1] as const).map((t) => {
            const n = cratesOf(m, t), done = m.results[t === m.first ? 0 : 1] !== null
            return (
              <section key={t} className={`t${t} ${final && winner === t ? 'won' : ''}`} aria-label={`${TEAMS[t]}: ${done ? `${n} crates` : 'still to come'}`}>
                <div className="mb-stack">
                  {done ? (
                    n ? Array.from({ length: n }, (_, i) => <span key={i} style={{ animationDelay: `${(t === thieves ? 0.5 : 0) + i * 0.06}s` }}><Crate /></span>) : <Crate empty />
                  ) : (
                    <em>steals tonight</em>
                  )}
                </div>
                <b>{done ? n : '?'}</b>
                <span>{TEAMS[t]}</span>
              </section>
            )
          })}
        </div>
        <p className="mb-tally">
          {[
            r.caught ? `${r.caught} ${r.caught === 1 ? 'thief' : 'thieves'} caught` : 'Nobody caught',
            r.saves && `pole saved ${r.saves === 1 ? 'once' : `${r.saves} times`}`,
            r.mess && `${r.mess} ${r.mess === 1 ? 'thing' : 'things'} woken up or knocked over`,
          ].filter(Boolean).join(', ')}
        </p>
        <ul className="mb-awards">
          {awards(m, r).map(({ crew, title, what }) => (
            <li key={crew.slot} className={`t${crew.team}`}>
              <b>
                {crew.name}
                {crew.id === view.me && ' (you)'}
              </b>
              <span>
                {title}: {what}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="actions">
        {isHost(view) ? (
          final ? (
            <>
              <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
                Two more nights
              </button>
              <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
                Another village
              </button>
            </>
          ) : (
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'next' })}>
              Now {TEAMS[1 - thieves]} steals
            </button>
          )
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to go on…</p>
        )}
      </div>
    </>
  )
}
