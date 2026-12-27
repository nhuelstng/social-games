import { useEffect, useState } from 'react'
import { bestKey, heartsFor, HELPERS, MAX, MIN, MINUTES, takings } from '../../game/wiesn/game'
import { TENTS } from '../../game/wiesn/tents'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import type { Crew, Crowd, Deeds, Run, WzIntent, WzView } from '../../game/wiesn/types'
import { sound } from '../kart/audio'
import { Volume } from '../kart/Volume'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Heart, Icon, Plan, TentFront } from './art'
import { lookOf } from './people'
import { ShiftView } from './ShiftView'
import { Rules } from './rules'
import './wiesn.css'

export const CROWDS: [Crowd, string][] = [['gentle', 'Tuesday lunch'], ['regular', 'Friday night'], ['wild', 'Italian weekend']]

export default function WzRoom(props: GameRoomProps) {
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
  const phase = (props.snap.view as WzView | null)?.run?.phase
  useEffect(() => {
    if (phase !== 'shift') setMenu(false)
  }, [phase])
  return (
    <PartyRoom<WzView, WzIntent>
      {...props}
      game="wiesn"
      className={(v) => `wz-room wz-in-${v?.run?.phase ?? 'lobby'}`}
      backdrop={(v) => v?.run?.phase !== 'shift' && <TentFront />}
      where={(v) => v.run && t('shift {n}', { n: v.run.n })}
      art={<Heart className="big" />}
      rules={<Rules />}
    >
      {({ view, send }) => {
        const { run } = view
        if (!run) return <Lobby view={view} send={send} />
        if (run.phase === 'report') return <ReportCard key={run.n} view={view} run={run} send={send} />
        return (
          <>
            <ShiftView session={props.session} view={view} run={run} status={props.snap.status} onMenu={() => setMenu(true)} />
            {menu && <ShiftMenu {...props} host={isHost(view)} send={send} onClose={() => setMenu(false)} />}
          </>
        )
      }}
    </PartyRoom>
  )
}

function ShiftMenu({ code, host, send, onClose, onLeave }: GameRoomProps & { host: boolean; send: (i: WzIntent) => void; onClose: () => void }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet wz-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Room {code}', { code })}</h3>
        <button className="btn primary" onClick={onClose}>
          {t('Back to work')}
        </button>
        {host && (
          <button className="btn" onClick={() => (onClose(), send({ type: 'skip' }))}>
            {t('Close the tent and count')}
          </button>
        )}
        <details>
          <summary>{t('How to play')}</summary>
          <Rules />
        </details>
        <Volume />
        <button className="btn ghost" onClick={onLeave}>
          {t(host ? 'Close the room for everyone' : 'Leave the room')}
        </button>
        {!host && <p>{t('The tent carries on without you. Come back with the same code.')}</p>}
      </div>
    </div>
  )
}

function Lobby({ view, send }: { view: WzView; send: (i: WzIntent) => void }) {
  const host = isHost(view), s = view.settings, online = view.players.filter((p) => p.connected).length
  const set = (settings: Partial<WzView['settings']>) => send({ type: 'settings', settings })
  const best = view.best[`${s.tent}/${s.crowd}/${s.minutes}`]
  return (
    <PartyLobby view={view} min={MIN} start={t('Open the tent')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <p className="label">{t('Tent')}</p>
      <div className="wz-tents" role="radiogroup" aria-label={t('Tent')}>
        {TENTS.map((def) => (
          <button key={def.id} role="radio" aria-checked={def.id === s.tent} aria-label={t(def.name)} className={def.id === s.tent ? 'on' : ''} disabled={!host} onClick={() => set({ tent: def.id })}>
            <Plan def={def} />
            <b>{t(def.name)}</b>
          </button>
        ))}
      </div>
      <p className="wz-about">{t(TENTS.find((x) => x.id === s.tent)!.about)}</p>
      <Choice label={t('How busy is it?')} value={s.crowd} options={CROWDS.map(([c, name]) => [c, t(name)] as const)} disabled={!host} onPick={(crowd) => set({ crowd })} />
      <Choice label={t('Length of the shift')} value={s.minutes} options={MINUTES.map((m) => [m, t('{n} min', { n: m })] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <Choice label={t('Temps who help out')} value={s.helpers} options={HELPERS.map((n) => [n, n ? String(n) : t('None')] as const)} disabled={!host} onPick={(helpers) => set({ helpers })} />
      {online === 1 && s.helpers === 0 && <p className="wz-about">{t('On your own? One or two temps make it livelier. Up to {n} friends can join.', { n: MAX })}</p>}
      {best ? <p className="wz-about">{rich('Best takings in this tent today: <b>{n} €</b>', { n: best })}</p> : null}
      <Volume />
    </PartyLobby>
  )
}

/** Deed, title, and what somebody did for it. */
export const AWARDS: [keyof Deeds, string, string][] = [
  ['beer', 'Arms of steel', 'carried {n} Maß'],
  ['tips', 'Everybody’s darling', '{n} € in tips'],
  ['thrown', 'Bouncer', 'showed {n} the door'],
  ['food', 'Kitchen hero', 'served {n} plates'],
  ['spilled', 'Butterfingers', 'dropped {n}'],
]
/** Each title goes to whoever did it most; nobody gets a second while somebody has none. */
function awards(run: Run): { crew: Crew; title: string; what: string }[] {
  const { deeds } = run.report!, out: { crew: Crew; title: string; what: string }[] = []
  for (const [k, title, say] of AWARDS) {
    const best = [...run.crew].sort((a, b) => (deeds[b.slot]?.[k] ?? 0) - (deeds[a.slot]?.[k] ?? 0)).find((c) => (deeds[c.slot]?.[k] ?? 0) > 0 && !out.some((o) => o.crew === c))
    if (best) out.push({ crew: best, title, what: t(say, { n: deeds[best.slot][k] }) })
  }
  return out
}

export const HEADS = ['Do better, gell?', 'Not bad!', 'Sauber sog i!', 'Mei, seids ihr guad!']

function ReportCard({ view, run, send }: { view: WzView; run: Run; send: (i: WzIntent) => void }) {
  const r = run.report!, all = takings(r), won = heartsFor(all, run.goals), settled = useSettled()
  const record = view.best[bestKey(run, view.settings)] === all && all > 0
  useEffect(() => sound.finish(won ? 0 : 5), [])
  return (
    <>
      <div className="content center wz-report">
        <div className="wz-cookie">
          <svg viewBox="0 0 320 300" preserveAspectRatio="none" aria-hidden>
            <path d="M160 290C50 210 8 160 12 95 18 20 115 5 160 70 205 5 302 20 308 95c4 65-38 115-148 195z" fill="#7a3f1d" />
            <path d="M160 272C62 200 24 154 28 97 34 34 118 24 160 92 202 24 286 34 292 97c4 57-34 103-132 175z" fill="none" stroke="#fff8ec" strokeWidth="7" strokeDasharray="1 13" strokeLinecap="round" />
          </svg>
          <div>
            <h2>{t(HEADS[won])}</h2>
            <b className="wz-sum">{all} €</b>
          </div>
        </div>
        <p className="wz-hearts" aria-label={t('{n} of 3 hearts', { n: won })}>
          {run.goals.map((g, i) => (
            <span key={g} className={won > i ? 'won' : ''} style={{ animationDelay: `${0.4 + i * 0.35}s` }}>
              <Heart won={won > i} />
              {g} €
            </span>
          ))}
        </p>
        {record && view.shifts > 1 && <p className="wz-record">{t('Best takings in this tent today')}</p>}
        <dl className="wz-facts">
          <div><dt>{t('Sold')}</dt><dd>{r.sales} €</dd></div>
          <div><dt>{t('Tips')}</dt><dd>{r.tips} €</dd></div>
          <div><dt>{t('Orders served')}</dt><dd>{r.served}</dd></div>
          <div><dt>{t('Walked out')}</dt><dd>{r.angry}</dd></div>
          <div><dt>{t('Thrown out')}</dt><dd>{r.thrown}</dd></div>
          <div><dt>{t('Spilled')}</dt><dd>{r.spilled}</dd></div>
        </dl>
        <ul className="wz-awards">
          {awards(run).map(({ crew, title, what }) => (
            <li key={crew.slot}>
              <i style={{ background: lookOf(crew.look).color }}><Icon name={title === 'Butterfingers' ? 'empty' : title === 'Bouncer' ? 'whistle' : title === 'Kitchen hero' ? 'hendl' : title === 'Arms of steel' ? 'beer' : 'coin'} /></i>
              <b>{crew.name}{crew.id === view.me && ` (${t('you')})`}</b>
              <span>{t(title)}: {what}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              {t('Next shift')}
            </button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Another tent')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to go on…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
