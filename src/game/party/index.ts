// Finds the party games: every folder in src/game with a `game.ts` that
// exports `game`. Adding one touches no shared file.
import type { PartyGame } from './party'

const found = import.meta.glob<{ game: PartyGame }>('../*/game.ts', { eager: true })

export const PARTY_GAMES: PartyGame[] = Object.values(found)
  .map((m) => m.game)
  .sort((a, b) => a.id.localeCompare(b.id))

export const partyGame = (id: string | undefined) => PARTY_GAMES.find((g) => g.id === id)
