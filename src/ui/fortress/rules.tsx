import { t } from '../../lang'
import { rich } from '../../lang/rich'

export function Rules() {
  return (
    <>
      <ol>
        <li>{t('People come to the fire in front of your keep and take whatever work there is. You only build; they do the rest.')}</li>
        <li>{t('Everything they make is carried to the stockpile, the granary or the barracks. Short ways make a rich castle.')}</li>
        <li>{t('Above a mood of 50 people come, below it they leave. Tap the face to see why, and to set taxes and rations.')}</li>
        <li>{t('Wheat becomes flour becomes bread. Hops become beer becomes a full tavern. And, at the gatehouse, beer soup on uninvited guests.')}</li>
        <li>{t('Weapons and gold turn somebody without work into a soldier. Archers belong on walls and towers: up there they shoot further and are hard to hit.')}</li>
        <li>{t('Stairs are in towers and gatehouses. Everybody else needs a ladder.')}</li>
        <li>{t('If the lord falls, the castle is lost. Hold it until the last wave is beaten, or be the last lord standing.')}</li>
      </ol>
      <p>{rich('<b>Touch:</b> tap to pick, tap again to send. Twice on a soldier picks all of the same kind. Drag to look around, hold and drag to draw a frame. For a wall, tap its beginning, then its end, then the end once more.')}</p>
      <p>{rich('<b>Mouse:</b> left button picks, builds or draws a frame, right button sends. Wheel to zoom, WASD or the edge to look around. B: build, F: all soldiers, M: household, G: stores, H: keep, 1 to 9: buttons, Esc: never mind.')}</p>
    </>
  )
}
