import { t } from '../../lang'
import { rich } from '../../lang/rich'

export function Rules() {
  return (
    <>
      <ol>
        <li>{t('Villagers gather food, wood and salt and carry it to the village square or a barn. Keep raising more of them.')}</li>
        <li>{t('In the Wirtshaus they tell stories. That earns lore, which pays for your creature and your miracle. Shrines on the map earn lore too.')}</li>
        <li>{t('Farmhouses have the beds. No beds, no new people.')}</li>
        <li>{t('At the square you move on through four ages. Each brings new buildings and fighters.')}</li>
        <li>{t('Pitchforks beat riders, riders beat shooters, shooters beat pitchforks. Cannons beat buildings, priests beat creatures.')}</li>
        <li>{t('Lose your last village square and you are out. In the Time of Kings you can also win by building your wonder and keeping it for three minutes.')}</li>
      </ol>
      <p>{rich('<b>Touch:</b> tap to pick, tap again to send. Twice on somebody picks all of their kind. Drag to look around, hold and drag to draw a frame.')}</p>
      <p>{rich('<b>Mouse:</b> left button picks or draws a frame, right button sends. Wheel to zoom, WASD or the edge to look around. H: home, I: idle villager, F: all fighters, 1 to 9: buttons, Esc: never mind.')}</p>
    </>
  )
}
