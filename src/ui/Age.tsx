// From what age a game is, and why. On its page, and for a moment in the room for whoever
// came straight in. In plain words and never as a coloured badge: it is our own assessment
// and must not be taken for an official rating (USK).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GameId } from '../game/registry'
import { t } from '../lang'
import { gameInfo, type GameInfo } from './games'
import { RulesSheet } from './Rules'

const key = (id: GameId) => `sg:age:${id}`
const known = (id: GameId) => {
  try {
    return sessionStorage.getItem(key(id)) !== null
  } catch {
    return false
  }
}
const remember = (id: GameId) => {
  try {
    sessionStorage.setItem(key(id), '1')
  } catch {
    /* then they see it again */
  }
}

const reason = ({ age }: GameInfo) => (age ? t('For ages {from} and up: {why}', { from: age[0], why: t(age[1]) }) : t('For all ages.'))

/** Next to "How to play". The age itself has to be readable without a tap; the reasons are in the sheet. */
export function AgeLink({ game }: { game: GameInfo }) {
  const [open, setOpen] = useState(false)
  useEffect(() => remember(game.id), [game.id])
  return (
    <>
      <button className="link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {game.age ? t('Age rating: {from}+', { from: game.age[0] }) : t('Age rating: all')}
      </button>
      {open && createPortal(
        <RulesSheet title={t('Age rating')} onClose={() => setOpen(false)}>
          <p>{reason(game)}</p>
          <p>{t('Our own assessment, not an official rating.')}</p>
        </RulesSheet>,
        document.body,
      )}
    </>
  )
}

const SHOW_MS = 6000

/** In the room, once per game, unless they have seen it on its page. Takes no taps. */
export function AgeNote({ id }: { id: GameId | null | undefined }) {
  const [show, setShow] = useState<GameId | null>(null)
  useEffect(() => {
    if (!id || known(id)) return
    setShow(id)
    const timer = setTimeout(() => (remember(id), setShow(null)), SHOW_MS)
    return () => clearTimeout(timer)
  }, [id])
  const game = show === id ? gameInfo(show) : null
  return game && (
    <p className="age-note" role="note">
      {reason(game)} <small>{t('Our own assessment, not an official rating.')}</small>
    </p>
  )
}
