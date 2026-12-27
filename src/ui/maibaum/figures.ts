// People and beasts of the night, drawn fresh every frame: paper puppets that
// stand upright on the map. One unit is a metre, (0, 0) is where the feet are.
import { oval, poly } from './paint'

type G = CanvasRenderingContext2D
export const TEAM = ['#5aa7e0', '#e8694a'] as const

export interface Pose {
  thief: boolean
  team: 0 | 1
  /** Makes two people of one gang tell apart. */
  look: number
  /** Facing right (or left). */
  right: boolean
  /** Phase of the steps, and how fast they are, 0 … 1. */
  walk: number
  speed: number
  carrying?: boolean
  /** Holds on to something, laughs, tickles. */
  doing?: 'hand' | 'giggle' | 'tickle'
  lamp?: number
  t: number
}

export function person(g: G, x: number, y: number, p: Pose) {
  g.save()
  oval(g, x + 0.28, y + 0.1, 0.5, 0.17, 'rgba(6,9,24,.45)', 0.35)
  g.translate(x, y)
  if (!p.right) g.scale(-1, 1)
  const s = Math.sin(p.walk), bob = Math.abs(s) * 0.07 * p.speed, shake = p.doing === 'giggle' ? Math.sin(p.t / 28) * 0.06 : 0, low = p.thief && p.speed < 0.55 && !p.carrying ? 0.12 : 0
  // Legs
  g.lineCap = 'round'
  g.lineWidth = 0.17
  for (const k of [1, -1]) {
    const swing = s * k * 0.26 * p.speed
    g.strokeStyle = k > 0 ? '#2b2530' : '#3a3240'
    g.beginPath()
    g.moveTo(k * 0.09, -0.55 + low)
    g.lineTo(k * 0.09 + swing, -0.06)
    g.stroke()
    oval(g, k * 0.09 + swing + 0.06, -0.04, 0.13, 0.07, '#17131c')
    if (p.thief) oval(g, k * 0.09 + swing * 0.6, -0.24, 0.09, 0.08, '#d9dbe0')
  }
  g.translate(shake, -bob + low)
  if (p.doing === 'giggle') g.rotate(Math.sin(p.t / 90) * 0.12)
  if (p.thief) thief(g, p)
  else watchman(g, p)
  g.restore()
}
function thief(g: G, p: Pose) {
  const lean = p.speed > 0.55 ? 0.12 : 0.04
  // Leather shorts, a dark shirt, the kerchief in the colours of the village.
  poly(g, [-0.24, -0.86, 0.24, -0.86, 0.27, -0.46, 0.03, -0.42, -0.27, -0.46], '#6b4a30')
  poly(g, [-0.26, -0.82, -0.2 + lean, -1.28, 0.22 + lean, -1.28, 0.27, -0.82], ['#3b4a5c', '#48424f', '#35504a', '#4d4a3c'][p.look % 4])
  g.strokeStyle = '#8b6644'
  g.lineWidth = 0.06
  g.beginPath()
  g.moveTo(-0.13, -0.84)
  g.lineTo(-0.08 + lean, -1.24)
  g.moveTo(0.14, -0.84)
  g.lineTo(0.12 + lean, -1.24)
  g.stroke()
  const hx = 0.03 + lean * 1.4, hy = -1.47
  poly(g, [hx - 0.24, -1.3, hx + 0.2, -1.31, hx + 0.24, -1.2, hx - 0.16, -1.12], TEAM[p.team])
  poly(g, [hx - 0.2, -1.25, hx - 0.42, -1.2 + Math.sin(p.t / 130) * 0.04 * p.speed, hx - 0.38, -1.06], TEAM[p.team])
  // A face full of soot, all eyes.
  oval(g, hx, hy, 0.21, 0.22, '#c99c7c')
  oval(g, hx + 0.05, hy + 0.05, 0.17, 0.14, '#55443f')
  oval(g, hx + 0.03, hy - 0.02, 0.055, 0.06, '#fff')
  oval(g, hx + 0.16, hy - 0.02, 0.05, 0.06, '#fff')
  oval(g, hx + 0.05, hy - 0.02, 0.027, 0.035, '#111')
  oval(g, hx + 0.175, hy - 0.02, 0.025, 0.035, '#111')
  // Hat and feather
  const felt = ['#4f6b4a', '#6a5a45', '#39506a', '#6b3f49'][p.look % 4]
  oval(g, hx, hy - 0.16, 0.34, 0.075, felt, -0.05)
  poly(g, [hx - 0.21, hy - 0.17, hx - 0.15, hy - 0.42, hx + 0.02, hy - 0.37, hx + 0.16, hy - 0.41, hx + 0.21, hy - 0.17], felt)
  g.fillStyle = TEAM[p.team]
  g.fillRect(hx - 0.21, hy - 0.24, 0.42, 0.06)
  g.strokeStyle = '#e9e3d2'
  g.lineWidth = 0.05
  g.beginPath()
  g.moveTo(hx - 0.13, hy - 0.22)
  g.quadraticCurveTo(hx - 0.28, hy - 0.42, hx - 0.24, hy - 0.62)
  g.stroke()
  arms(g, p, '#c99c7c')
}
function watchman(g: G, p: Pose) {
  // Loden coat, helmet, and a moustache that goes before him.
  poly(g, [-0.33, -0.36, -0.22, -1.3, 0.22, -1.3, 0.33, -0.36, 0, -0.3], ['#3f5c55', '#4c5566', '#5a5148', '#455a40'][p.look % 4])
  poly(g, [0.02, -0.32, 0.03, -1.28, 0.22, -1.3, 0.33, -0.36], 'rgba(0,0,0,.18)')
  poly(g, [-0.27, -0.95, 0.27, -0.95, 0.28, -0.85, -0.28, -0.85], '#2a2320')
  for (const y of [-1.12, -0.72, -0.56]) oval(g, 0.03, y, 0.035, 0.035, '#e4c163')
  poly(g, [-0.24, -1.34, 0.24, -1.34, 0.21, -1.2, -0.2, -1.2], TEAM[p.team])
  const hx = 0.04, hy = -1.5
  oval(g, hx, hy, 0.22, 0.23, '#dcae8c')
  oval(g, hx + 0.2, hy + 0.02, 0.07, 0.06, '#d98c78')
  if (p.doing === 'giggle') {
    g.strokeStyle = '#3a2a26'
    g.lineWidth = 0.035
    g.beginPath()
    g.arc(hx + 0.02, hy - 0.02, 0.045, Math.PI, 0)
    g.moveTo(hx + 0.19, hy - 0.02)
    g.arc(hx + 0.145, hy - 0.02, 0.045, 0, Math.PI, true)
    g.stroke()
    oval(g, hx + 0.1, hy + 0.13, 0.08, 0.07, '#7c2f35')
  } else {
    oval(g, hx + 0.04, hy - 0.04, 0.03, 0.04, '#1b1518')
    oval(g, hx + 0.14, hy - 0.04, 0.028, 0.04, '#1b1518')
  }
  const hair = ['#5a4334', '#8d8a88', '#a1683a', '#2d2826'][p.look % 4]
  poly(g, [hx + 0.1, hy + 0.06, hx + 0.36, hy + 0.02, hx + 0.27, hy + 0.13, hx + 0.1, hy + 0.12, hx - 0.09, hy + 0.13, hx - 0.17, hy + 0.03], hair)
  poly(g, [hx - 0.25, hy - 0.08, hx - 0.19, hy - 0.3, hx, hy - 0.38, hx + 0.17, hy - 0.3, hx + 0.25, hy - 0.08], '#262c40')
  g.fillStyle = '#e4c163'
  g.fillRect(hx - 0.25, hy - 0.12, 0.52, 0.055)
  poly(g, [hx - 0.03, hy - 0.37, hx + 0.01, hy - 0.56, hx + 0.05, hy - 0.37], '#e4c163')
  arms(g, p, '#dcae8c')
}
function arms(g: G, p: Pose, skin: string) {
  const sleeve = p.thief ? '#2f3947' : '#33463f', s = Math.sin(p.walk + 1) * 0.12 * p.speed
  g.lineWidth = 0.14
  g.strokeStyle = sleeve
  const arm = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath()
    g.moveTo(x1, y1)
    g.lineTo(x2, y2)
    g.stroke()
    oval(g, x2, y2, 0.075, 0.075, skin)
  }
  if (p.carrying) return arm(-0.12, -1.18, -0.05, -0.92), arm(0.16, -1.18, 0.24, -0.92)
  if (p.doing === 'tickle') return arm(-0.05, -1.15, 0.42, -1.02 + Math.sin(p.t / 40) * 0.09), arm(0.15, -1.15, 0.46, -0.86 - Math.sin(p.t / 40) * 0.09)
  if (p.doing === 'hand') return arm(-0.05, -1.15, 0.34, -0.95), arm(0.15, -1.15, 0.4, -0.8)
  if (p.thief) return arm(-0.12, -1.14, -0.26 - s, -0.82), arm(0.15, -1.14, 0.32 + s, -0.86)
  arm(-0.14, -1.14, -0.25, -0.82 + s * 0.4)
  arm(0.15, -1.12, 0.46, -0.95)
  // The lantern
  const lx = 0.48, ly = -0.72 + Math.abs(s) * 0.2, on = p.lamp ?? 1
  g.strokeStyle = '#191722'
  g.lineWidth = 0.035
  g.beginPath()
  g.arc(lx, ly - 0.17, 0.07, Math.PI, 0)
  g.stroke()
  g.fillStyle = '#191722'
  g.fillRect(lx - 0.12, ly - 0.17, 0.24, 0.06)
  g.fillRect(lx - 0.12, ly + 0.13, 0.24, 0.06)
  g.fillStyle = on > 0.02 ? '#ffe9a8' : '#565566'
  g.fillRect(lx - 0.09, ly - 0.11, 0.18, 0.24)
  oval(g, lx, ly + 0.03, 0.045, 0.08, on > 0.02 ? '#ff9d2e' : '#333')
}

export function goose(g: G, x: number, y: number, t: number, wild: number, right: boolean) {
  g.save()
  oval(g, x + 0.12, y + 0.05, 0.3, 0.1, 'rgba(6,9,24,.4)')
  g.translate(x, y - Math.abs(Math.sin(t / 70)) * 0.35 * wild)
  if (!right) g.scale(-1, 1)
  if (wild) for (const k of [-1, 1]) poly(g, [0, -0.3, -0.1 + k * 0.1, -0.7 - Math.sin(t / 45 + k) * 0.25, -0.4, -0.45], '#dfe5ee')
  oval(g, -0.04, -0.24, 0.3, 0.19, '#e6ebf2', -0.15)
  poly(g, [-0.28, -0.28, -0.46, -0.42, -0.22, -0.4], '#c8d1de')
  if (wild) {
    g.strokeStyle = '#e6ebf2'
    g.lineWidth = 0.1
    g.beginPath()
    g.moveTo(0.18, -0.3)
    g.quadraticCurveTo(0.32, -0.55, 0.3, -0.72)
    g.stroke()
    oval(g, 0.32, -0.76, 0.1, 0.085, '#f3f6fa')
    const o = Math.sin(t / 60) * 0.06
    poly(g, [0.39, -0.8, 0.56, -0.84 - o, 0.41, -0.75], '#e88a35')
    poly(g, [0.39, -0.73, 0.54, -0.68 + o, 0.4, -0.77], '#d17425')
  } else oval(g, 0.1, -0.34, 0.12, 0.085, '#f3f6fa', 0.5) // head under the wing
  g.restore()
}
export function dog(g: G, x: number, y: number, t: number, mad: boolean, right: boolean) {
  g.save()
  oval(g, x + 0.15, y + 0.04, 0.42, 0.12, 'rgba(6,9,24,.4)')
  g.translate(x, y)
  if (!right) g.scale(-1, 1)
  const j = mad ? Math.abs(Math.sin(t / 60)) * 0.12 : 0
  g.fillStyle = '#5b3f2c'
  for (const k of [-0.26, 0.2]) g.fillRect(k, -0.2 - j, 0.09, 0.2 + j)
  oval(g, 0, -0.29 - j, 0.36, 0.14, '#7a5539')
  poly(g, [-0.33, -0.33 - j, -0.55, -0.55 - j + Math.sin(t / (mad ? 40 : 300)) * 0.08, -0.3, -0.25 - j], '#7a5539')
  oval(g, 0.36, -0.44 - j, 0.16, 0.14, '#8a6243')
  poly(g, mad ? [0.44, -0.5 - j, 0.68, -0.52 - j, 0.46, -0.42 - j] : [0.44, -0.48 - j, 0.63, -0.41 - j, 0.44, -0.37 - j], '#a57a57')
  if (mad) poly(g, [0.44, -0.4 - j, 0.62, -0.32 - j, 0.4, -0.33 - j], '#a57a57')
  oval(g, 0.27, -0.42 - j, 0.075, 0.15, '#4a3222', 0.2)
  oval(g, 0.41, -0.48 - j, 0.025, 0.03, '#111')
  g.restore()
}
export function can(g: G, x: number, y: number, fallen: boolean) {
  oval(g, x + 0.15, y + 0.04, 0.26, 0.1, 'rgba(6,9,24,.4)')
  g.save()
  g.translate(x, y)
  if (fallen) (g.rotate(1.45)), g.translate(-0.05, 0.25)
  poly(g, [-0.17, 0, -0.18, -0.36, -0.1, -0.46, 0.1, -0.46, 0.18, -0.36, 0.17, 0], '#8f9cae')
  poly(g, [-0.17, 0, -0.18, -0.36, -0.1, -0.46, -0.03, -0.46, -0.06, 0], '#c3cfde')
  g.fillStyle = '#5d6879'
  g.fillRect(-0.12, -0.53, 0.24, 0.08)
  g.restore()
}
const WASH = ['#eef1f6', '#d8e0ee', '#c25a5a', '#eef1f6', '#7ca0cc', '#f1e3c0']
/** One piece of washing, hanging from (0, 0). */
export function garment(g: G, i: number, sway: number) {
  const c = WASH[i % WASH.length], q = sway * 0.12
  switch (i % 4) {
    case 0: // long underpants, of course
      return poly(g, [-0.24, 0, 0.24, 0, 0.27 + q, 0.75, 0.07 + q, 0.76, 0, 0.3, -0.07 + q, 0.76, -0.27 + q, 0.75], c)
    case 1:
      return poly(g, [-0.2, 0, 0.2, 0, 0.42, 0.22, 0.32, 0.34, 0.2, 0.24, 0.22 + q, 0.66, -0.22 + q, 0.66, -0.2, 0.24, -0.32, 0.34, -0.42, 0.22], c)
    case 2:
      return poly(g, [-0.1, 0, 0.1, 0, 0.1 + q, 0.4, 0.24 + q, 0.52, 0.18 + q, 0.6, -0.08 + q, 0.52], c)
    default: {
      poly(g, [-0.18, 0, 0.18, 0, 0.42 + q, 0.62, -0.42 + q, 0.62], c)
      g.fillStyle = 'rgba(40,60,110,.4)'
      g.fillRect(-0.32 + q, 0.48, 0.64, 0.06)
    }
  }
}
export function lampPost(g: G, x: number, y: number) {
  oval(g, x + 0.5, y + 0.12, 0.7, 0.1, 'rgba(6,9,24,.4)', 0.4)
  g.fillStyle = '#1d2130'
  g.fillRect(x - 0.06, y - 2.3, 0.12, 2.35)
  g.fillRect(x - 0.18, y - 0.1, 0.36, 0.14)
  poly(g, [x - 0.2, y - 2.75, x + 0.2, y - 2.75, x + 0.13, y - 2.25, x - 0.13, y - 2.25], '#ffe2a0')
  poly(g, [x - 0.27, y - 2.73, x, y - 3, x + 0.27, y - 2.73], '#1d2130')
}
