// The evening: two rows of stools, the shelf, and whoever wants something.
import { useEffect, useRef, useState } from 'react'
import { OCCASION, SHOP } from '../../game/boazn/day'
import { DOOR_MS, LAST_FROM, MERRY, SPERRSTUND } from '../../game/boazn/night'
import { person } from '../../game/boazn/people'
import { GOODS, type Bar, type BzIntent, type BzView, type Guest, type Item, type Night, type Note, type RunView } from '../../game/boazn/types'
import { play, buzz } from '../kuchlchaos/sound'
import { ItemIcon, Neighbour, Sign, Wall } from './art'
import { Street } from './BzRoom'
import { Face } from './faces'

const clock = (t: number) => {
  // Six in the evening until eleven, then on past midnight.
  const m = 18 * 60 + Math.floor((t / SPERRSTUND) * 300 / 5) * 5
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`
}

/** Sounds and shakes for what is new since the last picture. */
function useNews(n: Night) {
  const seen = useRef(n.n)
  const [fresh, setFresh] = useState<Note[]>([])
  useEffect(() => {
    const news = n.notes.filter((x) => x.id >= seen.current)
    seen.current = n.n
    if (!news.length) return
    setFresh((f) => [...f, ...news].slice(-4))
    for (const x of news) {
      if (x.text.startsWith('Luggi sings')) play('band')
      else if (x.text.startsWith('A brawl') || x.text.startsWith('Police')) play(x.text.startsWith('Police') ? 'lost' : 'late'), buzz(200)
      else if (x.text.endsWith('getting up!')) play('event'), buzz([80, 60, 80])
      else if (x.kind === 'money') play('clink')
      else if (x.kind === 'good') play('hand')
      else if (x.kind === 'bad') play('oops')
    }
    const t = setTimeout(() => setFresh((f) => f.filter((x) => !news.includes(x))), 3200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.n])
  return fresh
}

export function NightView({ view, run, bar, night: n, now, send }: { view: BzView; run: RunView; bar: Bar; night: Night; now: number; send: (i: BzIntent) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const news = useNews(n)
  const door = n.guests.filter((g) => g.seat < 0), late = n.t >= SPERRSTUND
  const urgent = [...n.guests].filter((g) => g.seat >= 0 && g.want).sort((a, b) => a.want!.until - b.want!.until)[0]
  const sel = n.guests.find((g) => g.id === picked && g.seat >= 0) ?? null
  const row = run.stools / 2, open = n.guests.reduce((a, g) => a + g.tab, 0)
  const wait = run.startAt - now

  if (n.closed)
    return (
      <div className="content bz-closed">
        <h2>{n.closed === 'police' ? 'Closed by the police' : 'Chairs up'}</h2>
        <section className="bz-mat bz-last">
          <dl>
            <div><dt>Bills</dt><dd>{n.sum.taken} €</dd></div>
            <div><dt>Tips</dt><dd>{n.sum.tips} €</dd></div>
            {n.sum.back > 0 && <div><dt>Old Deckel</dt><dd>{n.sum.back} €</dd></div>}
            {n.sum.lost > 0 && <div className="bad"><dt>Damage, fines, taxis</dt><dd>−{n.sum.lost} €</dd></div>}
            {n.sum.owed > 0 && <div><dt>New on the Deckel</dt><dd>{n.sum.owed} €</dd></div>}
            <div><dt>Went home happy</dt><dd>{n.sum.happy} of {n.sum.guests}</dd></div>
          </dl>
        </section>
        {run.street.some((b) => b.open && !b.open.closed) && <p className="bz-hint">Next door the lights are still on…</p>}
        <Street view={view} run={run} />
      </div>
    )

  const stool = (seat: number) => {
    const g = n.guests.find((x) => x.seat === seat)
    if (!g) {
      return (
        <button key={seat} className={`bz-stool ${door.length ? 'free' : ''}`} disabled={!door.length} aria-label={door.length ? `Seat ${person(door[0].who).name} on stool ${seat + 1}` : `Stool ${seat + 1}, empty`} onClick={() => send({ type: 'seat', g: door[0].id, seat })}>
          {door.length > 0 && <span className="plus">Here</span>}
          {seat === 0 && <small>Gerda’s</small>}
        </button>
      )
    }
    const fighting = !!n.fight && (n.fight.a === g.id || n.fight.b === g.id), sings = g.song > n.t
    const said = news.filter((x) => x.g === g.id).at(-1)
    return (
      <button key={seat} data-g={g.id} data-who={g.who} className={`bz-guest ${sel?.id === g.id ? 'on' : ''} ${fighting ? 'fights' : ''} ${g.pegel > 72 && !g.asleep ? 'sways' : ''}`} aria-label={describe(g)} onClick={() => setPicked(g.id)}>
        {g.asleep ? <span className="bz-bubble zzz">Zzz</span> : sings ? <span className="bz-bubble song">♪ ♫</span> : g.want ? <Bubble g={g} t={n.t} /> : null}
        <Face who={g.who} mood={g.mood} pegel={g.pegel} asleep={g.asleep} sings={sings} angry={fighting} />
        <span className="bz-mug" aria-hidden><i style={{ height: `${g.pegel}%` }} className={g.pegel > 72 ? 'full' : g.pegel >= MERRY ? 'merry' : ''} /></span>
        <span className="bz-name">{short(g.who)}{g.tab > 0 && <em>{g.tab} €</em>}</span>
        {said && <span className={`bz-said ${said.kind}`} key={said.id}>{said.text}</span>}
      </button>
    )
  }

  return (
    <div className={`bz-night ${run.stools > 6 ? 'many' : ''}`}>
      <div className="bz-hud">
        <span className={`bz-clock ${late ? 'late' : ''}`} role="timer">{clock(n.t)}</span>
        <span className="bz-till"><b>{bar.money} €{open > 0 && <em>+ {open} € to pay</em>}</b><small><Sign name={n.occasion} />{OCCASION[n.occasion].name}</small></span>
        <Neighbour heat={n.heat} />
      </div>

      <div className="bz-room-in">
        <div className={`bz-door ${door.length || late ? '' : 'wall'}`}>
          {door.length ? (
            <>
              <Face who={door[0].who} mood={door[0].mood} pegel={door[0].pegel} />
              <p>
                <b>{person(door[0].who).name}</b> {person(door[0].who).quirk}
                <i className="bz-patience"><i style={{ width: `${Math.max(0, ((door[0].next - n.t) / DOOR_MS) * 100)}%` }} /></i>
              </p>
              {door.length > 1 && <span className="more">+{door.length - 1}</span>}
            </>
          ) : (
            late ? <p className="calm">After hours: every drink costs half as much again.</p> : <Wall gear={bar.gear} />
          )}
        </div>
        <div className="bz-row back">{Array.from({ length: row }, (_, i) => stool(row + i))}</div>
        <div className="bz-row">{Array.from({ length: row }, (_, i) => stool(i))}</div>
        <div className="bz-news" aria-live="polite">
          {news.filter((x) => !n.guests.some((g) => g.id === x.g && g.seat >= 0)).slice(-2).map((x) => <p key={x.id} className={x.kind}>{x.text}</p>)}
        </div>
      </div>

      <div className="bz-counter">
        {n.fight ? (
          <Fight n={n} bar={bar} send={send} />
        ) : (
          <Hands g={sel ?? urgent ?? null} n={n} bar={bar} send={(i) => (i.type === 'serve' && play('clink'), i.type === 'home' && setPicked(null), send(i))} />
        )}
        {n.t >= LAST_FROM && !n.fight && (
          <button className="bz-last-call" onClick={() => send({ type: 'close' })}>
            Last orders! {late ? 'Everybody pays and goes home' : 'Close early'}
          </button>
        )}
      </div>
      {wait > 0 && <div className="bz-opening"><Sign name={n.occasion} /><h2>{OCCASION[n.occasion].name}</h2><p>{OCCASION[n.occasion].what}</p></div>}
    </div>
  )
}

/** What fits under a face. */
const short = (id: string) => person(id).name.replace(/^(Father|Frau Dr\.|The night|The|A runaway|A) /, '').replace(/^./, (c) => c.toUpperCase())
const describe = (g: Guest) => {
  const w = g.want, state = g.asleep ? 'asleep' : g.pegel > 72 ? 'full' : g.pegel >= MERRY ? 'merry' : 'sober'
  return `${person(g.who).name}, ${state}${w ? `, ${w.kind === 'item' ? `wants ${SHOP[w.item].name}` : w.kind === 'talk' ? 'wants to talk' : w.kind === 'tab' ? 'asks for the Deckel' : 'wants to buy a round'}` : ''}`
}

function Bubble({ g, t }: { g: Guest; t: number }) {
  const w = g.want!, left = Math.max(0, (w.until - t) / (w.until - w.from))
  return (
    <span className={`bz-bubble ${left < 0.35 ? 'soon' : ''}`}>
      {w.kind === 'item' ? <ItemIcon item={w.item} /> : w.kind === 'talk' ? <b>…</b> : w.kind === 'tab' ? <b className="word">Deckel?</b> : <b className="word">A round!</b>}
      <i className="bz-patience"><i style={{ width: `${left * 100}%` }} /></i>
    </span>
  )
}

function Fight({ n, bar, send }: { n: Night; bar: Bar; send: (i: BzIntent) => void }) {
  const f = n.fight!, [a, b] = [f.a, f.b].map((id) => person(n.guests.find((g) => g.id === id)?.who ?? 'post').name)
  return (
    <div className="bz-fight" role="alert">
      <p><b>{a}</b> and <b>{b}</b> are getting up. {Math.max(0, Math.ceil((f.until - n.t) / 1000))} seconds till something breaks.</p>
      <div>
        <button onClick={() => send({ type: 'fight', how: 'calm' })}><b>“Sit down!”</b><small>might work</small></button>
        <button disabled={bar.stock.schnaps < 2} onClick={() => send({ type: 'fight', how: 'shot' })}><b>Two Obstler</b><small>on the house</small></button>
        <button onClick={() => send({ type: 'fight', how: 'out' })}><b>{a}, out!</b><small>the bill is lost</small></button>
      </div>
    </div>
  )
}

function Hands({ g, n, bar, send }: { g: Guest | null; n: Night; bar: Bar; send: (i: BzIntent) => void }) {
  const w = g?.want, asks = w?.kind === 'item' ? w.item : null
  const p = g && person(g.who)
  const items: Item[] = [...GOODS, 'wasser']
  return (
    <>
      <div className="bz-about">
        {!g || !p ? (
          <p className="calm">Tap a guest to serve, listen, or send them home.</p>
        ) : g.asleep ? (
          <>
            <p><b>{p.name}</b> is asleep. Half the bill is all you’ll find in the pockets.</p>
            <button className="home" onClick={() => send({ type: 'home', g: g.id })}>Call a taxi</button>
          </>
        ) : w?.kind === 'talk' ? (
          <div className="bz-talk">
            <p><b>{p.name}:</b> “{p.lines[w.line]?.say}”</p>
            <div>
              {[true, false].map((yes) => (
                <button key={String(yes)} onClick={() => send({ type: 'answer', g: g.id, yes })}>{yes !== w.flip ? p.lines[w.line]?.right : p.lines[w.line]?.wrong}</button>
              ))}
            </div>
          </div>
        ) : w?.kind === 'tab' ? (
          <div className="bz-talk">
            <p><b>{p.name}:</b> “Put it on the Deckel?” That’s {g.tab} €{bar.debts[g.who] ? `, and ${bar.debts[g.who]} € are open already` : ''}.</p>
            <div>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: true })}>“Of course.”</button>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: false })}>“You pay now.”</button>
            </div>
          </div>
        ) : w?.kind === 'round' ? (
          <div className="bz-talk">
            <p><b>{p.name}:</b> “A Helles for everybody! On me!”</p>
            <div>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: true })}>“You heard it!”</button>
              <button onClick={() => send({ type: 'answer', g: g.id, yes: false })}>“They’ve had enough.”</button>
            </div>
          </div>
        ) : (
          <>
            <p><b>{p.name}</b> {asks ? <>wants <b>{SHOP[asks].name}</b>. </> : null}{asks ? (bar.stock[asks] < 1 ? 'There’s none left. Offer something else?' : g.pegel > 72 ? 'That could be one too many.' : '') : p.quirk}</p>
            <button className="home" onClick={() => send({ type: 'home', g: g.id })}>{g.tab ? `Pay ${g.tab} € and go home` : 'Send home'}</button>
          </>
        )}
      </div>
      <div className="bz-shelf">
        {items.map((i) => {
          const left = i === 'wasser' ? null : bar.stock[i]
          const ok = !!g && !g.asleep && g.seat >= 0 && (i === 'wasser' ? !!asks || g.pegel >= MERRY : !!asks && left! > 0)
          return (
            <button key={i} data-item={i} className={asks === i ? 'asked' : ''} disabled={!ok} aria-label={`${i === 'wasser' ? 'Water' : SHOP[i].name}${left === null ? '' : `, ${left} left`}`} onClick={() => g && send({ type: 'serve', g: g.id, item: i })}>
              <ItemIcon item={i} />
              <b>{i === 'wasser' ? 'Water' : SHOP[i].name}</b>
              <small className={left !== null && left < 3 ? 'low' : ''}>{left ?? 'free'}</small>
            </button>
          )
        })}
      </div>
    </>
  )
}
