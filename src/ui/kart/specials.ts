// How the special things of each course look (rules: game/kart/special.ts).
// Moving parts follow the race time, so that what you see is what hits you.
import * as THREE from 'three'
import { bite, blow, crest, PAD, rollers, type Special, swing, swingAt } from '../../game/kart/special'
import { FENCE, HALF, type Track } from '../../game/kart/track'
import { bake, box, canvasTex, clamp, cone, cyl, G, L, live, M, rbox, rng, S, slab, smooth, sph, type Spot3, TAU, TEX, tube, type V } from './kit'
import { C } from './models'
import type { Site } from './world'

export type Moving = (ms: number, t: number) => void

/** A group standing on the road, looking along it. */
function on(track: Track, root: THREE.Object3D, s: number, lat = 0, y = 0) {
  const p = track.spotAt(s, lat), g = G(root, [p.x, p.y - track.rampAt(s) + y, p.z])
  g.rotation.set(-Math.atan(p.slope), Math.atan2(p.tx, p.tz), 0, 'YXZ')
  return g
}

function hay(site: Site, x: Extract<Special, { kind: 'hay' }>, root: THREE.Object3D) {
  const straw = [L('#e6c25a'), L('#d9ae45'), L('#f0d47c')]
  for (const lat of x.lats) {
    const g = on(site.track, root, x.at * site.track.len, lat)
    M(g, new THREE.SphereGeometry(x.r + 0.5, 11, 6, 0, TAU, 0, Math.PI / 2), straw[0], [0, -0.05, 0], [0, 0, 0], [1, 0.42, 1])
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.4 + (i / 26) * x.r
      M(g, cone(0.32, 1.1, 4), straw[i % 3], [Math.cos(a) * r, 1.05 - (r / x.r) ** 2 * 0.75, Math.sin(a) * r], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9])
    }
  }
}

function ice(site: Site, x: Extract<Special, { kind: 'ice' }>, root: THREE.Object3D) {
  const tex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#9fd4ee'
    c.fillRect(0, 0, w, h)
    const r = rng(9)
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(60,120,170,.5)'
      c.lineWidth = 1 + r() * 2
      c.beginPath()
      let px = r() * w, py = r() * h
      c.moveTo(px, py)
      for (let q = 0; q < 4; q++) c.lineTo((px += (r() - 0.5) * 90), (py += (r() - 0.5) * 90))
      c.stroke()
    }
  }, [1, 1])
  const edge = (side: number) => (i: number) => side * (FENCE - 0.4 + Math.sin(i * 0.7) * 0.3)
  root.add(new THREE.Mesh(site.ribbon(edge(-1), edge(1), 0.075, 14, x.from, x.to), new THREE.MeshPhongMaterial({ map: tex, shininess: 90, specular: '#bcd8ff' })))
}

function stream(site: Site, x: Extract<Special, { kind: 'stream' }>, root: THREE.Object3D): Moving {
  const { track } = site, s = x.at * track.len + x.len / 2, W = 46
  const tex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#3f9f94'
    c.fillRect(0, 0, w, h)
    const r = rng(5)
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(20,90,90,.35)'
      c.fillRect(r() * w, r() * h, 14 + r() * 40, 2 + r() * 2)
    }
  }, [5, 1.4])
  const water = on(track, root, s, 0, 0.1)
  const m = M(water, new THREE.PlaneGeometry(W, x.len), TEX(tex, { transparent: true, opacity: 0.92 }), [0, 0, 0], [-Math.PI / 2, 0, 0])
  m.castShadow = false
  // Lane positions run to the right, models to the left.
  const wave = live(on(track, root, s, 0, 0.05))
  const foam = S('#f4fffc')
  M(wave, tube(Array.from({ length: 7 }, (_, i): V => [0, 0.1 + Math.sin((i / 6) * Math.PI) * 0.55, (i / 6 - 0.5) * x.len * 0.9]), 0.55, 18), S('#6cc7b8'))
  for (let i = 0; i < 9; i++) M(wave, sph(0.42, 7, 5), foam, [(i % 2 ? 0.35 : -0.25), 0.45 + Math.sin((i / 8) * Math.PI) * 0.5, (i / 8 - 0.5) * x.len * 0.8])
  const home = wave.position.clone(), p = track.spotAt(s)
  return (ms, t) => {
    tex.offset.x = (t * x.push) / (W / 5)
    const l = crest(ms)
    wave.position.set(home.x - p.tz * l, home.y, home.z + p.tx * l)
  }
}

function disc(site: Site, x: Extract<Special, { kind: 'disc' }>, root: THREE.Object3D): Moving {
  const { track } = site, tex = canvasTex(512, 512, (c, w) => {
    const m = w / 2
    for (let i = 0; i < 12; i++) {
      c.fillStyle = ['#a3202b', '#f7ead0'][i % 2]
      c.beginPath()
      c.moveTo(m, m)
      // curved wedges show which way it turns
      for (let q = 0; q <= 10; q++) c.lineTo(m + Math.cos((i / 12) * TAU + q * 0.07) * (q / 10) * m, m + Math.sin((i / 12) * TAU + q * 0.07) * (q / 10) * m)
      for (let q = 10; q >= 0; q--) c.lineTo(m + Math.cos(((i + 1) / 12) * TAU + q * 0.07) * (q / 10) * m, m + Math.sin(((i + 1) / 12) * TAU + q * 0.07) * (q / 10) * m)
      c.fill()
    }
    c.strokeStyle = '#f0b429'
    c.lineWidth = 16
    c.beginPath()
    c.arc(m, m, m - 9, 0, TAU)
    c.stroke()
    c.fillStyle = '#17417f'
    c.beginPath()
    c.arc(m, m, 46, 0, TAU)
    c.fill()
  })
  const g = on(track, root, x.at * track.len, 0, 0.1)
  M(g, cyl(x.r + 0.35, x.r + 0.35, 0.08, 48), C.gold, [0, -0.03, 0]).castShadow = false
  const top = live(G(g))
  M(top, new THREE.CircleGeometry(x.r, 48), TEX(tex), [0, 0.03, 0], [-Math.PI / 2, 0, 0]).castShadow = false
  // Arrows beside it: the quick side.
  for (const z of [-x.r - 3, -x.r - 6]) {
    const a = new THREE.Shape()
    a.moveTo(-1.5, 0)
    a.lineTo(0, 1.6)
    a.lineTo(1.5, 0)
    a.lineTo(1.5, 0.9)
    a.lineTo(0, 2.5)
    a.lineTo(-1.5, 0.9)
    M(g, new THREE.ShapeGeometry(a), S('#ffd24a', true), [-Math.sign(x.spin) * 4.4, -0.02, z], [Math.PI / 2, 0, 0]).castShadow = false
  }
  return (ms) => void (top.rotation.y = (ms / 1000) * x.spin)
}

function kpoint(site: Site, x: Extract<Special, { kind: 'kpoint' }>, root: THREE.Object3D) {
  const { track } = site, m = 1 / track.len
  root.add(new THREE.Mesh(site.ribbon(-HALF, HALF, 0.07, 10, x.at, x.at + 1.4 * m), S('#d8303c')))
  for (let i = 1; i < 4; i++) root.add(new THREE.Mesh(site.ribbon(-HALF, HALF, 0.07, 10, x.at + i * 5 * m, x.at + (i * 5 + 1) * m), S('#2f6fc0')))
}

function float(site: Site, x: Extract<Special, { kind: 'float' }>, root: THREE.Object3D): Moving {
  // Feathers drifting up from the road.
  const { track, rnd } = site, n = 70, o = new THREE.Object3D(), at = Array.from({ length: n }, () => ({ f: x.from + rnd() * (x.to - x.from), lat: (rnd() - 0.5) * 22, ph: rnd(), v: 0.08 + rnd() * 0.1 }))
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 6, 4).scale(0.35, 0.12, 1), new THREE.MeshBasicMaterial({ color: '#fffbe8' }), n)
  im.frustumCulled = false
  root.add(im)
  const spots = at.map(({ f, lat }) => track.at(f, lat))
  return (_, t) => {
    at.forEach(({ ph, v }, i) => {
      const u = (t * v + ph) % 1, p = spots[i]
      o.position.set(p.x + Math.sin(t + i) * 0.8, p.y + 0.4 + u * 11, p.z + Math.cos(t * 0.8 + i) * 0.8)
      o.rotation.set(Math.sin(t * 1.3 + i), t * 0.7 + i, Math.cos(t + i) * 0.8)
      o.scale.setScalar(Math.sin(u * Math.PI) * 1.1 + 0.01)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
  }
}

function cheese(site: Site, x: Extract<Special, { kind: 'cheese' }>, root: THREE.Object3D) {
  const W = FENCE + 1.6, H = 8.2, D = 1.7
  x.walls.forEach(({ at, holes }, n) => {
    const g = on(site.track, root, at * site.track.len, 0, -0.1), s = new THREE.Shape(), r = rng(20 + n)
    s.moveTo(-W, 0)
    s.lineTo(W, 0)
    s.lineTo(W, H - 1.3)
    s.quadraticCurveTo(W, H, W - 1.5, H)
    s.lineTo(1.5 - W, H + (n % 2 ? 0.8 : -0.6))
    s.quadraticCurveTo(-W, H, -W, H - 1.3)
    const hole = (cx: number, cy: number, rad: number, doorway: boolean) => {
      const p = new THREE.Path()
      if (doorway) {
        // The hole reaches the ground, so you can drive in.
        const a = Math.asin(clamp((0.02 - cy) / rad, -1, 1))
        p.absarc(cx, cy, rad, a, Math.PI - a, false)
      } else p.absarc(cx, cy, rad, 0, TAU, false)
      s.holes.push(p)
    }
    // Seen from the front, right is -x.
    for (const h of holes) hole(-h.lat, h.r * 0.72, h.r, true)
    for (let q = 0, tries = 0; q < 9 && tries < 200; tries++) {
      const rad = 0.35 + r() * 0.75, cx = (r() - 0.5) * 2 * (W - 1.6), cy = 1 + r() * (H - 2.6)
      if (s.holes.some((p) => Math.hypot(p.getPoint(0.25).x - cx, p.getPoint(0.25).y - cy) < 1.9) || holes.some((h) => Math.hypot(-h.lat - cx, h.r * 0.72 - cy) < h.r + rad + 0.35)) continue
      hole(cx, cy, rad, false)
      q++
    }
    const m = M(g, new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1, curveSegments: 16 }), S('#f6d365'), [0, 0, -D / 2])
    m.receiveShadow = false
    // Rind on top, and crumbs at the foot.
    M(g, box(W * 2 - 2.6, 0.35, D + 0.3), S('#c98a2e'), [0, H + 0.15, 0], [0, 0, n % 2 ? -0.035 : 0.025])
  })
}

function vat(site: Site, x: Extract<Special, { kind: 'vat' }>, root: THREE.Object3D): Moving {
  const { track, rnd } = site, m = 1 / track.len, to = x.at + x.len * m
  const beer = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#e59a1c'
    c.fillRect(0, 0, w, h)
    const r = rng(3)
    for (let i = 0; i < 150; i++) {
      c.fillStyle = ['rgba(255,236,170,.75)', 'rgba(190,110,10,.45)', 'rgba(255,250,230,.9)'][i % 3]
      c.beginPath()
      c.ellipse(r() * w, r() * h, 3 + r() * 13, 2 + r() * 7, 0, 0, TAU)
      c.fill()
    }
  }, [1, 1])
  root.add(new THREE.Mesh(site.ribbon(-FENCE - 0.6, FENCE + 0.6, 0.09, 12, x.at, to), TEX(beer, { emissive: '#e59a1c', emissiveIntensity: 0.25 })))
  const wood = [S('#b98246'), S('#a8733a')], n = Math.round(x.len / 1.6)
  for (const p of x.planks)
    for (let i = 0; i < n; i++) M(on(track, root, x.at * track.len + ((i + 0.5) / n) * x.len, p.lat, 0.1), box(p.w, 0.1, x.len / n - 0.07), wood[i % 2])
  // Copper rim, froth along it.
  const copper = S('#c46a35')
  for (const f of [x.at, to]) M(on(track, root, f * track.len, 0, 0.06), box(FENCE * 2 + 1.4, 0.16, 0.7), copper)
  const froth = S('#fffaf0'), spots: Spot3[] = []
  for (let i = 0; i < site.many(150); i++) {
    const edge = i % 3 === 0, lat = edge ? (i % 2 ? 1 : -1) * (FENCE - 0.2 - rnd() * 0.6) : (rnd() - 0.5) * 18
    if (x.planks.some((p) => Math.abs(p.lat - lat) < p.w / 2 + 0.5)) continue
    const q = track.at(x.at + (0.02 + rnd() * 0.96) * x.len * m, lat)
    spots.push([q.x, q.y + 0.08, q.z, 0.4 + rnd() * 0.9, rnd() * 6])
  }
  const blob = G()
  M(blob, sph(0.6, 7, 5), froth, [0, 0, 0], [0, 0, 0], [1, 0.35, 1])
  M(blob, sph(0.35, 6, 4), froth, [0.6, 0, 0.2], [0, 0, 0], [1, 0.4, 1])
  site.copies(root, blob, spots)
  return (_, t) => void beer.offset.set(Math.sin(t * 0.3) * 0.04, t * 0.02)
}

/** Head of a nutcracker, hanging over a lane; the jaw is what comes down. */
function nutcracker(i: number) {
  const g = G(), coat = [S('#a3202b'), S('#17417f'), S('#2f6b34')][i % 3], skin = S('#f1c9a5')
  M(g, rbox(4.6, 3.6, 3.2, 0.3), skin, [0, 7.4, 0])
  M(g, cyl(2.5, 2.4, 0.5, 20), C.black, [0, 9.2, 0])
  M(g, cyl(2, 2.2, 2.9, 20), coat, [0, 10.8, 0])
  M(g, cyl(2.12, 2.12, 0.4, 20), C.gold, [0, 9.8, 0])
  M(g, cone(0.55, 1.5, 7), C.gold, [0, 11, -2.1])
  for (const s of [-1, 1]) {
    M(g, sph(0.55, 10, 8), C.white, [s * 1.05, 8, -1.5], [0, 0, 0], [1, 1, 0.5])
    M(g, sph(0.27, 8, 6), C.black, [s * 1, 8, -1.78])
    M(g, box(1.2, 0.24, 0.2), C.black, [s * 1.1, 8.75, -1.66], [0, 0, s * 0.18])
    M(g, sph(0.6, 9, 7), S('#e8877c'), [s * 1.7, 7, -1.45], [0, 0, 0], [1, 0.8, 0.4])
    M(g, sph(0.75, 8, 6), C.black, [s * 0.95, 6.35, -1.7], [0, 0, s * 0.35], [1.35, 0.42, 0.45])
    M(g, box(0.5, 2.6, 2), C.white, [s * 2.5, 7.4, 0.3])
  }
  M(g, cone(0.4, 1, 7), skin, [0, 7.3, -1.9], [-1.9, 0, 0])
  // upper teeth
  for (let q = 0; q < 6; q++) M(g, box(0.6, 0.65, 0.3), C.white, [-1.6 + q * 0.64, 5.4, -1.4])
  const jaw = live(G(g))
  M(jaw, box(4.4, 0.7, 3), skin, [0, 0.35, 0])
  for (const s of [-1, 1]) M(jaw, box(0.35, 5.4, 1.2), S('#d9a77f'), [s * 2.15, 2.9, 0.6])
  for (let q = 0; q < 6; q++) M(jaw, box(0.6, 0.75, 0.3), C.white, [-1.6 + q * 0.64, 1, -1.3])
  M(jaw, slab(new THREE.Shape([[-1.9, 0], [1.9, 0], [0.9, -1.9], [0, -2.4], [-0.9, -1.9]].map(([a, b]) => new THREE.Vector2(a, b))), 0.4), C.white, [0, 0.5, -1.9])
  return { o: g, jaw }
}
function jaws(site: Site, x: Extract<Special, { kind: 'jaws' }>, root: THREE.Object3D): Moving {
  const g = on(site.track, root, x.at * site.track.len), beam = S('#7a1f28')
  M(g, box(FENCE * 2 + 3, 0.9, 1.2), beam, [0, 13.2, 0])
  for (const s of [-1, 1]) M(g, box(1, 13.6, 1.2), beam, [s * (FENCE + 1), 6.6, 0]), M(g, sph(0.9, 10, 8), C.gold, [s * (FENCE + 1), 14.2, 0])
  const parts = x.lats.map((lat, i) => {
    const { o, jaw } = nutcracker(i)
    o.position.x = -lat
    g.add(o)
    return jaw
  })
  return (ms) =>
    parts.forEach((jaw, i) => {
      const u = bite(x, i, ms)
      // Trembles, snaps down, and opens again slowly.
      const down = Math.max(smooth(0.965, 1, u), 1 - smooth(x.shut, x.shut + 0.1, u)) * (u < x.shut + 0.1 || u > 0.965 ? 1 : 0)
      jaw.position.y = (1 - down) * 4.35 + (u > 0.86 && u < 0.965 ? Math.sin(ms * 0.06) * 0.12 : 0)
      jaw.position.z = -0.1
    })
}

function fist(site: Site, x: Extract<Special, { kind: 'fist' }>, root: THREE.Object3D): Moving {
  // Comes from the inside of the road, elbow out of the picture.
  const { track } = site, mid = ((x.from + x.to) / 2) * track.len, g = on(track, root, mid), P = FENCE + 15
  const pivot = live(G(g, [-P, 10, 0])), arm = G(pivot), skin = S('#eab48d'), shirt = S('#fbf7ea')
  const L0 = 15.5, place = track.spotAt(mid, P - 6)
  site.reserve(place.x, place.z, 13)
  M(arm, cyl(3.3, 4.6, 16, 16), shirt, [-5, 0, 0], [0, 0, Math.PI / 2])
  M(arm, cyl(3.6, 3.6, 1.8, 16), S('#17417f'), [3.4, 0, 0], [0, 0, Math.PI / 2])
  M(arm, cyl(2.3, 2.6, 6, 14), skin, [6.5, 0, 0], [0, 0, Math.PI / 2])
  M(arm, rbox(7, 6, 7, 1.2), skin, [L0 - 3.5, -0.6, 0])
  for (let i = 0; i < 4; i++) {
    M(arm, sph(1.15, 10, 8), skin, [L0 - 0.4, 1.2, -2.7 + i * 1.8], [0, 0, 0], [1, 1.1, 0.95])
    M(arm, cyl(0.9, 0.9, 3, 10), skin, [L0 - 0.2, -1.2, -2.7 + i * 1.8])
  }
  M(arm, tube([[L0 - 6, 1, -3.6], [L0 - 3.4, 0.6, -4.6], [L0 - 1, -0.6, -3.7]], 1.05, 10), skin)
  // Rings in the wood show where it lands.
  const mark = new THREE.MeshLambertMaterial({ color: '#a3202b', transparent: true, opacity: 0.55, depthWrite: false })
  const rings = [3.2, 5.2, 7.2].map((r) => {
    const m = M(live(G(g, [0, 0.09, 0])), new THREE.RingGeometry(r - 0.5, r, 40), mark, [0, 0, 0], [-Math.PI / 2, 0, 0])
    m.castShadow = false
    return m
  })
  const wave = live(G(g, [0, 0.2, 0])), shock = new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, depthWrite: false })
  M(wave, new THREE.RingGeometry(0.86, 1, 48), shock, [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false
  return (ms) => {
    const u = swing(x, ms)
    // Lies on the table for a moment, rises, hangs, falls. It lands beside the road, not on it.
    const up = u < 0.1 ? 0 : u < 0.55 ? smooth(0.1, 0.55, u) : u < 0.93 ? 1 + Math.sin(ms * 0.02) * 0.015 : 1 - ((u - 0.93) / 0.07) ** 2
    pivot.rotation.z = -0.62 + up * 0.95
    mark.opacity = 0.25 + 0.5 * (u > 0.6 ? Math.abs(Math.sin(ms * 0.012)) : 0)
    const w = u / 0.22
    wave.visible = w < 1
    wave.scale.setScalar(2 + w * 34)
    shock.opacity = Math.max(0, 1 - w)
    rings.forEach((r) => (r.visible = u > 0.1))
  }
}

function pads(site: Site, x: Extract<Special, { kind: 'pads' }>, root: THREE.Object3D): Moving {
  const glow = [new THREE.MeshBasicMaterial({ color: '#ffd24a' }), new THREE.MeshBasicMaterial({ color: '#ff8a2b' })], a = new THREE.Shape()
  a.moveTo(-1.35, 0)
  a.lineTo(0, 1.1)
  a.lineTo(1.35, 0)
  a.lineTo(1.35, 0.75)
  a.lineTo(0, 1.85)
  a.lineTo(-1.35, 0.75)
  const arrow = new THREE.ShapeGeometry(a)
  for (const p of x.spots) {
    const g = on(site.track, root, p.at * site.track.len, p.lat, 0.1)
    M(g, box(PAD.w + 0.3, 0.05, PAD.len + 0.3), C.iron)
    // The arrow is drawn in x and y; laid down it points along the road.
    for (let i = 0; i < 3; i++) M(g, arrow, glow[i % 2], [0, 0.04 + i * 0.002, -PAD.len / 2 + 0.15 + i * 1.25], [Math.PI / 2, 0, 0], [1, 1, -1]).castShadow = false
  }
  return (_, t) => {
    const on = Math.floor(t * 5) % 2
    glow[on].color.set('#ffe98a')
    glow[1 - on].color.set('#ff8a2b')
  }
}

function roll(site: Site, x: Extract<Special, { kind: 'roll' }>, root: THREE.Object3D): Moving {
  const { track } = site, long = (x.to - x.from) * track.len, model = bake(site.look.roller!.build()), tumbles = (x.l ?? x.r) <= x.r
  const list = x.lats.map((_, i) => {
    const o = live(G(root)), m = live(i ? model.clone() : model)
    o.add(m)
    return { o, m }
  })
  return (ms) =>
    rollers(track, x, Math.max(0, ms)).forEach((r, i) => {
      const p = track.spotAt(r.s, r.lat), { o, m } = list[i], grow = smooth(0, 0.04, r.u) * (1 - smooth(0.96, 1, r.u))
      o.position.set(p.x, p.y + (tumbles ? x.r : 0), p.z)
      o.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI
      o.scale.setScalar(Math.max(0.01, grow))
      if (tumbles) m.rotation.x = (r.u * long) / x.r
    })
}

/** Metres from the axle of a pendulum to the middle of what hangs on it. */
export const PENDULUM = 11.4
function pendulum(site: Site, x: Extract<Special, { kind: 'pendulum' }>, root: THREE.Object3D): Moving {
  const g = on(site.track, root, x.at * site.track.len), top = PENDULUM + x.r + 0.35, W = FENCE + 1.6
  for (const s of [-1, 1])
    for (const z of [-1, 1]) M(g, cyl(0.28, 0.34, top + 0.6, 7), C.blue, [s * W, top / 2, z * 1.3], [z * 0.11, 0, 0]), M(g, box(0.9, 0.5, 0.9), C.stone, [s * W, 0.2, z * 2])
  M(g, cyl(0.26, 0.26, W * 2 + 1, 10), C.white, [0, top, 0], [0, 0, Math.PI / 2])
  for (const s of [-1, 1]) M(g, sph(0.6, 10, 8), C.gold, [s * (W + 0.5), top, 0])
  const arm = live(G(g, [0, top, 0]))
  arm.add(site.look.pendulum!.build())
  // Lanes count to the right, models to the left.
  return (ms) => void (arm.rotation.z = -Math.asin(swingAt(x, ms) / PENDULUM))
}

function wind(site: Site, x: Extract<Special, { kind: 'wind' }>, root: THREE.Object3D): Moving {
  // Streaks that run with the gust, and wind socks at both ends.
  const { track, rnd } = site, n = 60, o = new THREE.Object3D(), at = Array.from({ length: n }, () => ({ f: x.from + rnd() * (x.to - x.from), ph: rnd() * 30, up: 0.5 + rnd() * 4.5, v: 0.8 + rnd() * 0.5 }))
  const im = new THREE.InstancedMesh(box(3.4, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }), n)
  im.frustumCulled = false
  root.add(im)
  const spots = at.map(({ f }) => track.at(f))
  const socks = [x.from, (x.from + x.to) / 2, x.to].map((f, i) => {
    const g = on(track, root, f * track.len, (i % 2 ? -1 : 1) * (FENCE + 0.5), -0.5)
    M(g, cyl(0.1, 0.12, 6, 6), C.white, [0, 3, 0])
    const s = live(G(g, [0, 6, 0]))
    for (let q = 0; q < 5; q++) M(s, cyl(0.5 - q * 0.06, 0.44 - q * 0.06, 0.75, 9, true), S(q % 2 ? '#fbf7ea' : '#d8303c', true), [0, -0.4 - q * 0.74, 0])
    return s
  })
  let far = 0, before = 0
  return (ms, t) => {
    const f = blow(x, ms)
    far += f * Math.min(0.1, Math.max(0, t - before)) * 34
    before = t
    at.forEach(({ ph, up, v }, i) => {
      const p = spots[i], u = ((((ph + far * v) % 30) + 30) % 30) - 15
      o.position.set(p.x - p.tz * u, p.y + up, p.z + p.tx * u)
      o.rotation.y = Math.atan2(p.tx, p.tz)
      o.scale.set(Math.abs(f) + 0.01, Math.abs(f) > 0.05 ? 1 : 0.01, 1)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
    // Hanging down when calm, stretched out in the gust; lanes count to the right, models to the left.
    for (const s of socks) s.rotation.z = -f * 1.35 + Math.sin(t * 9) * 0.06
  }
}

function belt(site: Site, x: Extract<Special, { kind: 'belt' }>, root: THREE.Object3D): Moving {
  const { track } = site, moves: ((t: number) => void)[] = []
  for (const l of x.lanes) {
    const tex = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = l.v > 0 ? '#3c5f46' : '#6b3a3a'
      c.fillRect(0, 0, w, h)
      c.fillStyle = 'rgba(0,0,0,.28)'
      for (let i = 0; i < 8; i++) c.fillRect(0, (i * h) / 8, w, 5)
      c.strokeStyle = l.v > 0 ? '#9be08a' : '#ff9a86'
      c.lineWidth = 26
      for (const y of [0.3, 0.8]) {
        const tip = l.v > 0 ? -0.16 : 0.16
        c.beginPath()
        c.moveTo(w * 0.26, h * y)
        c.lineTo(w * 0.5, h * (y + tip))
        c.lineTo(w * 0.74, h * y)
        c.stroke()
      }
    }, [1, 1])
    root.add(new THREE.Mesh(site.ribbon(l.lat - l.w / 2 + 0.15, l.lat + l.w / 2 - 0.15, 0.09, 8, x.from, x.to), TEX(tex, { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25 })))
    for (const s of [-1, 1]) root.add(new THREE.Mesh(site.ribbon(l.lat + (s * l.w) / 2 - 0.14, l.lat + (s * l.w) / 2 + 0.14, 0.13, 8, x.from, x.to), S('#c9ced4')))
    for (const f of [x.from, x.to]) M(on(track, root, f * track.len, l.lat, 0.08), cyl(0.22, 0.22, l.w, 8), S('#8f949a'), [0, 0, 0], [0, 0, Math.PI / 2])
    // The picture repeats a whole number of times per lap, so it is a little longer or shorter than 8 m.
    const long = track.len / Math.round(track.len / 8)
    moves.push((t) => void (tex.offset.y = -((t * l.v) / long) % 1))
  }
  return (ms) => moves.forEach((f) => f(ms / 1000))
}

function one(site: Site, x: Special, root: THREE.Object3D): Moving | void {
  switch (x.kind) {
    case 'hay':
      return hay(site, x, root)
    case 'ice':
      return ice(site, x, root)
    case 'kpoint':
      return kpoint(site, x, root)
    case 'cheese':
      return cheese(site, x, root)
    case 'stream':
      return stream(site, x, root)
    case 'disc':
      return disc(site, x, root)
    case 'float':
      return float(site, x, root)
    case 'vat':
      return vat(site, x, root)
    case 'jaws':
      return jaws(site, x, root)
    case 'fist':
      return fist(site, x, root)
    case 'pads':
      return pads(site, x, root)
    case 'roll':
      return roll(site, x, root)
    case 'pendulum':
      return pendulum(site, x, root)
    case 'wind':
      return wind(site, x, root)
    case 'belt':
      return belt(site, x, root)
  }
}
export function buildSpecials(site: Site, root: THREE.Object3D): Moving {
  const moving = site.track.def.specials.map((x) => one(site, x, root)).filter((m) => !!m)
  return (ms, t) => moving.forEach((m) => m(ms, t))
}
