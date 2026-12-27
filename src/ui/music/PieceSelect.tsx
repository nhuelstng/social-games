import { PIECES, STYLES, styleOf, suits } from './pieces'

/** Styles and single pieces in one list. `game`: offers what suits it. `first`: what else there is, at the top. */
export function PieceSelect({ value, onPick, game, first, className }: { value: string; onPick: (v: string) => void; game?: string; first?: readonly [string, string]; className?: string }) {
  const known = value === 'any' || value === first?.[0] || !!styleOf(value) || PIECES.some((p) => p.id === value)
  return (
    <select className={className} aria-label="What to play" value={known ? value : (first?.[0] ?? 'auto')} onChange={(e) => onPick(e.target.value)}>
      {first && <option value={first[0]}>{first[1]}</option>}
      {game && <option value="auto">What suits the game: {styleOf(suits(game))!.name}</option>}
      <option value="any">Surprise me</option>
      {STYLES.map((s) => (
        <optgroup key={s.id} label={s.name}>
          <option value={s.id}>{s.name}: {s.about}</option>
          {PIECES.filter((p) => p.style === s.id).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
