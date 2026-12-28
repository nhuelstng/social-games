// Age of Bavaria: villages from Bavaria and Austria gather, build and fight over the land.
// One to four people, the rest is played by the computer.
//
// The reducer only knows the room: settings, who leads which people, which battle is on and
// how it ended. The battle itself runs next to it (battle.ts), and that is not like the kart
// or the beer tent, where the host sends everybody pictures of the world: there are far too
// many people on the map. Instead every device plays the whole battle for itself (sim.ts),
// and only the players' commands travel, numbered by the host.
//
// lobby → battle → over → battle … (or back to the lobby)
import { defineParty, type Env, onlineIds, type PlayerId, shuffle } from '../party/party'
import { isPeople, PEOPLE_IDS, type PeopleId } from './catalog'
import { isMap } from './land'
import type { Battle, BvIntent, BvSettings, BvState, BvView, Level, Mode, Outcome, Side, Tally } from './types'

export const MIN = 1
export const MAX = 4
export const RIVALS = [0, 1, 2, 3]
export const LEVELS: Level[] = ['easy', 'normal', 'hard']
export const MODES: Mode[] = ['solo', 'together', 'pairs']
export const MINUTES = [15, 30, 0]
/** Who plays when nobody does; a device may show them in its own language. */
export const MAYORS = ['Mayor Huber', 'Mayoress Gruber', 'Mayor Moser', 'Mayoress Wagner', 'Mayor Pichler', 'Mayoress Bauer']

const oneOf = <T,>(x: unknown, list: readonly T[], old: T): T => (list.includes(x as T) ? (x as T) : old)
const count = (x: unknown, max = 1e7) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0)

/** Who will be there if the battle started now. */
export function sidesFor(s: Pick<BvState, 'players' | 'picks' | 'settings'>, rng: () => number): Side[] {
  const { mode, rivals } = s.settings, ids = onlineIds(s as BvState).slice(0, MAX), taken = ids.map((id) => s.picks[id]).filter(Boolean)
  // Nobody has to fight alone, and nobody can.
  const least = mode === 'pairs' ? 4 - ids.length : mode === 'together' || ids.length < 2 ? 1 : 0
  const bots = Math.min(MAX - ids.length, Math.max(rivals, least))
  const spare = shuffle(PEOPLE_IDS.filter((p) => !taken.includes(p)), rng), names = shuffle(MAYORS, rng)
  // With a full table of friends there is no room for a common enemy.
  const alone = mode === 'solo' || (mode === 'together' && !bots)
  const sides: Side[] = ids.map((id, i) => ({
    id, name: s.players.find((p) => p.id === id)!.name, bot: false, people: s.picks[id] ?? spare.shift() ?? 'oberbayern', team: alone ? i : mode === 'pairs' ? i % 2 : 0,
  }))
  for (let i = 0; i < bots; i++) {
    const n = sides.length
    sides.push({ id: `bot:${i}`, name: names[i], bot: true, people: spare.shift() ?? 'wien', team: alone ? n : mode === 'pairs' ? n % 2 : 1 })
  }
  return sides
}

function start(s: BvState, env: Env): BvState {
  const { map, level, minutes, brisk } = s.settings, n = s.battles + 1
  const run: Battle = { n, phase: 'battle', map, seed: Math.floor(env.rng() * 2 ** 30) + 1, level, minutes, brisk, sides: sidesFor(s, env.rng), outcome: null }
  return { ...s, battles: n, run }
}

const TALLY: (keyof Tally)[] = ['gathered', 'raised', 'beaten', 'lost', 'razed', 'age', 'score']
function cleanOutcome(raw: unknown, sides: Side[]): Outcome {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Outcome>
  const tally = sides.map((_, i) => {
    const t = Array.isArray(o.tally) ? (o.tally[i] as Partial<Tally> | undefined) : undefined
    return Object.fromEntries(TALLY.map((k) => [k, count(t?.[k])])) as unknown as Tally
  })
  return { team: sides.some((x) => x.team === o.team) ? o.team! : null, how: oneOf(o.how, ['last', 'wonder', 'time', 'stopped'] as const, 'stopped'), seconds: count(o.seconds), tally }
}

export const game = defineParty<BvState, BvView, BvIntent>({
  id: 'bavaria',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { map: 'voralpen', mode: 'solo', rivals: 1, level: 'easy', minutes: 30, brisk: false }, picks: {}, battles: 0, run: null }),
  intent(s, by, i, env) {
    const { run } = s
    if (i.type === 'pick') return !run && isPeople(i.people) && s.picks[by] !== i.people ? { ...s, picks: { ...s.picks, [by]: i.people } } : s
    if (by !== s.hostId) return s
    switch (i.type) {
      case 'settings': {
        if (run || !i.settings || typeof i.settings !== 'object') return s
        const x = i.settings, old = s.settings
        const settings: BvSettings = {
          map: isMap(x.map) ? x.map : old.map, mode: oneOf(x.mode, MODES, old.mode), rivals: oneOf(x.rivals, RIVALS, old.rivals),
          level: oneOf(x.level, LEVELS, old.level), minutes: oneOf(x.minutes, MINUTES, old.minutes), brisk: oneOf(x.brisk, [true, false], old.brisk),
        }
        return { ...s, settings }
      }
      case 'start':
        return run?.phase === 'battle' ? s : start(s, env)
      case 'skip':
        // For when the battle itself can't be asked any more; usually the host's runtime reports.
        return run?.phase === 'battle' ? { ...s, run: { ...run, phase: 'over', outcome: cleanOutcome(null, run.sides) } } : s
      case 'report':
        return run?.phase === 'battle' && i.n === run.n ? { ...s, run: { ...run, phase: 'over', outcome: cleanOutcome(i.outcome, run.sides) } } : s
      case 'lobby':
        return run ? { ...s, run: null } : s
    }
    return s
  },
  // A battle has no clock of its own here: it stands still while the host is away.
  tick: (s) => s,
  inRound: (s, id) => s.run?.phase === 'battle' && s.run.sides.some((x) => x.id === id),
  removed(s, id) {
    const { [id]: _, ...picks } = s.picks, { run } = s
    // The village stays, a mayor takes over.
    if (run?.phase !== 'battle') return { ...s, picks }
    return { ...s, picks, run: { ...run, sides: run.sides.map((x, i) => (x.id === id ? { ...x, id: `bot:gone${i}`, bot: true } : x)) } }
  },
  // Whoever turns up in the middle of it gets a village from the computer, if there is one.
  roster(s) {
    const { run } = s
    if (run?.phase !== 'battle') return s
    let { sides } = run
    for (const id of onlineIds(s)) {
      const name = s.players.find((p) => p.id === id)!.name, at = sides.findIndex((x) => x.id === id)
      if (at >= 0) {
        if (sides[at].name !== name) sides = sides.map((x, i) => (i === at ? { ...x, name } : x))
        continue
      }
      const free = sides.findIndex((x) => x.bot)
      if (free >= 0) sides = sides.map((x, i) => (i === free ? { ...x, id, name, bot: false } : x))
    }
    return sides === run.sides ? s : { ...s, run: { ...run, sides } }
  },
  view: ({ settings, picks, battles, run }) => ({ settings, picks, battles, run }),
})

export const peopleOf = (s: Pick<BvState, 'picks'>, id: PlayerId): PeopleId | null => s.picks[id] ?? null
