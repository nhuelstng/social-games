// The computer's railway directors. They see what everybody sees: the map, the orders,
// the tills. They look for the piece of work that brings most for its price, plan it,
// and look again with what is left.
import { EDGES, reach, spot, TOWNS, townAt } from './land'
import { check, dig, express, FEAST, hoursOf, PRIZE, type Game, LATE, MOST_TRAINS, net, nothing, OPENING, payOf, type Plan, planPrice, price, type Run, type Express, share, steep, type Strip, stripPrice, stops, townsOf, TRAIN, VALUE, FARES, type Way, way, withPlan, worth } from './rules'

export interface Style {
  /** How much a town is worth beyond what it brings for sure: more orders one could take. */
  reach: number
  /** Kept in the till. */
  save: number
  /** What another train is thought to bring in a year. */
  train: number
  /** Digs tunnels as soon as there is this much left over. */
  tunnel: number
  /** 0 … 1: how glad to run on other people's track instead of building. */
  hitch: number
  /** Doesn't look at orders when it builds. */
  blind?: boolean
}
/** Directors by temper. Tests make sure that none of them is the only right way to play. */
export const STYLES = {
  steady: { reach: 0.9, save: 0, train: 6, tunnel: 30, hitch: 0.5 },
  builder: { reach: 1.8, save: 0, train: 4, tunnel: 60, hitch: 0.1 },
  hauler: { reach: 0.8, save: 0, train: 9, tunnel: 25, hitch: 0.4 },
  digger: { reach: 0.9, save: 0, train: 6, tunnel: 6, hitch: 0.4 },
} satisfies Record<string, Style>
export type Temper = keyof typeof STYLES
export const TEMPERS = Object.keys(STYLES) as Temper[]

interface Chance {
  run: Run
  way: Way
  value: number
}
/** For each order: who else could bring it this year, how fast, and how likely they are to try. */
export type Rivals = Record<number, { hours: number; likely: number }[]>
export function rivals(g: Game, seat: number): Rivals {
  const out: Rivals = Object.fromEntries(g.orders.map((o) => [o.id, []])), rich = worth(g, seat)
  g.seats.forEach((s, i) => {
    if (i === seat) return
    const can = g.orders.flatMap((o) => {
      const w = way(g.lines, i, o, 1, g.news)
      return w ? [{ id: o.id, hours: w.hours, net: payOf(o, g.news) - w.toll }] : []
    }).sort((a, b) => b.net - a.net)
    // A poorer railway wins when both are equally fast: half an hour quicker, so to speak.
    can.forEach((c, n) => out[c.id].push({ hours: c.hours + (worth(g, i) < rich ? -0.5 : 0.5), likely: n < s.trains ? 0.6 : n < s.trains + 2 ? 0.25 : 0.08 }))
  })
  return out
}
/** What each order would bring, best first. With `rng`: seen through somebody's taste. */
export function chances(g: Game, seat: number, track: Strip[], field: Rivals, rng?: () => number): Chance[] {
  const lines = withPlan(g, seat, track), out: Chance[] = []
  for (const o of g.orders) {
    const quick = way(lines, seat, o, 1, g.news)
    if (!quick) continue
    const cheap = quick.toll ? way(lines, seat, o, 0, g.news)! : quick, pay = payOf(o, g.news), taste = rng ? 0.8 + 0.4 * rng() : 1
    const best = ([[1, quick], [0, cheap]] as const).map(([fast, w]) => {
      const win = field[o.id].reduce((p, r) => (r.hours < w.hours ? p * (1 - r.likely) : p), 1)
      return { run: { order: o.id, fast }, way: w, value: (LATE + (pay - w.toll - LATE) * win) * taste }
    }).sort((a, b) => b.value - a.value)[0]
    if (best.value > 0) out.push(best)
  }
  return out.sort((a, b) => b.value - a.value)
}

export function plan(g: Game, seat: number, style: Style, rng: () => number): Plan {
  const left = g.years - g.year + 1, me = g.seats[seat], out = nothing()
  const taste = EDGES.map(() => 0.9 + rng() * 0.25)
  const budget = () => me.money - style.save - planPrice(g, seat, out)
  const opened = new Set(Object.keys(g.lines).flatMap((e) => townsOf([EDGES[Number(e)].a, EDGES[Number(e)].b])))
  const there = stops(g), field = rivals(g, seat)
  const total = (l: Chance[], n: number) => l.slice(0, n).reduce((s, x) => s + x.value, 0)

  interface Work {
    track: Strip[]
    buy: boolean
    cost: number
    gain: number
  }
  /** The missing sections from `from` to a point, cheapest first choice. */
  const survey = (from: Iterable<number>, track: Strip[]) => {
    const have = new Set(track.map((s) => s.e))
    const r = reach(from, (e) => (have.has(e) || g.lines[e]?.o.includes(seat) ? 0.01 : (g.lines[e] ? share(g, e) + 0.3 : price(e, 0, g.news)) * taste[e]))
    return { far: r.far, strips: (to: number): Strip[] => r.path(to).filter((e) => !have.has(e) && !g.lines[e]?.o.includes(seat)).map((e) => ({ e, t: 0 as const })) }
  }
  const bill = (track: Strip[]) => track.reduce((n, s) => n + stripPrice(g, s), 0)
  /** The fastest of the others on each express line, today. */
  const pace = g.express.map((x) => Math.min(...g.seats.map((_, i) => (i === seat ? Infinity : (express(g.lines, i, x)?.hours ?? Infinity)))))
  /** What the prizes are worth with these lines. Early in the game a lead there means little. */
  const hopes = (lines: Game['lines']) => g.express.reduce((n, x, i) => {
    const mine = express(lines, seat, x)?.hours
    if (mine === undefined) return n
    const lead = Math.min(pace[i], mine + 6) - mine, sure = 1 / (0.6 + (left - 1) * 0.5)
    return n + (PRIZE * (left > 5 ? 0.5 : left > 3 ? 0.7 : 0.9)) / (1 + Math.exp(-(lead - 0.3) * sure))
  }, 0)
  /** Track for an express line, the dearer the more an hour is worth. Own old track can be dug through. */
  const race = (x: Express, hour: number, track: Strip[]) => {
    const lines = withPlan(g, seat, track), quiet = { k: 'quiet' } as const
    const how = EDGES.map((edge, e): { cost: number; strip: Strip | null } => {
      const l = lines[e], old = g.lines[e], own = l?.o.includes(seat), slow = hour * hoursOf(e, l?.t ?? 0, quiet)
      if (own) {
        const tunnel = steep(edge) && !l.t && old?.o.includes(seat) ? dig(e, g.news) + hour : Infinity
        return tunnel < slow ? { cost: tunnel, strip: { e, t: 1 } } : { cost: slow, strip: null }
      }
      if (l) return { cost: share(g, e) + slow, strip: { e, t: 0 } }
      const over = price(e, 0, g.news) + slow, through = steep(edge) ? price(e, 1, g.news) + hour : Infinity
      return through < over ? { cost: through, strip: { e, t: 1 } } : { cost: over, strip: { e, t: 0 } }
    })
    return reach([TOWNS[x.a].at], (e) => how[e].cost).path(TOWNS[x.b].at).flatMap((e) => how[e].strip ?? [])
  }
  /** In an order in which every strip touches the line. What can't be joined is left out. */
  const knit = (from: Set<number>, strips: Strip[]) => {
    const have = new Set(from), out: Strip[] = [], rest = [...strips]
    for (;;) {
      const i = have.size ? rest.findIndex((s) => have.has(EDGES[s.e].a) || have.has(EDGES[s.e].b)) : 0
      if (i < 0 || !rest.length) return out
      const [s] = rest.splice(i, 1)
      out.push(s)
      have.add(EDGES[s.e].a).add(EDGES[s.e].b)
    }
  }

  for (let round = 0; round < 12; round++) {
    const mine = net({ lines: withPlan(g, seat, out.track) }, seat), cash = budget()
    const trains = me.trains + (out.buy ? 1 : 0), now = chances(g, seat, out.track, field), base = total(now, trains), hoped = hopes(withPlan(g, seat, out.track))
    const works: Work[] = []
    const consider = (track: Strip[]) => {
      if (!track.length) return
      const cost = bill(track)
      if (cost > cash) return
      const points = new Set(track.flatMap((s) => [EDGES[s.e].a, EDGES[s.e].b]))
      let gain = 0
      for (const p of points) {
        const t = townAt(p)
        if (t < 0 || mine.has(p)) continue
        const k = TOWNS[t].city ? 'city' : 'town'
        gain += VALUE[k] + (FARES[k] / (1 + there[t].filter((i) => i !== seat).length)) * left * 0.9 + (left - 1) * style.reach + (opened.has(t) ? 0 : OPENING * 0.8)
      }
      gain += hopes(withPlan(g, seat, [...out.track, ...track])) - hoped
      if (!style.blind) gain += total(chances(g, seat, [...out.track, ...track], field), trains) - base
      works.push({ track, buy: false, cost, gain })
    }
    if (!mine.size) {
      // The first line: along one of the orders, or from a big town to its neighbour.
      for (const o of g.orders) consider(survey([TOWNS[o.from].at], []).strips(TOWNS[o.to].at))
      TOWNS.forEach((t) => {
        const s = survey([t.at], [])
        TOWNS.forEach((u) => u !== t && s.far[u.at] < cash && rng() < 0.3 && consider(s.strips(u.at)))
      })
    } else {
      const s = survey(mine, out.track)
      TOWNS.forEach((t) => mine.has(t.at) || (s.far[t.at] <= cash * 1.2 && consider(s.strips(t.at))))
      if (!style.blind)
        for (const o of g.orders) {
          const ends = [TOWNS[o.from].at, TOWNS[o.to].at]
          if (ends.some((n) => s.far[n] > cash * 1.2) || ends.every((n) => mine.has(n))) continue
          const first = s.strips(ends[0]), then = survey([...mine, ...first.flatMap((x) => [EDGES[x.e].a, EDGES[x.e].b])], [...out.track, ...first]).strips(ends[1])
          consider([...first, ...then])
        }
    }
    if (mine.size && !style.blind) for (const x of g.express) for (const hour of [2, 6, 12, 25]) consider(knit(mine, race(x, hour, out.track)))
    if (me.trains < MOST_TRAINS && !out.buy && mine.size && TRAIN[me.trains] <= cash)
      works.push({ track: [], buy: true, cost: TRAIN[me.trains], gain: total(now, trains + 1) - base + (left - 1) * style.train })
    const best = works.filter((w) => w.gain > w.cost * (1 + style.hitch * 0.15)).sort((a, b) => (b.gain - b.cost) / (b.cost + 5) - (a.gain - a.cost) / (a.cost + 5))[0]
    if (!best) break
    out.track.push(...best.track)
    if (best.buy) out.buy = true
  }

  // Money to spare: through the mountain instead of over it.
  for (const s of out.track) {
    if (s.t || !steep(EDGES[s.e]) || g.lines[s.e]) continue
    const more = price(s.e, 1, g.news) - price(s.e, 0, g.news)
    if (left > 1 && budget() - more >= style.tunnel) s.t = 1
  }
  // The King: a bid nobody can read. Never more than anybody else could spend, and never more than it could bring.
  if (left === 1) {
    const rich = Math.max(...g.seats.map((s, i) => (i === seat ? 0 : s.money)))
    out.feast = Math.max(0, Math.floor(Math.min(budget(), rich + 1, FEAST[0] * 0.95 * rng() ** ((g.seats.length - 1) / 2.5))))
  }
  const trains = me.trains + (out.buy ? 1 : 0)
  out.runs = chances(g, seat, out.track, field, rng).slice(0, trains).map((c) => c.run)
  if (check(g, seat, out)) return nothing()
  return out
}

/** The cheapest way from any of `from` to a point, building what is missing. For the surveyor on the screen. All sections, those that are there already included. */
export function trace(g: Pick<Game, 'lines' | 'news'>, seat: number, track: Strip[], from: Iterable<number>, to: number): number[] {
  const have = new Set(track.map((s) => s.e)), goal = spot(to)
  return reach(from, (e) => {
    if (have.has(e) || g.lines[e]?.o.includes(seat)) return 0.001
    // Of two ways that cost the same, the one that looks straighter.
    const p = spot(EDGES[e].a), q = spot(EDGES[e].b)
    return (g.lines[e] ? share(g, e) : price(e, 0, g.news)) + 0.001 * Math.hypot((p.x + q.x) / 2 - goal.x, (p.y + q.y) / 2 - goal.y)
  }).path(to)
}
/** Only the sections one has to pay for. */
export function survey(g: Pick<Game, 'lines' | 'news'>, seat: number, track: Strip[], from: Iterable<number>, to: number): Strip[] {
  const have = new Set(track.map((s) => s.e))
  return trace(g, seat, track, from, to).filter((e) => !have.has(e) && !g.lines[e]?.o.includes(seat)).map((e) => ({ e, t: 0 }))
}
