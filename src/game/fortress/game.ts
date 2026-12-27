// Bavaria Fortress: build a castle, keep its people happy, and keep everybody else out.
// Hold: one castle that everybody commands together, against waves of robber knights.
// Feud: a castle each, until only one lord is left.
//
// As in Age of Bavaria the reducer only knows the room: settings, who commands which castle,
// and how it ended. The siege itself runs next to it, the same on every device (siege.ts).
//
// lobby → siege → over → siege … (or back to the lobby)
import { defineParty, type Env, onlineIds, type PlayerId, shuffle } from '../party/party'
import { isLand } from './land'
import type { FtIntent, FtSettings, FtState, FtView, Level, Mode, Outcome, Side, Siege, Tally } from './types'

export const MIN = 1
export const MAX = 4
export const MODES: Mode[] = ['hold', 'feud']
export const LEVELS: Level[] = ['easy', 'normal', 'hard']
export const WAVES = [5, 8, 12]
export const RIVALS = [0, 1, 2, 3]
export const MINUTES = [20, 40, 0]
const KNIGHTS = ['Eppelein the Quick', 'Black Berta', 'Kunz the Loud', 'Iron Uta', 'Wolf of Stein', 'Greedy Gundl']

const oneOf = <T,>(x: unknown, list: readonly T[], old: T): T => (list.includes(x as T) ? (x as T) : old)
const count = (x: unknown, max = 1e7) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0)
/** Names that are texts, not somebody's: a device may show them in its own language. */
export const SIDE_NAMES: readonly string[] = ['Our castle', 'Robber knights', ...KNIGHTS]
const nameOf = (s: FtState, id: PlayerId) => s.players.find((p) => p.id === id)!.name

/** Who will be there if it started now. */
export function sidesFor(s: FtState, rng: () => number): Side[] {
  const ids = onlineIds(s).slice(0, MAX)
  if (s.settings.mode === 'hold') return [{ ids, name: 'Our castle', team: 0 }, { ids: [], name: 'Robber knights', team: 1, horde: true }]
  // Nobody can feud alone, and with a full table there is no room for a common enemy.
  const bots = Math.min(MAX - ids.length, Math.max(s.settings.rivals, ids.length < 2 || s.settings.allied ? 1 : 0)), allied = s.settings.allied && bots > 0, names = shuffle(KNIGHTS, rng)
  return [
    ...ids.map((id, i) => ({ ids: [id], name: nameOf(s, id), team: allied ? 0 : i })),
    ...Array.from({ length: bots }, (_, i) => ({ ids: [], name: names[i], team: allied ? 1 : ids.length + i })),
  ]
}
function start(s: FtState, env: Env): FtState {
  const { mode, land, level, waves, minutes, brisk } = s.settings, n = s.sieges + 1
  const run: Siege = { n, phase: 'siege', mode, land, seed: Math.floor(env.rng() * 2 ** 30) + 1, level, waves, minutes: mode === 'hold' ? 0 : minutes, brisk, sides: sidesFor(s, env.rng), outcome: null }
  return { ...s, sieges: n, run }
}

const TALLY: (keyof Tally)[] = ['made', 'raised', 'beaten', 'lost', 'folk', 'score']
function cleanOutcome(raw: unknown, sides: Side[]): Outcome {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Outcome>
  const tally = sides.map((_, i) => {
    const t = Array.isArray(o.tally) ? (o.tally[i] as Partial<Tally> | undefined) : undefined
    return Object.fromEntries(TALLY.map((k) => [k, count(t?.[k])])) as unknown as Tally
  })
  return { team: sides.some((x) => x.team === o.team) ? o.team! : null, how: oneOf(o.how, ['held', 'fell', 'last', 'time', 'stopped'] as const, 'stopped'), seconds: count(o.seconds), waves: count(o.waves, 99), tally }
}

export const game = defineParty<FtState, FtView, FtIntent>({
  id: 'fortress',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { mode: 'hold', land: 'anger', level: 'easy', waves: 5, rivals: 1, allied: false, minutes: 40, brisk: false }, sieges: 0, run: null }),
  intent(s, by, i, env) {
    const { run } = s
    if (by !== s.hostId) return s
    switch (i.type) {
      case 'settings': {
        if (run || !i.settings || typeof i.settings !== 'object') return s
        const x = i.settings, old = s.settings
        const settings: FtSettings = {
          mode: oneOf(x.mode, MODES, old.mode), land: isLand(x.land) ? x.land : old.land, level: oneOf(x.level, LEVELS, old.level), waves: oneOf(x.waves, WAVES, old.waves),
          rivals: oneOf(x.rivals, RIVALS, old.rivals), allied: oneOf(x.allied, [true, false], old.allied), minutes: oneOf(x.minutes, MINUTES, old.minutes), brisk: oneOf(x.brisk, [true, false], old.brisk),
        }
        return { ...s, settings }
      }
      case 'start':
        return run?.phase === 'siege' ? s : start(s, env)
      case 'skip':
        // For when the siege itself can't be asked any more; usually the host's runtime reports.
        return run?.phase === 'siege' ? { ...s, run: { ...run, phase: 'over', outcome: cleanOutcome(null, run.sides) } } : s
      case 'report':
        return run?.phase === 'siege' && i.n === run.n ? { ...s, run: { ...run, phase: 'over', outcome: cleanOutcome(i.outcome, run.sides) } } : s
      case 'lobby':
        return run ? { ...s, run: null } : s
    }
    return s
  },
  // A siege has no clock of its own here: it stands still while the host is away.
  tick: (s) => s,
  inRound: (s, id) => s.run?.phase === 'siege' && s.run.sides.some((x) => x.ids.includes(id)),
  removed(s, id) {
    const { run } = s
    if (run?.phase !== 'siege') return s
    return { ...s, run: { ...run, sides: run.sides.map((x) => (x.ids.includes(id) ? { ...x, ids: x.ids.filter((o) => o !== id) } : x)) } }
  },
  // Whoever turns up in the middle of it helps out, or takes over a castle from the computer.
  roster(s) {
    const { run } = s
    if (run?.phase !== 'siege') return s
    let { sides } = run
    for (const id of onlineIds(s)) {
      if (sides.some((x) => x.ids.includes(id))) continue
      const free = sides.findIndex((x) => !x.horde && (run.mode === 'hold' || !x.ids.length))
      if (free >= 0) sides = sides.map((x, i) => (i === free ? { ...x, ids: [...x.ids, id], name: run.mode === 'hold' ? x.name : nameOf(s, id) } : x))
    }
    return sides === run.sides ? s : { ...s, run: { ...run, sides } }
  },
  view: ({ settings, sieges, run }) => ({ settings, sieges, run }),
})
