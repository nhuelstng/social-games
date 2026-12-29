// Finsterau, snowed in: metres from the top left corner. Uses the village
// geometry of Maibaumdiebe (walls, line of sight), not its places.
import { Village } from '../maibaum/village'
import type { VillageDef } from '../maibaum/maps'

const DEF: VillageDef = {
  id: 'finsterau', name: 'Finsterau', about: '', level: 'medium', w: 44, h: 40,
  // The last number is the kind of house: 0 farmhouse, 1 inn, 2 chapel, 3 barn.
  houses: [
    [8, 7, 6, 4.5, 0], [18.5, 6, 5, 6, 2], [28.5, 7.5, 7.5, 4.5, 1],
    [6.5, 16.5, 4.5, 6, 3], [15.5, 16.5, 4, 3.5, 0], [33, 17, 5, 5, 0],
    [8, 28, 7, 5, 1], [20, 27.5, 4, 5.5, 3], [29, 28, 6.5, 5, 0],
  ],
  low: [[13, 24.5, 4, 0.4], [26.5, 14, 0.4, 3.5], [27, 23.5, 4, 0.4], [15.5, 12.5, 0.4, 2.5]],
  water: [], bridges: [],
  // Snow-covered hazel, to hide in.
  bushes: [[5, 12.3, 2.4, 1.8], [25.3, 8.5, 1.8, 2.2], [12.3, 21.8, 2, 1.7], [36.2, 24.4, 2.4, 2], [16.3, 33, 2, 2], [26, 33.2, 1.8, 1.8]],
  trees: [[16, 8.5], [38.3, 13.5], [30.7, 15.5], [5.4, 25.8], [18, 23.6], [26.4, 30], [37.6, 31], [5.6, 34.6]],
  // The well on the green.
  fountains: [[24.5, 19.5]],
  lamps: [], geese: [], dogs: [], cans: [], lines: [],
  home: { x: 24.5, y: 19.5, a: 0 }, exits: [],
}
export const village = new Village(DEF)
/** Bowls of embers. While one burns, no Percht can touch whoever stands beside it. */
export const FIRES: readonly (readonly [number, number])[] = [[12.2, 14], [31.5, 13.8], [21.5, 23.2], [6.3, 24.4], [36.6, 27], [17.6, 30.3]]
/** Everybody starts around the well. */
export const startAt = (slot: number, of: number) => {
  const a = (slot / of) * Math.PI * 2
  return { x: DEF.home.x + Math.cos(a) * 3.1, y: DEF.home.y + Math.sin(a) * 3.1, dir: Math.atan2(-Math.sin(a), -Math.cos(a)) }
}
