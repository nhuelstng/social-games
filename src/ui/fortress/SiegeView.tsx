// A siege on this device: picture, picking and building, and everything around the edge.
import { useEffect, useMemo, useRef, useState } from 'react'
import { lang, listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { LOCAL_MODE } from '../../app/store'
import { plan } from '../../game/fortress/bot'
import { BUILDING_IDS, type BuildingId, BUILDINGS, type Cost, DARE, type Good, GOODS, HZ, KENNEL, LINES, RECRUITS, type Store, type Tab, TABS, UNITS, type UnitId } from '../../game/fortress/catalog'
import { SiegeRuntime } from '../../game/fortress/siege'
import { cells, type House, ix, type Sim, type SimEvent, type Unit } from '../../game/fortress/sim'
import type { Cmd, FtView, Siege } from '../../game/fortress/types'
import { Icon } from '../bavaria/art'
import { Hands } from '../bavaria/input'
import { dot, type MapPainter, MiniMap, square } from '../bavaria/LittleMap'
import { Action, type Btn, Health, Sure } from '../bavaria/panel'
import { onPics, shotOf, takeShots } from '../bavaria/pics'
import { COLORS } from '../bavaria/stage'
import { formatClock } from '../hooks'
import { sound } from '../kart/audio'
import { loadFont } from '../kart/kit'
import { Volume } from '../kart/Volume'
import { isHost } from '../party/kit'
import type { GameRoomProps } from '../Room'
import { advice } from './advice'
import { Mood, Picture } from './art'
import { Household, Storehouse } from './Books'
import { buildHouse, TROOPS } from './models'
import { sideName } from './names'
import { Rules } from './rules'
import { type Ghost, SiegeScene } from './scene'

const store: Storage = LOCAL_MODE ? sessionStorage : localStorage
const saveKey = (code: string) => `sg:ft:${code}`
const HINTS = 'sg:ft:hints'
const remember = (on: boolean) => {
  try {
    localStorage.setItem(HINTS, on ? 'on' : 'off')
  } catch {
    /* until next time */
  }
}
const wantsHints = () => {
  try {
    return localStorage.getItem(HINTS) !== 'off'
  } catch {
    return true
  }
}
export const TAB_NAMES: Record<Tab, string> = { castle: 'Castle', work: 'Work', food: 'Food', town: 'Town', arms: 'Arms' }
export const WHY = { edge: 'Too close to the edge of the land', far: 'Too far from the keep', taken: 'Something is in the way', ground: 'Not on this ground', foe: 'Not with enemies around' }
const whyNot = (k: BuildingId, why: ReturnType<Sim['why']>) => (why === 'rock' ? t(BUILDINGS[k].on === 'iron' ? 'Only on red rock' : 'Only on grey rock') : why ? t(WHY[why]) : null)

type Mode = { k: 'place'; b: BuildingId } | { k: 'muster' } | null
type Book = 'people' | 'goods' | null
interface Note {
  id: number
  text: string
  bad?: boolean
  at?: { x: number; y: number }
}
interface Order extends Btn {
  pic?: UnitId | BuildingId
  cost?: Cost
}
export interface FtHandle {
  runtime: SiegeRuntime
  scene: SiegeScene | null
  pick: (ids: number[]) => void
  auto: boolean
}

export function SiegeView({ room, view, run, menu, onMenu }: { room: GameRoomProps; view: FtView; run: Siege; menu: boolean; onMenu: (on: boolean) => void }) {
  const { session } = room, status = room.snap.status
  const box = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null), frameEl = useRef<HTMLDivElement>(null)
  const game = useRef<FtHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [, redraw] = useState(0)
  const [picked, setPicked] = useState<number[]>([])
  const [mode, setModeState] = useState<Mode>(null)
  const [building, setBuilding] = useState(false)
  const [tab, setTab] = useState<Tab>('work')
  const [book, setBook] = useState<Book>(null)
  const [framing, setFraming] = useState(false)
  const [running, setRunning] = useState(false)
  const [touch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches)
  const [notes, setNotes] = useState<Note[]>([])
  const [shout, setShout] = useState<{ id: number; text: string } | null>(null)
  const [hints, setHints] = useState(wantsHints)
  const now = useRef({ run, view, picked, mode, framing, running, touch })
  now.current = { run, view, picked, mode, framing, running, touch }
  const api = useRef<{ say: (n: Omit<Note, 'id'>) => void; key: (e: KeyboardEvent) => boolean; place: () => void; suggest: (k: BuildingId) => void }>({ say: () => {}, key: () => false, place: () => {}, suggest: () => {} })
  const slot = run.sides.findIndex((x) => x.ids.includes(view.me)), color = COLORS[Math.max(0, slot)]

  const setMode = (m: Mode) => {
    const s = game.current?.scene
    if (s) s.ghost = null
    now.current.mode = m
    setModeState(m)
    if (m?.k === 'place') api.current.suggest(m.b)
  }
  const pick = (ids: number[]) => {
    const g = game.current
    if (g?.scene) g.scene.selected = new Set(ids)
    now.current.picked = ids
    setPicked(ids)
    if (ids.length) setBuilding(false)
    setBook(null)
    setRunning(false)
    if (now.current.mode) setMode(null)
  }
  const send = (c: Cmd) => game.current?.runtime.command(c)

  useEffect(() => {
    game.current?.runtime.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
  }, [run, view.players])
  useEffect(() => onPics(() => redraw((n) => n + 1)), [])

  // ---------- the siege ----------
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
      const rt = new SiegeRuntime(run, {
        rt: session.rt, isHost: session.isHost, me: view.me, send: (i) => session.send(i),
        load: () => store.getItem(saveKey(view.code)),
        save: (s) => {
          try {
            store.setItem(saveKey(view.code), s)
          } catch {
            /* the siege just can't survive a reload */
          }
        },
      })
      rt.setRun(run, view.players.filter((p) => p.connected).map((p) => p.id))
      const handle: FtHandle = { runtime: rt, scene: null, pick, auto: false }
      game.current = handle
      ;(window as unknown as { __ft?: FtHandle }).__ft = handle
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
      const loud = (x: number, y: number) => (handle.scene ? Math.max(0, 1 - Math.hypot(x - handle.scene.at.x, y - handle.scene.at.z) / 26) : 0)
      const noise = (key: string, ms: number, x: number, y: number, f: (v: number) => void) => {
        const v = loud(x, y)
        if (v > 0.08 && often(key, ms)) f(v)
      }
      rt.onReset = () => handle.scene?.reset()
      rt.onEvent = (e: SimEvent) => {
        handle.scene?.happen(e)
        const mine = 'own' in e && e.own === me(), { run } = now.current, who = 'own' in e ? sideName(run.sides[e.own]) : ''
        switch (e.e) {
          case 'shot':
            return e.k === 'trebuchet' ? noise('sling', 250, e.x, e.y, (v) => sound.whoosh(false, v * 0.8)) : noise('shot', 90, e.x, e.y, (v) => sound.throwIt(v * 0.35))
          case 'blow':
            return e.k === 'ram' ? noise('ram', 260, e.x, e.y, () => sound.bump()) : e.k === 'dackl' ? noise('bark', 220, e.x, e.y, (v) => sound.bark(v * 0.5)) : noise('blow', 130, e.x, e.y, (v) => (e.k === 'wurm' ? sound.splat(v * 0.7) : sound.land(v * 0.55)))
          case 'die':
            if (mine && now.current.picked.includes(e.id)) {
              const rest = now.current.picked.filter((i) => i !== e.id)
              now.current.picked = rest
              setPicked(rest)
              handle.scene?.selected.delete(e.id)
            }
            if (e.k === 'wurm') call(t('The Lindwurm is dead!')), sound.cheer()
            return
          case 'fall':
            if (now.current.picked[0] === e.id) pick([])
            if (loud(e.x, e.y) > 0.05 || mine) often('crack', 120) && sound.crack()
            if (mine && !e.razed) say({ text: LINES.includes(e.k) ? t('A hole in the wall!') : t('Lost: {what}', { what: t(BUILDINGS[e.k].name) }), bad: true, at: e })
            return
          case 'built':
            return mine ? noise('fence', 90, e.x, e.y, () => sound.fence()) : undefined
          case 'recruit':
            return mine && often('recruit', 90) ? sound.tick() : undefined
          case 'ladder':
            if (run.sides[me()] && run.sides[e.own].team === run.sides[me()].team) return
            return say({ text: t('A ladder on the wall!'), bad: true, at: e }), sound.clang(0.6)
          case 'soup':
            noise('soup', 200, e.x, e.y, () => (sound.splash(), sound.prost(0.6)))
            return mine && often('soup-said', 40_000) ? say({ text: t('Beer soup is served'), at: e }) : undefined
          case 'dogs':
            noise('dogs', 100, e.x, e.y, () => [0, 130, 290].forEach((t) => setTimeout(() => sound.bark(0.7), t)))
            return mine ? call(t('The dachshunds!')) : undefined
          case 'alarm':
            if (!mine) return
            say({ text: t('We are under attack!'), bad: true, at: e })
            navigator.vibrate?.(80)
            return sound.clang(0.8)
          case 'wave': {
            const from = e.from.map((i) => t(rt.sim!.land.entries[i].name))
            call(e.n === run.waves ? t('The last wave!') : t('Wave {n}!', { n: e.n }))
            say({ text: e.n === run.waves ? t('The Lindwurm comes from the {where}', { where: from[0] }) : t('Robber knights from the {where}', { where: listOf(from) }), bad: true, at: rt.sim!.land.entries[e.from[0]] })
            return sound.gust(), sound.bell(1)
          }
          case 'full':
            return mine ? say({ text: t(e.store === 'stock' ? 'The stockpile is full. Build another stockpile, or sell something.' : e.store === 'larder' ? 'The larder is full. Build another granary, or sell something.' : 'The armoury is full. Build barracks, or sell something.'), bad: true }) : undefined
          case 'hungry':
            return mine ? (say({ text: t('There is nothing left to eat!'), bad: true }), sound.gust()) : undefined
          case 'leaves':
            return mine && often('leaves', 20_000) ? say({ text: t('People are packing their bags'), bad: true }) : undefined
          case 'noway':
            return mine && often('noway', 3000) ? say({ text: t('There is no way to that place'), bad: true }) : undefined
          case 'poor':
            return mine ? say({ text: t('Not enough for that'), bad: true }) : undefined
          case 'mended':
            return mine ? (say({ text: t('Everything in reach is mended') }), sound.fence()) : undefined
          case 'out':
            if (mine) return call(t(run.mode === 'hold' ? 'The lord has fallen' : 'Your castle has fallen')), sound.finish(5)
            return call(t('{name} is out', { name: who })), sound.cheer()
        }
      }

      // ---------- picking, sending, building ----------
      const mineOf = (ids: number[]) => ids.map((i) => rt.sim!.unit(i)).filter((u): u is Unit => !!u && u.own === me() && !!UNITS[u.k].from)
      const order = (px: number, py: number) => {
        const s = handle.scene!, sim = rt.sim!, { picked, running } = now.current, team = mineOf(picked)
        const house = picked.length === 1 ? sim.building(picked[0]) : undefined
        if (house && house.own === me() && (house.k === 'barracks' || house.k === 'yard')) return muster(px, py)
        if (!team.length) return
        const ids = team.map((u) => u.id), foe = s.unitAt(px, py, false, me()), hit = foe ? null : s.hit(px, py), hostile = !!hit && sim.foes(hit.b.own, me())
        if (often('order', 140)) sound.tick()
        if (hostile && hit.b.k === 'keep') {
          s.mark(hit.x, hit.y, true)
          return send({ c: 'storm', ids, own: hit.b.own })
        }
        if ((foe && sim.foes(foe.own, me())) || hostile) {
          const p = foe ?? hit!
          s.mark(p.x, p.y, true)
          return send({ c: 'go', ids, x: p.x, y: p.y, t: foe?.id ?? hit!.b.id })
        }
        // Up onto the wall, or on the ground right behind what was tapped.
        const p = hit && BUILDINGS[hit.b.k].top ? { ...hit, l: 1 } : { ...s.ground(px, py), l: 0 }
        send({ c: 'go', ids, x: p.x, y: p.y, l: p.l, ...(running ? { run: true } : {}) })
        s.mark(p.x, p.y, false)
      }
      const muster = (px: number, py: number) => {
        const p = handle.scene!.ground(px, py)
        send({ c: 'muster', x: p.x, y: p.y })
        handle.scene!.mark(p.x, p.y, false)
      }
      const kindred = (u: Unit) => handle.scene!.inBox(0, 0, el.clientWidth, el.clientHeight, me()).filter((o) => o.k === u.k).map((o) => o.id)
      const cornerAt = (px: number, py: number, k: BuildingId) => {
        const { size } = BUILDINGS[k], p = handle.scene!.ground(px, py)
        return { x: Math.round(p.x - size / 2), y: Math.round(p.y - size / 2) }
      }
      const ghostAt = (px: number, py: number, k: BuildingId) => {
        const at = cornerAt(px, py, k), old = handle.scene!.ghost
        handle.scene!.ghost = LINES.includes(k) && old?.to ? { ...old, to: at } : { k, ...at, ok: !rt.sim!.why(me(), k, at.x, at.y) }
      }
      const place = (more: boolean) => {
        const g = handle.scene?.ghost, sim = rt.sim!
        if (!g) return
        const { cost } = BUILDINGS[g.k]
        if (g.to) {
          if (!sim.can(me(), cost)) return say({ text: t('Not enough {good}', { good: t(Object.keys(cost)[0]) }), bad: true })
          send({ c: 'line', k: g.k, x: g.x, y: g.y, u: g.to.x, v: g.to.y })
          // The next piece starts where this one ends.
          return void (handle.scene!.ghost = { ...g, ...g.to, to: g.to })
        }
        const why = sim.why(me(), g.k, g.x, g.y)
        if (why) return say({ text: whyNot(g.k, why)!, bad: true })
        if (!sim.can(me(), cost)) return say({ text: t('Not enough for that'), bad: true })
        send({ c: 'build', k: g.k, x: g.x, y: g.y })
        if (!more) setMode(null)
      }
      api.current.place = () => place(false)
      // Rock is rare: go there right away.
      api.current.suggest = (k) => {
        const s = handle.scene, sim = rt.sim, home = sim?.keep(me())
        if (!s || !sim || !home) return
        const { on, size } = BUILDINGS[k], { n } = s
        if (!on) return
        let best = Infinity, at: { x: number; y: number } | null = null
        for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
          const d = Math.hypot(x - home.x - 1, y - home.y - 1)
          if (d < best && !sim.why(me(), k, x, y)) (best = d), (at = { x, y })
        }
        if (!at) return say({ text: t('No free rock within reach'), bad: true })
        s.ghost = { k, ...(at as { x: number; y: number }), ok: true }
        s.go(at.x + size / 2, at.y + size / 2)
      }
      const same = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1
      const hands = new Hands(el, {
        tap(x, y, how, twice) {
          const s = handle.scene, sim = rt.sim
          setTouch(how === 'touch')
          setBook(null)
          if (!s || !sim) return
          const { mode, picked } = now.current
          if (mode?.k === 'place') {
            const old = s.ghost, at = cornerAt(x, y, mode.b)
            if (LINES.includes(mode.b)) {
              if (!old?.to) return void ((s.ghost = { k: mode.b, ...at, ok: true, to: at }), sound.tick())
              s.ghost = { ...old, to: how === 'touch' && same(old.to, at) ? old.to : at }
              // With a finger the second tap shows the line, one more on its end builds it.
              if (how === 'mouse' || (same(old.to, at) && !same(old, old.to))) place(true)
              return
            }
            if (how === 'touch' && old && same(old, at)) return place(false)
            ghostAt(x, y, mode.b)
            if (how === 'mouse') place(shift)
            return
          }
          if (mode?.k === 'muster') return muster(x, y), setMode(null)
          const own = s.unitAt(x, y, true, me()), team = mineOf(picked)
          if (own && UNITS[own.k].from && !(how === 'touch' && team.length && s.unitAt(x, y, false, me()) && !twice)) {
            pick(twice ? kindred(own) : shift ? [...new Set([...mineOf(picked).map((u) => u.id), own.id])] : [own.id])
            return sound.tick()
          }
          const hit = s.hit(x, y)
          if (how === 'touch' && team.length) {
            // With soldiers in hand a tap on my own wall sends them up; on any other house of mine it means the house.
            if (!hit || sim.foes(hit.b.own, me()) || BUILDINGS[hit.b.k].top || BUILDINGS[hit.b.k].open) return order(x, y)
            return pick([hit.b.id])
          }
          const any = s.unitAt(x, y, null, me()) ?? (hit && !BUILDINGS[hit.b.k].open ? null : s.unitAt(x, y, null, me(), true))
          pick(any ? [any.id] : hit ? [hit.b.id] : [])
          if (any || hit) sound.tick()
        },
        send(x, y) {
          setTouch(false)
          const s = handle.scene, { mode } = now.current
          if (!s || !rt.sim) return
          if (mode?.k === 'place' && s.ghost?.to) return void (s.ghost = null)
          if (mode) return setMode(null)
          order(x, y)
        },
        frame(x0, y0, x1, y1, done) {
          const f = frameEl.current!
          Object.assign(f.style, { display: done || x1 - x0 < 2 ? 'none' : 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` })
          if (!done || !handle.scene) return
          const ids = handle.scene.inBox(x0, y0, x1, y1, me()).map((u) => u.id)
          if (ids.length) pick(shift ? [...new Set([...mineOf(now.current.picked).map((u) => u.id), ...ids])] : ids), sound.tick()
          setFraming(false)
        },
        pan: (dx, dy) => handle.scene?.pan(dx, dy),
        zoom: (k, x, y) => handle.scene?.zoom(k, x, y),
        hover(x, y, how) {
          const { mode } = now.current
          if (handle.scene && rt.sim && mode?.k === 'place' && how === 'mouse') ghostAt(x, y, mode.b)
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
        if (gfx !== 'off') {
          try {
            handle.scene = new SiegeScene(canvas, rt, gfx === 'low')
            handle.scene.selected = new Set(now.current.picked)
          } catch (e) {
            console.error(e)
            setBroken(true)
          }
          const color = COLORS[Math.max(0, me())]
          stopPics = takeShots([
            ...RECRUITS.map((k) => ({
              key: `ft/${k}/${color}`,
              make: () => {
                const f = TROOPS[k]()
                return { ...f, wide: f.wide * 2.4 }
              },
            })),
            ...BUILDING_IDS.map((k) => ({ key: `ft/${k}/${color}`, make: () => ({ ...buildHouse(k), wide: BUILDINGS[k].size, house: true }) })),
          ], color)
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
        const { sim } = rt, s = handle.scene, { picked, mode, touch } = now.current
        if (!sim) return
        if (!begun) return begin()
        hands.step(dt)
        const key = `${el.clientWidth}x${el.clientHeight}`
        if (key !== size && el.clientWidth) (size = key), s?.resize(el.clientWidth, el.clientHeight, Math.min(150, foot.current?.offsetHeight ?? 0))
        if (s) {
          const h = picked.length === 1 ? sim.building(picked[0]) : undefined, p = sim.s.lords[me()]
          s.muster = p && (mode?.k === 'muster' || (h && h.own === me() && (h.k === 'barracks' || h.k === 'yard'))) ? { x: p.mx, y: p.my } : null
          if (mode?.k === 'place' && !s.ghost && touch && !LINES.includes(mode.b)) ghostAt(el.clientWidth / 2, el.clientHeight * 0.4, mode.b)
          if (s.ghost && !s.ghost.to) s.ghost.ok = !sim.why(me(), s.ghost.k, s.ghost.x, s.ghost.y)
          s.frame(dt)
        }
        sound.playing = !rt.still && !sim.s.over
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
        // e2e: let a steward do my work.
        if (handle.auto && me() >= 0 && rt.sim && !rt.sim.s.over && !rt.sim.s.lords[me()].out) plan(rt.sim, me(), 'hard', Math.random).forEach((c) => rt.command(c))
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

  // ---------- what the edge of the picture shows ----------
  const g = game.current, sim = g?.runtime.sim ?? null, scene = g?.scene ?? null, s = sim?.s, p = s && slot >= 0 ? s.lords[slot] : null
  // Alone with the computer, opening the menu stops the clock.
  const alone = view.players.filter((x) => x.connected).length === 1
  useEffect(() => {
    const rt = game.current?.runtime
    if (rt && session.isHost && alone) rt.setStill(menu)
  }, [menu, alone, ready])

  const units = useMemo(() => (sim ? picked.map((i) => sim.unit(i)).filter((u): u is Unit => !!u) : []), [sim, picked, s?.t])
  const house = sim && picked.length === 1 ? sim.building(picked[0]) : undefined
  const playing = !!p && !p.out && !s!.over, mine = units.filter((u) => u.own === slot && UNITS[u.k].from)
  const jump = (x: number, y: number) => scene?.go(x, y)
  const army = playing ? s!.units.filter((u) => u.own === slot && UNITS[u.k].from) : []
  const allArmy = () => {
    if (!army.length) {
      const b = s?.houses.find((b) => b.own === slot && b.k === 'barracks')
      if (b) return pick([b.id]), jump(b.x + 1.5, b.y + 1.5)
      return api.current.say({ text: t('No soldiers yet. Barracks make them.'), bad: true })
    }
    const again = picked.length === army.length && army.every((u) => picked.includes(u.id))
    pick(army.map((u) => u.id))
    if (again) jump(army.reduce((a, u) => a + u.x, 0) / army.length, army.reduce((a, u) => a + u.y, 0) / army.length)
  }
  const goHome = () => scene?.home(slot)
  const openBuilding = () => {
    if (building) return setBuilding(false)
    pick([])
    setBuilding(true)
  }
  const goods = p?.goods ?? [], has = (g: Good) => goods[ix(g)] ?? 0
  const afford = (c: Cost) => !!sim && sim.can(slot, c)

  const buttons: Order[] = [], more: Btn[] = []
  const kennels = playing ? s!.houses.filter((b) => b.own === slot && b.k === 'kennel') : [], dogsIn = kennels.length ? Math.max(0, Math.min(...kennels.map((b) => b.till)) - s!.t) / HZ : 0
  const mend = { key: 'mend', icon: 'build' as const, name: t('Mend all'), about: t('Repairs everything no enemy stands next to.'), off: null, do: () => send({ c: 'mend' }) }
  if (playing && sim) {
    if (building) {
      for (const k of BUILDING_IDS) if (BUILDINGS[k].tab === tab) buttons.push({ key: k, pic: k, name: t(BUILDINGS[k].name), about: t(BUILDINGS[k].about), cost: BUILDINGS[k].cost, off: null, poor: !afford(BUILDINGS[k].cost), do: () => setMode({ k: 'place', b: k }) })
      if (tab === 'castle') more.push(mend)
    } else if (house && house.own === slot) {
      for (const k of RECRUITS) if (UNITS[k].from === house.k) buttons.push({ key: k, pic: k, name: t(UNITS[k].name), about: t(UNITS[k].about), cost: UNITS[k].cost, off: sim.folk(slot) < 3 ? t('Nobody left') : null, poor: !afford(UNITS[k].cost!), do: () => send({ c: 'recruit', k }) })
      if (house.k === 'barracks' || house.k === 'yard') more.push({ key: 'muster', icon: 'flag', name: t('Meeting point'), about: t('Where new soldiers go.'), on: mode?.k === 'muster', off: null, do: () => setMode(mode?.k === 'muster' ? null : { k: 'muster' }) })
      if (house.k === 'market') more.push({ key: 'trade', icon: 'food', name: t('Trade'), about: t('Buy and sell.'), off: null, do: () => setBook('goods') })
      if (house.k === 'keep') more.push({ key: 'people', icon: 'age', name: t('Household'), about: t('Taxes and rations.'), off: null, do: () => setBook('people') })
      if (house.k === 'kennel') more.push({ key: 'dogs', icon: 'run', name: t('Let them out'), about: t('{n} dachshunds for {secs} seconds.', { n: KENNEL.dogs, secs: KENNEL.out }), off: dogsIn ? `${Math.ceil(dogsIn)} s` : null, do: () => send({ c: 'dogs' }) })
      if (BUILDINGS[house.k].job) more.push({ key: 'rest', icon: house.open ? 'sleep' : 'ok', name: t(house.open ? 'Stop work' : 'Go on'), about: t('People find something else to do.'), on: !house.open, off: null, do: () => send({ c: 'rest', id: house.id }) })
      if (s!.houses.some((b) => b.own === slot && b.hp < BUILDINGS[b.k].hp - 1)) more.push(mend)
      if (house.k !== 'keep') more.push({ key: 'raze', icon: 'trash', name: t('Tear down'), about: t('Gives half of it back. Press twice.'), off: null, twice: !LINES.includes(house.k), do: () => send({ c: 'raze', id: house.id }) })
    } else if (mine.length) {
      const ids = mine.map((u) => u.id)
      run.sides.forEach((x, i) => sim.foes(i, slot) && !x.horde && !s!.lords[i].out && more.push({ key: `storm${i}`, icon: 'sword', name: t('Storm {name}', { name: sideName(x) }), about: t('Through everything, to the lord.'), off: null, twice: true, do: () => send({ c: 'storm', ids, own: i }) }))
      more.push({ key: 'run', icon: 'run', name: t('Don’t fight'), about: t('Just walk, whatever happens on the way.'), on: running, off: null, do: () => setRunning(!running) })
      more.push({ key: 'stop', icon: 'stop', name: t('Stop'), about: t('Stay here.'), off: null, do: () => send({ c: 'stop', ids }) })
    }
  }

  api.current.key = (e) => {
    if (menu) return false
    if (e.code === 'Escape') return mode ? (scene?.ghost?.to ? void (scene.ghost = null) : setMode(null)) : book ? setBook(null) : building ? setBuilding(false) : pick([]), true
    if (e.ctrlKey || e.metaKey || e.altKey || !playing) return false
    if (e.code === 'KeyH') return goHome(), true
    if (e.code === 'KeyB') return openBuilding(), true
    if (e.code === 'KeyF') return allArmy(), true
    if (e.code === 'KeyM') return setBook(book === 'people' ? null : 'people'), true
    if (e.code === 'KeyG') return setBook(book === 'goods' ? null : 'goods'), true
    if (e.code === 'KeyQ' && kennels.length) return send({ c: 'dogs' }), true
    if (e.code === 'KeyX' && mine.length) return send({ c: 'stop', ids: mine.map((u) => u.id) }), true
    if (e.code === 'Tab' && building) return setTab(TABS[(TABS.indexOf(tab) + (e.shiftKey ? TABS.length - 1 : 1)) % TABS.length]), true
    const n = /^Digit([1-9])$/.exec(e.code)?.[1], b = n && [...buttons, ...more][Number(n) - 1]
    if (b && !b.off && !b.twice) return b.do(), true
    return false
  }

  const hint = playing && hints && ready && !mode && !book ? advice(sim!, slot) : null, waiting = !!g && g.runtime.waiting
  const clock = (ticks: number) => formatClock(Math.max(0, ticks) * (1000 / HZ)), left = run.minutes && s ? run.minutes * 60 * HZ - s.t : null
  const kinds = [...new Set(mine.map((u) => u.k))], drift = p ? sim!.reasons(slot).reduce((a, [, n]) => a + n, 0) : 0, folk = p ? sim!.folk(slot) : 0
  const cost = (c: Cost) => Object.entries(c).map(([g, n]) => <em key={g}><Picture of={g as Good | 'gold'} />{n}</em>)
  const next = s && run.mode === 'hold' && s.wave.n < run.waves ? (s.wave.at - s.t) / HZ : null, robbers = s && run.mode === 'hold' ? s.units.filter((u) => run.sides[u.own].horde).length : 0

  return (
    <div className={`bv-battle ft-siege ${touch ? 'touch' : 'mouse'} ${mode ? 'mode-place' : ''}`}>
      <div className="bv-map" ref={box}>
        <div className="bv-frame" ref={frameEl} />
      </div>
      {!ready && !broken && <p className="bv-wait">{t(sim || session.isHost ? 'Laying the first stone…' : 'Asking for the state of things…')}</p>}
      {broken && <p className="bv-wait">{t('This device can’t draw the land. Another browser may help.')}</p>}

      <header className="bv-top">
        {p && (
          <div className="bv-purse">
            <button className={book === 'people' ? 'on' : ''} aria-label={t('Mood {n} of 100', { n: Math.round(p.mood) })} title={`${t('Household')} (M)`} onClick={() => setBook(book === 'people' ? null : 'people')}>
              <Mood mood={p.mood} />
              <b className={p.mood < 50 ? 'low' : ''}>{Math.round(p.mood)}</b>
              <small aria-label={t(drift > 0 ? 'rising' : drift < 0 ? 'falling' : 'steady')}>{drift > 0 ? '▲' : drift < 0 ? '▼' : ''}</small>
            </button>
            <button className={folk >= sim!.beds(slot) ? 'full' : ''} aria-label={t('{n} people, {beds} beds, {idle} without work', { n: folk, beds: sim!.beds(slot), idle: sim!.idle(slot) })} onClick={() => setBook(book === 'people' ? null : 'people')}>
              <Picture of="folk" />
              <b>{folk}/{sim!.beds(slot)}</b>
            </button>
            {(['gold', 'food', 'wood', 'stone'] as const).map((r) => {
              const n = r === 'gold' ? p.gold : r === 'food' ? sim!.food(slot) : has(r)
              return (
                <button key={r} data-res={r} className={book === 'goods' ? 'on' : ''} aria-label={`${Math.floor(n)} ${t(r)}`} title={`${t('Stores')} (G)`} onClick={() => setBook(book === 'goods' ? null : 'goods')}>
                  <Picture of={r} />
                  <b className={r === 'food' && n < folk * 0.4 ? 'low' : ''}>{Math.floor(n)}</b>
                </button>
              )
            })}
          </div>
        )}
        <div className="bv-time ft-time">
          {run.mode === 'hold' && s ? (
            next !== null ? (
              <>
                <span>{t('Wave {n} of {all}, {where}', { n: s.wave.n + 1, all: run.waves, where: s.wave.from.map((i) => t(sim!.land.entries[i].name)).join(' + ') })}</span>
                <time className={next < 20 ? 'late' : ''}>{clock(next * HZ)}</time>
                {playing && next >= 8 && <button className="ft-dare" title={t('They come now, and pay for the time you save.')} onClick={() => send({ c: 'dare' })}>{t('Now')}<Picture of="gold" />+{Math.round(next * DARE)}</button>}
              </>
            ) : <span>{t(robbers === 1 ? '{n} robber left' : '{n} robbers left', { n: robbers })}</span>
          ) : <time className={left !== null && left < 60 * HZ ? 'late' : ''}>{clock(left ?? s?.t ?? 0)}</time>}
        </div>
        <button className="bv-round" aria-label={t('Menu')} onClick={() => onMenu(true)}><Icon name="menu" /></button>
      </header>
      {book === 'people' && p && <Household sim={sim!} own={slot} send={send} onClose={() => setBook(null)} />}
      {book === 'goods' && p && <Storehouse sim={sim!} own={slot} send={send} onClose={() => setBook(null)} />}

      <div className="bv-notes" role="status">
        {status !== 'connected' ? <p className="bad">{t('Connection lost. Looking for the others…')}</p> : waiting ? <p className="bad">{t('Waiting for the host…')}</p> : g?.runtime.still && !menu ? <p>{t('The host has stopped the clock.')}</p> : null}
        {notes.map((n) => <button key={n.id} className={n.bad ? 'bad' : ''} disabled={!n.at} onClick={() => n.at && jump(n.at.x, n.at.y)}>{n.text}</button>)}
        {!notes.length && hint && (
          <p className="hint">
            {hint}
            <button aria-label={t('No more hints')} onClick={() => (setHints(false), remember(false))}><Icon name="close" /></button>
          </p>
        )}
      </div>
      {shout && <p className="bv-shout" key={shout.id}>{shout.text}</p>}
      {p?.out && !s!.over && <p className="bv-notes low"><span>{t('You are out. Watch how it ends, or leave through the menu.')}</span></p>}
      {s?.over && <p className="bv-shout stay">{t(s.over.team === null || slot < 0 ? 'It is over' : run.sides[slot].team === s.over.team ? (run.mode === 'hold' ? 'The castle stands!' : 'Victory!') : 'Defeat')}</p>}

      <div className="bv-foot" ref={foot}>
        <div className="bv-corner">
          {sim && <LandMap sim={sim} scene={scene} onGo={jump} onSend={(x, y) => mine.length && send({ c: 'go', ids: mine.map((u) => u.id), x, y })} />}
        </div>
        {playing && (
          <div className="bv-quick">
            <button className="bv-round" aria-label={t('Keep')} title={`${t('Keep')} (H)`} onClick={goHome}><Icon name="home" /></button>
            {kennels.length > 0 && <button className="bv-round" aria-label={t('Let the dachshunds out')} title={`${t('Let the dachshunds out')} (Q)`} disabled={dogsIn > 0} onClick={() => send({ c: 'dogs' })}><Picture of="bark" />{dogsIn > 0 && <i>{Math.ceil(dogsIn)}</i>}</button>}
            <button className={`bv-round only-touch ${framing ? 'on' : ''}`} aria-label={t('Draw a frame around soldiers')} onClick={() => setFraming(!framing)}><Icon name="frame" /></button>
            <button className="bv-round" aria-label={t('All soldiers')} title={`${t('All soldiers')} (F)`} onClick={allArmy}><Picture of="soldiers" />{army.length > 0 && <i>{army.length}</i>}</button>
            <button className={`bv-round bv-power ft-hammer ${building ? 'on' : ''}`} aria-label={t('Build')} title={`${t('Build')} (B)`} onClick={openBuilding}><Icon name="build" /></button>
          </div>
        )}

        {mode ? (
          <div className="bv-panel bv-ask">
            <PlaceText sim={sim!} own={slot} mode={mode} ghost={scene?.ghost ?? null} touch={touch} />
            {mode.k === 'place' && touch && <button className="bv-round yes" aria-label={t('Build here')} disabled={!scene?.ghost?.ok} onClick={() => api.current.place()}><Icon name="ok" /></button>}
            <button className="bv-round" aria-label={LINES.includes(mode.k === 'place' ? mode.b : 'keep') ? t('Done') : t('Never mind')} onClick={() => setMode(null)}><Icon name="close" /></button>
          </div>
        ) : building ? (
          <div className="bv-panel">
            <div className="ft-tabs" role="tablist">
              {TABS.map((x) => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{t(TAB_NAMES[x])}</button>)}
              <button className="bv-x" aria-label={t('Close')} onClick={() => setBuilding(false)}><Icon name="close" /></button>
            </div>
            {actions(tab)}
          </div>
        ) : house || units.length ? (
          <div className="bv-panel">
            <div className="bv-who">
              {house ? <HouseCard sim={sim!} house={house} mine={house.own === slot} name={sideName(run.sides[house.own])} />
                : mine.length > 1 ? (
                  <div className="bv-kinds">
                    {kinds.map((k) => (
                      <button key={k} title={t('Only {what}', { what: t(UNITS[k].name) })} onClick={() => pick(mine.filter((u) => u.k === k).map((u) => u.id))}>
                        <Pic k={k} color={color} />
                        <b>{mine.filter((u) => u.k === k).length}</b>
                      </button>
                    ))}
                  </div>
                ) : units[0] && <UnitCard sim={sim!} unit={units[0]} name={sideName(run.sides[units[0].own])} />}
              <button className="bv-x" aria-label={t('Pick nobody')} onClick={() => pick([])}><Icon name="close" /></button>
            </div>
            {actions('picked')}
          </div>
        ) : null}
      </div>

      {menu && <SiegeMenu room={room} view={view} run={run} hints={hints} setHints={(on) => (setHints(on), remember(on))} game={g} playing={playing} onClose={() => onMenu(false)} onResign={() => send({ c: 'resign' })} />}
    </div>
  )

  function actions(key: string) {
    if (!buttons.length && !more.length) return null
    return (
      <div className="bv-buttons" key={key}>
        {buttons.map((b, i) => <Action key={b.key} b={b} n={touch ? 0 : i + 1} pic={b.pic && <Pic k={b.pic} color={color} />} cost={b.cost && cost(b.cost)} onPoor={() => api.current.say({ text: t('Not enough for that'), bad: true })} />)}
        {more.map((b, i) => <Action key={b.key} b={b} n={touch ? 0 : buttons.length + i + 1} onPoor={() => {}} />)}
      </div>
    )
  }
}

/** What stands in the panel while choosing a spot. */
function PlaceText({ sim, own, mode, ghost, touch }: { sim: Sim; own: number; mode: NonNullable<Mode>; ghost: Ghost | null; touch: boolean }) {
  if (mode.k === 'muster') return <p>{rich(touch ? '<b>Meeting point</b> Tap where new soldiers should go.' : '<b>Meeting point</b> Click where new soldiers should go.')}</p>
  const { name, about, cost } = BUILDINGS[mode.b]
  if (LINES.includes(mode.b)) {
    const [[mat, each]] = Object.entries(cost) as [Good, number][], have = Math.floor(sim.s.lords[own].goods[ix(mat)])
    const need = ghost?.to ? cells(ghost.x, ghost.y, ghost.to.x, ghost.to.y).filter(([x, y]) => !sim.why(own, mode.b, x, y)).length * each : 0
    return <p><b>{t(name)}</b> {!ghost?.to ? t(touch ? 'Tap where it should begin.' : 'Click where it should begin.') : need ? t(touch ? '{n} {good} needed, {have} here. Tap the end again to build.' : '{n} {good} needed, {have} here. Click to build, right-click to begin elsewhere.', { n: need, good: t(mat), have }) : t(touch ? 'Tap where it should end.' : 'Click where it should end.')}</p>
  }
  return <p><b>{t(name)}</b> {(ghost && !ghost.ok && whyNot(mode.b, sim.why(own, mode.b, ghost.x, ghost.y))) || t(about)}</p>
}
function Pic({ k, color }: { k: UnitId | BuildingId; color: string }) {
  const src = shotOf(`ft/${k}/${color}`)
  return src ? <img className="bv-pic" src={src} alt="" draggable={false} /> : <span className="bv-pic none">{t((UNITS[k as UnitId] ?? BUILDINGS[k as BuildingId]).name).slice(0, 1)}</span>
}
function UnitCard({ sim, unit: u, name }: { sim: Sim; unit: Unit; name: string }) {
  const d = UNITS[u.k], b = u.job ? sim.building(u.job) : undefined
  return (
    <div className="bv-card">
      <i className="ft-dot" style={{ background: COLORS[u.own] }} />
      <div>
        <b>{t(d.name)}</b>
        <Health hp={u.hp} max={d.hp} />
        <small>{u.k !== 'folk' ? (sim.run.sides[u.own].horde ? `${name}. ${t(d.about)}` : t(d.about)) : b ? t(u.cn ? 'Works for the {place}, carrying {good}.' : 'Works for the {place}.', { place: lang === 'en' ? BUILDINGS[b.k].name.toLowerCase() : t(BUILDINGS[b.k].name), good: u.cn ? t(GOODS[u.cn - 1]) : '' }) : t('Sits by the fire and waits for work.')}</small>
      </div>
    </div>
  )
}
function HouseCard({ sim, house: b, mine, name }: { sim: Sim; house: House; mine: boolean; name: string }) {
  const d = BUILDINGS[b.k], { job } = d, p = sim.s.lords[b.own], crew = job ? sim.crew(b.id) : 0, short = job?.needs && p.goods[ix(job.needs[0])] < job.needs[1] ? job.needs[0] : null
  const room = (st: Store) => t(st === 'stock' ? '{n} of {all} places taken in the stockpile.' : st === 'larder' ? '{n} of {all} places taken in the larder.' : '{n} of {all} places taken in the armoury.', { n: Math.floor(sim.holds(b.own, st)), all: sim.room(b.own, st) }), about = t(d.about), here = () => t('{n} up here.', { n: up })
  const up = d.top ? sim.s.units.filter((u) => u.l && sim.used[sim.ways.tile(u.x, u.y)] === b.id).length : 0
  const text = !mine ? name : !b.open ? t('Closed.') : job ? `${t('{n} of {all} at work.', { n: crew, all: job.hands })}${!crew ? ` ${t('Nobody is free.')}` : short ? ` ${t('Waiting for {good}.', { good: t(short) })}` : ''} ${about}`
    : b.k === 'stockpile' ? room('stock') : b.k === 'granary' ? room('larder') : b.k === 'barracks' ? `${room('arms')} ${t('{n} people without work.', { n: sim.idle(b.own) })}`
      : b.k === 'gate' ? `${here()} ${t(p.goods[ix('beer')] >= 1 ? 'Beer soup is ready.' : 'No beer, no soup.')}` : d.top ? `${here()} ${about}` : about
  return (
    <div className="bv-card">
      <i className="ft-dot" style={{ background: COLORS[b.own] }} />
      <div>
        <b>{t(d.name)}</b>
        <Health hp={b.hp} max={d.hp} />
        <small>{text}</small>
      </div>
    </div>
  )
}

const TILES = [[134, 178, 84], [86, 158, 194], [128, 136, 144], [196, 184, 140], [178, 175, 162], [172, 96, 66]]
function LandMap({ sim, scene, onGo, onSend }: { sim: Sim; scene: SiegeScene | null; onGo: (x: number, y: number) => void; onSend: (x: number, y: number) => void }) {
  const { land, s } = sim, { n } = land
  const painter: MapPainter = {
    n,
    ground(data) {
      land.tiles.forEach((t, i) => data.set([...TILES[t], 255], i * 4))
      land.trees.forEach((o, i) => s.trees[i] > 0 && data.set([58, 104, 58, 255], (o.y * n + o.x) * 4))
    },
    things(x, k) {
      for (const b of sim.s.houses) {
        const line = LINES.includes(b.k) || b.k === 'gate' || b.k === 'tower'
        if (line) (x.fillStyle = '#3b444c'), x.fillRect(b.x * k, b.y * k, BUILDINGS[b.k].size * k, BUILDINGS[b.k].size * k)
        else if (!BUILDINGS[b.k].open) square(x, k, b.x, b.y, BUILDINGS[b.k].size, COLORS[b.own])
      }
      for (const u of sim.s.units) if (u.k !== 'folk') dot(x, k, u.x, u.y, COLORS[u.own])
      // Where the next wave comes from.
      if (sim.run.mode === 'hold' && sim.s.wave.n < sim.run.waves) for (const i of sim.s.wave.from) {
        const e = land.entries[i], a = Math.max(6, Math.min(n - 6, e.x)) * k, b = Math.max(6, Math.min(n - 6, e.y)) * k
        x.fillStyle = Math.floor(performance.now() / 500) % 2 ? '#ff4b33' : '#ffd0c4'
        x.strokeStyle = '#26313a'
        x.lineWidth = 3
        x.beginPath()
        x.arc(a, b, 11, 0, 7)
        x.fill()
        x.stroke()
      }
    },
    corners: scene?.corners,
  }
  return <MiniMap painter={painter} onGo={onGo} onSend={onSend} />
}

function SiegeMenu({ room, view, run, hints, setHints, game, playing, onClose, onResign }: {
  room: GameRoomProps; view: FtView; run: Siege; hints: boolean; setHints: (on: boolean) => void; game: FtHandle | null; playing: boolean; onClose: () => void; onResign: () => void
}) {
  const host = isHost(view), still = game?.runtime.still, hold = run.mode === 'hold', names = (ids: string[]) => ids.map((id) => view.players.find((p) => p.id === id)?.name).filter(Boolean).join(', ')
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bv-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Room {code}', { code: room.code })}</h3>
        <ul className="bv-sides">
          {run.sides.map((x, i) => (
            <li key={i} className={game?.runtime.sim?.s.lords[i].out ? 'out' : ''}>
              <i style={{ background: COLORS[i] }} />
              <b>{sideName(x)}</b>
              <span>{hold ? names(x.ids) : new Set(run.sides.map((s) => s.team)).size < run.sides.length ? t('team {n}', { n: x.team + 1 }) : ''}</span>
            </li>
          ))}
        </ul>
        <button className="btn primary" onClick={onClose}>{t('Back to the castle')}</button>
        {host && view.players.filter((p) => p.connected).length > 1 && <button className="btn" onClick={() => (game?.runtime.setStill(!still), onClose())}>{t(still ? 'Start the clock again' : 'Stop the clock for everybody')}</button>}
        {host && <Sure label={t(hold ? 'Call it off' : 'End the feud and count points')} onSure={() => (game?.runtime.stop(), onClose())} />}
        {!host && !hold && playing && <Sure label={t('Give up')} onSure={() => (onResign(), onClose())} />}
        <label className="bv-check">
          <input type="checkbox" checked={hints} onChange={(e) => setHints(e.target.checked)} />
          {t('Tell me what to do next')}
        </label>
        <details>
          <summary>{t('How to play')}</summary>
          <Rules />
        </details>
        <Volume />
        <button className="btn ghost" onClick={room.onLeave}>{t(host ? 'Close the room for everyone' : 'Leave the room')}</button>
        {!host && <p>{t(hold ? 'The others hold the castle without you. Come back with the same code.' : 'A steward looks after your castle. Come back with the same code.')}</p>}
      </div>
    </div>
  )
}
