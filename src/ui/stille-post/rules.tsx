import { t } from '../../lang'

export function Rules() {
  return (
    <>
      <ol>
        <li>{t('Everybody writes a sentence. The sillier, the better, as long as it can be drawn.')}</li>
        <li>{t("All letters move on at once. You get somebody's sentence and draw it.")}</li>
        <li>{t('The next one gets only your drawing, and writes down what they see. The one after that draws that sentence.')}</li>
        <li>{t('So it goes until the letters have been round the table. You never get the same letter twice.')}</li>
        <li>{t('Then you open them together. Whoever started a letter turns its pages. Everybody sticks one edelweiss on the best part.')}</li>
      </ol>
      <p>{t('There are no points and nobody loses. If the time runs out, what you have so far counts. If you have nothing, the postman does it for you, and he is not a gifted man.')}</p>
    </>
  )
}
