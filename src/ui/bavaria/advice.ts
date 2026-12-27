// What a beginner might do next. One short sentence at a time, or nothing.
import { t } from '../../lang'
import { ageCost, AGES, POWER_AGE, POWER_COST, POWERS, PEOPLES } from '../../game/bavaria/catalog'
import { HZ, isMade, type Sim } from '../../game/bavaria/sim'

export function advice(sim: Sim, slot: number, touch: boolean): string | null {
  const { s } = sim, p = s.players[slot]
  if (!p || p.out || s.over) return null
  const mine = s.units.filter((u) => u.own === slot), folk = mine.filter((u) => u.k === 'leit'), idle = folk.filter((u) => u.o === 'idle'), houses = s.buildings.filter((b) => b.own === slot)
  const has = (k: string) => houses.some((b) => b.k === k), hof = houses.find((b) => b.k === 'hof' && isMade(b)), { people } = sim.side(slot)
  if (idle.length >= 3 && s.t < 120 * HZ) return t(touch ? 'Tap a villager twice to pick them all, then tap the mushrooms.' : 'Double-click a villager to pick them all, then right-click the mushrooms.')
  if (!folk.some((u) => u.cr === 1 && u.o === 'work') && s.t < 240 * HZ && folk.length >= 4) return t('You need wood too: send a villager or two to the trees.')
  if (hof && !hof.queue.length && folk.length < 16 && p.res[0] >= 50 && sim.pop(slot) < sim.beds(slot)) return t(touch ? 'Tap your village square and raise more villagers. It should never stand idle.' : 'Click your village square and raise more villagers. It should never stand idle.')
  if (sim.beds(slot) - sim.pop(slot) <= 1 && sim.beds(slot) < 70 && !houses.some((b) => b.k === 'haus' && !isMade(b))) return t('No beds left. Pick a villager and build a farmhouse.')
  if (idle.length) return t(idle.length === 1 ? 'A villager has nothing to do. The button with the Z finds them.' : '{n} villagers have nothing to do. The button with the Z finds them.', { n: idle.length })
  if (folk.length >= 8 && !has('stadl')) return t('The way home is long? Build a barn right next to the trees or the salt.')
  if (folk.length >= 9 && !has('schiess')) return t('Time for a shooting club: it raises guards and crossbows.')
  if (folk.length >= 10 && !has('wirtshaus')) return t('Build a Wirtshaus and send villagers in. They tell stories, and stories become lore.')
  const next = p.age < AGES.length ? ageCost(people, p.age + 1) : null
  if (next && hof && next.every((c, i) => p.res[i] >= c) && !sim.queued(slot, 'age')) return t('You can afford the {age}. Start it at the village square.', { age: t(AGES[p.age].name) })
  if (folk.length >= 10 && !has('acker') && !sim.node(hof?.x ?? 0, hof?.y ?? 0, (k) => k === 1, 11)) return t('No mushrooms left nearby. Fields never run out: one villager each, close to the square.')
  if (p.age >= POWER_AGE && p.res[3] >= POWER_COST && s.t >= p.power && !p.power) return t('{power} is ready: the round button on the right.', { power: t(POWERS[PEOPLES[people].power].name) })
  if (p.age >= 2 && !has('schmiede')) return t('A smithy makes everybody who fights hit harder.')
  if (mine.length - folk.length >= 4 && !s.shrines.some((h) => h.own === slot)) return t('Send a few fighters to a wayside shrine on the map. Whoever holds it earns lore.')
  return null
}
