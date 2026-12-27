// One component per phase. All of them answer "what do I do now?" first.
import { type ReactNode, useState } from 'react'
import { DAY_SECONDS, type Entry, MIN, mostWolpis, type RoundView, SECONDS, type Special, SPECIALS, type View } from '../../game/wolpertinger/game'
import { QUESTIONS } from '../../game/wolpertinger/questions'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
import { Choice, isHost, nameOf, PartyLobby, Scores, Timer } from '../party/kit'
import type { PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { Intent } from '../../game/wolpertinger/game'
import { Beast, Portrait } from './art'
import { BigWindow, HostRow, Houses, nameIn, Peek, type RoundProps } from './bits'
import { mixText, ROLES } from './roles'
import { setSound, soundOn } from './sound'

type Timed = RoundProps & { at: number }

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
  const plain = n - view.mix.wolpis - view.mix.specials.length
  const auto = s.specials === null && s.wolpis === null
  return (
    <PartyLobby view={view} min={MIN} send={send} start={t('Let night fall')}>
      <p className="label">{t('Who lives here with {n} players', { n })}</p>
      <p className="wp-mix">
        {mixText(view.mix)}
        {plain > 0 && `, ${t(plain === 1 ? '{n} villager' : '{n} villagers', { n: plain })}`}
      </p>
      {host && (
        <>
          <div className="chips" role="group" aria-label={t('Special roles')}>
            {SPECIALS.map((role) => (
              <button key={role} className={`chip ${view.mix.specials.includes(role) ? 'on' : ''}`} aria-pressed={view.mix.specials.includes(role)} onClick={() => toggle(role)}>
                {t(ROLES[role].name)}
              </button>
            ))}
          </div>
          <Choice
            label={t('Wolpertingers')}
            value={s.wolpis ?? 0}
            options={[[0, t('Automatic')], ...Array.from({ length: Math.min(4, Math.max(2, mostWolpis(n))) }, (_, i) => [i + 1, String(i + 1)] as const)]}
            onPick={(v) => set({ wolpis: v || null })}
          />
          {!auto && (
            <button className="btn ghost small" onClick={() => set({ wolpis: null, specials: null })}>
              {t('Back to our suggestion')}
            </button>
          )}
        </>
      )}
      <Choice
        label={t('First night')}
        value={s.firstNight}
        options={[['tracks', t('Only tracks')], ['real', t('Somebody goes')]]}
        onPick={(firstNight) => set({ firstNight })}
        disabled={!host}
      />
      <Choice label={t('The vote')} value={s.openVote} options={[[true, t('Open##vote')], [false, t('Secret##vote')]]} onPick={(openVote) => set({ openVote })} disabled={!host} />
      <Choice
        label={t('What the dragged-off were')}
        value={s.showRoles}
        options={[[true, t('Is announced')], [false, t('Stays a secret')]]}
        onPick={(showRoles) => set({ showRoles })}
        disabled={!host}
      />
      <Choice label={t('Time to talk')} value={s.daySeconds} options={DAY_SECONDS.map((x) => [x, t('{n} min', { n: x / 60 })] as const)} onPick={(daySeconds) => set({ daySeconds })} disabled={!host} />
      <Choice
        label={t('Bells and cockcrow on this phone')}
        value={bell}
        options={[[false, t('Quiet')], [true, t('Loud')]]}
        onPick={(on) => (setSound(on), setBell(on))}
      />
      {view.games > 0 && (
        <>
          <p className="label">{t('Points so far')}</p>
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
      <h2>{t('You’re a visitor today')}</h2>
      <p className="lede">
        {t(r.alive.length === 1 ? 'The village has {n} light left. You move in when {name} starts the next game.' : 'The village has {n} lights left. You move in when {name} starts the next game.', { n: r.alive.length, name: nameOf(view, view.hostId) })}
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
        <p className="count">{t('In this village: {mix}.', { mix: mixText(r.mix) })}</p>
      </div>
      <div className="actions">
        <button className="btn primary" disabled={r.ready || !seen} onClick={() => send({ type: 'ready' })}>
          {t(r.ready ? 'Waiting for {n} more…' : seen ? 'I know who I am' : 'First have a look', { n: left })}
        </button>
        <HostRow {...p} skip={t('Let night fall now')} />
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
    if (id === r.notAgain) return t('had the bed last night')
    if (role === 'wolpi' && r.roles[id] === 'wolpi') return t('one of you')
    const pals = Object.entries(r.pack ?? {}).filter(([by, target]) => by !== view.me && target === id)
    return pals.length ? t('by {names}', { names: pals.map(([by]) => nameIn(view, by)).join(', ') }) : null
  }
  const left = r.waitingFor - r.through
  const ends = Math.ceil(((r.endsAt ?? now) - now) / 1000)
  const tracksOnly = role === 'wolpi' && r.night === 1 && view.settings.firstNight === 'tracks'
  return (
    <>
      <div className="content">
        <div className="wp-steps" role="tablist">
          <button role="tab" aria-selected={step === 1} onClick={() => setStep(1)}>
            {t('1. Gossip')}{answer && ' ✓'}
          </button>
          <button role="tab" aria-selected={step === 2} disabled={!answer} onClick={() => setStep(2)}>
            {t('2. Your night')}
          </button>
        </div>
        <p className="wp-question">{t(step === 1 ? QUESTIONS[r.question] : tracksOnly ? 'At whose door do you leave tracks tonight?' : ROLES[role].night)}</p>
        <Houses view={view} r={r} ids={r.alive} sel={step === 1 ? answer : act} sub={sub} onPick={pick} label={t(step === 1 ? 'Gossip' : 'Your night')} />
        <p className="count wp-small">
          {ends < 15
            ? t('The night is nearly over: {n} s.', { n: Math.max(1, ends) })
            : !answer
              ? t('Tap a house. In the morning you all hear who was named most.')
              : !act
                ? t('Gossip noted. Now tap a house for your night. You can change both until the bell.')
                : left > 0
                  ? t('Waiting for {n} more, then for the church bell.', { n: left })
                  : t('Everybody has settled. Waiting for the church bell.')}
        </p>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip={t('Ring the bell now')} />
      </div>
    </>
  )
}

function GhostNight(p: RoundProps) {
  const { view, r, send } = p
  return (
    <>
      <div className="content">
        <h2>{t('You haunt the village')}</h2>
        <p className="lede">{t('Ghosts choose the silly question for tomorrow night. Not a word to the living.')}</p>
        <div className="wp-offers" role="radiogroup" aria-label={t('Question for tomorrow night')}>
          {r.offers?.map((q, i) => (
            <button key={q} role="radio" aria-checked={r.myAsk === i} className={`wp-offer ${r.myAsk === i ? 'sel' : ''}`} onClick={() => send({ type: 'ask', choice: i })}>
              {t(QUESTIONS[q])}
            </button>
          ))}
        </div>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip={t('Ring the bell now')} />
      </div>
    </>
  )
}

// ---------- morning ----------

export const GONE = [
  'One slipper is still lying in the yard.',
  'The dog saw it all, and isn’t talking.',
  'There are feathers on the pillow. It was not a feather pillow.',
  'The soup is still warm. The spoon is gone too.',
  'Somebody heard wings. Somebody else heard hopping.',
]
export const QUIET = [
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
  const { view, r, at } = p
  const n = r.news
  if (n?.k !== 'night') return null
  const told = at >= TELL.morning
  const me = n.dead === view.me
  const name = nameIn(view, n.dead)
  const role = n.dead && Object.hasOwn(r.roles, n.dead) ? r.roles[n.dead] : null
  return (
    <>
      <div className="content center" aria-live="polite">
        {!told ? (
          <h2 className="wp-hush" key="hush">
            {t(at < 2.4 ? 'The cock crows.' : 'The village counts its lights…')}
          </h2>
        ) : n.dead ? (
          <div className="wp-told" key="told">
            {role && <Portrait role={role} className="wp-lost" />}
            <h2 className="wp-shout">{t(me ? 'They came for you' : '{name} is gone', { name })}</h2>
            <p className="lede">
              {t('Dragged off into the woods.')} {t(one(GONE, r))}{' '}
              <b>{role ? t(me ? 'You were {role}.' : '{name} was {role}.', { name, role: t(ROLES[role].a) }) : t('What {name} was, nobody knows.', { name })}</b>
            </p>
          </div>
        ) : (
          <div className="wp-told" key="told">
            <h2 className="wp-shout">{t(!n.tracks ? 'Everybody is there' : n.tracks === view.me ? 'Tracks at your door' : 'Tracks at {name}’s door', { name: nameIn(view, n.tracks) })}</h2>
            <p className="lede">
              {t(n.tracks ? 'Hare in front, goose behind, and something with claws. Nobody is missing yet, but something was here.' : one(QUIET, r))}
            </p>
          </div>
        )}
      </div>
      <div className="actions">
        {told && (
          <>
            <Peek view={view} r={r} label={r.status === 'alive' ? t('Hold for your news of the night') : undefined} />
            <GoOn p={p} label={t(r.shooter || (n.dead && role === 'jaga') ? 'And the Jaga?' : 'Off to the Wirtshaus')} />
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
      <p className="label">{t('Gossip of the night')}</p>
      <p className="wp-gossip">{t(QUESTIONS[g.q])}</p>
      <p>
        {rich(first.length > 1 ? '<b>{names}</b>, with {n} of {total} each.' : '<b>{names}</b>, say {n} of {total}.', { names: listOf(first), n: most, total: g.total })}
      </p>
    </div>
  )
}

function GoneLine({ view, r }: { view: View; r: RoundView }) {
  if (!r.gone.length) return null
  return (
    <p className="wp-small">
      {t('Gone: {names}.', {
        names: r.gone.map((g) => (Object.hasOwn(r.roles, g.id) && (r.status !== 'ghost' || g.how !== 'night' || view.settings.showRoles) ? `${nameIn(view, g.id)} (${t(ROLES[r.roles[g.id]].name)})` : nameIn(view, g.id))).join(', '),
      })}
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
        <Head text={t(r.status === 'ghost' ? 'You may listen' : 'Who was it?')}>
          <Timer endsAt={r.endsAt} total={view.settings.daySeconds * 1000} now={now} />
        </Head>
        {r.status === 'ghost' ? (
          <>
            <p className="lede">{t('Whom will they vote out? Place your bet, and don’t say a word.')}</p>
            <Houses view={view} r={r} ids={r.alive} sel={r.myBet} onPick={(id) => send({ type: 'bet', target: id })} label={t('Your bet')} />
          </>
        ) : (
          <p className="lede">
            {tracks && t(tracks === view.me ? 'Why were they at your door?' : 'Why were they at {name}’s door?', { name: nameIn(view, tracks) })}{' '}
            {t('Ask each other what you did last night. Anybody may lie.')}
          </p>
        )}
        <GossipCard view={view} r={r} />
        <p className="wp-small">{t('Moved in at the start: {mix}.', { mix: mixText(r.mix) })}</p>
        <GoneLine view={view} r={r} />
      </div>
      <div className="actions">
        <Peek view={view} r={r} label={alive ? t('Hold for your news of the night') : undefined} />
        {alive && (
          <button className={`btn ${on ? 'secondary' : 'primary'}`} aria-pressed={on} onClick={() => send({ type: 'enough', on: !on })}>
            {t(on ? 'You want to vote ({n} of {need} needed)' : have ? 'Let’s vote ({n} of {need} needed)' : 'Let’s vote', { n: have, need })}
          </button>
        )}
        <HostRow {...p} skip={t('Vote now')} />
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
        <Head text={t(r.runoff ? 'A tie! Once more' : 'Who has to leave?')}>
          <Timer endsAt={r.endsAt} total={(r.runoff ? SECONDS.runoff : SECONDS.vote) * 1000} now={now} />
        </Head>
        <Houses
          view={view}
          r={r}
          ids={ids}
          sel={mine}
          disabled={!can}
          onPick={choose}
          label={t('Your vote')}
          sub={(id) => (r.votes && votersOf(id).length ? votersOf(id).join(', ') : null)}
          badge={(id) => (r.votes ? votersOf(id).length : 0)}
        />
        {can && (
          <button className={`wp-nobody ${mine === null ? 'sel' : ''}`} aria-pressed={mine === null} onClick={() => choose(null)}>
            {t('Nobody today')}{nobody.length > 0 && <span> ({nobody.join(', ')})</span>}
          </button>
        )}
        <p className="count wp-small">
          {!can
            ? t('The living are voting.')
            : waiting.length === 0
              ? t('All votes are in.')
              : waiting.length > 4
                ? t('{n} people haven’t voted yet.', { n: waiting.length })
                : t('Waiting for {names}.', { names: listOf(waiting.map((id) => (id === view.me ? t('you') : nameIn(view, id)))) })}
          {can && waiting.length > 0 && mine !== undefined && ` ${t('You can still change your mind.')}`}
        </p>
      </div>
      <div className="actions">
        <Peek view={view} r={r} />
        <HostRow {...p} skip={t('Close the vote')} />
      </div>
    </>
  )
}

export const LAST_WORDS: Record<keyof typeof ROLES, string> = {
  wolpi: 'Out come the antlers!',
  kraeuter: 'Who reads the tea leaves now?',
  wirt: 'And who pours the beer now?',
  jaga: 'And the gun is loaded.',
  tandler: 'The glue pot is still warm.',
  villager: 'An honest soul. This is awkward.',
}

export function Verdict(p: Timed) {
  const { view, r, at } = p
  const n = r.news
  if (n?.k !== 'vote') return null
  const me = n.out === view.me
  const role = n.out ? r.roles[n.out] : null
  const name = nameIn(view, n.out)
  const by = (id: string) => (n.votes ? Object.entries(n.votes).filter(([, x]) => x === id).map(([v]) => nameIn(view, v)) : [])
  return (
    <>
      <div className="content center" aria-live="polite">
        {at < TELL.name ? (
          <h2 className="wp-hush">{t('The village has made up its mind…')}</h2>
        ) : (
          <div className="wp-told">
            {n.out && role && (
              <div className={`wp-flip ${at >= TELL.role ? 'on' : ''}`}>
                <span className="wp-window open">
                  <span className="wp-room">{at >= TELL.role ? <Portrait role={role} /> : <b>?</b>}</span>
                </span>
              </div>
            )}
            <h2 className="wp-shout">
              {!n.out ? t('Nobody has to go') : at < TELL.role ? t(me ? 'You have to go' : '{name} has to go', { name }) : t(me ? 'You were {role}' : '{name} was {role}', { name, role: t(ROLES[role!].a) })}
            </h2>
            {!n.out ? (
              <p className="lede">{t(n.tie ? 'Another tie. You are a stubborn lot.' : n.counts.length ? 'Not enough of you agreed on anybody.' : 'You are all very polite to each other.')}</p>
            ) : at >= TELL.role ? (
              <p className="lede">
                {t(n.glued && role !== 'wolpi' ? 'The antlers came off in the mayor’s hands: glued on! The Tandler has his specimen.' : LAST_WORDS[role!])}
                {n.glued && role === 'wolpi' && ` ${t('There were glued ones over the real ones, so the Tandler is happy too.')}`}
              </p>
            ) : null}
            <ul className="wp-counts">
              {n.counts.map(([id, c]) => (
                <li key={id} className={id === n.out ? 'top' : ''}>
                  <b>{c}</b>
                  <div>
                    {nameIn(view, id)}
                    {by(id).length > 0 && <span> {t('from {names}', { names: by(id).join(', ') })}</span>}
                  </div>
                </li>
              ))}
              {n.nobody > 0 && (
                <li>
                  <b>{n.nobody}</b> <div>{t('for nobody')}</div>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="actions">{at >= TELL.role && <GoOn p={p} label={t(role === 'jaga' ? 'And the Jaga?' : 'Go on')} />}</div>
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
        <Head text={t(mine ? 'One last shot' : '{name} is the Jaga', { name: nameIn(view, r.shooter) })}>
          <Timer endsAt={r.endsAt} total={SECONDS.shot * 1000} now={now} />
        </Head>
        <p className="lede">{t(mine ? 'You have to go, but you take somebody along. Whom?' : 'One last shot is left, and the barrel is moving. Say something nice.')}</p>
        {mine && <Houses view={view} r={r} ids={r.alive} sel={sel} onPick={setSel} label={t('Your last shot')} />}
      </div>
      <div className="actions">
        {mine && (
          <>
            <button className="btn primary" disabled={!sel} onClick={() => sel && send({ type: 'shoot', target: sel })}>
              {t(sel ? 'Shoot {name}' : 'Tap a house', { name: nameIn(view, sel) })}
            </button>
            <button className="btn ghost small" onClick={() => send({ type: 'shoot', target: null })}>
              {t('Shoot into the air')}
            </button>
          </>
        )}
        {!mine && <HostRow {...p} skip={t('Go on without a shot')} />}
      </div>
    </>
  )
}

export function Bang(p: Timed) {
  const { view, r, at } = p
  const n = r.news
  if (n?.k !== 'shot') return null
  const role = n.target ? r.roles[n.target] : null
  const me = n.target === view.me
  return (
    <>
      <div className="content center" aria-live="polite">
        {at < TELL.bang ? (
          <h2 className="wp-hush">{t('{name} takes aim…', { name: nameIn(view, n.by) })}</h2>
        ) : (
          <div className="wp-told wp-bang">
            {role && <Portrait role={role} className="wp-lost" />}
            <h2 className="wp-shout">{t('Bang!')}</h2>
            <p className="lede">
              {n.target && role ? (
                <>
                  {t(me ? 'That was you.' : '{name} goes along.', { name: nameIn(view, n.target) })} <b>{t(me ? 'You were {role}.' : '{name} was {role}.', { name: nameIn(view, n.target), role: t(ROLES[role].a) })}</b>
                </>
              ) : (
                t('Into the air. Only a weathercock is hurt.')
              )}
            </p>
          </div>
        )}
      </div>
      <div className="actions">{at >= TELL.bang && <GoOn p={p} label={t('Go on')} />}</div>
    </>
  )
}

// ---------- the end ----------

function Line({ e, view, r }: { e: Entry; view: View; r: RoundView }) {
  const name = (id: string) => <b>{nameIn(view, id)}</b>
  const parts: ReactNode[] = []
  if (e.k === 'night') {
    if (!e.hunted) parts.push(t('The Wolpertingers stayed at home.'))
    else if (e.tracks) parts.push(rich('They only left tracks at {name}’s door.', { name: name(e.hunted) }))
    else if (e.dead) parts.push(rich('The Wolpertingers dragged off {name}.', { name: name(e.dead) }))
    else parts.push(rich('The Wolpertingers came for {name}, who slept at the inn.', { name: name(e.hunted) }))
    if (e.bed && (e.tracks || e.bed !== e.hunted)) parts.push(rich('The bed at the inn went to {name}.', { name: name(e.bed) }))
    if (e.glued) parts.push(rich('The Tandler glued antlers on {name}.', { name: name(e.glued) }))
    if (e.saw)
      parts.push(
        rich(
          !e.antlers ? 'The Kräuterweib looked at {name}: no antlers.'
          : r.roles[e.saw] === 'wolpi' ? 'The Kräuterweib looked at {name}: antlers!'
          : 'The Kräuterweib looked at {name}: antlers, but glued on.',
          { name: name(e.saw) },
        ),
      )
  } else if (e.k === 'vote') {
    parts.push(
      e.out
        ? rich(e.glued ? 'The village sent {name} away, {role} with the Tandler’s antlers on.' : 'The village sent {name} away, {role}.', { name: name(e.out), role: t(ROLES[r.roles[e.out]].a) })
        : t('The village sent nobody away.'),
    )
  } else if (e.k === 'shot') {
    parts.push(e.target ? rich('{name} fired one last shot and took {other} along.', { name: name(e.by), other: name(e.target) }) : rich('{name} fired into the air.', { name: name(e.by) }))
  } else parts.push(rich('{name} left the village.', { name: name(e.id) }))
  return (
    <li className={e.k}>
      <span className="wp-when">{t(e.k === 'night' ? 'Night {n}' : 'Day {n}', { n: e.n })}</span>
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
  const head = t(e.winner === 'village' ? 'The village can sleep again' : e.winner === 'wolpi' ? 'The woods take the village' : r.alive.length ? 'Everybody nodded off' : 'Nobody is left')
  return (
    <>
      <div className="content">
        <h2 className="wp-shout">{head}</h2>
        <p className="lede">
          {e.winner === 'nobody' && `${t(r.alive.length ? 'Three days without a loss. The Wolpertingers got bored and moved on, so nobody wins.' : 'The last two took each other along, so nobody wins.')} `}
          {t(wolpis.length > 1 ? '{names} were the Wolpertingers.' : '{names} was the Wolpertinger.', { names: listOf(wolpis) })}
          {e.sold && ` ${t('{name}, the Tandler, sold a stuffed specimen and wins too.', { name: nameIn(view, e.sold) })}`}
          {r.role && <b> {t(won ? 'You win.' : 'You lose.')}</b>}
        </p>
        <ul className="wp-cast">
          {r.ids.map((id) => {
            const g = r.gone.find((x) => x.id === id)
            return (
              <li key={id} className={g ? 'gone' : ''}>
                <Portrait role={r.roles[id]} />
                <b>{nameIn(view, id)}</b>
                <span>{t(ROLES[r.roles[id]].name)}</span>
                <em>{t(!g ? 'made it' : g.how === 'night' ? 'dragged off, night {n}' : g.how === 'vote' ? 'voted out, day {n}' : g.how === 'shot' ? 'shot, day {n}' : 'left', { n: g?.night ?? 0 })}</em>
              </li>
            )
          })}
        </ul>
        <div className="wp-card">
          <p className="label">{t('What really happened')}</p>
          <ol className="wp-log">{r.log?.map((x, i) => <Line key={i} e={x} view={view} r={r} />)}</ol>
        </div>
        {(e.nose || e.oracle) && (
          <p className="wp-small">
            {e.nose && `${t('Finest nose: {names}, on the right trail {times}.', { names: listOf(e.nose.ids.map((id) => nameIn(view, id))), times: times(e.nose.hits) })} `}
            {e.oracle && t('Wisest ghost: {names}, foresaw the vote {times}.', { names: listOf(e.oracle.ids.map((id) => nameIn(view, id))), times: times(e.oracle.hits) })}
          </p>
        )}
        <p className="label">{t('Points so far')}</p>
        <Scores view={view} scores={view.scores} note={(id) => (e.gain[id] ? `+${e.gain[id]}` : '')} />
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              {t('Another game')}
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to start the next game…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}

const times = (n: number) => t(n === 1 ? 'once' : n === 2 ? 'twice' : '{n} times', { n })
