// The dangerous parts of the road itself: edges without a fence, holes, slow
// patches, rough land to cut across. Where they are is in game/kart/maps/, the
// colours come from the MapLook.
import * as THREE from 'three'
import { FENCE, HALF } from '../../game/kart/track'
import { box, G, M, S, type Spot3, sph, TAU } from './kit'
import type { Site } from './world'

/** Still liquid with a little light on it. */
export const ripples = (color: string) => (x: CanvasRenderingContext2D, w: number, h: number) => {
  x.fillStyle = color
  x.fillRect(0, 0, w, h)
  x.lineCap = 'round'
  for (let i = 0; i < 34; i++) {
    const cx = (i * 97) % w, cy = (i * 61) % h, l = 12 + ((i * 7) % 26)
    x.strokeStyle = i % 3 ? 'rgba(255,255,255,.3)' : 'rgba(0,20,50,.12)'
    x.lineWidth = 2 + (i % 3)
    x.beginPath()
    x.moveTo(cx, cy)
    x.quadraticCurveTo(cx + l / 2, cy - 7, cx + l, cy)
    x.stroke()
  }
}

export function hazards(site: Site) {
  const { track, look, root } = site, { def, len, n } = track, step = len / n

  const wall = S(look.pit.wall, true), foot = S(new THREE.Color(look.pit.wall).multiplyScalar(0.72).getStyle(), true), marks: [Spot3[], Spot3[]] = [[], []]
  for (const o of def.open ?? [])
    for (const side of o.side ? [o.side] : [-1, 1]) {
      const at = (i: number) => side * track.edge(i * step, side), lat = (i: number) => at(i), more = 7 / len, from = Math.max(0, o.from - more), to = Math.min(1, o.to + more)
      if (!track.bridgeAt(((o.from + o.to) / 2) * len)) {
        site.strip(site.ribbon(lat, lat, (u) => (u ? 0 : -1.6), 10, from, to), wall)
        const back = (i: number) => at(i) - side * 0.3
        site.strip(site.ribbon(back, back, (u) => (u ? -1.6 : -o.deep - 2), 10, from, to), foot)
        site.strip(side > 0 ? site.ribbon(back, at, -1.6, 10, from, to) : site.ribbon(at, back, -1.6, 10, from, to), foot)
      }
      if (o.wet) {
        const far = side * (FENCE + 30)
        site.lay(Math.min(side * (FENCE - 1), far), Math.max(side * (FENCE - 1), far), -o.deep + 0.1, from, to, ripples(look.pit.water ?? '#3f9ec9'), 11, look.pit.glow)
      }
      // Red and white along the edge, so that nobody misses that the fence is gone.
      for (let s = o.from * len, i = 0; s < o.to * len; s += 2.2, i++) {
        const q = track.spotAt(s, side * (track.edge(s, side) - 0.25))
        marks[i % 2].push([q.x, q.y + 0.09, q.z, 1, Math.atan2(q.tx, q.tz)])
      }
    }
  marks.forEach((list, i) => {
    const m = G()
    M(m, box(0.5, 0.16, 2.1), S(i ? '#fbf7ea' : '#d8303c'))
    if (list.length) site.scatter(m, list, { shadow: false, snow: false })
  })

  for (const w of def.wide ?? []) {
    const a = w.side * (HALF + 0.35), b = (i: number) => w.side * (track.edge(i * step, w.side) + 0.5)
    w.side < 0 ? site.lay(b, a, 0.07, w.from, w.to, look.wild, 9) : site.lay(a, b, 0.07, w.from, w.to, look.wild, 9)
  }
  for (const p of def.soft ?? []) {
    // A puddle, not a carpet: round at the ends, wavy at the sides.
    const mid = (p.lat[0] + p.lat[1]) / 2, half = (p.lat[1] - p.lat[0]) / 2
    const reach = (i: number) => {
      const u = Math.min(1, Math.max(0, (i / n - p.from) / (p.to - p.from)))
      return half * Math.min(1, 0.35 + 2.4 * Math.sqrt(Math.min(u, 1 - u)))
    }
    site.lay((i) => Math.max(-HALF - 0.6, mid - reach(i) - Math.sin(i * 1.3) * 0.3), (i) => Math.min(HALF + 0.6, mid + reach(i) + Math.sin(i * 1.7) * 0.3), 0.085, p.from, p.to, look.soft.paint, 7)
  }

  const { inside, rim } = look.hole ?? { inside: '#1b1a1e', rim: '#ffffff' }
  for (const h of def.holes ?? []) {
    const p = track.spotAt(h.at * len + h.len / 2, h.lat), g = G(root, [p.x, p.y + 0.06, p.z]), edge = S(rim)
    g.rotation.set(-Math.atan(p.slope), Math.atan2(p.tx, p.tz), 0, 'YXZ')
    M(g, new THREE.CircleGeometry(1, 28), S(inside), [0, 0.03, 0], [-Math.PI / 2, 0, 0], [h.w / 2, h.len / 2, 1]).castShadow = false
    M(g, new THREE.RingGeometry(0.72, 0.99, 28), S(new THREE.Color(inside).lerp(new THREE.Color(rim), 0.35).getStyle()), [0, 0.035, 0], [-Math.PI / 2, 0, 0], [h.w / 2, h.len / 2, 1]).castShadow = false
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU
      M(g, sph(0.34 + (i % 3) * 0.07, 6, 4), edge, [Math.cos(a) * (h.w / 2 + 0.05), 0, Math.sin(a) * (h.len / 2 + 0.05)], [0, i, 0], [1.2, 0.5, 1])
    }
    site.put(g, false)
  }
}
