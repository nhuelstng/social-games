import { t } from '../../lang'
import { PIECES, STYLES, styleOf, suits } from './pieces'
import './pick.css'

/** Styles and single pieces in one list. `game`: offers what suits it. `first`: what else there is, at the top. */
export function PieceSelect({ value, onPick, game, first }: { value: string; onPick: (v: string) => void; game?: string; first?: readonly [string, string] }) {
  const known = value === 'any' || value === first?.[0] || !!styleOf(value) || PIECES.some((p) => p.id === value)
  return (
    <select className="mu-pick" aria-label={t('What to play')} value={known ? value : (first?.[0] ?? 'auto')} onChange={(e) => onPick(e.target.value)}>
      {first && <option value={first[0]}>{t(first[1])}</option>}
      {game && <option value="auto">{t('What suits the game: {style}', { style: styleOf(suits(game))!.name })}</option>}
      <option value="any">{t('Surprise me')}</option>
      {STYLES.map((s) => (
        <optgroup key={s.id} label={s.name}>
          <option value={s.id}>{s.name}: {t(s.about)}</option>
          {PIECES.filter((p) => p.style === s.id).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
