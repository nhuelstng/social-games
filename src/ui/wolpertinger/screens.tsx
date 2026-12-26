// One component per phase. All of them answer "what do I do now?" first.
import { type ReactNode, useState } from 'react'
import { DAY_SECONDS, type Entry, MIN, mostWolpis, type RoundView, SECONDS, type Special, SPECIALS, type View } from '../../game/wolpertinger/game'
import { QUESTIONS } from '../../game/wolpertinger/questions'
import { Choice, isHost, nameOf, PartyLobby, Scores, Timer } from '../party/kit'
import type { PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { Intent } from '../../game/wolpertinger/game'
import { Beast, Portrait } from './art'
import { BigWindow, HostRow, Houses, listNames, nameIn, Peek, type RoundProps } from './bits'
import { mixText, ROLES } from './roles'
import { setSound, soundOn } from './sound'

type Timed = RoundProps & { t: number }

/** When the announcements get to the point, in seconds. The village above waits for the same moments. */
export const TELL = { morning: 5, name: 3, role: 6, bang: 1.2 }

const one = <T,>(list: readonly T[], r: RoundView): T => list[(r.n * 5 + r.night) % list.length]

// ---------- lobby ----------

export function Lobby({ view, send }: PartyScreen<View, Intent>) {
  const s = view.settings
  const host = isHost(view)
  const n = Math.max(MIN, view.players.filter((p) => p.connected).length)
  const [bell, setBell] = useState(soundOn)
  const set = (settings: Partial<View['settings']>) => send({ type: 'settings', settings })
  const toggle = (role: Special) => {
    const cur = view.mix.specials
    set({ specials: SPECIALS.filter((x) => (x === role ? !cur.includes(x) : cur.includes(x))) })
  }
  const auto = s.specials === null && s.wolpis === null
  return (
    <PartyLobby view={view} min={MIN} send={send} start="Let night fall">
      <p className="label">Who lives here with {n} players</p>
      <p className="wp-mix">
        {mixText(view.mix)}
        {n > view.mix.wolpis + view.mix.specials.length && `, ${n - view.mix.wolpis - view.mix.specials.length} villagers`}
      </p>
      {host && (
        <>
          <div className="chips" role="group" aria-label="Special roles">
            {SPECIALS.map((role) => (
              <button key={role} className={`chip ${view.mix.specials.includes(role) ? 'on' : ''}`} aria-pressed={view.mix.specials.includes(role)} onClick={() => toggle(role)}>
                {ROLES[role].name}
              </button>
            ))}
          </div>
          <Choice
            label="Wolpertingers"
            value={s.wolpis ?? 0}
            options={[[0, 'Automatic'], ...Array.from({ length: Math.min(4, Math.max(2, mostWolpis(n))) }, (_, i) => [i + 1, String(i + 1)] as const)]}
            onPick={(v) => set({ wolpis: v || null })}
          />
          {!auto && (
            <button className="btn ghost small" onClick={() => set({ wolpis: null, specials: null })}>
              Back to our suggestion
            </button>
          )}
        </>
      )}
      <Choice
        label="First night"
        value={s.firstNight}
        options={[['tracks', 'Only tracks'], ['real', 'Somebody goes']]}
        onPick={(firstNight) => set({ firstNight })}
        disabled={!host}
      />
      <Choice label="The vote" value={s.openVote} options={[[true, 'Open'], [false, 'Secret']]} onPick={(openVote) => set({ openVote })} disabled={!host} />
      <Choice
        label="What the dragged-off were"
        value={s.showRoles}
        options={[[true, 'Is announced'], [false, 'Stays a secret']]}
        onPick={(showRoles) => set({ showRoles })}
        disabled={!host}
      />
      <Choice label="Time to talk" value={s.daySeconds} options={DAY_SECONDS.map((x) => [x, `${x / 60} min`] as const)} onPick={(daySeconds) => set({ daySeconds })} disabled={!host} />
      <Choice
        label="Bells and cockcrow on this phone"
        value={bell}
        options={[[false, 'Quiet'], [true, 'Loud']]}
        onPick={(on) => (setSound(on), setBell(on))}
      />
      {view.games > 0 && (
        <>
          <p className="label">Points so far</p>
          <Scores view={view} scores={view.scores} />
        </>
      )}
    </PartyLobby>
  )
}

// ---------- waiting and watching ----------

function Watching({ view, r }: { view: View; r: RoundView }) {
  return (
    <div className="content center">
      <Beast className="wp-search" />
      <h2>You’re a visitor today</h2>
      <p className="lede">
        The village has {r.alive.length} lights left. You move in when {nameOf(view, view.hostId)} starts the next game.
      </p>
    </div>
  )
}

export function Reveal(p: RoundProps) {
  const { view, r, send } = p
  const [seen, setSeen] = useState(r.ready)
  if (r.status === 'watching') return <Watching view={view} r={r} />
  const left = r.waitingFor - r.through
  return (
    <>
      <div className="content center">
        <BigWindow view={view} r={r} onSeen={() => setSeen(true)} />
        <p className="count">In this village: {mixText(r.mix)}.</p>
      </div>
      <div className="actions">
        <button className="btn primary" disabled={r.ready || !seen} onClick={() => send({ type: 'ready' })}>
          {r.ready ? `Waiting for ${left} more…` : seen ? 'I know who I am' : 'First have a look'}
        </button>
        <HostRow {...p} skip="Let night fall now" />
      </div>
    </>
  )
}

// ---------- night ----------

export function Night(p: RoundProps) {
  const { view, r, now, send } = p
  const [answer, setAnswer] = useState(r.myAnswer)
  const [act, setAct] = useState(r.myAct)
  const [step, setStep] = useState(answer ? 2 : 1)
  if (r.status === 'watching') return <Watching view={view} r={r} />
  if (r.status === 'ghost') return <GhostNight {...p} />
  const role = r.role!

  // the same for everybody: two questions, one row of houses, one line of small print
  const pick = (id: string) => {
    if (step === 1) {
      setAnswer(id)
      send({ type: 'answer', target: id })
      setTimeout(() => setStep(2), 350)
    } else if (id !== r.notAgain && !(role === 'wolpi' && r.roles[id] === 'wolpi')) {
      setAct(id)
      send({ type: 'act', target: id })
    }
  }
  const sub = (id: string) => {
    if (step === 1) return null
    if (id === r.notAgain) return 'had the bed last night'
    if (role === 'wolpi' && r.roles[id] === 'wolpi') return 'one of you'
    const pals = Object.entries(r.pack ?? {}).filter(([by, target]) => by !== view.me && target === id)
    return pals.length ? `by ${pals.map(([by]) => nameIn(view, by)).join(', ')}` : null
  }
  const left = r.waitingFor - r.through
  const ends = Math.ceil(((r.endsAt ?? now) - now) / 1000)
  const tracksOnly = role === 'wolpi' && r.night === 1 && view.settings.firstNight === 'tracks'
  return (
    <>
      <div className="content">
        <div className="wp-steps" role="tablist">
          <button role="tab" aria-selected={step === 1} onClick={() => setStep(1)}>
            1. Gossip{answer && ' ✓'}
          </button>
          <button role="tab" aria-selected={step === 2} disabled={!answer} onClick={() => setStep(2)}>
            2. Your night
          </button>
        </div>
        <p className="wp-question">{step === 1 ? QUESTIONS[r.question] : tracksOnly ? 'At whose door do you leave tracks tonight?' : ROLES[role].night}</p>
        <Houses view={view} r={r} ids={r.alive} sel={step === 1 ? answer : act} sub={sub} onPick={pick} label={step === 1 ? 'Gossip' : 'Your night'} />
        <p className="count wp-small">
          {ends < 15
            ? `The night is nearly over: ${Math.max(1, ends)} s.`
            : !answer
              ? 'Tap a house. In the morning you all hear who was named most.'
              : !act
                ? 'Gossip noted. Now tap a house for your night. You can change both until the bell.'
                : left > 0
                  ? `Waiting for ${left} more, then for the church bell.`
                  : 'Everybody has settled. Waiting for the church bell.'}
        </p>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip="Ring the bell now" />
      </div>
    </>
  )
}

function GhostNight(p: RoundProps) {
  const { view, r, send } = p
  return (
    <>
      <div className="content">
        <h2>You haunt the village</h2>
        <p className="lede">Ghosts choose the silly question for tomorrow night. Not a word to the living.</p>
        <div className="wp-offers" role="radiogroup" aria-label="Question for tomorrow night">
          {r.offers?.map((q, i) => (
            <button key={q} role="radio" aria-checked={r.myAsk === i} className={`wp-offer ${r.myAsk === i ? 'sel' : ''}`} onClick={() => send({ type: 'ask', choice: i })}>
              {QUESTIONS[q]}
            </button>
          ))}
        </div>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip="Ring the bell now" />
      </div>
    </>
  )
}

// ---------- morning ----------

const GONE = [
  'One slipper is still lying in the yard.',
  'The dog saw it all, and isn’t talking.',
  'There are feathers on the pillow. It was not a feather pillow.',
  'The soup is still warm. The spoon is gone too.',
  'Somebody heard wings. Somebody else heard hopping.',
]
const QUIET = [
  'Only a doormat has been chewed.',
  'The goat looks as if it knows something.',
  'Not a hair out of place, not a feather in the yard.',
  'Somebody ate the geraniums, but that may have been the goat.',
]

function GoOn({ p, label }: { p: RoundProps; label: string }) {
  return isHost(p.view) ? (
    <button className="btn primary" onClick={() => p.send({ type: 'skip', phase: p.r.phase })}>
      {label}
    </button>
  ) : null
}

export function Morning(p: Timed) {
  const { view, r, t } = p
  const n = r.news
  if (n?.k !== 'night') return null
  const told = t >= TELL.morning
  const me = n.dead === view.me
  const name = nameIn(view, n.dead)
  const role = n.dead && Object.hasOwn(r.roles, n.dead) ? r.roles[n.dead] : null
  return (
    <>
      <div className="content center" aria-live="polite">
        {!told ? (
          <h2 className="wp-hush" key="hush">
            {t < 2.4 ? 'The cock crows.' : 'The village counts its lights…'}
          </h2>
        ) : n.dead ? (
          <div className="wp-told" key="told">
            {role && <Portrait role={role} className="wp-lost" />}
            <h2 className="wp-shout">{me ? 'They came for you' : `${name} is gone`}</h2>
            <p className="lede">
              Dragged off into the woods. {one(GONE, r)}{' '}
              {role ? <b>{me ? `You were ${ROLES[role].a}.` : `${name} was ${ROLES[role].a}.`}</b> : <b>What {name} was, nobody knows.</b>}
            </p>
          </div>
        ) : (
          <div className="wp-told" key="told">
            <h2 className="wp-shout">{n.tracks ? `Tracks at ${n.tracks === view.me ? 'your' : `${nameIn(view, n.tracks)}’s`} door` : 'Everybody is there'}</h2>
            <p className="lede">
              {n.tracks ? 'Hare in front, goose behind, and something with claws. Nobody is missing yet, but something was here.' : one(QUIET, r)}
            </p>
          </div>
        )}
      </div>
      <div className="actions">
        {told && (
          <>
            <Peek view={view} r={r} label={r.status === 'alive' ? 'Hold for your news of the night' : undefined} />
            <GoOn p={p} label={r.shooter || (n.dead && role === 'jaga') ? 'And the Jaga?' : 'Off to the Wirtshaus'} />
          </>
        )}
      </div>
    </>
  )
}

// ---------- day ----------

const Head = ({ text, children }: { text: string; children: ReactNode }) => (
  <div className="wp-head">
    <h2>{text}</h2>
    {children}
  </div>
)

function GossipCard({ view, r }: { view: View; r: RoundView }) {
  const g = r.gossip
  if (!g) return null
  const [[, most]] = g.top
  const first = g.top.filter(([, n]) => n === most).map(([id]) => nameIn(view, id))
  return (
    <div className="wp-card">
      <p className="label">Gossip of the night</p>
      <p className="wp-gossip">{QUESTIONS[g.q]}</p>
      <p>
        <b>{listNames(first)}</b>, {first.length > 1 ? `with ${most} of ${g.total} each.` : `say ${most} of ${g.total}.`}
      </p>
    </div>
  )
}

function GoneLine({ view, r }: { view: View; r: RoundView }) {
  if (!r.gone.length) return null
  return (
    <p className="wp-small">
      Gone:{' '}
      {r.gone.map((g) => (Object.hasOwn(r.roles, g.id) && (r.status !== 'ghost' || g.how !== 'night' || view.settings.showRoles) ? `${nameIn(view, g.id)} (${ROLES[r.roles[g.id]].name})` : nameIn(view, g.id))).join(', ')}
      .
    </p>
  )
}

export function Day(p: RoundProps) {
  const { view, r, now, send } = p
  const alive = r.status === 'alive'
  const on = r.enough.includes(view.me)
  const need = Math.floor(r.waitingFor / 2) + 1
  const have = r.enough.filter((id) => view.players.some((x) => x.id === id && x.connected)).length
  const tracks = r.news?.k === 'night' ? r.news.tracks : null
  return (
    <>
      <div className="content">
        <Head text={r.status === 'ghost' ? 'You may listen' : 'Who was it?'}>
          <Timer endsAt={r.endsAt} total={view.settings.daySeconds * 1000} now={now} />
        </Head>
        {r.status === 'ghost' ? (
          <>
            <p className="lede">Whom will they vote out? Place your bet, and don’t say a word.</p>
            <Houses view={view} r={r} ids={r.alive} sel={r.myBet} onPick={(id) => send({ type: 'bet', target: id })} label="Your bet" />
          </>
        ) : (
          <p className="lede">
            {tracks
              ? `Why were they at ${tracks === view.me ? 'your' : `${nameIn(view, tracks)}’s`} door? Ask each other what you did last night. Anybody may lie.`
              : 'Ask each other what you did last night. Anybody may lie.'}
          </p>
        )}
        <GossipCard view={view} r={r} />
        <p className="wp-small">Moved in at the start: {mixText(r.mix)}.</p>
        <GoneLine view={view} r={r} />
      </div>
      <div className="actions">
        <Peek view={view} r={r} label={alive ? 'Hold for your news of the night' : undefined} />
        {alive && (
          <button className={`btn ${on ? 'secondary' : 'primary'}`} aria-pressed={on} onClick={() => send({ type: 'enough', on: !on })}>
            {on ? `You want to vote (${have} of ${need} needed)` : have ? `Let’s vote (${have} of ${need} needed)` : 'Let’s vote'}
          </button>
        )}
        <HostRow {...p} skip="Vote now" />
      </div>
    </>
  )
}

// ---------- vote ----------

export function Vote(p: RoundProps) {
  const { view, r, now, send } = p
  const [mine, setMine] = useState(r.myVote)
  const can = r.status === 'alive'
  const ids = r.runoff ?? r.alive
  const choose = (target: string | null) => {
    setMine(target)
    send({ type: 'vote', target })
  }
  const votersOf = (target: string | null) => Object.entries(r.votes ?? {}).filter(([, x]) => x === target).map(([by]) => nameIn(view, by))
  const waiting = r.alive.filter((id) => !r.voted.includes(id) && view.players.some((x) => x.id === id && x.connected))
  const nobody = votersOf(null)
  return (
    <>
      <div className="content">
        <Head text={r.runoff ? 'A tie! Once more' : 'Who has to leave?'}>
          <Timer endsAt={r.endsAt} total={(r.runoff ? SECONDS.runoff : SECONDS.vote) * 1000} now={now} />
        </Head>
        <Houses
          view={view}
          r={r}
          ids={ids}
          sel={mine}
          disabled={!can}
          onPick={choose}
          label="Your vote"
          sub={(id) => (r.votes && votersOf(id).length ? votersOf(id).join(', ') : null)}
          badge={(id) => (r.votes ? votersOf(id).length : 0)}
        />
        {can && (
          <button className={`wp-nobody ${mine === null ? 'sel' : ''}`} aria-pressed={mine === null} onClick={() => choose(null)}>
            Nobody today{nobody.length > 0 && <span> ({nobody.join(', ')})</span>}
          </button>
        )}
        <p className="count wp-small">
          {!can
            ? 'The living are voting.'
            : waiting.length === 0
              ? 'All votes are in.'
              : waiting.length > 4
                ? `${waiting.length} people haven’t voted yet.${mine !== undefined ? ' You can still change your mind.' : ''}`
                : `Waiting for ${listNames(waiting.map((id) => (id === view.me ? 'you' : nameIn(view, id))))}.${mine !== undefined ? ' You can still change your mind.' : ''}`}
        </p>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip="Close the vote" />
      </div>
    </>
  )
}

const LAST_WORDS: Record<keyof typeof ROLES, string> = {
  wolpi: 'Out come the antlers!',
  kraeuter: 'Who reads the tea leaves now?',
  wirt: 'And who pours the beer now?',
  jaga: 'And the gun is loaded.',
  tandler: 'The glue pot is still warm.',
  villager: 'An honest soul. This is awkward.',
}

export function Verdict(p: Timed) {
  const { view, r, t } = p
  const n = r.news
  if (n?.k !== 'vote') return null
  const me = n.out === view.me
  const role = n.out ? r.roles[n.out] : null
  const name = nameIn(view, n.out)
  const by = (id: string) => (n.votes ? Object.entries(n.votes).filter(([, x]) => x === id).map(([v]) => nameIn(view, v)) : [])
  return (
    <>
      <div className="content center" aria-live="polite">
        {t < TELL.name ? (
          <h2 className="wp-hush">The village has made up its mind…</h2>
        ) : (
          <div className="wp-told">
            {n.out && role && (
              <div className={`wp-flip ${t >= TELL.role ? 'on' : ''}`}>
                <span className="wp-window open">
                  <span className="wp-room">{t >= TELL.role ? <Portrait role={role} /> : <b>?</b>}</span>
                </span>
              </div>
            )}
            <h2 className="wp-shout">
              {!n.out ? 'Nobody has to go' : t < TELL.role ? (me ? 'You have to go' : `${name} has to go`) : me ? `You were ${ROLES[role!].a}` : `${name} was ${ROLES[role!].a}`}
            </h2>
            {!n.out ? (
              <p className="lede">{n.tie ? 'Another tie. You are a stubborn lot.' : n.counts.length ? 'Not enough of you agreed on anybody.' : 'You are all very polite to each other.'}</p>
            ) : t >= TELL.role ? (
              <p className="lede">
                {n.glued && role !== 'wolpi' ? 'The antlers came off in the mayor’s hands: glued on! The Tandler has his specimen.' : LAST_WORDS[role!]}
                {n.glued && role === 'wolpi' && ' There were glued ones over the real ones, so the Tandler is happy too.'}
              </p>
            ) : null}
            <ul className="wp-counts">
              {n.counts.map(([id, c]) => (
                <li key={id} className={id === n.out ? 'top' : ''}>
                  <b>{c}</b>
                  <div>
                    {nameIn(view, id)}
                    {by(id).length > 0 && <span> from {by(id).join(', ')}</span>}
                  </div>
                </li>
              ))}
              {n.nobody > 0 && (
                <li>
                  <b>{n.nobody}</b> <div>for nobody</div>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="actions">{t >= TELL.role && <GoOn p={p} label={role === 'jaga' ? 'And the Jaga?' : 'Go on'} />}</div>
    </>
  )
}

// ---------- the Jaga ----------

export function Shot(p: RoundProps) {
  const { view, r, now, send } = p
  const mine = r.shooter === view.me
  const [sel, setSel] = useState<string | null>(null)
  return (
    <>
      <div className={`content ${mine ? '' : 'center'}`}>
        {!mine && <Portrait role="jaga" className="wp-lost" />}
        <Head text={mine ? 'One last shot' : `${nameIn(view, r.shooter)} is the Jaga`}>
          <Timer endsAt={r.endsAt} total={SECONDS.shot * 1000} now={now} />
        </Head>
        <p className="lede">{mine ? 'You have to go, but you take somebody along. Whom?' : 'One last shot is left, and the barrel is moving. Say something nice.'}</p>
        {mine && <Houses view={view} r={r} ids={r.alive} sel={sel} onPick={setSel} label="Your last shot" />}
      </div>
      <div className="actions">
        {mine && (
          <>
            <button className="btn primary" disabled={!sel} onClick={() => sel && send({ type: 'shoot', target: sel })}>
              {sel ? `Shoot ${nameIn(view, sel)}` : 'Tap a house'}
            </button>
            <button className="btn ghost small" onClick={() => send({ type: 'shoot', target: null })}>
              Shoot into the air
            </button>
          </>
        )}
        {!mine && <HostRow {...p} skip="Go on without a shot" />}
      </div>
    </>
  )
}

export function Bang(p: Timed) {
  const { view, r, t } = p
  const n = r.news
  if (n?.k !== 'shot') return null
  const role = n.target ? r.roles[n.target] : null
  const me = n.target === view.me
  return (
    <>
      <div className="content center" aria-live="polite">
        {t < TELL.bang ? (
          <h2 className="wp-hush">{nameIn(view, n.by)} takes aim…</h2>
        ) : (
          <div className="wp-told wp-bang">
            {role && <Portrait role={role} className="wp-lost" />}
            <h2 className="wp-shout">Bang!</h2>
            <p className="lede">
              {n.target && role ? (
                <>
                  {me ? 'That was you.' : `${nameIn(view, n.target)} goes along.`} <b>{me ? `You were ${ROLES[role].a}.` : `${nameIn(view, n.target)} was ${ROLES[role].a}.`}</b>
                </>
              ) : (
                'Into the air. Only a weathercock is hurt.'
              )}
            </p>
          </div>
        )}
      </div>
      <div className="actions">{t >= TELL.bang && <GoOn p={p} label="Go on" />}</div>
    </>
  )
}

// ---------- the end ----------

function Line({ e, view, r }: { e: Entry; view: View; r: RoundView }) {
  const name = (id: string) => <b>{nameIn(view, id)}</b>
  const parts: ReactNode[] = []
  if (e.k === 'night') {
    if (!e.hunted) parts.push('The Wolpertingers stayed at home.')
    else if (e.tracks) parts.push(<>They only left tracks at {name(e.hunted)}’s door.</>)
    else if (e.dead) parts.push(<>The Wolpertingers dragged off {name(e.dead)}.</>)
    else parts.push(<>The Wolpertingers came for {name(e.hunted)}, who slept at the inn.</>)
    if (e.bed && (e.tracks || e.bed !== e.hunted)) parts.push(<>The bed at the inn went to {name(e.bed)}.</>)
    if (e.glued) parts.push(<>The Tandler glued antlers on {name(e.glued)}.</>)
    if (e.saw) parts.push(<>The Kräuterweib looked at {name(e.saw)}: {!e.antlers ? 'no antlers.' : r.roles[e.saw] === 'wolpi' ? 'antlers!' : 'antlers, but glued on.'}</>)
  } else if (e.k === 'vote') {
    parts.push(e.out ? <>The village sent {name(e.out)} away, {ROLES[r.roles[e.out]].a}{e.glued ? ' with the Tandler’s antlers on' : ''}.</> : 'The village sent nobody away.')
  } else if (e.k === 'shot') {
    parts.push(e.target ? <>{name(e.by)} fired one last shot and took {name(e.target)} along.</> : <>{name(e.by)} fired into the air.</>)
  } else parts.push(<>{name(e.id)} left the village.</>)
  return (
    <li className={e.k}>
      <span className="wp-when">{e.k === 'night' ? `Night ${e.n}` : `Day ${e.n}`}</span>
      <span>
        {parts.map((x, i) => (
          <span key={i}>{x} </span>
        ))}
      </span>
    </li>
  )
}

export function End({ view, r, send }: RoundProps) {
  const e = r.ending!
  const host = isHost(view)
  const settled = useSettled()
  const won = (e.gain[view.me] ?? 0) > 0
  const wolpis = r.ids.filter((id) => r.roles[id] === 'wolpi').map((id) => nameIn(view, id))
  const head = e.winner === 'village' ? 'The village can sleep again' : e.winner === 'wolpi' ? 'The woods take the village' : r.alive.length ? 'Everybody nodded off' : 'Nobody is left'
  return (
    <>
      <div className="content">
        <h2 className="wp-shout">{head}</h2>
        <p className="lede">
          {e.winner === 'nobody' && (r.alive.length ? 'Three days without a loss. The Wolpertingers got bored and moved on, so nobody wins. ' : 'The last two took each other along, so nobody wins. ')}
          {wolpis.length > 1 ? `${listNames(wolpis)} were the Wolpertingers.` : `${wolpis[0]} was the Wolpertinger.`}
          {e.sold && ` ${nameIn(view, e.sold)}, the Tandler, sold a stuffed specimen and wins too.`}
          {r.role && <b> {won ? 'You win.' : 'You lose.'}</b>}
        </p>
        <ul className="wp-cast">
          {r.ids.map((id) => {
            const g = r.gone.find((x) => x.id === id)
            return (
              <li key={id} className={g ? 'gone' : ''}>
                <Portrait role={r.roles[id]} />
                <b>{nameIn(view, id)}</b>
                <span>{ROLES[r.roles[id]].name}</span>
                <em>{!g ? 'made it' : { night: `dragged off, night ${g.night}`, vote: `voted out, day ${g.night}`, shot: `shot, day ${g.night}`, left: 'left' }[g.how]}</em>
              </li>
            )
          })}
        </ul>
        <div className="wp-card">
          <p className="label">What really happened</p>
          <ol className="wp-log">{r.log?.map((x, i) => <Line key={i} e={x} view={view} r={r} />)}</ol>
        </div>
        {(e.nose || e.oracle) && (
          <p className="wp-small">
            {e.nose && `Finest nose: ${listNames(e.nose.ids.map((id) => nameIn(view, id)))}, on the right trail ${times(e.nose.hits)}. `}
            {e.oracle && `Wisest ghost: ${listNames(e.oracle.ids.map((id) => nameIn(view, id)))}, foresaw the vote ${times(e.oracle.hits)}.`}
          </p>
        )}
        <p className="label">Points so far</p>
        <Scores view={view} scores={view.scores} note={(id) => (e.gain[id] ? `+${e.gain[id]}` : '')} />
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              Another game
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)} to start the next game…</p>
        )}
      </div>
    </>
  )
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
