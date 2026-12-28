// Everything a cook can press, pull or turn, and what is shouted across the
// kitchen for it. Adding one = one line here; `controls.test.ts` checks that it
// can be found by ear. Rules of thumb: the order says the word on the plate, the
// word is easy to shout for people who don't speak German, and `pic` is one of
// the drawings in ui/kuchlchaos/pics.tsx.

export type Kind = 'button' | 'switch' | 'slider' | 'dial' | 'hold' | 'tap' | 'swipe' | 'pull'

export interface Ctl {
  key: string
  kind: Kind
  /** On the plate. */
  name: string
  pic: string
  /** What the slip says; `{}` is the wanted setting. A switch has one per side instead. */
  say: string | [string, string]
  /** The verb on the thing itself (button, hold, tap, swipe, pull). */
  cap: string
  /** Settings, lowest first (switch, slider, dial). Empty: it only gets pressed. */
  steps: string[]
  /** Taps needed. */
  times: number
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-zäöüß]+/g, '-')
const make = (kind: Kind, name: string, pic: string, say: Ctl['say'], more: Partial<Ctl> = {}): Ctl => ({
  key: slug(name), kind, name, pic, say, cap: '', steps: [], times: 0, ...more,
})
const push = (kind: Kind) => (name: string, pic: string, cap: string, say: string) => make(kind, name, pic, say, { cap })
const button = push('button')
const hold = push('hold')
const swipe = push('swipe')
const pull = push('pull')
const tap = (name: string, pic: string, cap: string, times: number, say: string) => make('tap', name, pic, say, { cap, times })
const flip = (name: string, pic: string, off: [string, string], on: [string, string]) =>
  make('switch', name, pic, [off[1], on[1]], { steps: [off[0], on[0]] })
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))
const slider = (name: string, pic: string, from: number, to: number, say: string) => make('slider', name, pic, say, { steps: range(from, to) })
const dial = (name: string, pic: string, steps: string[], say: string) => make('dial', name, pic, say, { steps })

export const CONTROLS: Ctl[] = [
  button('Dackel', 'dackel', 'Release', 'Release the Dackel!'),
  button('Opa', 'opa', 'Wake', 'Wake the Opa!'),
  button('Knödel press', 'knodel', 'Squash', 'Fire up the Knödel press!'),
  button('Mustard cannon', 'mustard', 'Fire', 'Fire the mustard cannon!'),
  button('Alphorn', 'horn', 'Blow', 'Blow the alphorn!'),
  button('Goat', 'goat', 'Say sorry', 'Apologise to the goat!'),
  button('Emergency Brezn', 'brezn', 'Break out', 'Break out the emergency Brezn!'),
  button('Lost husband', 'opa', 'Announce', 'Announce the lost husband!'),
  button('Mayor', 'chain', 'Flatter', 'Flatter the mayor!'),
  button('Strudel', 'strudel', 'Flip', 'Flip the strudel!'),
  button('Cuckoo', 'bird', 'Feed', 'Feed the cuckoo!'),
  button('Sauerkraut', 'cabbage', 'Air', 'Air the sauerkraut!'),
  button('Tourist', 'camera', 'Rescue', 'Rescue the tourist!'),
  button('Beer hat', 'hat', 'Confiscate', 'Confiscate the beer hat!'),
  button('Schnitzel', 'schnitzel', 'Slap', 'Slap the schnitzel!'),
  button('Tax man', 'paper', 'Distract', 'Distract the tax man!'),
  button('Accordion', 'accordion', 'Unplug', 'Unplug the accordion!'),
  button('Gherkin', 'gherkin', 'Promote', 'Promote the gherkin!'),
  button('Wasps', 'wasp', 'Negotiate', 'Negotiate with the wasps!'),
  button('Cow', 'cow', 'Invoice', 'Send the cow an invoice!'),
  button('Waiter', 'moustache', 'Blame', 'Blame the waiter!'),
  button('Weather frog', 'frog', 'Consult', 'Consult the weather frog!'),
  button('Last cake', 'cake', 'Hide', 'Hide the last cake!'),
  button('Fire alarm', 'flame', 'Ignore', 'Ignore the fire alarm!'),
  button('Potato', 'potato', 'Salute', 'Salute the potato!'),
  button('Secret recipe', 'paper', 'Eat', 'Eat the secret recipe!'),
  button('Meatloaf', 'loaf', 'Name it', 'Name the meatloaf Gerhard!'),
  button('Garden gnome', 'gnome', 'Arrest', 'Arrest the garden gnome!'),

  flip('Disco stag', 'stag', ['Off', 'Disco stag off!'], ['On', 'Disco stag on!']),
  flip('Oven door', 'flame', ['Shut', 'Shut the oven door!'], ['Open', 'Open the oven door!']),
  flip('Yodelling', 'note', ['Banned', 'Ban the yodelling!'], ['Allowed', 'Allow yodelling!']),
  flip('Polka', 'note', ['Cosy', 'Set the polka to cosy!'], ['Turbo', 'Set the polka to turbo!']),
  flip('Cat', 'cat', ['Out', 'Put the cat out!'], ['In', 'Let the cat in!']),
  flip('Gravity', 'apple', ['Off', 'Turn gravity off!'], ['On', 'Turn gravity back on!']),
  flip('Lederhosen', 'lederhosen', ['Down', 'Lederhosen down!'], ['Up', 'Lederhosen up!']),
  flip('Toilet light', 'bulb', ['Off', 'Toilet light off!'], ['On', 'Toilet light on!']),
  flip('Cellar', 'key', ['Locked', 'Lock the cellar!'], ['Unlocked', 'Unlock the cellar!']),
  flip('Garlic', 'onion', ['None', 'Garlic to none!'], ['Too much', 'Garlic to too much!']),
  flip('Fridge', 'fridge', ['Humming', 'Make the fridge hum!'], ['Singing', 'Make the fridge sing!']),
  flip('Moustache', 'moustache', ['Real', 'Wear the real moustache!'], ['Fake', 'Wear the fake moustache!']),
  flip('Statue', 'gnome', ['Sitting', 'Tell the statue to sit!'], ['Standing', 'Tell the statue to stand!']),
  flip('Candles', 'candle', ['Out', 'Candles out!'], ['Lit', 'Light the candles!']),
  flip('Napkins', 'napkin', ['Boats', 'Fold the napkins into boats!'], ['Swans', 'Fold the napkins into swans!']),
  flip('Radio', 'radio', ['Football', 'Radio to football!'], ['Folk', 'Radio to folk!']),
  flip('Weekend', 'sun', ['Later', 'Postpone the weekend!'], ['Now', 'Start the weekend now!']),
  flip('Lunch break', 'clock', ['Over', 'Lunch break is over!'], ['Longer', 'Make lunch break longer!']),

  slider('Radler ratio', 'mass', 0, 4, 'Set the Radler ratio to {}!'),
  slider('Brass band', 'tuba', 1, 5, 'Turn the brass band to {}!'),
  slider('Foam height', 'mass', 0, 5, 'Foam height to {}!'),
  slider('Gemütlichkeit', 'heart', 1, 5, 'Gemütlichkeit to {}!'),
  slider('Weißwurst equator', 'sausage', 1, 5, 'Move the Weißwurst equator to {}!'),
  slider('Beard wax', 'moustache', 0, 4, 'Beard wax to {}!'),
  slider("Oma's approval", 'oma', 0, 4, "Oma's approval to {}!"),
  slider('Dumpling bounce', 'knodel', 1, 5, 'Dumpling bounce to {}!'),
  slider('Horseradish', 'radish', 0, 5, 'Horseradish to {}!'),
  slider('Gravy depth', 'soup', 1, 5, 'Gravy depth to {}!'),
  slider('Beer benches', 'bench', 1, 5, 'Beer benches to {}!'),
  slider('Goosebumps', 'bird', 0, 4, 'Goosebumps to {}!'),
  slider("Chef's hat", 'chefhat', 1, 5, "Chef's hat up to {}!"),
  slider('Nostalgia', 'heart', 0, 4, 'Nostalgia to {}!'),
  slider('Butter', 'butter', 1, 6, 'Butter to {}!'),
  slider('Cowbells', 'bell', 1, 5, 'Cowbells to {}!'),
  slider('Tent pole', 'flag', 0, 4, 'Lean the tent pole to {}!'),
  slider('Elbow room', 'bench', 0, 4, 'Elbow room to {}!'),
  slider('Small talk', 'speech', 0, 4, 'Small talk to {}!'),
  slider("Uncle's opinions", 'speech', 1, 5, "Uncle's opinions down to {}!"),

  dial('Soup', 'soup', ['Cold', 'Warm', 'Hot', 'Lava'], 'Make the soup {}!'),
  dial('Pretzel twist', 'brezn', ['Left', 'Right', 'Double'], 'Pretzel twist to {}!'),
  dial("Cook's mood", 'chefhat', ['Sunny', 'Foggy', 'Hail'], "Cook's mood to {}!"),
  dial('Kitchen clock', 'clock', ['Early', 'Late', 'Tuesday'], 'Set the kitchen clock to {}!'),
  dial('Dialect', 'speech', ['Mild', 'Thick', 'Mumble'], 'Dialect to {}!'),
  dial('Apron', 'apron', ['Clean', 'Spotty', 'Horror'], 'Apron to {}!'),
  dial('Goulash', 'soup', ['Mild', 'Spicy', 'Illegal'], 'Make the goulash {}!'),
  dial('Roast pork', 'schnitzel', ['Pink', 'Crispy', 'Shoe'], 'Roast pork to {}!'),
  dial('Weather vane', 'vane', ['North', 'South', 'Pub'], 'Point the weather vane to {}!'),
  dial('Tip jar', 'coins', ['Empty', 'Coins', 'Gold'], 'Tip jar to {}!'),
  dial('Waltz', 'note', ['Slow', 'Quick', 'Dizzy'], 'Waltz to {}!'),
  dial('Flirting', 'heart', ['Shy', 'Bold', 'Poems'], 'Flirting to {}!'),
  dial('Jukebox', 'radio', ['Love', 'Rain', 'Tractors'], 'Jukebox to {}!'),
  dial('Cutlery', 'fork', ['Forks', 'Spoons', 'Hands'], 'Switch the cutlery to {}!'),
  dial('Table nine', 'bench', ['Happy', 'Hungry', 'Crying'], 'Make table nine {}!'),
  dial('Excuse', 'speech', ['Traffic', 'Dentist', 'Aliens'], 'Use the {} excuse!'),
  dial('Breakfast egg', 'egg', ['Soft', 'Hard', 'Rubber'], 'Breakfast egg to {}!'),
  dial('Stove', 'flame', range(1, 6), 'Stove to {}!'),
  dial('Pepper mill', 'pepper', range(1, 6), 'Pepper mill to {}!'),
  dial('Sepps on duty', 'opa', range(1, 6), 'Sepps on duty: {}!'),
  dial('Cheese smell', 'cheese', range(1, 6), 'Cheese smell to {}!'),

  hold('Barrel', 'barrel', 'Hug', 'Hug the barrel!'),
  hold("Oma's hand", 'oma', 'Hold', "Hold Oma's hand!"),
  hold('Breath', 'cloud', 'Hold', 'Hold your breath!'),
  hold('Onion', 'onion', 'Comfort', 'Comfort the onion!'),
  hold('Tuba', 'tuba', 'Plug', 'Plug the tuba!'),
  hold('Ladder', 'ladder', 'Steady', 'Steady the ladder!'),
  hold('Stew', 'pot', 'Stare at', 'Stare at the stew!'),
  hold('Pantry', 'key', 'Barricade', 'Barricade the pantry!'),
  hold('Wobbly stool', 'stool', 'Sit on', 'Sit on the wobbly stool!'),
  hold('Hot plate', 'flame', 'Carry', 'Carry the hot plate!'),
  hold('Pigeon', 'bird', 'Hypnotise', 'Hypnotise the pigeon!'),
  hold('Butcher', 'handshake', 'Shake hand', "Shake the butcher's hand!"),
  hold('Whipped cream', 'cloud', 'Spray', 'Spray the whipped cream!'),
  hold('Doorbell', 'bell', 'Lean on', 'Lean on the doorbell!'),
  hold('High note', 'note', 'Sing', 'Sing the high note!'),
  hold('Baby', 'baby', 'Rock', 'Rock the baby!'),

  tap('Cutlet', 'schnitzel', 'Pound', 5, 'Pound the cutlet!'),
  tap('Nail', 'hammer', 'Hammer', 5, 'Hammer the nail!'),
  tap('Beer keg', 'barrel', 'Tap', 4, 'Tap the beer keg!'),
  tap('Eggs', 'egg', 'Crack', 6, 'Crack the eggs!'),
  tap('Schuhplattler', 'lederhosen', 'Dance', 6, 'Dance the Schuhplattler!'),
  tap('Dough', 'loaf', 'Punch', 5, 'Punch the dough!'),
  tap('Parking ticket', 'paper', 'Stamp', 5, 'Stamp the parking ticket!'),
  tap('Cash till', 'coins', 'Bang', 4, 'Bang on the cash till!'),
  tap('Fly', 'wasp', 'Swat', 5, 'Swat the fly!'),
  tap('Applause', 'handshake', 'Clap', 6, 'More applause!'),
  tap('Walnut', 'nut', 'Crack', 4, 'Crack the walnut!'),
  tap('Ketchup', 'mustard', 'Smack', 5, 'Smack the ketchup!'),
  tap('Piano', 'piano', 'Thump', 6, 'Thump the piano!'),
  tap('Bread rolls', 'loaf', 'Count', 6, 'Count the bread rolls!'),
  tap('Microphone', 'mic', 'Test', 4, 'Test the microphone!'),

  swipe('Gamsbart', 'brush', 'Shave', 'Shave the Gamsbart!'),
  swipe('Radi', 'radish', 'Slice', 'Slice the Radi!'),
  swipe('Counter', 'cloth', 'Wipe', 'Wipe the counter!'),
  swipe('Curtain', 'napkin', 'Draw', 'Draw the curtain!'),
  swipe('Sausage string', 'sausage', 'Cut', 'Cut the sausage string!'),
  swipe('Tablecloth', 'cloth', 'Yank', 'Yank the tablecloth!'),
  swipe('Trout', 'fish', 'Throw', 'Throw the trout back!'),
  swipe('Crumbs', 'broom', 'Sweep', 'Sweep the crumbs under the rug!'),
  swipe('Poodle', 'poodle', 'Brush', 'Brush the poodle!'),
  swipe('Match', 'candle', 'Strike', 'Strike a match!'),
  swipe('Violin', 'violin', 'Play', 'Play the tiny violin!'),
  swipe('Bill', 'paper', 'Tear up', 'Tear up the bill!'),
  swipe('Next Maß', 'mass', 'Slide', 'Slide the next Maß!'),

  pull('Dinner bell', 'bell', 'Ring', 'Ring the dinner bell!'),
  pull('Steam whistle', 'cloud', 'Pull', 'Pull the steam whistle!'),
  pull('Berta', 'cow', 'Milk', 'Milk Berta!'),
  pull('Evidence', 'paper', 'Flush', 'Flush the evidence!'),
  pull('Emergency brake', 'handle', 'Pull', 'Pull the emergency brake!'),
  pull('Trapdoor', 'handle', 'Open', 'Open the trapdoor!'),
  pull('Chimney', 'cloud', 'Unblock', 'Unblock the chimney!'),
  pull('Flag', 'flag', 'Lower', 'Lower the flag!'),
]

const BY_KEY = new Map(CONTROLS.map((c) => [c.key, c]))
export const ctlOf = (key: string): Ctl => BY_KEY.get(key)!

/** Has a setting that stays, as opposed to something that is just done. */
export const isSet = (c: Ctl) => c.steps.length > 0

/**
 * What a translation is looked up by (src/lang): "Hold" is one thing to do with a breath and
 * another with a hand, so settings and verbs carry the name of their control. Numbers don't.
 */
export const stepText = (c: { name: string; steps: string[] }, i: number) => (/^\d/.test(c.steps[i] ?? '') ? c.steps[i] : `${c.steps[i] ?? ''}##${c.name}`)
export const capText = (c: Ctl) => `${c.cap}##${c.name}`
const english = (text: string) => text.replace(/##.*/, '')

/** The slip's text around the wanted setting, so the screen can print that part big. `tr` puts the pieces into another language. */
export function phrase(c: Ctl, want: number, tr: (text: string) => string = english): [string, string, string] {
  if (typeof c.say !== 'string') return [tr(c.say[want] ?? c.say[0]), '', '']
  const [before, after = ''] = tr(c.say).split('{}')
  return [before, isSet(c) && c.steps[want] !== undefined ? tr(stepText(c, want)) : '', after]
}
export const phraseText = (c: Ctl, want: number, tr?: (text: string) => string) => phrase(c, want, tr).join('')

// ---------- telling them apart by ear ----------

const FILLER = new Set(['the', 'and', 'out', 'off', 'you', 'your', 'last', 'next', 'high', 'hot', 'small', 'secret', 'back', 'into', 'with'])
/** Different words for (nearly) the same thing: never on the table together. */
const SAME: string[][] = [
  ['brezn', 'pretzel'], ['knödel', 'dumpling'], ['barrel', 'keg'], ['weißwurst', 'sausage'], ['schnitzel', 'cutlet', 'pork', 'meatloaf'],
  ['stew', 'goulash', 'soup', 'gravy'], ['moustache', 'beard', 'gamsbart'], ['cow', 'berta'], ['radi', 'horseradish'], ['yodelling', 'note'],
  ['polka', 'waltz', 'schuhplattler'], ['brass', 'tuba'], ['oven', 'stove', 'plate'], ['statue', 'gnome'], ['wasps', 'fly'], ['tablecloth', 'counter', 'napkins'],
  ['mustard', 'ketchup'], ['clock', 'lunch'], ['cellar', 'pantry', 'trapdoor'], ['pigeon', 'cuckoo'], ['jukebox', 'radio'], ['bread', 'dough'], ['mood', 'mayor'],
  ['foam', 'maß', 'radler'], ['bill', 'ticket', 'invoice', 'tax'], ['waiter', 'waltz'], ['opa', 'oma'],
]
const words = (s: string) => s.toLowerCase().split(/[^a-zäöüß]+/).filter((w) => w.length >= 3 && !FILLER.has(w))
const nameWords = (c: Ctl) => words(c.name)
const allWords = (c: Ctl) => words([c.name, ...(typeof c.say === 'string' ? [c.say] : c.say), ...c.steps].join(' '))
const alike = (a: string, b: string) => a === b || a.includes(b) || b.includes(a) || SAME.some((g) => g.includes(a) && g.includes(b))
const compute = (a: Ctl, b: Ctl) =>
  nameWords(a).some((x) => allWords(b).some((y) => alike(x, y))) || nameWords(b).some((x) => allWords(a).some((y) => alike(x, y)))

const cache = new Map<string, boolean>()
/** Could someone mean one and get the other? Then they don't share a shift. */
export function confusable(a: Ctl, b: Ctl): boolean {
  const k = a.key < b.key ? `${a.key} ${b.key}` : `${b.key} ${a.key}`
  let v = cache.get(k)
  if (v === undefined) cache.set(k, (v = compute(a, b)))
  return v
}
