// What the council can decide. The drawer holds 6 white-blue and 11 Prussian
// drafts, so honest councils pass Prussian decrees too. That is the whole trouble.
export type Side = 'local' | 'prussian'

export const LOCAL = [
  'A Maß is one litre. Foam does not count.',
  'The beer garden closes when the last one has gone home by himself.',
  'Whoever says Tschüss buys a round.',
  'Cows have right of way. Indoors as well.',
  'Monday is a holiday, because Sunday was so tiring.',
  'After two hours a meeting is a Stammtisch.',
] as const

export const PRUSSIAN = [
  'Beer is served in 0.2 litre glasses. With a coaster.',
  'Meetings begin on the minute. Latecomers write a letter.',
  'Weißwurst is eaten with a knife, a fork and ketchup.',
  'Lederhosen get a crease. Daily.',
  'The greeting is Moin. Grüß Gott requires a permit.',
  'Quiet hours from ten to six and from twelve to three.',
  'Cows walk in step, in rows of two.',
  'The pretzel is straightened. It stacks better.',
  'Benches are reserved with a towel, from 6 a.m.',
  'Yodelling only on written application, in triplicate.',
  'The dumpling is standardised at 62 millimetres.',
] as const

/** Drafts are numbered through: 0 to 5 are white-blue, the rest Prussian. */
export const DRAFTS: readonly number[] = Array.from({ length: LOCAL.length + PRUSSIAN.length }, (_, i) => i)
export const sideOf = (d: number): Side => (d < LOCAL.length ? 'local' : 'prussian')
export const textOf = (d: number): string => [...LOCAL, ...PRUSSIAN][d] ?? ''
