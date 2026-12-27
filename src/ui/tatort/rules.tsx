import { AWAY_WITH_IT, KEPT, REST, WHO } from '../../game/tatort/game'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { DeedIcon } from './icons'

export function Rules() {
  return (
    <>
      <p>{t('Something terrible has happened. At nine o\'clock, each suspect was alone in a different place, with a different thing in their hands, and each had a different quarrel with the victim. One of them did it.')}</p>
      <ol>
        <li>{t('Everybody is a villager and gets clues on beer mats, a few more in each of three rounds. Tell each other what is on them.')}</li>
        <li>{t('In rounds one and two each of you may put one mat on the table, in round three two. What lies on the table is always true.')}</li>
        <li>{t('Nobody may lie, except whoever did it. But you may say that you would rather not say where you were.')}</li>
        <li>{t('After round one, each of you searches one place. After round two, everybody has to say where they were.')}</li>
        <li>{t('At the end everybody accuses on their own.')}</li>
      </ol>
      <p>
        {rich('{icon} {who} points for the right person, {rest} each for where, with what and why, {kept} for keeping your secret until you are asked. If at most half of the innocent name the culprit, the culprit gets {away}.', { icon: <DeedIcon size={22} />, who: WHO, rest: REST, kept: KEPT, away: AWAY_WITH_IT })}
      </p>
      <p>{t('The clues of the innocent always lead to exactly one answer. Whatever the culprit says, you can find it out without guessing.')}</p>
      <p>{t('With up to five people, some of the suspects are not at the table. They can have done it as well, and then nobody lies.')}</p>
    </>
  )
}
