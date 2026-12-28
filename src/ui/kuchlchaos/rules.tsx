import { t } from '../../lang'

export function Rules() {
  return (
    <>
      <ol>
        <li>{t('Your slip shows an order. The thing it needs is mostly on somebody else’s phone, so shout it.')}</li>
        <li>{t('Listen to the others. If you have what they shout for, press, turn or pull it.')}</li>
        <li>{t('The sausage shows the time left. When the Dackel has eaten it, the guests get grumpy.')}</li>
        <li>{t('Touching something nobody asked for annoys them as well.')}</li>
        <li>{t('Do enough orders and the next shift starts: faster, with new panels, and from shift 2 on with surprises.')}</li>
        <li>{t('When the Maß is empty, the kitchen closes.')}</li>
      </ol>
    </>
  )
}
