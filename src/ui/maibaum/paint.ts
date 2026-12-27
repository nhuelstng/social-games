// The village by moonlight, painted once. Seen from above, but a little from the
// south: roofs on top, the front of each house below, as in old picture maps.
// Everything in metres; the caller sets the scale.
import { t } from '../../lang'
import { RIM, RING, type Village } from '../../game/maibaum/village'

type G = CanvasRenderingContext2D
/** Height of a house front as it is drawn. */
export const FRONT = 1.5
/** Where the moon throws things. */
const FALL = { x: 2.3, y: 1.7 }

export const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0
  let t = Math.imul(n ^ (n >>> 15), 1 | n)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export function poly(g: G, pts: number[], fill?: string) {
  g.beginPath()
  for (let i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1])
  g.closePath()
  if (fill) (g.fillStyle = fill), g.fill()
}
export function oval(g: G, x: number, y: number, rx: number, ry: number, fill: string, turn = 0) {
  g.fillStyle = fill
  g.beginPath()
  g.ellipse(x, y, rx, ry, turn, 0, 7)
  g.fill()
}

export function paintVillage(g: G, v: Village) {
  const { def, w, h } = v, rng = seeded(def.id.length * 977)
  // Meadow outside, trodden earth and grass inside.
  g.fillStyle = '#1b3038'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < w * h * 1.1; i++) {
    const x = rng() * w, y = rng() * h
    if (v.inside(x, y)) continue
    g.strokeStyle = rng() < 0.5 ? '#26444a' : '#14272f'
    g.lineWidth = 0.05
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + 0.08 * (rng() - 0.5), y - 0.12 - rng() * 0.2)
    g.stroke()
  }
  g.fillStyle = '#2e4550'
  g.fillRect(RIM, RIM, w - 2 * RIM, h - 2 * RIM)
  for (let i = 0; i < 240; i++) {
    const x = RIM + rng() * (w - 2 * RIM), y = RIM + rng() * (h - 2 * RIM)
    oval(g, x, y, 0.4 + rng() * 1.5, 0.3 + rng(), rng() < 0.5 ? 'rgba(70,104,96,.16)' : 'rgba(20,34,48,.16)', rng() * 3)
  }
  roads(g, v, rng)
  green(g, v)
  brook(g, v, rng)
  border(g, v)
  for (const [x, y, bw, bh] of def.bushes) oval(g, x + bw / 2 + 0.5, y + bh / 2 + 0.45, bw * 0.62, bh * 0.55, 'rgba(6,10,26,.42)')
  shadows(g, v)
  for (const [x, y, bw, bh] of def.low) fence(g, x, y, bw, bh)
  for (const [i, [x, y, bw, bh, kind]] of def.houses.entries()) house(g, x, y, bw, bh, kind, seeded(i * 31 + 5))
  for (const [x, y] of def.fountains) fountain(g, x, y)
}

function roads(g: G, v: Village, rng: () => number) {
  const { def } = v, h = def.home
  g.lineCap = g.lineJoin = 'round'
  const each = (f: (x: number, y: number, cx: number, cy: number, ox: number, oy: number) => void) => {
    for (const e of def.exits) {
      const dx = e.x <= RIM ? -1 : e.x >= v.w - RIM ? 1 : 0, dy = dx ? 0 : e.y <= RIM ? -1 : 1
      // Straight in from the border first, then towards the green.
      f(e.x + dx * RIM, e.y + dy * RIM, dx ? h.x + dx * 9 : e.x, dy ? h.y + dy * 9 : e.y, h.x, h.y)
    }
  }
  for (const [width, colour] of [[3.4, '#364f59'], [2.7, '#42606a']] as const) {
    g.strokeStyle = colour
    g.lineWidth = width
    each((x, y, cx, cy, ox, oy) => (g.beginPath(), g.moveTo(x, y), g.quadraticCurveTo(cx, cy, ox, oy), g.stroke()))
  }
  // Cobbles, a bit lighter towards the moon.
  each((x, y, cx, cy, ox, oy) => {
    for (let i = 0; i < 150; i++) {
      const t = rng(), u = 1 - t, a = (rng() - 0.5) * 2.4
      const px = u * u * x + 2 * u * t * cx + t * t * ox, py = u * u * y + 2 * u * t * cy + t * t * oy, dx = 2 * u * (cx - x) + 2 * t * (ox - cx), dy = 2 * u * (cy - y) + 2 * t * (oy - cy), l = Math.hypot(dx, dy) || 1
      const qx = px - (dy / l) * a, qy = py + (dx / l) * a, r = 0.1 + rng() * 0.09
      oval(g, qx + 0.03, qy + 0.04, r, r * 0.8, '#2b424c')
      oval(g, qx, qy, r, r * 0.8, rng() < 0.3 ? '#6b8790' : '#567480')
    }
  })
}

/** The green with the trestles and the chalk ring. */
function green(g: G, v: Village) {
  const { x, y, a } = v.def.home, rng = seeded(3)
  oval(g, x, y, RING - 0.5, RING - 0.9, '#35584f')
  for (let i = 0; i < 150; i++) {
    const t = rng() * 7, r = Math.sqrt(rng()) * (RING - 1)
    g.fillStyle = rng() < 0.12 ? '#c9d6c4' : rng() < 0.5 ? '#40675a' : '#2b4a45'
    g.fillRect(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.92, 0.07, 0.14)
  }
  g.save()
  g.translate(x, y)
  g.rotate(a)
  for (const o of [-2.6, 2.6]) {
    oval(g, o + 0.25, 0.35, 0.5, 0.6, 'rgba(6,10,26,.4)')
    g.strokeStyle = '#6f5038'
    g.lineWidth = 0.14
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(o - 0.25 * s, -0.55)
      g.lineTo(o + 0.25 * s, 0.6)
      g.stroke()
    }
    g.strokeStyle = '#8f6c4c'
    g.beginPath()
    g.moveTo(o, -0.5)
    g.lineTo(o, 0.5)
    g.stroke()
  }
  g.restore()
}

function brook(g: G, v: Village, rng: () => number) {
  for (const [x, y, w, h] of v.def.water) {
    g.fillStyle = '#20414b'
    g.fillRect(x - 0.05, y - 0.25, w + 0.1, h + 0.5)
    g.fillStyle = '#16334f'
    g.fillRect(x, y, w, h)
    for (let i = 0; i < w * 3; i++) {
      g.fillStyle = `rgba(170,200,235,${0.12 + rng() * 0.3})`
      g.fillRect(x + rng() * (w - 0.8), y + 0.2 + rng() * (h - 0.4), 0.3 + rng() * 0.6, 0.05)
    }
  }
  for (const [x, y, w, h] of v.def.bridges) {
    // Under the planks the water goes on.
    g.fillStyle = '#122a42'
    g.fillRect(x, y + 0.4, w, h - 0.8)
    g.fillStyle = 'rgba(6,10,26,.5)'
    g.fillRect(x + 0.3, y + 0.3, w, h)
    for (let i = 0; i * 0.42 < h; i++) {
      g.fillStyle = i % 2 ? '#7b6148' : '#6b523c'
      g.fillRect(x + 0.1, y + i * 0.42, w - 0.2, 0.39)
    }
    g.fillStyle = '#9a7d5e'
    for (const s of [x, x + w - 0.16]) g.fillRect(s, y - 0.15, 0.16, h + 0.3)
  }
}

function border(g: G, v: Village) {
  const { w, h, def } = v, post = (x: number, y: number) => {
    if (v.push(x, y, 0.1, true) || def.exits.some((e) => Math.hypot(e.x - x, e.y - y) < 2)) return
    oval(g, x + 0.3, y + 0.05, 0.4, 0.1, 'rgba(6,10,26,.45)')
    g.fillStyle = '#d7deea'
    g.fillRect(x - 0.09, y - 0.8, 0.18, 0.85)
    g.fillStyle = '#4a7fc0'
    for (const k of [0.05, 0.42]) poly(g, [x - 0.09, y - 0.8 + k, x + 0.09, y - 0.92 + k, x + 0.09, y - 0.74 + k, x - 0.09, y - 0.62 + k], '#4a7fc0')
  }
  g.strokeStyle = 'rgba(205,220,240,.34)'
  g.lineWidth = 0.09
  g.setLineDash([0.5, 0.4])
  g.strokeRect(RIM, RIM, w - 2 * RIM, h - 2 * RIM)
  g.setLineDash([])
  for (let x = RIM; x <= w - RIM; x += 2) post(x, RIM), post(x, h - RIM)
  for (let y = RIM + 2; y < h - RIM; y += 2) post(RIM, y), post(w - RIM, y)
  // The yellow sign at every road, as the law demands.
  for (const e of def.exits) {
    const side = e.x <= RIM || e.x >= w - RIM, x = side ? e.x : e.x + 2, y = side ? e.y - 1.7 : e.y
    oval(g, x + 0.5, y + 0.05, 0.9, 0.14, 'rgba(6,10,26,.45)')
    g.fillStyle = '#9aa3ad'
    for (const k of [-0.7, 0.62]) g.fillRect(x + k, y - 0.5, 0.08, 0.55)
    g.fillStyle = '#20232c'
    g.fillRect(x - 1.05, y - 1.35, 2.1, 0.95)
    g.fillStyle = '#e8bf3c'
    g.fillRect(x - 0.99, y - 1.29, 1.98, 0.83)
    // Letters of less than a pixel come out crippled, so the scale has to do it.
    g.save()
    g.translate(x, y)
    g.scale(0.01, 0.01)
    g.fillStyle = '#20232c'
    g.textAlign = 'center'
    g.font = '700 34px Karla, sans-serif'
    g.fillText(def.name, 0, -84, 186)
    g.font = '600 24px Karla, sans-serif'
    g.fillText(t(e.name), 0, -56, 186)
    g.restore()
  }
}

function shadows(g: G, v: Village) {
  g.fillStyle = 'rgba(7,11,30,.5)'
  g.beginPath()
  for (const [x, y, w, h, kind] of v.def.houses) {
    const k = kind === 2 ? 1.5 : kind === 1 ? 0.85 : 1, dx = FALL.x * k, dy = FALL.y * k
    g.moveTo(x, y + h)
    g.lineTo(x + dx, y + h + dy)
    g.lineTo(x + w + dx, y + h + dy)
    g.lineTo(x + w + dx, y + dy)
    g.lineTo(x + w, y)
    g.lineTo(x, y)
    g.closePath()
  }
  g.fill()
  for (const [x, y] of v.def.trees) oval(g, x + 1.5, y + 1, 1.9, 0.95, 'rgba(7,11,30,.45)', 0.6)
  for (const [x, y] of v.def.fountains) oval(g, x + 0.6, y + 0.5, 1.5, 1.2, 'rgba(7,11,30,.45)', 0.5)
}

function fence(g: G, x: number, y: number, w: number, h: number) {
  g.fillStyle = 'rgba(7,11,30,.45)'
  g.fillRect(x + 0.35, y + 0.25, w, h)
  const across = w > h, n = Math.round((across ? w : h) / 0.42)
  g.fillStyle = '#7d644b'
  if (across) for (const k of [-0.42, -0.1]) g.fillRect(x, y + k, w, 0.1)
  for (let i = 0; i <= n; i++) {
    const px = across ? x + (i * (w - 0.14)) / n : x + 0.1, py = across ? y + 0.2 : y + (i * h) / n
    poly(g, [px, py, px, py - 0.75, px + 0.08, py - 0.88, px + 0.16, py - 0.75, px + 0.16, py], i % 3 ? '#a08466' : '#8d7257')
  }
}

const ROOFS = [
  { sun: '#6d5560', shade: '#4a3a4c', line: '#3a2c3c', wall: '#75594a', trim: '#4c3830' },
  { sun: '#5f6379', shade: '#41455c', line: '#32364b', wall: '#b4b7bd', trim: '#5a7a68' },
  { sun: '#54626d', shade: '#38444f', line: '#2a343d', wall: '#c9cbd0', trim: '#7f8894' },
  { sun: '#5a5046', shade: '#3d362f', line: '#2e2823', wall: '#594434', trim: '#38291e' },
]
function house(g: G, x: number, y: number, w: number, h: number, kind: number, rng: () => number) {
  const c = ROOFS[kind], top = y - 0.25, foot = y + h, eave = foot - FRONT, mid = top + (eave - top) * 0.46, l = x - 0.28, r = x + w + 0.28
  // Front
  g.fillStyle = c.wall
  g.fillRect(x, eave - 0.1, w, FRONT + 0.1)
  if (kind === 3 || kind === 0) {
    g.fillStyle = 'rgba(20,12,10,.28)'
    for (let k = 0.3; k < w; k += 0.36) g.fillRect(x + k, eave, 0.05, FRONT)
  }
  if (kind === 0) (g.fillStyle = '#a9a7a4'), g.fillRect(x, foot - 0.55, w, 0.55)
  g.fillStyle = 'rgba(10,14,34,.34)'
  g.fillRect(x, eave, w, 0.34)
  const door = kind === 2 ? w * 0.72 : 0.5 + Math.floor(rng() * Math.max(1, w - 2.4))
  const n = Math.floor((w - 0.5) / 1.25)
  if (kind !== 3)
    for (let i = 0; i < n; i++) {
      const wx = x + 0.45 + (i * (w - 0.9 - 0.62)) / Math.max(1, n - 1)
      if (Math.abs(wx - (x + door)) < 0.85) continue
      window_(g, wx, eave + 0.45, kind, rng() < 0.6, c.trim)
    }
  // Door, or the gate of a barn
  g.fillStyle = c.trim
  if (kind === 3) {
    const gx = x + w / 2 - 1.1
    g.fillRect(gx, eave + 0.3, 2.2, FRONT - 0.3)
    g.strokeStyle = '#80644a'
    g.lineWidth = 0.08
    g.strokeRect(gx + 0.08, eave + 0.38, 1, FRONT - 0.42)
    g.strokeRect(gx + 1.12, eave + 0.38, 1, FRONT - 0.42)
    g.beginPath()
    for (const k of [0.08, 1.12]) g.moveTo(gx + k, foot - 0.05), g.lineTo(gx + k + 1, eave + 0.38)
    g.stroke()
  } else {
    g.fillRect(x + door - 0.06, eave + 0.42, 0.82, FRONT - 0.42)
    g.fillStyle = kind === 1 ? '#345246' : '#2f2320'
    g.fillRect(x + door, eave + 0.5, 0.7, FRONT - 0.5)
    g.fillStyle = '#e4b45c'
    g.fillRect(x + door + 0.55, eave + 1.02, 0.07, 0.07)
  }
  // Roof: the northern half has the moon on it.
  poly(g, [l + 0.25, top, r - 0.25, top, r, mid, l, mid], c.sun)
  poly(g, [l, mid, r, mid, r + 0.05, eave + 0.12, l - 0.05, eave + 0.12], c.shade)
  g.strokeStyle = c.line
  g.lineWidth = 0.045
  g.globalAlpha = 0.55
  g.beginPath()
  for (let k = top + 0.3; k < eave; k += 0.32) {
    g.moveTo(l + 0.06, k), g.lineTo(r - 0.06, k)
    for (let q = l + 0.2 + rng() * 0.3; q < r; q += 0.5) g.moveTo(q, k), g.lineTo(q, k + 0.16)
  }
  g.stroke()
  g.globalAlpha = 1
  g.fillStyle = '#a7b4cf'
  g.fillRect(l, mid - 0.06, r - l, 0.1)
  g.fillStyle = c.line
  g.fillRect(l - 0.05, eave + 0.04, r - l + 0.1, 0.1)
  if (kind === 0) {
    // Balcony with geraniums, and stones on the shingles.
    for (let i = 0; i < 7; i++) oval(g, l + 0.6 + rng() * (r - l - 1.2), top + 0.4 + rng() * (eave - top - 0.7), 0.13, 0.1, '#8b8f9f')
    g.fillStyle = '#4c3830'
    g.fillRect(x + 0.2, eave + 0.18, w - 0.4, 0.2)
    for (let k = 0.35; k < w - 0.3; k += 0.24) oval(g, x + k, eave + 0.17 - rng() * 0.05, 0.1, 0.09, rng() < 0.6 ? '#b5455a' : '#3d6a51')
  }
  if (kind !== 2 && kind !== 3) {
    const cx = x + w * (0.25 + rng() * 0.5), cy = mid + 0.1
    poly(g, [cx + 0.4, cy + 0.1, cx + 1, cy + 0.5, cx + 0.8, cy + 0.6, cx, cy + 0.2], 'rgba(8,10,28,.4)')
    g.fillStyle = '#7d6f73'
    g.fillRect(cx, cy - 0.75, 0.5, 0.9)
    g.fillStyle = '#99a3b8'
    g.fillRect(cx - 0.06, cy - 0.85, 0.62, 0.17)
    g.fillStyle = '#191a26'
    g.fillRect(cx + 0.1, cy - 0.83, 0.3, 0.09)
  }
  if (kind === 2) tower(g, x + 1.1, foot, eave)
}
function window_(g: G, x: number, y: number, kind: number, lit: boolean, trim: string) {
  const w = kind === 2 ? 0.4 : 0.6, h = kind === 2 ? 0.75 : 0.55
  if (kind !== 2) {
    g.fillStyle = trim
    g.fillRect(x - 0.22, y - 0.03, 0.2, h + 0.06)
    g.fillRect(x + w + 0.02, y - 0.03, 0.2, h + 0.06)
  }
  g.fillStyle = lit ? '#ffd27a' : '#27314c'
  g.fillRect(x, y, w, h)
  if (lit) {
    g.fillStyle = '#ffeab4'
    g.fillRect(x + 0.05, y + h * 0.4, w - 0.1, h * 0.55)
  }
  g.strokeStyle = lit ? '#8a5b2c' : '#8b95ad'
  g.lineWidth = 0.055
  g.strokeRect(x, y, w, h)
  g.beginPath()
  g.moveTo(x + w / 2, y)
  g.lineTo(x + w / 2, y + h)
  g.moveTo(x, y + h * 0.42)
  g.lineTo(x + w, y + h * 0.42)
  g.stroke()
  if (!lit) return
  // A warm patch in the street, longer than the window is high.
  g.save()
  g.globalCompositeOperation = 'lighter'
  const foot = y + 1.05, s = g.createLinearGradient(0, foot, 0, foot + 2.1)
  s.addColorStop(0, 'rgba(255,176,74,.34)')
  s.addColorStop(1, 'rgba(255,176,74,0)')
  g.fillStyle = s
  poly(g, [x - 0.05, foot, x + w + 0.05, foot, x + w + 0.55, foot + 2.1, x - 0.55, foot + 2.1])
  g.fill()
  g.restore()
}
/** Onion dome included. */
function tower(g: G, x: number, foot: number, eave: number) {
  const w = 2.1, top = eave - 3.2
  g.fillStyle = 'rgba(8,10,28,.35)'
  g.fillRect(x + w, top + 0.8, 0.8, eave - top - 0.7)
  g.fillStyle = '#d3d6dc'
  g.fillRect(x, top, w, foot - top)
  g.fillStyle = 'rgba(20,28,60,.28)'
  g.fillRect(x + w * 0.62, top, w * 0.38, foot - top)
  g.fillStyle = '#f1e6bb'
  g.beginPath()
  g.arc(x + w / 2, top + 1.1, 0.55, 0, 7)
  g.fill()
  g.strokeStyle = '#2a2433'
  g.lineWidth = 0.09
  g.stroke()
  g.beginPath()
  g.moveTo(x + w / 2 - 0.12, top + 0.72)
  g.lineTo(x + w / 2, top + 1.1)
  g.lineTo(x + w / 2 + 0.3, top + 1.1)
  g.stroke()
  g.fillStyle = '#2b3350'
  g.fillRect(x + w / 2 - 0.25, top + 2, 0.5, 0.8)
  g.fillStyle = '#8f99a8'
  g.fillRect(x - 0.12, top - 0.12, w + 0.24, 0.24)
  const m = x + w / 2, onion = () => {
    g.beginPath()
    g.moveTo(m - 0.85, top - 0.1)
    g.bezierCurveTo(m - 1.6, top - 1.1, m - 0.75, top - 1.6, m - 0.2, top - 2.2)
    g.lineTo(m, top - 2.9)
    g.lineTo(m + 0.2, top - 2.2)
    g.bezierCurveTo(m + 0.75, top - 1.6, m + 1.6, top - 1.1, m + 0.85, top - 0.1)
    g.closePath()
  }
  onion()
  g.fillStyle = '#3f6a60'
  g.fill()
  g.save()
  onion()
  g.clip()
  oval(g, m - 0.55, top - 0.95, 0.42, 0.75, 'rgba(180,220,215,.4)', 0.3)
  g.restore()
  g.strokeStyle = '#e4c163'
  g.lineWidth = 0.1
  g.beginPath()
  g.moveTo(m, top - 2.8)
  g.lineTo(m, top - 3.7)
  g.moveTo(m - 0.25, top - 3.4)
  g.lineTo(m + 0.25, top - 3.4)
  g.stroke()
}
function fountain(g: G, x: number, y: number) {
  oval(g, x, y + 0.12, 1.3, 1.1, '#55616f')
  oval(g, x, y - 0.1, 1.3, 1.08, '#9aa7b8')
  oval(g, x, y - 0.1, 1.04, 0.84, '#234a66')
  oval(g, x - 0.3, y - 0.3, 0.45, 0.2, 'rgba(190,215,245,.35)')
  g.fillStyle = '#8c98a9'
  g.fillRect(x - 0.17, y - 1.5, 0.34, 1.5)
  oval(g, x, y - 1.55, 0.3, 0.26, '#b3becd')
}

/** The crown of a tree, drawn over whoever walks under it. */
export function crown(g: G, x: number, y: number, n: number) {
  const rng = seeded(n * 7 + 1)
  g.fillStyle = '#4a3a34'
  g.fillRect(x - 0.17, y - 1.3, 0.34, 1.4)
  for (let i = 0; i < 9; i++) {
    const a = i * 0.75, r = 0.75 * (0.6 + rng() * 0.5)
    oval(g, x + Math.cos(a) * r * 1.15, y - 2.1 + Math.sin(a) * r, 0.75, 0.66, '#1f3f42')
  }
  for (let i = 0; i < 7; i++) oval(g, x - 0.35 + (rng() - 0.5) * 1.4, y - 2.5 + (rng() - 0.5) * 1, 0.42, 0.34, rng() < 0.5 ? '#2f5a55' : '#3d6d63')
}
export function bush(g: G, x: number, y: number, w: number, h: number) {
  const rng = seeded(Math.round(x * 13 + y))
  for (let i = 0; i < 16; i++) oval(g, x + 0.2 + rng() * (w - 0.4), y + 0.1 + (i / 16) * (h - 0.1), 0.42, 0.36, i % 3 ? '#24484a' : '#1c3a40')
  for (let i = 0; i < 9; i++) oval(g, x + 0.2 + rng() * (w - 0.5), y + rng() * (h - 0.4), 0.2, 0.15, '#3c6a62')
}
