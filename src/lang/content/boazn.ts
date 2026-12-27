import { GEARS, LURE, OCCASION, SHOP, TRICK, wanted } from '../../game/boazn/day'
import { DAYS, TOLD } from '../../game/boazn/game'
import { REGULARS, short, STRANGERS, within } from '../../game/boazn/people'
import { GOODS } from '../../game/boazn/types'
import { TABS, WINDOW } from '../../ui/boazn/art'

const people = [...REGULARS, ...STRANGERS]
export const texts: string[] = [
  ...people.flatMap((p) => [p.name, within(p.name), short(p.id), p.quirk, ...p.lines.flatMap((l) => [l.say, l.right, l.wrong])]),
  ...GOODS.flatMap((g) => [SHOP[g].name, SHOP[g].pack, wanted(g)]),
  ...[GEARS, LURE, TRICK, OCCASION].flatMap((x) => Object.values(x).flatMap((c) => [c.name, c.what])),
  ...DAYS, ...Object.values(TOLD), ...WINDOW, ...TABS.map((x) => x[1]),
  // Notes from the night.
  'Taxi for {name}: −{n} €', 'Zenz takes {name} home', '{name} has had enough and leaves', '{name}: +{n} €', '{name}: +{n} € (old Deckel {old} €)',
  'Police! Fine: {n} €', '{a} and {b} are getting up!', 'Luggi sings!', 'No stool for {name}', '{name} is tired of waiting', '{name} has fallen asleep',
  'A brawl! Broken glass: −{n} €', 'Gerda gives you a look', '“Enough. Sit down.” They sit down.', '“You stay out of this!”',
  'Two Obstler on the house. Friends for life.', '{name} is out, and the bill never got paid.', '“Water? … Maybe you’re right.”', '“Do I look like a flower?”',
  '“Well. If it’s warm.”', '“That’s not what I said, but fine.”', '{name} knows something about tomorrow', '“You understand me.”', '“Hmpf.”',
  '{n} € on the Deckel', '{name} pays {n} €, coin by coin', 'A round on {name}!',
]
