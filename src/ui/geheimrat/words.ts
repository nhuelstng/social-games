// What the screens call things (looked up where it is drawn), and the minutes of the council in plain words.
import { listOf, t } from '../../lang'
import { textOf } from '../../game/geheimrat/decrees'
import type { GeheimratView, Power, Role, Term } from '../../game/geheimrat/game'

export const nameIn = (v: GeheimratView, id: string | null | undefined): string =>
  v.players.find((p) => p.id === id)?.name ?? (id && v.round && Object.hasOwn(v.round.names, id) ? v.round.names[id] : t('Somebody'))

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

export const POWER: Record<Power, { name: string; does: string }> = {
  drawer: { name: 'The drawer', does: 'The mayor looks at the next three drafts.' },
  papers: { name: 'Papers, please', does: 'The mayor learns which side somebody is on.' },
  chain: { name: 'The chain', does: 'The mayor chooses who is mayor next.' },
  ticket: { name: 'Ticket to Berlin', does: 'The mayor sends somebody away, one way.' },
}
/** What the others read while the mayor decides. */
export const ask = (p: Power, mayor: string) =>
  t(
    p === 'drawer' ? '{mayor} looks into the drawer' : p === 'papers' ? '{mayor} wants to see somebody’s papers' : p === 'chain' ? '{mayor} hands over the chain of office' : '{mayor} has bought a ticket to Berlin',
    { mayor },
  )

/** One term in the minutes. */
export function minutes(v: GeheimratView, x: Term): string[] {
  const n = (id: string | null) => nameIn(v, id)
  const out = [t(x.elected ? '{mayor} proposed {clerk}: elected, {yes} to {no}.' : '{mayor} proposed {clerk}: not elected, {yes} to {no}.', { mayor: n(x.mayor), clerk: n(x.clerk), yes: x.yes.length, no: x.no.length })]
  if (x.no.length && x.yes.length) out.push(t('Naa: {names}.', { names: listOf(x.no.map(n)) }))
  if (x.burnt) out.push(t('Both drafts went into the stove.'))
  if (x.decree !== null) out.push(t(x.stammtisch ? 'The Stammtisch lost patience and nailed up: “{decree}”' : 'Decree: “{decree}”', { decree: t(textOf(x.decree)) }))
  if (x.power) {
    const who = { mayor: n(x.mayor), who: n(x.power.target) }
    const { phase, ending, terms } = v.round!
    out.push(
      x.power.kind === 'drawer' ? t('{mayor} looked into the drawer.', who)
      : x.power.kind === 'papers' ? t('{mayor} read {who}’s papers.', who)
      : x.power.kind === 'chain' ? t('{mayor} handed the chain to {who}.', who)
      : t('{mayor} sent {who} to Berlin.', who) + (phase === 'powered' ? '' : ` ${t(ending === 'train' && x === terms[terms.length - 1] ? 'It was the Geheimrat.' : 'It was not the Geheimrat.')}`),
    )
  }
  return out
}
