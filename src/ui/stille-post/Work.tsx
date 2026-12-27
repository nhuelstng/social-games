// Writing, drawing, describing, and the wait at the post office.
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { CLOSING, kindOf, MAX_TEXT, type RoundView, type StilleIntent, type StilleView, type Task, taskKey } from '../../game/stille-post/game'
import { IDEAS } from '../../game/stille-post/ideas'
import { inkOk, RUBBER } from '../../game/stille-post/ink'
import { listOf, t } from '../../lang'
import { nameOf } from '../party/kit'
import { formatClock } from '../hooks'
import { Letterbox, Postmark, seatColour } from './art'
import { type Bag, useResend } from './bag'
import { Board, type BoardHandle, type BoardState, Drawing } from './Board'
import { loadDraft, useDraft } from './draft'
import { COLOUR_NAMES, PALETTE, SIZE_NAMES } from './paint'
import { said } from './words'

interface Props {
  view: StilleView
  round: RoundView
  now: number
  bag: Bag
  send: (i: StilleIntent) => void
}

export function Work(props: Props) {
  const { round } = props
  const { task } = round.work!
  if (!task) return <Office {...props} />
  return <Desk key={taskKey(round)} {...props} task={task} />
}

function Desk({ view, round, now, bag, send, task }: Props & { task: Task }) {
  const key = taskKey(round)
  const { endsAt } = round.work!
  const left = endsAt === null ? null : endsAt - now
  const over = left !== null && left <= 0
  const drawing = task.kind === 'draw'
  /** What I have so far; null until I touch it. '' is something else: I threw it away. */
  const own = useRef<string | null>(null)
  // What to start from. null: this phone has nothing, but the host has a draft (a new tab, say).
  const [start, setStart] = useState(() => (own.current = loadDraft(view.code, key)) ?? (task.saved ? null : ''))
  const waiting = start === null && own.current === null
  const fetched = waiting ? bag.draft(key) : undefined
  useEffect(() => {
    if (fetched !== undefined) setStart((own.current = fetched))
  }, [fetched])
  useResend((waiting && fetched === undefined) || (task.kind === 'describe' && !bag.ink(key)), send)

  const note = useDraft({
    code: view.code,
    key,
    active: !task.done,
    left,
    post: (value) => {
      if (!drawing) send({ type: 'draft', key, text: value })
      else if (inkOk(value)) send({ type: 'draft', key, ink: value })
    },
  })
  const keep = (value: string) => {
    if (!value && own.current === null) return // an empty sheet that was only just put there
    own.current = value
    note(value)
  }
  const handIn = () => {
    const value = own.current ?? ''
    send(drawing ? { type: 'done', key, ink: value } : { type: 'done', key, text: value })
  }

  if (task.done) return <Office view={view} round={round} now={now} bag={bag} send={send} mine={own.current ?? undefined} />
  const mark = <Clock left={left} />
  const initial = own.current ?? ''
  // The sheet is made anew when a draft arrives from the host.
  const sheet = start === null ? 'blank' : 'here'
  const shared = { task, mark, over, onChange: keep, onDone: handIn }
  return (
    <>
      <Arrival step={round.step} late={now - round.work!.startedAt > 3000} />
      {drawing ? <Draw key={sheet} {...shared} initial={initial} /> : <Write key={sheet} {...shared} initial={initial} picture={bag.ink(key)} seed={`${view.code}${round.n}`} seat={round.seats.findIndex((s) => s.id === view.me)} seats={round.seats.length} />}
    </>
  )
}

/** The letter from the last player drops onto the desk. */
function Arrival({ step, late }: { step: number; late: boolean }) {
  // after a reload it is old post
  const [gone, setGone] = useState(step === 0 || late)
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), 1500)
    return () => clearTimeout(timer)
  }, [])
  if (gone) return null
  return (
    <div className="sp-arrival" aria-hidden>
      <div className="sp-cover">
        <Postmark>{step + 1}</Postmark>
        <b>{t('Post for you')}</b>
      </div>
    </div>
  )
}

export function Clock({ left }: { left: number | null }) {
  if (left === null) return null
  const s = Math.max(0, Math.ceil(left / 1000))
  return (
    <span className={`sp-clock ${s <= 15 ? 'urgent' : ''}`} role="timer" aria-label={t('{n} seconds left', { n: s })}>
      <Postmark>{formatClock(left)}</Postmark>
    </span>
  )
}

interface TaskProps {
  task: Task
  mark: ReactNode
  over: boolean
  initial: string
  onChange: (value: string) => void
  onDone: () => void
}

// ---------- writing and describing ----------

/** The same order of ideas on every phone of the table, so everybody can be dealt their own. */
function shuffled(seed: string): string[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const all = [...IDEAS] as string[]
  for (let i = all.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9
    const j = (h >>> 0) % (i + 1)
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return all
}
const HAND = 4

function Write({ task, mark, over, initial, onChange, onDone, picture, seed, seat, seats }: TaskProps & { picture: string | undefined; seed: string; seat: number; seats: number }) {
  const [text, setText] = useState(initial)
  const [page, setPage] = useState(0)
  const deck = useMemo(() => shuffled(seed), [seed])
  const first = task.kind === 'write'
  const ideas = Array.from({ length: HAND }, (_, i) => t(deck[((page * seats + seat) * HAND + i) % deck.length]))
  const set = (next: string) => {
    const one = [...next.replace(/\s*\n\s*/g, ' ')].slice(0, MAX_TEXT).join('')
    setText(one)
    onChange(one)
  }
  const left = MAX_TEXT - [...text].length
  const ready = !!text.trim() && !over
  return (
    <div className={`content sp-write ${first ? 'first' : 'sees'}`}>
      <div className="sp-ask">
        <div>
          <h2>{t(first ? 'Write a sentence' : 'What do you see?')}</h2>
          <p>{t(first ? 'Somebody will have to draw it.' : task.next ? 'The next one has to draw that.' : 'Yours is the last word on this letter.')}</p>
        </div>
        {mark}
      </div>
      <div className="sp-paper">
        <textarea
          className="sp-hand"
          value={text}
          rows={2}
          maxLength={MAX_TEXT + 20}
          disabled={over}
          placeholder={t(first ? 'A cow on roller skates…' : 'I think this is…')}
          aria-label={t(first ? 'Your sentence' : 'What you see')}
          enterKeyHint="send"
          autoComplete="off"
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            if (ready) onDone()
          }}
        />
        {left <= 25 && (
          <span className="sp-left" role="status">
            {t(left <= 0 ? 'The paper is full' : left === 1 ? '{n} letter left' : '{n} letters left', { n: left })}
          </span>
        )}
      </div>
      <button className="btn primary sp-send" disabled={!ready} onClick={onDone}>
        {t(over ? 'Collecting the letters…' : task.next ? 'Send it off' : 'Finish the letter')}
      </button>
      {first ? (
        <div className="sp-ideas">
          <p className="label">
            {t('No idea? Take one of these.')}
            <button className="link" onClick={() => setPage(page + 1)}>
              {t('Other ideas')}
            </button>
          </p>
          {ideas.map((x) => (
            <button key={x} className={`sp-idea ${x === text ? 'on' : ''}`} disabled={over} onClick={() => set(x)}>
              {x}
            </button>
          ))}
        </div>
      ) : (
        <Drawing ink={picture} label={t('The drawing you got')} />
      )}
    </div>
  )
}

// ---------- drawing ----------

function Draw({ task, mark, over, initial, onChange, onDone }: TaskProps) {
  const board = useRef<BoardHandle>(null)
  const [colour, setColour] = useState(0)
  const [size, setSize] = useState(1)
  const [rub, setRub] = useState(false)
  const [state, setState] = useState<BoardState>({ empty: true, canUndo: false, used: 0, dry: false })
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const timer = setTimeout(() => setSure(false), 4000)
    return () => clearTimeout(timer)
  }, [sure])
  useEffect(() => {
    const undo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') e.preventDefault(), board.current?.undo()
    }
    addEventListener('keydown', undo)
    return () => removeEventListener('keydown', undo)
  }, [])

  const order = said(task)!
  return (
    <div className="content sp-draw" onContextMenu={(e) => e.preventDefault()}>
      <div className="sp-ask">
        <div>
          <p className="label">{t('Draw this. No letters, no numbers.')}</p>
          <p className={`sp-order ${order.length > 60 ? 'long' : ''}`}>{order}</p>
        </div>
        {mark}
      </div>
      <div className="sp-easel">
        <Board
          ref={board}
          initial={initial}
          colour={rub ? RUBBER : colour}
          size={size}
          locked={over}
          onChange={(ink, s) => {
            setState(s)
            onChange(ink)
          }}
        />
        {(state.dry || state.used > 0.8) && (
          <p className="sp-dry" role="status">
            {t(state.dry ? 'The ink pot is empty. Undo something to go on.' : 'The ink is running low.')}
          </p>
        )}
      </div>
      <div className="sp-tools">
        <div className="sp-inks" role="radiogroup" aria-label={t('Colour')}>
          {PALETTE.map((c, i) => (
            <button key={c} role="radio" aria-checked={!rub && i === colour} aria-label={t(COLOUR_NAMES[i])} className="sp-ink" onClick={() => (setColour(i), setRub(false))}>
              <i style={{ background: c }} />
            </button>
          ))}
        </div>
        <div className="sp-kit">
          <span role="radiogroup" aria-label={t('Brush')}>
            {SIZE_NAMES.map((n, i) => (
              <button key={n} role="radio" aria-checked={i === size} aria-label={t(n)} className="sp-tool" onClick={() => setSize(i)}>
                <i className={`sp-nib n${i}`} style={{ background: rub ? '#b9ab8c' : PALETTE[colour] }} />
              </button>
            ))}
          </span>
          <button className="sp-tool" aria-pressed={rub} aria-label={t('Rubber')} onClick={() => setRub(!rub)}>
            <svg viewBox="0 0 32 32" aria-hidden>
              <path d="M4 20 17 7l9 9-10 10H10z" fill="#c62f26" />
              <path d="M4 20l7-7 9 9-4 4H10z" fill="#fffaf0" stroke="#23262f" strokeWidth="1.500" />
              <path d="M6 28.500h20" stroke="#23262f" strokeWidth="2" />
            </svg>
          </button>
          <button className="sp-tool" disabled={!state.canUndo || over} aria-label={t('Undo')} onClick={() => board.current?.undo()}>
            <svg viewBox="0 0 32 32" aria-hidden>
              <path d="M12 6 5 13l7 7M6 13h13a7 7 0 0 1 0 14h-7" fill="none" stroke="#23262f" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            className={`sp-tool ${sure ? 'sure' : ''}`}
            disabled={state.empty || over}
            aria-label={t(sure ? 'Really start over?' : 'Start over')}
            onClick={() => (sure ? (board.current?.clear(), setSure(false)) : setSure(true))}
          >
            {sure ? (
              t('Sure?')
            ) : (
              <svg viewBox="0 0 32 32" aria-hidden>
                <path d="M7 10h18l-2 18H9zM5 6h22M12 6V3h8v3" fill="none" stroke="#23262f" strokeWidth="3" strokeLinejoin="round" />
                <path d="M13 14v10M19 14v10" stroke="#23262f" strokeWidth="2.500" />
              </svg>
            )}
          </button>
        </div>
      </div>
      <button className="btn primary sp-send" disabled={state.empty || over} onClick={onDone}>
        {t(over ? 'Collecting the pictures…' : 'Send it off')}
      </button>
    </div>
  )
}

// ---------- waiting ----------

/** Letterboxes side by side, so that no row ends up with a single one. */
const BOXES: Record<number, number> = { 3: 3, 4: 4, 5: 3, 6: 3, 7: 4, 8: 4 }
export const STILL = {
  write: ['{names} is still writing.', '{names} are still writing.'],
  draw: ['{names} is still drawing.', '{names} are still drawing.'],
  describe: ['{names} is still describing.', '{names} are still describing.'],
} as const

/** Everybody's letterbox. Also what guests see who came too late for this round. */
export function Office({ view, round, now, send, mine }: Props & { mine?: string }) {
  const { task, done, endsAt } = round.work!
  const kind = kindOf(round.step)
  const waiting = round.seats.filter((s) => !done.includes(s.id))
  const here = waiting.filter((s) => view.players.some((p) => p.id === s.id && p.connected))
  const names = here.map((s) => nameOf(view, s.id))
  const list = names.length > 3 ? t('{names} and {n} others', { names: names.slice(0, 2).join(', '), n: names.length - 2 }) : listOf(names)
  return (
    <div className="content sp-office">
      <div className="sp-ask">
        <div>
          <h2>{t(task ? 'Handed in' : 'The letters are out')}</h2>
          <p>
            {!task
              ? t('You came during a round. Watch the letters being opened in a moment, and play in the next one.')
              : here.length
                ? t(STILL[kind][here.length > 1 ? 1 : 0], { names: list })
                : t('Giving a lost phone a moment to come back.')}
          </p>
        </div>
        <Clock left={endsAt === null ? null : Math.max(0, endsAt - now)} />
      </div>
      {task && (
        <div className="sp-fly" aria-hidden>
          <div className="sp-cover">
            <Postmark>{round.step + 1}</Postmark>
            <b>{task.next ? t('To {name}', { name: nameOf(view, task.next) }) : t('Ready to open')}</b>
          </div>
        </div>
      )}
      <ul className="sp-boxes" style={{ ['--n' as string]: BOXES[round.seats.length] ?? 5 }}>
        {round.seats.map((s, i) => {
          const player = view.players.find((p) => p.id === s.id)
          return (
            <li key={s.id} className={player?.connected ? '' : 'away'}>
              <Letterbox colour={seatColour(i)} full={done.includes(s.id)} />
              <span>{player?.name ?? s.name}</span>
              {!player?.connected && <small>{t('offline')}</small>}
            </li>
          )
        })}
      </ul>
      {task && mine && (
        <div className="sp-mine">
          {kind === 'draw' ? <Drawing ink={mine} label={t('Your drawing')} /> : <p className="sp-quote">{mine}</p>}
          {(endsAt === null || endsAt - now > CLOSING) && (
            <button className="btn ghost small" onClick={() => send({ type: 'reopen', key: taskKey(round) })}>
              {t('Take it back and change it')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
