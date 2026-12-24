// A night between the years: snow, torches, a bonfire, and the Perchten are out.
import { blots, snowball } from '../grounds'
import { bake, L, S, smooth, type Spot3 } from '../kit'
import { C } from '../models'
import { bandStand, bonfire, castle, church, folk, house, LIT, percht, snowman, spruce, torch } from '../props'
import { halos, lights, moon, snowfall, stars } from '../sky'
import { FENCE, type MapLook } from '../world'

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
  soft: { paint: blots('#f6f9ff', ['#ffffff', '#cddaf2', '#dfe9fb', '#bccbe8'], 70, 0.09), dust: '#ffffff' },
  wild: blots('#e3ecfb', ['#f8fbff', '#cfdcf2', '#d9e4f7'], 60, 0.13),
  pit: { wall: '#7688ad', water: '#2f5a8c', says: 'Into the dark!', splash: ['#ffffff', '#a9cfee'] },
  hole: { inside: '#123a66', rim: '#e9f3ff' },
  roller: { build: () => snowball(1.6), says: 'Flattened by a snowball' },
  dust: '#f4f8ff',
  crosser: { build: () => bake(percht()), voice: 'wolpi', says: 'Never get in the way of a Percht' },

  decor(site) {
    site.sign(0.388, 13.5, 'Dachlawine', 'Kemma aa grollt', '#17417f')
    site.sign(0.726, -13.5, 'Abgrund', 'Do hint is nix mehr', '#a3202b')
    site.sign(0.334, -13.5, 'Eisbaden', 'Freiwillig oder ned', '#17417f')
    site.sign(0.455, -13.5, 'Tiafschnee', 'Kürzer, aber zaach', '#5b1420')
    const { rnd, many } = site
    const yaw = () => rnd() * 6
    stars(site)
    moon(site)
    snowfall(site)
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
    for (const f of [0.96, 0.985, 0.03, 0.055, 0.41]) site.place(lights(FENCE * 2 + 1.5), f, 0)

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
    site.sign(0.505, 13.5, 'Gfrorner Weiher', 'Lenka huift da nix', '#17417f')
    site.sign(0.685, -13.5, 'Perchtenlauf', 'De schaugn ned', '#5b1420')
    site.sign(0.9, -13.5, 'Grüß Gott', 'Schneeketten waarn guad')
    site.crowd([folk(0), folk(1), folk(2), folk(3), percht(FURS[0]), percht(FURS[2])], [[0.955, 1.06, 10], [0.29, 0.33, 4], [0.4, 0.43, 3], [0.6, 0.64, 4]])

    // What grows, wherever there is room left.
    site.scatter(spruce(), site.beside(many(420), FENCE + 6, 95, (x, z) => Math.hypot(x, z) < 290 && Math.cos(x * 0.03 + 1) + Math.sin(z * 0.04) > -0.5).map((p): Spot3 => [...p, 1.1 + rnd() * 1.3, yaw()]))
    site.scatter(snowman(), site.beside(22, FENCE + 2, FENCE + 9).map((p): Spot3 => [...p, 0.9 + rnd() * 0.5, yaw()]))
  },
}
