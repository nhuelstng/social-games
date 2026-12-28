import { num, t } from '../../lang'
import type { Level } from '../../game/eisstock/bot'
import type { Match, Settings } from '../../game/eisstock/game'

/** The sides' colours: on the Stöcke, the board and the map. Two teams use the first two. */
export const SIDES = [
  { name: 'Blue', c: '#2f6fc4', ink: '#fff' },
  { name: 'Red', c: '#c4392c', ink: '#fff' },
  { name: 'Yellow', c: '#e3a51f', ink: '#231a08' },
  { name: 'Green', c: '#3b8043', ink: '#fff' },
  { name: 'Violet', c: '#8250a8', ink: '#fff' },
  { name: 'Turquoise', c: '#22a39b', ink: '#231a08' },
  { name: 'Pink', c: '#d8648f', ink: '#231a08' },
  { name: 'Black', c: '#3a3634', ink: '#fff' },
] as const

export const LEVEL: Record<Level, string> = { easy: 'Gmiatlich (easy)', normal: 'Zünftig (normal)', hard: 'Ausgfuchst (hard)' }
export const MODE: Record<Settings['mode'], string> = { teams: 'Two teams', each: 'Everybody for themselves' }

export const SHOUTS = [
  { text: 'Sauber!', means: 'well done' },
  { text: 'Geh weida!', means: 'keep going' },
  { text: 'Brems di!', means: 'slow down' },
  { text: 'O mei.', means: 'oh dear' },
] as const

/** What a side is called: a team by its colour, a single player by name. */
export const sideName = (m: Match, side: number) => (m.mode === 'teams' ? t(SIDES[side].name) : (m.seats.find((s) => s.side === side)?.name ?? t(SIDES[side].name)))
/** 87 cm, 1.24 m */
export const far = (metres: number) => (metres < 1 ? `${Math.round(metres * 100)} cm` : `${num(metres, 2)} m`)
