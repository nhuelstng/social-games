import { FELL_FOR_ZENZI, FOOLED, FOOLED_WITH_HELP, TRUTH } from '../../game/schmarrn/game'
import { t } from '../../lang'
import { Plums } from './bits'
import './schmarrn.css'

export function Rules() {
  return (
    <>
      <p>{t('A question comes up. The true answer sounds made up, so you make one up that sounds true.')}</p>
      <ol>
        <li>{t('Everybody writes a lie. Short, like a real answer.')}</li>
        <li>{t('All lies and the truth go into one pan. Take the piece you believe.')}</li>
        <li>{t('Zenzi, the cook, shows who took what, who cooked it, and which one was true.')}</li>
      </ol>
      <ul className="sm-price">
        <li>
          <Plums n={TRUTH} /> {t('for finding the truth')}
        </li>
        <li>
          <Plums n={FOOLED} /> {t('for everybody who swallows your lie')}
        </li>
        <li>
          <Plums n={FOOLED_WITH_HELP} /> {t('instead, if Zenzi whispered it to you')}
        </li>
        <li>
          <Plums n={FELL_FOR_ZENZI} /> {t("if you swallow a lie of Zenzi's own")}
        </li>
      </ul>
      <p>{t('The last question counts double. You cannot take your own piece. If two of you write the same lie, both get the plums.')}</p>
    </>
  )
}
