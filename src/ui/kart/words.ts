import { lang, t } from '../../lang'
import type { ItemId } from '../../game/kart/catalog'

/** What stands small behind the number. */
export const ending = (n: number) => t(n === 1 ? 'st##place' : n === 2 ? 'nd##place' : n === 3 ? 'rd##place' : 'th##place')
export const place = (n: number) => n + ending(n)
export const clock = (ms: number) => {
  const x = Math.max(0, ms)
  return `${Math.floor(x / 60000)}:${String(Math.floor(x / 1000) % 60).padStart(2, '0')}${lang === 'en' ? '.' : ','}${Math.floor(x / 100) % 10}`
}
/** "Xaver’s ‹Knödel› hit you" */
export const HIT_BY: Record<ItemId, string> = {
  knoedel: 'Knödel',
  wurst: 'Weißwurscht',
  brezn: 'Brezn',
  glocke: 'cow bell',
  schmalz: 'lard',
  foehn: 'Föhn',
  edelweiss: 'Edelweiß',
  mass: 'Maß',
  blasmusi: 'brass band',
  schnupf: 'snuff',
  filzl: 'Bierfilzl',
  hendl: 'Gockl',
  dackel: 'dachshund',
  senf: 'mustard',
  hakl: 'finger',
  goassl: 'whip',
}
