// Geheimrat: hidden roles in a village council, for 5 to 10 people in one room.
// The rules are those of Secret Hitler (Goat, Wolf & Cabbage, CC BY-NC-SA 4.0);
// the village, the words and the pictures are ours.
//
//   reveal → nominate → vote → counted → mayor → clerk (→ veto) → decree
//          (→ power → powered) → nominate … → over
//
// The office of mayor goes round. The mayor proposes a clerk, everybody votes.
// Elected, the two of them pass one of three drafts: the mayor drops one, the
// clerk another, and nobody else learns which. Some Prussian decrees give the
// mayor a power (POWERS). The locals win with five white-blue decrees or when the
// Geheimrat sits on the train to Berlin; the Preißn with six Prussian decrees or
// when the Geheimrat is elected clerk once three of them hang.
//
// Decisions in one place:
//  - Someone offline doesn't vote; more than half of the votes cast elects. Someone
//    offline whose move it is gets `GONE`, then chance moves for them. The host can do
//    the same for anybody who dawdles (`skip`).
//  - Whoever the host removes leaves the council as if by train, but it says so. If that
//    was the Geheimrat, the locals win.
//  - Nobody learns the role of someone sent to Berlin, only whether it was the Geheimrat:
//    then the game is over.
//  - Who is told what is decided in `view` alone. A clerk after three Prussian decrees who
//    is not the Geheimrat is publicly cleared (`cleared`), as at a real table.
import { defineParty, type Env, type PartyState, type PartyView, pick, type PlayerId, shuffle } from '../party/party'
import { DRAFTS, type Side, sideOf } from './decrees'

export type Role = 'local' | 'preiss' | 'geheimrat'
export type Phase = 'reveal' | 'nominate' | 'vote' | 'counted' | 'mayor' | 'clerk' | 'veto' | 'decree' | 'power' | 'powered' | 'over'
/** Look into the drawer, read somebody's papers, hand over the chain, buy a ticket to Berlin. */
export type Power = 'drawer' | 'papers' | 'chain' | 'ticket'
export type Ending = 'decrees' | 'train' | 'elected' | 'left'

export const LOCAL_GOAL = 5
export const PRUSSIAN_GOAL = 6
/** From this many Prussian decrees on, the Geheimrat wins by being elected clerk. */
export const DANGER = 3
/** From this many on, mayor and clerk may burn both drafts. */
export const STOVE = 5
/** Failed elections in a row until the Stammtisch takes over. */
export const PATIENCE = 3

/** What the n-th Prussian decree brings, by number of players at the start. */
export function powers(players: number): (Power | null)[] {
  if (players <= 6) return [null, null, 'drawer', 'ticket', 'ticket', null]
  if (players <= 8) return [null, 'papers', 'chain', 'ticket', 'ticket', null]
  return ['papers', 'papers', 'chain', 'ticket', 'ticket', null]
}
/** Preißn besides the Geheimrat. */
export const helpers = (players: number) => Math.floor((players - 3) / 2)
/** At a small table the Geheimrat knows his helper, at a bigger one he doesn't. */
export const knowsHelpers = (players: number) => players <= 6

export interface Term {
  n: number
  mayor: PlayerId
  clerk: PlayerId
  yes: PlayerId[]
  no: PlayerId[]
  elected: boolean
  /** The decree they passed, or the one the Stammtisch nailed up after the third failure. */
  decree: number | null
  stammtisch?: boolean
  burnt?: boolean
  power?: { kind: Power; target: PlayerId | null }
}

interface Game {
  phase: Phase
  /** Since when, and when it goes on by itself. */
  since: number
  endsAt: number | null
  /** Everybody who was there at the start, in the order of the office. */
  ids: PlayerId[]
  /** For those the host has removed meanwhile. */
  names: Record<PlayerId, string>
  roles: Record<PlayerId, Role>
  /** Sent to Berlin, or removed. */
  out: PlayerId[]
  ready: PlayerId[]
  /** Whose regular turn it was last; a handed-over chain doesn't move it. */
  turn: number
  mayor: PlayerId
  clerk: PlayerId | null
  /** Chain handed to: is mayor next, out of turn. */
  chain: PlayerId | null
  /** Last elected pair. */
  last: { mayor: PlayerId; clerk: PlayerId } | null
  votes: Record<PlayerId, boolean>
  fails: number
  drawer: number[]
  /** Dropped, burnt; comes back when the drawer runs low. */
  waste: number[]
  /** The drafts in the hands of mayor or clerk, or the three the mayor may look at. */
  hand: number[]
  /** The mayor refused the stove: the clerk has to choose now. */
  refused: boolean
  local: number[]
  prussian: number[]
  power: Power | null
  /** Papers read: who by whom. */
  read: { by: PlayerId; who: PlayerId }[]
  cleared: PlayerId[]
  terms: Term[]
  winner: Side | null
  ending: Ending | null
}

export interface GeheimratState extends PartyState {
  round: Game | null
  /** Offline since. */
  away: Record<PlayerId, number>
  wins: Record<PlayerId, number>
}

export type GeheimratIntent =
  | { type: 'start' }
  | { type: 'ready' }
  | { type: 'nominate'; target: PlayerId }
  | { type: 'vote'; yes: boolean }
  /** Mayor: drop this draft. */
  | { type: 'drop'; draft: number }
  /** Clerk: pass this draft. */
  | { type: 'pass'; draft: number }
  | { type: 'stove' }
  | { type: 'answer'; yes: boolean }
  | { type: 'target'; target: PlayerId }
  /** Seen enough: the drawer, the papers, the news. */
  | { type: 'on' }
  | { type: 'skip' }
  | { type: 'again' }
  | { type: 'lobby' }

export interface RoundView
  extends Omit<Game, 'roles' | 'votes' | 'drawer' | 'waste' | 'hand' | 'read' | 'turn' | 'chain'> {
  /** Yours; null if you only watch. */
  role: Role | null
  /** Whose role you know. At the end: everybody's. */
  known: Record<PlayerId, Role>
  /** Whose papers you have read, and what they said. */
  papers: Record<PlayerId, Side>
  /** Has voted. How, comes with the result. */
  voted: PlayerId[]
  myVote: boolean | null
  /** Your drafts, only while they are in your hands. */
  hand: number[]
  drawerLeft: number
  /** Who may be nominated, or picked for the power. */
  choice: PlayerId[]
  /** What each Prussian decree brings. */
  powers: (Power | null)[]
}
export interface GeheimratView extends PartyView {
  round: RoundView | null
  wins: Record<PlayerId, number>
}

const GONE = 15_000
/** From then on the host may move for somebody. */
export const DAWDLE = 30_000
const REVEAL = 90_000
const COUNTED = 7_000
const DECREE = 8_000
const POWERED = 7_000

const alive = (g: Game) => g.ids.filter((id) => !g.out.includes(id))
const online = (s: GeheimratState, id: PlayerId) => s.players.some((p) => p.id === id && p.connected)
const without = (a: number[], d: number) => a.filter((x) => x !== d)

/** Whom the mayor may propose. If the rules leave nobody, anybody but the mayor will do. */
function candidates(g: Game): PlayerId[] {
  const others = alive(g).filter((id) => id !== g.mayor)
  const barred = g.last ? (alive(g).length > 5 ? [g.last.clerk, g.last.mayor] : [g.last.clerk]) : []
  const ok = others.filter((id) => !barred.includes(id))
  return ok.length ? ok : others
}
function targets(g: Game): PlayerId[] {
  const others = alive(g).filter((id) => id !== g.mayor)
  if (g.power !== 'papers') return others
  const fresh = others.filter((id) => !g.read.some((r) => r.who === id))
  return fresh.length ? fresh : others
}

const at = (g: Game, phase: Phase, env: Env, ms: number | null = null): Game => ({ ...g, phase, since: env.now, endsAt: ms === null ? null : env.now + ms })
const last = (g: Game) => g.terms[g.terms.length - 1]
const noteTerm = (g: Game, patch: Partial<Term>): Game => ({ ...g, terms: [...g.terms.slice(0, -1), { ...last(g), ...patch }] })

/** Three drafts, always: a nearly empty drawer is filled up from the waste. */
function filled(g: Game, env: Env): Game {
  return g.drawer.length >= 3 ? g : { ...g, drawer: shuffle([...g.drawer, ...g.waste], env.rng), waste: [] }
}

function deal(s: GeheimratState, env: Env): GeheimratState {
  const ids = shuffle(s.players.filter((p) => p.connected).map((p) => p.id), env.rng).slice(0, 10)
  if (ids.length < 5) return s
  const n = ids.length
  const cast = shuffle(ids, env.rng)
  const roles = Object.fromEntries(cast.map((id, i): [PlayerId, Role] => [id, i === 0 ? 'geheimrat' : i <= helpers(n) ? 'preiss' : 'local']))
  // The office goes round the way people joined, which is the way they see each other in the list.
  const order = s.players.map((p) => p.id).filter((id) => ids.includes(id))
  const turn = Math.floor(env.rng() * n)
  const g: Game = {
    phase: 'reveal', since: 0, endsAt: null,
    ids: order,
    names: Object.fromEntries(s.players.filter((p) => ids.includes(p.id)).map((p) => [p.id, p.name])),
    roles, out: [], ready: [], turn, mayor: order[turn], clerk: null, chain: null, last: null, votes: {}, fails: 0,
    drawer: shuffle(DRAFTS, env.rng), waste: [], hand: [], refused: false, local: [], prussian: [], power: null, read: [], cleared: [], terms: [], winner: null, ending: null,
  }
  return { ...s, round: at(g, 'reveal', env, REVEAL) }
}

/** The next mayor: whoever was handed the chain, else the next one round the table. */
function nextMayor(g: Game, env: Env): Game {
  let { turn, chain } = g
  let mayor = chain && !g.out.includes(chain) ? chain : null
  while (!mayor) {
    turn = (turn + 1) % g.ids.length
    if (!g.out.includes(g.ids[turn])) mayor = g.ids[turn]
  }
  return at({ ...g, turn, chain: null, mayor, clerk: null, votes: {}, hand: [], refused: false, power: null }, 'nominate', env)
}

const over = (g: Game, winner: Side, ending: Ending, env: Env): Game => at({ ...g, winner, ending, hand: [], power: null }, 'over', env)

function nominate(g: Game, id: PlayerId, env: Env): Game {
  if (g.phase !== 'nominate' || !candidates(g).includes(id)) return g
  return at({ ...g, clerk: id, votes: {} }, 'vote', env)
}

/** Everybody who can has voted, or the host doesn't want to wait any longer. */
function count(g: Game, env: Env): Game {
  const cast = alive(g).filter((id) => Object.hasOwn(g.votes, id))
  const yes = cast.filter((id) => g.votes[id])
  const elected = yes.length * 2 > cast.length
  const term: Term = { n: g.terms.length + 1, mayor: g.mayor, clerk: g.clerk!, yes, no: cast.filter((id) => !g.votes[id]), elected, decree: null }
  return at({ ...g, terms: [...g.terms, term], fails: elected ? g.fails : g.fails + 1 }, 'counted', env, COUNTED)
}

function afterCount(g0: Game, env: Env): Game {
  if (last(g0).elected) {
    const clerk = g0.clerk!
    if (g0.prussian.length >= DANGER) {
      if (g0.roles[clerk] === 'geheimrat') return over(g0, 'prussian', 'elected', env)
      if (!g0.cleared.includes(clerk)) g0 = { ...g0, cleared: [...g0.cleared, clerk] }
    }
    const g = filled(g0, env)
    return at({ ...g, last: { mayor: g.mayor, clerk }, hand: g.drawer.slice(0, 3), drawer: g.drawer.slice(3) }, 'mayor', env)
  }
  return g0.fails >= PATIENCE ? stammtisch(g0, env) : nextMayor(g0, env)
}

/** Out of patience: the top draft is nailed up, without any power, and everybody is electable again. */
function stammtisch(g0: Game, env: Env): Game {
  const g = filled(g0, env)
  return hang(noteTerm({ ...g, drawer: g.drawer.slice(1), last: null }, { stammtisch: true }), g.drawer[0], env)
}

function hang(g: Game, draft: number, env: Env): Game {
  const side = sideOf(draft)
  const next = noteTerm({ ...g, [side]: [...g[side], draft], hand: [], fails: 0 }, { decree: draft })
  return at(next, 'decree', env, DECREE)
}

function afterDecree(g: Game, env: Env): Game {
  if (g.local.length >= LOCAL_GOAL) return over(g, 'local', 'decrees', env)
  if (g.prussian.length >= PRUSSIAN_GOAL) return over(g, 'prussian', 'decrees', env)
  const t = last(g)
  const power = t.decree !== null && sideOf(t.decree) === 'prussian' && !t.stammtisch ? powers(g.ids.length)[g.prussian.length - 1] : null
  if (!power || g.out.includes(g.mayor)) return nextMayor(g, env)
  if (power !== 'drawer') return at({ ...g, power }, 'power', env)
  const f = filled(g, env)
  return at(noteTerm({ ...f, power, hand: f.drawer.slice(0, 3) }, { power: { kind: power, target: null } }), 'power', env)
}

function burn(g: Game, env: Env): Game {
  const next = noteTerm({ ...g, waste: [...g.waste, ...g.hand], hand: [], fails: g.fails + 1 }, { burnt: true })
  return next.fails >= PATIENCE ? stammtisch(next, env) : nextMayor(next, env)
}

function use(g: Game, id: PlayerId, env: Env): Game {
  if (g.phase !== 'power' || !g.power || g.power === 'drawer' || !targets(g).includes(id)) return g
  const next = noteTerm(g, { power: { kind: g.power, target: id } })
  if (g.power === 'chain') return at({ ...next, chain: id }, 'powered', env, POWERED)
  // The mayor reads in peace: this one goes on when they say so.
  if (g.power === 'papers') return at({ ...next, read: [...g.read, { by: g.mayor, who: id }] }, 'powered', env)
  return at({ ...next, out: [...g.out, id] }, 'powered', env, POWERED)
}

function afterPower(g: Game, env: Env): Game {
  if (g.out.some((id) => g.roles[id] === 'geheimrat')) return over(g, 'local', 'train', env)
  return nextMayor(g, env)
}

/** Whose move it is. Empty: nobody's, the clock or everybody's. */
function movers(g: Game): PlayerId[] {
  switch (g.phase) {
    case 'reveal':
      return alive(g).filter((id) => !g.ready.includes(id))
    case 'nominate':
    case 'mayor':
    case 'veto':
    case 'power':
      return [g.mayor]
    case 'powered':
      return g.power === 'papers' ? [g.mayor] : []
    case 'clerk':
      return [g.clerk!]
    case 'vote':
      return alive(g).filter((id) => !Object.hasOwn(g.votes, id))
    default:
      return []
  }
}

/** Chance moves for whoever is on, or the pause is cut short. */
function push(g: Game, env: Env): Game {
  switch (g.phase) {
    case 'reveal':
      return at(g, 'nominate', env)
    case 'nominate':
      return nominate(g, pick(candidates(g), env.rng), env)
    case 'vote':
      return count(g, env)
    case 'counted':
      return afterCount(g, env)
    case 'mayor':
      return drop(g, pick(g.hand, env.rng), env)
    case 'clerk':
      return hangFrom(g, pick(g.hand, env.rng), env)
    case 'veto':
      return at({ ...g, refused: true }, 'clerk', env)
    case 'decree':
      return afterDecree(g, env)
    case 'power':
      return g.power === 'drawer' ? nextMayor(g, env) : use(g, pick(targets(g), env.rng), env)
    case 'powered':
      return afterPower(g, env)
    default:
      return g
  }
}

function drop(g: Game, draft: number, env: Env): Game {
  if (g.phase !== 'mayor' || !g.hand.includes(draft)) return g
  return at({ ...g, hand: without(g.hand, draft), waste: [...g.waste, draft] }, 'clerk', env)
}
function hangFrom(g: Game, draft: number, env: Env): Game {
  if (g.phase !== 'clerk' || !g.hand.includes(draft)) return g
  return hang({ ...g, waste: [...g.waste, ...without(g.hand, draft)] }, draft, env)
}

/** Books the winners the moment a game ends. */
function put(s: GeheimratState, g: Game): GeheimratState {
  if (g === s.round) return s
  if (g.phase !== 'over' || s.round?.phase === 'over') return { ...s, round: g }
  const wins = { ...s.wins }
  for (const { id } of s.players) if (g.ids.includes(id) && (g.roles[id] === 'local') === (g.winner === 'local')) wins[id] = (wins[id] ?? 0) + 1
  return { ...s, round: g, wins }
}

export const game = defineParty<GeheimratState, GeheimratView, GeheimratIntent>({
  id: 'geheimrat',
  min: 5,
  max: 10,
  create: () => ({ round: null, away: {}, wins: {} }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId
    const g = s.round
    if (i.type === 'start') return host && !g ? deal(s, env) : s
    if (i.type === 'again') return host && g?.phase === 'over' ? deal(s, env) : s
    if (i.type === 'lobby') return host && g ? { ...s, round: null } : s
    if (!g) return s
    if (i.type === 'skip') return host && g.phase !== 'over' ? put(s, push(g, env)) : s
    if (!alive(g).includes(by)) return s
    const mayor = by === g.mayor
    switch (i.type) {
      case 'ready': {
        if (g.phase !== 'reveal' || g.ready.includes(by)) return s
        return settle(put(s, { ...g, ready: [...g.ready, by] }), env)
      }
      case 'nominate':
        return mayor ? put(s, nominate(g, i.target, env)) : s
      case 'vote':
        if (g.phase !== 'vote' || typeof i.yes !== 'boolean' || (Object.hasOwn(g.votes, by) && g.votes[by] === i.yes)) return s
        return settle(put(s, { ...g, votes: { ...g.votes, [by]: i.yes } }), env)
      case 'drop':
        return mayor ? put(s, drop(g, i.draft, env)) : s
      case 'pass':
        return by === g.clerk ? put(s, hangFrom(g, i.draft, env)) : s
      case 'stove':
        return by === g.clerk && g.phase === 'clerk' && g.prussian.length >= STOVE && !g.refused ? put(s, at(g, 'veto', env)) : s
      case 'answer':
        if (!mayor || g.phase !== 'veto' || typeof i.yes !== 'boolean') return s
        return put(s, i.yes ? burn(g, env) : at({ ...g, refused: true }, 'clerk', env))
      case 'target':
        return mayor ? put(s, use(g, i.target, env)) : s
      case 'on':
        if (!mayor) return s
        if (g.phase === 'power' && g.power === 'drawer') return put(s, nextMayor(g, env))
        return g.phase === 'powered' && g.power === 'papers' ? put(s, afterPower(g, env)) : s
      default:
        return s
    }
  },

  tick: (s, env) => {
    const g = s.round
    if (!g || g.phase === 'over') return s
    if (g.endsAt !== null && env.now >= g.endsAt) return put(s, push(g, env))
    if (g.phase === 'reveal' || g.phase === 'vote') return settle(s, env)
    const [who] = movers(g)
    const gone = who && s.away[who] !== undefined && env.now - Math.max(s.away[who], g.since) >= GONE
    return gone ? put(s, push(g, env)) : s
  },

  inRound: (s, id) => !!s.round && s.round.phase !== 'over' && s.round.ids.includes(id),

  removed: (s, id, env) => {
    const wins = Object.fromEntries(Object.entries(s.wins).filter(([k]) => k !== id))
    const next = { ...s, wins }
    const g = s.round
    if (!g || g.phase === 'over' || !alive(g).includes(id)) return next
    const out: Game = { ...g, out: [...g.out, id] }
    if (g.roles[id] === 'geheimrat') return put(next, over(out, 'local', 'left', env))
    if (alive(out).length < 3) return put(next, over(out, 'prussian', 'left', env))
    // In the middle of their term: the drafts go back, the next one is on. An election that was
    // already counted or a decree that already hangs only needs to run its course.
    const between = g.phase === 'reveal' || g.phase === 'decree' || (g.phase === 'counted' && !last(g).elected) || (g.phase === 'powered' && g.power !== 'papers')
    if (between || (id !== g.mayor && id !== g.clerk)) return put(next, { ...out, ready: out.ready.filter((x) => x !== id) })
    // After the decree the clerk is no longer needed.
    if (id === g.clerk && (g.phase === 'power' || g.phase === 'powered')) return put(next, out)
    return put(next, nextMayor({ ...out, waste: g.power === 'drawer' ? g.waste : [...g.waste, ...g.hand] }, env))
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away }
  },

  view: (s, me) => ({ wins: s.wins, round: s.round && viewOf(s.round, me) }),
})

/** Nobody left to wait for: go on. Those offline get a moment to come back. */
function settle(s: GeheimratState, env: Env): GeheimratState {
  const g = s.round!
  if (g.phase !== 'reveal' && g.phase !== 'vote') return s
  const wait = movers(g).filter((id) => online(s, id) || env.now - Math.max(s.away[id] ?? 0, g.since) < GONE)
  // A vote nobody took part in is not a vote.
  return wait.length || (g.phase === 'vote' && !Object.keys(g.votes).length && alive(g).some((id) => online(s, id))) ? s : put(s, push(g, env))
}

function viewOf(g: Game, me: PlayerId): RoundView {
  const { roles, votes, drawer, waste: _w, hand, read, turn: _t, chain: _c, ...open } = g
  const role = Object.hasOwn(roles, me) ? roles[me] : null
  const end = g.phase === 'over'
  const knows = role === 'preiss' || (role === 'geheimrat' && knowsHelpers(g.ids.length))
  const known: Record<PlayerId, Role> = {}
  for (const id of g.ids) if (end || id === me || (knows && roles[id] !== 'local')) known[id] = roles[id]
  const papers: Record<PlayerId, Side> = {}
  for (const r of read) if (r.by === me) papers[r.who] = roles[r.who] === 'local' ? 'local' : 'prussian'
  const holds =
    (me === g.mayor && (g.phase === 'mayor' || (g.phase === 'power' && g.power === 'drawer'))) ||
    // While the mayor thinks about the stove, both know what would burn.
    (me === g.clerk && (g.phase === 'clerk' || g.phase === 'veto')) ||
    (me === g.mayor && g.phase === 'veto')
  return {
    ...open,
    role,
    known,
    papers,
    voted: g.phase === 'vote' ? Object.keys(votes) : [],
    myVote: g.phase === 'vote' && Object.hasOwn(votes, me) ? votes[me] : null,
    hand: holds ? hand : [],
    drawerLeft: drawer.length,
    choice: g.phase === 'nominate' ? candidates(g) : g.phase === 'power' && g.power !== 'drawer' ? targets(g) : [],
    powers: powers(g.ids.length),
  }
}
