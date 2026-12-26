import type { AwardKind } from '../../game/stille-post/awards'
import type { Kind } from '../../game/stille-post/game'

export const VERB: Record<Kind, string> = { write: 'wrote', draw: 'drew', describe: 'saw' }

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
const about = (n: number) => String(Math.max(1, Math.round(n)))

export const PRIZES: Record<AwardKind, { title: string; why: (n: number) => string }> = {
  horn: { title: 'The golden post horn', why: (n) => `${n} edelweiss. Nobody got more.` },
  lunch: { title: 'Long lunch break', why: (n) => `The postman stood in ${times(n)}.` },
  rubber: { title: 'Rubber champion', why: (n) => `Rubbed something out ${times(n)}.` },
  intact: { title: 'Registered mail', why: () => 'Your letter arrived almost in one piece.' },
  lost: { title: 'Lost in the post', why: (n) => (n ? 'Hardly a word of your letter made it.' : 'Not one word of your letter made it.') },
  rainbow: { title: 'Cabinet painter', why: (n) => `${about(n)} colours in one picture.` },
  inkpot: { title: 'Bottom of the ink pot', why: (n) => `Most ink of all: ${about(n)} strokes a picture.` },
  novel: { title: 'The novelist', why: (n) => `${about(n)} words a letter. The stamp was extra.` },
  express: { title: 'Express post', why: (n) => `Done in ${about(n)} seconds on average.` },
  thrifty: { title: 'Thrifty with ink', why: (n) => (Math.round(n) <= 1 ? 'Said it all in one stroke.' : `Said it all in ${about(n)} strokes.`) },
  snail: { title: 'Snail mail', why: (n) => `${about(n)} seconds each. Good things take time.` },
  telegram: { title: 'Telegram style', why: (n) => (Math.round(n) <= 1 ? 'One word will do. Stop.' : `${about(n)} words will do. Stop.`) },
  steady: { title: 'Pillar of the post', why: (n) => `${n} letters, every one delivered.` },
}

/** For whoever wasn't the most or least of anything: at a big table there are several of them. */
export const STEADY: { title: string; why: (n: number) => string }[] = [
  PRIZES.steady,
  { title: 'Keeper of the stamps', why: (n) => `Licked ${n} of them without a word.` },
  { title: 'Golden middle', why: () => 'Not the fastest, not the slowest, always there.' },
  { title: 'Friend of the letterbox', why: (n) => `It opened ${n} times and was glad every time.` },
  { title: 'Deputy postmaster', why: () => 'Could take over any day. Nobody has asked yet.' },
]
