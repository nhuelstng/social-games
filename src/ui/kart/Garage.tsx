import { useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { BOTH_WAYS, DRIVERS, homeOf, ITEMS, TEAMS, driver, VEHICLES, vehicle, type Stats } from '../../game/kart/catalog'
import { LAPS, localsFor, MAX_TEAM, missing, teamOf } from '../../game/kart/kart'
import { type BotLevel, type KartIntent, type KartView, ownerOf, seatId, type Team } from '../../game/kart/types'
import { Share } from '../Lobby'
import { sound } from './audio'
import { buildKart } from './models'
import { LEVELS, type MapId, MAPS, trackOf } from '../../game/kart/maps'
import type { Level } from '../../game/kart/track'
import { LOOKS } from './maps'
import { loadFont } from './kit'
import { outline } from './outline'
import { Pic, picsBusy } from './Pic'
import { Stage } from './scene'
import { worldOf } from './world'
import { type Binding, type Bindings, padIndex, pads } from './hands'
import { isReady, Ready, ReadyCount } from './Ready'
import { Seats, seatsOf } from './Seats'
import { TeamMark } from './Side'

export const BOTS: [BotLevel, string][] = [['easy', 'Gmiatlich'], ['normal', 'Normal'], ['wild', 'Wuid'], ['off', 'Nobody']]
/** Where in the field an item turns up most, see `homeOf`. */
export const WHERE = ['Mostly at the front', 'Mostly in midfield', 'Mostly at the back']
export const BARS: [label: string, key: keyof Stats, lo: number, hi: number][] = [
  ['Top speed', 'top', 26.2, 28.4],
  ['Acceleration', 'accel', 0.6, 1.8],
  ['Handling', 'turn', 1.15, 1.62],
  ['Weight', 'weight', 0.4, 1.7],
  ['Drift', 'drift', 0.75, 1.3],
]

export function Garage({ view, send, bindings, onBind }: { view: KartView; send: (i: KartIntent) => void; bindings: Bindings; onBind: (n: number, b: Binding | null) => void }) {
  const isHost = view.me === view.hostId
  // On a shared screen the garage shows one driver at a time.
  const [wanted, setSeat] = useState(0)
  const seats = seatsOf(view), seat = seats.includes(wanted) ? wanted : 0, id = seatId(view.me, seat)
  const mine = view.picks[id]
  usePadPicks(view, send, seats, bindings, setSeat)
  // A room saved before there was a choice has no map yet.
  const map = trackOf(view.settings.map).def.id as MapId
  useWorldAhead(map)
  const host = view.players.find((p) => p.id === view.hostId)
  if (!mine) return null
  const d = driver(mine.driver), v = vehicle(mine.vehicle)
  const locals = localsFor(view), bots = locals[0] + locals[1], lacks = missing(view)
  const teams = !!view.settings.teams, full = (x: Team) => view.players.filter((p) => p.id !== id && teamOf(view, p.id) === x).length >= MAX_TEAM

  return (
    <div className="kt-garage">
      <section className="kt-stage">
        <Turntable driver={mine.driver} vehicle={mine.vehicle} />
        <div className="kt-who">
          <h2>{t(d.name)}</h2>
          <p>{t(d.note)}</p>
        </div>
        <div className="kt-ride">
          <h3>{t(v.name)}</h3>
          <p>{t(v.note)}</p>
          <dl className="kt-bars">
            {BARS.map(([label, key, lo, hi]) => (
              <div key={key}>
                <dt>{t(label)}</dt>
                <dd style={{ '--v': `${Math.round(((v.stats[key] - lo) / (hi - lo)) * 100)}%` } as React.CSSProperties} />
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="kt-picks">
        <Seats view={view} send={send} seat={seat} onSeat={setSeat} bindings={bindings} onBind={onBind} />
        <h3 className="o3">{seats.length > 1 ? t('Who does {name} drive as?', { name: view.players.find((p) => p.id === id)?.name ?? '' }) : t('Who drives?')}</h3>
        <div className="kt-grid o4" role="radiogroup" aria-label={t('Driver')}>
          {DRIVERS.map((x) => {
            const by = view.players.find((p) => view.picks[p.id]?.driver === x.id && p.id !== id)
            return (
              <button
                key={x.id}
                role="radio"
                aria-checked={mine.driver === x.id}
                disabled={!!by}
                className="kt-pick"
                onClick={() => {
                  sound.unlock()
                  sound.voice(x.id, 0.8)
                  send({ type: 'pick', seat, pick: { driver: x.id } })
                }}
              >
                <Pic of={`face:${x.id}`} />
                <span>{by ? by.name : t(x.name)}</span>
              </button>
            )
          })}
        </div>
        <h3 className="o5">{t('In what?')}</h3>
        <div className="kt-grid o6" role="radiogroup" aria-label={t('Vehicle')}>
          {VEHICLES.map((x) => (
            <button
              key={x.id}
              role="radio"
              aria-checked={mine.vehicle === x.id}
              className="kt-pick ride"
              onClick={() => {
                sound.unlock()
                sound.bump()
                send({ type: 'pick', seat, pick: { vehicle: x.id } })
              }}
            >
              <Pic of={`ride:${mine.driver}:${x.id}`} />
              <span>{t(x.name)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="kt-room">
        <div className="kt-invite">
          <div>
            <p className="kt-label">{t('Friends join with this code')}</p>
            <div className="kt-code" aria-label={t('Room code {code}', { code: view.code.split('').join(' ') })}>
              {view.code}
            </div>
          </div>
          <Share code={view.code} game="kart" />
        </div>
        {teams && (
          <div className="kt-choice kt-sides">
            <span className="kt-label">{seats.length > 1 ? t('{name} drives for', { name: view.players.find((p) => p.id === id)?.name ?? '' }) : t('You drive for')}</span>
            <div role="radiogroup" aria-label={t('Side')}>
              {([0, 1] as const).map((x) => (
                <button key={x} role="radio" aria-checked={teamOf(view, id) === x} disabled={full(x)} style={{ '--c': TEAMS[x].color } as React.CSSProperties} onClick={() => send({ type: 'team', team: x, target: id })}>
                  {t(TEAMS[x].name)}
                </button>
              ))}
            </div>
          </div>
        )}
        <ul className="kt-players">
          {view.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'offline'}>
              {teams && (isHost ? <SwapSide view={view} id={p.id} name={p.name} send={send} /> : <TeamMark of={teamOf(view, p.id)} />)}
              {view.picks[p.id] && <Pic of={`face:${view.picks[p.id].driver}`} />}
              <span className="kt-name">
                {p.name}
                {p.id === view.me ? ` (${t('you')})` : ownerOf(p.id) !== p.id && <small> {t('with {name}', { name: view.players.find((q) => q.id === ownerOf(p.id))?.name ?? '' })}</small>}
              </span>
              {p.connected && p.id !== view.hostId && ownerOf(p.id) !== view.hostId && isReady(view, p.id) && <span className="kt-ready">✓ {t('ready')}</span>}
              <span className="kt-meta">{!p.connected ? t('offline') : view.racesRun ? t('{n} points', { n: view.scores[p.id] ?? 0 }) : p.id === view.hostId ? t('host') : ''}</span>
              {isHost && ownerOf(p.id) !== view.me && (
                <button className="kt-kick" aria-label={t('Remove {name}', { name: p.name })} onClick={() => send({ type: 'kick', target: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        {bots > 0 && (
          <p className="kt-label">
            {t(bots === 1 ? '{n} local fills the last place on the grid.' : '{n} locals fill the other places on the grid.', { n: bots })}
          </p>
        )}

        <div className="kt-maps" role="radiogroup" aria-label={t('Course')}>
          <span className="kt-label">{t('Where to?')}</span>
          {LEVELS.map((l) => (
            <div key={l.id} className="kt-level" role="group" aria-labelledby={`kt-level-${l.id}`}>
              <p id={`kt-level-${l.id}`}>
                <LevelMark of={l.id} />
                <b>{t(l.name)}</b>
                <small>{t(l.note)}</small>
              </p>
              {MAPS.filter((m) => m.level === l.id).map((m) => {
                const o = outline(trackOf(m.id))
                return (
                  <button key={m.id} role="radio" aria-checked={map === m.id} disabled={!isHost} onClick={() => send({ type: 'settings', settings: { map: m.id } })}>
                    <svg viewBox="0 0 200 200" style={{ background: `linear-gradient(${LOOKS[m.id].sky.map(([, c]) => c).join()})` }} aria-hidden>
                      <path d={o.path} style={{ strokeWidth: 13 * o.thick }} />
                      <path className="finish" d={o.finish} />
                    </svg>
                    <LevelMark of={l.id} />
                    <b>{m.name}</b>
                    <small>{t(m.note)}</small>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <Choice label={t('Laps')} value={view.settings.laps} options={LAPS.map((n) => [n, String(n)])} on={(laps) => send({ type: 'settings', settings: { laps } })} editable={isHost} />
        <Choice label={t('Locals on the road')} value={view.settings.bots} options={BOTS.map(([v, text]) => [v, t(text)])} on={(b) => send({ type: 'settings', settings: { bots: b } })} editable={isHost} />

        <Choice label={t('Who against whom?')} value={teams ? 'teams' : 'solo'} options={[['solo', t('Everyone alone')], ['teams', t('Two teams')]]} on={(x) => send({ type: 'settings', settings: { teams: x === 'teams' } })} editable={isHost} />
        {teams && <p className="kt-label">{t('Everybody’s points count for their side. Items don’t hit your own people. Locals make both sides equal.')}</p>}

        <details className="kt-items">
          <summary>{t('What’s in the boxes')}</summary>
          <p>{t('The further back you are, the more a box will help you.')}</p>
          <p>
            <span className="kt-ways" aria-hidden /> {t('These also go the other way: swipe the item button down, or hold the brake while you throw.')}
          </p>
          {WHERE.map((where, n) => (
            <div key={where}>
              <h3>{t(where)}</h3>
              <ul>
                {ITEMS.filter((x) => homeOf(x.id) === n).map((x) => (
                  <li key={x.id}>
                    <Pic of={`item:${x.id}`} />
                    <p>
                      <b>{t(x.name)}</b>
                      {BOTH_WAYS.has(x.id) && <span className="kt-ways" role="img" aria-label={t('goes both ways')} />} {t(x.note)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p>{t('Pick up flowers for your wreath. Each one makes you a touch faster, a full wreath of ten is worth a bonus point. You lose three when you’re hit, two when you go over the edge.')}</p>
          <p>{t('Stay close behind someone for a good second and their slipstream pulls you along. It lasts just long enough to get past.')}</p>
        </details>
      </section>

      <div className="kt-actions">
        {isHost && <ReadyCount view={view} />}
        {isHost ? (
          <button className="kt-btn go" disabled={!!lacks} onClick={() => (sound.unlock(), send({ type: 'start' }))}>
            {t(lacks === 'rival' ? 'Invite someone or let locals drive' : lacks ? 'Each side needs somebody' : view.racesRun ? 'Start the next race' : 'Start the race')}
          </button>
        ) : (
          <>
            <p className="kt-hostnote">{t('Waiting for {name} to start…', { name: host?.name ?? t('the host') })}</p>
            <Ready view={view} send={send} />
          </>
        )}
      </div>
    </div>
  )
}

/** The host can move anybody to the other side. */
function SwapSide({ view, id, name, send }: { view: KartView; id: string; name: string; send: (i: KartIntent) => void }) {
  const now = teamOf(view, id), other: Team = now ? 0 : 1
  return (
    <button className="kt-swap" aria-label={t('Move {name} to {team}', { name, team: t(TEAMS[other].name) })} onClick={() => send({ type: 'team', team: other, target: id })}>
      <TeamMark of={now} />
    </button>
  )
}

/** Builds the scenery bit by bit while people choose, so the race starts without a pause. */
function useWorldAhead(map: MapId) {
  useEffect(() => {
    const gfx = new URLSearchParams(location.search).get('gfx')
    if (gfx === 'off') return
    let t: ReturnType<typeof setTimeout>, on = true
    const go = () => {
      if (picsBusy()) t = setTimeout(go, 200)
      else if (on && worldOf(trackOf(map), LOOKS[map], gfx === 'low' ? 0 : 1).step()) t = setTimeout(go, 60)
    }
    // Signs are painted in the web font.
    void loadFont().then(() => on && (t = setTimeout(go, 500)))
    return () => ((on = false), clearTimeout(t))
  }, [map])
}

/** With a gamepad in hand: left and right change the driver, up and down the vehicle. */
function usePadPicks(view: KartView, send: (i: KartIntent) => void, seats: number[], bindings: Bindings, onSeat: (n: number) => void) {
  const now = useRef({ view, send, seats, bindings, onSeat })
  now.current = { view, send, seats, bindings, onSeat }
  useEffect(() => {
    const held = new Map<number, string>()
    const t = setInterval(() => {
      if (document.querySelector('.kt-veil')) return
      const { view, send, seats, bindings, onSeat } = now.current
      const claimed = seats.map((n) => padIndex(bindings[n]))
      for (const p of pads()) {
        const b = (i: number) => p.buttons[i]?.pressed, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0
        const dir = b(14) || x < -0.6 ? 'l' : b(15) || x > 0.6 ? 'r' : b(12) || y < -0.6 ? 'u' : b(13) || y > 0.6 ? 'd' : ''
        if (dir === (held.get(p.index) ?? '')) continue
        held.set(p.index, dir)
        const at = claimed.indexOf(p.index), seat = at >= 0 ? seats[at] : bindings[0] === 'auto' ? 0 : -1
        const pick = view.picks[seatId(view.me, seat)]
        if (!dir || seat < 0 || !pick) continue
        onSeat(seat)
        const step = dir === 'r' || dir === 'd' ? 1 : -1
        if (dir === 'u' || dir === 'd') {
          const i = VEHICLES.findIndex((v) => v.id === pick.vehicle)
          send({ type: 'pick', seat, pick: { vehicle: VEHICLES[(i + step + VEHICLES.length) % VEHICLES.length].id } })
          sound.bump()
        } else {
          const taken = new Set(view.players.filter((q) => q.id !== seatId(view.me, seat)).map((q) => view.picks[q.id]?.driver))
          const n = DRIVERS.length
          let i = DRIVERS.findIndex((d) => d.id === pick.driver)
          do i = (i + step + n) % n
          while (taken.has(DRIVERS[i].id))
          send({ type: 'pick', seat, pick: { driver: DRIVERS[i].id } })
          sound.voice(DRIVERS[i].id, 0.8)
        }
      }
    }, 50)
    return () => clearInterval(t)
  }, [])
}

function Choice<T extends string | number>({ label, value, options, on, editable }: { label: string; value: T; options: [T, string][]; on: (v: T) => void; editable: boolean }) {
  return (
    <div className="kt-choice">
      <span className="kt-label">{label}</span>
      <div role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} role="radio" aria-checked={v === value} disabled={!editable} onClick={() => on(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function Turntable({ driver, vehicle }: Pick<KartView['picks'][string], 'driver' | 'vehicle'>) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const yaw = useRef(0.6)
  useEffect(() => {
    const c = document.createElement('canvas')
    c.ariaLabel = t('Your kart. Drag to turn it.')
    box.current!.append(c)
    let raf = 0, before = 0, grab: number | null = null, idle = !matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      stage.current = new Stage(c)
    } catch {
      return () => c.remove()
    }
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - before) / 1000)
      if (t - before < 24) return
      before = t
      if (idle && grab === null) yaw.current += dt * 0.5
      stage.current?.draw(c.clientWidth, c.clientHeight, yaw.current, 'kart')
    }
    raf = requestAnimationFrame(loop)
    const down = (e: PointerEvent) => (c.setPointerCapture(e.pointerId), (grab = e.clientX))
    const move = (e: PointerEvent) => grab !== null && ((yaw.current += (e.clientX - grab) * 0.012), (grab = e.clientX))
    const up = () => (grab = null)
    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(raf)
      stage.current?.dispose()
      stage.current = null
      c.remove()
    }
  }, [])
  useEffect(() => {
    void stage.current?.showSoon(buildKart(driver, vehicle, 1).root)
  }, [driver, vehicle])
  return <div ref={box} className="kt-turntable" />
}

/** As on a piste: blue circle, red square, black diamond. */
function LevelMark({ of }: { of: Level }) {
  return (
    <svg className={`kt-mark ${of}`} viewBox="0 0 20 20" aria-hidden>
      {of === 'simple' ? <circle cx="10" cy="10" r="8" /> : of === 'medium' ? <rect x="3" y="3" width="14" height="14" rx="1.5" /> : <path d="M10 0.8 19.2 10 10 19.2 0.8 10z" />}
    </svg>
  )
}
