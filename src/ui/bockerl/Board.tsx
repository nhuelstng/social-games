// The map one draws on. One finger draws, two fingers move and zoom the sheet.
//
// Drawing forgives a thumb: the line goes to the nearest point, back over itself it rubs
// out, and where the finger skips points or starts far from the own line, the surveyor
// fills in the cheapest way. A tap on a place draws the whole way there.
import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { t } from '../../lang'
import { trace } from '../../game/bockerl/bot'
import { COLS, EDGES, edgeOf, NEXT, ROWS, TOWNS, townAt } from '../../game/bockerl/land'
import { type Game, type Line, steep, type Strip } from '../../game/bockerl/rules'
import { Ground, pt, SHEET, U } from './Ground'
import { type Look, Section, Towns } from './Track'

export interface Pencil {
  game: Pick<Game, 'lines' | 'news'>
  seat: number
  /** Drawn already this year. */
  track: Strip[]
  /** Where one can go on from. */
  from: Set<number>
  /** Drawing means digging: over own hills and mountains it makes tunnels out of the old line. */
  dig: boolean
  /** What one section costs, on top of what is planned. */
  cost: (s: Strip) => number
  /** Left to spend. */
  money: number
  onDraw: (strips: Strip[]) => void
  /** The very first tap: a town to begin in. */
  onBegin: (at: number) => void
  onHint: (text: string) => void
}
export interface Shown {
  e: number
  line: Line
  look?: Look
  delay?: number
}
interface View {
  x: number
  y: number
  /** Width of the window on the sheet. */
  w: number
}
interface Stroke {
  nodes: number[]
  /** Where the finger is, for the price tag. */
  x: number
  y: number
  moved: boolean
  /** Began away from the own line: the way follows the finger. */
  loose: boolean
}
const HOME: View = { x: SHEET.x - 12, y: SHEET.y - 12, w: SHEET.w + 24 }
const POINTS = Array.from({ length: COLS * ROWS }, (_, n) => n).filter((n) => NEXT[n].length)

function nearest(x: number, y: number) {
  let best = POINTS[0], far = Infinity
  for (const n of POINTS) {
    const p = pt(n), d = Math.hypot(p.x - x, p.y - y) - (townAt(n) >= 0 ? 0.12 * U : 0)
    if (d < far) [best, far] = [n, d]
  }
  return { n: best, far: far / U }
}

export function Board({
  sections, pencil, open, lit, className = '', over, trains, children, style,
}: {
  sections: Shown[]
  pencil?: Pencil | null
  /** Towns that have a railway already. */
  open: ReadonlySet<number>
  lit?: ReadonlySet<number>
  className?: string
  /** Drawn above the track: marks for the chosen order. */
  over?: ReactNode
  trains?: ReactNode
  /** On top, in screen pixels. */
  children?: ReactNode
  style?: CSSProperties
}) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 390, h: 400 })
  const [view, setView] = useState<View>(HOME)
  const [stroke, setStroke] = useState<Stroke | null>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const pinched = useRef(false)
  /** Nowhere to begin. Said when the finger goes up: it may be the first of two. */
  const astray = useRef(false)

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 })
    measure()
    const o = new ResizeObserver(measure)
    o.observe(el)
    return () => o.disconnect()
  }, [])

  // The sheet always fits at zoom 1, whatever the shape of the window.
  const sheetH = SHEET.h + 24, fit = Math.max(HOME.w, (sheetH * size.w) / size.h)
  const frame = (v: View) => {
    const zoom = HOME.w / v.w, w = fit / zoom, h = (w * size.h) / size.w
    return { zoom, w, h, x: clamp(v.x + (v.w - w) / 2, HOME.x, HOME.w, w), y: clamp(v.y + (sheetH * (v.w / HOME.w) - h) / 2, HOME.y, sheetH, h) }
  }
  const { zoom, w, h, x, y } = frame(view), viewBox = `${x} ${y} ${w} ${h}`
  // Two fingers send two events before the next picture: the second has to build on the first.
  const latest = useRef(view)
  latest.current = view
  const sheet = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect(), f = frame(latest.current)
    return { x: f.x + ((e.clientX - r.left) / r.width) * f.w, y: f.y + ((e.clientY - r.top) / r.height) * f.h }
  }
  /** Zoom by a factor so that the point `at` stays where it is, then move by some pixels. */
  const zoomBy = (factor: number, at: { x: number; y: number }, by = { x: 0, y: 0 }) => {
    const f = frame(latest.current), z = Math.min(3.2, Math.max(1, f.zoom * factor)), k = f.zoom / z, px = (f.w * k) / size.w
    const nw = f.w * k, nh = f.h * k, nx = at.x - (at.x - f.x) * k - by.x * px, ny = at.y - (at.y - f.y) * k - by.y * px
    const vw = HOME.w / z
    latest.current = { w: vw, x: nx - (vw - nw) / 2, y: ny - (sheetH * (vw / HOME.w) - nh) / 2 }
    setView(latest.current)
  }
  const middle = { x: x + w / 2, y: y + h / 2 }

  const wheel = useRef<(e: WheelEvent) => void>(() => {})
  wheel.current = (e) => {
    e.preventDefault()
    zoomBy(Math.exp(-e.deltaY * 0.0022), sheet(e))
  }
  useEffect(() => {
    const el = box.current!, on = (e: WheelEvent) => wheel.current(e)
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [])

  // ---------- drawing ----------
  const strips = (nodes: number[]): Strip[] => {
    if (!pencil) return []
    const out: Strip[] = [], have = new Map(pencil.track.map((s) => [s.e, s.t]))
    for (let i = 1; i < nodes.length; i++) {
      const e = edgeOf(nodes[i - 1], nodes[i])
      if (e < 0 || out.some((s) => s.e === e)) continue
      const l = pencil.game.lines[e], own = l?.o.includes(pencil.seat), drawn = have.get(e)
      const t = pencil.dig && steep(EDGES[e]) && (!l || (own && !l.t)) ? 1 : 0
      // There already, as good as it gets with this pencil.
      if ((own || drawn !== undefined) && (!t || drawn === 1)) continue
      out.push({ e, t })
    }
    return out
  }
  /** Points of the cheapest way, without the first. */
  const wayTo = (from: Iterable<number>, to: number): number[] => {
    if (!pencil) return []
    const out = [to]
    for (const e of trace(pencil.game, pencil.seat, pencil.track, from, to).reverse()) out.unshift(EDGES[e].a === out[0] ? EDGES[e].b : EDGES[e].a)
    return out
  }
  const down = (e: PointerEvent) => {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    box.current!.setPointerCapture(e.pointerId)
    if (fingers.current.size > 1 || e.button > 0) {
      pinched.current = true
      return setStroke(null)
    }
    pinched.current = false
    astray.current = false
    if (!pencil) return
    const p = sheet(e), { n, far } = nearest(p.x, p.y)
    if (far > 1.2) return
    if (!pencil.from.size) {
      // Nothing yet: begin in the town under the finger.
      const town = TOWNS.map((t) => ({ at: t.at, d: Math.hypot(pt(t.at).x - p.x, pt(t.at).y - p.y) / U })).sort((a, b) => a.d - b.d)[0]
      if (town.d > 1) {
        astray.current = true
        return
      }
      return setStroke({ nodes: [town.at], ...p, moved: false, loose: false })
    }
    if (pencil.from.has(n)) setStroke({ nodes: [n], ...p, moved: false, loose: false })
    else setStroke({ nodes: wayTo(pencil.from, n), ...p, moved: false, loose: true })
  }
  const move = (e: PointerEvent) => {
    const old = fingers.current.get(e.pointerId)
    if (!old) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinched.current) {
      if (fingers.current.size === 1) return zoomBy(1, middle, { x: e.clientX - old.x, y: e.clientY - old.y })
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1]
      const was = Math.hypot(old.x - other.x, old.y - other.y), is = Math.hypot(e.clientX - other.x, e.clientY - other.y)
      const mid = sheet({ clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 })
      return zoomBy(is / Math.max(10, was), mid, { x: (e.clientX - old.x) / 2, y: (e.clientY - old.y) / 2 })
    }
    if (!stroke || !pencil) return
    const p = sheet(e), moved = stroke.moved || Math.hypot(p.x - stroke.x, p.y - stroke.y) > 0.3 * U, { n, far } = nearest(p.x, p.y)
    if (!moved) return
    const { nodes } = stroke, last = nodes[nodes.length - 1]
    let next = nodes
    if (far < 0.47 && n !== last) {
      if (stroke.loose) next = pencil.from.has(n) ? [n] : wayTo(pencil.from, n)
      else if (nodes.includes(n)) next = nodes.slice(0, nodes.indexOf(n) + 1)
      else if (edgeOf(last, n) >= 0) next = [...nodes, n]
      else next = [...nodes, ...wayTo([last], n).slice(1)]
    }
    setStroke({ ...stroke, ...p, moved, nodes: next, loose: stroke.loose && !pencil.from.has(n) })
  }
  const cost = (list: Strip[]) => list.reduce((n, s) => n + pencil!.cost(s), 0)
  const affordable = (list: Strip[]) => {
    let left = pencil!.money
    const n = list.findIndex((s) => (left -= pencil!.cost(s)) < 0)
    return n < 0 ? list : list.slice(0, n)
  }
  const up = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId)
    if (astray.current && !pinched.current) pencil?.onHint(t('Your line has to begin in a town.'))
    astray.current = false
    if (pinched.current || !stroke || !pencil) return setStroke(null)
    const { nodes, moved } = stroke
    setStroke(null)
    if (e.type === 'pointercancel') return
    const list = strips(nodes)
    if (!pencil.from.size && !list.length) return pencil.onBegin(nodes[0])
    if (!list.length) return moved ? undefined : pencil.onHint(t(pencil.dig ? 'Draw along your line, and its hills and mountains get tunnels.' : 'Draw on from here, or tap a place to build all the way there.'))
    const can = affordable(list)
    if (can.length < list.length) pencil.onHint(can.length ? t('The money ran out on the way.') : t('That costs {n} M. You have {left} M left.', { n: cost(list.slice(0, 1)), left: pencil.money }))
    if (can.length) pencil.onDraw(can)
  }

  const drawn = stroke && pencil ? strips(stroke.nodes) : [], ok = pencil && drawn.length ? affordable(drawn).length : 0
  const price = pencil && drawn.length ? cost(drawn) : 0
  const tip = stroke && { left: ((stroke.x - x) / w) * size.w, top: ((stroke.y - y) / h) * size.h }
  const base = useMemo(() => sections.map((s) => <Section key={s.e} {...s} />), [sections])
  return (
    <div
      ref={box} className={`bk-board ${pencil ? 'drawing' : ''} ${className}`} style={style} role="application" aria-label={t('Map. Draw track with a finger, two fingers move it.')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox={viewBox} className="bk-ground" aria-hidden><Ground /></svg>
      <svg viewBox={viewBox} className="bk-lines" aria-hidden>
        <rect className="bk-dusk" x={-900} y={-900} width={2600} height={2600} />
        <g fill="none">{base}</g>
        <g fill="none">{drawn.map((s, i) => <Section key={s.e} e={s.e} line={{ o: [pencil!.seat], t: s.t }} look={i < ok ? 'plan' : 'over'} />)}</g>
        {over}
        <Towns open={open} lit={lit} />
        {pencil && !pencil.from.size && TOWNS.map((x) => <circle key={x.at} className="bk-beckon" cx={pt(x.at).x} cy={pt(x.at).y} r="15" />)}
        {stroke && <circle className="bk-tip" cx={pt(stroke.nodes.at(-1)!).x} cy={pt(stroke.nodes.at(-1)!).y} r="17" />}
      </svg>
      <svg viewBox={viewBox} className="bk-trains" aria-hidden>{trains}</svg>
      {tip && pencil && price > 0 && (
        <output className={`bk-price ${price > pencil.money ? 'short' : ''}`} style={{ left: Math.min(size.w - 70, Math.max(70, tip.left)), top: tip.top < 110 ? tip.top + 62 : tip.top - 62 }}>
          <b>{price} M</b> {price > pencil.money ? t('{n} too much', { n: price - pencil.money }) : t('{n} left##money', { n: pencil.money - price })}
        </output>
      )}
      {zoom > 1.02 && (
        <button className="bk-whole" onPointerDown={(e) => e.stopPropagation()} onClick={() => setView(HOME)}>{t('Whole map')}</button>
      )}
      <div className="bk-zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button aria-label={t('Closer')} onClick={() => zoomBy(1.5, middle)}>+</button>
        {zoom > 1.02 && <button aria-label={t('Further away')} onClick={() => zoomBy(1 / 1.5, middle)}>−</button>}
      </div>
      {children}
    </div>
  )
}
/** Keeps the window on the sheet; centred if it is larger than that. */
const clamp = (at: number, from: number, len: number, win: number) => (win >= len ? from + (len - win) / 2 : Math.min(from + len - win, Math.max(from, at)))
