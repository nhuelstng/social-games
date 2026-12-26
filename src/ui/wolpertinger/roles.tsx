// What the roles are called, what they do, and what they are asked at night.
import type { Mix, Note, Role } from '../../game/wolpertinger/game'
import { SPECIALS } from '../../game/wolpertinger/game'

interface RoleText {
  /** With article, for "You are …" and "Mara was …". */
  a: string
  name: string
  /** For the player holding the shutters open. */
  you: string
  /** For the rules, continuing "Kräuterweib: …". */
  rule: string
  /** The question at night. All about equally long, so nobody reads for longer than the others. */
  night: string
}

export const ROLES: Record<Role, RoleText> = {
  wolpi: {
    a: 'a Wolpertinger',
    name: 'Wolpertinger',
    you: 'At night you and your kind drag somebody off into the woods. By day you are a harmless villager and have seen nothing.',
    rule: 'know each other and drag one villager off every night. They win once they are as many as the rest.',
    night: 'Whom do you drag off into the woods tonight?',
  },
  kraeuter: {
    a: 'the Kräuterweib',
    name: 'Kräuterweib',
    you: 'Every night you read one person’s tea leaves: antlers or no antlers. In the morning you know. Mind that antlers can be glued on.',
    rule: 'reads one person’s tea leaves every night: antlers or no antlers.',
    night: 'Whose tea leaves do you read for antlers tonight?',
  },
  wirt: {
    a: 'the Wirt',
    name: 'Wirt',
    you: 'Every night you give somebody a bed at the inn, and nobody can drag them off. Not the same guest twice in a row, and you sleep in the taproom.',
    rule: 'gives one person a safe bed at the inn every night, but never the same guest twice in a row.',
    night: 'Who gets the safe bed at your inn tonight?',
  },
  jaga: {
    a: 'the Jaga',
    name: 'Jaga',
    you: 'If you have to go, by night or by vote, you have one last shot and take somebody along. Until then you keep your eyes open.',
    rule: 'fires one last shot when they have to go, and takes somebody along.',
    night: 'Whom do you suspect and keep an eye on tonight?',
  },
  tandler: {
    a: 'the Tandler',
    name: 'Tandler',
    you: 'You sell stuffed Wolpertingers to tourists. Every night you glue antlers on somebody. If the village votes them out that day, you have your specimen and win, whoever else does.',
    rule: 'glues antlers on somebody every night, which fools the Kräuterweib. Wins if the village ever votes out somebody wearing them.',
    night: 'On whose head do you glue the antlers tonight?',
  },
  villager: {
    a: 'a villager',
    name: 'Villager',
    you: 'You have no secret powers, only a big mouth and good instincts. Find out who drags people off, and vote them out.',
    rule: 'talk, suspect and vote.',
    night: 'Whom do you suspect and keep an eye on tonight?',
  },
}

/** "2 Wolpertingers, Kräuterweib, Wirt" */
export const mixText = (m: Mix) =>
  [`${m.wolpis} Wolpertinger${m.wolpis > 1 ? 's' : ''}`, ...m.specials.map((r) => ROLES[r].name)].join(', ')

/** Old house names, one per seat. They also fill the line in which the Wolpertingers see each other's choice. */
export const HOUSES = [
  'beim Bach', 'am Kirchbichl', 'hinterm Stadl', 'an der Linde', 'beim Schmied', 'am Mühlrad', 'im Winkl', 'an der Tränke',
  'beim Moos', 'am Hang', 'an der Brücke', 'beim Backhaus', 'am Waldrand', 'im Hohlweg', 'beim Marterl',
]

export function noteText(n: Note, name: (id: string) => string): string {
  switch (n.k) {
    case 'saw':
      return n.antlers ? `${name(n.who)}’s tea leaves: antlers!` : `${name(n.who)}’s tea leaves: no antlers.`
    case 'bed':
      return `${name(n.who)} slept safely at your inn.`
    case 'glue':
      return `You glued antlers on ${name(n.who)}.`
    case 'hunt':
      return n.empty ? `You went for ${name(n.who)}, but the bed was empty.` : `You paid ${name(n.who)} a visit.`
    case 'watched':
      return `You kept an eye on ${name(n.who)}’s house until you nodded off.`
    case 'glued':
      return 'You woke up with glue in your hair. Somebody tried antlers on you!'
  }
}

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
