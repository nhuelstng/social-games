import { describe, expect, it } from 'vitest'
import { MAPS, villageOf } from './maps'
import { carry, DT, newPole, standAt } from './move'
import { canStand, footpath, Guide, routesOf } from './route'
import { GRIPS, HALF, RING } from './village'

describe.each(MAPS.map((m) => ({ id: m.id, name: m.name })))('$name', ({ id }) => {
  const v = villageOf(id), d = v.def, routes = routesOf(v)

  it('has everything where people can get to it', () => {
    const places = [...d.exits, ...[...d.lamps, ...d.cans, ...d.geese].map(([x, y]) => ({ x, y })), ...d.bushes.map(([x, y, w, h]) => ({ x: x + w / 2, y: y + h / 2 }))]
    for (const p of places) {
      const way = footpath(v, d.home, p, false), end = way?.at(-1)
      expect(way, `no way to ${JSON.stringify(p)}`).not.toBeNull()
      expect(Math.hypot(end!.x - p.x, end!.y - p.y), `can't get close to ${JSON.stringify(p)}`).toBeLessThan(1.3)
    }
    for (const g of GRIPS.keys()) expect(canStand(v, standAt(d.home, g)), `grip ${g} at home`).toBe(true)
  })
  it('lets watchmen get around the chalk ring', () => {
    let free = 0
    for (let i = 0; i < 24; i++) free += +canStand(v, { x: d.home.x + Math.cos((i * Math.PI) / 12) * (RING + 0.6), y: d.home.y + Math.sin((i * Math.PI) / 12) * (RING + 0.6) })
    expect(free).toBeGreaterThan(15)
  })
  it('has at least three ways out that eight metres of pole fit through', () => {
    const open = d.exits.map((e, i) => [e.name, Math.round(routes.left(i, d.home))] as const)
    console.log(d.name, open.join(' | '))
    expect(open.filter(([, m]) => m < 60).length).toBeGreaterThanOrEqual(3)
  })
  it('and three carriers who know the way really get it out there', () => {
    for (const [i, e] of d.exits.entries()) {
      if (routes.left(i, d.home) > 60) continue
      const p = newPole(d.home), guide = new Guide(routes)
      let t = 0
      for (; t < 60 && v.inside(p.x, p.y); t += DT) {
        const to = guide.aim(i, p, DT)!
        carry(p, [0, 1, 3].map((grip) => {
          const a = standAt(p, grip), b = standAt(to, grip), x = b.x - a.x, y = b.y - a.y, l = Math.max(0.5, Math.hypot(x, y))
          return { grip, x: x / l, y: y / l }
        }), v)
      }
      expect(t, `${e.name}, stuck at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`).toBeLessThan(35)
    }
  })
  it('keeps the pole out of the walls, however wildly it is pushed', () => {
    const p = newPole(d.home)
    let seed = 5
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    let push = [0, 1, 2, 3].map((grip) => ({ grip, x: rnd(), y: rnd() })), deep = 0
    for (let i = 0; i < 60 * 90; i++) {
      if (i % 50 === 0) push = push.map(({ grip }) => ({ grip, x: rnd(), y: rnd() }))
      carry(p, push, v)
      if (!v.inside(p.x, p.y)) Object.assign(p, newPole(d.home))
      for (let o = -HALF; o <= HALF; o++) deep = Math.max(deep, v.push(p.x + Math.cos(p.a) * o, p.y + Math.sin(p.a) * o, 0.05, false)?.d ?? 0)
    }
    expect(deep).toBeLessThan(0.15)
  })
})
