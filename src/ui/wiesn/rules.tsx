import { t } from '../../lang'

export function Rules() {
  return (
    <>
      <ol>
        <li>{t('Tables show what they want. Stand at the tap and hold the button to pour, one Maß after the other, up to ten.')}</li>
        <li>{t('Food: Brezn from the basket, Radi you slice yourself, Hendl go on the spit and are ready after a while. Take them before they burn.')}</li>
        <li>{t('The more you carry, the slower you walk and the longer you need to stop.')}</li>
        <li>{t('Run into a drunk and you spill. Slow down and squeeze past, or whistle and they jump aside.')}</li>
        <li>{t('With free hands you can grab a drunk and drag him to the red mat at the exit. The landlord pays you for it.')}</li>
        <li>{t('When guests have finished, they leave a tip. Walk past to collect it before it is gone.')}</li>
        <li>{t('Take empty glasses to the sink. Without clean glasses there is no beer, and nobody sits down at a dirty table.')}</li>
        <li>{t('A dry tap needs a new barrel: fetch it, set it, then hammer. Two hammer faster.')}</li>
      </ol>
      <p>{t('Keyboard: arrows or WASD to walk, Space for the button, Shift to whistle. Gamepads work too.')}</p>
    </>
  )
}
