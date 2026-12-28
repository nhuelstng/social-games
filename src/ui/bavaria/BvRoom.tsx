import { useEffect, useState } from 'react'
import { listOf, t } from '../../lang'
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
import { COLORS } from './stage'
import { sideName } from './names'
import { Rules } from './rules'
import './bavaria.css'

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy-going', normal: 'Ambitious', hard: 'Ruthless' }
export const MODE_NAMES: [Mode, string][] = [['solo', 'Everyone for themselves'], ['together', 'All against the computer'], ['pairs', 'Two against two']]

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
      where={(v) => v.run && t('battle {n}', { n: v.run.n })}
      art={<Arms of="oberbayern" className="big" />}
      rules={<Rules />}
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
    <PartyLobby view={view} min={1} start={t('To battle')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <p className="label">{t('Your people')}</p>
      <div className="bv-peoples" role="radiogroup" aria-label={t('Your people')}>
        {PEOPLE_IDS.map((id) => {
          const others = view.players.filter((q) => q.id !== view.me && view.picks[q.id] === id)
          return (
            <button key={id} role="radio" aria-checked={mine === id} className={mine === id ? 'on' : ''} onClick={() => send({ type: 'pick', people: id })}>
              <Arms of={id} />
              <b>{t(PEOPLES[id].name)}</b>
              {others.length > 0 && <small>{others.map((q) => q.name).join(', ')}</small>}
            </button>
          )
        })}
      </div>
      {p ? (
        <div className="bv-about" key={mine}>
          <p>{t(p.about)}</p>
          <ul>{p.perks.map((x) => <li key={x}>{t(x)}</li>)}</ul>
          <dl>
            <div><dt>{t(UNITS[p.special].name)}</dt><dd>{t(UNITS[p.special].about)}</dd></div>
            <div><dt>{t(UNITS[p.creature].name)}</dt><dd>{t(UNITS[p.creature].about)}</dd></div>
            <div><dt><PowerIcon of={p.power} />{t(POWERS[p.power].name)}</dt><dd>{t(POWERS[p.power].about)}</dd></div>
          </dl>
        </div>
      ) : (
        <p className="bv-hint">{t('No choice yet? Then you get whoever is left.')}</p>
      )}
      <Choice label={t('The land')} value={s.map} options={MAPS.map((m) => [m.id, t(m.name)] as const)} disabled={!host} onPick={(map) => set({ map })} />
      <p className="bv-hint">{t(MAPS.find((m) => m.id === s.map)!.about)}</p>
      <Choice label={t('Who against whom')} value={s.mode} options={MODE_NAMES.map(([m, name]) => [m, t(name)] as const)} disabled={!host} onPick={(mode) => set({ mode })} />
      <Choice label={t('Villages of the computer')} value={s.rivals} options={RIVALS.map((n) => [n, n ? String(n) : t('None')] as const)} disabled={!host} onPick={(rivals) => set({ rivals })} />
      {bots !== s.rivals && <p className="bv-hint">{bots > s.rivals ? t('It will be {n}, or somebody would have nobody to fight.', { n: bots }) : bots ? t('There is room for {n}.', { n: bots }) : t('There is room for none.')}</p>}
      <Choice label={t('They are')} value={s.level} options={LEVELS.map((l) => [l, t(LEVEL_NAMES[l])] as const)} disabled={!host} onPick={(level) => set({ level })} />
      <Choice label={t('Length')} value={s.minutes} options={MINUTES.map((m) => [m, m ? t('{n} min', { n: m }) : t('To the last square')] as const)} disabled={!host} onPick={(minutes) => set({ minutes })} />
      <Choice label={t('Pace')} value={s.brisk} options={[[false, t('Calm')], [true, t('Brisk')]] as const} disabled={!host} onPick={(brisk) => set({ brisk })} />
      <Volume />
    </PartyLobby>
  )
}

function Chronicle({ view, run, send }: { view: BvView; run: Battle; send: (i: BvIntent) => void }) {
  const o = run.outcome!, settled = useSettled(), won = run.sides.filter((x) => x.team === o.team), mine = run.sides.find((x) => x.id === view.me), me = mine && mine.team === o.team
  const rows = run.sides.map((x, i) => ({ ...x, did: o.tally[i], i })).sort((a, b) => +(b.team === o.team) - +(a.team === o.team) || b.did.score - a.did.score)
  useEffect(() => sound.finish(me || !mine ? 0 : 5), [])
  const names = listOf(won.map(sideName))
  const what = o.team === null ? t('The villages go home and never speak of it again')
    : t(o.how === 'last' ? '{names} won as the last village standing' : o.how === 'wonder' ? '{names} won by building a wonder' : o.how === 'time' ? '{names} won on points, when time was up' : '{names} won on points, when it was called off', { names })
  return (
    <>
      <div className="content bv-over">
        <h2>{t(o.team === null ? 'Nobody won' : me ? 'Victory!' : mine ? 'Defeat' : 'The battle is over')}</h2>
        <p className="bv-how">
          {o.seconds > 0 ? t('{what}, after {time}.', { what, time: formatClock(o.seconds * 1000) }) : `${what}.`}
        </p>
        <ol className="bv-rows">
          {rows.map((x) => (
            <li key={x.i} className={x.team === o.team ? 'won' : ''}>
              <Arms of={x.people} />
              <span className="bv-who">
                <b><i style={{ background: COLORS[x.i] }} />{sideName(x)}{x.id === view.me && ` (${t('you')})`}</b>
                <small>{t(PEOPLES[x.people].name)}, {t(AGES[Math.max(1, x.did.age) - 1].name)}</small>
              </span>
              <span className="bv-points">{x.did.score}</span>
              <dl>
                <div><dt>{t('Gathered')}</dt><dd>{x.did.gathered}</dd></div>
                <div><dt>{t('Raised')}</dt><dd>{x.did.raised}</dd></div>
                <div><dt>{t('Beaten')}</dt><dd>{x.did.beaten}</dd></div>
                <div><dt>{t('Lost')}</dt><dd>{x.did.lost}</dd></div>
                <div><dt>{t('Razed')}</dt><dd>{x.did.razed}</dd></div>
              </dl>
            </li>
          ))}
        </ol>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Fight again')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Change the rules')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to go on…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
