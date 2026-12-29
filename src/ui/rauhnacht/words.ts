import type { Deed, Role } from '../../game/rauhnacht/types'

export const ROLE: Record<Role, string> = { folk: 'Villager', percht: 'Percht', gendarm: 'Gendarm' }
export const DO: Record<Exclude<Deed, 'none'>, string> = { look: 'Look', hex: 'Touch', fire: 'Light' }
export const TODO: Record<Role, string[]> = {
  folk: ['Some of the others are Perchten. Find out who.', 'Light the fire bowls, and dawn comes sooner.', 'Stay close to people you trust. If there are any.'],
  percht: ['Catch the others alone and touch them.', 'Beside a burning fire they are safe from you.', 'Behave like everybody else, and be gone when they are found.'],
  gendarm: ['Look at straw dolls: you see the tracks of whoever did it.', 'Hurry, snow covers them.', 'Everybody knows who you are. The Perchten too.'],
}
