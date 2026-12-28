// The party: the letters are opened, one page at a time, on all phones together.
import { useEffect, useRef, useState } from 'react'
import { kindOf, PAGE_FREE, pageKey, type LinkView, type RoundView, type StilleIntent, type StilleView } from '../../game/stille-post/game'
import type { PlayerId } from '../../game/party/party'
import type { Session } from '../../net/session'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { nameOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Edelweiss, Horn, INK, PRIZE_ART, Postmark, REACTION_NAMES, REACTIONS, type Reaction, ReactionArt, seatColour, Stamp } from './art'
import { type Bag, linkKey, useResend } from './bag'
import { Drawing } from './Board'
import { type LetterLink, letterImage } from './letter'
import { glideTo, toTop } from './scroll'
import { play, setSound, soundOn } from './sound'
import { DID, I_DID, PRIZES, said, STEADY } from './words'

interface Props {
  view: StilleView
  round: RoundView
  now: number
  bag: Bag
  send: (i: StilleIntent) => void
}

const seatNo = (r: RoundView, id: PlayerId) => r.seats.findIndex((s) => s.id === id)
export const seatName = (v: StilleView, r: RoundView, id: PlayerId) => v.players.find((p) => p.id === id)?.name ?? r.seats.find((s) => s.id === id)?.name ?? t('Someone')

export function Reveal({ view, round, now, bag, send, session }: Props & { session: Session }) {
  const show = round.show!
  const { chain, shown, links } = show
  const open = shown === round.stops
  const mine = show.owner === view.me
  const host = view.me === view.hostId
  const ownerHere = view.players.some((p) => p.id === show.owner && p.connected)
  const free = now - show.at >= PAGE_FREE
  const may = mine || host || !ownerHere || free
  const owner = seatName(view, round, show.owner)
  useResend(links.some((l, k) => l.drawn && !bag.ink(linkKey(round.n, chain, k))), send)

  // Only what comes while we watch is played; after a reload the pages are just there.
  const first = useRef(`${chain}.${shown}`)
  const fresh = first.current !== `${chain}.${shown}`
  const [drawn, setDrawn] = useState(-1)
  const busy = fresh && shown > 0 && links[shown - 1].drawn && drawn !== chain * 100 + shown
  const sent = useRef('')

  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!fresh) return
    play(shown === 0 ? 'horn' : 'paper')
    return shown ? glideTo(end.current) : toTop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain, shown])

  const next = () => {
    const at = pageKey(round, show)
    if (sent.current === at) return
    sent.current = at
    send({ type: 'next', at })
    // if it got lost on the way, let them press again
    setTimeout(() => sent.current === at && (sent.current = ''), 1500)
  }
  const nextMe = show.next === view.me, nextName = { name: show.next ? seatName(view, round, show.next) : '' }
  const given = links.reduce((n, l) => n + l.likes, 0)
  const last = chain + 1 === round.seats.length
  const label = shown === 0
    ? t(mine ? 'Open your letter' : "Open {owner}'s letter", { owner })
    : open
      ? last ? t('On to the prize-giving') : t('Next letter: {name}', { name: seatName(view, round, round.seats[chain + 1].id) })
      : kindOf(shown) === 'draw' ? t(nextMe ? 'What did you draw?' : 'What did {name} draw?', nextName) : t(nextMe ? 'What did you see?' : 'What did {name} see?', nextName)

  return (
    <>
      <div className={`content sp-reveal ${shown ? '' : 'closed'}`}>
        <div className="sp-side">
          <div className="sp-head">
            <h2>{t(mine ? 'Your letter' : "{owner}'s letter", { owner })}</h2>
            <Sound />
          </div>
          <ol className="sp-route" aria-hidden>
            {Array.from({ length: round.stops }, (_, k) => (
              <li key={k} className={k < shown ? 'on' : ''} style={k < shown ? { background: seatColour(seatNo(round, links[k].by)) } : undefined} />
            ))}
          </ol>
          {shown > 0 && !open && mine && <p className="sp-tip">{t('You turn the pages. Take your time.')}</p>}
          {open && <p className="sp-tip">{t('The best part gets your edelweiss.')}</p>}
        </div>
        {shown === 0 ? (
          <div className="sp-sealed" key={chain}>
            <div className="sp-cover big">
              <Stamp>
                <Horn size={46} />
              </Stamp>
              <Postmark>{chain + 1}</Postmark>
              <b>{owner}</b>
              <small>{t('once round the table and back')}</small>
            </div>
            <p className="sp-tip">{t(mine ? 'It is back. Shall we see what they made of it?' : ownerHere ? '{owner} opens it. Look up, listen, no peeking.' : '{owner} is offline. Anybody may open it.', { owner })}</p>
          </div>
        ) : (
          <div className="sp-scroll" key={chain}>
            {links.map((l, k) => (
              <LinkRow
                key={k}
                link={l}
                step={k}
                who={seatName(view, round, l.by)}
                me={l.by === view.me}
                initial={[...seatName(view, round, l.by)][0]}
                colour={seatColour(seatNo(round, l.by))}
                ink={bag.ink(linkKey(round.n, chain, k))}
                fresh={fresh && k === shown - 1}
                playing={busy && k === shown - 1}
                onDrawn={() => setDrawn(chain * 100 + shown)}
                like={open && l.by !== view.me ? () => (l.liked || play('stamp'), send({ type: 'like', chain, link: k })) : undefined}
              />
            ))}
          </div>
        )}
        <div ref={end} className="sp-end" />
      </div>
      <div className="actions sp-turn">
        <Reactions session={session} me={view.me} view={view} round={round} />
        {may ? (
          <button className={`btn ${mine || !ownerHere || (host && !mine && free) ? 'primary' : 'secondary'} sp-next`} disabled={busy} onClick={next}>
            {busy ? t('Watch it being drawn…') : label}
          </button>
        ) : (
          <p className="waiting">{t(open ? '{owner} goes on when everybody is done.' : shown ? '{owner} turns the page…' : 'Waiting for {owner}…', { owner })}</p>
        )}
        {open && (
          <div className="sp-after">
            <span>{links.some((l) => l.liked) ? t('{n} of {all} edelweiss given', { n: given, all: view.players.filter((p) => p.connected).length }) : t('Tap the edelweiss on the best part')}</span>
            <Keep owner={owner} links={toLetter(view, round, links, (k) => bag.ink(linkKey(round.n, chain, k)))} className="btn ghost small" />
          </div>
        )}
      </div>
    </>
  )
}

function LinkRow({ link, step, who, me, initial, colour, ink, fresh, playing, onDrawn, like }: {
  link: LinkView
  step: number
  who: string
  me: boolean
  initial: string
  colour: string
  ink: string | undefined
  fresh: boolean
  playing: boolean
  onDrawn: () => void
  like?: () => void
}) {
  return (
    <section className={`sp-link ${fresh ? 'fresh' : ''} ${link.liked ? 'liked' : ''}`}>
      <div>
        <header>
          <i style={{ background: colour }}>{initial}</i>
          <span>{link.auto
            ? rich(me ? 'The postman stood in for <b>you</b>' : 'The postman stood in for {name}', { name: <b>{who}</b> })
            : rich(me ? I_DID[kindOf(step)] : DID[kindOf(step)], { name: <b>{who}</b> })}</span>
          {like ? (
            <button className="sp-like" aria-pressed={link.liked} aria-label={t('Edelweiss for {name}, {n} so far', { name: who, n: link.likes })} onClick={like}>
              <Edelweiss />
              {link.likes > 0 && <b>{link.likes}</b>}
            </button>
          ) : (
            link.likes > 0 && (
              <span className="sp-like" aria-label={t('{n} edelweiss', { n: link.likes })}>
                <Edelweiss />
                <b>{link.likes}</b>
              </span>
            )
          )}
        </header>
        {link.drawn ? <Drawing ink={ink} play={playing} onDone={onDrawn} label={t(me ? 'Drawing by you' : 'Drawing by {name}', { name: who })} /> : <p className="sp-quote">{said(link)}</p>}
      </div>
    </section>
  )
}

function Sound() {
  const [on, setOn] = useState(soundOn)
  return (
    <button className="link sp-sound" aria-pressed={on} onClick={() => (setSound(!on), setOn(!on))}>
      {t(on ? 'Sound on' : 'Sound off')}
    </button>
  )
}

// ---------- reactions ----------

interface Flying {
  id: number
  kind: Reaction
  name: string
  x: number
  tilt: number
}
let flights = 0
const isReaction = (x: unknown): x is Reaction => REACTIONS.includes(x as Reaction)

/**
 * They only fly past, so they go over the side channel and never touch the state:
 * a phone tells the host, the host tells everybody.
 */
function Reactions({ session, me, view, round }: { session: Session; me: PlayerId; view: StilleView; round: RoundView }) {
  const [flying, setFlying] = useState<Flying[]>([])
  const names = useRef(view)
  names.current = view
  const launch = (kind: Reaction, by: PlayerId) => {
    const f: Flying = { id: ++flights, kind, name: by === me ? t('You') : seatName(names.current, round, by), x: 6 + Math.random() * 76, tilt: Math.random() * 40 - 20 }
    setFlying((all) => [...all.slice(-23), f])
    setTimeout(() => setFlying((all) => all.filter((x) => x !== f)), 2600)
  }
  const fly = useRef(launch)
  fly.current = launch

  useEffect(() => {
    const last = new Map<PlayerId, number[]>()
    return session.rt.onEvent((e, from) => {
      const r = e as { sp?: unknown; by?: unknown } | null
      if (typeof r !== 'object' || !r || !isReaction(r.sp)) return
      if (!session.isHost) {
        if (typeof r.by === 'string' && r.by !== me) fly.current(r.sp, r.by)
        return
      }
      // nobody gets to flood the table
      const at = Date.now()
      const recent = (last.get(from) ?? []).filter((x) => at - x < 1000)
      if (recent.length >= 6) return
      last.set(from, [...recent, at])
      session.rt.event({ sp: r.sp, by: from })
      fly.current(r.sp, from)
    })
  }, [session, me])

  const mine = useRef(0)
  const react = (kind: Reaction) => {
    if (Date.now() - mine.current < 150) return
    mine.current = Date.now()
    launch(kind, me)
    session.rt.event(session.isHost ? { sp: kind, by: me } : { sp: kind })
  }
  return (
    <>
      <div className="sp-reacts" aria-label={t('Reactions')}>
        {REACTIONS.map((k) => (
          <button key={k} aria-label={t(REACTION_NAMES[k])} onClick={() => react(k)}>
            <ReactionArt kind={k} />
          </button>
        ))}
      </div>
      <div className="sp-sky" aria-hidden>
        {flying.map((f) => (
          <span key={f.id} style={{ left: `${f.x}%`, ['--tilt' as string]: `${f.tilt}deg` }}>
            <ReactionArt kind={f.kind} />
            <i>{f.name}</i>
          </span>
        ))}
      </div>
    </>
  )
}

// ---------- keeping a letter ----------

function toLetter(view: StilleView, round: RoundView, links: LinkView[], ink: (k: number) => string | undefined): LetterLink[] {
  return links.map((l, k) => ({ name: seatName(view, round, l.by), kind: kindOf(k), text: said(l), ink: ink(k), auto: l.auto, likes: l.likes }))
}

/** Makes the picture first and shows it, so that sharing starts from a fresh tap, as phones demand. */
export function Keep({ owner, links, className, label = t('Save this letter'), onOpen }: { owner: string; links: LetterLink[]; className: string; label?: string; onOpen?: () => void }) {
  const [open, setOpen] = useState(false)
  const [picture, setPicture] = useState<{ url: string; file: File } | null>(null)
  const ready = links.every((l) => l.text !== undefined || l.ink !== undefined)
  const now = useRef(links)
  now.current = links
  useEffect(() => {
    if (!open || !ready) return
    let url = ''
    let gone = false
    void letterImage(owner, now.current).then((blob) => {
      if (!blob || gone) return
      url = URL.createObjectURL(blob)
      setPicture({ url, file: new File([blob], `stille-post-${owner.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.png`, { type: 'image/png' }) })
    })
    return () => {
      gone = true
      setPicture(null)
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, ready, owner])
  const canShare = !!picture && !!navigator.canShare?.({ files: [picture.file] })
  const share = () => navigator.share({ files: [picture!.file] }).catch(() => {})
  return (
    <>
      <button className={className} onClick={() => (setOpen(true), onOpen?.())}>
        {label}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet sp-keep" role="dialog" aria-modal="true" aria-label={t("{owner}'s letter as a picture", { owner })} onClick={(e) => e.stopPropagation()}>
            <h3>{t("{owner}'s letter", { owner })}</h3>
            <div className="sp-keep-view">{picture ? <img src={picture.url} alt={t('The whole letter from {name}', { name: owner })} /> : <p>{t('Gluing the pages together…')}</p>}</div>
            {canShare && (
              <button className="btn primary" onClick={share}>
                {t('Share the picture')}
              </button>
            )}
            {picture && (
              <a className={`btn ${canShare ? 'secondary' : 'primary'}`} href={picture.url} download={picture.file.name}>
                {t('Download')}
              </a>
            )}
            <button className="btn ghost small" onClick={() => setOpen(false)}>
              {t('Close')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

// ---------- prize-giving ----------

export function Prizes({ view, round, bag, send }: Omit<Props, 'now'>) {
  const { awards, letters } = round.end!
  const host = view.me === view.hostId
  const settled = useSettled()
  const [want, setWant] = useState<number | null>(null)
  const ink = (c: number, k: number) => bag.ink(linkKey(round.n, c, k))
  const lacks = (c: number) => letters[c].links.some((l, k) => l.drawn && !ink(c, k))

  // the one piece with the most edelweiss gets its own stamp
  let best: { c: number; k: number; link: LinkView } | null = null
  letters.forEach((x, c) => x.links.forEach((link, k) => link.likes > (best?.link.likes ?? 0) && (best = { c, k, link })))
  const top = best as { c: number; k: number; link: LinkView } | null
  const missing = want !== null && lacks(want) ? want : top?.link.drawn && ink(top.c, top.k) === undefined ? top.c : undefined
  useResend(missing !== undefined, send, missing)
  useEffect(() => play('horn'), [])

  const order = [...awards].sort((a, b) => Number(b.kind === 'horn') - Number(a.kind === 'horn') || Number(b.to === view.me) - Number(a.to === view.me))
  return (
    <>
      <div className="content sp-prizes">
        <div className="sp-ask">
          <div>
            <h2>{t('Prize-giving')}</h2>
            <p>{t('The post office thanks its staff.')}</p>
          </div>
          <Horn size={72} body={INK} />
        </div>
        {top && (
          <figure className="sp-best">
            <Stamp>{top.link.drawn ? <Drawing ink={ink(top.c, top.k)} label={t('The favourite drawing')} /> : <span className="sp-quote">{said(top.link)}</span>}</Stamp>
            <Postmark top={t('SPECIAL ISSUE')}>
              <Edelweiss />
            </Postmark>
            <figcaption>
              {t(top.link.drawn ? "The special issue: {name}'s drawing got {n} edelweiss." : "The special issue: {name}'s sentence got {n} edelweiss.", { name: seatName(view, round, top.link.by), n: top.link.likes })}
            </figcaption>
          </figure>
        )}
        <ul className="sp-medals">
          {order.map((a, i) => {
            const steady = awards.filter((x) => x.kind === 'steady').indexOf(a)
            const prize = steady < 0 ? PRIZES[a.kind] : STEADY[steady % STEADY.length]
            return (
            <li key={`${a.to}${a.kind}`} className={a.to === view.me ? 'me' : ''} style={{ animationDelay: `${Math.min(i, 9) * 0.18 + 0.2}s` }}>
              <Stamp>
                <svg viewBox="0 0 64 64" aria-hidden>
                  {PRIZE_ART[a.kind]}
                </svg>
              </Stamp>
              <div>
                <b>{seatName(view, round, a.to)}</b>
                <span className="sp-title">{t(prize.title)}</span>
                <small>{prize.why(a.n)}</small>
              </div>
            </li>
            )
          })}
        </ul>
        <section className="sp-letters">
          <p className="label">{t('Letters to keep')}</p>
          {letters.map((x, c) => (
            <Keep
              key={c}
              className="sp-idea"
              label={`${seatName(view, round, x.owner)}: ${said(x.links[0])}`}
              owner={seatName(view, round, x.owner)}
              links={toLetter(view, round, x.links, (k) => ink(c, k))}
              onOpen={() => setWant(c)}
            />
          ))}
        </section>
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>
              {t('Another round')}
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to start the next round…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
