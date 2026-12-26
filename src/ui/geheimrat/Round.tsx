import { type ReactNode, useState } from 'react'
import { sideOf, textOf } from '../../game/geheimrat/decrees'
import { DANGER, DAWDLE, LOCAL_GOAL, PATIENCE, PRUSSIAN_GOAL, STOVE } from '../../game/geheimrat/game'
import { isHost } from '../party/kit'
import { LocalMark, Patience, PowerIcon, PrussianMark, Square, Train } from './art'
import { Council, Draft, Passport, Peek, type RoundProps, Sure } from './bits'
import { Portrait } from './heads'
import { Minutes } from './Minutes'
import { list, nameIn, POWER } from './words'

export function Round(p: RoundProps) {
  return p.r.phase === 'reveal' ? <Reveal {...p} /> : <Step {...p} />
}

function Reveal(p: RoundProps) {
  const { view, r, send } = p
  const [seen, setSeen] = useState(false)
  const ready = r.ready.includes(view.me)
  const waiting = r.ids.filter((id) => !r.ready.includes(id) && !r.out.includes(id))
  return (
    <>
      <div className="content gh-main">
        <h2>{r.role ? 'Who are you?' : 'The council is meeting'}</h2>
        {r.role ? <Passport view={view} r={r} onSeen={() => setSeen(true)} /> : <Watching />}
      </div>
      <div className="actions">
        {r.role && !ready && (
          <button className="btn primary" disabled={!seen} onClick={() => send({ type: 'ready' })}>
            {seen ? 'I know who I am' : 'Open your papers first'}
          </button>
        )}
        {(ready || !r.role) && <p className="waiting">Still reading: {list(waiting.map((id) => nameIn(view, id)))}</p>}
        <Help {...p} label="Start without them" />
      </div>
    </>
  )
}

const Watching = () => <p className="gh-sub">You are watching. You get a seat in the next game.</p>

/** For the host, when somebody has put their phone away. */
function Help({ view, r, now, send, label }: RoundProps & { label: string }) {
  if (!isHost(view) || now - r.since < DAWDLE) return null
  return <Sure onSure={() => send({ type: 'skip' })}>{label}</Sure>
}

interface Page {
  title: ReactNode
  sub?: ReactNode
  /** Instead of the council. */
  body?: ReactNode
  note?: (id: string) => ReactNode
  pick?: boolean
  /** Buttons. `null`: nothing to do. */
  act?: ReactNode
  /** What the host can do about it. */
  help?: string
}

function Step(p: RoundProps) {
  const { view, r, send, now } = p
  // What is picked but not yet sent counts for this step only.
  const step = `${r.terms.length}-${r.phase}-${r.refused}`
  const [picked, setPicked] = useState<{ step: string; who?: string; draft?: number }>({ step })
  const current = picked.step === step ? picked : { step }
  const chosen = current.who && r.choice.includes(current.who) ? current.who : null
  const draft = current.draft ?? null
  const setChosen = (who: string) => setPicked({ step, who })
  const setDraft = (d: number) => setPicked({ step, draft: d })
  const { me } = view
  const n = (id: string | null | undefined) => nameIn(view, id)
  const mayor = n(r.mayor)
  const clerk = n(r.clerk)
  const iMayor = me === r.mayor
  const iClerk = me === r.clerk
  const term = r.terms[r.terms.length - 1]
  const inBerlin = r.out.includes(me)
  const mayVote = !!r.role && !inBerlin

  // Elected in dangerous times, and the game goes on: that says something.
  const passed = r.prussian.length >= DANGER && <b>{iClerk ? 'You are' : `${clerk} is`} not the Geheimrat, or it would be over. </b>

  const drafts = (
    <div className="gh-hand" role="radiogroup" aria-label="Drafts">
      {r.hand.map((d) => (
        <button key={d} role="radio" aria-checked={draft === d} className={`gh-pick ${draft === d ? 'on' : ''}`} onClick={() => setDraft(d)}>
          <Draft d={d} />
        </button>
      ))}
    </div>
  )

  const page = ((): Page => {
    switch (r.phase) {
      case 'nominate': {
        const danger = r.prussian.length >= DANGER && 'If the Geheimrat is elected clerk now, Prussia wins.'
        const sent = term?.power?.kind === 'ticket' && <b>{n(term.power.target)} was not the Geheimrat. </b>
        const barred = r.ids.filter((id) => id !== r.mayor && !r.out.includes(id) && !r.choice.includes(id))
        const note = (id: string) => (barred.includes(id) ? (id === r.last?.clerk ? 'last clerk' : 'last mayor') : undefined)
        return iMayor
          ? {
              title: 'You are mayor. Who is your clerk?',
              sub: <>{sent}{danger || 'Listen to the others first. Then they vote on your choice.'}</>,
              pick: true,
              note,
              act: (
                <button className="btn primary" disabled={!chosen} onClick={() => chosen && send({ type: 'nominate', target: chosen })}>
                  {chosen ? `Propose ${n(chosen)}` : 'Tap somebody'}
                </button>
              ),
            }
          : { title: `${mayor} is mayor and looks for a clerk`, sub: <>{sent}{danger || 'Recommend somebody. Yourself, for example.'}</>, note, help: `Choose for ${mayor}` }
      }
      case 'vote': {
        const missing = r.ids.filter((id) => !r.out.includes(id) && !r.voted.includes(id))
        return {
          title: `Mayor ${mayor}, clerk ${clerk}?`,
          sub: r.prussian.length >= DANGER ? `Is ${iClerk ? 'the clerk' : clerk} the Geheimrat? Then a yes ends the game, and Prussia wins.` : 'Talk first. You can change your vote until the last one is in.',
          note: (id) => (r.voted.includes(id) ? 'has voted' : undefined),
          act: mayVote && (
            <>
              <div className="gh-votes">
                {([true, false] as const).map((yes) => (
                  <button key={String(yes)} aria-pressed={r.myVote === yes} className={`gh-vote ${yes ? 'yes' : 'no'} ${r.myVote === yes ? 'on' : ''}`} onClick={() => send({ type: 'vote', yes })}>
                    <b>{yes ? 'Jawoi' : 'Naa'}</b>
                    <span>{yes ? 'Yes, elect them' : 'No, not those two'}</span>
                  </button>
                ))}
              </div>
              {r.myVote !== null && <p className="count">Waiting for {missing.length > 3 ? `${missing.length} votes` : list(missing.map(n))}</p>}
            </>
          ),
          help: 'Count without the rest',
        }
      }
      case 'counted':
        return {
          title: term.elected ? `Elected, ${term.yes.length} to ${term.no.length}` : `Not elected, ${term.yes.length} to ${term.no.length}`,
          sub: term.elected
            ? r.prussian.length >= DANGER && !r.cleared.includes(term.clerk)
              ? <b>Three Prussian decrees or more hang. If {clerk} is the Geheimrat, the game ends now …</b>
              : `Mayor ${mayor} and clerk ${clerk} get to work.`
            : r.fails >= PATIENCE
              ? 'The third failure in a row. The Stammtisch has had enough.'
              : `Failure ${r.fails} of ${PATIENCE}. After the third in a row the Stammtisch nails up the top draft.`,
          note: (id) => (term.yes.includes(id) ? <em className="yes">Jawoi</em> : term.no.includes(id) ? <em className="no">Naa</em> : undefined),
        }
      case 'mayor':
        return iMayor
          ? {
              title: 'Drop one draft',
              sub: <>{passed}{clerk} gets the other two. Say what you like about it afterwards, nobody can check.</>,
              body: drafts,
              act: (
                <button className="btn primary" disabled={draft === null} onClick={() => draft !== null && send({ type: 'drop', draft })}>
                  {draft === null ? 'Tap the one to drop' : `Drop this ${sideOf(draft) === 'local' ? 'white-blue' : 'Prussian'} draft`}
                </button>
              ),
            }
          : { title: `${mayor} reads three drafts`, sub: <>{passed}One goes in the bin, two go to {iClerk ? 'you' : clerk}. Mayor and clerk don’t talk now.</>, help: `Drop one for ${mayor}` }
      case 'clerk':
        return iClerk
          ? {
              title: 'Pass one decree',
              sub: r.refused ? `${mayor} says no to the stove. You have to pass one.` : `${mayor} left you these two. The other one goes in the bin.`,
              body: drafts,
              act: (
                <>
                  <button className="btn primary" disabled={draft === null} onClick={() => draft !== null && send({ type: 'pass', draft })}>
                    {draft === null ? 'Tap the one to pass' : `Pass this ${sideOf(draft) === 'local' ? 'white-blue' : 'Prussian'} draft`}
                  </button>
                  {r.prussian.length >= STOVE && !r.refused && (
                    <button className="btn secondary small" onClick={() => send({ type: 'stove' })}>
                      Ask {mayor} to burn both
                    </button>
                  )}
                </>
              ),
            }
          : {
              title: `${clerk} has two drafts`,
              sub: r.refused ? `${clerk} wanted to burn both, ${iMayor ? 'you' : mayor} said no. One of them will hang.` : 'One of them will hang on the square in a moment.',
              help: `Pass one for ${clerk}`,
            }
      case 'veto':
        return iMayor
          ? {
              title: 'Into the stove?',
              sub: `${clerk} wants to burn both drafts. That counts as a failed election${r.fails + 1 >= PATIENCE ? ', the third in a row: the Stammtisch nails up the top draft' : ''}.`,
              body: (
                <div className="gh-hand">
                  {r.hand.map((d) => (
                    <span key={d} className="gh-pick">
                      <Draft d={d} />
                    </span>
                  ))}
                </div>
              ),
              act: (
                <>
                  <button className="btn primary" onClick={() => send({ type: 'answer', yes: true })}>
                    Burn both
                  </button>
                  <button className="btn secondary" onClick={() => send({ type: 'answer', yes: false })}>
                    No, {clerk} has to pass one
                  </button>
                </>
              ),
            }
          : { title: `${iClerk ? 'You want' : `${clerk} wants`} to burn both drafts`, sub: `${mayor} decides whether they go into the stove.`, help: `Say no for ${mayor}` }
      case 'decree':
        return decreePage()
      case 'power':
        return powerPage()
      case 'powered':
        return poweredPage()
      default:
        return { title: '' }
    }
  })()

  function decreePage(): Page {
    const d = term.decree!
    const local = sideOf(d) === 'local'
    const next = local || term.stammtisch ? null : r.powers[r.prussian.length - 1]
    return {
      title: term.stammtisch ? 'The Stammtisch decides' : local ? 'White-blue! A decree hangs' : 'A Prussian decree hangs',
      sub: term.stammtisch
        ? `Three failures in a row: they nailed up the top draft themselves.${local ? '' : ' It brings no power.'}`
        : `Passed by mayor ${mayor} and clerk ${clerk}.${next ? ` It brings ${mayor} a power: ${POWER[next].name}.` : ''}`,
      body: (
        <div className={`gh-poster ${local ? 'local' : 'prussian'}`}>
          <svg viewBox="-14 -16 28 28" aria-hidden>
            {local ? <LocalMark /> : <PrussianMark />}
          </svg>
          <span>By order of the council</span>
          <b>{textOf(d)}</b>
        </div>
      ),
    }
  }

  function powerPage(): Page {
    const kind = r.power!
    if (kind === 'drawer')
      return iMayor
        ? {
            title: 'The next three drafts',
            sub: 'Only you see them. The mayor who is elected next gets these three.',
            body: (
              <div className="gh-hand">
                {r.hand.map((d) => (
                  <span key={d} className="gh-pick">
                    <Draft d={d} />
                  </span>
                ))}
              </div>
            ),
            act: (
              <button className="btn primary" onClick={() => send({ type: 'on' })}>
                Close the drawer
              </button>
            ),
          }
        : { title: POWER.drawer.ask(mayor), sub: 'Ask what the next three drafts are. You may even get an answer.', help: `Close it for ${mayor}` }
    const mine = {
      papers: ['Whose papers do you want to see?', 'You learn the side, not whether it is the Geheimrat.', (x: string) => `Read ${x}’s papers`],
      chain: ['Who gets the chain?', 'They are mayor next. After that the chain goes round as before.', (x: string) => `Hand it to ${x}`],
      ticket: ['Who takes the train to Berlin?', 'If it is the Geheimrat, the locals win. If not, somebody is gone for good.', (x: string) => `Send ${x} to Berlin`],
    } as const
    const [title, sub, go] = mine[kind]
    const theirs = {
      papers: `${mayor} will know which side they are on. You will only know what ${mayor} says.`,
      chain: 'Whoever gets it is mayor next.',
      ticket: 'Whoever gets it is out of the game. If it is the Geheimrat, the locals win.',
    }[kind]
    return iMayor
      ? {
          title,
          sub,
          pick: true,
          act: (
            <button className="btn primary" disabled={!chosen} onClick={() => chosen && send({ type: 'target', target: chosen })}>
              {chosen ? go(n(chosen)) : 'Tap somebody'}
            </button>
          ),
        }
      : { title: POWER[kind].ask(mayor), sub: theirs, help: `Choose for ${mayor}` }
  }

  function poweredPage(): Page {
    const { kind, target } = term.power!
    const who = n(target)
    if (kind === 'papers') {
      const side = target ? r.papers[target] : undefined
      return iMayor && side
        ? {
            title: `${who} is ${side === 'local' ? 'a local' : 'with the Preißn'}`,
            sub: 'Tell the others, or tell them something else.',
            body: (
              <div className="gh-result">
                <Portrait role={side === 'local' ? 'local' : 'preiss'} />
                <span>{side === 'local' ? 'Born here. Everything in order.' : 'Issued in Berlin. Preiß or Geheimrat, the papers don’t say.'}</span>
              </div>
            ),
            act: (
              <button className="btn primary" onClick={() => send({ type: 'on' })}>
                Give them back
              </button>
            ),
          }
        : { title: target === me ? `${mayor} reads your papers` : `${mayor} reads ${who}’s papers`, sub: target === me ? `${mayor} now knows which side you are on.` : `Ask ${mayor} what they say.`, help: `Go on without ${mayor}` }
    }
    if (kind === 'chain') return { title: target === me ? 'You get the chain' : `${who} gets the chain`, sub: `${target === me ? 'You are' : `${who} is`} mayor next. Then it goes round as before.` }
    return {
      title: target === me ? 'You are on the train to Berlin' : `${who} is on the train to Berlin`,
      sub: 'One way, second class. If that was the Geheimrat, the game ends now …',
      body: <Train />,
    }
  }

  const note = (id: string) => page.note?.(id) ?? (r.cleared.includes(id) && !r.out.includes(id) ? 'not Geheimrat' : undefined)
  const left = r.endsAt ? Math.max(0, Math.ceil((r.endsAt - now) / 1000)) : null
  return (
    <>
      <Square
        local={r.local.length}
        prussian={r.prussian.length}
        powers={r.powers}
        fresh={r.phase === 'decree' && term.decree !== null ? sideOf(term.decree) : null}
      />
      <div className="gh-strip">
        <span aria-label={`${r.local.length} of ${LOCAL_GOAL} white-blue decrees`}>
          {r.local.length}/{LOCAL_GOAL}
          <i>white-blue</i>
        </span>
        <span className="gh-mood">
          <Patience fails={r.fails} />
          <i>{r.fails ? `${PATIENCE - r.fails} more: Stammtisch decides` : 'The Stammtisch is patient'}</i>
        </span>
        <span aria-label={`${r.prussian.length} of ${PRUSSIAN_GOAL} Prussian decrees`}>
          {r.prussian.length}/{PRUSSIAN_GOAL}
          <i>Prussian</i>
        </span>
      </div>
      <div className="content gh-main">
        <div aria-live="polite">
          <h2>
            {r.phase === 'power' && r.power && <PowerIcon p={r.power} size={26} />}
            {page.title}
          </h2>
          {page.sub && <p className="gh-sub">{page.sub}</p>}
          {inBerlin && r.phase !== 'powered' && <p className="gh-sub">You are in Berlin. Watch, and keep it to yourself.</p>}
          {!r.role && <Watching />}
        </div>
        {page.body}
        {(!page.body || page.pick) && <Council view={view} r={r} pick={page.pick ? setChosen : undefined} chosen={chosen} note={note} />}
        <div className="gh-tools">
          <Peek view={view} r={r} />
          <Minutes view={view} r={r}>
            {isHost(view) && (
              <Sure onSure={() => send({ type: 'lobby' })}>End this game for everybody</Sure>
            )}
          </Minutes>
        </div>
      </div>
      <div className="actions">
        {page.act}
        {page.help && <Help {...p} label={page.help} />}
        {left !== null && <p className="count">Goes on in {left}</p>}
      </div>
    </>
  )
}
