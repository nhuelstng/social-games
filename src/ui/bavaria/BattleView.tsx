// A battle on this device: picture, picking and sending, and everything around the edge.
import { useEffect, useMemo, useRef, useState } from 'react'
import { LOCAL_MODE } from '../../app/store'
import { BattleRuntime } from '../../game/bavaria/battle'
import { plan } from '../../game/bavaria/bot'
import {
  AGES, BUILDING_IDS, buildingCost, type BuildingId, BUILDINGS, type Cost, PEOPLES, POWER_AGE, POWER_COST, POWERS, raises, RES, type Res, TECHS, TECH_IDS, techAge, type UnitId, UNITS, WONDER_S,
} from '../../game/bavaria/catalog'
import { CARRY, HZ, isMade, type QueueKey, type Sim, type SimEvent, type Unit } from '../../game/bavaria/sim'
import type { Battle, BvView, Cmd } from '../../game/bavaria/types'
import { formatClock } from '../hooks'
import { sound } from '../kart/audio'
import { loadFont } from '../kart/kit'
import { Volume } from '../kart/Volume'
import { isHost } from '../party/kit'
import type { GameRoomProps } from '../Room'
import { advice } from './advice'
import { Arms, Icon, type IconName, PowerIcon } from './art'
import { RULES } from './BvRoom'
import { Hands } from './input'
import { LittleMap } from './LittleMap'
import { onPics, picOf, takePics } from './pics'
import { BattleScene, COLORS } from './scene'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:bv:${code}`
const HINTS = 'sg:bv:hints'
const wantsHints = () => {
  try {
    return localStorage.getItem(HINTS) !== 'off'
  } catch {
    return true
  }
}

type Mode = { k: 'place'; b: BuildingId } | { k: 'power' } | { k: 'rally'; b: number } | null
interface Note {
  id: number
  text: string
  bad?: boolean
  at?: { x: number; y: number }
}
export interface BvHandle {
  runtime: BattleRuntime
  scene: BattleScene | null
  pick: (ids: number[]) => void
  auto: boolean
}

export function BattleView({ room, view, run, menu, onMenu }: { room: GameRoomProps; view: BvView; run: Battle; menu: boolean; onMenu: (on: boolean) => void }) {
  const { session } = room, status = room.snap.status
  const box = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null), frameEl = useRef<HTMLDivElement>(null)
  const game = useRef<BvHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [, redraw] = useState(0)
  const [picked, setPicked] = useState<number[]>([])
  const [mode, setModeState] = useState<Mode>(null)
  const [building, setBuilding] = useState(false)
  const [framing, setFraming] = useState(false)
  const [running, setRunning] = useState(false)
  const [trade, setTrade] = useState<Res | null>(null)
  const [touch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches)
  const [notes, setNotes] = useState<Note[]>([])
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null)
  const [hints, setHints] = useState(wantsHints)
  const now = useRef({ run, view, picked, mode, framing, running, touch, building })
  now.current = { run, view, picked, mode, framing, running, touch, building }
  const api = useRef<{ say: (n: Omit<Note, 'id'>) => void; key: (e: KeyboardEvent) => boolean }>({ say: () => {}, key: () => false })
  const slot = run.sides.findIndex((x) => x.id === view.me), side = run.sides[slot], color = COLORS[Math.max(0, slot)]

  const setMode = (m: Mode) => {
    const g = game.current
    if (g?.scene) (g.scene.ghost = null), (g.scene.aim = null)
    now.current.mode = m
    setModeState(m)
  }
  const pick = (ids: number[]) => {
    const g = game.current
    if (g?.scene) g.scene.selected = new Set(ids)
    now.current.picked = ids
    setPicked(ids)
    setBuilding(false)
    setRunning(false)
    if (now.current.mode) setMode(null)
  }
  const send = (c: Cmd) => game.current?.runtime.command(c)

  useEffect(() => {
    game.current?.runtime.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
  }, [run, view.players])
  useEffect(() => onPics(() => redraw((n) => n + 1)), [])

  // ---------- the battle ----------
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
      const { run, view } = now.current, el = box.current!, gfx = new URLSearchParams(location.search).get('gfx')
      const rt = new BattleRuntime(run, {
        rt: session.rt, isHost: session.isHost, me: view.me, send: (i) => session.send(i),
        load: () => store.getItem(saveKey(view.code)),
        save: (s) => {
          try {
            store.setItem(saveKey(view.code), s)
          } catch {
            /* the battle just can't survive a reload */
          }
        },
      })
      rt.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
      const handle: BvHandle = { runtime: rt, scene: null, pick, auto: false }
      game.current = handle
      ;(window as unknown as { __bv?: BvHandle }).__bv = handle
      const me = () => rt.slot, canvas = document.createElement('canvas')
      canvas.className = 'bv-canvas'
      el.prepend(canvas)

      let noteId = 0, shoutId = 0, stopPics = () => {}
      const say = (n: Omit<Note, 'id'>) => {
        const id = ++noteId
        setNotes((l) => [...l.filter((x) => x.text !== n.text), { ...n, id }].slice(-3))
        setTimeout(() => !dead && setNotes((l) => l.filter((x) => x.id !== id)), 6000)
      }
      const call = (text: string) => {
        const id = ++shoutId
        setShout({ id, text })
        setTimeout(() => !dead && setShout((s) => (s?.id === id ? null : s)), 2600)
      }
      api.current.say = say

      // ---------- sounds and words ----------
      const heard = new Map<string, number>()
      const often = (key: string, ms: number) => {
        const t = performance.now()
        if (t - (heard.get(key) ?? -1e9) < ms) return false
        heard.set(key, t)
        return true
      }
      const loud = (x: number, y: number) => {
        const s = handle.scene
        if (!s || !s.visible(x, y)) return 0
        return Math.max(0, 1 - Math.hypot(x - s.at.x, y - s.at.z) / 26)
      }
      rt.onReset = () => {
        if (handle.scene) handle.scene.reset()
      }
      rt.onEvent = (e: SimEvent) => {
        handle.scene?.happen(e)
        const mine = 'own' in e && e.own === me(), who = 'own' in e ? now.current.run.sides[e.own] : null
        switch (e.e) {
          case 'shot': {
            const v = loud(e.x, e.y)
            if (e.k === 'boeller') return v > 0.05 && often('boom', 300) ? sound.boom() : undefined
            return v > 0.1 && often('shot', 90) ? sound.throwIt(v * 0.35) : undefined
          }
          case 'blow': {
            const v = loud(e.x, e.y)
            return v > 0.1 && often('blow', 130) ? (UNITS[e.k].cls === 'myth' ? sound.splat(v * 0.7) : sound.land(v * 0.55)) : undefined
          }
          case 'die':
            if (mine && now.current.picked.includes(e.id)) {
              const rest = now.current.picked.filter((i) => i !== e.id)
              now.current.picked = rest
              setPicked(rest)
              handle.scene?.selected.delete(e.id)
            }
            if (loud(e.x, e.y) > 0.1 && UNITS[e.k].cls === 'myth') sound.gust()
            return
          case 'fall':
            if (now.current.picked[0] === e.id) pick([])
            if (loud(e.x, e.y) > 0.05 || mine) sound.crack()
            if (mine) say({ text: `Lost: ${BUILDINGS[e.k].name}`, bad: true, at: e })
            return
          case 'built':
            if (e.k === 'wunder') {
              call(mine ? 'Your wonder stands!' : `${who!.name} finished a wonder!`)
              say({ text: `${PEOPLES[who!.people].wonder} has to stand for ${WONDER_S / 60} minutes`, bad: !mine, at: e })
              return sound.lap(true)
            }
            if (mine) say({ text: `Finished: ${BUILDINGS[e.k].name}`, at: e }), sound.fence()
            return
          case 'raised': {
            if (!mine) return
            const c = UNITS[e.k].cls
            if (c === 'myth') return call(`${UNITS[e.k].name}!`), sound.voice(e.k === 'wolpertinger' ? 'wolpi' : e.k === 'krampus' ? 'kramperl' : e.k === 'habergeiss' ? 'mankei' : 'zenzi')
            return e.k === 'dackl' ? sound.bark(0.6) : c === 'horse' ? sound.hop() : sound.tick()
          }
          case 'age':
            if (mine) return call(AGES[e.age - 1].name), sound.lap(true)
            return say({ text: `${who!.name} reached the ${AGES[e.age - 1].name}` })
          case 'tech':
            return mine ? (say({ text: `${TECHS[e.k].name}, level ${e.level}` }), sound.gotItem()) : undefined
          case 'beds':
            return mine ? say({ text: 'No beds left: build a farmhouse', bad: true }) : undefined
          case 'raid':
            if (!mine) return
            say({ text: 'We are under attack!', bad: true, at: e })
            navigator.vibrate?.(80)
            return sound.clang(0.8)
          case 'power': {
            const near = loud(e.x, e.y) > 0 || mine
            if (!near) return
            call(POWERS[e.k].name)
            if (e.k === 'freibier') return sound.prost()
            if (e.k === 'lawine') return sound.whoosh(true), sound.boom()
            if (e.k === 'wolfauslassen') return [0, 160, 320, 480].forEach((t, i) => setTimeout(() => sound.bell(((i % 3) + 1) as 1 | 2 | 3), t))
            if (e.k === 'schnuerlregen') return sound.gust()
            if (e.k === 'kernoel') return sound.squelch()
            if (e.k === 'fugger') return sound.gotItem()
            return sound.cheer()
          }
          case 'shrine':
            return mine ? (say({ text: 'The shrine is yours. It will tell you stories.', at: e }), sound.bell(2)) : undefined
          case 'out':
            if (mine) return call('Your village has fallen'), sound.finish(5)
            return call(`${who!.name} is out`), sound.cheer()
        }
      }

      // ---------- picking and sending ----------
      const mineOf = (ids: number[]) => ids.map((i) => rt.sim!.unit(i)).filter((u): u is Unit => !!u && u.own === me())
      const order = (px: number, py: number) => {
        const s = handle.scene!, sim = rt.sim!, { picked, running } = now.current, team = mineOf(picked)
        const house = picked.length === 1 ? sim.building(picked[0]) : undefined
        const p = s.ground(px, py), foe = s.unitAt(px, py, false, me()), b = foe ? null : s.houseAt(px, py), node = foe || b ? -1 : s.nodeUnder(px, py)
        const t = foe && sim.foes(foe.own, me()) ? foe.id : b ? b.id : node >= 0 ? -(node + 1) : 0
        if (house && house.own === me()) {
          send({ c: 'rally', b: house.id, x: p.x, y: p.y, t: b && b.id !== house.id ? b.id : t < 0 ? t : 0 })
          return s.mark(p.x, p.y, false)
        }
        if (!team.length) return
        const hostile = t > 0 && ((foe && sim.foes(foe.own, me())) || (b && sim.foes(b.own, me())))
        send({ c: 'go', ids: team.map((u) => u.id), x: p.x, y: p.y, ...(t ? { t } : {}), ...(running && !t ? { run: true } : {}) })
        s.mark(node >= 0 ? sim.land.nodes[node].x + 0.5 : p.x, node >= 0 ? sim.land.nodes[node].y + 0.5 : p.y, !!hostile)
        if (often('order', 140)) sound.tick()
      }
      const kindred = (u: Unit) => {
        const { clientWidth: w, clientHeight: h } = el
        return handle.scene!.inBox(0, 0, w, h, me()).filter((o) => o.k === u.k).map((o) => o.id)
      }
      const ghostAt = (px: number, py: number, k: BuildingId) => {
        const { size } = BUILDINGS[k], p = handle.scene!.ground(px, py), x = Math.round(p.x - size / 2), y = Math.round(p.y - size / 2)
        handle.scene!.ghost = { k, x, y, ok: rt.sim!.fits(me(), k, x, y) }
      }
      const place = (more: boolean) => {
        const g = handle.scene?.ghost, sim = rt.sim!
        if (!g) return
        if (!g.ok) return say({ text: 'It doesn’t fit there', bad: true })
        const crew = mineOf(now.current.picked).filter((u) => u.k === 'leit')
        if (!sim.can(me(), buildingCost(now.current.run.sides[me()].people, g.k))) return say({ text: 'Not enough for that', bad: true })
        send({ c: 'build', ids: crew.map((u) => u.id), k: g.k, x: g.x, y: g.y })
        sound.fence()
        if (!more) setMode(null)
      }
      placeRef.current = () => place(false)
      const cast = (px: number, py: number) => {
        const p = handle.scene!.ground(px, py)
        send({ c: 'power', x: p.x, y: p.y })
        setMode(null)
      }
      const hands = new Hands(el, {
        tap(x, y, how, twice) {
          const s = handle.scene, sim = rt.sim
          setTouch(how === 'touch')
          if (!s || !sim) return
          const { mode, picked } = now.current
          if (mode?.k === 'place') {
            const old = s.ghost
            ghostAt(x, y, mode.b)
            const g = s.ghost!
            // A finger first shows where, a second tap on the same spot builds.
            if (how === 'mouse' || (old && old.ok && Math.abs(old.x - g.x) <= 1 && Math.abs(old.y - g.y) <= 1)) (how === 'touch' && (s.ghost = old)), place(shift)
            return
          }
          if (mode?.k === 'power') return cast(x, y)
          if (mode?.k === 'rally') return order(x, y), setMode(null)
          const own = s.unitAt(x, y, true, me()), team = mineOf(picked)
          if (own && !(how === 'touch' && team.length && s.unitAt(x, y, false, me()) && !twice)) {
            const ids = twice ? kindred(own) : shift ? [...new Set([...picked, own.id])] : [own.id]
            pick(ids)
            return sound.tick()
          }
          if (how === 'touch' && team.length) {
            const b = s.houseAt(x, y), folk = team.some((u) => u.k === 'leit')
            const job = b && b.own === me() && folk && (!isMade(b) || b.k === 'acker' || b.k === 'wirtshaus' || b.hp < sim.hpOf(b) - 1 || (b.k === 'hof' || b.k === 'stadl') && team.some((u) => u.cn >= CARRY / 2))
            if (!b || b.own !== me() || job) return order(x, y)
            return pick([b.id])
          }
          const foe = s.unitAt(x, y, false, me()), b = foe ? null : s.houseAt(x, y)
          pick(foe ? [foe.id] : b ? [b.id] : [])
          if (foe || b) sound.tick()
        },
        send(x, y) {
          setTouch(false)
          if (!handle.scene || !rt.sim) return
          if (now.current.mode) return setMode(null)
          order(x, y)
        },
        frame(x0, y0, x1, y1, done) {
          const f = frameEl.current!
          Object.assign(f.style, { display: done || x1 - x0 < 2 ? 'none' : 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` })
          if (!done || !handle.scene) return
          const list = handle.scene.inBox(x0, y0, x1, y1, me()), fighters = list.filter((u) => u.k !== 'leit' && u.k !== 'dackl')
          // Whoever draws a frame around a battle wants the fighters.
          const ids = (fighters.length ? fighters : list).map((u) => u.id)
          if (ids.length) pick(shift ? [...new Set([...now.current.picked, ...ids])] : ids), sound.tick()
          setFraming(false)
        },
        pan: (dx, dy) => handle.scene?.pan(dx, dy),
        zoom: (k, x, y) => handle.scene?.zoom(k, x, y),
        hover(x, y, how) {
          const { mode } = now.current, s = handle.scene
          if (!s || !rt.sim) return
          if (mode?.k === 'place' && how === 'mouse') ghostAt(x, y, mode.b)
          if (mode?.k === 'power') s.aim = { ...s.ground(x, y), r: POWERS[PEOPLES[now.current.run.sides[me()].people].power].radius }
        },
        framing: () => now.current.framing,
        key: (e) => api.current.key(e),
      })
      let shift = false
      const watchShift = (e: KeyboardEvent) => void (shift = e.shiftKey)
      addEventListener('keydown', watchShift)
      addEventListener('keyup', watchShift)

      // ---------- frames ----------
      let size = '', hudAt = 0, prev = performance.now(), frame = 0, begun = false
      const begin = () => {
        begun = true
        const { people } = now.current.run.sides[Math.max(0, me())]
        if (gfx !== 'off') {
          try {
            handle.scene = new BattleScene(canvas, rt, gfx === 'low')
            handle.scene.selected = new Set(now.current.picked)
          } catch (e) {
            console.error(e)
            setBroken(true)
          }
          const all = BUILDING_IDS.flatMap((b) => [b, ...raises(people, b)] as (UnitId | BuildingId)[])
          if (me() >= 0) stopPics = takePics([...new Set(all)], people, COLORS[me()])
        }
        const done = () => !dead && setReady(true)
        if (handle.scene) {
          handle.scene.resize(el.clientWidth, el.clientHeight, foot.current?.offsetHeight ?? 0)
          void handle.scene.warm().then(done)
        } else done()
      }
      const tick = (t: number) => {
        frame = requestAnimationFrame(tick)
        const dt = Math.min(0.25, (t - prev) / 1000)
        prev = t
        rt.update(dt)
        if (!rt.sim) return
        if (!begun) begin()
        hands.step(dt)
        const key = `${el.clientWidth}x${el.clientHeight}`
        if (key !== size && el.clientWidth) (size = key), handle.scene?.resize(el.clientWidth, el.clientHeight, Math.min(150, foot.current?.offsetHeight ?? 0))
        const s = handle.scene
        if (s) {
          const h = now.current.picked.length === 1 ? rt.sim.building(now.current.picked[0]) : undefined
          s.rally = h && h.own === me() && raises(now.current.run.sides[h.own].people, h.k).length ? { x: h.rx, y: h.ry } : null
          if (now.current.mode?.k === 'place' && !s.ghost && now.current.touch) ghostAt(el.clientWidth / 2, el.clientHeight * 0.42, now.current.mode.b)
          if (s.ghost) s.ghost.ok = rt.sim.fits(me(), s.ghost.k, s.ghost.x, s.ghost.y)
          s.frame(dt)
        }
        sound.playing = !rt.still && !rt.sim.s.over
        sound.drive({ v: 0, drift: false, boost: false, deep: false, on: false, band: 0 })
        if (t - hudAt > 160) {
          hudAt = t
          redraw((n) => n + 1)
        }
      }
      frame = requestAnimationFrame(tick)
      // When the host looks at another tab, no frames are drawn, but the others play on.
      let pumped = performance.now()
      const pump = setInterval(() => {
        const t = performance.now(), dt = Math.min(1.5, (t - pumped) / 1000)
        pumped = t
        if (t - rt.ranAt < 150 && !document.hidden) return
        rt.update(dt)
      }, 100)
      const auto = setInterval(() => {
        // e2e: let a mayor do my work.
        if (handle.auto && me() >= 0 && rt.sim && !rt.sim.s.over && !rt.sim.s.players[me()].out) plan(rt.sim, me(), 'hard', Math.random).forEach((c) => rt.command(c))
      }, 700)
      const bye = () => rt.keep()
      addEventListener('pagehide', bye)
      return () => {
        cancelAnimationFrame(frame)
        clearInterval(pump)
        clearInterval(auto)
        stopPics()
        removeEventListener('pagehide', bye)
        removeEventListener('keydown', watchShift)
        removeEventListener('keyup', watchShift)
        hands.dispose()
        rt.dispose()
        handle.scene?.dispose()
        canvas.remove()
        game.current = null
        sound.stopRace()
      }
    }
  }, [session, run.n])
  const placeRef = useRef(() => {})

  // ---------- what the edge of the picture shows ----------
  const g = game.current, sim = g?.runtime.sim ?? null, scene = g?.scene ?? null, s = sim?.s, p = s && slot >= 0 ? s.players[slot] : null
  // Alone with the computer, opening the menu stops the clock.
  const alone = view.players.filter((x) => x.connected).length === 1
  useEffect(() => {
    const rt = game.current?.runtime
    if (rt && session.isHost && alone) rt.setStill(menu)
  }, [menu, alone, ready])

  const units = useMemo(() => (sim ? picked.map((i) => sim.unit(i)).filter((u): u is Unit => !!u) : []), [sim, picked, s?.t])
  const house = sim && picked.length === 1 ? sim.building(picked[0]) : undefined
  const playing = !!p && !p.out && !s!.over
  const jump = (x: number, y: number) => scene?.go(x, y)
  const idle = playing ? s!.units.filter((u) => u.own === slot && u.k === 'leit' && u.o === 'idle') : []
  const army = playing ? s!.units.filter((u) => u.own === slot && UNITS[u.k].cls !== 'folk' && u.k !== 'dackl') : []
  const nextIdle = () => {
    if (!idle.length) return
    const at = idle.findIndex((u) => u.id === picked[0]), u = idle[(at + 1) % idle.length]
    pick([u.id])
    jump(u.x, u.y)
  }
  const allArmy = () => {
    if (!army.length) return
    const again = picked.length === army.length && army.every((u) => picked.includes(u.id))
    pick(army.map((u) => u.id))
    if (again) jump(army.reduce((a, u) => a + u.x, 0) / army.length, army.reduce((a, u) => a + u.y, 0) / army.length)
  }
  const goHome = () => {
    const h = s?.buildings.find((b) => b.own === slot && b.k === 'hof')
    if (h) pick([h.id]), jump(h.x + 2, h.y + 2.5)
  }

  const buttons: Btn[] = []
  const afford = (c: Cost) => !!sim && sim.can(slot, c)
  if (playing && sim && side) {
    if (house && house.own === slot && isMade(house)) {
      const full = house.queue.length >= 5
      if (house.k === 'hof' && p.age < AGES.length) {
        const cost = sim.costOf(slot, 'age'), a = AGES[p.age]
        buttons.push({ key: 'age', icon: 'age', name: a.name, about: 'New buildings and fighters.', cost, off: sim.queued(slot, 'age') ? 'On its way' : full ? 'Queue is full' : null, poor: !afford(cost), do: () => send({ c: 'age', b: house.id }) })
      }
      for (const k of raises(side.people, house.k)) {
        const cost = sim.costOf(slot, k)
        buttons.push({ key: k, pic: k, name: UNITS[k].name, about: UNITS[k].about, cost, off: UNITS[k].age > p.age ? AGES[UNITS[k].age - 1].name : full ? 'Queue is full' : null, poor: !afford(cost), do: () => send({ c: 'train', b: house.id, k }) })
      }
      for (const k of TECH_IDS) if (TECHS[k].from === house.k && p.tech[k] < 3) {
        const cost = sim.costOf(slot, k), age = techAge(p.tech[k])
        buttons.push({ key: k, icon: k as IconName, name: `${TECHS[k].name} ${'I'.repeat(p.tech[k] + 1)}`, about: TECHS[k].about, cost, off: age > p.age ? AGES[age - 1].name : sim.queued(slot, k) ? 'On its way' : full ? 'Queue is full' : null, poor: !afford(cost), do: () => send({ c: 'tech', b: house.id, k }) })
      }
    } else if (units.length && units[0].own === slot) {
      const folk = units.some((u) => u.k === 'leit')
      if (folk && building) for (const k of [...BUILDING_IDS].sort((a, b) => +(BUILDINGS[a].age > p.age) - +(BUILDINGS[b].age > p.age))) {
        const cost = buildingCost(side.people, k), b = BUILDINGS[k], one = k === 'wunder' && s!.buildings.some((o) => o.own === slot && o.k === 'wunder')
        buttons.push({ key: k, pic: k, name: k === 'wunder' ? PEOPLES[side.people].wonder : b.name, about: b.about, cost, off: b.age > p.age ? AGES[b.age - 1].name : one ? 'One is enough' : null, poor: !afford(cost), do: () => setMode({ k: 'place', b: k }) })
      }
    }
  }
  const more: Btn[] = []
  if (playing && units.length && units[0].own === slot && !building) {
    if (units.some((u) => u.k === 'leit')) more.push({ key: 'build', icon: 'build', name: 'Build', about: 'Choose a building.', off: null, do: () => setBuilding(true) })
    if (units.some((u) => u.k !== 'leit')) more.push({ key: 'run', icon: 'run', name: 'Don’t fight', about: 'Just walk, whatever happens on the way.', on: running, off: null, do: () => setRunning(!running) })
    more.push({ key: 'stop', icon: 'stop', name: 'Stop', about: 'Stay here.', off: null, do: () => send({ c: 'stop', ids: picked }) })
  }
  if (playing && house && house.own === slot && isMade(house) && raises(side.people, house.k).length) more.push({ key: 'rally', icon: 'flag', name: 'Meeting point', about: 'Where new people go. A tree or a field works too.', on: mode?.k === 'rally', off: null, do: () => setMode(mode?.k === 'rally' ? null : { k: 'rally', b: house.id }) })
  if (playing && house && house.own === slot && house.k !== 'hof') more.push({ key: 'raze', icon: 'trash', name: 'Tear down', about: 'Press twice.', off: null, twice: true, do: () => send({ c: 'raze', ids: [house.id] }) })

  const power = side && PEOPLES[side.people].power, rest = p ? Math.max(0, p.power - s!.t) / HZ : 0, canPower = !!p && p.age >= POWER_AGE && p.res[3] >= POWER_COST && rest <= 0
  const callPower = () => {
    if (!power || !p || !canPower) {
      if (p) api.current.say({ text: p.age < POWER_AGE ? `${POWERS[power!].name} needs the ${AGES[POWER_AGE - 1].name}` : rest > 0 ? `${POWERS[power!].name} needs a rest: ${Math.ceil(rest)} s` : `${POWERS[power!].name} costs ${POWER_COST} lore`, bad: true })
      return
    }
    if (!POWERS[power].radius) return send({ c: 'power', x: 1, y: 1 })
    pick([])
    setMode({ k: 'power' })
  }
  api.current.key = (e) => {
    if (menu) return false
    if (e.code === 'Escape') return mode ? setMode(null) : building ? setBuilding(false) : pick([]), true
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.code === 'KeyH') return goHome(), true
    if (e.code === 'KeyI') return nextIdle(), true
    if (e.code === 'KeyF') return allArmy(), true
    if (e.code === 'KeyB' && units.some((u) => u.k === 'leit')) return setBuilding(!building), true
    if (e.code === 'KeyQ') return callPower(), true
    if (e.code === 'KeyX' && units.length) return send({ c: 'stop', ids: picked }), true
    const n = /^Digit([1-9])$/.exec(e.code)?.[1]
    const b = n && [...buttons, ...more][Number(n) - 1]
    if (b && !b.off && !b.twice) return b.do(), true
    return false
  }

  const wonder = s?.buildings.find((b) => b.k === 'wunder' && isMade(b)), hint = playing && hints && ready && !mode ? advice(sim!, slot, touch) : null
  const left = run.minutes ? run.minutes * 60_000 - (s?.t ?? 0) * (1000 / HZ) : null, waiting = !!g && g.runtime.waiting
  const kinds = [...new Set(units.map((u) => u.k))]

  return (
    <div className={`bv-battle ${touch ? 'touch' : 'mouse'} ${mode ? `mode-${mode.k}` : ''}`}>
      <div className="bv-map" ref={box}>
        <div className="bv-frame" ref={frameEl} />
      </div>
      {!ready && !broken && <p className="bv-wait">{sim || session.isHost ? 'Drawing the land…' : 'Asking for the state of things…'}</p>}
      {broken && <p className="bv-wait">This device can’t draw the land. Another browser may help.</p>}

      <header className="bv-top">
        {p && (
          <div className="bv-purse">
            {RES.map((r, i) => {
              const n = s!.units.reduce((a, u) => a + (u.own === slot && u.o === 'work' && u.cr === i ? 1 : 0), 0)
              return (
                <button key={r} data-res={r} className={trade === r ? 'on' : ''} disabled={r === 'lore' || p.age < 2} aria-label={`${Math.floor(p.res[i])} ${r}, ${n} villagers at it`} onClick={() => setTrade(trade === r ? null : r)}>
                  <Icon name={r} />
                  <b>{Math.floor(p.res[i])}</b>
                  <small>{n}</small>
                </button>
              )
            })}
            <span className={sim!.pop(slot) >= sim!.beds(slot) ? 'full' : ''} aria-label="People and beds">
              <Icon name="beds" />
              <b>{sim!.pop(slot)}/{sim!.beds(slot)}</b>
            </span>
          </div>
        )}
        <div className="bv-time">
          {p && <span>{AGES[p.age - 1].name}</span>}
          <time className={left !== null && left < 60_000 ? 'late' : ''}>{formatClock(left ?? (s?.t ?? 0) * (1000 / HZ))}</time>
        </div>
        <button className="bv-round" aria-label="Menu" onClick={() => onMenu(true)}><Icon name="menu" /></button>
      </header>
      {trade && p && (
        <div className="bv-trade" role="dialog" aria-label="Trade">
          <p>Give 100 {trade}, get {PEOPLES[side!.people].trade ?? 70}</p>
          {(['food', 'wood', 'salt'] as const).filter((r) => r !== trade).map((r) => (
            <button key={r} disabled={p.res[RES.indexOf(trade)] < 100} onClick={() => send({ c: 'trade', give: trade, get: r })}><Icon name={r} />{r}</button>
          ))}
          <button className="bv-x" aria-label="Close" onClick={() => setTrade(null)}><Icon name="close" /></button>
        </div>
      )}

      {wonder && !s!.over && <p className="bv-wonder" style={{ borderColor: COLORS[wonder.own] }}>{PEOPLES[run.sides[wonder.own].people].wonder} stands: {formatClock((WONDER_S - (s!.t - wonder.since) / HZ) * 1000)}</p>}
      <div className="bv-notes" role="status">
        {status !== 'connected' ? <p className="bad">Connection lost. Looking for the others…</p> : waiting ? <p className="bad">Waiting for the host…</p> : g?.runtime.still && !menu ? <p>The host has stopped the clock.</p> : null}
        {notes.map((n) => <button key={n.id} className={n.bad ? 'bad' : ''} disabled={!n.at} onClick={() => n.at && jump(n.at.x, n.at.y)}>{n.text}</button>)}
        {!notes.length && hint && (
          <p className="hint">
            {hint}
            <button aria-label="No more hints" onClick={() => {
              setHints(false)
              try {
                localStorage.setItem(HINTS, 'off')
              } catch {
                /* until next time */
              }
            }}><Icon name="close" /></button>
          </p>
        )}
      </div>
      {shout && <p className="bv-shout" key={shout.id}>{shout.text}</p>}
      {p?.out && !s!.over && <p className="bv-notes low"><span>You are out. Watch how it ends, or leave through the menu.</span></p>}
      {s?.over && <p className="bv-shout stay">{s.over.team === null ? 'It is over' : side && side.team === s.over.team ? 'Victory!' : side ? 'Defeat' : 'It is over'}</p>}

      <div className="bv-foot" ref={foot}>
        <div className="bv-corner">
          {sim && <LittleMap runtime={g!.runtime} scene={scene} onGo={jump} onSend={(x, y) => units.length && units[0].own === slot && send({ c: 'go', ids: picked, x, y })} />}
        </div>
        {playing && (
          <div className="bv-quick">
            <button className="bv-round" aria-label="Village square" title="Village square (H)" onClick={goHome}><Icon name="home" /></button>
            <button className={`bv-round ${idle.length ? 'call' : ''}`} aria-label="Idle villagers" title="Idle villagers (I)" disabled={!idle.length} onClick={nextIdle}><Icon name="sleep" />{idle.length > 0 && <i>{idle.length}</i>}</button>
            <button className="bv-round" aria-label="All fighters" title="All fighters (F)" disabled={!army.length} onClick={allArmy}><Icon name="sword" />{army.length > 0 && <i>{army.length}</i>}</button>
            <button className={`bv-round only-touch ${framing ? 'on' : ''}`} aria-label="Draw a frame around people" onClick={() => setFraming(!framing)}><Icon name="frame" /></button>
            {power && (
              <button className={`bv-round bv-power ${canPower ? 'ready' : ''} ${mode?.k === 'power' ? 'on' : ''}`} aria-label={POWERS[power].name} title={`${POWERS[power].name}: ${POWERS[power].about} (Q)`} onClick={() => (mode?.k === 'power' ? setMode(null) : callPower())}>
                <PowerIcon of={power} />
                {rest > 0 ? <i>{Math.ceil(rest)}</i> : null}
              </button>
            )}
          </div>
        )}

        {mode ? (
          <div className="bv-panel bv-ask">
            <p>
              {mode.k === 'place' ? <><b>{mode.b === 'wunder' ? PEOPLES[side!.people].wonder : BUILDINGS[mode.b].name}</b> {touch ? 'Tap where it should stand.' : 'Click where it should stand. Shift for several.'}</>
                : mode.k === 'power' ? <><b>{POWERS[power!].name}</b> {POWERS[power!].about}</>
                  : <><b>Meeting point</b> {touch ? 'Tap' : 'Click'} where new people should go.</>}
            </p>
            {mode.k === 'place' && touch && <button className="bv-round yes" aria-label="Build here" disabled={!scene?.ghost?.ok} onClick={() => placeRef.current()}><Icon name="ok" /></button>}
            <button className="bv-round" aria-label="Never mind" onClick={() => setMode(null)}><Icon name="close" /></button>
          </div>
        ) : house || units.length ? (
          <div className="bv-panel">
            <div className="bv-who">
              {house ? <HouseCard sim={sim!} house={house} mine={house.own === slot} side={run.sides[house.own]} onCancel={(i) => send({ c: 'cancel', b: house.id, i })} />
                : units.length === 1 ? <UnitCard sim={sim!} unit={units[0]} side={run.sides[units[0].own]} />
                  : (
                    <div className="bv-kinds">
                      {kinds.map((k) => (
                        <button key={k} title={`Only ${UNITS[k].name}`} onClick={() => pick(units.filter((u) => u.k === k).map((u) => u.id))}>
                          <Pic k={k} side={side!} color={color} />
                          <b>{units.filter((u) => u.k === k).length}</b>
                        </button>
                      ))}
                    </div>
                  )}
              <button className="bv-x" aria-label={building ? 'Back' : 'Pick nobody'} onClick={() => (building ? setBuilding(false) : pick([]))}><Icon name="close" /></button>
            </div>
            {(buttons.length > 0 || more.length > 0) && (
              <div className="bv-buttons">
                {buttons.map((b, i) => <Action key={b.key} b={b} n={touch ? 0 : i + 1} pic={b.pic && <Pic k={b.pic} side={side!} color={color} />} onPoor={() => api.current.say({ text: 'Not enough for that', bad: true })} />)}
                {more.map((b, i) => <Action key={b.key} b={b} n={touch ? 0 : buttons.length + i + 1} onPoor={() => {}} />)}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {menu && <BattleMenu room={room} view={view} run={run} hints={hints} setHints={setHints} game={g} playing={playing} onClose={() => onMenu(false)} onResign={() => send({ c: 'resign' })} />}
    </div>
  )
}

/** A button that has to be pressed twice. */
function useSure() {
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const t = setTimeout(() => setSure(false), 2500)
    return () => clearTimeout(t)
  }, [sure])
  return [sure, setSure] as const
}
function Sure({ label, onSure }: { label: string; onSure: () => void }) {
  const [sure, setSure] = useSure()
  return <button className="btn" onClick={() => (sure ? onSure() : setSure(true))}>{sure ? 'Sure?' : label}</button>
}

interface Btn {
  key: string
  name: string
  about: string
  icon?: IconName
  pic?: UnitId | BuildingId
  cost?: Cost
  /** Why not, or null. */
  off: string | null
  poor?: boolean
  on?: boolean
  /** Only counts when pressed twice. */
  twice?: boolean
  do: () => void
}
function Action({ b, n, pic, onPoor }: { b: Btn; n: number; pic?: React.ReactNode; onPoor: () => void }) {
  const [sure, setSure] = useSure()
  return (
    <button
      className={`bv-action ${b.on || sure ? 'on' : ''} ${b.poor ? 'poor' : ''} ${b.cost ? '' : 'plain'}`} disabled={!!b.off} title={`${b.name}: ${b.about}`} aria-label={b.name}
      onClick={() => (b.poor ? onPoor() : b.twice && !sure ? setSure(true) : (sound.tick(), b.do()))}
    >
      {pic ?? (b.icon && <Icon name={b.icon} className="big" />)}
      <span>{sure ? 'Sure?' : b.name}</span>
      {b.off ? <small className="bv-off">{b.off}</small> : b.cost && <small className="bv-cost">{b.cost.map((c, i) => c > 0 && <em key={i}><Icon name={RES[i]} />{c}</em>)}</small>}
      {n > 0 && n < 10 && <kbd>{n}</kbd>}
    </button>
  )
}
function Pic({ k, side, color }: { k: UnitId | BuildingId; side: Battle['sides'][number]; color: string }) {
  const src = picOf(k, side.people, color)
  return src ? <img className="bv-pic" src={src} alt="" draggable={false} /> : <span className="bv-pic none">{(UNITS[k as UnitId] ?? BUILDINGS[k as BuildingId]).name.slice(0, 1)}</span>
}
const Health = ({ hp, max }: { hp: number; max: number }) => (
  <span className="bv-health" aria-label={`${Math.ceil(hp)} of ${max} health`}><i style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%`, background: hp > max * 0.6 ? '#4c9a2a' : hp > max * 0.3 ? '#d98a12' : '#c8321f' }} /></span>
)
const DOING = { food: 'gathering food', wood: 'felling trees', salt: 'breaking salt', lore: 'telling stories' }
function UnitCard({ sim, unit: u, side }: { sim: Sim; unit: Unit; side: Battle['sides'][number] }) {
  const d = UNITS[u.k], max = sim.maxHp(u.own, u.k), doing = u.k === 'leit' ? (u.o === 'work' ? (u.home ? `carrying ${RES[u.cr]} home` : DOING[RES[u.cr]]) : u.o === 'build' ? 'building' : u.o === 'idle' ? 'nothing to do' : 'on the way') : null
  return (
    <div className="bv-card">
      <Arms of={side.people} />
      <div>
        <b>{d.name}</b>
        <Health hp={u.hp} max={max} />
        <small>{doing ? `${side.name}, ${doing}` : d.about}</small>
      </div>
    </div>
  )
}
function HouseCard({ sim, house: b, mine, side, onCancel }: { sim: Sim; house: NonNullable<ReturnType<Sim['building']>>; mine: boolean; side: Battle['sides'][number]; onCancel: (i: number) => void }) {
  const d = BUILDINGS[b.k], made = isMade(b), work = sim.workers(b.id)
  const total = (k: QueueKey) => (k === 'age' ? AGES[Math.min(3, sim.s.players[b.own].age)].time : Object.hasOwn(TECHS, k) ? TECHS[k as 'arms'].time : UNITS[k as UnitId].time) * HZ
  return (
    <div className="bv-card">
      <Arms of={side.people} />
      <div>
        <b>{b.k === 'wunder' ? PEOPLES[side.people].wonder : b.k === 'hof' ? `${d.name} of ${PEOPLES[side.people].town}` : d.name}</b>
        <Health hp={made ? b.hp : b.made} max={made ? sim.hpOf(b) : d.work * HZ} />
        {mine && b.queue.length > 0 ? (
          <span className="bv-queue">
            {b.queue.map((q, i) => (
              <button key={i} aria-label="Cancel" title="Cancel" onClick={() => onCancel(i)}>
                {Object.hasOwn(UNITS, q.k) ? <Pic k={q.k as UnitId} side={side} color={COLORS[b.own]} /> : <Icon name={q.k as IconName} />}
                {i === 0 && <i style={{ height: `${(1 - q.left / total(q.k)) * 100}%` }} />}
              </button>
            ))}
          </span>
        ) : (
          <small>{!made ? 'Under construction. More villagers build faster.' : !mine ? side.name : b.k === 'wirtshaus' ? `${work} of 6 storytellers. Send villagers here for lore.` : b.k === 'acker' ? (work ? 'Somebody is working here.' : 'Nobody works here. Send a villager.') : d.about}</small>
        )}
      </div>
    </div>
  )
}

function BattleMenu({ room, view, run, hints, setHints, game, playing, onClose, onResign }: {
  room: GameRoomProps; view: BvView; run: Battle; hints: boolean; setHints: (on: boolean) => void; game: BvHandle | null; playing: boolean; onClose: () => void; onResign: () => void
}) {
  const host = isHost(view), still = game?.runtime.still
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bv-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Room {room.code}</h3>
        <ul className="bv-sides">
          {run.sides.map((x, i) => (
            <li key={i} className={game?.runtime.sim?.s.players[i].out ? 'out' : ''}>
              <i style={{ background: COLORS[i] }} />
              <b>{x.name}</b>
              <span>{PEOPLES[x.people].name}{new Set(run.sides.map((s) => s.team)).size < run.sides.length && `, team ${x.team + 1}`}</span>
            </li>
          ))}
        </ul>
        <button className="btn primary" onClick={onClose}>Back to the battle</button>
        {host && view.players.filter((p) => p.connected).length > 1 && <button className="btn" onClick={() => (game?.runtime.setStill(!still), onClose())}>{still ? 'Start the clock again' : 'Stop the clock for everybody'}</button>}
        {host && <Sure label="End the battle and count points" onSure={() => (game?.runtime.stop(), onClose())} />}
        {!host && playing && <Sure label="Give up" onSure={() => (onResign(), onClose())} />}
        <label className="bv-check">
          <input type="checkbox" checked={hints} onChange={(e) => {
            setHints(e.target.checked)
            try {
              localStorage.setItem(HINTS, e.target.checked ? 'on' : 'off')
            } catch {
              /* until next time */
            }
          }} />
          Tell me what to do next
        </label>
        <details>
          <summary>How to play</summary>
          {RULES}
        </details>
        <Volume />
        <button className="btn ghost" onClick={room.onLeave}>{host ? 'Close the room for everyone' : 'Leave the room'}</button>
        {!host && <p>A mayor looks after your village. Come back with the same code.</p>}
      </div>
    </div>
  )
}
