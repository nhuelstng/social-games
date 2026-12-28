import { ABILITY, type Ability, card, CARDS } from '../../game/gwand/cards'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { Glyph } from './bits'
import { does } from './talk'
import './gwand.css'

export function Rules() {
  return (
    <div className="gw-rules">
      <p>{t('Every guest at your tables has a number. The higher sum wins the round. Two rounds win the game. Each round you lose costs a trouser button, and you know what holds up your trousers.')}</p>
      <ol>
        <li>{t('You get ten cards for the whole game. Only a few of them bring new ones from your deck, so don\'t spend them all at once.')}</li>
        <li>{t('Take turns: play one card, call your leader (once per game), or pass.')}</li>
        <li>{t('Whoever passes is out until the next round. The other may go on alone. Passing at the right moment is the whole art.')}</li>
        <li>{t('When both have passed, you count. Then everybody goes home and the next round starts with an empty table.')}</li>
      </ol>
      <p>
        {t('Guests sit at the Stammtisch, on the Tanzboden or with the Musi. Their number turns green or red when something helps or hurts them.')}
      </p>
      <ul>
        {(Object.keys(ABILITY) as Ability[]).map((a) => (
          <li key={a}>
            <Glyph a={a} />
            <b>{t(ABILITY[a].name)}:</b> {t(ABILITY[a].text)}
          </li>
        ))}
      </ul>
      <p>
        {rich('<b>Prominenz</b> has a golden edge. No weather, no Prosit and no Watschn touches them, and nobody can call them back. Only a roast works.')}
      </p>
      <p>{t('Then there are cards that are not guests:')}</p>
      <ul>
        {Object.keys(CARDS).filter((c) => !['guest', 'weather'].includes(card(c).kind)).map((c) => (
          <li key={c}>
            <b>{t(card(c).name)}:</b> {does(card(c))}
          </li>
        ))}
        <li>
          {rich('<b>Bad weather:</b> everybody in one row drops to 1, on both sides, until the round is over. Only Franken lose no more than half.')}
        </li>
      </ul>
      <p>{t('Tap a card to see what it does. Tap somebody\'s crest to see their club and who has gone home.')}</p>
    </div>
  )
}
