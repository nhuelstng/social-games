// What people at this table call things, and how the screens explain them.
import { listOf, look, t } from '../../lang'
import { type Card, RANK_NAME, type Rank, SUIT_NAME, type Suit } from '../../game/schafkopf/cards'
import type { TableView } from '../../game/watten/game'
import { type Level, partnerOf, type SignKind, teamOf } from '../../game/watten/rules'

export const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']
export const word = (n: number) => (NUMBERS[n] ? look(NUMBERS[n]) : String(n))
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export const LEVEL: Record<Level, string> = { maxi: 'Maxi', belli: 'Belli', spitz: 'Spitz', rechte: 'Rechte', schlag: 'Schlag', trump: 'Trump', plain: 'plain' }
/** Four strengths, four colours, everywhere the same. */
export const groupOf = (l: Level) => (l === 'maxi' || l === 'belli' || l === 'spitz' ? 'krit' : l)

export interface SignWords {
  /** What the face does. */
  does: string
  /** What it says. */
  says: string
  chip: string
}
export const SIGN: Record<SignKind, SignWords> = {
  maxi: { does: 'Kiss the air', says: 'I have the Maxi', chip: 'Maxi' },
  belli: { does: 'Wink right', says: 'I have the Belli', chip: 'Belli' },
  spitz: { does: 'Wink left', says: 'I have the Spitz', chip: 'Spitz' },
  rechte: { does: 'Wrinkle nose', says: 'I have the Rechte', chip: 'Rechte' },
  schlag: { does: 'Shrug', says: 'I have a Schlag', chip: 'Schlag' },
  trumps: { does: 'Drum fingers', says: 'I have two trumps or more', chip: '2+ trumps' },
  blank: { does: 'Look up', says: 'My cards are bad', chip: 'bad cards' },
  scratch: { does: 'Scratch nose', says: 'It only itches', chip: 'an itch' },
}

export const rankName = (r: Rank) => look(RANK_NAME[r])
export const suitName = (s: Suit) => look(SUIT_NAME[s])
export const cardTitle = (c: Card) => `${suitName(c[0] as Suit)}-${rankName(c[1] as Rank)}`

/** "You", "Vroni" */
export const at = (tb: TableView, seat: number) => (seat === tb.me ? t('You') : tb.chairs[seat].name)
export const everyone = (tb: TableView, seats: number[]) => listOf(seats.map((s) => at(tb, s)), t('Someone'))

/** One line that answers: what do I do now, or for whom are we waiting? */
export function status(tb: TableView, target: number): { text: string; mine: boolean } {
  const me = tb.me, mine = (text: string) => ({ text, mine: true }), other = (text: string) => ({ text, mine: false })
  if (tb.stage === 'done') return other(Math.max(...tb.scores) >= target ? t('That decides the match') : (tb.dealer + 1) % 4 === me ? t('You deal next') : t('{name} deals next', { name: at(tb, (tb.dealer + 1) % 4) }))
  if (tb.bid) {
    const { bid } = tb
    const theirs = bid.by === null ? null : at(tb, bid.by)
    if (me === null || bid.team === teamOf(me)) return other(t(tb.waiting.length > 1 ? '{names} have to answer…' : '{names} has to answer…', { names: everyone(tb, tb.waiting) }))
    if (tb.folds.includes(partnerOf(me)) && !tb.folds.includes(me)) return mine(t('{name} wants to fold. You too?', { name: at(tb, partnerOf(me)) }))
    if (tb.folds.includes(me)) return other(t('Will {name} fold, too?', { name: at(tb, partnerOf(me)) }))
    return mine(theirs ? t('{name} bids {n}. Are you in?', { name: theirs, n: word(bid.to) }) : t('You need 2 more, so this deal counts {n}. In?', { n: bid.to }))
  }
  const who = at(tb, tb.turn), my = tb.turn === me
  if (tb.stage === 'schlag') {
    if (tb.asked === 'open') return my ? mine(t('{name} asks for new cards for you both', { name: at(tb, (tb.dealer + 1) % 4) })) : other(t('{name} may allow new cards…', { name: who }))
    return my ? mine(t('Name the Schlag: a rank you hold')) : other(t('{name} names the Schlag…', { name: who }))
  }
  if (tb.stage === 'farbe') return my ? mine(t('Name the Farbe, the trump suit')) : other(t('{name} names the Farbe…', { name: who }))
  if (!my) return other(t(tb.trick.length % 4 ? '{name} plays…' : '{name} leads…', { name: who }))
  if (tb.hand && tb.legal.length < tb.hand.length) return mine(t('Trumpf oder Kritisch! Play one of those'))
  return mine(t(tb.trick.length % 4 ? 'Your card. A crown takes the trick' : 'You lead. Any card'))
}
