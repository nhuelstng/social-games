import { useEffect, useRef, useState } from 'react'
import { DRIVERS, ITEMS, driver, VEHICLES, vehicle, type Stats } from '../../game/kart/catalog'
import { LAPS, MAX_RACERS } from '../../game/kart/kart'
import { type BotLevel, type KartIntent, type KartView, ownerOf, seatId } from '../../game/kart/types'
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
import { Seats, seatsOf } from './Seats'

const BOTS: [BotLevel, string][] = [['easy', 'Gmiatlich'], ['normal', 'Normal'], ['wild', 'Wuid'], ['off', 'Nobody']]
const BARS: [label: string, key: keyof Stats, lo: number, hi: number][] = [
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
  const online = view.players.filter((p) => p.connected).length
  if (!mine) return null
  const d = driver(mine.driver), v = vehicle(mine.vehicle)
  const bots = view.settings.bots === 'off' ? 0 : MAX_RACERS - online
  const alone = online < 2 && !bots

  return (
    <div className="kt-garage">
      <section className="kt-stage">
        <Turntable driver={mine.driver} vehicle={mine.vehicle} />
        <div className="kt-who">
          <h2>{d.name}</h2>
          <p>{d.note}</p>
        </div>
        <div className="kt-ride">
          <h3>{v.name}</h3>
          <p>{v.note}</p>
          <dl className="kt-bars">
            {BARS.map(([label, key, lo, hi]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd style={{ '--v': `${Math.round(((v.stats[key] - lo) / (hi - lo)) * 100)}%` } as React.CSSProperties} />
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="kt-picks">
        <Seats view={view} send={send} seat={seat} onSeat={setSeat} bindings={bindings} onBind={onBind} />
        <h3 className="o3">{seats.length > 1 ? `Who does ${view.players.find((p) => p.id === id)?.name} drive as?` : 'Who drives?'}</h3>
        <div className="kt-grid o4" role="radiogroup" aria-label="Driver">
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
                <span>{by ? by.name : x.name}</span>
              </button>
            )
          })}
        </div>
        <h3 className="o5">In what?</h3>
        <div className="kt-grid o6" role="radiogroup" aria-label="Vehicle">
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
              <span>{x.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="kt-room">
        <div className="kt-invite">
          <div>
            <p className="kt-label">Friends join with this code</p>
            <div className="kt-code" aria-label={`Room code ${view.code.split('').join(' ')}`}>
              {view.code}
            </div>
          </div>
          <Share code={view.code} game="kart" />
        </div>
        <ul className="kt-players">
          {view.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'offline'}>
              {view.picks[p.id] && <Pic of={`face:${view.picks[p.id].driver}`} />}
              <span className="kt-name">
                {p.name}
                {p.id === view.me ? ' (you)' : ownerOf(p.id) !== p.id && <small> with {view.players.find((q) => q.id === ownerOf(p.id))?.name}</small>}
              </span>
              <span className="kt-meta">{!p.connected ? 'offline' : view.racesRun ? `${view.scores[p.id] ?? 0} points` : p.id === view.hostId ? 'host' : ''}</span>
              {isHost && ownerOf(p.id) !== view.me && (
                <button className="kt-kick" aria-label={`Remove ${p.name}`} onClick={() => send({ type: 'kick', target: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        {bots > 0 && (
          <p className="kt-label">
            {bots} {bots === 1 ? 'local fills the last place' : 'locals fill the other places'} on the grid.
          </p>
        )}

        <div className="kt-maps" role="radiogroup" aria-label="Course">
          <span className="kt-label">Where to?</span>
          {LEVELS.map((l) => (
            <div key={l.id} className="kt-level" role="group" aria-labelledby={`kt-level-${l.id}`}>
              <p id={`kt-level-${l.id}`}>
                <LevelMark of={l.id} />
                <b>{l.name}</b>
                <small>{l.note}</small>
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
                    <small>{m.note}</small>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <Choice label="Laps" value={view.settings.laps} options={LAPS.map((n) => [n, String(n)])} on={(laps) => send({ type: 'settings', settings: { laps } })} editable={isHost} />
        <Choice label="Locals on the road" value={view.settings.bots} options={BOTS} on={(b) => send({ type: 'settings', settings: { bots: b } })} editable={isHost} />

        <details className="kt-items">
          <summary>What’s in the boxes</summary>
          <ul>
            {ITEMS.map((x) => (
              <li key={x.id}>
                <Pic of={`item:${x.id}`} />
                <p>
                  <b>{x.name}</b> {x.note}
                </p>
              </li>
            ))}
          </ul>
          <p>Pick up flowers for your wreath. Each one makes you a touch faster, a full wreath of ten is worth a bonus point. You lose three when you’re hit, two when you go over the edge.</p>
        </details>
      </section>

      <div className="kt-actions">
        {isHost ? (
          <button className="kt-btn go" disabled={alone} onClick={() => (sound.unlock(), send({ type: 'start' }))}>
            {alone ? 'Invite someone or let locals drive' : view.racesRun ? 'Start the next race' : 'Start the race'}
          </button>
        ) : (
          <p className="kt-wait">Waiting for {host?.name ?? 'the host'} to start…</p>
        )}
      </div>
    </div>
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
    c.ariaLabel = 'Your kart. Drag to turn it.'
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
