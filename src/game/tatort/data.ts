// Who and what there is in the village, as far as the rules need to know. This is
// loaded with the menu, so the texts are elsewhere (ui/tatort/words.ts, stories.ts)
// and only have to have the same keys, which `tsc` checks.

export const TRAITS = ['hat', 'glasses', 'dog'] as const
export type Trait = (typeof TRAITS)[number]

/** Everybody can see this about everybody, and clues refer to it. Each mix comes twice. */
export const PEOPLE = {
  vroni: ['hat', 'dog'],
  loisl: ['glasses'],
  burgl: [],
  pfnuer: ['glasses', 'dog'],
  zenz: ['hat', 'glasses'],
  girgl: ['hat', 'glasses', 'dog'],
  fanny: ['glasses'],
  bartl: ['hat'],
  rosa: ['dog'],
  korbinian: ['hat', 'glasses'],
  toni: [],
  lena: ['dog'],
  schorsch: ['hat', 'dog'],
  traudl: ['glasses', 'dog'],
  hias: ['hat', 'glasses', 'dog'],
  levke: ['hat'],
} as const satisfies Record<string, readonly Trait[]>
export type Person = keyof typeof PEOPLE

export const PLACES = [
  'boathouse', 'belfry', 'smithy', 'hayloft', 'cheese', 'sauna',
  'confessional', 'alley', 'bees', 'fire', 'greenhouse', 'museum',
] as const
export type Place = (typeof PLACES)[number]

export const THINGS = [
  'tuba', 'ladle', 'trout', 'stone', 'pretzel', 'cowbell',
  'gnome', 'clock', 'accordion', 'salami', 'ski', 'hymnal',
] as const
export type Thing = (typeof THINGS)[number]

/** Each story has its own quarrels, because they are all with the same victim. */
export const STORIES = ['landlord', 'mayor', 'pumpkin', 'butter', 'band', 'tax', 'cards', 'maypole'] as const
export type Story = (typeof STORIES)[number]
export const QUARRELS = 9

export const has = (p: Person, t: Trait) => (PEOPLE[p] as readonly Trait[]).includes(t)
