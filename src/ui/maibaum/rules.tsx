import { t } from '../../lang'

export function Rules() {
  return (
    <>
      <p>{t('One village steals, the other keeps watch. Then you swap. Whoever takes home more crates of beer wins.')}</p>
      <h4>{t('Thieves')}</h4>
      <ol>
        <li>{t('Push the stick gently (or hold Shift) and nobody hears you. Running is loud.')}</li>
        <li>{t('It takes two to lift the pole. Everybody pushes their own end: stand still, and the pole swings around you.')}</li>
        <li>{t('Get the middle of it over the border, anywhere. It passes over fences and water, you don’t.')}</li>
        <li>{t('Geese, the dog, milk cans and washing lines give you away. A pebble makes noise somewhere else.')}</li>
        <li>{t('If they catch you, you sit in the Wirtshaus for a while and then sneak back in.')}</li>
      </ol>
      <h4>{t('Watch')}</h4>
      <ol>
        <li>{t('You see what your lantern shines on, and you hear more than you see. Fill it up under a street lamp.')}</li>
        <li>{t('Nobody guards right next to the pole, that would be rude: keep out of the chalk ring until it has been moved.')}</li>
        <li>{t('Grab thieves when you reach them. Each one makes the pole a crate cheaper.')}</li>
        <li>{t('By custom, a pole with a watchman’s hand on it may not be taken. Hold on for three seconds and it goes home, two crates cheaper.')}</li>
        <li>{t('But you are ticklish. If a thief tickles you, you have to let go.')}</li>
      </ol>
      <p>{t('Keyboard: arrows or WASD to walk, Shift to sneak, Space for the button. Gamepads work too.')}</p>
    </>
  )
}
