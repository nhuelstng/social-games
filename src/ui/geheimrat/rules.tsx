import { DANGER, LOCAL_GOAL, type Power, PRUSSIAN_GOAL, STOVE } from '../../game/geheimrat/game'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { POWER } from './words'

const KINDS: Power[] = ['drawer', 'papers', 'chain', 'ticket']

export const Rules = () => (
  <>
    <p>{rich('You are the council of a Bavarian village. Most of you are locals. The rest are Preißn in disguise (one Preiß, two Preißn), and their boss is the <b>Geheimrat</b>.')}</p>
    <ul>
      <li>{rich('<b>Locals</b> win with {n} white-blue decrees, or when the Geheimrat is sent to Berlin.', { n: LOCAL_GOAL })}</li>
      <li>{rich('<b>Preißn</b> win with {n} Prussian decrees, or when the Geheimrat is elected clerk once {danger} Prussian decrees hang.', { n: PRUSSIAN_GOAL, danger: DANGER })}</li>
    </ul>
    <p>
      <b>{t('A term')}</b>
    </p>
    <ol>
      <li>{t('The chain of office goes round. Whoever wears it is mayor and proposes a clerk. The mayor and the clerk who were elected last can’t be proposed. With 5 or fewer left in the village, only that clerk can’t.')}</li>
      <li>{t('Everybody votes, Jawoi or Naa. A tie is a no. The votes are shown afterwards.')}</li>
      <li>{t('Three failed elections in a row and the Stammtisch nails up the top draft.')}</li>
      <li>{t('Elected, the mayor gets three drafts and drops one. The clerk gets the other two and passes one. Nobody sees what was dropped, and both may lie about it. The drawer starts with 6 white-blue and 11 Prussian drafts.')}</li>
      <li>{t('Some Prussian decrees give the mayor a power. The signs on the border post show which, and the minutes list them.')}</li>
      <li>{t('Once {n} Prussian decrees hang, every elected clerk who doesn’t end the game is marked “not Geheimrat”, for all to see.', { n: DANGER })}</li>
    </ol>
    <ul>
      {KINDS.map((k) => (
        <li key={k}>
          <b>{t(POWER[k].name)}.</b> {t(POWER[k].does)}
        </li>
      ))}
      <li>{rich('<b>The stove.</b> Once {n} Prussian decrees hang, the clerk may ask the mayor to burn both drafts. That counts as a failed election.', { n: STOVE })}</li>
    </ul>
    <p>{t('Whoever is in Berlin says nothing more. Never show your phone, only talk about it.')}</p>
    <p className="gh-credit">
      {rich('After the rules of <game>Secret Hitler</game> by Max Temkin, Mike Boxleiter, Tommy Maranges and Mackenzie Schubert (Goat, Wolf & Cabbage), licensed under <cc>CC BY-NC-SA 4.0</cc>. We changed it: village, words and pictures are our own. This version is under the same licence.', {
        game: (x) => <a href="https://www.secrethitler.com" target="_blank" rel="noreferrer">{x}</a>,
        cc: (x) => <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">{x}</a>,
      })}
    </p>
  </>
)
