// What the screens call things, and the minutes of the council in plain words.
import { textOf } from '../../game/geheimrat/decrees'
import type { GeheimratView, Power, Role, Term } from '../../game/geheimrat/game'

export const nameIn = (v: GeheimratView, id: string | null | undefined): string =>
  v.players.find((p) => p.id === id)?.name ?? (id && v.round && Object.hasOwn(v.round.names, id) ? v.round.names[id] : 'Somebody')
export const list = (a: string[]) => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)

export const ROLE: Record<Role, { name: string; you: string; goal: string }> = {
  local: {
    name: 'Local',
    you: 'You were born here, and so was your cow.',
    goal: 'Get five white-blue decrees onto the maypole, or put the Geheimrat on the train to Berlin.',
  },
  preiss: {
    name: 'Preiß',
    you: 'The moustache is glued on. The Lederhosen are rented.',
    goal: 'Get six Prussian decrees through, or have the Geheimrat elected clerk once three of them hang. Nobody may notice.',
  },
  geheimrat: {
    name: 'Geheimrat',
    you: 'Sent from Berlin to bring order to this village.',
    goal: 'Look like a local. Once three Prussian decrees hang, you win by being elected clerk. If they buy you a ticket home, you lose.',
  },
}

export const POWER: Record<Power, { name: string; does: string; ask: (mayor: string) => string }> = {
  drawer: { name: 'The drawer', does: 'The mayor looks at the next three drafts.', ask: (m) => `${m} looks into the drawer` },
  papers: { name: 'Papers, please', does: 'The mayor learns which side somebody is on.', ask: (m) => `${m} wants to see somebody’s papers` },
  chain: { name: 'The chain', does: 'The mayor chooses who is mayor next.', ask: (m) => `${m} hands over the chain of office` },
  ticket: { name: 'Ticket to Berlin', does: 'The mayor sends somebody away, one way.', ask: (m) => `${m} has bought a ticket to Berlin` },
}

/** One term in the minutes. */
export function minutes(v: GeheimratView, t: Term): string[] {
  const n = (id: string | null) => nameIn(v, id)
  const out = [`${n(t.mayor)} proposed ${n(t.clerk)}: ${t.elected ? 'elected' : 'not elected'}, ${t.yes.length} to ${t.no.length}.`]
  if (t.no.length && t.yes.length) out.push(`Naa: ${list(t.no.map(n))}.`)
  if (t.burnt) out.push('Both drafts went into the stove.')
  if (t.decree !== null) out.push(`${t.stammtisch ? 'The Stammtisch lost patience and nailed up' : 'Decree'}: “${textOf(t.decree)}”`)
  if (t.power) {
    const who = n(t.power.target)
    out.push(
      t.power.kind === 'drawer' ? `${n(t.mayor)} looked into the drawer.`
      : t.power.kind === 'papers' ? `${n(t.mayor)} read ${who}’s papers.`
      : t.power.kind === 'chain' ? `${n(t.mayor)} handed the chain to ${who}.`
      : `${n(t.mayor)} sent ${who} to Berlin.${v.round!.phase === 'powered' ? '' : v.round!.ending === 'train' && t === v.round!.terms[v.round!.terms.length - 1] ? ' It was the Geheimrat.' : ' It was not the Geheimrat.'}`,
    )
  }
  return out
}
