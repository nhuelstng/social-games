import { type ReactNode, useState } from 'react'
import { listOf, t } from '../../lang'
import { sideOf, textOf } from '../../game/geheimrat/decrees'
import { DANGER, DAWDLE, LOCAL_GOAL, PATIENCE, PRUSSIAN_GOAL, STOVE } from '../../game/geheimrat/game'
import { isHost } from '../party/kit'
import { LocalMark, Patience, PowerIcon, PrussianMark, Square, Train } from './art'
import { Council, Draft, Passport, Peek, type RoundProps, Sure } from './bits'
import { Portrait } from './heads'
import { Minutes } from './Minutes'
import { ask, nameIn, POWER } from './words'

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
        <h2>{t(r.role ? 'Who are you?' : 'The council is meeting')}</h2>
        {r.role ? <Passport view={view} r={r} onSeen={() => setSeen(true)} /> : <Watching />}
      </div>
      <div className="actions">
        {r.role && !ready && (
          <button className="btn primary" disabled={!seen} onClick={() => send({ type: 'ready' })}>
            {t(seen ? 'I know who I am' : 'Open your papers first')}
          </button>
        )}
        {(ready || !r.role) && <p className="waiting">{t('Still reading: {names}', { names: listOf(waiting.map((id) => nameIn(view, id))) })}</p>}
        <Help {...p} label={t('Start without them')} />
      </div>
    </>
  )
}

const Watching = () => <p className="gh-sub">{t('You are watching. You get a seat in the next game.')}</p>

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
  const passed = r.prussian.length >= DANGER && <b>{iClerk ? t('You are not the Geheimrat, or it would be over.') : t('{clerk} is not the Geheimrat, or it would be over.', { clerk })} </b>

  const drafts = (
    <div className="gh-hand" role="radiogroup" aria-label={t('Drafts')}>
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
        const danger = r.prussian.length >= DANGER && t('If the Geheimrat is elected clerk now, Prussia wins.')
        const sent = term?.power?.kind === 'ticket' && <b>{t('{who} was not the Geheimrat.', { who: n(term.power.target) })} </b>
        const barred = r.ids.filter((id) => id !== r.mayor && !r.out.includes(id) && !r.choice.includes(id))
        const note = (id: string) => (barred.includes(id) ? t(id === r.last?.clerk ? 'last clerk' : 'last mayor') : undefined)
        return iMayor
          ? {
              title: t('You are mayor. Who is your clerk?'),
              sub: <>{sent}{danger || t('Listen to the others first. Then they vote on your choice.')}</>,
              pick: true,
              note,
              act: (
                <button className="btn primary" disabled={!chosen} onClick={() => chosen && send({ type: 'nominate', target: chosen })}>
                  {chosen ? t('Propose {who}', { who: n(chosen) }) : t('Tap somebody')}
                </button>
              ),
            }
          : { title: t('{mayor} is mayor and looks for a clerk', { mayor }), sub: <>{sent}{danger || t('Recommend somebody. Yourself, for example.')}</>, note, help: t('Choose for {mayor}', { mayor }) }
      }
      case 'vote': {
        const missing = r.ids.filter((id) => !r.out.includes(id) && !r.voted.includes(id))
        return {
          title: t('Mayor {mayor}, clerk {clerk}?', { mayor, clerk }),
          sub: r.prussian.length < DANGER ? t('Talk first. You can change your vote until the last one is in.') : iClerk ? t('Is the clerk the Geheimrat? Then a yes ends the game, and Prussia wins.') : t('Is {clerk} the Geheimrat? Then a yes ends the game, and Prussia wins.', { clerk }),
          note: (id) => (r.voted.includes(id) ? t('has voted') : undefined),
          act: mayVote && (
            <>
              <div className="gh-votes">
                {([true, false] as const).map((yes) => (
                  <button key={String(yes)} aria-pressed={r.myVote === yes} className={`gh-vote ${yes ? 'yes' : 'no'} ${r.myVote === yes ? 'on' : ''}`} onClick={() => send({ type: 'vote', yes })}>
                    <b>{yes ? 'Jawoi' : 'Naa'}</b>
                    <span>{t(yes ? 'Yes, elect them' : 'No, not those two')}</span>
                  </button>
                ))}
              </div>
              {r.myVote !== null && <p className="count">{missing.length > 3 ? t('Waiting for {n} votes', { n: missing.length }) : t('Waiting for {names}', { names: listOf(missing.map(n)) })}</p>}
            </>
          ),
          help: t('Count without the rest'),
        }
      }
      case 'counted':
        return {
          title: t(term.elected ? 'Elected, {yes} to {no}' : 'Not elected, {yes} to {no}', { yes: term.yes.length, no: term.no.length }),
          sub: term.elected
            ? r.prussian.length >= DANGER && !r.cleared.includes(term.clerk)
              ? <b>{t('Three Prussian decrees or more hang. If {clerk} is the Geheimrat, the game ends now …', { clerk })}</b>
              : t('Mayor {mayor} and clerk {clerk} get to work.', { mayor, clerk })
            : r.fails >= PATIENCE
              ? t('The third failure in a row. The Stammtisch has had enough.')
              : t('Failure {n} of {all}. After the third in a row the Stammtisch nails up the top draft.', { n: r.fails, all: PATIENCE }),
          note: (id) => (term.yes.includes(id) ? <em className="yes">{'Jawoi'}</em> : term.no.includes(id) ? <em className="no">{'Naa'}</em> : undefined),
        }
      case 'mayor':
        return iMayor
          ? {
              title: t('Drop one draft'),
              sub: <>{passed}{t('{clerk} gets the other two. Say what you like about it afterwards, nobody can check.', { clerk })}</>,
              body: drafts,
              act: (
                <button className="btn primary" disabled={draft === null} onClick={() => draft !== null && send({ type: 'drop', draft })}>
                  {t(draft === null ? 'Tap the one to drop' : sideOf(draft) === 'local' ? 'Drop this white-blue draft' : 'Drop this Prussian draft')}
                </button>
              ),
            }
          : { title: t('{mayor} reads three drafts', { mayor }), sub: <>{passed}{iClerk ? t('One goes in the bin, two go to you. Mayor and clerk don’t talk now.') : t('One goes in the bin, two go to {clerk}. Mayor and clerk don’t talk now.', { clerk })}</>, help: t('Drop one for {mayor}', { mayor }) }
      case 'clerk':
        return iClerk
          ? {
              title: t('Pass one decree'),
              sub: t(r.refused ? '{mayor} says no to the stove. You have to pass one.' : '{mayor} left you these two. The other one goes in the bin.', { mayor }),
              body: drafts,
              act: (
                <>
                  <button className="btn primary" disabled={draft === null} onClick={() => draft !== null && send({ type: 'pass', draft })}>
                    {t(draft === null ? 'Tap the one to pass' : sideOf(draft) === 'local' ? 'Pass this white-blue draft' : 'Pass this Prussian draft')}
                  </button>
                  {r.prussian.length >= STOVE && !r.refused && (
                    <button className="btn secondary small" onClick={() => send({ type: 'stove' })}>
                      {t('Ask {mayor} to burn both', { mayor })}
                    </button>
                  )}
                </>
              ),
            }
          : {
              title: t('{clerk} has two drafts', { clerk }),
              sub: t(!r.refused ? 'One of them will hang on the square in a moment.' : iMayor ? '{clerk} wanted to burn both, you said no. One of them will hang.' : '{clerk} wanted to burn both, {mayor} said no. One of them will hang.', { clerk, mayor }),
              help: t('Pass one for {clerk}', { clerk }),
            }
      case 'veto':
        return iMayor
          ? {
              title: t('Into the stove?'),
              sub: t(r.fails + 1 >= PATIENCE ? '{clerk} wants to burn both drafts. That counts as a failed election, the third in a row: the Stammtisch nails up the top draft.' : '{clerk} wants to burn both drafts. That counts as a failed election.', { clerk }),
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
                    {t('Burn both')}
                  </button>
                  <button className="btn secondary" onClick={() => send({ type: 'answer', yes: false })}>
                    {t('No, {clerk} has to pass one', { clerk })}
                  </button>
                </>
              ),
            }
          : { title: iClerk ? t('You want to burn both drafts') : t('{clerk} wants to burn both drafts', { clerk }), sub: t('{mayor} decides whether they go into the stove.', { mayor }), help: t('Say no for {mayor}', { mayor }) }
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
      title: t(term.stammtisch ? 'The Stammtisch decides' : local ? 'White-blue! A decree hangs' : 'A Prussian decree hangs'),
      sub: term.stammtisch
        ? t('Three failures in a row: they nailed up the top draft themselves.') + (local ? '' : ` ${t('It brings no power.')}`)
        : t('Passed by mayor {mayor} and clerk {clerk}.', { mayor, clerk }) + (next ? ` ${t('It brings {mayor} a power: {power}.', { mayor, power: t(POWER[next].name) })}` : ''),
      body: (
        <div className={`gh-poster ${local ? 'local' : 'prussian'}`}>
          <svg viewBox="-14 -16 28 28" aria-hidden>
            {local ? <LocalMark /> : <PrussianMark />}
          </svg>
          <span>{t('By order of the council')}</span>
          <b>{t(textOf(d))}</b>
        </div>
      ),
    }
  }

  function powerPage(): Page {
    const kind = r.power!
    if (kind === 'drawer')
      return iMayor
        ? {
            title: t('The next three drafts'),
            sub: t('Only you see them. The mayor who is elected next gets these three.'),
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
                {t('Close the drawer')}
              </button>
            ),
          }
        : { title: ask('drawer', mayor), sub: t('Ask what the next three drafts are. You may even get an answer.'), help: t('Close it for {mayor}', { mayor }) }
    const mine = {
      papers: [t('Whose papers do you want to see?'), t('You learn the side, not whether it is the Geheimrat.'), (who: string) => t('Read {who}’s papers', { who })],
      chain: [t('Who gets the chain?'), t('They are mayor next. After that the chain goes round as before.'), (who: string) => t('Hand it to {who}', { who })],
      ticket: [t('Who takes the train to Berlin?'), t('If it is the Geheimrat, the locals win. If not, somebody is gone for good.'), (who: string) => t('Send {who} to Berlin', { who })],
    } as const
    const [title, sub, go] = mine[kind]
    const theirs = {
      papers: t('{mayor} will know which side they are on. You will only know what {mayor} says.', { mayor }),
      chain: t('Whoever gets it is mayor next.'),
      ticket: t('Whoever gets it is out of the game. If it is the Geheimrat, the locals win.'),
    }[kind]
    return iMayor
      ? {
          title,
          sub,
          pick: true,
          act: (
            <button className="btn primary" disabled={!chosen} onClick={() => chosen && send({ type: 'target', target: chosen })}>
              {chosen ? go(n(chosen)) : t('Tap somebody')}
            </button>
          ),
        }
      : { title: ask(kind, mayor), sub: theirs, help: t('Choose for {mayor}', { mayor }) }
  }

  function poweredPage(): Page {
    const { kind, target } = term.power!
    const who = n(target)
    if (kind === 'papers') {
      const side = target ? r.papers[target] : undefined
      return iMayor && side
        ? {
            title: t(side === 'local' ? '{who} is a local' : '{who} is with the Preißn', { who }),
            sub: t('Tell the others, or tell them something else.'),
            body: (
              <div className="gh-result">
                <Portrait role={side === 'local' ? 'local' : 'preiss'} />
                <span>{t(side === 'local' ? 'Born here. Everything in order.' : 'Issued in Berlin. Preiß or Geheimrat, the papers don’t say.')}</span>
              </div>
            ),
            act: (
              <button className="btn primary" onClick={() => send({ type: 'on' })}>
                {t('Give them back')}
              </button>
            ),
          }
        : { title: t(target === me ? '{mayor} reads your papers' : '{mayor} reads {who}’s papers', { mayor, who }), sub: t(target === me ? '{mayor} now knows which side you are on.' : 'Ask {mayor} what they say.', { mayor }), help: t('Go on without {mayor}', { mayor }) }
    }
    if (kind === 'chain') return { title: t(target === me ? 'You get the chain' : '{who} gets the chain', { who }), sub: t(target === me ? 'You are mayor next. Then it goes round as before.' : '{who} is mayor next. Then it goes round as before.', { who }) }
    return {
      title: t(target === me ? 'You are on the train to Berlin' : '{who} is on the train to Berlin', { who }),
      sub: t('One way, second class. If that was the Geheimrat, the game ends now …'),
      body: <Train />,
    }
  }

  const note = (id: string) => page.note?.(id) ?? (r.cleared.includes(id) && !r.out.includes(id) ? t('not Geheimrat') : undefined)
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
        <span aria-label={t('{n} of {all} white-blue decrees', { n: r.local.length, all: LOCAL_GOAL })}>
          {r.local.length}/{LOCAL_GOAL}
          <i>{t('white-blue')}</i>
        </span>
        <span className="gh-mood">
          <Patience fails={r.fails} />
          <i>{r.fails ? t('{n} more: Stammtisch decides', { n: PATIENCE - r.fails }) : t('The Stammtisch is patient')}</i>
        </span>
        <span aria-label={t('{n} of {all} Prussian decrees', { n: r.prussian.length, all: PRUSSIAN_GOAL })}>
          {r.prussian.length}/{PRUSSIAN_GOAL}
          <i>{t('Prussian##decrees')}</i>
        </span>
      </div>
      <div className="content gh-main">
        <div aria-live="polite">
          <h2>
            {r.phase === 'power' && r.power && <PowerIcon p={r.power} size={26} />}
            {page.title}
          </h2>
          {page.sub && <p className="gh-sub">{page.sub}</p>}
          {inBerlin && r.phase !== 'powered' && <p className="gh-sub">{t('You are in Berlin. Watch, and keep it to yourself.')}</p>}
          {!r.role && <Watching />}
        </div>
        {page.body}
        {(!page.body || page.pick) && <Council view={view} r={r} pick={page.pick ? setChosen : undefined} chosen={chosen} note={note} />}
        <div className="gh-tools">
          <Peek view={view} r={r} />
          <Minutes view={view} r={r}>
            {isHost(view) && (
              <Sure onSure={() => send({ type: 'lobby' })}>{t('End this game for everybody')}</Sure>
            )}
          </Minutes>
        </div>
      </div>
      <div className="actions">
        {page.act}
        {page.help && <Help {...p} label={page.help} />}
        {left !== null && <p className="count">{t('Goes on in {n}', { n: left })}</p>}
      </div>
    </>
  )
}
