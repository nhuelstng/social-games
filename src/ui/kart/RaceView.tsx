import { useEffect, useMemo, useRef, useState } from 'react'
import { LOCAL_MODE } from '../../app/store'
import { driver, ITEMS, type ItemId, itemIndex } from '../../game/kart/catalog'
import { type Happening, RaceRuntime } from '../../game/kart/race'
import { SHOT_TYPES } from '../../game/kart/sim'
import { COURSE, spotAt } from '../../game/kart/track'
import type { KartIntent, KartView, Race } from '../../game/kart/types'
import type { Session } from '../../net/session'
import { sound } from './audio'
import { Controls, type Device } from './input'
import { loadFont, rng } from './kit'
import { pictures, RaceScene } from './scene'
import { clock, HIT_BY, place } from './words'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:kart:${code}`
/** Racing continues on the host even when the tab is in the background; timers there only fire once a second, a worker's don't. */
function backgroundTicker(ms: number, fn: () => void) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))
    const w = new Worker(url)
    w.onmessage = fn
    return () => (w.terminate(), URL.revokeObjectURL(url))
  } catch {
    const t = setInterval(fn, ms)
    return () => clearInterval(t)
  }
}

interface Hud {
  place: number
  order: number[]
  lap: number
  ms: number
  count: number | null
  item: ItemId | 'rolling' | null
  uses: number
  flowers: number
  foam: boolean
  lost: boolean
  finished: boolean
  /** -1 when not drifting, else how often the bell has rung. */
  drift: number
  wrongWay: boolean
  /** Standing around with the road clear: probably hasn't found the accelerator. */
  idle: boolean
}
const EMPTY: Hud = { place: 1, order: [], lap: 1, ms: 0, count: null, item: null, uses: 0, flowers: 0, foam: false, lost: false, finished: false, drift: -1, wrongWay: false, idle: false }

export interface KartHandle {
  runtime: RaceRuntime
  scene: RaceScene | null
  controls: Controls
}

export function RaceView({ session, view, race, onMenu }: { session: Session; view: KartView; race: Race; onMenu: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const tags = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLCanvasElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const runtime = useRef<RaceRuntime | null>(null)
  const [hud, setHud] = useState<Hud>(EMPTY)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [device, setDevice] = useState<Device>(() => (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'))
  const [shout, setShout] = useState<{ id: number; text: string; big?: boolean } | null>(null)
  const [muted, setMuted] = useState(sound.muted)
  const pics = useMemo(pictures, [])
  const raceRef = useRef(race)
  raceRef.current = race

  useEffect(() => runtime.current?.setRace(race), [race])
  useEffect(() => {
    if (!shout) return
    const t = setTimeout(() => setShout(null), shout.big ? 1700 : 2300)
    return () => clearTimeout(t)
  }, [shout])

  useEffect(() => {
    let dead = false
    const stops: (() => void)[] = []
    void loadFont().then(() => {
      if (!dead) stops.push(run())
    })

    function run() {
      const race = raceRef.current
      const rt = new RaceRuntime(race, {
        rt: session.rt,
        isHost: session.isHost,
        me: view.me,
        level: view.settings.bots,
        send: (i: KartIntent) => session.send(i),
        now: () => Date.now() + session.getSnapshot().clockOffset,
        load: () => {
          try {
            const raw = store.getItem(saveKey(view.code))
            return raw ? Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)) : null
          } catch {
            return null
          }
        },
        save: (b) => {
          try {
            store.setItem(saveKey(view.code), btoa(String.fromCharCode(...b)))
          } catch {
            /* the race just can't survive a reload */
          }
        },
      })
      runtime.current = rt
      const ctl = new Controls(box.current!)
      setDevice(ctl.device)
      ctl.onDevice = setDevice
      ctl.onGesture = sound.unlock

      // A canvas whose context was given up can't be used again, so every run brings its own.
      const canvas = document.createElement('canvas')
      canvas.className = 'kt-canvas'
      box.current!.prepend(canvas)
      let scene: RaceScene | null = null
      try {
        const q = new URLSearchParams(location.search).get('gfx')
        if (q !== 'off') scene = new RaceScene(canvas, rt, q === 'low' ? 'low' : 'high')
      } catch (e) {
        console.error(e)
        setBroken(true)
      }
      const handle: KartHandle = { runtime: rt, scene, controls: ctl }
      ;(window as unknown as { __kart?: KartHandle }).__kart = handle
      setReady(true)

      let shoutId = 0
      const say = (text: string, big = false) => setShout({ id: ++shoutId, text, big })
      const name = (i: number) => raceRef.current.racers[i]?.name ?? 'Someone'
      /** How loud and from where: distance to the kart we follow. */
      const heard = (i: number): [vol: number, pan: number] => {
        const a = rt.shown[scene?.target ?? Math.max(0, rt.mine)], b = rt.shown[i]
        if (!a || !b || a === b) return [1, 0]
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz)
        return [Math.max(0, 1 - d / 60) ** 1.6, d < 2 ? 0 : -(Math.cos(a.dir) * dx - Math.sin(a.dir) * dz) / d]
      }
      ctl.onItem = (back) => {
        rt.useItem(back)
        ctl.rumble(20, 0.3)
      }
      rt.onHappening = (h: Happening) => {
        const mine = rt.mine, me = rt.shown[mine]
        switch (h.kind) {
          case 'moment':
            if (h.m === 'hop') sound.hop()
            else if (h.m === 'bell1' || h.m === 'bell2' || h.m === 'bell3') {
              const n = Number(h.m[4]) as 1 | 2 | 3
              sound.bell(n)
              ctl.rumble(12 * n, 0.3)
            } else if (h.m === 'boost') sound.whoosh()
            else if (h.m === 'fence') {
              sound.fence()
              ctl.rumble(35)
              scene?.kick(0.4)
            } else if (h.m === 'land') {
              sound.land()
              ctl.rumble(30)
              scene?.kick(0.5)
            } else if (h.m === 'yodel') {
              const v = raceRef.current.racers[mine]?.driver
              if (v) v === 'sepp' ? sound.yodel() : (sound.yodel(0.7), setTimeout(() => sound.voice(v, 0.7), 900))
              say('Hollareidulijö!')
            }
            return
          case 'flower':
            sound.flower(me?.flowers ?? 0)
            return scene?.burst(mine, ['#f7a8c4', '#ffffff', '#f0b429'], 6)
          case 'cow':
            sound.voice('zenzi')
            ctl.rumble(120, 1)
            scene?.kick(1)
            return say('Cows have right of way')
          case 'bump':
            sound.bump()
            ctl.rumble(18)
            return
          case 'lap': {
            const last = h.lap === raceRef.current.laps
            sound.lap(last)
            sound.hurry = last
            return say(last ? 'Letzte Rundn!' : `Lap ${h.lap}`, true)
          }
          case 'finish':
            sound.playing = false
            sound.finish(rt.order().indexOf(mine))
            return
          case 'event': {
            const { e } = h
            const [vol, pan] = heard(e.r)
            if (e.t === 'use') {
              const own = e.r === mine
              if (e.item === 'glocke') {
                sound.clang(Math.max(vol, 0.15), pan)
                scene?.ring(e.r)
              } else if (e.item === 'schnupf') {
                sound.sneeze(vol, pan)
                if (vol > 0.3) scene?.burst(e.r, ['#6b4a2a', '#8c6b45'], 8)
              } else if (e.item === 'foehn') {
                sound.whoosh(true, vol, pan)
              } else if (e.item === 'edelweiss') sound.yodel(vol, pan)
              else if (e.item === 'mass') {
                sound.prost(own ? 1 : 0.6, pan)
                if (!own) say(`${name(e.r)} buys a round. Prost!`)
              } else if (e.item === 'blasmusi') {
                sound.count(0)
                say(own ? 'The band is on its way to the leader' : `${name(e.r)} sent the band after the leader`)
              } else sound.throwIt(vol, pan)
              return
            }
            // hit
            if (e.kind === 'cow') sound.voice('zenzi', vol, pan)
            else if (e.kind !== 'glocke') sound.splat(vol, pan)
            sound.spin(vol * 0.9, pan)
            const v = raceRef.current.racers[e.r]?.driver
            if (v && vol > 0.05) setTimeout(() => sound.voice(v, vol * 0.8, pan), 380)
            if (vol > 0.1)
              scene?.burst(e.r, e.kind === 'knoedel' ? ['#f4e6b8', '#7a9a3a'] : e.kind === 'wurst' ? ['#f7f3e6', '#d9b23a'] : e.kind === 'brezn' ? ['#a8561f', '#ffffff'] : e.kind === 'schmalz' ? ['#fdf3c9', '#fffbe6'] : ['#ffd24a', '#ffffff'])
            if (e.r === mine) {
              ctl.rumble(160, 1)
              scene?.kick(1)
              if (e.kind !== 'cow') say(e.by === mine ? `Your own ${HIT_BY[e.kind]}!` : `${name(e.by)}’s ${HIT_BY[e.kind]} got you`)
            } else if (e.by === mine && e.kind !== 'cow') say(`Your ${HIT_BY[e.kind]} got ${name(e.r)}`)
          }
        }
      }

      const labels = race.racers.map((r, i) => {
        const d = document.createElement('span')
        d.className = `kt-tag${r.bot ? ' bot' : ''}`
        d.textContent = r.name
        d.hidden = true
        d.style.setProperty('--c', driver(r.driver).color)
        if (i !== rt.mine) tags.current?.append(d)
        return d
      })

      let raf = 0, before = performance.now(), hudAt = 0, seen: unknown = null, heardAt = before, lastCount: number | null = null, movedAt = 0, rolling = false, tickAt = 0
      const step = (now: number, draw: boolean) => {
        const dt = Math.min(0.1, Math.max(0, (now - before) / 1000))
        before = now
        const over = raceRef.current.results !== null
        if (over) rt.autopilot = true
        rt.update(dt, ctl.poll(dt))
        if (rt.slots !== seen) (seen = rt.slots), (heardAt = now)
        if (!draw) return
        if (rt.ms < 0 || ctl.input.gas || (rt.kart?.v ?? 0) > 2) movedAt = rt.ms
        const order = rt.order()
        if (scene) {
          scene.follow(rt.mine >= 0 ? rt.mine : order[0])
          scene.frame(dt)
          labels.forEach((l, i) => {
            if (i === rt.mine) return
            const p = scene!.project(i)
            l.hidden = !p || rt.ms < -2500
            if (p) l.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.6, 1 - p.d / 90).toFixed(2)})`
          })
        }
        const me = rt.shown[scene?.target ?? Math.max(0, rt.mine)]
        // countdown
        const count = rt.ms < 900 ? (rt.ms >= 0 ? 0 : rt.ms > -3000 ? Math.ceil(-rt.ms / 1000) : null) : null
        if (count !== lastCount) {
          if (count !== null) {
            sound.count(count)
            ctl.rumble(count ? 20 : 60)
          }
          lastCount = count
        }
        sound.playing = rt.ms > 300 && rt.finishedMs === null && !over
        let band = 0
        for (const s of rt.shots) if (SHOT_TYPES[s.type] === 'blasmusi' && me) band = Math.max(band, 1 - Math.hypot(s.x - me.x, s.z - me.z) / 70)
        sound.drive({
          v: me?.v ?? 0,
          drift: !!me?.drift && !me.air,
          boost: !!me?.boosting,
          deep: rt.mine >= 0 && ['bulldog', 'barrel', 'log'].includes(race.racers[rt.mine].vehicle),
          on: rt.ms > -4000 && !over,
          band: Math.max(0, band),
        })
        const it = rt.item()
        if (it === 'rolling') {
          if (now > tickAt) (tickAt = now + 90), sound.tick()
          rolling = true
        } else if (rolling) {
          rolling = false
          if (it) sound.gotItem()
        }
        if (knob.current) {
          const s = ctl.stick
          knob.current.hidden = !s
          if (s) {
            knob.current.style.transform = `translate(${s.x}px,${s.y}px)`
            ;(knob.current.firstElementChild as HTMLElement).style.transform = `translate(${s.dx}px,${s.dy}px)`
          }
        }
        if (now - hudAt < 90) return
        hudAt = now
        drawMap(map.current, rt)
        setHud({
          place: rt.mine >= 0 ? order.indexOf(rt.mine) + 1 : 0,
          order,
          lap: Math.max(1, Math.min(raceRef.current.laps, me?.lap ?? 1)),
          ms: rt.finishedMs ?? rt.ms,
          count,
          item: it === 'rolling' ? 'rolling' : it?.id ?? null,
          uses: it && it !== 'rolling' ? it.uses : 0,
          flowers: me?.flowers ?? 0,
          foam: rt.mine >= 0 && !!me?.foam,
          lost: !session.isHost && now - heardAt > 2500,
          finished: rt.finishedMs !== null,
          drift: me?.drift ? me.tier : -1,
          idle: rt.mine >= 0 && rt.finishedMs === null && !over && rt.ms - movedAt > 2500,
          wrongWay: !!me && me.v > 3 && Math.cos(me.dir - Math.atan2(spotAt(me.s).tx, spotAt(me.s).tz)) < -0.4,
        })
      }
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop)
        step(now, true)
      }
      raf = requestAnimationFrame(loop)
      // A host in the background keeps the race going for everybody else.
      const stopTicker = session.isHost ? backgroundTicker(40, () => document.hidden && step(performance.now(), false)) : () => {}
      const onHide = () => {
        rt.autopilot = document.hidden
        sound.sleep(document.hidden)
      }
      document.addEventListener('visibilitychange', onHide)
      const onSize = () => scene?.resize()
      addEventListener('resize', onSize)
      return () => {
        cancelAnimationFrame(raf)
        stopTicker()
        document.removeEventListener('visibilitychange', onHide)
        removeEventListener('resize', onSize)
        sound.stopRace()
        ctl.dispose()
        rt.dispose()
        scene?.dispose()
        canvas.remove()
        labels.forEach((l) => l.remove())
        runtime.current = null
        delete (window as unknown as { __kart?: KartHandle }).__kart
      }
    }
    return () => {
      dead = true
      stops.forEach((f) => f())
    }
    // A new session or race starts over; everything else flows in through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, race.n])

  const watching = !race.racers.some((r) => r.id === view.me)
  const over = race.results !== null
  const host = view.players.find((p) => p.id === view.hostId)?.name ?? 'the host'
  const leader = race.racers[hud.order[0]]
  const rollIcon = hud.item === 'rolling' ? ITEMS[Math.floor(hud.ms / 90 + 1e6) % ITEMS.length].id : hud.item

  return (
    <div className={`kt-race dev-${device} ${over ? 'over' : ''}`} ref={box}>
      <div ref={tags} className="kt-tags" aria-hidden />
      {hud.foam && <Foam />}

      {!over && (
        <>
          <div className="kt-hud kt-tl">
            {!watching && (
              <div className="kt-place" aria-label={`Place ${hud.place}`}>
                <b>{hud.place}</b>
                <sup>{place(hud.place).slice(-2)}</sup>
              </div>
            )}
            <div className="kt-laps">
              <span>
                Lap {hud.lap}/{race.laps}
              </span>
              <span className="kt-time">{clock(hud.ms)}</span>
            </div>
            {!watching && <Wreath n={hud.flowers} />}
          </div>
          <div className="kt-hud kt-tr">
            <canvas ref={map} width={200} height={200} className="kt-map" aria-label="Map of the course" />
            <div className="kt-tools">
              <button
                className="kt-tool"
                aria-label={muted ? 'Turn sound on' : 'Mute'}
                onClick={() => {
                  sound.unlock()
                  sound.setMuted(!muted)
                  setMuted(!muted)
                }}
              >
                <Speaker off={muted} />
              </button>
              <button className="kt-tool" aria-label="Menu" onClick={onMenu}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
                  <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
          <ol className="kt-order" aria-label="Standings">
            {hud.order.map((i) => (
              <li key={i} className={race.racers[i]?.id === view.me ? 'me' : ''}>
                <img src={pics.faces[race.racers[i]?.driver]} alt="" />
                {race.racers[i]?.name}
              </li>
            ))}
          </ol>
        </>
      )}

      {!over && !watching && (
        <div className="kt-pads">
          <button data-act="item" className={`kt-item ${hud.item && hud.item !== 'rolling' ? 'full' : ''}`} aria-label={hud.item && hud.item !== 'rolling' ? `Use ${ITEMS[itemIndex(hud.item)].name}` : 'No item yet'}>
            {rollIcon && <img src={pics.items[rollIcon]} alt="" draggable={false} />}
            {hud.uses > 1 && <span className="kt-uses">{hud.uses}</span>}
            {!rollIcon && <span className="kt-empty">Item</span>}
            {hud.item && hud.item !== 'rolling' && <span className="kt-itemname">{ITEMS[itemIndex(hud.item)].name}</span>}
          </button>
          <button data-act="drift" className={`kt-drift ${hud.drift >= 0 ? `t${hud.drift}` : ''}`}>
            Drift
          </button>
        </div>
      )}
      <div ref={knob} className="kt-stick" hidden>
        <i />
      </div>

      {!ready && <p className="kt-loading">Bringing out the cows…</p>}
      {broken && <p className="kt-loading">This browser can’t draw 3D graphics (WebGL). Try another one, or switch on hardware acceleration.</p>}
      {ready && hud.count === null && hud.ms < 0 && !watching && <Briefing device={device} />}
      {hud.count !== null && !over && (
        <div className="kt-count" key={hud.count} role="status">
          {['Auf geht’s!', 'Drei', 'Zwoa', 'Oans'][hud.count]}
        </div>
      )}
      {shout && !over && (
        <div key={shout.id} className={`kt-shout ${shout.big ? 'big' : ''}`} role="status">
          {shout.text}
        </div>
      )}
      {hud.idle && !hud.count && <div className="kt-shout">{GO[device]}</div>}
      {hud.wrongWay && !hud.finished && <div className="kt-shout big">Umdrehn!</div>}
      {hud.lost && !over && <div className="kt-note">No signal from {host}. The race goes on as soon as they’re back.</div>}
      {hud.finished && !over && <div className="kt-note">You came in {place(hud.place)}. Waiting for the others to get home.</div>}
      {watching && !over && <div className="kt-note">You’re watching {leader?.name}. You drive in the next race.</div>}
    </div>
  )
}

const GO: Record<Device, string> = { touch: 'Push your left thumb forward to drive', keys: 'Hold ↑ to drive', pad: 'Hold the right trigger to drive' }

export function Briefing({ device }: { device: Device }) {
  const rows =
    device === 'touch'
      ? [['Left thumb', 'push forward to drive, sideways to steer'], ['Right thumb', 'hold to drift, let go to boost'], ['Item button', 'throw; swipe it down to throw backwards'], ['Pull left thumb back', 'brake, then reverse']]
      : device === 'pad'
        ? [['Right trigger or A', 'accelerate'], ['Stick', 'steer'], ['Shoulder buttons', 'hold to drift, let go to boost'], ['X, Y or B', 'throw item; with stick down, backwards'], ['Left trigger', 'brake, then reverse']]
        : [['↑', 'accelerate'], ['← →', 'steer'], ['Shift', 'hold to drift, let go to boost'], ['Space', 'throw item'], ['↓', 'brake, or throw backwards']]
  return (
    <dl className="kt-brief">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

const PETAL = ['#c62b3c', '#fbfaf2', '#f0b429', '#e27aa8', '#2b78c5']
function Wreath({ n }: { n: number }) {
  return (
    <svg className={`kt-wreath ${n >= 10 ? 'full' : ''}`} viewBox="0 0 84 84" role="img" aria-label={`${n} of 10 flowers in your wreath`}>
      <circle cx="42" cy="42" r="31" fill="none" stroke="#3d8a45" strokeWidth="7" />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2, x = 42 + Math.cos(a) * 31, y = 42 + Math.sin(a) * 31
        return i < n ? (
          <g key={i}>
            <circle cx={x} cy={y} r="8.4" fill={PETAL[i % 5]} stroke="#12305c" strokeWidth="1.4" />
            <circle cx={x} cy={y} r="2.9" fill={i % 5 === 2 ? '#fbfaf2' : '#f0b429'} />
          </g>
        ) : (
          <circle key={i} cx={x} cy={y} r="4" fill="#d9ead0" />
        )
      })}
      <text x="42" y="52" textAnchor="middle">
        {n}
      </text>
    </svg>
  )
}

const dice = rng(5)
const BUBBLES = Array.from({ length: 34 }, () => ({ x: dice() * 104 - 2, y: 6 + dice() * 78, r: 9 + dice() * 15 }))
const Foam = () => (
  <div className="kt-foam" aria-hidden>
    {BUBBLES.map((b, i) => (
      <i key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.r * 1.25}vmin`, height: `${b.r * 1.25}vmin`, animationDelay: `${(i % 7) * 0.05}s` }} />
    ))}
  </div>
)

const Speaker = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
    {off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
  </svg>
)

const OUTLINE = (() => {
  const pts = Array.from({ length: 121 }, (_, i) => spotAt((i / 120) * COURSE.len)), xs = pts.map((p) => p.x), zs = pts.map((p) => p.z)
  const x0 = Math.min(...xs), z0 = Math.min(...zs), k = 172 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0)
  const ox = (200 - (Math.max(...xs) - x0) * k) / 2, oz = (200 - (Math.max(...zs) - z0) * k) / 2
  // Seen from above with +x to the left, so right turns bend right on the map too.
  const at = (x: number, z: number): [number, number] => [200 - ((x - x0) * k + ox), 200 - ((z - z0) * k + oz)]
  return { pts, at }
})()
function drawMap(c: HTMLCanvasElement | null, rt: RaceRuntime) {
  const x = c?.getContext('2d')
  if (!x) return
  x.clearRect(0, 0, 200, 200)
  x.lineJoin = 'round'
  for (const [w, col] of [[17, '#12305c'], [10, '#fbfaf2']] as const) {
    x.lineWidth = w
    x.strokeStyle = col
    x.beginPath()
    OUTLINE.pts.forEach((p, i) => (i ? x.lineTo(...OUTLINE.at(p.x, p.z)) : x.moveTo(...OUTLINE.at(p.x, p.z))))
    x.stroke()
  }
  const a = OUTLINE.at(spotAt(0, -9).x, spotAt(0, -9).z), b = OUTLINE.at(spotAt(0, 9).x, spotAt(0, 9).z)
  x.strokeStyle = '#2b78c5'
  x.lineWidth = 6
  x.beginPath()
  x.moveTo(...a)
  x.lineTo(...b)
  x.stroke()
  const dot = (i: number, r: number) => {
    const s = rt.shown[i], [px, py] = OUTLINE.at(s.x, s.z)
    x.beginPath()
    x.arc(px, py, r, 0, 7)
    x.fillStyle = driver(rt.race.racers[i].driver).color
    x.fill()
    x.lineWidth = i === rt.mine ? 5 : 2.5
    x.strokeStyle = i === rt.mine ? '#f0b429' : '#fbfaf2'
    x.stroke()
  }
  rt.shown.forEach((_, i) => i !== rt.mine && dot(i, 7.5))
  if (rt.mine >= 0) dot(rt.mine, 11)
}
