// What people at this table call things, and how the screens explain them.
import { type Card, RANK_NAME, type Rank, SUIT_NAME, type Suit } from '../../game/schafkopf/cards'
import type { TableView } from '../../game/watten/game'
import { type Level, partnerOf, type SignKind, teamOf } from '../../game/watten/rules'

const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']
export const word = (n: number) => NUMBERS[n] ?? String(n)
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

export const rankName = (r: Rank) => RANK_NAME[r]
export const suitName = (s: Suit) => SUIT_NAME[s]
export const cardTitle = (c: Card) => `${SUIT_NAME[c[0] as Suit]}-${RANK_NAME[c[1] as Rank]}`

/** "You", "Vroni" */
export const at = (t: TableView, seat: number) => (seat === t.me ? 'You' : t.chairs[seat].name)
/** "Wiggerl bids", "You bid" */
export const does = (t: TableView, seat: number, verb: string) => `${at(t, seat)} ${verb}${seat === t.me ? '' : 's'}`
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])
export const everyone = (t: TableView, seats: number[]) => list(seats.map((s) => at(t, s)))

/** One line that answers: what do I do now, or for whom are we waiting? */
export function status(t: TableView, target: number): { text: string; mine: boolean } {
  const me = t.me, mine = (text: string) => ({ text, mine: true }), other = (text: string) => ({ text, mine: false })
  if (t.stage === 'done') return other(Math.max(...t.scores) >= target ? 'That decides the match' : `${at(t, (t.dealer + 1) % 4)} ${(t.dealer + 1) % 4 === me ? 'deal' : 'deals'} next`)
  if (t.bid) {
    const { bid } = t
    const theirs = bid.by === null ? null : at(t, bid.by)
    if (me === null || bid.team === teamOf(me)) return other(`${everyone(t, t.waiting)} ${t.waiting.length > 1 || t.waiting[0] === me ? 'have' : 'has'} to answer…`)
    if (t.folds.includes(partnerOf(me)) && !t.folds.includes(me)) return mine(`${at(t, partnerOf(me))} wants to fold. You too?`)
    if (t.folds.includes(me)) return other(`Will ${at(t, partnerOf(me))} fold, too?`)
    return mine(theirs ? `${theirs} bids ${word(bid.to)}. Are you in?` : `You need 2 more, so this deal counts ${bid.to}. In?`)
  }
  const who = at(t, t.turn), my = t.turn === me
  if (t.stage === 'schlag') {
    if (t.asked === 'open') return my ? mine(`${at(t, (t.dealer + 1) % 4)} asks for new cards for you both`) : other(`${who} may allow new cards…`)
    return my ? mine('Name the Schlag: a rank you hold') : other(`${who} names the Schlag…`)
  }
  if (t.stage === 'farbe') return my ? mine('Name the Farbe, the trump suit') : other(`${who} names the Farbe…`)
  if (!my) return other(`${who} ${t.trick.length % 4 ? 'plays' : 'leads'}…`)
  if (t.hand && t.legal.length < t.hand.length) return mine('Trumpf oder Kritisch! Play one of those')
  return mine(t.trick.length % 4 ? 'Your card. A crown takes the trick' : 'You lead. Any card')
}
