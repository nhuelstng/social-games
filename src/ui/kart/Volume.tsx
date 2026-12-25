// Sound settings of this device. Everybody sets their own; nothing of it travels.
import { useSyncExternalStore } from 'react'
import { type Bus, sound } from './audio'

/** The settings, up to date wherever they were changed. */
export function useSound() {
  useSyncExternalStore(sound.subscribe, () => sound.changes)
  return { muted: sound.muted, engine: sound.engine, volume: sound.volume }
}

export function Volume() {
  const { muted, engine, volume } = useSound()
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
          aria-valuetext={v ? `${v} percent` : 'off'}
          style={{ '--v': `${v}%` } as React.CSSProperties}
          onChange={(e) => (sound.unlock(), sound.setVolume(b, Number(e.target.value) / 100))}
        />
        <output>{v ? `${v} %` : 'off'}</output>
      </label>
    )
  }
  return (
    <fieldset className="kt-sound">
      <legend>Sound on this device</legend>
      {row('music', 'Music')}
      {row('fx', 'Effects')}
      <label className="kt-check">
        <input type="checkbox" role="switch" checked={engine} onChange={() => sound.setEngine(!engine)} />
        Engine sound
      </label>
      {muted && (
        <button className="kt-btn quiet" onClick={() => (sound.unlock(), sound.setMuted(false))}>
          Everything is muted. Turn it back on
        </button>
      )}
    </fieldset>
  )
}
