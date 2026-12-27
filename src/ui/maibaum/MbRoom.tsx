import { useEffect, useState } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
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
import { Rules } from './rules'
import './mb.css'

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
      where={(v) => v.match && t('night {n} of 2', { n: v.match.night + 1 })}
      rules={<Rules />}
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
      {t('Sound on this device')}
    </button>
  )
}

function NightMenu({ code, host, send, onClose, onLeave }: GameRoomProps & { host: boolean; send: (i: MbIntent) => void; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet mb-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Room {code}', { code })}</h3>
        <button className="btn primary" onClick={onClose}>
          {t('Back into the night')}
        </button>
        <details>
          <summary>{t('How to play')}</summary>
          <div className="pt-rules"><Rules /></div>
        </details>
        <SoundSwitch />
        <StickSide />
        {host && (
          <button className="btn small" onClick={() => (sure ? (onClose(), send({ type: 'skip' })) : setSure(true))}>
            {t(sure ? 'Yes, end this night for everybody' : 'End the night now')}
          </button>
        )}
        <button className="btn ghost" onClick={onLeave}>
          {t(host ? 'Close the room for everyone' : 'Leave the room')}
        </button>
        {!host && <p>{t('The computer carries on for you. Come back with the same code.')}</p>}
      </div>
    </div>
  )
}

function Lobby({ view, send, detour }: { view: MbView; send: (i: MbIntent) => void; detour?: boolean }) {
  const host = isHost(view), s = view.settings, map = MAPS.find((m) => m.id === s.map)
  const set = (settings: Partial<MbView['settings']>) => send({ type: 'settings', settings })
  const of = (team: Team | null) => view.players.filter((p) => (Object.hasOwn(view.villages, p.id) ? view.villages[p.id] : null) === team)
  const nobody = of(null), mine = Object.hasOwn(view.villages, view.me) ? view.villages[view.me] : null
  return (
    <PartyLobby view={view} min={1} start={t('Into the night')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      {detour && <NoDirect />}
      <p className="label">{t('Where do you belong?')}</p>
      <div className="mb-teams">
        {([0, 1] as const).map((team) => (
          <button key={team} className={`mb-team t${team} ${mine === team ? 'on' : ''}`} aria-pressed={mine === team} disabled={mine !== team && of(team).length >= PER_SIDE} onClick={() => send({ type: 'village', team })}>
            <b>{TEAMS[team]}</b>
            <span>{of(team).map((p) => p.name).join(', ') || t('Tap to join')}</span>
          </button>
        ))}
      </div>
      <p className="mb-about">
        {nobody.length ? `${t('{names} will be placed where people are missing.', { names: nobody.map((p) => p.name).join(', ') })} ` : ''}{t('Neighbours from the computer fill up both villages. All of you in one village? Then you play together against them.')}
      </p>
      <p className="label">{t('Which village?')}</p>
      <div className="mb-maps" role="radiogroup" aria-label={t('Village')}>
        {MAPS.map((m) => (
          <button key={m.id} role="radio" aria-checked={m.id === s.map} className={m.id === s.map ? 'on' : ''} disabled={!host} onClick={() => set({ map: m.id })}>
            <Plan id={m.id} />
            <b>{m.name}</b>
            <small>{t(LEVEL[m.level])}</small>
          </button>
        ))}
      </div>
      <p className="mb-about">{map && t(map.about)}</p>
      <Choice label={t('People per village')} value={s.size} options={SIZES.map((n) => [n, String(n)] as const)} disabled={!host} onPick={(size) => set({ size })} />
      <Choice label={t('Length of a night')} value={s.minutes} options={MINUTES.map((n) => [n, t('{n} min', { n })] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <SoundSwitch />
      {(view.wins[0] > 0 || view.wins[1] > 0) && (
        <p className="mb-about">
          {rich('Won so far: {one} <b>{n}</b>, {two} <b>{m}</b>', { one: TEAMS[0], n: view.wins[0], two: TEAMS[1], m: view.wins[1] })}
        </p>
      )}
    </PartyLobby>
  )
}

/** For somebody who came when both villages were full. */
function Asleep({ m, now }: { m: Match; now: number }) {
  return (
    <div className="content center">
      <h2>{t('They are out there right now')}</h2>
      <p className="lede">{t('Both villages are complete tonight. As soon as a place is free, or in the next match, you are in.')}</p>
      <p className="mb-left">{formatClock(Math.max(0, m.endsAt - now))}</p>
      <p className="label">{t('until dawn')}</p>
    </div>
  )
}

/** Deed, title, what they did, how much of it is worth a title. */
export const AWARDS: [keyof Deeds, string, (n: number) => string, number][] = [
  ['saved', 'Guardian of the pole', (n) => t(n === 1 ? 'saved it once' : 'saved it {n} times', { n }), 1],
  ['tickled', 'Quick fingers', (n) => t(n === 1 ? 'tickled {n} watchman off the pole' : 'tickled {n} watchmen off the pole', { n }), 1],
  ['caught', 'Long arm', (n) => t(n === 1 ? 'caught {n} thief' : 'caught {n} thieves', { n }), 1],
  ['carried', 'Strong shoulder', (n) => t('carried it for {n} m', { n }), 3],
  ['noise', 'Alarm bell', (n) => t(n === 1 ? 'woke half the village once' : 'woke half the village {n} times', { n }), 1],
]
/** What a village is like to walk through. */
export const LEVEL = { simple: 'Easy to get around', medium: 'With a brook', hard: 'Tight corners' }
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
    const timer = setTimeout(() => sound.play(final && winner !== null && winner !== mine ? 'lost' : 'stolen', 0.8), 1100)
    return () => clearTimeout(timer)
  }, [])
  const story = r.stolen
    ? t('{village} carried the pole over the border after {time}.', { village: TEAMS[thieves], time: formatClock(r.secs * 1000) })
    : r.far > 24
      ? t('{village} got it {n} percent of the way. The rest of the beer stays where it is.', { village: TEAMS[thieves], n: r.far })
      : t('{thieves} hardly moved it. {watch} slept badly for nothing.', { thieves: TEAMS[thieves], watch: TEAMS[1 - thieves] })
  return (
    <>
      <div className="content center mb-dawn">
        <h2>{final ? (winner === null ? t('Even. Drink it together') : t('{village} wins!', { village: TEAMS[winner] })) : t(r.stolen ? 'Stolen!' : 'The pole stays home')}</h2>
        <p className="lede">{story}</p>
        <div className="mb-stacks">
          {([0, 1] as const).map((team) => {
            const n = cratesOf(m, team), done = m.results[team === m.first ? 0 : 1] !== null
            return (
              <section key={team} className={`t${team} ${final && winner === team ? 'won' : ''}`} aria-label={`${TEAMS[team]}: ${done ? t('{n} crates', { n }) : t('still to come')}`}>
                <div className="mb-stack">
                  {done ? (
                    n ? Array.from({ length: n }, (_, i) => <span key={i} style={{ animationDelay: `${(team === thieves ? 0.5 : 0) + i * 0.06}s` }}><Crate /></span>) : <Crate empty />
                  ) : (
                    <em>{t('steals tonight')}</em>
                  )}
                </div>
                <b>{done ? n : '?'}</b>
                <span>{TEAMS[team]}</span>
              </section>
            )
          })}
        </div>
        <p className="mb-tally">
          {[
            r.caught ? t(r.caught === 1 ? '{n} thief caught' : '{n} thieves caught', { n: r.caught }) : t('Nobody caught'),
            r.saves && t(r.saves === 1 ? 'pole saved once' : 'pole saved {n} times', { n: r.saves }),
            r.mess && t(r.mess === 1 ? '{n} thing woken up or knocked over' : '{n} things woken up or knocked over', { n: r.mess }),
          ].filter(Boolean).join(', ')}
        </p>
        <ul className="mb-awards">
          {awards(m, r).map(({ crew, title, what }) => (
            <li key={crew.slot} className={`t${crew.team}`}>
              <b>
                {crew.name}
                {crew.id === view.me && ` (${t('you')})`}
              </b>
              <span>
                {t(title)}: {what}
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
                {t('Two more nights')}
              </button>
              <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
                {t('Another village')}
              </button>
            </>
          ) : (
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'next' })}>
              {t('Now {village} steals', { village: TEAMS[1 - thieves] })}
            </button>
          )
        ) : (
          <p className="waiting">{t('Waiting for {name} to go on…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
