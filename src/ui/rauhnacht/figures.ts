// People in long coats, seen from a little south of above. Everything in metres,
// feet at (0, 0); the caller sets the scale.
import type { Role } from '../../game/rauhnacht/types'
import { oval, poly } from '../maibaum/paint'

type G = CanvasRenderingContext2D
const COATS = ['#4f7a5b', '#a24b3f', '#46689c', '#c08a35', '#7a5590', '#3f8587', '#9a5a72', '#76794a', '#5c6474', '#b56a3c']
const SCARF = ['#f0d9a0', '#e8e4da', '#e2a33d', '#7d2f35', '#d8dfb4', '#e9b7a0', '#cfe0ea', '#b54a3a', '#e2a33d', '#46606b']
export const coatOf = (look: number) => COATS[look % COATS.length]

export interface Pose {
  look: number
  right: boolean
  walk: number
  speed: number
  /** Bent over something, or reaching out. */
  busy: boolean
  gendarm: boolean
  ghost?: boolean
}
export function person(g: G, x: number, y: number, p: Pose) {
  const swing = Math.sin(p.walk) * p.speed, bob = Math.abs(Math.cos(p.walk)) * 0.05 * p.speed, coat = p.gendarm ? '#27345c' : coatOf(p.look), scarf = SCARF[p.look % SCARF.length]
  g.save()
  g.translate(x, y)
  if (p.ghost) g.globalAlpha = 0.5
  else oval(g, 0.12, 0.03, 0.42, 0.17, 'rgba(24,30,66,.35)')
  g.scale(p.right ? 1 : -1, 1)
  // Boots
  for (const s of [-1, 1]) oval(g, s * 0.13 + 0.05, -0.05 + s * swing * 0.05, 0.12, 0.08, '#2a2230')
  g.translate(0, -bob)
  if (p.busy) g.rotate(0.16)
  // The coat, wider at the hem and open to one side while walking.
  poly(g, [-0.15, -1.12, 0.15, -1.12, 0.36 + swing * 0.05, -0.12, 0.02, -0.05, -0.36 + swing * 0.05, -0.12], coat)
  poly(g, [-0.15, -1.12, -0.03, -1.12, -0.12, -0.08, -0.36 + swing * 0.05, -0.12], 'rgba(20,18,50,.24)')
  g.fillStyle = 'rgba(255,246,220,.7)'
  for (const h of [0.42, 0.62, 0.82]) g.fillRect(0.07, -h, 0.05, 0.05)
  if (p.gendarm) poly(g, [-0.2, -1.05, -0.08, -1.1, 0.27, -0.42, 0.2, -0.36], '#e8c15a')
  // Arm, and the lantern in it.
  const reach = p.busy ? 0.5 : 0.31 + swing * 0.05, down = p.busy ? -0.72 : -0.56
  g.strokeStyle = coat
  g.lineWidth = 0.15
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0.1, -0.94)
  g.lineTo(reach, down)
  g.stroke()
  if (!p.busy && !p.ghost) {
    g.fillStyle = '#3a2f33'
    g.fillRect(reach - 0.08, down + 0.05, 0.16, 0.24)
    g.fillStyle = '#ffd27a'
    g.fillRect(reach - 0.05, down + 0.09, 0.1, 0.15)
  }
  // Head, scarf, and what is on top.
  oval(g, 0.03, -1.3, 0.19, 0.21, '#eac3a0')
  oval(g, 0.12, -1.31, 0.025, 0.035, '#2a2230')
  poly(g, [-0.2, -1.2, 0.21, -1.2, 0.17, -1.04, -0.16, -1.04], p.gendarm ? '#b5392f' : scarf)
  poly(g, [-0.17, -1.12, -0.05, -1.08, -0.16 - swing * 0.06, -0.74, -0.28 - swing * 0.06, -0.8], p.gendarm ? '#b5392f' : scarf)
  if (p.gendarm) {
    poly(g, [-0.19, -1.4, 0.2, -1.4, 0.24, -1.62, -0.23, -1.62], '#1c2647')
    poly(g, [0.08, -1.42, 0.36, -1.38, 0.2, -1.34], '#12182e')
    oval(g, 0.08, -1.51, 0.06, 0.06, '#e8c15a')
  } else if (p.look % 3 === 0) {
    // Tyrolean hat with a feather
    oval(g, 0.01, -1.42, 0.32, 0.08, '#3a4a3a')
    poly(g, [-0.17, -1.44, 0.18, -1.44, 0.1, -1.7, -0.1, -1.66], '#4a5d49')
    poly(g, [-0.12, -1.46, -0.22, -1.86, -0.05, -1.5], '#e9e2d0')
  } else if (p.look % 3 === 1) {
    // Knitted cap
    oval(g, 0, -1.43, 0.22, 0.16, scarf)
    oval(g, -0.02, -1.6, 0.07, 0.07, '#fff')
  } else {
    // Fur hat
    oval(g, 0.01, -1.47, 0.25, 0.14, '#6b4a35')
    oval(g, 0.01, -1.42, 0.25, 0.07, '#8b6549')
  }
  g.restore()
}
/** What is left of somebody. */
export function doll(g: G, x: number, y: number, role: Role | null, look: number) {
  g.save()
  g.translate(x, y)
  oval(g, 0.05, 0.05, 0.7, 0.26, 'rgba(24,30,66,.3)')
  g.rotate(-0.2)
  g.strokeStyle = '#d9ac4e'
  g.lineCap = 'round'
  for (const [w, x1, y1, x2, y2] of [[0.26, -0.3, 0, 0.3, 0], [0.13, -0.05, 0, 0.1, -0.38], [0.13, -0.05, 0, 0.1, 0.32], [0.14, 0.3, 0, 0.72, -0.16], [0.14, 0.3, 0, 0.72, 0.16]]) {
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x1, y1)
    g.lineTo(x2, y2)
    g.stroke()
  }
  oval(g, -0.5, 0, 0.19, 0.19, '#e6bd62')
  if (role === 'percht') for (const s of [-1, 1]) poly(g, [-0.56, 0.12 * s, -0.84, 0.3 * s, -0.66, 0.02 * s], '#5b3a30')
  g.strokeStyle = role ? coatOf(look) : '#8a6428'
  g.lineWidth = 0.08
  g.beginPath()
  g.moveTo(-0.29, -0.13)
  g.lineTo(-0.29, 0.13)
  g.moveTo(0.14, -0.13)
  g.lineTo(0.14, 0.13)
  g.stroke()
  g.restore()
}
