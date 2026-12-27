import type { SkView } from '../../game/schafkopf/types'
import './schafkopf.css'

export function Rules({ view }: { view?: SkView | null }) {
  const s = view?.settings
  return (
    <div className="sk-rules">
      <p>
        Four players, 32 cards, 8 each. Whoever wins a trick leads the next. Follow the suit that was led; trumps count
        as one suit. Card points: Sau 11, Zehn 10, König 4, Ober 3, Unter 2. There are 120 in the deck, and the playing
        side needs 61.
      </p>
      <p>
        <b>Trumps</b> in a Sauspiel and Solo are the four Ober, then the four Unter (Eichel, Gras, Herz, Schellen), then
        Herz (or the Solo suit). In a Wenz only the Unter are trumps.
      </p>
      <p>
        <b>Sauspiel:</b> call a Sau you don't hold, in a suit you do hold. Whoever has it plays with you, secretly. They
        must play it the first time its suit is led. <b>Wenz</b> and <b>Solo</b> are played alone against three.{' '}
        <b>Tout</b> means taking every trick, for double. <b>Sie</b> (all Ober and Unter) wins at once.
      </p>
      <p>
        <b>Paying:</b> a Sauspiel costs {s?.tariff.base ?? 10}, a Solo {s?.tariff.solo ?? 50}, plus {s?.tariff.base ?? 10}{' '}
        each for Schneider (under 31), Schwarz (no trick) and every Laufender (unbroken top trumps, from 3; Wenz from 2).
        Knocking, Kontra and Re each double it.
      </p>
      {s && (
        <p>
          <b>At this table:</b> when nobody plays, {s.nobodyPlays === 'ramsch' ? 'it’s Ramsch (most points pays)' : 'the cards are thrown in'}
          . Knocking {s.klopfen ? 'on' : 'off'}, Kontra and Re {s.kontra ? 'on' : 'off'}, Geier and Farbwenz{' '}
          {s.extraGames ? 'allowed' : 'not played'}.
        </p>
      )}
    </div>
  )
}
