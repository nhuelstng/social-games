import { SPECIALS } from '../../game/wolpertinger/game'
import { ROLES } from './roles'

export function Rules() {
  return (
    <>
      <p>
        By day you all sit in the Wirtshaus. By night one or more of you turn into Wolpertingers, hares with antlers, wings and fangs, and
        drag somebody off. The phones tell the story, so everybody plays.
      </p>
      <ul>
        <li>
          <b>Night.</b> Everybody taps twice, whoever they are: one silly question, then one house. It ends on a stroke of the church bell, so
          keep your phone to yourself and a straight face.
        </li>
        <li>
          <b>Morning.</b> You hear who is gone. Hold the shutters on your phone to read what the night told you alone.
        </li>
        <li>
          <b>Day.</b> Talk. Anybody may lie about anything. When more than half want to, you vote.
        </li>
        <li>
          <b>Vote.</b> Most votes has to leave the village. A tie means one run-off, another tie means nobody goes. You can also vote for nobody.
        </li>
        <li>
          <b>The end.</b> The village wins when the last Wolpertinger is gone, the Wolpertingers when they are as many as the rest.
        </li>
        <li>Whoever is gone sees all the roles and says nothing. Ghosts choose the silly questions and bet on the vote.</li>
      </ul>
      <p>
        <b>Who is who</b>
      </p>
      <ul>
        {(['wolpi', ...SPECIALS, 'villager'] as const).map((r) => (
          <li key={r}>
            <b>{ROLES[r].name}{r === 'wolpi' || r === 'villager' ? 's' : ''}</b> {ROLES[r].rule}
          </li>
        ))}
      </ul>
      <p>Points: 1 for everybody in a winning village, 2 for each winning Wolpertinger, 2 for a Tandler who made a sale.</p>
    </>
  )
}
