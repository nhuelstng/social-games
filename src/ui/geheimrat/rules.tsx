import { DANGER, LOCAL_GOAL, type Power, PRUSSIAN_GOAL, STOVE } from '../../game/geheimrat/game'
import { POWER } from './words'

const KINDS: Power[] = ['drawer', 'papers', 'chain', 'ticket']

export const Rules = () => (
  <>
    <p>
      You are the council of a Bavarian village. Most of you are locals. The rest are Preißn in disguise (one Preiß, two Preißn), and their boss is the <b>Geheimrat</b>.
    </p>
    <ul>
      <li>
        <b>Locals</b> win with {LOCAL_GOAL} white-blue decrees, or when the Geheimrat is sent to Berlin.
      </li>
      <li>
        <b>Preißn</b> win with {PRUSSIAN_GOAL} Prussian decrees, or when the Geheimrat is elected clerk once {DANGER} Prussian decrees hang.
      </li>
    </ul>
    <p>
      <b>A term</b>
    </p>
    <ol>
      <li>The chain of office goes round. Whoever wears it is mayor and proposes a clerk. The mayor and the clerk who were elected last can’t be proposed. With 5 or fewer left in the village, only that clerk can’t.</li>
      <li>Everybody votes, Jawoi or Naa. A tie is a no. The votes are shown afterwards.</li>
      <li>Three failed elections in a row and the Stammtisch nails up the top draft.</li>
      <li>Elected, the mayor gets three drafts and drops one. The clerk gets the other two and passes one. Nobody sees what was dropped, and both may lie about it. The drawer starts with 6 white-blue and 11 Prussian drafts.</li>
      <li>Some Prussian decrees give the mayor a power. The signs on the border post show which, and the minutes list them.</li>
      <li>Once {DANGER} Prussian decrees hang, every elected clerk who doesn’t end the game is marked “not Geheimrat”, for all to see.</li>
    </ol>
    <ul>
      {KINDS.map((k) => (
        <li key={k}>
          <b>{POWER[k].name}.</b> {POWER[k].does}
        </li>
      ))}
      <li>
        <b>The stove.</b> Once {STOVE} Prussian decrees hang, the clerk may ask the mayor to burn both drafts. That counts as a failed election.
      </li>
    </ul>
    <p>Whoever is in Berlin says nothing more. Never show your phone, only talk about it.</p>
    <p className="gh-credit">
      After the rules of Secret Hitler by Max Temkin, Mike Boxleiter, Tommy Maranges and Mackenzie Schubert (Goat, Wolf & Cabbage), CC BY-NC-SA 4.0. Village, words and pictures are our own.
    </p>
  </>
)
