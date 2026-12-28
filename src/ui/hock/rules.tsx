import { t } from '../../lang'
import { KIND } from './words'
import './hock.css'

export function Rules() {
  return (
    <>
      <p>{t('A card comes up, everybody answers on their own phone, and then you see who drinks. A sip is a stroke on your Fuizl. Nobody wins, and nobody gets a prize for many strokes.')}</p>
      <ul className="hk-rules">
        {Object.entries(KIND).map(([k, { name, how, color }]) => (
          <li key={k}><b style={{ color }}>{name}</b> {t(how)}</li>
        ))}
      </ul>
      <p>{t('Don’t like a question? Pass. It costs nothing, and nobody may ask why. If a card is about you, you can swap it for another.')}</p>
      <p>{t('Sips are small, and Spezi and water count the same. For grown-ups, and nobody drives home.')}</p>
    </>
  )
}
