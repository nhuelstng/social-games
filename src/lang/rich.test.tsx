import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { fill, listOf, t } from './index'
import { rich } from './rich'

const html = (x: React.ReactNode) => renderToStaticMarkup(<>{x}</>)
it('fills blanks and leaves unknown ones alone', () => {
  expect(fill('{a} and {b}, {c}', { a: 1, b: '{a}' })).toBe('1 and {a}, {c}')
  expect(t('Play##button')).toBe('Play')
  expect(listOf(['Anna', 'Ben', 'Cem'])).toBe('Anna, Ben and Cem')
  expect(listOf(['Anna'])).toBe('Anna')
})
it('puts pieces and tags into a text', () => {
  expect(html(rich('<b>Farm</b> {cost}: a <red>very <i>good</i></red> one.', { cost: <u>3</u>, red: (x) => <s>{x}</s> }))).toBe('<b>Farm</b> <u>3</u>: a <s>very <i>good</i></s> one.')
  expect(html(rich('<b>Two:</b> {a} and {b}', { a: 'Anna', b: 'Ben' }))).toBe('<b>Two:</b> Anna and Ben')
})
it('never makes a player’s name into a tag', () => {
  expect(html(rich('Hello {name}', { name: '<b>x</b> {name}' }))).toBe('Hello &lt;b&gt;x&lt;/b&gt; {name}')
})
