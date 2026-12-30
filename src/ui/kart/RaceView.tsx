import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { lang, t } from '../../lang'
import { LOCAL_MODE } from '../../app/store'
import { BOTH_WAYS, driver, ITEMS, type ItemId, itemIndex, TEAMS } from '../../game/kart/catalog'
import { POINTS, teamPoints } from '../../game/kart/kart'
import { type Happening, RaceRuntime } from '../../game/kart/race'
import { SHOT_TYPES } from '../../game/kart/sim'
import type { FallMoment } from '../../game/kart/physics'
import type { SpecialMoment } from '../../game/kart/special'
import { type KartIntent, type KartView, ownerOf, type Race, seatOf, type Team } from '../../game/kart/types'
import type { Session } from '../../net/session'
import { sound } from './audio'
import { Controls, type Device } from './input'
import { TeamMark, TeamScore } from './Side'
import { type Side, useStickSide } from './Stick'
import { useSound } from './Volume'
import { loadFont, rng } from './kit'
import { outline } from './outline'
import { Pic } from './Pic'
import { RaceScene } from './scene'
import { LOOKS } from './maps'
import { type Bindings, type KeyHalf, LAYOUTS, panes, type Rect } from './hands'
import { clock, ending, short, HIT_BY, place } from './words'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
/** Set once somebody here has found out what drift does in mid-air. */
const TRICK = 'sg:kart:trick'
const knowsTrick = () => {
  try {
    return store.getItem(TRICK) === '1'
  } catch {
    return false
  }
}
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
  padGone: boolean
  /** Until those still out are stopped, ms. */
  left: number | null
  /** What both sides would get if it ended now. */
  sides: [number, number] | null
}
const EMPTY: Hud = { place: 1, order: [], lap: 1, ms: 0, count: null, item: null, uses: 0, flowers: 0, foam: false, lost: false, finished: false, drift: -1, wrongWay: false, idle: false, padGone: false, left: null, sides: null }

export interface KartHandle {
  runtime: RaceRuntime
  scene: RaceScene | null
  /** The first driver's; `all` has everybody's. */
  controls: Controls
  all: Controls[]
}
interface Shout {
  id: number
  text: string
  big?: boolean
}
/** What the frame loop touches directly, past React. */
interface Els {
  box: HTMLElement | null
  tags: HTMLDivElement | null
  map: HTMLCanvasElement | null
  knob: HTMLDivElement | null
}

function useWide() {
  const [wide, setWide] = useState(() => innerWidth >= innerHeight)
  useEffect(() => {
    const on = () => setWide(innerWidth >= innerHeight)
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return wide
}

export function RaceView({ session, view, race, bindings, onMenu }: { session: Session; view: KartView; race: Race; bindings: Bindings; onMenu: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const restMap = useRef<HTMLCanvasElement>(null)
  // Who of us is racing; with nobody, one picture follows the leader.
  const own = race.racers.filter((r) => !r.bot && ownerOf(r.id) === view.me).sort((a, b) => seatOf(a.id) - seatOf(b.id))
  const count = Math.max(1, own.length)
  const wide = useWide()
  const rects = panes(count, wide)
  const els = useRef<Els[]>([])
  const runtime = useRef<RaceRuntime | null>(null)
  const [huds, setHuds] = useState<Hud[]>([])
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [hands, setHands] = useState<{ device: Device; half: KeyHalf }[]>([])
  const [shouts, setShouts] = useState<(Shout | null)[]>([])
  const { muted } = useSound()
  const side = useStickSide()
  const bindingsRef = useRef(bindings)
  bindingsRef.current = bindings
  const rebind = useRef(() => {})
  const raceRef = useRef(race)
  raceRef.current = race

  useEffect(() => runtime.current?.setRace(race), [race])
  useEffect(() => rebind.current(), [bindings])
  useEffect(() => {
    let dead = false
    const stops: (() => void)[] = []
    void loadFont().then(() => {
      if (!dead) stops.push(run())
    })

    function run() {
      const race = raceRef.current
      // Every view the host sends sets the session's clock anew, a little off each time. In a race the
      // clock must not jump; the runtime keeps it right from here on.
      const { clockOffset } = session.getSnapshot()
      const rt = new RaceRuntime(race, {
        rt: session.rt,
        isHost: session.isHost,
        me: view.me,
        level: view.settings.bots,
        send: (i: KartIntent) => session.send(i),
        now: () => Date.now() + clockOffset,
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
      const views = Math.max(1, rt.drivers.length)
      const hands = () => rt.drivers.map((d) => bindingsRef.current[seatOf(race.racers[d.racer].id)] ?? 'auto')
      const ctls = Array.from({ length: views }, (_, n) => new Controls(els.current[n].box!, hands()[n], hands().filter((_, m) => m !== n)))
      rebind.current = () => {
        const mine = hands()
        ctls.forEach((c, n) => c.rebind(mine[n] ?? 'auto', mine.filter((_, m) => m !== n)))
        showHands()
      }
      const showHands = () => setHands(ctls.map((c) => ({ device: c.device, half: c.half })))
      showHands()
      ctls.forEach((c, n) => {
        c.onDevice = showHands
        c.onGesture = sound.unlock
        c.onItem = (back) => {
          rt.useItem(back, n)
          c.rumble(20, 0.3)
        }
      })

      // A canvas whose context was given up can't be used again, so every run brings its own.
      const look = LOOKS[race.map] ?? LOOKS.alm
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
      const handle: KartHandle = { runtime: rt, scene, controls: ctls[0], all: ctls }
      ;(window as unknown as { __kart?: KartHandle }).__kart = handle
      if (scene) void scene.warm.then(() => !dead && setReady(true))
      else setReady(true)

      let shoutId = 0
      const timers = new Set<ReturnType<typeof setTimeout>>()
      const say = (n: number, text: string, big = false) => {
        const id = ++shoutId
        const put = (x: Shout | null) => setShouts((old) => Array.from({ length: views }, (_, i) => (i !== n ? old[i] ?? null : x ?? (old[i]?.id === id ? null : old[i] ?? null))))
        put({ id, text, big })
        const t = setTimeout(() => (timers.delete(t), put(null)), big ? 1700 : 2300)
        timers.add(t)
      }
      /** A shout that belongs to the course, if it has one for this. */
      const cry = (x: string | undefined) => (x ? t(x) : '')
      const tookOff = Array.from({ length: views }, () => -1), flew: number[] = []
      let tips = knowsTrick() ? 0 : 3
      const name = (i: number) => raceRef.current.racers[i]?.name ?? t('Someone')
      const watched = (n: number) => scene?.eyes[n].target ?? Math.max(0, rt.drivers[n]?.racer ?? 0)
      /** How loud and from where: distance to the nearest kart we follow. */
      const heard = (i: number): [vol: number, pan: number] => {
        const b = rt.shown[i]
        let vol = 0, pan = 0
        for (let n = 0; n < views; n++) {
          const a = rt.shown[watched(n)]
          if (!a || !b || a === b) return [1, 0]
          const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), v = Math.max(0, 1 - d / 60) ** 1.6
          // Left and right only mean something to a single driver.
          if (v > vol) (vol = v), (pan = d < 2 || views > 1 ? 0 : -(Math.cos(a.dir) * dx - Math.sin(a.dir) * dz) / d)
        }
        return [vol, pan]
      }
      rt.onHappening = (h: Happening, n: number) => {
        const mine = rt.drivers[n]?.racer ?? -1, me = rt.shown[mine], ctl = ctls[n]
        switch (h.kind) {
          case 'moment':
            if (h.m === 'hop') sound.hop()
            else if (h.m === 'bell1' || h.m === 'bell2' || h.m === 'bell3') {
              const tier = Number(h.m[4]) as 1 | 2 | 3
              sound.bell(tier)
              ctl.rumble(12 * tier, 0.3)
            } else if (h.m === 'boost') sound.whoosh()
            else if (h.m === 'fence') {
              sound.fence()
              ctl.rumble(35)
              scene?.kick(0.4, n)
            } else if (h.m === 'air') {
              // Off a real jump, the distance counts.
              const { s } = rt.drivers[n].kart
              tookOff[n] = rt.track.kickAt(s) > 5 ? s : -1
              if (tookOff[n] >= 0 && tips > 0) tips--, say(n, t('Drift now, for a boost when you land!'))
            } else if (h.m === 'land') {
              sound.land()
              const far = Math.round(rt.track.gapS(tookOff[n], rt.drivers[n]?.kart.s ?? 0))
              if (tookOff[n] >= 0) say(n, t('{n} m!', { n: (flew[n] = far) }), true)
              tookOff[n] = -1
              ctl.rumble(30)
              scene?.kick(0.5, n)
            } else if (h.m === 'yodel') {
              tips = 0
              try {
                store.setItem(TRICK, '1')
              } catch {
                /* the hint comes again next time */
              }
              const v = raceRef.current.racers[mine]?.driver
              if (v) v === 'sepp' ? sound.yodel() : (sound.yodel(0.7), setTimeout(() => sound.voice(v, 0.7), 900))
              say(n, t('Hollareidulijö!'))
            } else {
              // What only this course has.
              const { pit, soft } = look
              const fx: Record<SpecialMoment | FallMoment | 'slow' | 'tow', () => void> = {
                slow: () => (sound.squelch(), ctl.rumble(30, 0.4), scene?.burst(mine, [soft.dust], 8)),
                fall: () => (sound.fall(), ctl.rumble(60), say(n, t(pit.says))),
                splash: () => (sound.splash(), ctl.rumble(90, 0.8), scene?.burst(mine, pit.splash, 30)),
                plop: () => (sound.land(), ctl.rumble(90, 0.8), scene?.burst(mine, pit.splash, 16)),
                hooked: () => (sound.reel(), say(n, t('Aloisius has you on the hook'))),
                back: () => say(n, t('Luja, sog i!')),
                pad: () => (sound.whoosh(), scene?.burst(mine, ['#ffd24a', '#ff8a2b'], 8)),
                rolled: () => (sound.crack(), ctl.rumble(120, 1), scene?.kick(1, n), say(n, cry(look.roller?.says))),
                swung: () => (sound.bump(), sound.boing(), ctl.rumble(120, 1), scene?.kick(1, n), say(n, cry(look.pendulum?.says))),
                gust: () => sound.gust(),
                bounce: () => (sound.boing(), scene?.burst(mine, ['#f4d35e', '#e0b040'], 14)),
                surf: () => (sound.whoosh(), scene?.burst(mine, ['#ffffff', '#8fd3e0'], 16), say(n, t('Surf’s up!'))),
                disc: () => (sound.whoosh(), say(n, t('Flung ahead!'))),
                telemark: () => (sound.cheer(), ctl.rumble(60), say(n, t('{n} m, Telemark!', { n: flew[n] }), true)),
                cheese: () => (sound.splat(), ctl.rumble(50), scene?.kick(0.6, n), scene?.burst(mine, ['#f6d365', '#fbe9ae'], 14), say(n, t('Through the holes!'))),
                crunch: () => (sound.crack(), ctl.rumble(120, 1), scene?.kick(1, n), say(n, t('Cracked like a nut'))),
                honk: () => (sound.honk(), sound.bump(), ctl.rumble(70, 0.8), scene?.kick(0.7, n), say(n, cry(look.jam?.says))),
                siren: () => (sound.siren(), say(n, cry(look.jam?.opens))),
                barrier: () => (sound.crack(), sound.bump(), ctl.rumble(90, 0.9), scene?.kick(0.8, n), scene?.burst(mine, ['#d8303c', '#ffffff', '#e0b040'], 14), say(n, cry(look.toll?.says))),
                rock: () => (sound.fence(), ctl.rumble(60, 0.8), scene?.kick(0.6, n), scene?.burst(mine, ['#8b8a90', '#5f5d64'], 10), say(n, cry(look.blast?.shut))),
                blast: () => (ctl.rumble(200, 1), scene?.burst(mine, ['#ffb52e', '#ff6a2a', '#6b6870', '#fff0c0'], 40), say(n, cry(look.blast?.says), true)),
                boom: () => (sound.boom(), ctl.rumble(60, 0.5), scene?.kick(0.5, n)),
                slide: () => (sound.whoosh(true), say(n, t('Huiii!'))),
                train: () => (sound.honk(), sound.crack(), ctl.rumble(140, 1), scene?.kick(1, n), say(n, cry(look.train?.says))),
                seared: () => (sound.squelch(), sound.crack(), ctl.rumble(120, 1), scene?.kick(0.9, n), scene?.burst(mine, ['#ffb52e', '#ff6a2a', '#8f4a1f'], 16), say(n, cry(look.bar?.says))),
                stamped: () => (sound.boom(), ctl.rumble(180, 1), scene?.kick(1.2, n), say(n, cry(look.press?.says), true)),
                bumper: () => (sound.boing(), sound.bell(2), ctl.rumble(50, 0.9), scene?.kick(0.5, n), scene?.burst(mine, ['#ffe14d', '#ff5a8a', '#6ad8ff'], 10), say(n, cry(look.bumper?.says))),
                launch: () => {
                  sound.whoosh(true)
                  ctl.rumble(120, 0.9)
                  scene?.burst(mine, ['#ffffff', '#ffb52e', '#c9ccd0'], 26)
                  tookOff[n] = rt.drivers[n].kart.s
                  say(n, cry(look.launch?.says))
                },
                tow: () => (sound.whoosh(false, 0.6), say(n, t('Slipstream!'))),
                flood: () => (sound.splash(), ctl.rumble(60, 0.6), scene?.burst(mine, ['#ffffff', look.flood!.water], 26), say(n, cry(look.flood?.says))),
                alarm: () => (sound.boom(), ctl.rumble(150, 0.5), scene?.kick(0.4, n), say(n, cry(look.chase?.warns), true)),
                swept: () => (sound.boom(), sound.squelch(), ctl.rumble(200, 1), scene?.kick(1.2, n), scene?.burst(mine, ['#ffffff', '#dfe9f6'], 40), say(n, cry(look.chase?.says))),
                struck: () => (sound.boom(), sound.crack(), ctl.rumble(180, 1), scene?.kick(1.1, n), scene?.burst(mine, look.strike!.burst, 26), say(n, cry(look.strike?.says))),
                ring: () => (sound.bell(3), sound.whoosh(), ctl.rumble(30, 0.4), scene?.burst(mine, ['#a2571d', '#ffffff', '#e0b040'], 18), say(n, t('Straight through the Brezn!'))),
                thump: () => (sound.crack(), ctl.rumble(120, 1), scene?.kick(1, n), say(n, t('Trumpf!'))),
              }
              fx[h.m]()
            }
            return
          case 'flower':
            sound.flower(me?.flowers ?? 0)
            return scene?.burst(mine, ['#f7a8c4', '#ffffff', '#f0b429'], 6)
          case 'cow':
            sound.voice(look.crosser.voice)
            ctl.rumble(120, 1)
            scene?.kick(1, n)
            return say(n, t(look.crosser.says))
          case 'bump':
            sound.bump()
            ctl.rumble(18)
            return
          case 'lap': {
            const last = h.lap === raceRef.current.laps
            sound.lap(last)
            sound.hurry ||= last
            return say(n, last ? t('Letzte Rundn!') : t('Lap {n}', { n: h.lap }), true)
          }
          case 'start':
            sound.whoosh(true)
            ctl.rumble(80, 0.8)
            return say(n, t('Flying start!'))
          case 'finish':
            sound.finish(rt.order().indexOf(mine))
            return
          case 'event': {
            const { e } = h
            const [vol, pan] = heard(e.r)
            const seat = rt.drivers.findIndex((d) => d.racer === e.r), by = e.t === 'hit' ? rt.drivers.findIndex((d) => d.racer === e.by) : -1
            const all = (own: string, others: string) => ctls.forEach((_, n) => (n === seat ? own && say(n, own) : say(n, others)))
            if (e.t === 'use') {
              const own = seat >= 0
              if (e.item === 'glocke') {
                sound.clang(Math.max(vol, 0.15), pan)
                scene?.ring(e.r)
              } else if (e.item === 'schnupf') {
                sound.sneeze(vol, pan)
                if (vol > 0.3) scene?.burst(e.r, ['#6b4a2a', '#8c6b45'], 8)
              } else if (e.item === 'foehn') {
                sound.whoosh(true, vol, pan)
              } else if (e.item === 'edelweiss') sound.yodel(vol, pan)
              else if (e.item === 'radi') {
                sound.fuse(Math.max(vol, 0.15), pan)
                if (own) scene?.kick(0.8, seat), ctls[seat].rumble(250, 1)
                all(t('Hold on tight!'), t('{name} is coming by Radi', { name: name(e.r) }))
              }
              else if (e.item === 'mass') {
                sound.prost(own ? 1 : 0.6, pan)
                all('', t('{name} buys a round. Prost!', { name: name(e.r) }))
              } else if (e.item === 'blasmusi') {
                sound.count(0)
                all(t('The band is on its way to the leader'), t('{name} sent the band after the leader', { name: name(e.r) }))
              } else if (e.item === 'dackel') sound.bark(vol, pan)
              else if (e.item === 'hendl') sound.crow(vol, pan)
              else if (e.item === 'senf') sound.squelch()
              else if (e.item !== 'hakl') sound.throwIt(vol, pan)
              return
            }
            // Whom it is about, by seat; -1 for anyone not on this device.
            const doer = rt.drivers.findIndex((d) => d.racer === e.by)
            if (e.t === 'guard') {
              sound.bark(Math.max(vol, 0.1), pan)
              if (seat >= 0) say(seat, t('Your Dackl bit it off'))
              if (doer >= 0 && doer !== seat) say(doer, t('{name}’s Dackl was quicker', { name: name(e.r) }))
              return
            }
            if (e.t === 'pull') {
              if (doer >= 0) sound.whoosh(true), say(doer, e.r < 0 ? t('Nobody there to hook') : t('{name} is on your finger', { name: name(e.r) }))
              if (e.r >= 0) scene?.rope(e.by, e.r)
              if (seat >= 0) sound.spin(), ctls[seat].rumble(120, 1), say(seat, t('{name} pulled you back', { name: name(e.by) }))
              return
            }
            if (e.t === 'snatch') {
              const [near, side] = heard(e.by)
              sound.whip(doer >= 0 || seat >= 0 ? 1 : near, side)
              if (doer >= 0) say(doer, e.r < 0 ? t('Nobody has anything to take') : t('{item}, courtesy of {name}', { item: t(ITEMS[itemIndex(e.item)].name), name: name(e.r) }))
              if (seat >= 0) say(seat, t('{name} whipped away your {item}', { name: name(e.by), item: t(ITEMS[itemIndex(e.item)].name) }))
              return
            }
            // hit
            if (e.kind === 'cow') sound.voice(look.crosser.voice, vol, pan)
            else if (e.kind !== 'glocke') sound.splat(vol, pan)
            sound.spin(vol * 0.9, pan)
            const v = raceRef.current.racers[e.r]?.driver
            if (v && vol > 0.05) setTimeout(() => sound.voice(v, vol * 0.8, pan), 380)
            if (vol > 0.1)
              scene?.burst(e.r, e.kind === 'knoedel' ? ['#f4e6b8', '#7a9a3a'] : e.kind === 'wurst' ? ['#f7f3e6', '#d9b23a'] : e.kind === 'brezn' ? ['#a8561f', '#ffffff'] : e.kind === 'haut' ? ['#efe3cc', '#fbf7ea', '#4f9a3c'] : e.kind === 'radi' ? ['#fbf8ee', '#4f9a3c', '#ff7a1e'] : e.kind === 'hendl' ? ['#c2571d', '#ffffff', '#1f5c40'] : e.kind === 'filzl' ? ['#f7f2e4', '#1f5fae'] : ['#ffd24a', '#ffffff'])
            if (seat >= 0) {
              ctls[seat].rumble(160, 1)
              scene?.kick(1, seat)
              if (e.kind !== 'cow') say(seat, by === seat ? t('Your own {thing}!', { thing: t(HIT_BY[e.kind]) }) : t('{name}’s {thing} got you', { name: name(e.by), thing: t(HIT_BY[e.kind]) }))
            }
            if (by >= 0 && by !== seat && e.kind !== 'cow') say(by, t('Your {thing} got {name}', { thing: t(HIT_BY[e.kind]), name: name(e.r) }))
          }
        }
      }

      const labels = ctls.map((_, n) =>
        race.racers.map((r, i) => {
          const d = document.createElement('span')
          d.className = `kt-tag${r.team !== undefined ? ' team' : r.bot ? ' bot' : ''}`
          d.textContent = r.name
          d.hidden = true
          d.style.setProperty('--c', r.team !== undefined ? TEAMS[r.team].color : driver(r.driver).color)
          if (i !== rt.drivers[n]?.racer) els.current[n].tags?.append(d)
          return d
        }),
      )

      let raf = 0, before = performance.now(), hudAt = 0, seen: unknown = null, heardAt = before, lastCount: number | null = null, told = rt.left !== null
      const movedAt = ctls.map(() => 0), rolling = ctls.map(() => false), tickAt = ctls.map(() => 0)
      const step = (now: number, draw: boolean) => {
        const dt = Math.min(0.1, Math.max(0, (now - before) / 1000))
        before = now
        const over = raceRef.current.results !== null, paused = raceRef.current.pausedAt != null
        if (over) rt.autopilot = true
        rt.update(dt, ...ctls.map((c) => c.poll(dt)))
        if (rt.slots !== seen) (seen = rt.slots), (heardAt = now)
        if (!draw) return
        const order = rt.order()
        if (scene) {
          if (!rt.drivers.length) scene.follow(order[0])
          scene.frame(dt)
          labels.forEach((list, n) =>
            list.forEach((l, i) => {
              if (i === rt.drivers[n]?.racer) return
              const p = scene!.project(i, n)
              l.hidden = !p || rt.ms < -2500
              if (p) l.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.6, 1 - p.d / 90).toFixed(2)})`
            }),
          )
        }
        // countdown
        const count = rt.ms < 900 ? (rt.ms >= 0 ? 0 : rt.ms > -3000 ? Math.ceil(-rt.ms / 1000) : null) : null
        if (count !== lastCount) {
          if (count !== null) {
            sound.count(count)
            ctls.forEach((c) => c.rumble(count ? 20 : 60))
          }
          lastCount = count
        }
        // Somebody is home: from here on there is a limit, and nobody should be surprised by it.
        if (!told && rt.left !== null) {
          told = true
          const first = Object.keys(raceRef.current.finished).map(Number).filter((i) => !race.racers[i].bot).sort((a, b) => raceRef.current.finished[a] - raceRef.current.finished[b])[0]
          rt.drivers.forEach((d, n) => d.finishedMs === null && say(n, t('{name} is home. {n} seconds left!', { name: name(first), n: Math.round(rt.left! / 1000) })))
        }
        const seenKarts = ctls.map((_, n) => rt.shown[watched(n)]), first = seenKarts[0]
        sound.playing = rt.ms > 300 && (!rt.drivers.length || rt.drivers.some((d) => d.finishedMs === null)) && !over && !paused
        let band = 0
        for (const s of rt.shots) if (SHOT_TYPES[s.type] === 'blasmusi') for (const me of seenKarts) if (me) band = Math.max(band, 1 - Math.hypot(s.x - me.x, s.z - me.z) / 70)
        sound.drive({
          v: first?.v ?? 0,
          drift: seenKarts.some((k) => k?.drift && !k.air),
          boost: !!first?.boosting,
          deep: rt.mine >= 0 && ['bulldog', 'barrel', 'log'].includes(race.racers[rt.mine].vehicle),
          on: rt.ms > -4000 && !over && !paused,
          band: Math.max(0, band),
        })
        const items = ctls.map((ctl, n) => {
          const it = rt.item(n), knob = els.current[n]?.knob, kart = rt.drivers[n]?.kart
          if (rt.ms < 0 || ctl.input.gas || (kart?.v ?? 0) > 2) movedAt[n] = rt.ms
          if (it === 'rolling') {
            if (now > tickAt[n]) (tickAt[n] = now + 90), sound.tick()
            rolling[n] = true
          } else if (rolling[n]) {
            rolling[n] = false
            if (it) sound.gotItem()
          }
          if (knob) {
            const s = ctl.stick
            knob.classList.toggle('held', !!s)
            ;(knob.firstElementChild as HTMLElement).style.transform = s ? `translate(${s.dx}px,${s.dy}px)` : ''
          }
          return it
        })
        if (now - hudAt < 90) return
        hudAt = now
        const ours = rt.drivers.map((d) => d.racer)
        drawMap(restMap.current, rt, ours)
        const sides = race.racers[0]?.team === undefined ? null : teamPoints(race.racers, (i) => POINTS[order.indexOf(i)] ?? 0)
        setHuds(
          ctls.map((ctl, n) => {
            const d = rt.drivers[n], me = seenKarts[n], it = items[n]
            drawMap(els.current[n]?.map ?? null, rt, d ? [d.racer] : [])
            return {
              place: d ? order.indexOf(d.racer) + 1 : 0,
              order,
              lap: Math.max(1, Math.min(raceRef.current.laps, me?.lap ?? 1)),
              ms: d?.finishedMs ?? rt.ms,
              count,
              item: it === 'rolling' ? 'rolling' : it?.id ?? null,
              uses: it && it !== 'rolling' ? it.uses : 0,
              flowers: me?.flowers ?? 0,
              foam: !!d && !!me?.foam,
              lost: !session.isHost && now - heardAt > 2500,
              finished: !!d && d.finishedMs !== null,
              drift: me?.drift ? me.tier : -1,
              idle: !!d && d.finishedMs === null && !over && rt.ms - movedAt[n] > 2500,
              padGone: ctl.padGone,
              left: rt.left,
              sides,
              wrongWay: !!me && me.v > 3 && Math.cos(me.dir - Math.atan2(rt.track.spotAt(me.s).tx, rt.track.spotAt(me.s).tz)) < -0.4,
            }
          }),
        )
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
        ctls.forEach((c) => c.dispose())
        timers.forEach(clearTimeout)
        rt.dispose()
        scene?.dispose()
        canvas.remove()
        labels.flat().forEach((l) => l.remove())
        setShouts([])
        runtime.current = null
        rebind.current = () => {}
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

  const over = race.results !== null
  const host = view.players.find((p) => p.id === view.hostId)?.name ?? t('the host')
  const lead = huds[0] ?? EMPTY
  const tools = (
    <div className="kt-tools">
      <button
        className="kt-tool"
        aria-label={t(muted ? 'Turn sound on' : 'Mute')}
        onClick={() => {
          sound.unlock()
          sound.setMuted(!muted)
        }}
      >
        <Speaker off={muted} />
      </button>
      <button className="kt-tool" aria-label={t('Menu')} onClick={onMenu}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )

  return (
    <div className={`kt-race stick-${side} ${count > 1 ? 'split' : ''} ${over ? 'over' : ''}`} ref={box}>
      {rects.slice(0, count).map((rect, n) => (
        <Pane
          key={n}
          rect={rect}
          els={(els.current[n] ??= { box: null, tags: null, map: null, knob: null })}
          race={race}
          racer={own[n] ? race.racers.indexOf(own[n]) : -1}
          split={count > 1}
          hud={huds[n] ?? EMPTY}
          shout={shouts[n] ?? null}
          device={hands[n]?.device ?? 'keys'}
          half={hands[n]?.half ?? 'all'}
          side={side}
          ready={ready}
          tools={n === (count > 1 && wide ? 1 : 0) ? tools : null}
        />
      ))}
      {count === 3 && wide && !over && (
        <div className="kt-rest">
          <Standings race={race} order={lead.order} me={view.me} />
          <canvas ref={restMap} width={200} height={200} className="kt-map" aria-label={t('Map of the course')} />
        </div>
      )}
      {!ready && <p className="kt-loading">{t('Bringing out the cows…')}</p>}
      {broken && <p className="kt-loading">{t('This browser can’t draw 3D graphics (WebGL). Try another one, or switch on hardware acceleration.')}</p>}
      {lead.lost && !over && <div className="kt-note">{t('No signal from {name}. Drive on, your race still counts.', { name: host })}</div>}
    </div>
  )
}

function Standings({ race, order, me }: { race: Race; order: number[]; me: string }) {
  return (
    <ol className={`kt-order ${order.length > 8 ? 'many' : ''}`} aria-label={t('Standings')}>
      {order.map((i) => (
        <li key={i} className={ownerOf(race.racers[i]?.id ?? '') === me ? 'me' : ''}>
          {race.racers[i]?.team !== undefined && <TeamMark of={race.racers[i].team!} />}
          {race.racers[i] && <Pic of={`face:${race.racers[i].driver}`} />}
          {race.racers[i]?.name}
        </li>
      ))}
    </ol>
  )
}

interface PaneProps {
  rect: Rect
  els: Els
  race: Race
  /** Whose picture this is, or -1 when only watching. */
  racer: number
  split: boolean
  hud: Hud
  shout: Shout | null
  device: Device
  half: KeyHalf
  /** Where the steering stick is, for touch. */
  side: Side
  ready: boolean
  tools: ReactNode
}
/** One driver's part of the screen: everything that is drawn over their picture. */
function Pane({ rect, els, race, racer, split, hud, shout, device, half, side, ready, tools }: PaneProps) {
  const watching = racer < 0, me = race.racers[racer], over = race.results !== null
  const rollIcon = hud.item === 'rolling' ? ITEMS[Math.floor(hud.ms / 90 + 1e6) % ITEMS.length].id : hud.item
  const full = hud.item && hud.item !== 'rolling' ? ITEMS[itemIndex(hud.item)] : null
  const pc = (v: number) => `${v * 100}%`
  // Only pictures at the edge of the screen have to make room for a notch.
  const style = {
    left: pc(rect.x), top: pc(rect.y), width: pc(rect.w), height: pc(rect.h),
    ...(rect.y > 0 && { '--safe-t': '0px' }), ...(rect.y + rect.h < 0.99 && { '--safe-b': '0px' }),
    ...(rect.x > 0 && { '--sl': '12px' }), ...(rect.x + rect.w < 0.99 && { '--sr': '12px' }),
  } as CSSProperties
  return (
    <section className={`kt-pane dev-${device}`} style={style} ref={(e) => void (els.box = e)} aria-label={split && me ? me.name : undefined}>
      <div ref={(e) => void (els.tags = e)} className="kt-tags" aria-hidden />
      {hud.foam && <Foam />}

      {!over && (
        <>
          <div className="kt-hud kt-tl">
            {!watching && (
              <div className="kt-place" aria-label={t('Place {n}', { n: hud.place })}>
                <b>{hud.place}</b>
                <sup className={lang === 'en' ? undefined : 'low'}>{ending(hud.place)}</sup>
              </div>
            )}
            <div className="kt-laps">
              <span>
                {t('Lap {n}/{all}', { n: hud.lap, all: race.laps })}
              </span>
              <span className="kt-time">{clock(hud.ms)}</span>
            </div>
            {hud.left !== null && !hud.finished && !watching && (
              <div className={`kt-left ${hud.left < 10_000 ? 'soon' : ''}`} role="timer">
                {t('Time left: {time}', { time: short(hud.left) })}
              </div>
            )}
            {!watching && <Wreath n={hud.flowers} />}
          </div>
          <div className="kt-hud kt-tr">
            <canvas ref={(e) => void (els.map = e)} width={200} height={200} className="kt-map" aria-label={t('Map of the course')} />
            {tools}
            {hud.sides && hud.ms > 0 && <TeamScore points={hud.sides} mine={me?.team} />}
          </div>
          {split && me ? (
            <span className="kt-owner" style={{ background: driver(me.driver).color }}>
              {me.name}
            </span>
          ) : (
            <Standings race={race} order={hud.order} me={me ? ownerOf(me.id) : ''} />
          )}
        </>
      )}

      {!over && !watching && (
        <div className="kt-pads">
          <button data-act="item" className={`kt-item ${full ? 'full' : ''}`} aria-label={full ? t('Use {item}', { item: t(full.name) }) : t('No item yet')}>
            {rollIcon && <Pic of={`item:${rollIcon}`} />}
            {hud.uses > 1 && <span className="kt-uses">{hud.uses}</span>}
            {!rollIcon && <span className="kt-empty">{t('Item')}</span>}
            {full && (
              <span className="kt-itemname">
                {t(full.name)}
                {BOTH_WAYS.has(full.id) && <span className="kt-ways" aria-hidden />}
              </span>
            )}
          </button>
          <button data-act="drift" className={`kt-drift ${hud.drift >= 0 ? `t${hud.drift}` : ''}`}>
            {t('Drift')}
          </button>
        </div>
      )}
      {!over && !watching && (
        <div ref={(e) => void (els.knob = e)} className="kt-stick" aria-hidden>
          <i />
        </div>
      )}

      {ready && hud.count === null && hud.ms < 0 && !watching && <Briefing device={device} half={half} side={side} team={me?.team} />}
      {hud.count !== null && !over && (
        <div className="kt-count" key={hud.count} role="status">
          {t(COUNT[hud.count])}
        </div>
      )}
      {shout && !over && (
        <div key={shout.id} className={`kt-shout ${shout.big ? 'big' : ''}`} role="status">
          {shout.text}
        </div>
      )}
      {hud.padGone && !over && !hud.finished ? (
        <div className="kt-shout">{t('Gamepad lost. Press a button on it, or choose something else in the menu.')}</div>
      ) : (
        hud.idle && !hud.count && !shout && <div className="kt-shout">{device === 'keys' ? t('Hold {key} to drive', { key: half && half !== 'all' ? LAYOUTS[half].up : '↑' }) : t(device === 'pad' ? 'Hold the right trigger to drive' : side === 'left' ? 'Push your left thumb forward to drive' : 'Push your right thumb forward to drive')}</div>
      )}
      {hud.wrongWay && !hud.finished && <div className="kt-shout big">{t('Umdrehn!')}</div>}
      {hud.finished && !over && <div className="kt-note">{t('You came in {place}. Waiting for the others to get home.', { place: place(hud.place) })}{hud.left !== null && ` ${t('Time left: {time}', { time: short(hud.left) })}`}</div>}
      {watching && !over && <div className="kt-note">{t('You’re watching {name}. You drive in the next race.', { name: race.racers[hud.order[0]]?.name ?? '' })}</div>}
    </section>
  )
}

export const COUNT = ['Auf geht’s!', 'Drei', 'Zwoa', 'Oans']

export function Briefing({ device, half, side, team }: { device: Device; half: KeyHalf; side: Side; team?: Team }) {
  const left = side === 'left'
  const keys = half && half !== 'all' ? LAYOUTS[half] : { ...LAYOUTS.arrows, drift: 'Shift', item: 'Space' }
  const rows =
    device === 'touch'
      ? [[t(left ? 'Left thumb' : 'Right thumb'), t('push forward to drive, sideways to steer')], [t(left ? 'Right thumb' : 'Left thumb'), t('hold to drift, let go to boost')], [t('Item button'), t('throw; swipe it down to throw backwards')], [t(left ? 'Pull left thumb back' : 'Pull right thumb back'), t('brake, then reverse')]]
      : device === 'pad'
        ? [[t('Right trigger or A'), t('accelerate')], [t('Stick'), t('steer')], [t('Shoulder buttons'), t('hold to drift, let go to boost')], [t('X, Y or B'), t('throw item; with stick down, backwards')], [t('Left trigger'), t('brake, then reverse')]]
        : [[keys.up, t('accelerate')], [keys.steer, t('steer')], [t(keys.drift), t('hold to drift, let go to boost')], [t(keys.item), t('throw item')], [keys.down, t('brake, or throw backwards')]]
  const all = [...(team === undefined ? [] : [[t('You drive for'), t(TEAMS[team].name)]]), ...rows, [t('Flying start'), t('wait for “Drei”, then go, as late as you dare')]]
  return (
    <dl className="kt-brief">
      {all.map(([k, v]) => (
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
    <svg className={`kt-wreath ${n >= 10 ? 'full' : ''}`} viewBox="0 0 84 84" role="img" aria-label={t('{n} of 10 flowers in your wreath', { n })}>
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
      <i key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.r * 1.25}cqmin`, height: `${b.r * 1.25}cqmin`, animationDelay: `${(i % 7) * 0.05}s` }} />
    ))}
  </div>
)

const Speaker = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
    {off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
  </svg>
)

function drawMap(c: HTMLCanvasElement | null, rt: RaceRuntime, ours: number[]) {
  const x = c?.getContext('2d')
  if (!x) return
  const o = outline(rt.track)
  x.clearRect(0, 0, 200, 200)
  x.drawImage(o.picture(), 0, 0)
  const dot = (i: number, r: number) => {
    const s = rt.shown[i], [px, py] = o.at(s.x, s.z)
    x.beginPath()
    x.arc(px, py, r, 0, 7)
    const { team, driver: who } = rt.race.racers[i]
    x.fillStyle = team === undefined ? driver(who).color : TEAMS[team].color
    x.fill()
    x.lineWidth = ours.includes(i) ? 5 : 2.5
    x.strokeStyle = ours.includes(i) ? '#f0b429' : '#fbfaf2'
    x.stroke()
  }
  rt.shown.forEach((_, i) => !ours.includes(i) && dot(i, 7.5))
  ours.forEach((i) => dot(i, 11))
}
