// A dancer, drawn on a canvas with a few limbs and a hat. Everything is in units of a
// hundredth of the dancer's height, feet at (0, 0), up is negative.
import { CLAP } from '../../game/plattln/songs'
import type { Look } from '../../game/plattln/game'

export interface Dress {
  look: Look
  /** Waistcoat or bodice. */
  cloth: string
  /** Leather, or the apron. */
  trim: string
  hair: string
  skin: string
}
const CLOTH = ['#a63a34', '#2f6e52', '#2e5f8a', '#8a4d86', '#c07a24', '#3f7f86', '#8c2f4c', '#5b6b2c']
const TRIM = ['#6d4526', '#5a3a22', '#7d5230', '#4b3423']
const APRON = ['#e9d9b4', '#cfe0dc', '#f0cfc0', '#e3d3e6']
const HAIR = ['#5b3a1e', '#c99542', '#2b2320', '#a4512a', '#7a7468', '#8a5a2c']
const SKIN = ['#f0c6a0', '#e2ac82', '#c98f63', '#f3d2b3', '#9b6a47']
export const dress = (i: number, look: Look): Dress => ({
  look,
  cloth: CLOTH[i % CLOTH.length],
  trim: look === 'hosn' ? TRIM[i % TRIM.length] : APRON[i % APRON.length],
  hair: HAIR[(i * 5 + 1) % HAIR.length],
  skin: SKIN[(i * 3) % SKIN.length],
})

export interface Pose {
  /** Pad that is being slapped, -1 for none. */
  lane: number
  /** 1 at the slap, going down to 0. */
  hit: number
  /** Beats since the start: feet and knees follow it. */
  beat: number
  /** Out of step, 0 to 1. */
  off?: number
  /** Arms in the air. */
  cheer?: boolean
}

type P = [number, number]
const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
/** Where elbow or knee goes. `side` says which way it bends. */
function joint(a: P, b: P, l1: number, l2: number, side: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01))
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * side
  const len = Math.hypot(dx, dy) || 1
  return [a[0] + (dx * x - dy * h) / len, a[1] + (dy * x + dx * h) / len]
}

export function drawDancer(g: CanvasRenderingContext2D, x: number, y: number, height: number, d: Dress, p: Pose) {
  const k = Math.min(1, p.hit * 1.6), girl = d.look === 'dirndl', off = p.off ?? 0
  const step = Math.sin(p.beat * Math.PI), hop = Math.abs(step) * 2.6 + (p.cheer ? 2 : 0)
  g.save()
  g.translate(x, y)
  g.scale(height / 100, height / 100)
  // Shadow on the boards.
  g.fillStyle = 'rgba(0,0,0,.28)'
  g.beginPath()
  g.ellipse(0, 0.5, 15 - hop, 2.6, 0, 0, 7)
  g.fill()
  g.rotate(Math.sin(p.beat * 2.3) * 0.07 * off + step * 0.02)
  g.translate(0, -hop)
  g.lineCap = g.lineJoin = 'round'

  // Where hands and feet want to be. Side 0 is left on the screen.
  const feet: P[] = [[-6 - Math.max(0, step) * 2, 0], [6 + Math.max(0, -step) * 2, 0]]
  const hands: P[] = p.cheer ? [[-17, -97], [17, -97]] : [[-10, -49], [10, -49]]
  const { lane } = p
  if (k > 0 && lane >= 0) {
    if (lane === CLAP) hands.forEach((h, i) => (hands[i] = mix(h, [i ? 1.5 : -1.5, -101], k)))
    else {
      const s = lane < 2 ? 0 : 1, m = s ? 1 : -1, shoe = lane === 0 || lane === 3
      feet[s] = mix(feet[s], shoe ? [m * 23, -31] : [m * 9, -18], k)
      hands[s] = mix(hands[s], shoe ? [m * 25, -35] : [m * 12, -43], k)
      hands[1 - s] = mix(hands[1 - s], [-m * 28, -82], k)
    }
  }
  const line = (pts: P[], w: number, c: string) => {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])))
    g.stroke()
  }
  const blob = (c: string, f: () => void) => {
    g.fillStyle = c
    g.beginPath()
    f()
    g.fill()
  }

  // Legs: bare knees, wool stockings, shoes.
  const skirt = girl ? 1 : 0
  ;[0, 1].forEach((s) => {
    const m = s ? 1 : -1, hip: P = [m * 4.2, -45], foot = feet[s], knee = joint(hip, foot, 23, 23, s ? -1 : 1)
    line([hip, knee, foot], 6, d.skin)
    line([mix(knee, foot, 0.3), foot], 6.6, girl ? '#f4ead2' : '#e4dcc4')
    if (!girl) {
      line([mix(knee, foot, 0.32), mix(knee, foot, 0.36)], 7.6, d.cloth)
      line([hip, mix(hip, knee, 0.86)], 9.6, d.trim)
      line([mix(hip, knee, 0.84), mix(hip, knee, 0.86)], 10.4, '#d9b76a')
    }
    const out = lane === (s ? 3 : 0) ? k : 0
    g.save()
    g.translate(foot[0], foot[1])
    g.rotate(m * -0.9 * out)
    blob('#2b1c14', () => g.ellipse(m * 2.2, -1.4, 5.4, 2.7, 0, 0, 7))
    g.restore()
  })
  if (skirt) {
    const sway = step * 2, up = k * (lane === CLAP || lane < 0 ? 0 : 3)
    blob(d.cloth, () => {
      g.moveTo(-6, -52)
      g.lineTo(6, -52)
      g.quadraticCurveTo(12, -36, 17 + sway + (lane >= 2 ? up : 0), -20 - (lane >= 2 && lane < 4 ? up * 2 : 0))
      g.quadraticCurveTo(0, -15, -17 + sway - (lane < 2 ? up : 0), -20 - (lane >= 0 && lane < 2 ? up * 2 : 0))
      g.quadraticCurveTo(-12, -36, -6, -52)
    })
    blob(d.trim, () => {
      g.moveTo(-4.5, -51)
      g.lineTo(4.5, -51)
      g.lineTo(9 + sway, -21)
      g.quadraticCurveTo(0, -18.5, -9 + sway, -21)
    })
  } else blob(d.trim, () => g.roundRect(-8.5, -52, 17, 10, 3))

  // Shirt, braces or bodice.
  blob('#f7f0de', () => g.roundRect(-9.5, -73, 19, 23, 6))
  if (girl) {
    blob(d.cloth, () => {
      g.moveTo(-8, -66)
      g.quadraticCurveTo(0, -60, 8, -66)
      g.lineTo(6.2, -50)
      g.lineTo(-6.2, -50)
    })
    line([[-1.5, -60], [1.5, -57.5], [-1.5, -55], [1.5, -52.5]], 0.7, '#f0dfb4')
  } else {
    line([[-6, -72.5], [-5, -51]], 2.4, d.cloth)
    line([[6, -72.5], [5, -51]], 2.4, d.cloth)
    line([[-5.4, -62], [5.4, -62]], 3.4, d.cloth)
    blob('#f0dfb4', () => g.arc(0, -62, 1.1, 0, 7))
  }

  // Head.
  const look = lane === 0 || lane === 1 ? -k : lane === 2 || lane === 3 ? k : 0
  if (girl) [-1, 1].forEach((m) => line([[m * 6, -84], [m * 8.5, -76 + step], [m * 8, -68 + step * 1.5]], 3, d.hair))
  line([[0, -74], [0, -78]], 4.4, d.skin)
  blob(d.skin, () => g.ellipse(look, -84, 6.8, 7.6, 0, 0, 7))
  blob(d.hair, () => {
    g.arc(look, -85.5, 7.4, Math.PI, 0)
    g.quadraticCurveTo(look, -92, look - 7.4, -85.5)
  })
  blob('#241a16', () => {
    g.arc(look * 1.8 - 2.5, -83.6, 0.9, 0, 7)
    g.arc(look * 1.8 + 2.5, -83.6, 0.9, 0, 7)
  })
  blob('rgba(190,70,50,.35)', () => {
    g.arc(look * 1.6 - 4.2, -81, 1.5, 0, 7)
    g.arc(look * 1.6 + 4.2, -81, 1.5, 0, 7)
  })
  g.strokeStyle = '#8a3a2c'
  g.lineWidth = 1
  g.beginPath()
  if (off > 0.4) g.arc(look * 1.8, -77.4, 1.6, Math.PI, 0)
  else g.arc(look * 1.8, -80.6, 2.4, 0.2, Math.PI - 0.2)
  g.stroke()
  if (!girl) {
    // Moustache for some, hat for all.
    if (d.hair === '#7a7468' || d.hair === '#2b2320') line([[look * 1.8 - 3, -80.2], [look * 1.8, -81], [look * 1.8 + 3, -80.2]], 1.6, d.hair)
    blob('#2f4a38', () => {
      g.ellipse(look, -89.4, 10.5, 2, 0, 0, 7)
      g.moveTo(look - 6.6, -89.6)
      g.quadraticCurveTo(look - 5, -98, look - 1, -96.4)
      g.quadraticCurveTo(look + 5.5, -99, look + 6.6, -89.6)
    })
    line([[look - 6, -90.8], [look + 6, -90.8]], 1.5, '#d9b76a')
    line([[look + 5.5, -92], [look + 8.6, -101]], 2.4, '#efe6d0')
  } else blob(d.cloth, () => g.ellipse(look, -91.6, 3.4, 1.6, 0, 0, 7))

  // Arms on top of everything: they do the work.
  ;[0, 1].forEach((s) => {
    const m = s ? 1 : -1, sh: P = [m * 8.6, -70], h = hands[s], el = joint(sh, h, 14.5, 14.5, -m)
    line([sh, el], 5.4, '#f7f0de')
    line([mix(sh, el, 0.95), h], 4, d.skin)
    blob(d.skin, () => g.arc(h[0], h[1], 2.9, 0, 7))
  })
  // The slap itself.
  if (k > 0.55 && lane >= 0) {
    const at = lane === CLAP ? ([0, -101] as P) : hands[lane < 2 ? 0 : 1]
    g.strokeStyle = '#ffdf8a'
    g.lineWidth = 1.5
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + 0.3, r = 5 + (1 - k) * 9
      g.beginPath()
      g.moveTo(at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r)
      g.lineTo(at[0] + Math.cos(a) * (r + 3), at[1] + Math.sin(a) * (r + 3))
      g.stroke()
    }
  }
  g.restore()
}
