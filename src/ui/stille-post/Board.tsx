// The sheet of paper people draw on, and a sheet that only shows a drawing.
//
// Two canvases: `base` has the finished strokes, `live` the one under the finger.
// Only the strokes count (see ink.ts); the canvases can be painted again any time.
import { type CSSProperties, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { decodeInk, encodeStroke, GRID, MAX_INK, RUBBER, simplify, type Stroke } from '../../game/stille-post/ink'
import { t } from '../../lang'
import { Quill } from './art'
import { LiveStroke, paint, paintStroke, prepare, Replay, wipe } from './paint'

export interface BoardHandle {
  undo: () => void
  clear: () => void
}
export interface BoardState {
  empty: boolean
  canUndo: boolean
  /** 0..1, how much of the ink is used up. */
  used: number
  /** The last stroke didn't fit any more. */
  dry: boolean
}
type Sheet = readonly { s: Stroke; ink: string }[]

const sizeOf = (sheet: Sheet) => sheet.reduce((n, x) => n + x.ink.length + 1, -1)

/**
 * How closely the line follows the finger, 0..1: a slow one gets its tremble taken
 * out, a quick one (or a mouse with few events) is followed exactly, corners and all.
 */
const follow = (step: number) => Math.min(1, 0.5 + step / 40)
/** A touch this broad is the ball of a hand, not a finger. */
const PALM = 90
/** Two fingers within this time were meant as a pinch or a grip, not as a line. */
const YOUNG = 140

export function Board({ ref, initial, colour, size, locked, onChange }: {
  ref?: Ref<BoardHandle>
  initial: string
  colour: number
  size: number
  locked: boolean
  onChange: (ink: string, state: BoardState) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const top = useRef<HTMLCanvasElement>(null)
  const pen = useRef({ colour, size, locked, onChange })
  pen.current = { colour, size, locked, onChange }
  const api = useRef<BoardHandle>({ undo: () => {}, clear: () => {} })
  useImperativeHandle(ref, () => ({ undo: () => api.current.undo(), clear: () => api.current.clear() }), [])

  useEffect(() => {
    const el = box.current!
    let sheet: Sheet = (decodeInk(initial) ?? []).map((s) => ({ s, ink: encodeStroke(s) }))
    const past: Sheet[] = []
    let ctx: CanvasRenderingContext2D
    let over: CanvasRenderingContext2D

    let live: LiveStroke | null = null
    let finger: number | null = null
    let rect = el.getBoundingClientRect()
    let at: [number, number] = [0, 0]
    let frame = 0
    let penAt = -1e9
    /** Touches on the paper; after a pinch nothing counts until all are gone. */
    const touches = new Set<number>()
    let blocked = false

    const repaint = () => paint(ctx, sheet.map((x) => x.s))
    const resize = () => {
      const css = el.clientWidth
      if (!css) return
      ctx = prepare(base.current!, css)
      over = prepare(top.current!, css)
      repaint()
    }
    const watch = new ResizeObserver(resize)
    watch.observe(el)
    resize()

    const tell = (dry = false) =>
      pen.current.onChange(sheet.map((x) => x.ink).join('|'), { empty: !sheet.some((x) => x.s.colour !== RUBBER), canUndo: sheet.length + past.length > 0, used: Math.max(0, sizeOf(sheet)) / MAX_INK, dry })
    const change = (next: Sheet) => {
      past.push(sheet)
      if (past.length > 300) past.shift()
      sheet = next
      tell()
    }

    const show = () => {
      frame = 0
      live?.draw()
    }
    const begin = (x: number, y: number) => {
      const { colour, size } = pen.current
      at = [x, y]
      // rubbing out has to work on the drawing itself
      live = new LiveStroke(colour === RUBBER ? ctx : over, { colour, size }, x, y)
      frame ||= requestAnimationFrame(show)
    }
    const drop = () => {
      const rubbed = live?.pen.colour === RUBBER
      live = null
      wipe(over)
      if (rubbed) repaint()
    }
    const finish = () => {
      if (!live) return
      live.draw()
      const { pen: p, pts } = live
      live = null
      const room = MAX_INK - sizeOf(sheet) - 1
      // Short of ink, the line gets coarser before it is refused.
      for (const slack of [1, 2, 4, 8]) {
        const s = { ...p, pts: simplify(pts, slack) }
        const ink = encodeStroke(s)
        if (ink.length > room) continue
        if (p.colour !== RUBBER) paintStroke(ctx, s)
        wipe(over)
        change([...sheet, { s, ink }])
        return
      }
      wipe(over)
      repaint()
      tell(true)
    }
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x <= GRID && y <= GRID
    const move = (e: PointerEvent, last = false) => {
      const more = last ? [] : (e.getCoalescedEvents?.() ?? [])
      for (const p of more.length ? more : [e]) {
        const rx = ((p.clientX - rect.left) / rect.width) * GRID
        const ry = ((p.clientY - rect.top) / rect.height) * GRID
        if (!inside(rx, ry)) {
          // over the edge: the line ends there, and a new one starts where the finger comes back
          live?.pts.push(Math.min(GRID, Math.max(0, rx)), Math.min(GRID, Math.max(0, ry)))
          finish()
          continue
        }
        if (!live) {
          begin(rx, ry)
          continue
        }
        const k = last ? 1 : follow(Math.hypot(rx - at[0], ry - at[1]))
        const x = at[0] + (rx - at[0]) * k
        const y = at[1] + (ry - at[1]) * k
        const { pts } = live
        const n = pts.length
        if (Math.hypot(x - pts[n - 2], y - pts[n - 1]) < 1.5) continue
        at = [x, y]
        pts.push(x, y)
      }
      frame ||= requestAnimationFrame(show)
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touches.add(e.pointerId)
      if (e.pointerType === 'pen') penAt = e.timeStamp
      if (pen.current.locked || blocked || (e.pointerType === 'mouse' && e.button !== 0)) return
      if (finger !== null) {
        if (e.pointerType === 'touch' && live && performance.now() - live.since < YOUNG && live.pts.length < 24) {
          drop()
          finger = null
          blocked = true
        }
        return
      }
      // whoever draws with a stylus rests a hand on the glass
      if (e.pointerType === 'touch' && (e.timeStamp - penAt < 1500 || Math.max(e.width, e.height) > PALM)) return
      finger = e.pointerId
      rect = el.getBoundingClientRect()
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        /* already lifted again */
      }
      begin(((e.clientX - rect.left) / rect.width) * GRID, ((e.clientY - rect.top) / rect.height) * GRID)
    }
    const moved = (e: PointerEvent) => {
      if (e.pointerType === 'pen') penAt = e.timeStamp
      if (e.pointerId === finger) move(e)
    }
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (!touches.size) blocked = false
      if (e.pointerId !== finger) return
      finger = null
      if (e.type === 'pointercancel') {
        // the system took the finger away: a gesture if it was quick
        if (live && performance.now() - live.since < YOUNG) drop()
      } else if (live) move(e, true)
      finish()
    }
    const stop = (e: Event) => e.cancelable && e.preventDefault()

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', moved)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    // iOS: no loupe, no text selection, no pull to refresh, no pinch
    el.addEventListener('touchstart', stop, { passive: false })
    el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('gesturestart', stop)
    el.addEventListener('contextmenu', stop)

    api.current = {
      undo: () => {
        if (live) return drop()
        if (!past.length && !sheet.length) return
        // after a reload there is no past, but strokes can still go one by one
        sheet = past.pop() ?? sheet.slice(0, -1)
        repaint()
        tell()
      },
      clear: () => {
        if (!sheet.length) return
        change([])
        repaint()
      },
    }
    tell()
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', moved)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('touchstart', stop)
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('gesturestart', stop)
      el.removeEventListener('contextmenu', stop)
    }
    // `initial` only counts on mount; a new sheet gets a new key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={box} className={`sp-board ${locked ? 'locked' : ''} ${colour === RUBBER ? 'rub' : ''}`} role="img" aria-label={t('Your drawing')}>
      <canvas ref={base} />
      <canvas ref={top} />
    </div>
  )
}

/** A finished drawing. With `play` it draws itself once, then calls `onDone`. */
export function Drawing({ ink, play = false, onDone, label, style }: { ink: string | undefined; play?: boolean; onDone?: () => void; label: string; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const quill = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const [drawing, setDrawing] = useState(false)

  useLayoutEffect(() => {
    if (ink === undefined) return
    const el = box.current!
    const strokes = decodeInk(ink) ?? []
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let playing = play && !still
    const whole = () => el.clientWidth && paint(prepare(canvas.current!, el.clientWidth), strokes)
    if (playing) {
      const run = new Replay(prepare(canvas.current!, el.clientWidth), strokes)
      let from = 0
      setDrawing(true)
      const step = (t: number) => {
        from ||= t
        if (run.to((t - from) / run.ms)) {
          playing = false
          setDrawing(false)
          done.current?.()
          return
        }
        if (quill.current) quill.current.style.transform = `translate(${(run.tip[0] / GRID) * el.clientWidth}px, ${(run.tip[1] / GRID) * el.clientWidth}px)`
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    } else {
      whole()
      if (play) done.current?.()
    }
    let width = el.clientWidth
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      if (playing) {
        cancelAnimationFrame(frame)
        playing = false
        setDrawing(false)
        done.current?.()
      }
      whole()
    })
    watch.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      setDrawing(false)
    }
  }, [ink, play])

  return (
    <div ref={box} className="sp-sheet" role="img" aria-label={label} style={style}>
      <canvas ref={canvas} />
      {ink === undefined && <span className="sp-sheet-wait">{t('The picture is on its way…')}</span>}
      {drawing && (
        <div ref={quill} className="sp-quill">
          <Quill />
        </div>
      )}
    </div>
  )
}
