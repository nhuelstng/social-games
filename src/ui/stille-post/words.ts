import type { AwardKind } from '../../game/stille-post/awards'
import type { Kind } from '../../game/stille-post/game'
import { t } from '../../lang'

/** Above every page of a letter. */
export const DID: Record<Kind, string> = { write: '{name} wrote', draw: '{name} drew', describe: '{name} saw' }
export const I_DID: Record<Kind, string> = { write: '<b>You</b> wrote', draw: '<b>You</b> drew', describe: '<b>You</b> saw' }

/** What people wrote stays as it is; what the postman wrote comes in the language of this phone. */
export const said = (x: { text?: string; auto?: boolean }) => (x.auto && x.text ? t(x.text) : x.text)

const times = (n: number) => t(n === 1 ? 'once' : n === 2 ? 'twice' : '{n} times', { n })
const about = (n: number) => ({ n: Math.max(1, Math.round(n)) })

export const PRIZES: Record<AwardKind, { title: string; why: (n: number) => string }> = {
  horn: { title: 'The golden post horn', why: (n) => t('{n} edelweiss. Nobody got more.', { n }) },
  lunch: { title: 'Long lunch break', why: (n) => t('The postman stood in {times}.', { times: times(n) }) },
  rubber: { title: 'Rubber champion', why: (n) => t('Rubbed something out {times}.', { times: times(n) }) },
  intact: { title: 'Registered mail', why: () => t('Your letter arrived almost in one piece.') },
  lost: { title: 'Lost in the post', why: (n) => t(n ? 'Hardly a word of your letter made it.' : 'Not one word of your letter made it.') },
  rainbow: { title: 'Cabinet painter', why: (n) => t('{n} colours in one picture.', about(n)) },
  inkpot: { title: 'Bottom of the ink pot', why: (n) => t(about(n).n === 1 ? 'Most ink of all: {n} stroke a picture.' : 'Most ink of all: {n} strokes a picture.', about(n)) },
  novel: { title: 'The novelist', why: (n) => t('{n} words a letter. The stamp was extra.', about(n)) },
  express: { title: 'Express post', why: (n) => t(about(n).n === 1 ? 'Done in {n} second on average.' : 'Done in {n} seconds on average.', about(n)) },
  thrifty: { title: 'Thrifty with ink', why: (n) => t(Math.round(n) <= 1 ? 'Said it all in one stroke.' : 'Said it all in {n} strokes.', about(n)) },
  snail: { title: 'Snail mail', why: (n) => t('{n} seconds each. Good things take time.', about(n)) },
  telegram: { title: 'Telegram style', why: (n) => t(Math.round(n) <= 1 ? 'One word will do. Stop.' : '{n} words will do. Stop.', about(n)) },
  steady: { title: 'Pillar of the post', why: (n) => t('{n} letters, every one delivered.', { n }) },
}

/** For whoever wasn't the most or least of anything: at a big table there are several of them. */
export const STEADY: { title: string; why: (n: number) => string }[] = [
  PRIZES.steady,
  { title: 'Keeper of the stamps', why: (n) => t('Licked {n} of them without a word.', { n }) },
  { title: 'Golden middle', why: () => t('Not the fastest, not the slowest, always there.') },
  { title: 'Friend of the letterbox', why: (n) => t('It opened {n} times and was glad every time.', { n }) },
  { title: 'Deputy postmaster', why: () => t('Could take over any day. Nobody has asked yet.') },
]
