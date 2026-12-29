import { useEffect, useState } from 'react'
import { t } from '../../lang'
import { MINUTES, perchtenFor, SIZES } from '../../game/rauhnacht/game'
import { PLACES } from '../../game/rauhnacht/map'
import { type RnIntent, type RnView, type Round, sideOf } from '../../game/rauhnacht/types'
import { formatClock } from '../hooks'
import { StickSide } from '../kart/Stick'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Plan, Snowfield } from './art'
import { NightView, NoDirect } from './NightView'
import { Rules } from './rules'
import { sound, useMuted } from './sound'
import { ROLE } from './words'
import './rn.css'

export default function RnRoom(props: GameRoomProps) {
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
  const phase = (props.snap.view as RnView | null)?.round?.phase
  useEffect(() => {
    if (phase !== 'night') setMenu(false)
  }, [phase])
  return (
    <PartyRoom<RnView, RnIntent>
      {...props}
      game="rauhnacht"
      className={(v) => `rn-room rn-in-${v?.round?.phase ?? 'lobby'}`}
      backdrop={(v) => v?.round?.phase !== 'night' && <Snowfield />}
      where={(v) => v.round && t('night {n}', { n: v.round.n })}
      rules={<Rules />}
    >
      {({ view, send }) => {
        const r = view.round
        if (!r) return <Lobby view={view} send={send} detour={props.snap.detour} />
        if (r.phase === 'over') return <Morning key={r.n} view={view} r={r} send={send} />
        if (!view.role)
          return (
            <div className="content center">
              <h2>{t('They are out there right now')}</h2>
              <p className="lede">{t('The doors are barred for tonight. You are in as soon as the next night begins.')}</p>
            </div>
          )
        return (
          <>
            <NightView session={props.session} view={view} round={r} status={props.snap.status} onMenu={() => setMenu(true)} />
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
    <button className="rn-switch" role="switch" aria-checked={!muted} onClick={sound.toggle}>
      <i />
      {t('Sound on this device')}
    </button>
  )
}

function NightMenu({ code, host, send, onClose, onLeave }: GameRoomProps & { host: boolean; send: (i: RnIntent) => void; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet rn-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Room {code}', { code })}</h3>
        <button className="btn primary" onClick={onClose}>{t('Back into the night')}</button>
        <details>
          <summary>{t('How to play')}</summary>
          <div className="pt-rules"><Rules /></div>
        </details>
        <SoundSwitch />
        <StickSide />
        {host && (
          <button className="btn small" onClick={() => (sure ? (onClose(), send({ type: 'skip' })) : setSure(true))}>
            {t(sure ? 'Yes, call it off for everybody' : 'Call this night off')}
          </button>
        )}
        <button className="btn ghost" onClick={onLeave}>{t(host ? 'Close the room for everyone' : 'Leave the room')}</button>
        {!host && <p>{t('The computer carries on for you. Come back with the same code.')}</p>}
      </div>
    </div>
  )
}

function Lobby({ view, send, detour }: { view: RnView; send: (i: RnIntent) => void; detour?: boolean }) {
  const host = isHost(view), s = view.settings, n = Math.max(s.size, view.players.filter((p) => p.connected).length), bad = perchtenFor(n)
  const set = (settings: Partial<RnView['settings']>) => send({ type: 'settings', settings })
  return (
    <PartyLobby view={view} min={1} start={t('Bar the doors')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      {detour && <NoDirect />}
      <p className="label">{t('Where?')}</p>
      <div className="rn-places" role="radiogroup" aria-label={t('Where?')}>
        {PLACES.map((p) => (
          <button key={p.id} role="radio" aria-checked={p.id === s.map} className={p.id === s.map ? 'on' : ''} disabled={!host} onClick={() => set({ map: p.id })}>
            <Plan id={p.id} />
            <b>{p.name}</b>
          </button>
        ))}
      </div>
      <p className="rn-about">{t((PLACES.find((p) => p.id === s.map) ?? PLACES[0]).about)}</p>
      <Choice label={t('People in the village')} value={s.size} options={SIZES.map((x) => [x, String(x)] as const)} disabled={!host} onPick={(size) => set({ size })} />
      <p className="rn-about">{t(bad === 1 ? 'One of them is a Percht, one the Gendarm.' : '{n} of them are Perchten, one is the Gendarm.', { n: bad })} {t('The computer plays whoever is missing, but it does not talk. With 5 or more of you it is most fun.')}</p>
      <Choice label={t('Until dawn')} value={s.minutes} options={MINUTES.map((x) => [x, t('{n} min', { n: x })] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <SoundSwitch />
    </PartyLobby>
  )
}

function Morning({ view, r, send }: { view: RnView; r: Round; send: (i: RnIntent) => void }) {
  const settled = useSettled(), { winner, secs, fates, harm } = r.report!, roles = r.roles!
  const name = (slot: number) => r.crew.find((c) => c.slot === slot)?.name ?? ''
  const won = (id: string) => (Object.hasOwn(view.wins, id) ? view.wins[id] : 0)
  const order = [...r.crew].sort((a, b) => sideOf(roles[b.slot]) - sideOf(roles[a.slot]) || +(roles[b.slot] === 'gendarm') - +(roles[a.slot] === 'gendarm'))
  return (
    <>
      <div className="content center rn-morning">
        <h2>{t(winner === 1 ? 'The village is saved' : winner === 2 ? 'Only straw is left' : 'Called off')}</h2>
        {winner && <p className="lede">{t(winner === 1 ? 'It took {time}. The bells are ringing.' : 'It took the Perchten {time}.', { time: formatClock(secs * 1000) })}</p>}
        <ul className="rn-list">
          {order.map((c) => {
            const f = fates.find((f) => f.slot === c.slot)
            return (
              <li key={c.slot} className={roles[c.slot]}>
                <b>{c.name}{c.id === view.me && ` (${t('you')})`}</b>
                <em>{t(ROLE[roles[c.slot]])}</em>
                <span>
                  {f ? t('straw after {time}, by {name}', { time: formatClock(f.secs * 1000), name: name(f.by) }) : t('still standing')}
                  {!c.bot && harm[c.slot] > 0 && `, ${t('hit friends, starts colder')}`}
                </span>
                {!c.bot && won(c.id) > 0 && <small>{t(won(c.id) === 1 ? '{n} night won' : '{n} nights won', { n: won(c.id) })}</small>}
              </li>
            )
          })}
        </ul>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Another night')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Another place')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to go on…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
