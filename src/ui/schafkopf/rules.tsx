import type { SkView } from '../../game/schafkopf/types'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import './schafkopf.css'

export function Rules({ view }: { view?: SkView | null }) {
  const s = view?.settings
  const onOff = (on: boolean) => t(on ? 'on' : 'off')
  return (
    <div className="sk-rules">
      <p>
        {t('Four players, 32 cards, 8 each. Whoever wins a trick leads the next. Follow the suit that was led; trumps count as one suit. Card points: Sau 11, Zehn 10, König 4, Ober 3, Unter 2. There are 120 in the deck, and the playing side needs 61.')}
      </p>
      <p>
        {rich('<b>Trumps</b> in a Sauspiel and Solo are the four Ober, then the four Unter (Eichel, Gras, Herz, Schellen), then Herz (or the Solo suit). In a Wenz only the Unter are trumps.')}
      </p>
      <p>
        {rich("<b>Sauspiel:</b> call a Sau you don't hold, in a suit you do hold. Whoever has it plays with you, secretly. They must play it the first time its suit is led. <b>Wenz</b> and <b>Solo</b> are played alone against three. <b>Tout</b> means taking every trick, for double. <b>Sie</b> (all Ober and Unter) wins at once.")}
      </p>
      <p>
        {rich('<b>Paying:</b> a Sauspiel costs {base}, a Solo {solo}, plus {base} each for Schneider (under 31), Schwarz (no trick) and every Laufender (unbroken top trumps, from 3; Wenz from 2). Knocking, Kontra and Re each double it.', { base: s?.tariff.base ?? 10, solo: s?.tariff.solo ?? 50 })}
      </p>
      {s && (
        <p>
          {rich(s.nobodyPlays === 'ramsch' ? '<b>At this table:</b> when nobody plays, it’s Ramsch (most points pays).' : '<b>At this table:</b> when nobody plays, the cards are thrown in.')}{' '}
          {t('Knocking {knock}, Kontra and Re {kontra}, Geier and Farbwenz {extra}.', { knock: onOff(s.klopfen), kontra: onOff(s.kontra), extra: t(s.extraGames ? 'allowed' : 'not played') })}
        </p>
      )}
    </div>
  )
}
