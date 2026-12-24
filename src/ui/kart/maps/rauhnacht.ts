// A night between the years: snow, torches, a bonfire, and the Perchten are out.
import * as THREE from 'three'
import { bake, canvasTex, clock, G, GLOW, L, M, S, smooth, sph, type Spot3 } from '../kit'
import { C } from '../models'
import { bandStand, bonfire, castle, church, folk, house, LIT, percht, snowman, spruce, torch } from '../props'
import { FENCE, type MapLook, type Site } from '../world'

const FURS = ['#3d3430', '#6b5a4a', '#a9a097']

export const rauhnacht: MapLook = {
  sky: [[0, '#0a1638'], [0.4, '#1c3568'], [0.62, '#48669c'], [0.7, '#7690bd']],
  fog: ['#6d87b5', 110, 640],
  light: { sky: '#a9c2ff', ground: '#8ea3c8', ambient: 1.75, sun: '#d9e6ff', power: 2.5, from: [-40, 58, 30] },
  land: { stripes: ['#dfe8f8', '#d3def2'], dry: '#c3d1ea', rock: '#8593ad' },
  hills: (x, z) => smooth(190, 290, Math.hypot(x, z)) * 44 + Math.sin(x * 0.03) * Math.cos(z * 0.033 + 2) * 7 - smooth(70, 15, Math.hypot(x - 58, z + 58)) * 4,
  lakes: [{ x: 58, z: -60, rx: 34, rz: 22, up: 0.9, color: '#8fb8dc' }],
  peaks: { top: '#dbe6fb', rock: '#6478a0', foot: '#3f5680', snowline: 0.34 },
  road: { base: '#d8dfec', rut: '138,152,182', pebbles: ['#c5cfe2', '#eef3fb', '#aebbd4'], verge: '#eaf1fd', kerb: ['#f6f9ff', '#a3202b'], rail: '#8a5a34' },
  frost: '#eef4ff',
  banner: { front: 'Rauhnacht', back: 'Guade Nacht!', bg: '#5b1420' },
  dust: '#f4f8ff',
  crosser: { build: () => bake(percht()), voice: 'wolpi', says: 'Never get in the way of a Percht' },

  decor(site) {
    const { rnd, many } = site
    const yaw = () => rnd() * 6
    heavens(site)
    // Torches light the way; closer together where the road bends.
    const { track } = site, torches: Spot3[] = []
    for (let s = 6, side = 1; s < track.len; side = -side) {
      const f = s / track.len, q = site.at(f, side * (FENCE + 1.1))
      torches.push(...site.row([[f, side * (FENCE + 1.1)]]))
      s += Math.abs(q.k) > 0.015 ? 11 : 17
    }
    site.scatter(torch(), torches, { shadow: false, snow: false })
    halos(site, torches.map(([x, y, z]) => [x, y + 0.3, z, 4.6]))

    // village
    const walls = [C.cream, S('#d9c3a0'), S('#cfd8e6')], lit = { pane: LIT, flowers: false }
    const HOUSES = [[0.93, 21, 9], [0.95, -21, 10], [0.975, 22, 11], [0.022, -21, 9], [0.045, 21, 10], [0.066, -21, 9], [0.4, 22, 9], [0.42, -21, 10], [0.62, -22, 9]]
    HOUSES.forEach(([f, lat, w], i) => site.place(house(w, w * 0.63, 9, walls[i % 3], lit), f, lat, (Math.sign(lat) * Math.PI) / 2, -0.2))
    site.place(church(), 0.085, 30, 2.2)
    const stand = bandStand(() => percht(FURS[1]))
    site.place(stand.o, 0.01, 17, -Math.PI / 2)
    site.tick(stand.play)
    // strings of lights over the road
    for (const f of [0.96, 0.985, 0.03, 0.055, 0.41]) {
      const g = G(), W = FENCE * 2 + 1.5
      for (let i = 1; i < 16; i++) M(g, sph(0.17, 6, 5), GLOW(['#ffd97a', '#ff8a5c', '#9fd0ff'][i % 3]), [(i / 16 - 0.5) * W, 8.4 - Math.sin((i / 16) * Math.PI) * 1.4, 0])
      for (const s of [-1, 1]) M(g, new THREE.CylinderGeometry(0.14, 0.18, 8.6, 7), C.dark, [(s * W) / 2, 4.2, 0])
      site.place(g, f, 0)
    }

    // the great fire on the hill, with everybody around it
    const fire = site.row([[0.74, 24]])[0], ring: Spot3[][] = [[], [], []]
    const blaze = bonfire()
    blaze.scale.setScalar(1.7)
    blaze.position.set(fire[0], fire[1], fire[2])
    site.put(blaze, false)
    halos(site, [[fire[0], fire[1] + 0.8, fire[2], 15]])
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2, x = fire[0] + Math.cos(a) * 6.5, z = fire[2] + Math.sin(a) * 6.5
      ring[i % 3].push([x, site.ground(x, z), z, 1, Math.atan2(fire[0] - x, fire[2] - z)])
    }
    FURS.forEach((fur, i) => site.scatter(percht(fur), ring[i], { hop: true, snow: false }))

    const keep = castle(LIT, L('#8b98a0')), q = site.at(0.86, 70)
    keep.position.set(q.x, site.ground(q.x, q.z) - 3, q.z)
    keep.rotation.y = 0.5
    site.put(keep)

    site.tunnel(0.17, 0.195, ['Kopf eiziagn!', 'Dachlawine', '#17417f'], C.dark, L('#5c3a24'))
    site.sign(0.11, 13.5, 'Pfiat eich!', 'Kemmts guad hoam')
    site.sign(0.27, 13.5, 'Eisschanze', 'Oabacht, glatt', '#17417f')
    site.sign(0.685, -13.5, 'Perchtenlauf', 'De schaugn ned', '#5b1420')
    site.sign(0.9, -13.5, 'Grüß Gott', 'Schneeketten waarn guad')
    site.crowd([folk(0), folk(1), folk(2), folk(3), percht(FURS[0]), percht(FURS[2])], [[0.955, 1.06, 10], [0.29, 0.33, 4], [0.4, 0.43, 3], [0.6, 0.64, 4]])

    // What grows, wherever there is room left.
    site.scatter(spruce(), site.beside(many(420), FENCE + 6, 95, (x, z) => Math.hypot(x, z) < 290 && Math.cos(x * 0.03 + 1) + Math.sin(z * 0.04) > -0.5).map((p): Spot3 => [...p, 1.1 + rnd() * 1.3, yaw()]))
    site.scatter(snowman(), site.beside(22, FENCE + 2, FENCE + 9).map((p): Spot3 => [...p, 0.9 + rnd() * 0.5, yaw()]))
  },
}

/** Pools of warm light on the snow; far cheaper than real lamps. */
function halos(site: Site, spots: [x: number, y: number, z: number, r: number][]) {
  const tex = canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,170,70,.85)')
    g.addColorStop(0.4, 'rgba(255,130,40,.32)')
    g.addColorStop(1, 'rgba(255,110,20,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
  })
  const g = G()
  M(g, new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), [0, 0, 0], [-Math.PI / 2, 0, 0])
  site.scatter(g, spots, { shadow: false })
}

/** Moon, stars and falling snow. The flakes live in a box around whichever camera is drawing. */
function heavens(site: Site) {
  const { rnd, many } = site
  const points = (n: number, at: () => [number, number, number]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n }, at).flat(), 3))
  const stars = new THREE.Points(
    points(420, () => {
      const a = rnd() * Math.PI * 2, up = 0.16 + rnd() * 0.84, r = Math.sqrt(1 - up * up)
      return [Math.cos(a) * r * 1000, up * 1000, Math.sin(a) * r * 1000]
    }),
    new THREE.PointsMaterial({ color: '#dfe9ff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }),
  )
  const moon = new THREE.Mesh(new THREE.CircleGeometry(46, 40), new THREE.MeshBasicMaterial({ color: '#fdf6dc', fog: false }))
  moon.position.set(-560, 390, 420)
  moon.lookAt(0, 0, 0)

  const BOX = 44
  const snow = new THREE.Points(
    points(many(900), () => [rnd() * BOX, rnd() * BOX, rnd() * BOX]),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock, px: { value: 1 } },
      vertexShader: `uniform float clock; uniform float px; varying float a;
        void main() {
          vec3 fall = vec3(sin(clock * .7 + position.y) * 1.2 + clock * 1.6, -clock * 4.2, cos(clock * .5 + position.x));
          vec3 p = mod(position + fall - cameraPosition, ${BOX}.) - ${BOX / 2}.;
          vec4 v = viewMatrix * vec4(p + cameraPosition, 1.);
          a = smoothstep(${BOX / 2}., 9., length(p)) * smoothstep(1.5, 4., -v.z);
          gl_Position = projectionMatrix * v;
          gl_PointSize = px * .11 / max(1., -v.z);
        }`,
      fragmentShader: `varying float a;
        void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1., 1., 1., a * .85); }`,
    }),
  )
  snow.onBeforeRender = (r, _s, cam) => {
    const v = r.getCurrentViewport(new THREE.Vector4())
    ;(snow.material as THREE.ShaderMaterial).uniforms.px.value = v.w * (cam as THREE.PerspectiveCamera).projectionMatrix.elements[5] * 0.5
  }
  for (const o of [stars, moon, snow]) {
    o.frustumCulled = false
    site.root.add(o)
  }
}
