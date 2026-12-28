import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DAY_MS, dayName, FIRST_DAY_MS, BOTS, goalFor, MIN, NIGHTS, REGULAR_EURO, stoolsFor } from '../../game/boazn/game'
import { CREDIT, GEARS, LURE, MAX_PACKS, OCCASION, planCost, RENT, SHOP, TRICK } from '../../game/boazn/day'
import { person, REGULARS } from '../../game/boazn/people'
import { GEAR, GOODS, LURES, TRICKS, type Bar, type BzIntent, type BzView, type Glimpse, type RunView } from '../../game/boazn/types'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { Choice, isHost, nameOf, PartyLobby, Timer } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import { isMuted, onMuted, play, setMuted, wake } from '../kuchlchaos/sound'
import type { GameRoomProps } from '../Room'
import { ItemIcon, Sign, Stube, type Tab, TABS, Tally } from './art'
import { Face } from './faces'
import { NightView } from './NightView'
import { Rules } from './rules'
import './boazn.css'

type Send = (i: BzIntent) => void

/** The enamel-sign script; the page works without it. */
function useFont() {
  useEffect(() => {
    if (document.getElementById('bz-font')) return
    const l = document.createElement('link')
    l.id = 'bz-font'
    l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Oleo+Script:wght@400;700&display=swap'
    document.head.append(l)
  }, [])
}

export default function BzRoom(props: GameRoomProps) {
  useFont()
  useEffect(() => {
    addEventListener('pointerdown', wake)
    return () => removeEventListener('pointerdown', wake)
  }, [])
  return (
    <PartyRoom<BzView, BzIntent>
      {...props}
      game="boazn"
      className={(v) => `bz-room bz-is-${v?.run?.phase ?? 'lobby'}`}
      backdrop={(v) => !v?.run && <Stube />}
      where={(v) => v.run && t(dayName(v.run))}
      art={<div className="bz-wait"><Face who="sepp" mood={40} /></div>}
      rules={<Rules />}
    >
      {({ view, now, send }) => {
        const r = view.run
        if (!r) return <Lobby view={view} send={send} />
        if (r.phase === 'final') return <FinalView view={view} run={r} send={send} />
        if (r.phase === 'day') return r.bar ? <DayView key={r.day} view={view} run={r} bar={r.bar} now={now} send={send} /> : <Watching view={view} run={r} />
        return r.bar?.night ? <NightView key={r.day} view={view} run={r} bar={r.bar} night={r.bar.night} now={now} send={send} /> : <Watching view={view} run={r} />
      }}
    </PartyRoom>
  )
}

export function SoundSwitch() {
  const muted = useSyncExternalStore(onMuted, isMuted)
  return (
    <button className="bz-sound" aria-pressed={!muted} onClick={() => (setMuted(!muted), wake())}>
      {t(muted ? 'Sound off' : 'Sound on')}
    </button>
  )
}

function Lobby({ view, send }: { view: BzView; send: Send }) {
  const host = isHost(view), s = view.settings, n = view.players.filter((p) => p.connected).length
  const set = (settings: Partial<BzView['settings']>) => send({ type: 'settings', settings })
  return (
    <PartyLobby view={view} min={MIN} start={t('Unlock the door')} send={send as Parameters<typeof PartyLobby>[0]['send']}>
      <Choice label={t('Who runs what?')} value={s.mode} options={[['rivals', t('A bar each')], ['crew', t('One bar together')]]} disabled={!host} onPick={(mode) => set({ mode })} />
      <p className="bz-hint">
        {s.mode === 'rivals'
          ? t('Everybody has a Boazn in the same street, and you fight over the same twelve regulars.')
          : t('You all stand behind one bar with {n} stools. The landlord wants to sell to the Sprizz Lounge next door, unless the place is worth {goal} € on Sunday.', { n: stoolsFor('crew', n), goal: goalFor(s.nights, stoolsFor('crew', n)) })}
      </p>
      <Choice label={t('How long?')} value={s.nights} options={NIGHTS.map((k) => [k, t(k === 3 ? 'Weekend' : k === 5 ? 'Five nights' : 'Whole week')] as const)} disabled={!host} onPick={(nights) => set({ nights })} />
      {s.mode === 'rivals' && <Choice label={t('Landlords played by the computer')} value={s.bots} options={BOTS.map((k) => [k, k ? String(k) : t('None')] as const)} disabled={!host} onPick={(bots) => set({ bots })} />}
      <p className="bz-hint">{s.mode === 'rivals' && n === 1 && !s.bots && `${t('On your own you get one rival.')} `}{t('About {n} minutes.', { n: Math.round(s.nights * 2.7) })}</p>
      <SoundSwitch />
    </PartyLobby>
  )
}

function DayView({ view, run, bar, now, send }: { view: BzView; run: RunView; bar: Bar; now: number; send: Send }) {
  const p = bar.plan, cost = planCost(p), left = bar.money - cost - RENT, funds = Math.max(0, bar.money + CREDIT)
  const can = (extra: number) => cost + extra <= funds
  const ready = p.ready.includes(view.me), others = run.street.filter((b) => b.id !== bar.id)
  const [target, setTarget] = useState(others[0]?.id ?? 0)
  const waiting = run.street.filter((b) => b.crew.length && !b.ready).flatMap((b) => b.crew).filter((id) => id !== view.me && view.players.some((x) => x.id === id && x.connected))
  const last = bar.last
  const [tab, setTab] = useState<Tab>('shelf')
  const packs = GOODS.reduce((a, g) => a + p.buy[g], 0)
  const done: Record<Tab, string | null> = {
    shelf: packs ? `+${packs}` : null, board: p.lure === 'none' ? null : '✓', gear: p.gear ? '✓' : null, tricks: p.trick ? '✓' : null, people: null,
  }
  return (
    <>
      <div className="content bz-day">
        <header className="bz-head">
          <div>
            <h2>{bar.name}</h2>
            <p>{t(dayName(run))}, {run.day === run.nights ? t('the last night') : t('night {n} of {all}', { n: run.day, all: run.nights })}</p>
          </div>
          <Timer endsAt={run.endsAt} total={run.day === 1 ? FIRST_DAY_MS : DAY_MS} now={now} />
        </header>

        {last && (
          <section className="bz-mat bz-last">
            <details>
            <summary><h3>{last.closed === 'police' ? t('Last night the police came') : t('Last night you took {n} €', { n: last.taken + last.tips + last.back })}</h3></summary>
            <dl>
              <div><dt>{t('Bills')}</dt><dd>{last.taken} €</dd></div>
              <div><dt>{t('Tips')}</dt><dd>{last.tips} €</dd></div>
              {last.back > 0 && <div><dt>{t('Old Deckel')}</dt><dd>{last.back} €</dd></div>}
              {last.lost > 0 && <div className="bad"><dt>{t('Damage, fines, taxis')}</dt><dd>−{last.lost} €</dd></div>}
              {last.owed > 0 && <div><dt>{t('New on the Deckel')}</dt><dd>{last.owed} €</dd></div>}
              <div><dt>{t('Went home happy')}</dt><dd>{t('{n} of {all}', { n: last.happy, all: last.guests })}</dd></div>
            </dl>
            </details>
            {last.trick.map((x) => <p key={x} className="bad">{t(x)}</p>)}
          </section>
        )}

        <section>
          <h3>{t('Tonight it’s one of these')}</h3>
          <div className="bz-maybe">
            {run.maybe.map((o) => (
              <div key={o} className={bar.heard ? (bar.heard.occasion === o ? 'sure' : 'not') : ''}>
                <Sign name={o} />
                <b>{t(OCCASION[o].name)}</b>
                <span>{t(OCCASION[o].what)}</span>
              </div>
            ))}
          </div>
          {bar.heard && (
            <p className="bz-heard">
              <Face who={bar.heard.who} />
              <span>{t(bar.heard.who === 'rosi' ? '{name} says: “{what}. Believe me.”' : '{name} says: “{what}. I’m almost sure.”', { name: t(person(bar.heard.who).name), what: t(OCCASION[bar.heard.occasion].name) })}</span>
            </p>
          )}
        </section>

        <div className="bz-tabs" role="tablist">
          {TABS.map(([id, text]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              {t(text)}{done[id] && <em>{done[id]}</em>}
            </button>
          ))}
        </div>

        {tab === 'shelf' && <section>
          <p className="bz-hint">{t('What do you need for tonight? Leberkas won’t keep: half of it is dry by tomorrow.')}</p>
          <ul className="bz-shop">
            {GOODS.map((g) => {
              const s = SHOP[g], n = p.buy[g]
              return (
                <li key={g}>
                  <ItemIcon item={g} />
                  <span><b>{t(s.name)}</b><small>{t('{left} left · {n} for {cost} €', { left: `${bar.stock[g]}${n ? ` + ${n * s.n}` : ''}`, n: s.n, cost: s.cost })}</small></span>
                  <button aria-label={t('One {pack} of {name} less', { pack: t(s.pack), name: t(s.name) })} disabled={!n} onClick={() => send({ type: 'buy', good: g, n: n - 1 })}>−</button>
                  <output>{n}</output>
                  <button aria-label={t('One {pack} of {name} more', { pack: t(s.pack), name: t(s.name) })} disabled={n >= MAX_PACKS || !can(s.cost)} onClick={() => send({ type: 'buy', good: g, n: n + 1 })}>+</button>
                </li>
              )
            })}
          </ul>
        </section>}

        {tab === 'board' && <section>
          <p className="bz-hint">{t('What do you write on the board outside? It decides who comes.')}</p>
          <div className="bz-cards" role="radiogroup" aria-label={t('The board outside')}>
            {LURES.map((l) => (
              <Card key={l} on={p.lure === l} name={t(LURE[l].name)} what={t(LURE[l].what)} cost={LURE[l].cost} sign={<Sign name={l} />} disabled={p.lure !== l && !can(LURE[l].cost - LURE[p.lure].cost)} onClick={() => send({ type: 'lure', lure: l })} />
            ))}
          </div>
        </section>}

        {tab === 'gear' && <section>
          <p className="bz-hint">{t('Something that stays. One thing a day.')}</p>
          <div className="bz-cards">
            {GEAR.map((g) =>
              bar.gear.includes(g) ? (
                <Card key={g} owned name={t(GEARS[g].name)} what={t(GEARS[g].what)} sign={<Sign name={g} />} />
              ) : (
                <Card key={g} on={p.gear === g} name={t(GEARS[g].name)} what={t(GEARS[g].what)} cost={GEARS[g].cost} sign={<Sign name={g} />} disabled={p.gear !== g && !can(GEARS[g].cost - (p.gear ? GEARS[p.gear].cost : 0))} onClick={() => send({ type: 'gear', gear: p.gear === g ? null : g })} />
              ),
            )}
          </div>
        </section>}

        {tab === 'tricks' && <section>
          <p className="bz-hint">{t('A little unkindness. They will notice, but not who it was.')}</p>
          {others.length > 1 && (
            <div className="bz-targets" role="radiogroup" aria-label={t('Against whom')}>
              {others.map((b) => (
                <button key={b.id} role="radio" aria-checked={target === b.id} className={target === b.id ? 'on' : ''} onClick={() => (setTarget(b.id), p.trick && send({ type: 'trick', trick: p.trick.kind, target: b.id }))}>
                  {b.name}
                </button>
              ))}
            </div>
          )}
          <div className="bz-cards">
            {TRICKS.map((k) => (
              <Card key={k} on={p.trick?.kind === k} name={t(TRICK[k].name)} what={t(TRICK[k].what)} cost={TRICK[k].cost} sign={<Sign name={k} />} disabled={p.trick?.kind !== k && !can(TRICK[k].cost - (p.trick ? TRICK[p.trick.kind].cost : 0))} onClick={() => send({ type: 'trick', trick: p.trick?.kind === k ? null : k, target })} />
            ))}
          </div>
        </section>}

        {tab === 'people' && <section>
          <p className="bz-hint">{t('How much they like it at your place. Whoever likes it best here on Sunday, and more than halfway, counts as yours.')}</p>
          <ul className="bz-loyal">
            {[...REGULARS].sort((a, b) => bar.loyal[b.id] - bar.loyal[a.id]).map((x) => (
              <li key={x.id} title={t(x.quirk)}>
                <Face who={x.id} mood={bar.loyal[x.id]} />
                <b>{t(x.name)}</b>
                <i><i style={{ width: `${bar.loyal[x.id]}%` }} /></i>
                {bar.debts[x.id] ? <small>{t('owes {n} €', { n: bar.debts[x.id] })}</small> : null}
              </li>
            ))}
          </ul>
        </section>}
        {tab === 'people' && <Street view={view} run={run} />}
      </div>
      <div className="actions bz-pay">
        <p>
          {rich('In the till <b>{money} €</b>, after this and the rent <left>{rest} €</left>', { money: bar.money, rest: left, left: (x) => <b className={left < 0 ? 'bad' : ''}>{x}</b> })}
        </p>
        <button className="btn primary" onClick={() => send({ type: 'ready', on: !ready })}>
          {!ready ? t('Open the door') : !waiting.length ? t('Opening…') : waiting.length === 1 ? t('Waiting for {name}. Change something?', { name: nameOf(view, waiting[0]) }) : t('Waiting for {n} others. Change something?', { n: waiting.length })}
        </button>
      </div>
    </>
  )
}

function Card({ name, what, cost, on, owned, disabled, sign, onClick }: { name: string; what: string; cost?: number; on?: boolean; owned?: boolean; disabled?: boolean; sign: React.ReactNode; onClick?: () => void }) {
  return (
    <button className={`bz-card ${on ? 'on' : ''} ${owned ? 'owned' : ''}`} aria-pressed={!!on} disabled={disabled || owned} onClick={onClick}>
      {sign}
      <b>{name}</b>
      <em>{owned ? t('yours') : cost ? `${cost} €` : t('free')}</em>
      <span>{what}</span>
    </button>
  )
}

export function Street({ view, run }: { view: BzView; run: RunView }) {
  const rows = [...run.street].sort((a, b) => b.money - a.money)
  return (
    <section>
      <h3>{t('The street')}</h3>
      <ul className="bz-street">
        {rows.map((b) => (
          <li key={b.id} className={b.id === run.bar?.id ? 'mine' : ''}>
            <span><b>{b.name}</b><small>{who(view, b)}{b.open ? `, ${b.open.closed ? t(b.open.closed === 'police' ? 'closed by the police' : 'closed') : t('{n} inside', { n: b.open.guests })}` : ''}</small></span>
            <span className="faces">{b.regulars.map((x) => <Face key={x} who={x} />)}</span>
            <strong>{b.money} €</strong>
          </li>
        ))}
      </ul>
    </section>
  )
}
const who = (view: BzView, b: Pick<Glimpse, 'crew'>) => (b.crew.length ? b.crew.map((id) => nameOf(view, id)).join(', ') : t('computer'))

function Watching({ view, run }: { view: BzView; run: RunView }) {
  return (
    <div className="content">
      <h2>{t(run.phase === 'day' ? 'The street is asleep' : 'Lights are on')}</h2>
      <p className="bz-hint">{t('You came in the middle of the week. You’re in for the next one.')}</p>
      <Street view={view} run={run} />
    </div>
  )
}

function FinalView({ view, run, send }: { view: BzView; run: RunView; send: Send }) {
  const f = run.final!, settled = useSettled(), mine = f.rows.find((x) => x.bar === run.bar?.id)
  const bar = (id: number) => run.street.find((b) => b.id === id)!
  const good = f.goal !== null ? (mine ?? f.rows[0]).worth >= f.goal : f.rows[0].bar === run.bar?.id
  const played = useRef(false)
  useEffect(() => {
    if (!played.current) play(good ? 'won' : 'lost')
    played.current = true
  }, [good])
  const rows = f.goal !== null ? f.rows.filter((x) => bar(x.bar).crew.length) : f.rows
  return (
    <>
      <div className="content bz-final">
        <h2>{f.goal !== null ? t(good ? 'The Boazn stays!' : 'It’s going to be a lounge') : t('{name} is the place to be', { name: bar(f.rows[0].bar).name })}</h2>
        {f.goal !== null && (
          <p className="bz-hint">{t(good ? 'Worth {n} €, and the landlord only wanted {goal}. He takes his usual stool.' : 'The landlord wanted {goal} €. {n} wasn’t enough. Sepp is learning to say Aperol.', { n: rows[0].worth, goal: f.goal })}</p>
        )}
        <ol className="bz-mats">
          {rows.map((x, i) => (
            <li key={x.bar} className={`bz-mat ${x.bar === run.bar?.id ? 'mine' : ''}`}>
              <header>
                <span><b>{f.goal === null && `${i + 1}. `}{bar(x.bar).name}</b><small>{who(view, bar(x.bar))}</small></span>
                <strong>{x.worth} €</strong>
              </header>
              <p className="sum">{t('{n} € in the till', { n: x.money })}{x.debts > 0 && `, ${t('{n} € for open Deckel', { n: Math.floor(x.debts / 2) })}`}{x.regulars.length > 0 && `, ${t('{n} € for regulars', { n: x.regulars.length * REGULAR_EURO })}`}</p>
              <div className="foot"><span className="faces">{x.regulars.map((w) => <Face key={w} who={w} mood={90} pegel={45} />)}</span><Tally n={Math.min(25, Math.max(0, Math.round(x.worth / 50)))} /></div>
            </li>
          ))}
        </ol>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Another week')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
