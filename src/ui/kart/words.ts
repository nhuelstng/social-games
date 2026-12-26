import type { ItemId } from '../../game/kart/catalog'

export const place = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
export const clock = (ms: number) => {
  const t = Math.max(0, ms)
  return `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}.${Math.floor(t / 100) % 10}`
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
