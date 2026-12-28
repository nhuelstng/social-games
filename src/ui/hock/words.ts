import type { Award, Glass, HockView } from '../../game/hock/game'
import type { Kind } from '../../game/hock/cards'
import { listOf, num, t } from '../../lang'
import { nameOf } from '../party/kit'

export const GLASS: Record<Glass, string> = { spezi: 'Spezi', schorle: 'Apple spritzer', limo: 'Lemonade', eistee: 'Iced tea', kakao: 'Cocoa', wasser: 'Water' }

/** Name of the card, what to do, and its colour. */
export const KIND: Record<Kind, { name: string; how: string; color: string }> = {
  wer: { name: 'Wer von uns?', how: 'Who of us … Point at somebody. Most fingers: two strokes.', color: '#a5341d' },
  nia: { name: 'I hob no nia', how: 'I have never … Whoever has gets a stroke. If it’s only one, they tell, and the others get it.', color: '#1f5c94' },
  oder: { name: 'Entweder oder', how: 'This or that. The smaller side gets a stroke.', color: '#8a5209' },
  kennst: { name: 'Kennst mi?', how: 'Do you know me? Whoever guesses wrong gets a stroke.', color: '#7b3575' },
  zahl: { name: 'Ganz ehrlich', how: 'Honestly now. Your yes or no stays a secret, for good. Only the number is shown. Worst guess: one stroke.', color: '#0f6464' },
  schwindel: { name: 'Wahr oder gschwindelt', how: 'True or made up? Whoever gets it wrong gets a stroke.', color: '#4c3fa0' },
  schnell: { name: 'Prost!', how: 'Wait for it. Too early or slowest: one stroke.', color: '#a5341d' },
  paar: { name: 'Zwoa Spezln', how: 'Two of you find something in common that nobody else here shares.', color: '#2f6b46' },
  regel: { name: 'Da Wirt sagt’s', how: 'A house rule. It holds until the next one comes.', color: '#5d3a1e' },
  wasser: { name: 'A Glasl Wasser', how: 'Everybody has a glass of water. No strokes for this one.', color: '#1f6b87' },
}

export const AWARD: Record<Award['id'], { title: string; two?: boolean; why: (n: number) => string }> = {
  alike: { title: 'Spezln for life', why: (n) => t('gave the same answer {n}% of the time', { n }) },
  apart: { title: 'Fire and water', why: (n) => t(n ? 'agreed only {n}% of the time. Sit them together.' : 'did not agree once. Sit them together.', { n }) },
  knows: { title: 'Sees through everybody', why: (n) => t(n === 1 ? 'was right about the others {n} time' : 'was right about the others {n} times', { n }) },
  liar: { title: 'Honest face, big stories', why: (n) => t(n === 1 ? 'fooled one person' : 'fooled {n} people', { n }) },
  talk: { title: 'Talk of the table', why: (n) => t(n === 1 ? 'had {n} finger pointed their way' : 'had {n} fingers pointed their way', { n }) },
  fast: { title: 'Quickest Prost', why: (n) => t('lifted the glass after {n} s', { n: num(n / 1000, 2) }) },
  dry: { title: 'Got off lightly', why: (n) => t(!n ? 'not one stroke on the Fuizl' : n === 1 ? 'only {n} stroke on the Fuizl' : 'only {n} strokes on the Fuizl', { n }) },
}

/** "Anna, Ben and you", or with `first` for the beginning of a line "You, Anna and Ben". */
export const names = (view: HockView, ids: readonly string[], first = false) =>
  listOf(ids.map((id, i) => (id !== view.me ? nameOf(view, id) : first && !i ? t('You') : t('you'))), t('nobody'))
