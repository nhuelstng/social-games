import { describe, expect, it } from 'vitest'
import bar from '../../lang/bar/kuchlchaos.json'
import de from '../../lang/de/kuchlchaos.json'
import { capText, CONTROLS, confusable, type Ctl, ctlOf, isSet, phraseText, stepText } from './controls'
import { INSPECTIONS } from './game'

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

// What is shouted is in one language for the whole kitchen, and has to work as well there.
describe.each([['German', de], ['Bavarian', bar]] as [string, Record<string, string>][])('the controls in %s', (_, book) => {
  const tr = (text: string) => (/^\d/.test(text) ? text : (book[text] ?? `MISSING ${text}`))
  const orders = (c: Ctl) => (isSet(c) ? c.steps : ['']).map((_, i) => phraseText(c, i, tr))
  const split = (s: string) => s.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean)

  it('have an order for every position that says the word on the plate', () => {
    for (const c of CONTROLS) {
      const longest = split(tr(c.name)).sort((a, b) => b.length - a.length)[0]
      for (const o of orders(c)) {
        expect(o.toLowerCase(), c.name).toContain(longest)
        expect(o, c.name).toMatch(/^\p{Lu}.*!$/u)
        expect(o.length, o).toBeLessThanOrEqual(42)
        expect(o).not.toMatch(/MISSING|[{}#]/)
      }
      expect(new Set(orders(c)).size, c.name).toBe(orders(c).length)
      // The wanted number, or the word at that position of the dial, is in the order as it stands there.
      if (typeof c.say === 'string') c.steps.forEach((_, i) => expect(orders(c)[i]).toContain(tr(stepText(c, i))))
    }
  })

  it('fit on their plates, and no two positions read the same', () => {
    for (const c of CONTROLS) {
      expect(tr(c.name).length, tr(c.name)).toBeLessThanOrEqual(17)
      if (c.cap) expect(tr(capText(c)).length, tr(capText(c))).toBeLessThanOrEqual(11)
      const steps = c.steps.map((_, i) => tr(stepText(c, i)))
      for (const x of steps) expect(x.length, `${c.name} ${x}`).toBeLessThanOrEqual(9)
      expect(new Set(steps).size, c.name).toBe(steps.length)
    }
    for (const x of INSPECTIONS) expect(new Set(x.steps.map((_, i) => tr(stepText(x, i)))).size).toBe(x.steps.length)
    expect(new Set(CONTROLS.map((c) => tr(c.name))).size).toBe(CONTROLS.length)
  })

  it('are never mixed up by ear when they share a shift', () => {
    // Words are put together, so somebody else's order may not begin or end with this name either.
    const alike = (name: string, y: string) => name === y || (name.length >= 4 && (y.startsWith(name) || y.endsWith(name)))
    const said = (c: Ctl) => split(orders(c).join(' ')).filter((w) => w.length >= 3)
    const clash: string[] = []
    for (const a of CONTROLS)
      for (const b of CONTROLS) {
        if (a === b || confusable(a, b)) continue
        const name = split(tr(a.name)).filter((w) => w.length >= 3)
        for (const x of name) if (said(b).some((y) => alike(x, y))) clash.push(`${tr(a.name)} / ${tr(b.name)}: ${x}`)
      }
    expect(clash).toEqual([])
  })
})
