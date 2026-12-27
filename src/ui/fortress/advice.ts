// What a beginner might do next. One short sentence at a time, or nothing.
import { t } from '../../lang'
import { HZ, UNITS } from '../../game/fortress/catalog'
import { ix, type Sim } from '../../game/fortress/sim'

export function advice(sim: Sim, own: number): string | null {
  const { s } = sim, p = s.lords[own], sec = s.t / HZ
  if (!p || p.out || s.over) return null
  const has = (k: Parameters<Sim['count']>[1]) => sim.count(own, k), folk = sim.folk(own), good = (g: Parameters<typeof ix>[0]) => p.goods[ix(g)], food = sim.food(own), drift = sim.reasons(own).reduce((a, [, n]) => a + n, 0)
  const soldiers = s.units.filter((u) => u.own === own && UNITS[u.k].from), hold = sim.run.mode === 'hold'
  if (!has('woodcutter')) return t('Wood first. Open the hammer, choose the woodcutter and put him next to the trees. Two are better.')
  if (!has('orchard') && !has('dairy')) return t('People want to eat. An orchard brings apples and needs nothing else.')
  if (has('woodcutter') < 2 && good('wood') >= 3) return t('One more woodcutter pays for itself quickly.')
  if (p.mood < 50) return t(p.tax > 1 ? 'People are leaving. Tap the face to see why, and lower the taxes.' : 'People are leaving. Tap the face to see why.')
  if (drift < 0 && p.mood < 60) return t('The mood is sinking. Below 50 people pack their bags. Tap the face to see the reasons.')
  if (food < folk * 0.5) return t('The larder is nearly empty. Build another orchard or a dairy.')
  if (!has('quarry')) return t(good('wood') >= 15 ? 'You need stone for walls. Put a quarry on the grey rock.' : 'Save 15 wood for a quarry on the grey rock.')
  if (folk >= sim.beds(own) - 1 && drift >= 0) return t('No beds left. Build a house and more people will come.')
  if (sim.holds(own, 'stock') > sim.room(own, 'stock') - 12) return t('The stockpile is nearly full. Build another one, or a market to sell things.')
  if (sec > 60 && p.tax < 2 && p.mood > 75) return t('Everybody is content. Tap the face and take a few taxes, or you’ll run out of gold.')
  if (!has('barracks')) return t('Barracks turn people without work into soldiers. You need them before the first visitors come.')
  if (!has('bowyer') && !has('spearmaker')) return t('Soldiers need weapons. A bowyer or a spear maker makes them out of wood.')
  if ((good('bows') >= 1 || good('spears') >= 1) && soldiers.length < 10 && sim.idle(own) > 0) return t('Weapons are waiting in the barracks. Tap the barracks and recruit somebody.')
  if (!has('gate') && good('stone') >= 8) return t('Start your wall with a gatehouse, then draw the wall from it. The keep, the food and the stockpile belong inside.')
  if (has('wall') + has('palisade') >= 6 && !soldiers.some((u) => u.l && u.k === 'bow') && soldiers.some((u) => u.k === 'bow')) return t('Archers belong on the wall: pick them, then tap the top of a wall or tower.')
  if (!has('tower') && good('stone') >= 14 && has('gate')) return t('From a tower archers shoot twice as far. Put one next to the gate.')
  if (folk > 18 && !has('hopfield')) return t('Beer makes people happy: hop garden, brewery, tavern. The gatehouse has a use for it as well.')
  if (!hold && sec > 420 && !has('yard')) return t('To visit the neighbours you need a siege yard: ladders for the walls, rams for the gate.')
  return null
}
