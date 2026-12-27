import type { Award, Glass } from '../../game/hock/game'
import type { Kind } from '../../game/hock/cards'

export const GLASS: Record<Glass, string> = { helles: 'Helles', weissbier: 'Weißbier', radler: 'Radler', wein: 'Wine', spezi: 'Spezi', wasser: 'Water' }

/** Name of the card, what to do, and its colour. */
export const KIND: Record<Kind, { name: string; how: string; color: string }> = {
  wer: { name: 'Wer von uns?', how: 'Who of us … Point at somebody. Most fingers: two sips.', color: '#a5341d' },
  nia: { name: 'I hob no nia', how: 'I have never … Whoever has, drinks. If it’s only one, they tell, and the others drink.', color: '#1f5c94' },
  oder: { name: 'Entweder oder', how: 'This or that. The smaller side drinks.', color: '#8a5209' },
  kennst: { name: 'Kennst mi?', how: 'Do you know me? Whoever guesses wrong, drinks.', color: '#7b3575' },
  zahl: { name: 'Ganz ehrlich', how: 'Honestly now. Your yes or no stays a secret, for good. Only the number is shown. Worst guess drinks.', color: '#0f6464' },
  schwindel: { name: 'Wahr oder gschwindelt', how: 'True or made up? Whoever gets it wrong, drinks.', color: '#4c3fa0' },
  schnell: { name: 'Prost!', how: 'Wait for it. Too early or slowest: one sip.', color: '#a5341d' },
  paar: { name: 'Zwoa Spezln', how: 'Two of you find something in common that nobody else here shares.', color: '#2f6b46' },
  regel: { name: 'Da Wirt sagt’s', how: 'A house rule. It holds until the next one comes.', color: '#5d3a1e' },
  wasser: { name: 'A Glasl Wasser', how: 'Everybody has a glass of water. No strokes for this one.', color: '#1f6b87' },
}

const s = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
export const sips = (n: number) => (n === 1 ? 'one sip' : n === 2 ? 'two sips' : `${n} sips`)

export const AWARD: Record<Award['id'], { title: string; two?: boolean; why: (n: number) => string }> = {
  alike: { title: 'Spezln for life', why: (n) => `gave the same answer ${n}% of the time` },
  apart: { title: 'Fire and water', why: (n) => (n ? `agreed only ${n}% of the time. Sit them together.` : 'did not agree once. Sit them together.') },
  knows: { title: 'Sees through everybody', why: (n) => `was right about the others ${s(n, 'time')}` },
  liar: { title: 'Honest face, big stories', why: (n) => `fooled ${n === 1 ? 'one person' : `${n} people`}` },
  talk: { title: 'Talk of the table', why: (n) => `had ${s(n, 'finger')} pointed their way` },
  fast: { title: 'Quickest Prost', why: (n) => `lifted the glass after ${(n / 1000).toFixed(2)} s` },
  dry: { title: 'Got off lightly', why: (n) => (n ? `only ${s(n, 'stroke')} on the Fuizl` : 'not one stroke on the Fuizl') },
}

/** "Anna, Ben and Cem" */
export const list = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? 'nobody') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
