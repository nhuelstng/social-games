/**
 * The paper clockwork on the main menu, drawn as SVG and turned with CSS.
 *
 * Every moving part sits in its own box, so the browser spins it on the GPU
 * without repainting. JavaScript only runs while the dial is dragged or snaps.
 */

const NS = 'http://www.w3.org/2000/svg'
export const SLOTS = 12
const STEP = 360 / SLOTS
const RING = 166

export interface DialGame {
  name: string
  /** SVG markup for the slot (dark on cream). Defaults to the mask. */
  icon?: string
}

export interface Clockwork {
  bring: (i: number) => void
  destroy: () => void
}

// Seeded noise, so the paper edges look cut by hand but stay the same on every load.
function noise(seed = 7) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [
  cx + r * Math.sin((deg * Math.PI) / 180),
  cy - r * Math.cos((deg * Math.PI) / 180),
]
const f = (n: number) => n.toFixed(1)
const circle = (cx: number, cy: number, r: number) =>
  `M${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}Z`

function roughCircle(rnd: () => number, cx: number, cy: number, r: number, jitter = 0.9, n = 96) {
  let d = ''
  for (let i = 0; i < n; i++) {
    const [x, y] = polar(cx, cy, r + (rnd() - 0.5) * 2 * jitter, (i / n) * 360)
    d += (i ? 'L' : 'M') + f(x) + ' ' + f(y)
  }
  return d + 'Z'
}

function sector(r1: number, r2: number, a1: number, a2: number) {
  const p = (r: number, a: number) => polar(200, 200, r, a).map(f).join(' ')
  return `M${p(r2, a1)}A${r2} ${r2} 0 0 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`
}

function gearPath(T: number, m: number, saw = false) {
  const pr = (m * T) / 2
  const ro = pr + m
  const rr = pr - 1.25 * m
  const t = 360 / T
  let d = ''
  for (let i = 0; i < T; i++) {
    const a = i * t
    const pts: [number, number][] = saw
      ? [[rr, a], [ro, a + 0.8 * t], [rr + 0.3 * (ro - rr), a + 0.86 * t]]
      : [[rr, a], [ro, a + 0.18 * t], [ro, a + 0.42 * t], [rr, a + 0.6 * t]]
    for (const [r, deg] of pts) {
      const [x, y] = polar(0, 0, r, deg)
      d += (d ? 'L' : 'M') + f(x) + ' ' + f(y)
    }
  }
  d += 'Z' + circle(0, 0, rr * 0.16)
  const holes = T > 14 ? 5 : 4
  for (let i = 0; i < holes; i++) {
    const [x, y] = polar(0, 0, rr * 0.58, (i / holes) * 360 + 18)
    d += circle(+f(x), +f(y), +f(rr * (T > 14 ? 0.22 : 0.18)))
  }
  return { d, ro }
}

function svg(viewBox: string, inner: string, cls?: string) {
  const s = document.createElementNS(NS, 'svg')
  s.setAttribute('viewBox', viewBox)
  s.setAttribute('aria-hidden', 'true')
  if (cls) s.setAttribute('class', cls)
  s.innerHTML = inner
  return s
}

function box(cls: string) {
  const el = document.createElement('div')
  el.className = cls
  return el
}

interface GearSpec {
  cx: number
  cy: number
  T: number
  m?: number
  color: string
  dur: number
  rev?: boolean
  o?: number
  shadow?: boolean
  saw?: boolean
  steps?: number
}

function gear(parent: HTMLElement, { cx, cy, T, m = 4, color, dur, rev, o = 0, shadow, saw, steps }: GearSpec) {
  const { d, ro } = gearPath(T, m, saw)
  const make = (fill: string, dx: number, dy: number) => {
    const el = box('cw-g' + (rev ? ' rev' : '') + (steps ? ' tick' : ''))
    Object.assign(el.style, {
      left: (cx - ro + dx) / 4 + '%',
      top: (cy - ro + dy) / 4 + '%',
      width: ro / 2 + '%',
      height: ro / 2 + '%',
    })
    el.style.setProperty('--d', dur + 's')
    el.style.setProperty('--o', o + 'deg')
    if (steps) el.style.setProperty('--steps', String(steps))
    el.append(svg(`${-ro} ${-ro} ${2 * ro} ${2 * ro}`, `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`))
    parent.append(el)
  }
  if (shadow) make('rgba(0,0,0,.35)', 3, 5)
  make(color, 0, 0)
}

const MASK = `<svg viewBox="0 0 200 260" aria-hidden="true"><path d="M100 10 C160 10 190 60 185 120 C180 190 140 250 100 250 C60 250 20 190 15 120 C10 60 40 10 100 10Z" fill="#222a38"/><path d="M50 110 Q70 90 92 112 Q70 124 50 110Z M150 110 Q130 90 108 112 Q130 124 150 110Z M80 180 Q100 196 120 180 L120 186 Q100 202 80 186Z" fill="#efe6d2"/></svg>`
const LOCK = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7.5" r="3.4" fill="#1a2233"/><path d="M8.2 9 L7.2 15.5 H12.8 L11.8 9Z" fill="#1a2233"/></svg>`

export function mountClockwork(
  clock: HTMLElement,
  games: DialGame[],
  onSelect: (i: number) => void,
): Clockwork {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const rnd = noise()
  const add = <T extends Element>(el: T) => (clock.append(el), el)

  // 1. big gears behind the clock, peeking out around the rim
  const back = add(box('cw-layer'))
  gear(back, { cx: 22, cy: 62, T: 40, m: 4.4, color: '#2f3e5e', dur: 120, shadow: true })
  gear(back, { cx: 384, cy: 318, T: 30, m: 4.4, color: '#2b3956', dur: 90, rev: true, shadow: true, o: 6 })
  gear(back, { cx: 372, cy: 46, T: 18, color: '#34456a', dur: 54, rev: true, shadow: true })

  // 2. the case: shadow of the clock and the dark interior seen through the windows
  add(
    svg(
      '0 0 400 400',
      `<path d="${roughCircle(rnd, 204, 206, 192, 1)}" fill="rgba(0,0,0,.4)"/>
      <circle cx="200" cy="200" r="150" fill="#10161f"/>
      <circle cx="200" cy="200" r="150" fill="url(#cw-glow)"/>
      <defs><radialGradient id="cw-glow"><stop offset="0" stop-color="#e07a4f" stop-opacity=".22"/><stop offset="1" stop-color="#e07a4f" stop-opacity="0"/></radialGradient></defs>`,
    ),
  )

  // 3. clockwork inside; each gear turns at a speed in proportion to its tooth count
  const works = add(box('cw-layer'))
  gear(works, { cx: 200, cy: 300, T: 28, color: '#b98c4e', dur: 56 })
  gear(works, { cx: 123.9, cy: 264.5, T: 14, color: '#8a6a4a', dur: 28, rev: true, o: 6 })
  gear(works, { cx: 275.4, cy: 247.2, T: 18, color: '#d0a862', dur: 36, rev: true, o: 4 })
  gear(works, { cx: 124, cy: 160, T: 16, color: '#c39a58', dur: 32, rev: true })
  gear(works, { cx: 98, cy: 128, T: 22, color: '#7d6044', dur: 44, o: 4 })
  // escapement: a saw-toothed wheel that steps once a second, and the anchor rocking over it
  gear(works, { cx: 272, cy: 171, T: 15, m: 3.6, color: '#d0a862', dur: 15, steps: 15, saw: true })
  const anchor = box('cw-anchor')
  Object.assign(anchor.style, { left: 242 / 4 + '%', top: 117 / 4 + '%', width: 60 / 4 + '%', height: 48 / 4 + '%' })
  anchor.append(
    svg(
      '0 0 60 48',
      `<path d="M30 2 C14 6 6 18 6 34 L2 44 L12 40 L13 32 C14 22 20 15 30 13 C40 15 46 22 47 32 L48 40 L58 44 L54 34 C54 18 46 6 30 2Z" fill="#8fa0c0"/>
      <circle cx="30" cy="6" r="3.5" fill="#1a2233"/>`,
    ),
  )
  works.append(anchor)

  // 4. paper face with windows cut into it, its shadow falling into the windows, and engraving
  const windows = sector(58, 122, 140, 250) + circle(117, 152, 19) + circle(270.4, 150.7, 30)
  const faceOuter = roughCircle(rnd, 200, 200, 148, 0.8)
  let ticks = ''
  for (let i = 0; i < 60; i++) {
    const long = i % 5 === 0
    const [x1, y1] = polar(200, 200, 132, i * 6)
    const [x2, y2] = polar(200, 200, long ? 124 : 128, i * 6)
    ticks += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#a9967a" stroke-width="${long ? 2 : 0.8}"/>`
  }
  add(
    svg(
      '0 0 400 400',
      `<path d="${faceOuter}${windows}" fill="rgba(0,0,0,.5)" fill-rule="evenodd" transform="translate(3 5)"/>
      <path d="${faceOuter}${windows}" fill="#efe6d2" fill-rule="evenodd"/>
      <path d="${windows}" fill="none" stroke="#c8b998" stroke-width="1.2"/>
      <circle cx="200" cy="200" r="136" fill="none" stroke="#d8ccb2" stroke-width="1"/>
      <circle cx="200" cy="200" r="44" fill="none" stroke="#d8ccb2" stroke-width="1"/>
      ${ticks}
      <path d="${roughCircle(rnd, 203, 205, 168, 0.6)}${circle(203, 205, 142)}" fill="rgba(0,0,0,.4)" fill-rule="evenodd"/>`,
    ),
  )

  // 5. the dial ring that turns, carrying one medallion per hour
  const dial = add(box('cw-dial'))
  let rivets = ''
  for (let i = 0; i < SLOTS; i++) {
    const [x, y] = polar(200, 200, RING, i * STEP + STEP / 2)
    rivets += `<circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="#b98c4e"/>`
    const [a1, b1] = polar(200, 200, 186, i * STEP + STEP / 2)
    const [a2, b2] = polar(200, 200, 180, i * STEP + STEP / 2)
    rivets += `<line x1="${f(a1)}" y1="${f(b1)}" x2="${f(a2)}" y2="${f(b2)}" stroke="#5a6d93" stroke-width="1.5"/>`
  }
  dial.append(
    svg(
      '0 0 400 400',
      `<path d="${roughCircle(rnd, 200, 200, 192, 1.1)}${circle(200, 200, 142)}" fill="#2f3e5e" fill-rule="evenodd"/>
      <circle cx="200" cy="200" r="145" fill="none" stroke="#3f5275" stroke-width="2"/>
      <circle cx="200" cy="200" r="187" fill="none" stroke="#3f5275" stroke-width="1"/>
      ${rivets}`,
    ),
  )
  const slots: HTMLButtonElement[] = []
  for (let i = 0; i < SLOTS; i++) {
    const g = games[i]
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'cw-slot ' + (g ? 'game' : 'sealed')
    b.setAttribute('aria-label', g ? g.name : 'Empty slot')
    b.tabIndex = -1
    const [x, y] = polar(200, 200, RING, i * STEP)
    Object.assign(b.style, { left: `calc(${x / 4}% - 5.75%)`, top: `calc(${y / 4}% - 5.75%)` })
    b.innerHTML = `<span class="cw-face">${g ? (g.icon ?? MASK) : LOCK}</span>`
    b.dataset.i = String(i)
    dial.append(b)
    slots.push(b)
  }

  // 6. the fixed pointer and main hand, which always point at the top hour, and the ticking second hand
  const hand = add(
    svg(
      '0 0 400 400',
      `<path d="M200 -2 L212 -14 L188 -14Z" fill="#000" opacity=".4" transform="translate(2 3)"/>
      <path d="M200 -2 L212 -14 L188 -14Z" fill="#e07a4f"/>
      <path d="M200 268 C192 256 192 244 200 236 C208 244 208 256 200 268Z" fill="#222a38"/>
      <path d="M198 236 L198 118 L200 74 L202 118 L202 236Z" fill="#222a38"/>
      <path d="M200 112 L211 96 L200 80 L189 96Z" fill="#222a38"/>
      <path d="M200 106 L205 96 L200 87 L195 96Z" fill="#e07a4f"/>`,
      'cw-hand',
    ),
  )
  const secs = add(box('cw-seconds'))
  secs.append(
    svg(
      '0 0 400 400',
      `<line x1="200" y1="222" x2="200" y2="96" stroke="#e07a4f" stroke-width="1.6"/>
      <circle cx="200" cy="200" r="11" fill="#e07a4f"/><circle cx="200" cy="200" r="4" fill="#222a38"/>`,
    ),
  )

  // turning
  let a = 0
  let shown = -1
  let anim = 0
  let intro = 0
  const norm = (d: number) => (((d % 360) + 540) % 360) - 180
  const current = () => ((Math.round(-a / STEP) % SLOTS) + SLOTS) % SLOTS
  function setA(v: number) {
    a = v
    dial.style.transform = `rotate(${a}deg)`
    dial.style.setProperty('--a', a + 'deg')
    const i = current()
    if (i === shown) return
    if (shown >= 0) {
      hand.classList.remove('nod')
      void hand.getBoundingClientRect()
      hand.classList.add('nod')
    }
    shown = i
    slots.forEach((s, j) => (s.tabIndex = j === i ? 0 : -1))
    onSelect(i)
  }
  const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2)
  function turnTo(target: number, ms = 520) {
    cancelAnimationFrame(anim)
    clearTimeout(intro) // whoever turns the dial before it has swung in means it
    if (reduced) return setA(target)
    const from = a
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      setA(from + (target - from) * easeOutBack(t))
      if (t < 1) anim = requestAnimationFrame(step)
    }
    anim = requestAnimationFrame(step)
  }
  const snapNear = (v: number) => Math.round(v / STEP) * STEP
  const bring = (i: number) => turnTo(a + norm(-i * STEP - a))

  const angleAt = (e: PointerEvent) => {
    const r = clock.getBoundingClientRect()
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI
  }
  let drag: { x: number; y: number; last: number; t: number; v: number; moved: boolean; target: HTMLElement | null } | null = null
  const down = (e: PointerEvent) => {
    cancelAnimationFrame(anim)
    clearTimeout(intro)
    const target = (e.target as Element).closest<HTMLElement>('.cw-slot')
    drag = { x: e.clientX, y: e.clientY, last: angleAt(e), t: performance.now(), v: 0, moved: false, target }
    clock.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (!drag) return
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return
    drag.moved = true
    clock.classList.add('dragging')
    const ang = angleAt(e)
    const now = performance.now()
    const d = norm(ang - drag.last)
    drag.v = 0.7 * drag.v + 0.3 * (d / Math.max(1, now - drag.t))
    drag.last = ang
    drag.t = now
    setA(a + d)
  }
  const up = () => {
    if (!drag) return
    clock.classList.remove('dragging')
    if (!drag.moved) {
      if (drag.target) bring(Number(drag.target.dataset.i))
      else turnTo(snapNear(a))
    } else turnTo(snapNear(a + Math.max(-90, Math.min(90, drag.v * 240))))
    drag = null
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    turnTo(snapNear(a) + (e.deltaY > 0 ? -STEP : STEP), 380)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') turnTo(snapNear(a) - STEP, 380)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') turnTo(snapNear(a) + STEP, 380)
    else return
    e.preventDefault()
    slots[current()]?.focus({ preventScroll: true })
  }
  clock.addEventListener('pointerdown', down)
  clock.addEventListener('pointermove', move)
  clock.addEventListener('pointerup', up)
  clock.addEventListener('pointercancel', up)
  clock.addEventListener('wheel', wheel, { passive: false })
  clock.addEventListener('keydown', key)

  // the dial swings into place once on arrival
  setA(reduced ? 0 : 75)
  if (!reduced) intro = window.setTimeout(() => turnTo(0, 1100), 250)

  return {
    bring,
    destroy() {
      clearTimeout(intro)
      cancelAnimationFrame(anim)
      clock.replaceChildren()
    },
  }
}
