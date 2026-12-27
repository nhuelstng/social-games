import { t } from '../../lang'
import { rich } from '../../lang/rich'

export function Rules() {
  return (
    <>
      <p>{t('Everybody at the Stammtisch gets the same secret word, except one. The Zuagroaste only just moved here, sees nothing but the category, and acts as if they had always been one of you.')}</p>
      <ol>
        <li>{rich('<b>Look.</b> Hold your phone so that nobody else can see it, and press to read your word. The Bavarian ones come with an explanation.')}</li>
        <li>{rich('<b>Clues.</b> Take turns and say one thing about the word. Too vague, and you look suspicious. Too clear, and the Zuagroaste knows it too.')}</li>
        <li>{rich('<b>Vote.</b> When the time is up, everybody taps who they think isn’t from here. You can’t vote for yourself. A tie accuses nobody.')}</li>
        <li>{rich('<b>Last chance.</b> If you caught the Zuagroaste, they may still guess the word. If they get it right, they win after all.')}</li>
      </ol>
      <p>{t('Points: 2 for a Zuagroaste who gets away with it, otherwise 1 for everybody else.')}</p>
    </>
  )
}
