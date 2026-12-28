// Sound settings of this device. Everybody sets their own; nothing of it travels.
import { useSyncExternalStore } from 'react'
import { t } from '../../lang'
import { PieceSelect } from '../music/PieceSelect'
import { type Bus, OOMPAH, sound } from './audio'

/** The settings, up to date wherever they were changed. */
export function useSound() {
  useSyncExternalStore(sound.subscribe, () => sound.changes)
  return { muted: sound.muted, piece: sound.piece, engine: sound.engine, volume: sound.volume }
}

export const OOMPAH_NAME = 'Oompah, as always'

export function Volume() {
  const { muted, piece, engine, volume } = useSound()
  const row = (b: Bus, label: string) => {
    const v = muted ? 0 : Math.round(volume[b] * 100)
    return (
      <label className="kt-vol">
        <span>{label}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={v}
          aria-valuetext={v ? t('{n} percent', { n: v }) : t('off')}
          style={{ '--v': `${v}%` } as React.CSSProperties}
          onChange={(e) => (sound.unlock(), sound.setVolume(b, Number(e.target.value) / 100))}
        />
        <output>{v ? `${v} %` : t('off')}</output>
      </label>
    )
  }
  return (
    <fieldset className="kt-sound">
      <legend>{t('Sound on this device')}</legend>
      {row('music', t('Music'))}
      <label className="kt-vol kt-piece">
        <span>{t('Piece')}</span>
        <PieceSelect value={piece} first={[OOMPAH, OOMPAH_NAME]} onPick={(p) => (sound.unlock(), sound.setPiece(p))} />
      </label>
      {row('fx', t('Effects'))}
      <label className="kt-check">
        <input type="checkbox" role="switch" checked={engine} onChange={() => sound.setEngine(!engine)} />
        {t('Engine sound')}
      </label>
      {muted && (
        <button className="kt-btn quiet" onClick={() => (sound.unlock(), sound.setMuted(false))}>
          {t('Everything is muted. Turn it back on')}
        </button>
      )}
    </fieldset>
  )
}
