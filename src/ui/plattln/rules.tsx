import { t } from '../../lang'
import { rich } from '../../lang/rich'

export function Rules() {
  return (
    <>
      <p>{t('Slaps come down towards the line. Tap the pad below when they get there.')}</p>
      <ul>
        <li>{rich('<b>Shoes</b> are on the outside, <b>thighs</b> on the inside. On “easy” there is only left and right.')}</li>
        <li>{rich('A long bar is a <b>clap</b>: tap any pad.')}</li>
        <li>{t('The closer to the beat, the more points. Slaps nobody asked for cost some.')}</li>
        <li>{rich('Three times in a song somebody <b>makes up a figure</b>: four bars of whatever they like. Both hands at once make a clap. Two bars later the others see it, and then everybody has to dance it.')}</li>
        <li>{t('If it’s yours, make it hard for them, but not for yourself: for everybody who copies it worse than you do, you get 25 extra points.')}</li>
      </ul>
      <p>{t('On a keyboard: D, F, J, K, or the arrow keys. Space claps.')}</p>
      <p>{t('A Schuhplattler is the dance from Upper Bavaria in which you slap your own thighs, knees and soles, to impress somebody. It works about half the time.')}</p>
    </>
  )
}
