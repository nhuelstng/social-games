// The tent during a shift: the picture, the orders over the tables, and the two buttons.
import { useEffect, useRef, useState } from 'react'
import { LOCAL_MODE } from '../../app/store'
import { VERBS } from '../../game/wiesn/act'
import { heartsFor } from '../../game/wiesn/game'
import { ShiftRuntime } from '../../game/wiesn/shift'
import { MAX_STREAK, WHISTLE_S } from '../../game/wiesn/sim'
import { GOODS, type Run, type World, type WzEvent, type WzIntent, type WzView } from '../../game/wiesn/types'
import { t } from '../../lang'
import type { Session } from '../../net/session'
import { formatClock } from '../hooks'
import { sound } from '../kart/audio'
import { loadFont } from '../kart/kit'
import { Icon } from './art'
import { type Device, Hands } from './input'
import { lookOf } from './people'
import { ShiftScene } from './scene'
import { hintFor, SAY } from './words'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:wz:${code}`
const KNOWS = 'sg:wz:knows'
const served = () => {
  try {
    return Number(localStorage.getItem(KNOWS)) || 0
  } catch {
    return 0
  }
}

export const COUNT = ['Gsuffa!', 'Drei', 'Zwoa', 'Oans']

export interface WzHandle {
  runtime: ShiftRuntime
  scene: ShiftScene | null
}
interface Hud {
  world: World
  left: number
  ms: number
  slot: number
  verb: keyof typeof SAY | null
  prog: number
}

export function ShiftView({ session, view, run, status, onMenu }: { session: Session; view: WzView; run: Run; status: string; onMenu: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const pops = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const marks = useRef(new Map<string, HTMLElement>())
  const runtime = useRef<ShiftRuntime | null>(null)
  const [hud, setHud] = useState<Hud | null>(null)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [device, setDevice] = useState<Device>('keys')
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null)
  const [fresh, setFresh] = useState(() => served() < 3)
  const latest = useRef({ run, view })
  latest.current = { run, view }

  useEffect(() => {
    runtime.current?.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
  }, [run, view.players])

  useEffect(() => {
    let dead = false, stop = () => {}
    void loadFont().then(() => {
      if (!dead) stop = open()
    })
    return () => {
      dead = true
      stop()
    }

    function open() {
      const { run, view } = latest.current
      const rt = new ShiftRuntime(run, {
        rt: session.rt,
        isHost: session.isHost,
        me: view.me,
        send: (i: WzIntent) => session.send(i),
        now: () => Date.now() + session.getSnapshot().clockOffset,
        load: () => store.getItem(saveKey(view.code)),
        save: (s) => {
          try {
            store.setItem(saveKey(view.code), s)
          } catch {
            /* the shift just can't survive a reload */
          }
        },
      })
      rt.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
      runtime.current = rt
      const hands = new Hands(box.current!)
      hands.onDevice = setDevice
      setDevice(hands.device)

      // A canvas whose context was given up can't be used again, so every shift brings its own.
      const canvas = document.createElement('canvas')
      canvas.className = 'wz-canvas'
      box.current!.prepend(canvas)
      let scene: ShiftScene | null = null
      try {
        const q = new URLSearchParams(location.search).get('gfx')
        if (q !== 'off') scene = new ShiftScene(canvas, rt, q === 'low')
      } catch (e) {
        console.error(e)
        setBroken(true)
      }
      ;(window as unknown as { __wz?: WzHandle }).__wz = { runtime: rt, scene }

      let shoutId = 0, size = '', hudAt = 0, prev = performance.now(), frame = 0, beat = 5, mine = served()
      const say = (text: string) => {
        const id = ++shoutId
        setShout({ id, text })
        setTimeout(() => !dead && setShout((s) => (s?.id === id ? null : s)), 1900)
      }
      /** A word that rises from where something happened. */
      const pop = (text: string, x: number, y: number, cls: string) => {
        if (!scene || !pops.current) return
        const [px, py] = scene.project(x, 1.9, y), el = document.createElement('b')
        el.className = cls
        el.textContent = text
        el.style.left = `${Math.max(40, Math.min(box.current!.clientWidth - 40, px))}px`
        el.style.top = `${py}px`
        el.onanimationend = () => el.remove()
        pops.current.append(el)
      }
      rt.onEvent = (e: WzEvent) => {
        scene?.happen(e)
        const me = 'by' in e && e.by === rt.slot, vol = me ? 1 : 0.35
        const at = 'table' in e ? rt.tent.tables[e.table] : null
        switch (e.t) {
          case 'fill': return me ? sound.flower(Math.min(9, (rt.me?.load.beer ?? 0))) : undefined
          case 'take': case 'put': return me ? sound.tick() : undefined
          case 'serve':
            pop(`${e.euro} €`, at!.x + 1.5, at!.y + 1, 'sale')
            if (me && ++mine <= 3) {
              try {
                localStorage.setItem(KNOWS, String(mine))
              } catch {
                /* gets the hints again next time */
              }
              if (mine === 3) setFresh(false)
            }
            return sound.prost(vol)
          case 'tip':
            pop(t('+{n} € tip', { n: e.euro }), at!.x + 1.5, at!.y + 1, 'tip')
            return me ? sound.gotItem() : undefined
          case 'angry':
            pop(t('Mir gehn!'), at!.x + 1.5, at!.y + 1, 'bad')
            return sound.voice('oma', 0.7)
          case 'spill':
            pop(`−${e.n}`, e.x, e.y, 'bad')
            if (me) navigator.vibrate?.(120)
            sound.splat(vol)
            return me ? sound.crack() : undefined
          case 'bump': return me ? sound.bump() : undefined
          case 'grab': return sound.voice('preiss', vol)
          case 'out':
            pop(t('Pfiat di! +{n} €', { n: e.euro }), e.x, e.y, 'tip')
            sound.whoosh(false, 0.8)
            return sound.cheer()
          case 'whistle': return sound.voice('mankei', vol)
          case 'rowdy':
            pop(t('Wos schaugst?!'), e.x, e.y, 'bad')
            return sound.voice('sechzger', 0.6)
          case 'hammer': return sound.crack()
          case 'tapped':
            say(t('Ozapft is!'))
            sound.splash()
            return sound.cheer()
          case 'dry': return sound.squelch()
          case 'done': return sound.bell(1, 0.5)
          case 'burnt': return sound.whoosh(true, 0.5)
          case 'prosit':
            say(t('Ein Prosit!'))
            return sound.lap(true)
        }
      }

      const place = () => {
        if (!scene) return
        const w = box.current!.clientWidth, h = box.current!.clientHeight, low = (bar.current?.offsetHeight ?? 60) + 34
        const taken: [number, number, number][] = []
        for (const [key, el] of marks.current) {
          const n = Number(key.slice(1))
          let p: [number, number] | null = null
          if (key[0] === 't') {
            const b = rt.tent.tables[n]
            p = scene.project(b.x + 1.5, 1.75, b.y + 0.3)
            // Orders out of sight wait at the edge of the screen.
            const half = Math.max(20, (el.lastElementChild as HTMLElement)?.getBoundingClientRect().width / 2) + 5
            const x = Math.max(half, Math.min(w - half, p[0]))
            let y = Math.max(low, Math.min(h - 150, p[1]))
            const edge = Math.abs(x - p[0]) > 40 || Math.abs(y - p[1]) > 40
            el.classList.toggle('edge', edge)
            // ... in a pile, not on top of each other.
            if (edge) for (let i = 0; i < 4 && taken.some(([a, b, c]) => Math.abs(a - x) < c + half && Math.abs(b - y) < 42); i++) y += 44
            taken.push([x, y, half])
            p = [x, y]
          } else if (key[0] === 'x') {
            // Whoever has somebody by the collar needs to know where out is.
            const me = rt.me, d = (e: { x: number; y: number }) => (me ? Math.hypot(e.x - me.x, e.y - me.y) : 0)
            const e = rt.tent.exits.reduce((a, b) => (d(b) < d(a) ? b : a)), q = scene.project(e.x, 1, e.y)
            p = [Math.max(40, Math.min(w - 40, q[0])), Math.max(low, Math.min(h - 150, q[1]))]
          } else {
            const s = (key[0] === 'd' ? rt.drunks : rt.waiters).get(n)
            if (s) p = scene.project(s.x, key[0] === 'd' ? 2.25 : 2.05, s.y)
          }
          el.style.transform = p ? `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)` : 'translate(-200px, 0)'
        }
      }
      const count = () => {
        // Oans, zwoa, drei, gsuffa.
        const n = Math.ceil(-rt.ms / 1000)
        if (n === beat || n > 3 || n < 0) return
        beat = n
        sound.count(n)
        say(t(COUNT[n]))
      }
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick)
        const el = box.current
        if (!el) return
        const dt = Math.min(0.25, (now - prev) / 1000)
        prev = now
        rt.update(dt, hands.poll())
        count()
        const key = `${el.clientWidth}x${el.clientHeight}`
        if (key !== size && el.clientWidth) (size = key), scene?.resize(el.clientWidth, el.clientHeight, bar.current?.offsetHeight ?? 60)
        scene?.frame(dt)
        place()
        const k = knob.current, s = hands.stick
        if (k) {
          k.style.opacity = s ? '1' : '0'
          if (s) {
            k.style.transform = `translate(${s.x}px, ${s.y}px)`
            ;(k.firstElementChild as HTMLElement).style.transform = `translate(${s.dx}px, ${s.dy}px)`
          }
        }
        sound.playing = rt.ms > 0 && rt.left > 0
        sound.hurry = rt.left < 30_000
        sound.drive({ v: 0, drift: false, boost: false, deep: false, on: false, band: 0 })
        if (now - hudAt > 90 && rt.world) {
          hudAt = now
          setHud({ world: rt.world, left: rt.left, ms: rt.ms, slot: rt.slot, verb: rt.deed?.verb ?? null, prog: rt.me?.prog ?? 0 })
        }
      }
      const go = () => {
        if (dead) return
        setReady(true)
        prev = performance.now()
        frame = requestAnimationFrame(tick)
      }
      if (scene) {
        scene.resize(box.current!.clientWidth, box.current!.clientHeight, bar.current?.offsetHeight ?? 60)
        void scene.warm().then(go)
      } else go()
      // When the host looks at another tab, no frames are drawn, but the others play on.
      const pump = setInterval(() => performance.now() - rt.ranAt > 150 && rt.update(0.1), 60)
      return () => {
        cancelAnimationFrame(frame)
        clearInterval(pump)
        hands.dispose()
        rt.dispose()
        scene?.dispose()
        canvas.remove()
        runtime.current = null
        sound.stopRace()
      }
    }
  }, [session, run.n])

  const mark = (key: string) => (el: HTMLElement | null) => void (el ? marks.current.set(key, el) : marks.current.delete(key))
  const world = hud?.world, me = world?.waiters.find((w) => w.slot === hud!.slot)
  const money = world ? world.sales + world.tips : 0, hearts = heartsFor(money, run.goals), goal = run.goals[Math.min(2, hearts)]
  const breath = me?.breath ?? 0, hold = hud?.verb && VERBS[hud.verb] > 0
  const hint = hud && world && hud.ms > 0 && hud.left > 0 ? hintFor(world, hud.slot, fresh) : null
  const nameOf = (slot: number) => run.crew.find((c) => c.slot === slot)

  return (
    <div className={`wz-shift ${device}`} ref={box}>
      {!ready && !broken && <p className="wz-wait">{t('Putting up the tent…')}</p>}
      {broken && <p className="wz-wait">{t('This device can’t draw the tent. Another browser may help.')}</p>}

      <div className="wz-marks" aria-hidden>
        {world?.tables.map((table, n) => {
          if (table.phase !== 'order' && !table.tip) return null
          const low = table.patience < 0.35
          return (
            <div key={n} className="wz-mark" ref={mark(`t${n}`)}>
              {table.tip > 0 && <Icon name="coin" className="wz-coin" />}
              {table.phase === 'order' && (
                <div className={`wz-order ${low ? 'low' : ''}`}>
                  <span className="wz-wants">
                    {GOODS.map((g) => table.want[g] > 0 && (
                      <span key={g} className={me?.load[g] ? 'have' : ''}>
                        {table.want[g] > 1 && <b>{table.want[g]}</b>}
                        <Icon name={g} />
                      </span>
                    ))}
                  </span>
                  <i className="wz-patience"><i style={{ width: `${table.patience * 100}%` }} /></i>
                </div>
              )}
            </div>
          )
        })}
        {world?.drunks.map((d) => (d.mood === 'rowdy' || d.mood === 'sing') && (
          <div key={`d${d.id}`} className="wz-mark" ref={mark(`d${d.id}`)}>
            <Icon name={d.mood === 'rowdy' ? 'angry' : 'note'} className={`wz-mood ${d.mood}`} />
          </div>
        ))}
        {world?.waiters.map((w) => {
          const c = nameOf(w.slot)
          return (
            c && w.slot !== hud!.slot && (
              <div key={`w${w.slot}`} className="wz-mark" ref={mark(`w${w.slot}`)}>
                <span className="wz-name" style={{ background: lookOf(c.look).color }}>{c.name}</span>
              </div>
            )
          )
        })}
        {me?.drag ? (
          <div className="wz-mark" ref={mark('x0')}>
            <span className="wz-exit">{t('Out!')}</span>
          </div>
        ) : null}
        <div className="wz-pops" ref={pops} />
      </div>

      <div className="wz-bar" ref={bar}>
        <div className="wz-money" aria-label={t('Takings {n} euros, goal {goal}', { n: money, goal })}>
          <b>{money} €</b>
          <span className="wz-goal">
            <i style={{ width: `${Math.min(100, (money / run.goals[2]) * 100)}%` }} />
            {run.goals.map((g, i) => (
              <em key={g} className={hearts > i ? 'won' : ''} style={{ left: `${(g / run.goals[2]) * 100}%` }}>♥</em>
            ))}
          </span>
        </div>
        <div className={`wz-streak ${world?.streak ? 'on' : ''}`} title={t('Tips grow with every table served in time')}>
          <Icon name="coin" />
          <b>+{(world?.streak ?? 0) * 20}%</b>
          <span className="wz-dots">{Array.from({ length: MAX_STREAK }, (_, i) => <i key={i} className={(world?.streak ?? 0) > i ? 'on' : ''} />)}</span>
        </div>
        <div className={`wz-clock ${hud && hud.left < 30_000 ? 'late' : ''}`} role="timer">{formatClock(hud ? Math.max(0, hud.left) : run.endsAt - run.startAt)}</div>
        <button className="wz-menu" aria-label={t('Menu')} onClick={onMenu}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
      </div>

      {status !== 'connected' && <p className="wz-note bad" role="status">{t('Connection lost. Looking for the others…')}</p>}
      {status === 'connected' && hint && <p className="wz-note" key={hint}>{hint}</p>}
      {shout && <p className="wz-shout" key={shout.id}>{shout.text}</p>}
      {hud && hud.left <= 0 && <p className="wz-shout stay">{t('Last orders!')}</p>}

      <div className="wz-stick" ref={knob} aria-hidden><i /></div>
      <div className="wz-buttons">
        <button data-do="whistle" className={`wz-whistle ${breath > 0 ? 'off' : ''}`} aria-label={t('Whistle: drunks jump aside')}>
          <svg className="wz-ring" viewBox="0 0 64 64" aria-hidden>
            <circle cx="32" cy="32" r="28" pathLength="1" strokeDasharray={`${1 - breath / WHISTLE_S} 1`} />
          </svg>
          <Icon name="whistle" />
          {device !== 'touch' && <kbd>{device === 'pad' ? 'B' : t('Shift')}</kbd>}
        </button>
        <button data-do="act" className={`wz-act ${hud?.verb ? 'on' : ''} ${hud?.verb === 'serve' ? 'serve' : ''}`}>
          <svg className="wz-ring" viewBox="0 0 64 64" aria-hidden>
            <circle cx="32" cy="32" r="28" pathLength="1" strokeDasharray={`${hud?.prog ?? 0} 1`} />
          </svg>
          <span>{hud?.verb ? t(SAY[hud.verb]) : ''}</span>
          {hold && <small>{t('hold')}</small>}
          {device !== 'touch' && <kbd>{device === 'pad' ? 'A' : t('Space')}</kbd>}
        </button>
      </div>
    </div>
  )
}
