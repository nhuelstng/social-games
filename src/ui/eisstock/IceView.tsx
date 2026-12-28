import { type PointerEvent as RPointer, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { type EsIntent, type EsView, type Match, seatOf, sum } from '../../game/eisstock/game'
import { type Bang, distance, standing, TAN } from '../../game/eisstock/ice'
import { rinkOf } from '../../game/eisstock/rinks'
import type { PlayerId, SeatIntent } from '../../game/party/party'
import type { Realtime } from '../../net/session'
import { isHost } from '../party/kit'
import { Run } from './run'
import { drawMap, IceScene, type Shot as Shoot, type Thing } from './scene'
import { buzz, hush, isMuted, play, setMuted, slideAt } from './sound'
import { type Aim, aimAt, type Dot, type Flick, flicking, PULL, release, SPAN } from './swing'
import { far, SHOUTS, sideName, SIDES } from './words'

type Send = (i: EsIntent | SeatIntent) => void
interface Props {
  view: EsView
  m: Match
  /** The host's clock, for what is written. */
  now: number
  offset: number
  send: Send
  rt: Realtime
  host: boolean
  /** The end of the game, once the last Stock has come to rest. */
  children: ReactNode
}
/** Somebody's aim, for the others to see. p 0: put back down. */
interface Peep {
  es: number
  a: number
  p: number
}
const REST = 'es:last'
/** How far up the house the little map begins. */
const MAP_FROM = 14.6

declare global {
  interface Window {
    /** For the tests: what this device shows, and what that costs. */
    __es?: { busy: () => boolean; fps: () => number; lay: () => Thing[]; cost: () => { calls: number; triangles: number } | null }
  }
}

export function IceView({ view, m, now, offset, send, rt, host, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), map = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(true)
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null)
  const [hint, setHint] = useState('')
  const [flat, setFlat] = useState(false)
  const [last, setLast] = useState<(Flick & { far: string }) | null>(() => remembered())
  const [quiet, setQuiet] = useState(isMuted)
  const [ending, setEnding] = useState(false)
  const rink = rinkOf(m.rink), me = seatOf(m, view.me), up = m.seats[m.turn.seat]
  const myTurn = m.stage === 'aim' && m.turn.seat === me && !busy
  const swept = m.turn.sweeps.some((s) => s.seat === me)
  const canSweep = me >= 0 && m.stage === 'aim' && m.turn.seat !== me && !swept && !busy

  // Everything the picture needs, readable from its loop.
  const live = useRef({ m, me: view.me, offset, myTurn, busy, canSweep })
  live.current = { m, me: view.me, offset, myTurn, busy, canSweep }
  const run = useRef<Run>(null as unknown as Run)
  run.current ??= new Run(m, Date.now() + offset)
  const drag = useRef<{ id: number; from: Dot; dots: Dot[] } | null>(null)
  const aim = useRef<Aim | null>(null)
  const keys = useRef<(Aim & { w: number; from: number }) | null>(null)
  const others = useRef<{ n: number; a: Aim | null; soft: Aim | null }>({ n: 0, a: null, soft: null })
  const peeped = useRef({ at: 0, p: 0, a: 0 })
  const scene = useRef<IceScene | null>(null)
  /** The last throw that was mine and not the clock's. */
  const sent = useRef(0)

  useEffect(() => run.current.sync(m, Date.now() + offset), [m, offset])

  // ---------- others see me aim ----------
  const peep = useCallback((a: Aim | null) => {
    const t = performance.now(), { m } = live.current, was = peeped.current
    if (a ? t - was.at < 320 || (a.p === was.p && a.a === was.a) : !was.p) return
    peeped.current = { at: t, p: a?.p ?? 0, a: a?.a ?? 0 }
    rt.event({ es: m.turn.n, a: a?.a ?? 0, p: a?.p ?? 0 } satisfies Peep)
  }, [rt])
  useEffect(() => rt.onEvent((e, from) => {
    const x = e as Peep | null, { m, me } = live.current
    if (!x || typeof x !== 'object' || x.es !== m.turn.n || ![x.a, x.p].every(Number.isFinite) || m.seats[m.turn.seat].id === me) return
    if (host) {
      if (m.seats[m.turn.seat].id !== from) return
      rt.event({ es: x.es, a: x.a, p: x.p } satisfies Peep)
    }
    others.current.n = x.es
    others.current.a = x.p ? { a: Math.max(-1000, Math.min(1000, x.a)), p: Math.max(500, Math.min(3400, x.p)) } : null
  }), [rt, host])

  // ---------- the throw ----------
  const letGo = useCallback((f: Flick) => {
    const { m, offset } = live.current
    if (!live.current.myTurn) return
    run.current.throwNow(f.shot, Date.now() + offset)
    send({ type: 'throw', n: m.turn.n, seen: m.turn.sweeps.length, shot: f.shot })
    aim.current = null
    peep(null)
    setHint('')
    sent.current = m.turn.n
    setLast({ ...f, far: '' })
    setBusy(true)
    play('go')
    buzz(18)
  }, [send, peep])

  const drop = () => {
    drag.current = null
    aim.current = null
    peep(null)
  }
  useEffect(() => {
    setHint('')
    if (!myTurn) drop(), (keys.current = null)
    else play('turn'), buzz([30, 60, 30])
  }, [myTurn, m.turn.n])

  const dotOf = (e: { clientX: number; clientY: number; timeStamp: number }): Dot => ({ x: e.clientX, y: e.clientY, t: e.timeStamp })
  const down = (e: RPointer) => {
    if (drag.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const d = dotOf(e.nativeEvent)
    // Taken hold of near the bottom edge there would be no room to pull back: count it as pulled already.
    const from = myTurn ? { ...d, y: Math.min(d.y, innerHeight - PULL.max - 14) } : d
    drag.current = { id: e.pointerId, from, dots: [d] }
    keys.current = null
  }
  const move = (e: RPointer) => {
    const g = drag.current
    if (!g || g.id !== e.pointerId || !myTurn) return
    const all = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const c of all.length ? all : [e.nativeEvent]) g.dots.push(dotOf(c))
    if (g.dots.length > 600) g.dots.splice(0, 300)
    const hold = flicking(g.dots), at = g.dots.at(-1)!
    aim.current = aimAt(g.from, hold ?? at)
    if (hint && aim.current) setHint('')
    // Past the line and quick: it is gone, no need to lift the thumb.
    if (hold && at.y < g.from.y - 80) finish()
  }
  const finish = () => {
    const g = drag.current!, f = release(g.from, g.dots), end = g.dots.at(-1)!
    const back = Math.max(...g.dots.map((d) => d.y)) - g.from.y
    drop()
    if (f) letGo(f)
    else if (back < PULL.min) setHint(t('Pull back first, then flick forward.'))
    else if (end.y < g.from.y + back - 30) setHint(t('Too slow to let go. Give it a flick.'))
    else setHint(t('Put back down. To let go, flick forward.'))
  }
  const lift = (e: RPointer) => {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    const d = dotOf(e.nativeEvent)
    if (myTurn) {
      g.dots.push(d)
      return finish()
    }
    drop()
    if (!canSweep || Math.hypot(d.x - g.from.x, d.y - g.from.y) > 14) return
    const p = scene.current?.pick(d.x, d.y)
    if (p && Math.abs(p.x) <= rink.half && p.y >= 2 && p.y <= rink.end) send({ type: 'sweep', n: m.turn.n, x: p.x, y: p.y })
    else setHint(t('Sweep on the ice, between the edges.'))
  }
  // Without a pointer: arrows aim, Q and E spin, space swings.
  useEffect(() => {
    if (!myTurn) return
    const swing = () => Math.sin(((performance.now() - keys.current!.from) / 1000) * 3.4)
    const press = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || !/^(Arrow|q$|e$| $)/i.test(e.key)) return
      e.preventDefault()
      const k = (keys.current ??= { a: 0, p: 2000, w: 0, from: 0 })
      if (e.key === 'ArrowLeft') k.a = Math.max(-1000, k.a - 12)
      if (e.key === 'ArrowRight') k.a = Math.min(1000, k.a + 12)
      if (e.key === 'ArrowUp') k.p = Math.min(3200, k.p + 20)
      if (e.key === 'ArrowDown') k.p = Math.max(700, k.p - 20)
      if (e.key === 'q') k.w = Math.max(-1000, k.w - 250)
      if (e.key === 'e') k.w = Math.min(1000, k.w + 250)
      if (e.key === ' ' && !e.repeat) k.from = performance.now()
      aim.current = { a: k.a, p: k.p }
      setHint(k.w ? t(k.w < 0 ? 'Spin left, {n}%' : 'Spin right, {n}%', { n: Math.abs(k.w) / 10 }) : t('Hold space, and let go when the line is where you want it.'))
    }
    const let_ = (e: KeyboardEvent) => {
      const k = keys.current
      if (e.key !== ' ' || !k?.from) return
      const tempo = swing()
      keys.current = null
      letGo({ shot: { a: k.a, p: Math.round(k.p * (1 + SPAN * tempo)), w: k.w }, tempo, spin: k.w / 1000 })
    }
    addEventListener('keydown', press)
    addEventListener('keyup', let_)
    return () => (removeEventListener('keydown', press), removeEventListener('keyup', let_))
  }, [myTurn, letGo])

  // ---------- the picture ----------
  const say = useRef((_: string) => {})
  say.current = (text) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 }))
  useEffect(() => {
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast?.n])
  useEffect(() => {
    const gfx = new URLSearchParams(location.search).get('gfx')
    let s: IceScene | null = null
    try {
      if (gfx !== 'off') s = new IceScene(canvas.current!, rink, gfx === 'low')
    } catch (e) {
      console.warn('No 3D here, showing the map instead', e)
    }
    scene.current = s
    setFlat(!s)
    let raf = 0, before = performance.now(), wasMoving = false, wasBusy: boolean | null = null, fps = 60, knocks: Bang[] = [], counted = ''
    const slideOf = { mine: false }
    window.__es = { busy: () => run.current.busy, fps: () => fps, lay: () => run.current.things(), cost: () => s?.cost ?? null }

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop)
      const { m, offset, me } = live.current, r = run.current
      // Behind the final score a few pictures a second are plenty.
      if (m.stage === 'over' && !r.busy && time - before < 45) return
      const dt = Math.min(0.5, Math.max(0, (time - before) / 1000))
      before = time
      if (dt) fps += (1 / dt - fps) * 0.05
      const bangs = r.update(dt, Date.now() + offset), things = r.things(), own = r.thrown
      if (r.moving && !wasMoving) {
        knocks = []
        say.current('')
        s?.clearTrail()
        slideOf.mine = m.seats[r.last!.seat].id === me
        if (!slideOf.mine) play('go')
      }
      for (const b of bangs) {
        knocks.push(b)
        if (b.k === 'hit') {
          const d = b.a === 'daube' || b.b === 'daube', q = b.a === 'duck' || b.b === 'duck'
          if (q) play('quack'), play('wings')
          else if (b.v > 0.08) play(d ? 'daube' : 'knock', b.v)
          s?.spray(b, q ? 8 : Math.min(14, 2 + Math.round(b.v * 3)), Math.min(2.4, 0.5 + b.v * 0.4))
          s?.bump(b.v)
          if (b.v > 1 && !q) buzz(12), s?.hooray(0.8)
        } else if (b.k === 'out') {
          if (b.kind !== 'duck') play('snow'), s?.spray(b, 22, 1.6, true)
        } else play('wall', b.v), s?.spray(b, 8, 1.2), s?.bump(b.v)
      }
      if (own && r.moving && !own.gone) {
        slideAt(Math.sqrt(own.vx * own.vx + own.vy * own.vy))
        s?.follow(own)
      }
      if (!r.moving && wasMoving) {
        hush()
        const { lay } = r, stock = lay.stocks.find((x) => x.id === own!.id), st = standing(lay, m.sides), side = own!.side
        const duck = knocks.some((k) => k.k === 'hit' && (k.a === 'duck' || k.b === 'duck')), d = stock ? distance(stock, lay.daube) : null
        const text = !stock ? t('Into the snow') : t(st.order[0]?.stock.id === stock.id ? 'Best now: {far}' : '{far} away', { far: far(d!) })
        say.current(duck ? `${text}. ${t('Sorry, duck.')}` : text)
        const good = st.best === side && st.order[0].d < 0.9
        play(good ? 'yay' : 'ooh')
        if (good) s?.hooray()
        if (slideOf.mine) setLast((l) => (l ? keep({ ...l, far: stock ? t('{far} away', { far: far(d!) }) : t('into the snow') }) : l))
      }
      wasMoving = r.moving
      if (r.busy !== wasBusy) setBusy((wasBusy = r.busy))

      // How it is aimed: my thumb, my keys, or what I hear of somebody else's.
      const turn = m.seats[m.turn.seat], mine = turn.id === me
      let line: { tan: number; near: number; far: number; side: number; mine: boolean } | null = null
      if (m.stage === 'aim' && !r.busy) {
        const o = others.current
        if (mine && aim.current) peep(aim.current)
        if (o.n !== m.turn.n) o.a = o.soft = null
        if (o.a) o.soft = o.soft ? { a: o.soft.a + (o.a.a - o.soft.a) * Math.min(1, dt * 6), p: o.soft.p + (o.a.p - o.soft.p) * Math.min(1, dt * 6) } : o.a
        const a = mine ? aim.current : o.a && o.soft, k = keys.current
        if (a) {
          const swing = mine && k?.from ? Math.sin(((performance.now() - k.from) / 1000) * 3.4) : null
          line = swing === null
            ? { tan: (a.a / 1000) * TAN, near: (a.p / 100) * (1 - SPAN), far: (a.p / 100) * (1 + SPAN), side: turn.side, mine }
            : { tan: (a.a / 1000) * TAN, near: (a.p / 100) * (1 + SPAN * swing) - 0.12, far: (a.p / 100) * (1 + SPAN * swing) + 0.12, side: turn.side, mine }
        }
        // The Stock of whoever is up waits at the line and goes back with the thumb.
        const back = line && a ? Math.max(0, (a.p - 700) / 2500) : 0
        things.push({ key: `up${m.turn.n}`, kind: 'stock', side: turn.side, x: line ? -line.tan * back * 3 : 0, y: -back * 1.15, turn: 0 })
        if (s) s.pulled = mine ? back : 0
      } else if (s) s.pulled = 0
      const sweeps = r.busy ? (r.last?.sweeps ?? []) : m.stage === 'aim' ? m.turn.sweeps : []
      const c = map.current
      if (c) drawMap(c, rinkOf(m.rink), s ? MAP_FROM : -1.6, things, line, sweeps)
      if (!s) return

      const shot: Shoot = r.busy ? 'slide' : m.stage === 'over' ? 'over' : m.stage === 'count' ? 'count' : mine ? 'throw' : 'wait'
      s.shot = shot
      s.focus = r.busy && own ? (own.gone ? s.focus : own) : r.lay.daube
      s.wind = (r.busy ? r.last!.wind : m.turn.wind) / 100
      const n = r.busy ? r.last!.n : m.turn.n
      s.sweeps(sweeps.map((w, i) => ({ key: `${n}.${i}`, x: w.x, y: w.y })))
      s.aim(line)
      s.things(things)
      // Measuring: which ones count, and how near they are.
      const st = shot === 'count' ? standing(r.lay, m.sides) : null, count = st ? st.order.slice(0, Math.max(1, st.order.findIndex((o) => o.stock.side !== st.best) + (st.order.some((o) => o.stock.side !== st.best) ? 1 : 0) || st.order.length)) : []
      const key = st ? `${m.end}` : ''
      if (key !== counted) {
        counted = key
        s.measure(r.lay.daube, count.map((o) => ({ ...o.stock })))
        const box = tags.current!
        box.replaceChildren(...count.map((o) => {
          const e = document.createElement('b')
          e.textContent = far(o.d)
          e.className = o.stock.side === st!.best ? 'counts' : ''
          return e
        }))
      }
      s.frame(dt)
      if (st) count.forEach((o, i) => {
        // On the far side of the Stock, so that it hides neither that nor the Daube.
        const p = s!.project(o.stock, 0.1), q = s!.project(r.lay.daube), l = Math.hypot(p.x - q.x, p.y - q.y) || 1, e = tags.current!.children[i] as HTMLElement
        if (e) e.style.transform = `translate(${p.x + ((p.x - q.x) / l) * 66}px, ${p.y + ((p.y - q.y) / l) * 48}px) translate(-50%, -50%)`
      })
    }
    s?.jump()
    raf = requestAnimationFrame(loop)
    const seen = new ResizeObserver(() => s?.resize())
    seen.observe(canvas.current!)
    return () => {
      cancelAnimationFrame(raf)
      seen.disconnect()
      hush()
      s?.dispose()
      scene.current = null
      delete window.__es
    }
  }, [rink, peep])
  useEffect(() => {
    if (m.turn.sweeps.length) play('sweep')
  }, [m.turn.n, m.turn.sweeps.length])

  // ---------- what is written ----------
  const over = m.stage === 'over' && !busy, count = m.stage === 'count' && !busy
  const left = Math.ceil(((m.stage === 'aim' ? m.turn.endsAt : m.until) - now) / 1000)
  useEffect(() => {
    if (myTurn && left <= 5 && left > 0) play('tick')
  }, [myTurn, left])
  const newest = view.shouts.at(-1)
  useEffect(() => {
    if (newest && Date.now() + live.current.offset - newest.at < 3000) play('shout', newest.k), scene.current?.hooray(0.7)
  }, [newest?.n])

  if (over) return (
    <>
      <canvas ref={canvas} className="es-ice" aria-hidden />
      <div ref={tags} hidden />
      <div className="es-veil" aria-hidden />
      {children}
    </>
  )
  // The host may be a moment ahead of the picture: thrown is thrown.
  const rolling = busy || m.stage === 'slide', slide = busy ? run.current.last : m.slide, sliding = rolling && slide ? m.seats[slide.seat] : null
  const mineRolls = sliding?.id === view.me, byHand = slide?.n === sent.current
  return (
    <>
      <canvas ref={canvas} className="es-ice" aria-hidden />
      <div className={`es-touch ${myTurn ? 'mine' : canSweep ? 'sweep' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={drop} data-testid="ice" />
      <div className={`es-hud ${flat ? 'flat' : ''} ${count ? 'counting' : ''}`}>
        <Board m={m} busy={busy} />
        <canvas ref={map} className="es-map" role="img" aria-label={t('The house from above')} />
        <div className="es-side">
          <button className="es-round" aria-label={t(quiet ? 'Sound on' : 'Sound off')} onClick={() => (setMuted(!quiet), setQuiet(!quiet))}>
            <Horn off={quiet} />
          </button>
          {rink.wind > 0 && !count && <Wind w={busy ? (run.current.last?.wind ?? 0) : m.turn.wind} />}
          {host && <button className="es-end" onClick={() => setEnding(true)}>{t('End game')}</button>}
        </div>
        {toast?.text && !count && <p key={toast.n} className="es-toast" role="status">{toast.text}</p>}
        <div className="es-bubbles" aria-live="polite">
          {view.shouts.filter((x) => now - x.at < 3200).map((x) => (
            <p key={x.n} style={{ '--c': colourOf(m, x.by) } as React.CSSProperties}><b>{view.players.find((p) => p.id === x.by)?.name}</b> {SHOUTS[x.k].text}</p>
          ))}
        </div>
      </div>
      <div className="es-tags" ref={tags} aria-hidden />
      <div className="es-panel">
        {count ? <Count m={m} left={left} view={view} send={send} /> : (
          <>
            <div className="es-say">
              <i className="es-dot" style={{ background: SIDES[(sliding ?? up).side].c }} />
              <div>
                <h2>{sliding ? (mineRolls ? t(byHand ? 'There it goes' : 'Time’s up, it slipped') : t('{name}’s throw', { name: sliding.name })) : up.id === view.me ? t('Your throw') : t('{name} aims', { name: up.name })}</h2>
                <p>{rolling ? t(me < 0 ? 'You’re watching.' : 'Let’s see.') : myTurn ? (hint || t(matchMedia('(hover: hover)').matches ? 'Hold the mouse, pull back to aim, flick forward.' : 'Pull back to aim, then flick forward.'))
                  : me < 0 ? t(m.mode === 'teams' || m.seats.some((x) => !x.id) ? 'You’re in from the next end.' : 'You’re in from the next game.')
                  : swept ? t('Swept. It runs faster there.') : hint || t('Got a broom? Tap the ice: faster there, for this throw.')}</p>
              </div>
              {!rolling && <span className={`es-clock ${left <= 5 ? 'hurry' : ''}`} role="timer" aria-label={t('{n} seconds left', { n: Math.max(0, left) })}>{Math.max(0, left)}</span>}
            </div>
            {(myTurn || (mineRolls && byHand)) && last ? <LastFlick f={last} /> : me >= 0 && !myTurn && (
              <div className="es-shouts">
                {SHOUTS.map((s, k) => <button key={s.text} title={t(s.means)} onClick={() => send({ type: 'shout', k })}>{s.text}</button>)}
              </div>
            )}
            {isHost(view) && !rolling && up.id !== null && up.id !== view.me && left < m.clock - 8 && (
              <button className="es-skip" onClick={() => send({ type: 'skip' })}>{t('Throw for {name}', { name: up.name })}</button>
            )}
          </>
        )}
      </div>
      {ending && (
        <div className="sheet-backdrop" onClick={() => setEnding(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{t('End this game?')}</h3>
            <p>{t('Everybody goes back to the lobby, and the points are gone.')}</p>
            <button className="btn primary" onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
            <button className="btn ghost" onClick={() => setEnding(false)}>{t('Play on')}</button>
          </div>
        </div>
      )}
    </>
  )
}

const colourOf = (m: Match, id: PlayerId) => SIDES[m.seats[seatOf(m, id)]?.side ?? 5].c
/** The last flick is what one learns from, so it survives a reload. */
function remembered() {
  try {
    return JSON.parse(sessionStorage.getItem(REST) ?? 'null') as (Flick & { far: string }) | null
  } catch {
    return null
  }
}
function keep<T>(x: T): T {
  try {
    sessionStorage.setItem(REST, JSON.stringify(x))
  } catch {
    /* only for now then */
  }
  return x
}

function Board({ m, busy }: { m: Match; busy: boolean }) {
  // While they are being measured, the points of this end are not on the board yet.
  const points = sum(m), lay = standing(busy && m.slide ? m.slide.before : m.lay, m.sides), upSide = m.seats[m.turn.seat].side
  return (
    <div className={`es-board ${m.sides > 2 ? 'many' : ''}`}>
      {points.map((p, i) => (
        <div key={i} className={`es-team ${m.stage === 'aim' && !busy && upSide === i ? 'up' : ''}`} style={{ '--c': SIDES[i].c, '--ink': SIDES[i].ink } as React.CSSProperties}>
          <span className="es-name">{sideName(m, i)}</span>
          <b>{p}</b>
          <span className="es-left" aria-label={t('{n} Stöcke left', { n: m.left[i] })}>{Array.from({ length: m.each }, (_, k) => <i key={k} className={k < m.left[i] ? 'on' : ''} />)}</span>
          {lay.best === i && m.stage !== 'count' && <span className="es-best">{t('best')}</span>}
        </div>
      ))}
      <span className="es-nth">{m.end > m.ends ? t('Tie-break') : rich('End <b>{n}/{all}</b>', { n: m.end, all: m.ends })}</span>
    </div>
  )
}

function Count({ m, left, view, send }: { m: Match; left: number; view: EsView; send: Send }) {
  const points = m.tally.at(-1)!, best = points.indexOf(Math.max(...points)), st = standing(m.lay, m.sides), last = m.end >= m.ends, name = sideName(m, best)
  const total = sum(m), level = last && total.filter((x) => x === Math.max(...total)).length > 1 && m.end === m.ends
  return (
    <div className="es-count">
      <h2>{points[best] ? <><i className="es-dot" style={{ background: SIDES[best].c }} />{t('{name}: {n} points', { name, n: points[best] })}</> : t('Nobody in the house')}</h2>
      <p>
        {points[best] ? t(points[best] > 3 ? '3 for the nearest, {far} away, and 2 for each other one before the next colour.' : '3 for the nearest, {far} away.', { far: far(st.order[0].d) }) : t('No points in this end.')}
        {points.map((p, i) => (p === 1 && i !== best ? ` ${t('1 for {name}.', { name: sideName(m, i) })}` : ''))}
        {level && ` ${t('All square: one more end decides.')}`}
      </p>
      {isHost(view) ? <button className="btn primary small" onClick={() => send({ type: 'skip' })}>{t(last && !level ? 'And the winner is ({n})' : 'Next end ({n})', { n: Math.max(0, left) })}</button>
        : <p className="waiting">{t(last && !level ? 'The result in {n}…' : 'Next end in {n}…', { n: Math.max(0, left) })}</p>}
    </div>
  )
}

/** What the thumb did last time and what came of it. */
function LastFlick({ f }: { f: Flick & { far: string } }) {
  const words = t(f.tempo < -0.45 ? 'gentle' : f.tempo < 0.25 ? 'calm##flick' : f.tempo < 0.7 ? 'brisk' : 'wild'), lots = Math.abs(f.spin) > 0.6
  const spin = t(Math.abs(f.spin) < 0.05 ? 'straight' : f.spin < 0 ? (lots ? 'a lot of spin left' : 'some spin left') : lots ? 'a lot of spin right' : 'some spin right')
  return (
    <div className="es-flick" aria-label={t('Your last flick: {how}', { how: `${words}, ${spin}` })}>
      <span className="es-gauge"><i style={{ left: `${50 + f.tempo * 46}%` }} /></span>
      <span>{t(f.far ? 'Last flick' : 'Flick')}: <b>{words}</b>, {spin}{f.far && <>, <b>{f.far}</b></>}</span>
    </div>
  )
}
function Horn({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor" />
      {off ? <path d="m17 9 5 6m0-6-5 6" /> : <path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />}
    </svg>
  )
}
function Wind({ w }: { w: number }) {
  const s = Math.abs(w), words = t(s < 12 ? 'calm##no wind' : s < 45 ? 'breeze' : s < 78 ? 'wind' : 'storm')
  return (
    <div className="es-wind" aria-label={t(s < 12 ? 'Wind: {how}' : w < 0 ? 'Wind: {how} to the left' : 'Wind: {how} to the right', { how: words })}>
      <svg viewBox="0 0 40 20" width="44" height="22" aria-hidden style={{ transform: `scaleX(${w < 0 ? -1 : 1})` }} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        {s < 12 ? <circle cx="20" cy="10" r="5" /> : <><path d={`M${20 - s / 6} 10H${22 + s / 8}`} /><path d={`m${17 + s / 8} 4 6 6-6 6`} /></>}
      </svg>
      <span>{words}</span>
    </div>
  )
}
