// How the special things of each course look (rules: game/kart/special.ts).
// Moving parts follow the race time, so that what you see is what hits you.
import * as THREE from 'three'
import { AWASH, barAt, bite, chaseAt, blow, boatAt, BOOTH, booths, crest, depth, fuse, gateLeft, gateUp, jam as carsOf, LAUNCH, level, longish, MOUTH, PAD, pieces, plateAt, PRESS, pressAt, RING, rollers, ROW_W, RUMBLE, SNOW, type Special, strikeIn, swing, swingAt, TRAIN_W, trainAt, WARN } from '../../game/kart/special'
import { FENCE, HALF, type Track } from '../../game/kart/track'
import { bake, box, canvasTex, clamp, cone, cyl, G, L, live, M, rbox, rng, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube, type V } from './kit'
import { C } from './models'
import { ripples } from './hazards'
import { signTex } from './props'
import type { Site } from './world'

export type Moving = (ms: number, t: number) => void

/** A group standing on the road, looking along it. */
function on(track: Track, root: THREE.Object3D, s: number, lat = 0, y = 0) {
  const p = track.spotAt(s, lat), g = G(root, [p.x, p.y - track.rampAt(s, lat) + y, p.z])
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

/** Where something long comes up out of the road, or goes down into it: a dark way down between striped
 * kerbs, flat enough to drive over. `f` is where it is deepest, `up` which way along the course it rises.
 * The kerbs flash while something is about to come. */
function mouth(site: Site, root: THREE.Object3D, f: number, lat: number, w: number, up: 1 | -1): (soon: boolean, t: number) => void {
  const { track } = site, long = MOUTH - 4, [a, b] = up > 0 ? [f, f + long / track.len] : [f - long / track.len, f]
  const dark = canvasTex(8, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, up > 0 ? h : 0, 0, up > 0 ? 0 : h)
    for (const [q, v] of [[0, '#050507'], [0.45, '#15151a'], [1, '#4b4a4d']] as const) g.addColorStop(q, v)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  const hole = new THREE.Mesh(site.ribbon(lat - w, lat + w, 0.13, long, a, b), new THREE.MeshBasicMaterial({ map: dark }))
  // The ribbon counts its picture by the lap; this one has to fit exactly once.
  const uv = hole.geometry.getAttribute('uv'), rows = uv.count / 2 - 1
  for (let i = 0; i < uv.count; i++) uv.setY(i, Math.floor(i / 2) / rows)
  hole.castShadow = false
  root.add(hole)
  const tape = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#ffc21a'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#17171b'
    for (const x of [-w, 0]) c.beginPath(), c.moveTo(x, h), c.lineTo(x + w / 2, h), c.lineTo(x + w * 1.5, 0), c.lineTo(x + w, 0), c.fill()
  }, [1, 1]), kerb = new THREE.MeshBasicMaterial({ map: tape })
  for (const s of [-1, 1]) root.add(new THREE.Mesh(site.ribbon(lat + s * (w + 0.22) - 0.22, lat + s * (w + 0.22) + 0.22, 0.15, 1.4, a, b), kerb))
  // Across the deep end, so that it reads as an edge and not as a stain.
  M(on(track, root, f * track.len, lat, 0.14), box(w * 2 + 0.9, 0.06, 0.5), kerb)
  return (soon, t) => kerb.color.set(soon && t % 0.5 < 0.25 ? '#ff5a3c' : '#ffffff')
}

function roll(site: Site, x: Extract<Special, { kind: 'roll' }>, root: THREE.Object3D): Moving {
  const { track } = site, long = (x.to - x.from) * track.len, model = bake(site.look.roller!.build()), drives = longish(x), half = x.l ?? x.r
  const list = x.lats.map((_, i) => {
    const o = live(G(root)), m = live(i ? model.clone() : model)
    o.rotation.order = 'YXZ'
    o.add(m)
    return { o, m }
  })
  const mouths = drives ? x.lats.map((lat) => [mouth(site, root, x.to, lat, x.r + 0.35, -1), mouth(site, root, x.from, lat, x.r + 0.35, 1)]) : []
  return (ms, t) =>
    rollers(track, x, Math.max(0, ms)).forEach((r, i) => {
      const p = track.spotAt(r.s, r.lat), { o, m } = list[i], d = r.u * long
      o.position.set(p.x, p.y + r.y + (drives ? 0 : x.r), p.z)
      o.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI
      if (drives) {
        o.visible = d > 1 && d < long - 1
        o.rotation.x = -Math.atan((depth(d + half, long - d - half) - depth(d - half, long - d + half)) / (2 * half))
        mouths[i][0](d > long - x.v * 1.5 || d < MOUTH, t)
        mouths[i][1](d > long - MOUTH * 1.5, t)
      } else m.rotation.x = d / x.r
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

/** Models that move about in numbers, one draw call for each part of each kind. */
function fleet(root: THREE.Object3D, models: THREE.Object3D[], n: number) {
  const o = new THREE.Object3D(), kinds = models.map((m, i) => bake(m).children.map((c) => {
    const { geometry, material } = c as THREE.Mesh, im = new THREE.InstancedMesh(geometry, material, Math.ceil((n - i) / models.length))
    im.frustumCulled = false
    im.castShadow = im.receiveShadow = true
    root.add(im)
    return im
  }))
  return {
    put(i: number, x: number, y: number, z: number, yaw: number) {
      o.position.set(x, y, z)
      o.rotation.set(0, yaw, 0)
      o.updateMatrix()
      for (const im of kinds[i % models.length]) im.setMatrixAt(Math.floor(i / models.length), o.matrix)
    },
    done: () => kinds.flat().forEach((im) => (im.instanceMatrix.needsUpdate = true)),
  }
}

function jam(site: Site, x: Extract<Special, { kind: 'jam' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, all = carsOf(track, x, 0), cars = fleet(root, look.jam!.cars(), all.length)
  return (ms) => {
    carsOf(track, x, Math.max(0, ms)).forEach((c, i) => {
      const p = track.spotAt(c.s, c.lat)
      cars.put(i, p.x, p.y, p.z, Math.atan2(p.tx, p.tz) + Math.sin(i * 2.7) * 0.05)
    })
    cars.done()
  }
}

function toll(site: Site, x: Extract<Special, { kind: 'toll' }>, root: THREE.Object3D): Moving {
  const g = on(site.track, root, x.at * site.track.len), grey = S('#d5d8da'), W = FENCE + 1.4
  M(g, box(W * 2 + 2, 0.7, 11), grey, [0, 7.4, 0])
  M(g, box(W * 2 + 2.2, 0.35, 11.2), C.red, [0, 7.85, 0])
  for (const s of [-1, 1]) for (const z of [-4.4, 4.4]) M(g, cyl(0.28, 0.28, 7.2, 8), C.iron, [s * W, 3.6, z])
  M(g, box(13, 2.4, 0.3), C.iron, [0, 9.2, -5.4])
  M(g, new THREE.PlaneGeometry(12.6, 2.1), TEX(signTex(...site.look.toll!.sign, '#1c6b3a', 1024, 172)), [0, 9.2, -5.6], [0, Math.PI, 0])
  for (const lat of booths(x)) {
    // Lanes count to the right, models to the left.
    const b = G(g, [-lat, 0, 0])
    M(b, box(BOOTH.w * 2, 0.3, BOOTH.l * 2), C.stone, [0, 0.15, 0])
    M(b, box(1.3, 2.7, 2.4), S('#f2d23c'), [0, 1.6, 0.4])
    M(b, box(1.36, 1, 1.9), S('#35506e'), [0, 2.1, 0.4])
    M(b, box(1.5, 0.2, 2.7), C.iron, [0, 3.05, 0.4])
    M(b, cyl(0.12, 0.12, 4.4, 6), grey, [0, 5, 0.4])
    for (let q = 0; q < 4; q++) M(b, box(BOOTH.w * 2 + 0.02, 0.26, 0.4), q % 2 ? C.white : C.black, [0, 0.42, -BOOTH.l + 0.2 + q * 0.42])
  }
  const go = new THREE.MeshBasicMaterial({ color: '#57e07a' }), stop = new THREE.MeshBasicMaterial({ color: '#ff3b30' }), last = new THREE.MeshBasicMaterial({ color: '#ffb52e' })
  const gates = x.lats.map((lat, i) => {
    const mid = booths(x), left = i ? mid[i - 1] + BOOTH.w : -HALF + 0.1, right = i < mid.length ? mid[i] - BOOTH.w : HALF - 0.1, long = right - left
    const arm = live(G(g, [-right, 1.15, 0]))
    for (let q = 0; q < 6; q++) M(arm, box(long / 6, 0.22, 0.16), q % 2 ? C.white : C.red, [((q + 0.5) * long) / 6, 0, 0])
    if (i === mid.length) M(g, box(0.4, 1.3, 0.5), C.iron, [-right - 0.2, 0.65, 0])
    const lamp = live(new THREE.Mesh(sph(0.42, 12, 8), go))
    M(g, box(1.3, 1.3, 0.2), C.black, [-lat, 6.3, -5.35])
    lamp.position.set(-lat, 6.3, -5.5)
    g.add(lamp)
    return { arm, lamp, up: 0 }
  })
  let before = 0
  return (ms, t) => {
    const dt = Math.min(0.1, Math.max(0, t - before))
    before = t
    gates.forEach((a, i) => {
      // Amber before it closes, and on its way down in time: when it counts as shut, it looks shut.
      const at = Math.max(0, ms), open = gateUp(x, i, at), left = gateLeft(x, i, at), want = open ? smooth(0, 0.45, left) : 0
      a.up += (want - a.up) * Math.min(1, dt * 14)
      a.arm.rotation.z = a.up * 1.45
      a.lamp.material = !open ? stop : left < 0.9 ? last : go
    })
  }
}

function blast(site: Site, x: Extract<Special, { kind: 'blast' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, g = on(track, root, x.at * track.len, x.lat), r = rng(21), paint = ['', '#ffffff', '#000000'].map((c, i) => L(new THREE.Color(look.blast!.rock).lerp(new THREE.Color(c || look.blast!.rock), i * 0.09).getStyle()))
  const bits = Array.from({ length: 26 }, (_, i) => {
    const home: V = [((i % 6) / 5 - 0.5) * (x.w * 2 - 2.4) + (r() - 0.5), 0.6 + Math.floor(i / 6) * 1.45 + r() * 0.5, (r() - 0.5) * 2], o = live(G(g, home, [r() * 3, r() * 3, r() * 3]))
    M(o, new THREE.DodecahedronGeometry(1.25 + r() * 0.5), paint[i % 3])
    return { o, home, v: [(r() - 0.5) * 9, 5 + r() * 13, (r() - 0.2) * 26] as V }
  })
  // Dynamite, and a wire along the wall to the man with the box.
  const sticks = live(G(g, [0, 1.6, -2.1]))
  for (const n of [-1, 0, 1]) M(sticks, cyl(0.19, 0.19, 1.3, 8), C.red, [n * 0.4, 0, 0]), M(sticks, cyl(0.03, 0.03, 0.4, 4), C.black, [n * 0.4, 0.8, 0])
  M(sticks, box(1.3, 0.2, 0.44), C.black)
  const flash = live(new THREE.Mesh(sph(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, depthWrite: false })))
  flash.position.y = 2.5
  g.add(flash)
  // A row of lamps where the fork begins: red until the bang, green while the way is free.
  const fork = track.def.forks!.find((f) => f.from < x.at && f.to > x.at)!, board = on(track, root, fork.from * track.len + 4, fork.side * (FENCE + 1.7)), on1 = new THREE.MeshBasicMaterial({ color: '#ff3b30' }), off = new THREE.MeshBasicMaterial({ color: '#4a1512' }), free = new THREE.MeshBasicMaterial({ color: '#57e07a' }), late = new THREE.MeshBasicMaterial({ color: '#ffb52e' })
  // Seconds from the lamps to the rock at a good pace.
  const there = ((x.at - fork.from) * track.len) / 24
  M(board, box(5.6, 1.5, 0.2), C.black, [0, 4.4, 0.1])
  for (const s of [-1, 1]) M(board, cyl(0.12, 0.12, 4, 6), C.iron, [s * 2, 2, 0.1])
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const m = live(new THREE.Mesh(sph(0.33, 10, 8), on1))
    m.position.set(2.2 - i * 0.88, 4.4, -0.05)
    board.add(m)
    return m
  })
  return (at, t) => {
    const ms = Math.max(0, at), { shut, secs } = fuse(x, ms), since = shut ? 99 : x.every - secs, till = secs - x.shut * x.every, back = shut ? 1 : smooth(2.8, 0.2, till)
    for (const b of bits) {
      const [hx, hy, hz] = b.home, fly = since < 1.4
      b.o.visible = shut || fly || back > 0
      if (fly) b.o.position.set(hx + b.v[0] * since, Math.max(0.4, hy + b.v[1] * since - 13 * since * since), hz + b.v[2] * since), b.o.scale.setScalar(Math.max(0.01, 1 - since / 1.4))
      else b.o.position.set(hx, hy + (1 - back) * 12, hz), b.o.scale.setScalar(1)
    }
    sticks.visible = shut
    sticks.scale.setScalar(shut && secs < 3 ? 1 + Math.abs(Math.sin(t * 11)) * 0.18 : 1)
    flash.visible = since < 0.5
    flash.scale.setScalar(1 + since * 22)
    flash.material.opacity = Math.max(0, 0.9 - since * 1.8)
    // Amber: green now, but not any more by the time you are there.
    lamps.forEach((l, i) => (l.material = !shut ? (till > there ? free : t % 0.6 < 0.3 ? late : off) : i / 6 < secs / (x.shut * x.every) ? on1 : off))
  }
}

/** Boats in a row, so that they follow the bend. */
function ferry(site: Site, x: Extract<Special, { kind: 'ferry' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, { build, water } = look.boat!, n = 3, long = x.len / n, from = x.at * track.len, to = x.at + x.len / track.len, stone = S('#d9d2c4')
  site.lay(-FENCE - 0.6, FENCE + 0.6, 0.1, x.at, to, ripples(water), 11)
  for (const f of [x.at, to]) M(on(track, root, f * track.len, 0, 0.06), box(FENCE * 2 + 1.4, 0.16, 0.7), stone)
  const model = bake(build(x.w, long))
  const boats = x.boats.map(() => Array.from({ length: n }, () => {
    const o = live(G(root))
    o.add(live(model.clone()))
    return o
  }))
  return (ms, t) => boats.forEach((row, b) => row.forEach((o, i) => {
    const p = track.spotAt(from + (i + 0.5) * long, boatAt(x.boats[b], Math.max(0, ms)))
    o.position.set(p.x, p.y + Math.sin(t * 1.4 + i + b * 2) * 0.03, p.z)
    o.rotation.y = Math.atan2(p.tx, p.tz)
  }))
}

function slide(site: Site, x: Extract<Special, { kind: 'slide' }>, root: THREE.Object3D): Moving {
  const { track } = site, shine = canvasTex(256, 256, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['#b98145', '#a8713a', '#c48d50'][i % 3]
      c.fillRect((i * w) / 8, 0, w / 8 + 1, h)
      c.fillStyle = 'rgba(60,30,8,.55)'
      c.fillRect((i * w) / 8, 0, 3, h)
    }
    // Polished by two hundred years of leather trousers.
    const g = c.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0.15, 'rgba(255,240,205,0)')
    g.addColorStop(0.5, 'rgba(255,240,205,.5)')
    g.addColorStop(0.85, 'rgba(255,240,205,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.strokeStyle = 'rgba(255,214,120,.75)'
    c.lineWidth = 12
    for (const y of [0.35, 0.85]) c.beginPath(), c.moveTo(w * 0.36, h * y), c.lineTo(w * 0.5, h * (y - 0.14)), c.lineTo(w * 0.64, h * y), c.stroke()
  }, [1, 1])
  root.add(new THREE.Mesh(site.ribbon(-HALF, HALF, 0.07, 12, x.from, x.to), new THREE.MeshPhongMaterial({ map: shine, shininess: 70, specular: '#8a6a40' })))
  const wood = S('#8a5a2e', true)
  for (const s of [-1, 1]) {
    const a = s * HALF, b = s * (FENCE - 0.35)
    root.add(new THREE.Mesh(site.ribbon(Math.min(a, b), Math.max(a, b), (u) => (u === (s > 0 ? 1 : 0) ? 0.62 : 0.07), 10, x.from, x.to), wood))
  }
  for (const f of [x.from, x.to]) M(on(track, root, f * track.len, 0, 0.04), box(HALF * 2, 0.14, 0.5), C.dark)
  return () => {}
}

function train(site: Site, x: Extract<Special, { kind: 'train' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, n = 2, long = x.long / n, steel = S('#aeb4ba'), bed = S('#4a4744')
  root.add(new THREE.Mesh(site.ribbon(x.lat - TRAIN_W - 0.2, x.lat + TRAIN_W + 0.2, 0.05, 10, x.from, x.to), bed))
  for (const s of [-0.75, 0.75]) root.add(new THREE.Mesh(site.ribbon(x.lat + s - 0.09, x.lat + s + 0.09, 0.12, 10, x.from, x.to), steel))
  // A white line you had better stay behind.
  for (const s of [-1, 1]) root.add(new THREE.Mesh(site.ribbon(x.lat + s * (TRAIN_W + 0.75) - 0.12, x.lat + s * (TRAIN_W + 0.75) + 0.12, 0.09, 10, x.from, x.to), S('#fbf7ea')))
  const cars = Array.from({ length: n }, (_, i) => {
    const o = live(G(root))
    o.add(live(bake(look.train!.car(i === 0))))
    return o
  })
  const red = new THREE.MeshBasicMaterial({ color: '#ff3b30' }), green = new THREE.MeshBasicMaterial({ color: '#57e07a' }), off = new THREE.MeshBasicMaterial({ color: '#26262b' })
  const len = (x.to - x.from) * track.len, mouths = [mouth(site, root, x.to, x.lat, TRAIN_W + 0.3, -1), mouth(site, root, x.from, x.lat, TRAIN_W + 0.3, 1)]
  const lamps = [x.from - 6 / track.len, (x.from + x.to) / 2].map((f) => {
    const g = on(track, root, f * track.len, Math.sign(x.lat) * (FENCE + 0.9))
    M(g, cyl(0.12, 0.14, 4.4, 6), C.iron, [0, 2.2, 0])
    M(g, box(0.95, 1.9, 0.4), C.black, [0, 4.6, 0])
    return [5.05, 4.15].map((y) => {
      const m = live(new THREE.Mesh(sph(0.31, 10, 8), off))
      m.position.set(0, y, -0.24)
      g.add(m)
      return m
    })
  })
  return (ms, t) => {
    const at = trainAt(track, x, Math.max(0, ms))
    cars.forEach((o, i) => {
      // It comes up out of its tunnel at one end and goes down into the other.
      const front = (at?.gone ?? 0) - i * long, d = front - long / 2, y = (q: number) => depth(q, len - q)
      o.visible = !!at && front > 0 && front - long < len
      if (!o.visible) return
      const p = track.spotAt(x.to * track.len - d, x.lat), a = y(front), b = y(front - long)
      o.position.set(p.x, p.y + 0.1 + (a + b) / 2, p.z)
      o.rotation.set(-Math.atan((a - b) / long), Math.atan2(p.tx, p.tz) + Math.PI, 0, 'YXZ')
    })
    const next = (Math.max(0, ms) / 1000) % x.every
    mouths[0]((!!at && at.gone < x.long + MOUTH) || next > x.every - 2, t)
    mouths[1](!!at && at.gone > len / 2 && !at.stands, t)
    for (const [top, low] of lamps) (top.material = at && (!at.stands || t % 1 < 0.5) ? red : off), (low.material = at ? off : green)
  }
}

function bars(site: Site, x: Extract<Special, { kind: 'bars' }>, root: THREE.Object3D): Moving {
  const { bar } = site.look, arms = x.posts.map((b) => {
    const g = on(site.track, root, b.at * site.track.len, b.lat)
    g.add(bar!.hub())
    // A ring on the road shows how far they reach.
    M(g, new THREE.RingGeometry(b.r + 0.2, b.r + 0.45, 44), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: 0.55, depthWrite: false }), [0, 0.08, 0], [-Math.PI / 2, 0, 0]).castShadow = false
    const o = live(G(g))
    for (let i = 0; i < b.arms; i++) {
      const a = bar!.arm(b.r)
      a.rotation.y = (-i / b.arms) * TAU
      o.add(a)
    }
    return o
  })
  // Turned from ahead towards the right; models count to the left.
  return (ms) => arms.forEach((o, i) => (o.rotation.y = -barAt(x.posts[i], ms)))
}

function press(site: Site, x: Extract<Special, { kind: 'press' }>, root: THREE.Object3D): Moving {
  const { build, frame } = site.look.press!, g = on(site.track, root, x.at * site.track.len), beam = S(frame), W = FENCE + 1, H = 13.5
  for (const s of [-1, 1]) M(g, box(1.3, H, 1.6), beam, [s * (W + 0.4), H / 2, 0]), M(g, box(2, 0.7, 2.4), beam, [s * (W + 0.4), 0.3, 0])
  M(g, box(W * 2 + 2.2, 1.3, 1.8), beam, [0, H, 0])
  const parts = x.lats.map((lat, i) => {
    const mark = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false })
    M(g, new THREE.PlaneGeometry(PRESS.w * 2, PRESS.l * 2), mark, [-lat, 0.09, 0], [-Math.PI / 2, 0, 0]).castShadow = false
    const o = live(G(g, [-lat, 0, 0]))
    o.add(build(i))
    M(o, cyl(0.35, 0.35, 12, 8), C.iron, [0, 9.4, 0])
    return { o, mark }
  })
  return (ms) => parts.forEach(({ o, mark }, i) => {
    const u = pressAt(x, i, ms), fall = 0.16 / x.every
    // Shakes, drops, lies there, and is hauled up again.
    const up = u < x.down ? 0 : u > 1 - fall ? 1 - ((u - 1 + fall) / fall) ** 2 : smooth(x.down, x.down + 0.2, u)
    o.position.y = up * 6.4 + (u > 0.72 && u < 1 - fall ? Math.sin(ms * 0.07) * 0.12 : 0) + 0.06
    mark.opacity = u > 0.68 ? 0.25 + 0.4 * Math.abs(Math.sin(ms * 0.014)) : 0.16
  })
}

function plates(site: Site, x: Extract<Special, { kind: 'plates' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, { build, pool, glow } = look.plates!, rows = Math.round(x.len / x.row), n = rows * x.cols.length, to = x.at + x.len / track.len, wide = Math.abs(x.cols[1] - x.cols[0]) - 0.25
  const tex = canvasTex(256, 256, pool, [1, 1])
  root.add(new THREE.Mesh(site.ribbon(-FENCE - 0.6, FENCE + 0.6, 0.08, 14, x.at, to), TEX(tex, glow ? { emissive: glow, emissiveMap: tex, emissiveIntensity: 0.9 } : {})))
  for (const f of [x.at, to]) M(on(track, root, f * track.len, 0, 0.06), box(FENCE * 2 + 1.4, 0.2, 0.7), C.iron)
  const all = fleet(root, [build(wide, x.row - 0.25)], n), spots = Array.from({ length: n }, (_, i) => track.spotAt(x.at * track.len + (Math.floor(i / x.cols.length) + 0.5) * x.row, x.cols[i % x.cols.length]))
  return (ms, t) => {
    spots.forEach((p, i) => {
      const u = plateAt(x, Math.floor(i / x.cols.length), i % x.cols.length, Math.max(0, ms))
      // It shakes before it goes, and is only firm once it is all the way up.
      const down = u < x.gone ? Math.min(smooth(0, 0.05, u), smooth(x.gone, x.gone - 0.05, u)) : 0, shake = u > 0.84 ? Math.sin(ms * 0.05 + i) * 0.07 : 0
      all.put(i, p.x + shake, p.y + 0.24 - down * 1.1 + shake * 0.6, p.z, Math.atan2(p.tx, p.tz))
    })
    all.done()
    tex.offset.set(Math.sin(t * 0.25) * 0.05, t * 0.03)
  }
}

function bumpers(site: Site, x: Extract<Special, { kind: 'bumpers' }>, root: THREE.Object3D) {
  x.spots.forEach((b, i) => on(site.track, root, b.at * site.track.len, b.lat).add(site.look.bumper!.build(x.r, i)))
}

function launch(site: Site, x: Extract<Special, { kind: 'launch' }>, root: THREE.Object3D): Moving {
  const { colors } = site.look.launch!, glow = colors.map((color) => new THREE.MeshBasicMaterial({ color })), a = shape([[-1.6, 0], [0, 1.2], [1.6, 0], [1.6, 0.8], [0, 2], [-1.6, 0.8]]), arrow = new THREE.ShapeGeometry(a)
  const boards = x.spots.map((p) => {
    const g = on(site.track, root, p.at * site.track.len, p.lat, 0.08)
    M(g, box(LAUNCH.w + 0.3, 0.06, LAUNCH.len + 0.4), C.iron)
    // The board stands up a little at its far end and trembles on its spring.
    const o = live(G(g, [0, 0.06, -LAUNCH.len / 2]))
    M(o, box(LAUNCH.w, 0.1, LAUNCH.len), S('#e8e4da'), [0, 0.05, LAUNCH.len / 2])
    for (let i = 0; i < 3; i++) M(o, arrow, glow[i % 2], [0, 0.12, 0.4 + i * 1.55], [Math.PI / 2, 0, 0], [1, 1, -1]).castShadow = false
    for (const s of [-1, 1]) M(g, cyl(0.16, 0.16, 0.5, 7), glow[0], [s * (LAUNCH.w / 2 + 0.1), 0.25, LAUNCH.len / 2])
    return o
  })
  return (_, t) => {
    const flip = Math.floor(t * 7) % 2
    glow[flip].color.set(colors[0])
    glow[1 - flip].color.set(colors[1])
    for (const o of boards) o.rotation.x = -0.05 - Math.abs(Math.sin(t * 9)) * 0.015
  }
}

/** Rows of posts with something growing on them. Striped boards at every end show where they begin. */
function rows(site: Site, x: Extract<Special, { kind: 'rows' }>, root: THREE.Object3D) {
  const { track } = site, { build, every } = site.look.rows!, spots: Spot3[] = [], ends: Spot3[] = [], from = x.from * track.len
  for (const [a, b] of pieces(track, x))
    for (const lat of x.lats) {
      const n = Math.max(1, Math.round((b - a) / every))
      for (let i = 0; i < n; i++) {
        const p = track.spotAt(from + a + ((i + 0.5) / n) * (b - a), lat)
        spots.push([p.x, p.y, p.z, 1, Math.atan2(p.tx, p.tz) + (i % 2 ? Math.PI : 0)])
      }
      for (const [d, yaw] of [[a, 0], [b, Math.PI]]) {
        const p = track.spotAt(from + d, lat)
        ends.push([p.x, p.y, p.z, 1, Math.atan2(p.tx, p.tz) + yaw])
      }
    }
  site.copies(root, build(), spots)
  const board = G()
  for (let i = 0; i < 5; i++) M(board, box(ROW_W * 2 + 0.35, 0.36, 0.12), i % 2 ? C.white : C.red, [0, 0.3 + i * 0.36, -0.05])
  site.copies(root, board, ends)
}

function flood(site: Site, x: Extract<Special, { kind: 'flood' }>, root: THREE.Object3D): Moving {
  const { track, look } = site, wet = look.flood!, [lo, hi] = x.lat ? [Math.max(-FENCE - 0.6, x.lat[0]), Math.min(FENCE + 0.6, x.lat[1])] : [-FENCE - 0.6, FENCE + 0.6]
  const tex = canvasTex(256, 256, ripples(wet.water), [1, 1])
  // Shallow at both ends, so that it has a shore and no edge.
  const g = site.ribbon(lo, hi, 0, 14, x.from, x.to), y = g.getAttribute('position'), n = y.count / 2
  for (let i = 0; i < y.count; i++) y.setY(i, y.getY(i) - smooth(0.12, 0, Math.min(Math.floor(i / 2), n - 1 - Math.floor(i / 2)) / n) * 0.4)
  const water = live(new THREE.Mesh(g, TEX(tex, { transparent: true, opacity: 0.88 })))
  root.add(water)
  // Poles with a mark at the height where it slows you down, and a lamp that says what you will find.
  const red = new THREE.MeshBasicMaterial({ color: '#ff3b30' }), green = new THREE.MeshBasicMaterial({ color: '#57e07a' }), dark = new THREE.MeshBasicMaterial({ color: '#4a3512' }), amber = new THREE.MeshBasicMaterial({ color: '#ffb52e' })
  const fork = !x.lat && track.def.forks?.find((f) => f.from < x.from && f.to > x.to), sides = x.lat ? [Math.sign(x.lat[0] + x.lat[1])] : [-1, 1]
  const post = (fork ? fork.from : x.from) - 8 / track.len, away = (x.from - post) * track.len / 25
  const lamps = sides.map((s) => {
    const p = on(track, root, post * track.len, s * (FENCE + 0.9))
    for (let i = 0; i < 7; i++) M(p, box(0.4, 0.6, 0.2), i % 2 ? C.blue : C.white, [0, 0.3 + i * 0.6, 0])
    M(p, box(1.1, 1.1, 0.3), C.black, [0, 4.7, 0])
    const m = live(new THREE.Mesh(sph(0.38, 12, 8), green))
    m.position.set(0, 4.7, -0.2)
    p.add(m)
    return m
  })
  for (let f = x.from + 0.1 * (x.to - x.from); f < x.to; f += 22 / track.len)
    for (const s of sides) {
      const p = on(track, root, f * track.len, s * (FENCE - 0.35))
      for (let i = 0; i < 4; i++) M(p, cyl(0.09, 0.09, 0.4, 6), i % 2 ? C.red : C.white, [0, 0.2 + i * 0.4, 0])
    }
  return (ms, t) => {
    const l = level(x, Math.max(0, ms)), at = Math.max(0, ms) + away * 1000, then = level(x, at), later = level(x, at + ((x.to - x.from) * track.len * 0.7) / 0.025)
    water.visible = l > 0.01
    water.position.y = -0.3 + l * 0.72 + Math.sin(t * 1.7) * 0.015 * l
    tex.offset.set(Math.sin(t * 0.4) * 0.04, -t * 0.09)
    for (const m of lamps) m.material = then > AWASH ? red : later > AWASH ? (t % 0.8 < 0.4 ? amber : dark) : green
  }
}

/** Snow that comes down the road behind you: big lumps tumbling in front, powder above and behind. */
function chase(site: Site, x: Extract<Special, { kind: 'chase' }>, root: THREE.Object3D): Moving {
  const { track } = site, from = x.from * track.len, long = (x.to - x.from) * track.len, r = rng(31), n = 34, m = site.many(54), o = new THREE.Object3D()
  const lump = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), L('#f4f8ff'), n), powder = new THREE.InstancedMesh(sph(1, 9, 7), new THREE.MeshLambertMaterial({ color: '#eef4fc', emissive: '#8f9fb5', emissiveIntensity: 0.7, transparent: true, opacity: 0.86 }), m)
  for (const im of [lump, powder]) (im.frustumCulled = false), root.add(im)
  lump.castShadow = true
  const bits = Array.from({ length: n + m }, (_, i) => ({ d: i < n ? -r() * 9 - 1 : -r() * (SNOW + 6) - 1, lat: (r() * 2 - 1) * (HALF + 1.5), size: i < n ? 0.9 + r() * 1.5 : 1.8 + r() * 2.6, up: i < n ? r() * 1.4 : 0.8 + r() * 3.6, ph: r() * 6 }))
  // Galleries: a roof on posts, open to the valley, with snow lying on it.
  const wall = S(site.look.chase!.gallery), snow = S('#f7fbff')
  for (const [a, b] of x.safe) {
    const len = (b - a) * track.len, k = Math.max(2, Math.round(len / 5))
    for (let i = 0; i <= k; i++) {
      const g = on(track, root, (a + ((b - a) * i) / k) * track.len)
      for (const s of [-1, 1]) M(g, box(0.8, 7.4, 0.8), wall, [s * (FENCE + 1), 3.6, 0])
      M(g, box(FENCE * 2 + 3, 0.7, 0.9), wall, [0, 7.1, 0])
      if (i === k) continue
      const q = on(track, root, (a + ((b - a) * (i + 0.5)) / k) * track.len)
      M(q, box(FENCE * 2 + 4, 0.35, len / k + 1.2), wall, [0, 7.6, 0])
      M(q, box(FENCE * 2 + 3.4, 0.7, len / k + 0.9), snow, [0, 8.05, 0])
    }
    const g = on(track, root, a * track.len, 0, 0)
    M(g, box(9.4, 1.9, 0.2), C.dark, [0, 8.4, -0.75])
    M(g, new THREE.PlaneGeometry(9, 1.6), TEX(signTex(...site.look.chase!.sign, '#17417f', 1024, 182)), [0, 8.4, -0.87], [0, Math.PI, 0])
  }
  // Lamps along the stretch that flash while it is coming.
  const off = new THREE.MeshBasicMaterial({ color: '#4a1512' }), hot = new THREE.MeshBasicMaterial({ color: '#ff3b30' }), lamps: THREE.Mesh[] = []
  for (let f = x.from; f < x.to; f += 45 / track.len)
    for (const s of [-1, 1]) {
      const g = on(track, root, f * track.len, s * (FENCE + 0.8))
      M(g, cyl(0.1, 0.12, 3.4, 6), C.iron, [0, 1.7, 0])
      const l = live(new THREE.Mesh(sph(0.36, 10, 8), off))
      l.position.y = 3.6
      g.add(l)
      lamps.push(l)
    }
  const shelter = (s: number) => x.safe.some(([a, b]) => track.wrapS(s - a * track.len + 2) < (b - a) * track.len + 4)
  return (at, t) => {
    const ms = Math.max(0, at), front = chaseAt(track, x, ms), left = x.every - ((ms / 1000) % x.every), blink = (front !== null || left < RUMBLE) && t % 0.5 < 0.25
    for (const l of lamps) l.material = blink ? hot : off
    lump.visible = powder.visible = front !== null
    if (front === null) return
    // It swells as it starts and settles at the end.
    const grow = smooth(0, 25, front) * smooth(long + SNOW, long - 5, front)
    bits.forEach((b, i) => {
      const s = from + Math.max(0, Math.min(long, front + b.d)), p = track.spotAt(s, b.lat), roll = t * 5 + b.ph, hop = Math.abs(Math.sin(roll * 0.8)) * 0.9
      o.position.set(p.x, p.y + (shelter(s) ? 8.4 : 0) + b.up * grow + hop, p.z)
      o.rotation.set(roll, b.ph, 0)
      o.scale.setScalar(Math.max(0.01, b.size * grow * (i < n ? 1 : 1 + Math.sin(roll) * 0.12)))
      o.updateMatrix()
      i < n ? lump.setMatrixAt(i, o.matrix) : powder.setMatrixAt(i - n, o.matrix)
    })
    lump.instanceMatrix.needsUpdate = powder.instanceMatrix.needsUpdate = true
  }
}

/** A ring that closes in on the spot, and then whatever comes down there. */
function strike(site: Site, x: Extract<Special, { kind: 'strike' }>, root: THREE.Object3D): Moving {
  const { build, color, falls } = site.look.strike!
  const parts = x.spots.map((p) => {
    const g = on(site.track, root, p.at * site.track.len, p.lat, 0.1), paint = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })
    M(g, new THREE.RingGeometry(x.r - 0.28, x.r, 36), paint, [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false
    const shut = live(G(g, [0, 0.03, 0])), o = live(G(g)), flash = live(new THREE.Mesh(sph(1, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })))
    M(shut, new THREE.CircleGeometry(x.r - 0.3, 32), paint, [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false
    o.add(live(bake(build())))
    g.add(flash)
    return { shut, paint, o, flash }
  })
  return (at) => parts.forEach(({ shut, paint, o, flash }, i) => {
    const left = strikeIn(x, i, Math.max(0, at)), since = at < 0 ? 99 : x.every - left, soon = left < WARN ? 1 - left / WARN : 0
    paint.opacity = soon ? 0.35 + soon * 0.45 : 0.16
    shut.visible = soon > 0
    shut.scale.setScalar(Math.max(0.01, soon))
    const lies = falls ? 0.9 : 0.24
    o.visible = since < lies || (falls && left < 0.4)
    o.position.y = since < lies ? 0 : (left / 0.4) * 16
    o.scale.setScalar(falls && since < lies ? Math.max(0.01, 1 - (since / lies) ** 3) : 1)
    flash.visible = since < 0.3
    flash.scale.setScalar(1 + since * 14)
    flash.material.opacity = Math.max(0, 0.85 - since * 2.8)
  })
}

/** Pretzels big enough to fly through, each on three balloons. */
function rings(site: Site, x: Extract<Special, { kind: 'rings' }>, root: THREE.Object3D): Moving {
  const model = G(), dough = S('#a2571d'), light = S('#d08a45'), r = rng(12), R = RING + 0.25
  M(model, torus(R, 0.36, 9, 40), dough)
  // The knot at the bottom, out of the way.
  for (const s of [-1, 1]) M(model, tube([[s * R * 0.72, -R * 0.68, 0.1], [s * 0.7, -R * 0.62, 0.3 * s], [-s * 0.5, -R * 0.86, 0.34], [-s * 1.25, -R * 1.13, 0.2]], 0.27, 18), dough)
  M(model, torus(R, 0.3, 6, 14, 1.5), light, [0, 0.02, -0.12], [0, 0, 0.82])
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU, q = R + (r() - 0.5) * 0.4
    M(model, box(0.12, 0.12, 0.12), C.white, [Math.cos(a) * q, Math.sin(a) * q, (i % 2 ? 1 : -1) * 0.33], [r() * 3, r() * 3, 0])
  }
  for (const [i, c] of [C.blue, C.white, C.blue].entries()) {
    const bx = (i - 1) * 1.5, by = R + 2.6 + (i === 1 ? 0.7 : 0)
    M(model, sph(0.85, 12, 9), c, [bx, by, 0], [0, 0, 0], [1, 1.15, 1])
    M(model, tube([[bx, by - 0.9, 0], [bx * 0.6, R + 0.8, 0], [bx * 0.35, R, 0]], 0.03, 6), C.dark)
  }
  bake(model)
  const all = x.spots.map((p) => {
    const o = live(G(on(site.track, root, p.at * site.track.len, p.lat), [0, p.up, 0]))
    o.add(live(model.clone()))
    return o
  })
  return (_, t) => all.forEach((o, i) => (o.position.y = x.spots[i].up + Math.sin(t * 1.6 + i) * 0.1, (o.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.05)))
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
    case 'ferry':
      return ferry(site, x, root)
    case 'slide':
      return slide(site, x, root)
    case 'train':
      return train(site, x, root)
    case 'jam':
      return jam(site, x, root)
    case 'toll':
      return toll(site, x, root)
    case 'blast':
      return blast(site, x, root)
    case 'bars':
      return bars(site, x, root)
    case 'press':
      return press(site, x, root)
    case 'plates':
      return plates(site, x, root)
    case 'bumpers':
      return bumpers(site, x, root)
    case 'launch':
      return launch(site, x, root)
    case 'rows':
      return rows(site, x, root)
    case 'flood':
      return flood(site, x, root)
    case 'chase':
      return chase(site, x, root)
    case 'strike':
      return strike(site, x, root)
    case 'rings':
      return rings(site, x, root)
  }
}
export function buildSpecials(site: Site, root: THREE.Object3D): Moving {
  const moving = site.track.def.specials.map((x) => one(site, x, root)).filter((m) => !!m)
  return (ms, t) => moving.forEach((m) => m(ms, t))
}
