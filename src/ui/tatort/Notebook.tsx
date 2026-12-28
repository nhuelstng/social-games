// Everybody's own notebook: the four questions, a grid for what goes with what, and
// room to scribble.
import { memo, useState } from 'react'
import { type Lang, t } from '../../lang'
import type { MatchView } from '../../game/tatort/game'
import { type Cat, CATS } from '../../game/tatort/logic'
import { catName, Icon, label, spots } from './bits'
import { TraitIcon } from './icons'
import { type Book, cell, type Mark } from './notes'
import { has, TRAITS } from '../../game/tatort/data'

const PAIRS: [Cat, Cat][] = [['s', 'p'], ['s', 't'], ['s', 'q'], ['p', 't'], ['p', 'q'], ['t', 'q']]
const short = (c: Cat) => t(c === 's' ? 'Who' : c === 'p' ? 'Where' : c === 't' ? 'What##did they have' : 'Why')
const say = (see: Mark | 'follows' | undefined) =>
  t(see === 1 ? 'crossed out' : see === 2 ? 'certain' : see ? 'crossed out, because another one is certain' : 'possible')

/** The clock ticks four times a second, and none of that concerns the notebook. */
export const Notebook = memo(function Notebook({ m, book }: { m: MatchView; book: Book; lang: Lang }) {
  const [page, setPage] = useState<'deed' | 'grid' | 'text'>('deed')
  return (
    <section className="tt-book" aria-label={t('Your notebook')}>
      <div className="tt-book-tabs" role="tablist">
        {([['deed', t('The deed')], ['grid', t('Who had what')], ['text', t('Scribbles')]] as const).map(([id, text]) => (
          <button key={id} role="tab" aria-selected={page === id} onClick={() => setPage(id)}>
            {text}
          </button>
        ))}
      </div>
      {page === 'deed' && <Deed m={m} book={book} />}
      {page === 'grid' && <Grid m={m} book={book} />}
      {page === 'text' && (
        <label className="tt-scribble">
          <span>{t('Only you can read this.')}</span>
          <textarea value={book.text} rows={9} placeholder={t('Mara went very quiet when we got to the sauna.')} onChange={(e) => book.write(e.target.value)} />
        </label>
      )}
    </section>
  )
})

function Deed({ m, book }: { m: MatchView; book: Book }) {
  const known = (cat: Cat, x: number) =>
    CATS.filter((b) => b !== cat).flatMap((b) => spots(m).flatMap((y) => (book.marks[cell(cat, x, b, y)] === 2 ? [label(m, b, y)] : [])))
  return (
    <>
      <p className="tt-help">{t('Tap once to cross out, twice for certain.')} {m.mine && t('Your own evening is crossed out already.')}</p>
      <div className="tt-deed">
        {CATS.map((cat) => {
          const all = spots(m).map((x) => `${cat}${x}`)
          const left = all.filter((id) => !book.see(id, all)).length
          return (
            <section key={cat}>
              <h4>
                {catName(cat)} <small>{all.some((id) => book.marks[id] === 2) ? t('found') : t('{n} left', { n: left })}</small>
              </h4>
              {spots(m).map((x) => {
                const see = book.see(all[x], all)
                return (
                  <button key={x} className={`tt-line m-${see ?? 'none'}`} aria-label={`${label(m, cat, x)}: ${say(see)}`} onClick={() => book.tap(all[x])}>
                    {cat !== 'q' && <Icon m={m} cat={cat} x={x} size={30} />}
                    <span>
                      <b>{label(m, cat, x)}</b>
                      {cat === 's' && (
                        <i className="tt-signs">
                          {TRAITS.filter((trait) => has(m.cast[x], trait)).map((trait) => (
                            <TraitIcon key={trait} trait={trait} size={17} />
                          ))}
                        </i>
                      )}
                      {known(cat, x).length > 0 && <small>{known(cat, x).join(', ')}</small>}
                    </span>
                  </button>
                )
              })}
            </section>
          )
        })}
      </div>
    </>
  )
}

function Grid({ m, book }: { m: MatchView; book: Book }) {
  const [pair, setPair] = useState(0)
  const [a, b] = PAIRS[pair]
  const all = spots(m)
  const [last, setLast] = useState('')
  return (
    <>
      <div className="tt-pairs" role="tablist" aria-label={t('Which two go together')}>
        {PAIRS.map(([x, y], i) => (
          <button key={i} role="tab" aria-selected={i === pair} onClick={() => (setPair(i), setLast(''))}>
            {short(x)} + {short(y).toLowerCase()}
          </button>
        ))}
      </div>
      <p className="tt-help" aria-live="polite">
        {last || t('Every row and every column gets exactly one ring. Tap once for a cross, twice for a ring.')}
      </p>
      <div className={`tt-grid ${all.length > 6 ? 'many' : ''}`} style={{ '--n': all.length } as React.CSSProperties}>
        <span />
        {all.map((y) => (
          <span key={y} className="tt-col">
            <em>{label(m, b, y)}</em>
            {b !== 'q' && <Icon m={m} cat={b} x={y} size={26} />}
          </span>
        ))}
        {all.map((x) => [
          <span key={`r${x}`} className="tt-row">
            {a !== 'q' && <Icon m={m} cat={a} x={x} size={28} />}
            <em>{label(m, a, x)}</em>
          </span>,
          ...all.map((y) => {
            const id = cell(a, x, b, y)
            const see = book.see(id, [...all.map((i) => cell(a, i, b, y)), ...all.map((i) => cell(a, x, b, i))])
            const name = `${label(m, a, x)} + ${label(m, b, y)}`
            return (
              <button
                key={id}
                className={`tt-cell m-${see ?? 'none'}`}
                aria-label={`${name}: ${say(see)}`}
                onClick={() => {
                  const now = book.marks[id]
                  setLast(`${name}: ${t(now === 1 ? 'certain' : now === 2 ? 'open again' : 'crossed out')}`)
                  book.tap(id)
                }}
              />
            )
          }),
        ])}
      </div>
      <details className="tt-trick">
        <summary>{t('The one trick you need')}</summary>
        <p>{t('Whoever was in the boathouse had the tuba. Anna did not have the tuba. So Anna was not in the boathouse. And if it did not happen in the boathouse, the tuba is out as well.')}</p>
      </details>
    </>
  )
}
