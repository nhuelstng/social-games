import { useEffect, useMemo, useRef, useState } from 'react'
import { DRIVERS, ITEMS, driver, VEHICLES, vehicle, type Stats } from '../../game/kart/catalog'
import { LAPS, MAX_RACERS } from '../../game/kart/kart'
import type { BotLevel, KartIntent, KartView } from '../../game/kart/types'
import { Share } from '../Lobby'
import { sound } from './audio'
import { buildKart } from './models'
import { pictures, ridePictures, Stage } from './scene'

const BOTS: [BotLevel, string][] = [['easy', 'Gmiatlich'], ['normal', 'Normal'], ['wild', 'Wuid'], ['off', 'Nobody']]
const BARS: [label: string, key: keyof Stats, lo: number, hi: number][] = [
  ['Top speed', 'top', 26.2, 28.4],
  ['Acceleration', 'accel', 0.6, 1.8],
  ['Handling', 'turn', 1.15, 1.62],
  ['Weight', 'weight', 0.4, 1.7],
  ['Drift', 'drift', 0.75, 1.3],
]

export function Garage({ view, send }: { view: KartView; send: (i: KartIntent) => void }) {
  const isHost = view.me === view.hostId
  const mine = view.picks[view.me]
  const pics = useMemo(pictures, [])
  const [rides, setRides] = useState<Record<string, string>>({})
  const host = view.players.find((p) => p.id === view.hostId)
  const online = view.players.filter((p) => p.connected).length
  useEffect(() => {
    if (!mine) return
    // After the tap has been shown, not before.
    const t = setTimeout(() => setRides(ridePictures(mine.driver)), 30)
    return () => clearTimeout(t)
  }, [mine?.driver])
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
        <h3 className="o3">Who drives?</h3>
        <div className="kt-grid o4" role="radiogroup" aria-label="Driver">
          {DRIVERS.map((x) => {
            const by = view.players.find((p) => view.picks[p.id]?.driver === x.id && p.id !== view.me)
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
                  send({ type: 'pick', pick: { driver: x.id } })
                }}
              >
                <img src={pics.faces[x.id]} alt="" />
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
                send({ type: 'pick', pick: { vehicle: x.id } })
              }}
            >
              {rides[x.id] ? <img src={rides[x.id]} alt="" /> : <i />}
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
              <img src={pics.faces[view.picks[p.id]?.driver]} alt="" />
              <span className="kt-name">
                {p.name}
                {p.id === view.me && ' (you)'}
              </span>
              <span className="kt-meta">{!p.connected ? 'offline' : view.racesRun ? `${view.scores[p.id] ?? 0} points` : p.id === view.hostId ? 'host' : ''}</span>
              {isHost && p.id !== view.me && (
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

        <Choice label="Laps" value={view.settings.laps} options={LAPS.map((n) => [n, String(n)])} on={(laps) => send({ type: 'settings', settings: { laps } })} editable={isHost} />
        <Choice label="Locals on the road" value={view.settings.bots} options={BOTS} on={(b) => send({ type: 'settings', settings: { bots: b } })} editable={isHost} />

        <details className="kt-items">
          <summary>What’s in the boxes</summary>
          <ul>
            {ITEMS.map((x) => (
              <li key={x.id}>
                <img src={pics.items[x.id]} alt="" />
                <p>
                  <b>{x.name}</b> {x.note}
                </p>
              </li>
            ))}
          </ul>
          <p>Pick up flowers for your wreath. Each one makes you a touch faster, a full wreath of ten is worth a bonus point. You lose three when you’re hit.</p>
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
    stage.current?.show(buildKart(driver, vehicle, 1).root)
  }, [driver, vehicle])
  return <div ref={box} className="kt-turntable" />
}
