import { describe, expect, it } from 'vitest'
import { CONTROLS, confusable, ctlOf, isSet, phraseText } from './controls'

const byName = (name: string) => CONTROLS.find((c) => c.name === name)!

describe('the controls', () => {
  it('are many, and each has its own key', () => {
    expect(CONTROLS.length).toBeGreaterThanOrEqual(90)
    expect(new Set(CONTROLS.map((c) => c.key)).size).toBe(CONTROLS.length)
    for (const kind of ['button', 'switch', 'slider', 'dial', 'hold', 'tap', 'swipe', 'pull']) {
      expect(CONTROLS.filter((c) => c.kind === kind).length, kind).toBeGreaterThanOrEqual(8)
    }
  })

  it('can be found by ear: the order says the word on the plate', () => {
    for (const c of CONTROLS) {
      const longest = c.name.toLowerCase().split(/[ ]/).sort((a, b) => b.length - a.length)[0]
      const orders = isSet(c) ? c.steps.map((_, i) => phraseText(c, i)) : [phraseText(c, 0)]
      for (const o of orders) {
        // "yodelling" is also found when the order says "yodelling" inside another word
        expect(o.toLowerCase(), c.name).toContain(longest)
        expect(o.length, o).toBeLessThanOrEqual(42)
        expect(o).not.toContain('{}')
      }
      expect(new Set(orders).size, c.name).toBe(orders.length)
    }
  })

  it('fit on their plates', () => {
    for (const c of CONTROLS) {
      expect(c.name.length, c.name).toBeLessThanOrEqual(17)
      expect(c.cap.length, c.name).toBeLessThanOrEqual(11)
      expect(c.steps.length).toBeLessThanOrEqual(6)
      for (const x of c.steps) expect(x.length, `${c.name} ${x}`).toBeLessThanOrEqual(9)
      if (c.kind === 'tap') expect(c.times).toBeGreaterThanOrEqual(3)
      else expect(c.times).toBe(0)
    }
  })

  it('knows what sounds alike', () => {
    const pairs: [string, string][] = [
      ['Emergency Brezn', 'Pretzel twist'], ['Radi', 'Horseradish'], ['Barrel', 'Beer keg'], ['Dinner bell', 'Cowbells'],
      ['Moustache', 'Beard wax'], ['Knödel press', 'Dumpling bounce'], ['Opa', "Oma's hand"], ['Weather frog', 'Weather vane'],
    ]
    for (const [a, b] of pairs) expect(confusable(byName(a), byName(b)), `${a} / ${b}`).toBe(true)
    expect(confusable(byName('Dackel'), byName('Trout'))).toBe(false)
    expect(confusable(ctlOf('dackel'), ctlOf('fridge'))).toBe(false)
  })
})
