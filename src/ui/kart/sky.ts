// Lights and weather a map can switch on in its `decor`.
import * as THREE from 'three'
import { canvasTex, clock, cyl, G, GLOW, M, sph, type V } from './kit'
import { C } from './models'
import type { Site } from './world'

/** Pools of warm light on the ground; far cheaper than real lamps. */
export function halos(site: Site, spots: [x: number, y: number, z: number, r: number][]) {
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

/** Bulbs on a line across the road, `width` metres wide. */
export function lights(width: number, colors = ['#ffd97a', '#ff8a5c', '#9fd0ff']) {
  const g = G()
  for (let i = 1; i < 16; i++) M(g, sph(0.17, 6, 5), GLOW(colors[i % colors.length]), [(i / 16 - 0.5) * width, 8.4 - Math.sin((i / 16) * Math.PI) * 1.4, 0])
  for (const s of [-1, 1]) M(g, cyl(0.14, 0.18, 8.6, 7), C.dark, [(s * width) / 2, 4.2, 0])
  return g
}

const points = (n: number, at: () => V) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n }, at).flat(), 3))
const always = (site: Site, o: THREE.Object3D) => {
  o.frustumCulled = false
  site.root.add(o)
}

export function stars(site: Site, lowest = 0.16) {
  const { rnd } = site
  const stars = new THREE.Points(
    points(420, () => {
      const a = rnd() * Math.PI * 2, up = lowest + rnd() * (1 - lowest), r = Math.sqrt(1 - up * up)
      return [Math.cos(a) * r * 1000, up * 1000, Math.sin(a) * r * 1000]
    }),
    new THREE.PointsMaterial({ color: '#dfe9ff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }),
  )
  always(site, stars)
}
export function moon(site: Site) {
  const moon = new THREE.Mesh(new THREE.CircleGeometry(46, 40), new THREE.MeshBasicMaterial({ color: '#fdf6dc', fog: false }))
  moon.position.set(-560, 390, 420)
  moon.lookAt(0, 0, 0)

  always(site, moon)
}
/** Falling snow. The flakes live in a box around whichever camera is drawing. */
export function snowfall(site: Site, flakes = 900) {
  const { rnd, many } = site
  const BOX = 44
  const snow = new THREE.Points(
    points(many(flakes), () => [rnd() * BOX, rnd() * BOX, rnd() * BOX]),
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
  always(site, snow)
}
