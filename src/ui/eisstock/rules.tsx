import { t } from '../../lang'
import { rich } from '../../lang/rich'

export function Rules() {
  return (
    <>
      <p>{rich('Slide your Stock as near to the <b>Daube</b>, the small block of wood, as you can.')}</p>
      <ul>
        <li>{rich('<b>Pull back</b> anywhere on the ice: that aims, like a sling, and the further back, the further it goes. The band shows how far.')}</li>
        <li>{rich('<b>Flick forward</b> to let go. A quick flick lands at the far end of the band, a gentle one at the near end.')}</li>
        <li>{rich('Let the flick <b>bend</b> to one side, and the Stock curls that way, most of all at the end.')}</li>
        <li>{t('Whoever doesn’t lie best throws next. That can be several times in a row.')}</li>
        <li>{rich('When all are thrown, the nearest Stock in the house gets <b>3 points</b>, and each other one of that colour <b>2</b>, up to the first of another colour. If more than two play for themselves, the second best gets 1.')}</li>
        <li>{t('The Daube can be knocked about too. If it leaves the house, it goes back to the cross.')}</li>
        <li>{rich('While others aim, you have a <b>broom</b>: one tap on the ice makes it faster there, for this throw. Good for your own team, and good against the others.')}</li>
      </ul>
      <p>{t('On a keyboard: arrows aim, Q and E give it spin. Hold space, let go at the right moment.')}</p>
      <p>{t('At home on the lakes and village ponds of Upper Bavaria, where the ice only has to hold and the losers pay.')}</p>
    </>
  )
}
