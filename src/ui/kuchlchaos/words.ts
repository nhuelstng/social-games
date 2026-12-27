// What the screens look up, and in which language: everything follows the phone, except
// what is shouted across the table. That is in the language of the kitchen.
import { createContext, useContext } from 'react'
import { num, t, tIn, type Lang } from '../../lang'
import type { AwardKey, Pace } from '../../game/kuchlchaos/types'

export const Tongue = createContext<Lang>('en')
/** For names of controls, their settings and the orders. */
export function useTongue() {
  const tongue = useContext(Tongue)
  return { tongue, sung: (text: string) => tIn(tongue, text) }
}

export const PACES: [Pace, string][] = [['gentle', 'Sunday lunch'], ['regular', 'Saturday night'], ['wiesn', 'Last hour at the Wiesn']]
export const paceName = (p: Pace) => t(PACES.find((x) => x[0] === p)![1])

export const FIRST: [string, string][] = [
  ['speech', 'Shout the order on your slip. Somebody else has the button.'],
  ['bell', 'Listen for the things on your panel. They want them now.'],
  ['handle', 'Hands off what nobody asked for. The guests notice.'],
]

const secs = (ms: number) => num(ms / 1000, 1)
export const AWARDS: Record<AwardKey, { title: string; pic: string; why: (n: number) => string }> = {
  hands: { title: 'Kitchen octopus', pic: 'handshake', why: (n) => t('{n} orders done with those hands', { n }) },
  voice: { title: 'Loudest voice in the valley', pic: 'horn', why: (n) => t('got {n} shouts through', { n }) },
  fast: { title: 'Quicker than the Dackel', pic: 'dackel', why: (n) => t('fastest order: {n} seconds', { n: secs(n) }) },
  close: { title: 'Nerves of butter', pic: 'butter', why: (n) => t('saved one with {n} seconds left', { n: secs(n) }) },
  own: { title: 'Talks to the stove', pic: 'pot', why: (n) => t('gave {n} orders to nobody else', { n }) },
  fumble: { title: 'Butterfingers of the evening', pic: 'fish', why: (n) => t('{n} things nobody had asked for', { n }) },
  wind: { title: 'Shouted into the wind', pic: 'cloud', why: (n) => t('{n} orders eaten by the Dackel', { n }) },
  tuba: { title: 'Tuba toucher', pic: 'tuba', why: (n) => t(n === 1 ? 'bumped into the band' : 'bumped into the band {n} times', { n }) },
  steady: { title: 'Calm as a cow', pic: 'cow', why: (n) => (n ? t(n === 1 ? 'only {n} wrong move' : 'only {n} wrong moves', { n }) : t('not one wrong move')) },
  ladle: { title: 'Held the ladle', pic: 'soup', why: () => t('and held it very well') },
}
