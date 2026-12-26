/**
 * The main menu's clock: a carved Alpine house clock with an open movement.
 *
 * Every moving part sits in its own box, so the browser turns it on the GPU
 * without repainting. JavaScript only runs while the dial is dragged or snaps.
 *
 * The movement is a real going train, and everything is derived from one beat
 * (one swing of the pendulum, 1 s):
 *
 *   mainspring barrel (48) → centre pinion (12), on the seconds hand's arbor
 *   centre wheel (48)      → escape pinion (16), on the escape wheel's arbor
 *   escape wheel (10)      → anchor and pendulum, letting half a tooth by per beat
 *
 * So per beat the centre turns 6°, the escape wheel 18° the other way and the
 * barrel 1.5° the other way. Touching wheels share a module and a pitch point.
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

/** A slice of the clock face from angle a1 clockwise to a2. */
function sector(r: number, a1: number, a2: number) {
  const p = (a: number) => polar(200, 200, r, a).map(f).join(' ')
  return `M200 200L${p(a1)}A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${p(a2)}Z`
}

const HEART = 'M0 7C-9 0-8-7-4-7C-1.5-7 0-5 0-3.5C0-5 1.5-7 4-7C8-7 9 0 0 7Z'

/** A toothed wheel around 0,0. Tooth i is centred on (i + 0.3) * 360 / T degrees. */
function gearPath(T: number, m: number) {
  const pr = (m * T) / 2
  const t = 360 / T
  let d = ''
  for (let i = 0; i < T; i++) {
    for (const [r, k] of [[pr - 1.25 * m, 0], [pr + m, 0.18], [pr + m, 0.42], [pr - 1.25 * m, 0.6]]) {
      d += (d ? 'L' : 'M') + polar(0, 0, r, (i + k) * t).map(f).join(' ')
    }
  }
  return d + 'Z'
}

/** Escape wheel for anticlockwise running: steep faces lead. Tooth 0 has its tip at 0 degrees. */
function escapePath(T: number, r: number) {
  let d = ''
  for (let i = 0; i < T; i++) {
    const a = (i * 360) / T
    for (const [q, k] of [[r - 11, 4], [r, 0], [r, 2.5], [r - 11, 22]]) {
      d += (d ? 'L' : 'M') + polar(0, 0, q, a + k).map(f).join(' ')
    }
  }
  return d + 'Z'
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

// ---------- the movement ----------

type Point = [number, number]
const M = 2.2
const BEAT = 1000
const CENTRE = { at: [200, 200] as Point, wheel: 48, pinion: 12 }
const BARREL_TEETH = 48
const ESCAPE = { pinion: 16, teeth: 10, r: 33 }
const TO_ESCAPE = 62 // clock angle from the centre to the escape wheel
const TO_BARREL = 215
const escapeAt = polar(200, 200, (M * (CENTRE.wheel + ESCAPE.pinion)) / 2, TO_ESCAPE)
const barrelAt = polar(200, 200, (M * (CENTRE.pinion + BARREL_TEETH)) / 2, TO_BARREL)
// The pallets touch the wheel 90° apart (2.5 teeth); the tangents there meet at the anchor's pivot.
const anchorAt: Point = [escapeAt[0], escapeAt[1] - ESCAPE.r * Math.SQRT2]
const PALLET = 4
const SWING = 7

/** Angles that put a tooth of the driver into a gap of the driven wheel. */
const toothAt = (T: number, deg: number) => deg - 0.3 * (360 / T)
const gapAt = (T: number, deg: number) => deg - 0.8 * (360 / T)

/** Rest, then a quick step in the middle of each swing, `beats` times per turn. */
function beatEasing(beats: number) {
  const pts = ['0 0%']
  for (let k = 0; k < beats; k++) {
    const at = (x: number) => (((k + x) / beats) * 100).toFixed(3) + '%'
    pts.push(`${(k / beats).toFixed(5)} ${at(0.5)}`, `${((k + 1) / beats).toFixed(5)} ${at(0.62)}`)
  }
  return `linear(${pts.join(',')},1 100%)`
}

/** Turns an element `perBeat` degrees with every beat, starting from `from`. */
function run(el: Element, perBeat: number, from = 0) {
  const beats = Math.round(360 / Math.abs(perBeat))
  const frames = [0, Math.sign(perBeat) * 360].map((d) => ({ transform: `rotate(${from + d}deg)` }))
  const timing = { duration: beats * BEAT, iterations: Infinity }
  try {
    return el.animate(frames, { ...timing, easing: beatEasing(beats) })
  } catch {
    return el.animate(frames, { ...timing, easing: `steps(${beats}, jump-both)` }) // no linear() yet
  }
}

/** A part centred on `at`, `r` units in each direction, with its paper shadow. */
function part(parent: Element, [cx, cy]: Point, r: number, inner: string) {
  const el = box('cw-part')
  Object.assign(el.style, { left: (cx - r) / 4 + '%', top: (cy - r) / 4 + '%', width: r / 2 + '%', height: r / 2 + '%' })
  el.append(svg(`${-r} ${-r} ${2 * r} ${2 * r}`, inner))
  parent.append(el)
  return el
}

function mountMovement(works: Element, reduced: boolean) {
  const moves: Animation[] = []
  const turning = (at: Point, r: number, inner: string, perBeat: number, from: number, shadow?: string) => {
    if (shadow) {
      const s = part(works, [at[0] + 2, at[1] + 3], r, `<path d="${shadow}" fill="rgba(0,0,0,.38)" fill-rule="evenodd"/>`)
      s.style.transform = `rotate(${from}deg)`
      if (!reduced) moves.push(run(s, perBeat, from))
    }
    const el = part(works, at, r, inner)
    el.style.transform = `rotate(${from}deg)`
    if (!reduced) moves.push(run(el, perBeat, from))
  }
  const paper = (d: string, fill: string) => `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`
  const windowsIn = (n: number, r: number, hole: number) =>
    Array.from({ length: n }, (_, i) => {
      const [x, y] = polar(0, 0, r, (i / n) * 360)
      return circle(+f(x), +f(y), hole)
    }).join('')

  // back to front: escape wheel, then the plane of the centre wheel, then the plane of the barrel
  const locked = 45 + ((PALLET / 2 / ESCAPE.r) * 180) / Math.PI // a tooth resting on the right-hand pallet
  const escape = escapePath(ESCAPE.teeth, ESCAPE.r)
  turning(escapeAt, ESCAPE.r, paper(escape, '#e3c27c'), -18, locked, escape)

  const centre = gearPath(CENTRE.wheel, M) + windowsIn(6, 31, 10.5)
  turning(CENTRE.at, 56, paper(centre, '#c39a55'), 6, toothAt(CENTRE.wheel, TO_ESCAPE), centre)
  turning(
    escapeAt, 20,
    paper(gearPath(ESCAPE.pinion, M), '#8a6238') + '<circle r="4" fill="#efe6d2"/>',
    -18, gapAt(ESCAPE.pinion, TO_ESCAPE + 180),
  )

  const barrel = gearPath(BARREL_TEETH, M)
  let spring = ''
  for (let a = 0; a <= 360 * 5; a += 15) spring += (a ? 'L' : 'M') + polar(0, 0, 7 + (a / 1800) * 28, a).map(f).join(' ')
  turning(
    barrelAt, 56,
    paper(barrel, '#a97b41') +
      `<circle r="39" fill="#3a2a20"/><path d="${spring}" fill="none" stroke="#a9b8d4" stroke-width="2.2"/>
      <circle r="7.5" fill="#e3c27c"/><path d="M-3 -3h6v6h-6z" fill="#3a2a20"/>`,
    -1.5, toothAt(BARREL_TEETH, TO_BARREL + 180), barrel,
  )
  turning(CENTRE.at, 16, paper(gearPath(CENTRE.pinion, M), '#efd9a4'), 6, gapAt(CENTRE.pinion, TO_BARREL))

  // anchor and pendulum are one piece, so they always agree
  const tip = ESCAPE.r / Math.SQRT2
  const out = tip + 7.5
  const up = tip - 7.5
  const pendulum = part(
    works, anchorAt, 134,
    `<g stroke="#a9b8d4" fill="none">
      <path d="M${-out} ${up}Q-20 -4 0 -4Q20 -4 ${out} ${up}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M${-tip} ${tip}L${-out - 1} ${up - 1}M${tip} ${tip}L${out + 1} ${up - 1}" stroke-width="${PALLET}"/>
    </g>
    <path d="M-1.3 0h2.6v112h-2.6z" fill="#efe6d2"/>
    <circle cx="1.5" cy="116.5" r="13" fill="rgba(0,0,0,.4)"/><circle cy="114" r="13" fill="#c8463c"/>
    <path d="${HEART}" transform="translate(0 114.5)" fill="#efe6d2"/>
    <circle r="4.5" fill="#e3c27c"/><circle r="1.6" fill="#3a2a20"/>`,
  )
  pendulum.style.transform = `rotate(${SWING}deg)`
  if (!reduced) {
    moves.push(
      pendulum.animate([{ transform: `rotate(${SWING}deg)` }, { transform: `rotate(${-SWING}deg)` }], {
        duration: BEAT,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'cubic-bezier(.37,0,.63,1)',
      }),
    )
  }
  return moves
}

// ---------- the carved house around the dial ----------

function house() {
  const flowers = (x: number) => {
    const blooms = [[0, 0], [11, -6], [22, 1], [33, -5], [44, 0], [6, 8], [27, 8], [39, 9]]
    return `<g transform="translate(${x} 362)"><path d="M-8 14C-6 -8 8 -12 22 -8C36 -12 52 -8 54 14Z" fill="#4f6a4c"/>
      ${blooms.map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="5.5" fill="${i % 3 ? '#c8463c' : '#e07a4f'}"/>`).join('')}
      <path d="M-12 14H58L54 34H-8Z" fill="#8a6238"/><path d="M-12 14H58V18H-12Z" fill="#a97b41"/></g>`
  }
  let scallops = ''
  for (let i = 0; i < 11; i++) {
    const x = 200 - i * 19.5
    const y = -50 + i * 11
    for (const s of [-1, 1]) {
      if (!i && s > 0) continue
      scallops += `<circle cx="${200 + s * (200 - x)}" cy="${y}" r="10" fill="#a97b41"/>`
    }
  }
  return `<path d="M26 40H386V404H26Z" fill="rgba(0,0,0,.35)"/>
    <path d="M20 50L200 -56L380 50V398H20Z" fill="#6b4c34"/>
    <path d="M56 28V398M92 8V398M308 8V398M344 28V398" stroke="#5a3f2b" stroke-width="2"/>
    ${scallops}
    <path d="M200 -84L426 45L416 62L200 -61L-16 62L-26 45Z" fill="rgba(0,0,0,.35)" transform="translate(3 6)"/>
    <path d="M200 -84L426 45L416 62L200 -61L-16 62L-26 45Z" fill="#8a6238"/>
    <path d="M200 -84L426 45L423 50L200 -77L-23 50L-26 45Z" fill="#c39a55"/>
    <path d="${HEART}" transform="translate(200 -36) scale(1.15)" fill="#2b1f19"/>
    ${flowers(26)}${flowers(328)}
    <path d="M4 396H396V408H4Z" fill="#8a6238"/><path d="M4 396H396V399H4Z" fill="#c39a55"/>`
}

/** Edelweiss, painted on the closed part of the face. */
function edelweiss(x: number, y: number) {
  const petal = (a: number, s: number, c: string) =>
    `<path d="M0 0C-7 -7 -5 -19 0 -25C5 -19 7 -7 0 0Z" transform="rotate(${a}) scale(${s})" fill="${c}"/>`
  return `<g transform="translate(${x} ${y})">
    <path d="M-4 6C-12 16 -24 18 -32 14C-28 8 -18 2 -4 6ZM6 4C16 6 24 14 24 22C16 22 8 16 6 4Z" fill="#6f8a6b"/>
    ${[0, 60, 120, 180, 240, 300].map((a) => petal(a, 1, '#7f97bb')).join('')}
    ${[30, 90, 150, 210, 270, 330].map((a) => petal(a, 0.82, '#fbf7ec')).join('')}
    ${[0, 72, 144, 216, 288].map((a) => { const [u, v] = polar(0, 0, 4, a); return `<circle cx="${f(u)}" cy="${f(v)}" r="2.7" fill="#d9a441"/>` }).join('')}
  </g>`
}

const MASK = `<svg viewBox="0 0 200 260" aria-hidden="true"><path d="M100 10 C160 10 190 60 185 120 C180 190 140 250 100 250 C60 250 20 190 15 120 C10 60 40 10 100 10Z" fill="#222a38"/><path d="M50 110 Q70 90 92 112 Q70 124 50 110Z M150 110 Q130 90 108 112 Q130 124 150 110Z M80 180 Q100 196 120 180 L120 186 Q100 202 80 186Z" fill="#efe6d2"/></svg>`
const LOCK = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7.5" r="3.4" fill="#2b1f19"/><path d="M8.2 9 L7.2 15.5 H12.8 L11.8 9Z" fill="#2b1f19"/></svg>`

export function mountClockwork(
  clock: HTMLElement,
  games: DialGame[],
  onSelect: (i: number) => void,
): Clockwork {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const rnd = noise()
  const add = <T extends Element>(el: T) => (clock.append(el), el)

  // 1. the house, the shadow of the clock and the blue back plate of the movement
  add(
    svg(
      '0 0 400 400',
      `${house()}
      <path d="${roughCircle(rnd, 204, 207, 192, 1)}" fill="rgba(0,0,0,.4)"/>
      <circle cx="200" cy="200" r="150" fill="#26375a"/>
      <circle cx="200" cy="200" r="150" fill="url(#cw-raute)"/>
      <defs><pattern id="cw-raute" width="20" height="32" patternUnits="userSpaceOnUse"><path d="M10 0L20 16L10 32L0 16Z" fill="#2f4470"/></pattern></defs>`,
    ),
  )

  // 2. the movement
  const works = add(box('cw-layer'))
  const moves = mountMovement(works, reduced)

  // 3. paper face: closed at the top left, open over the movement
  const opening = sector(117, 17, 284)
  const faceOuter = roughCircle(rnd, 200, 200, 148, 0.8)
  let ticks = ''
  for (let i = 0; i < 60; i++) {
    const long = i % 5 === 0
    const [x1, y1] = polar(200, 200, 137, i * 6)
    const [x2, y2] = polar(200, 200, long ? 126 : 131, i * 6)
    ticks += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${long ? '#6b4c34' : '#a9967a'}" stroke-width="${long ? 3 : 1}"/>`
  }
  add(
    svg(
      '0 0 400 400',
      `<path d="${faceOuter}${opening}" fill="rgba(0,0,0,.4)" fill-rule="evenodd" transform="translate(2 4)"/>
      <path d="${faceOuter}${opening}" fill="#efe6d2" fill-rule="evenodd"/>
      <path d="${opening}" fill="none" stroke="#c39a55" stroke-width="2"/>
      ${ticks}
      ${edelweiss(146, 134)}
      <path d="${roughCircle(rnd, 203, 205, 168, 0.6)}${circle(203, 205, 142)}" fill="rgba(0,0,0,.3)" fill-rule="evenodd"/>`,
    ),
  )

  // 4. the dial ring that turns, in blue and white Rauten, carrying one medallion per hour
  const dial = add(box('cw-dial'))
  let rauten = ''
  const N = 48
  for (let i = 0; i < N; i++) {
    for (const r of [156, 178]) {
      const c = (i * 360) / N
      const w = 180 / N
      const p = [polar(200, 200, r - 11, c), polar(200, 200, r, c + w), polar(200, 200, r + 11, c), polar(200, 200, r, c - w)]
      rauten += `M${p.map((q) => q.map(f).join(' ')).join('L')}Z`
    }
  }
  dial.append(
    svg(
      '0 0 400 400',
      `<path d="${roughCircle(rnd, 200, 200, 193, 1.1)}${circle(200, 200, 142)}" fill="#8a6238" fill-rule="evenodd"/>
      <path d="${circle(200, 200, 189)}${circle(200, 200, 145)}" fill="#4a6799" fill-rule="evenodd"/>
      <path d="${rauten}" fill="#dfe0d8"/>
      <circle cx="200" cy="200" r="189" fill="none" stroke="#c39a55" stroke-width="1.6"/>
      <circle cx="200" cy="200" r="144" fill="none" stroke="#c39a55" stroke-width="2.4"/>`,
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

  // 5. the fixed pointer and main hand, which always point at the top hour, and the seconds hand
  const hand = add(
    svg(
      '0 0 400 400',
      `<path d="M200 5 L213 -13 L187 -13Z" fill="#000" opacity=".4" transform="translate(2 3)"/>
      <path d="M200 5 L213 -13 L187 -13Z" fill="#e07a4f"/>
      <path d="M197.5 200 L198 118 L200 74 L202 118 L202.5 200Z" fill="#2b1f19"/>
      <path d="M200 112 L211 96 L200 80 L189 96Z" fill="#2b1f19"/>
      <path d="M200 106 L205 96 L200 87 L195 96Z" fill="#e07a4f"/>`,
      'cw-hand',
    ),
  )
  const secs = add(box('cw-seconds'))
  secs.append(
    svg(
      '0 0 400 400',
      `<line x1="200" y1="226" x2="200" y2="90" stroke="#e07a4f" stroke-width="2"/>
      <circle cx="200" cy="200" r="6" fill="#e07a4f"/><circle cx="200" cy="200" r="2.2" fill="#2b1f19"/>`,
    ),
  )
  if (!reduced) moves.push(run(secs, 6))
  // one shared start, so the whole movement stays on the same beat
  const start = document.timeline.currentTime
  for (const m of moves) m.startTime = start

  // turning
  let a = 0
  let shown = -1
  let anim = 0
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
  const intro = reduced ? 0 : window.setTimeout(() => turnTo(0, 1100), 250)

  return {
    bring,
    destroy() {
      clearTimeout(intro)
      cancelAnimationFrame(anim)
      for (const m of moves) m.cancel()
      clock.replaceChildren()
    },
  }
}
