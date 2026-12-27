import { t } from '../../lang'
import type { Verb } from '../../game/wiesn/act'
import type { World } from '../../game/wiesn/types'

/** What it says on the button. */
export const SAY: Record<Verb, string> = {
  fill: 'Pour', brezn: 'Take Brezn', hendl: 'Take Hendl', radi: 'Slice Radi', hammer: 'Tap it!', mop: 'Mop up', scrape: 'Scrape off',
  keg: 'Take barrel', stow: 'Put back', mount: 'Set barrel', skewer: 'Roast Hendl', wash: 'Wash glasses', put: 'Put down', take: 'Pick up',
  serve: 'Serve', clear: 'Clear glasses', grab: 'Grab him', letgo: 'Let go',
}
/** One line for whoever doesn't know what to do now. `new` = has hardly served anybody yet. */
export function hintFor(w: World, slot: number, fresh: boolean): string | null {
  const me = w.waiters.find((p) => p.slot === slot)
  if (!me) return null
  if (me.drag) return t('Drag him to the red mat at the exit')
  if (me.load.keg) return t('Set the barrel on the empty tap')
  if (w.taps.some((t) => t.fresh)) return t('A new barrel is on. Hold the button to hammer the tap in')
  if (w.taps.some((t) => t.level <= 0)) return t('A tap is dry. Fetch a barrel from the pile')
  if (w.clean < 4) return t('Hardly any clean glasses left. Take empties to the sink')
  if (!fresh) return null
  const { beer, hendl, radi, brezn, empty } = me.load
  if (empty) return t('Take the empties to the sink')
  if (beer + hendl + radi + brezn) return w.tables.some((t) => t.phase === 'order' && ((t.want.beer && beer) || (t.want.hendl && hendl) || (t.want.radi && radi) || (t.want.brezn && brezn))) ? t('Carry it to a table that asked for it. Mind the drunks!') : t('Nobody wants that right now. Put it on a counter')
  if (w.tables.some((t) => t.tip)) return t('There is a tip on a table. Walk past to collect it')
  if (w.tables.some((t) => t.phase === 'order')) return t('Tables show what they want. Hold the button at the tap to pour')
  return t('First guests are sitting down. Get a Hendl on the spit')
}
