// Bigger cut-paper pieces: the Maß that shows the mood, the Dackel that eats the
// sausage, the wall of the kitchen, and who comes in when something happens.
import { t } from '../../lang'
import { Pic } from './pics'

/** The guests' mood: a Maß, 0 to 100. Says the number as well, for whoever can't see how full it is. */
export function Mass({ mood, className = '' }: { mood: number; className?: string }) {
  const m = Math.max(0, Math.min(100, mood))
  // Inside of the glass: y 26 (full) to 122 (empty).
  const y = 122 - m * 0.96
  const face = m > 60 ? 'M34 0 Q46 11 58 0' : m > 30 ? 'M36 4 H56' : 'M34 9 Q46 -2 58 9'
  return (
    <svg className={`kc-mass ${m <= 30 ? 'low' : ''} ${className}`} viewBox="0 0 122 136" role="img" aria-label={t('Mood {n} of 100', { n: Math.round(m) })}>
      <path d="M88 40 H100 C122 40 122 104 100 104 H88 V92 H98 C108 92 108 52 98 52 H88Z" fill="#a9d4ea" />
      <path d="M8 16 H92 L88 130 H12Z" fill="#d5ecf5" />
      <clipPath id="kc-glass">
        <path d="M13 20 H87 L83.5 124 H16.5Z" />
      </clipPath>
      <g clipPath="url(#kc-glass)">
        <g className="kc-beer" style={{ transform: `translateY(${y}px)` }}>
          <rect x="0" y="0" width="100" height="130" fill="#ffb81f" />
          <path d="M28 8 V130 M50 8 V130 M72 8 V130" stroke="#ea9410" strokeWidth="7" />
          <path d="M-4 5 C2 -9 16 -10 22 -4 C30 -14 44 -13 50 -5 C58 -14 72 -13 78 -4 C86 -10 98 -8 104 4 C98 12 88 12 82 8 C76 15 64 15 58 9 C50 15 38 15 32 9 C24 14 8 14 -4 5Z" fill="#fffaf0" />
        </g>
      </g>
      <g transform="translate(4 74)" stroke="#2a1710" strokeWidth="4" fill="none" strokeLinecap="round">
        <path d={face} />
        <path d="M34 -14 v1 M58 -14 v1" strokeWidth="7" />
      </g>
      <path d="M8 16 H92 L88 130 H12Z" fill="none" stroke="#1f4fa3" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  )
}

/** Time left on a slip, 1 to 0: a sausage, and at its end a Dackel who has all the time in the world. */
export function Sausage({ left, still }: { left: number; still: boolean }) {
  const f = Math.max(0, Math.min(1, left))
  return (
    <div className={`kc-time ${f < 0.3 ? 'short' : ''} ${still ? 'still' : ''}`} aria-hidden>
      <div className="kc-sausage" style={{ clipPath: `inset(-4px ${(1 - f) * 100}% -4px -8px)` }}>
        <i /><i /><i /><i /><i />
      </div>
      <svg className="kc-eater" viewBox="0 0 44 40" style={{ left: `${f * 100}%` }}>
        <path d="M44 14 C38 4 24 2 18 8 L2 13 C0 16 1 19 4 20 L16 21 L44 30Z" fill="#8a5729" />
        <path className="jaw" d="M8 24 L20 21 L44 26 V38 C30 38 12 36 8 24Z" fill="#74451c" />
        <path d="M27 5 C36 4 42 14 39 27 C33 31 26 24 26 16Z" fill="#5f3817" />
        <circle cx="3" cy="14.5" r="3" fill="#2a1710" />
        <circle cx="19" cy="11.5" r="1.9" fill="#2a1710" />
      </svg>
    </div>
  )
}

/** Yolk-yellow tiles, a shelf with pots, pans on hooks. Behind the name screen and the lobby. */
export function Wall({ shelf = true }: { shelf?: boolean }) {
  return (
    <div className="kc-wall" aria-hidden>
      {shelf && (
        <div className="kc-shelf">
          <div className="kc-shelf-row">
            {['pot', 'mass', 'bell', 'gnome', 'pot', 'cheese', 'mass', 'barrel', 'dackel', 'butter'].map((x, i) => (
              <Pic key={i} name={x} />
            ))}
          </div>
          <div className="kc-board" />
        </div>
      )}
    </div>
  )
}

/** Steam that rises as the mood falls. */
export function Steam({ mood }: { mood: number }) {
  const strength = Math.max(0, Math.min(1, (62 - mood) / 55))
  return (
    <div className="kc-steam" aria-hidden style={{ opacity: strength }}>
      {[4, 24, 47, 68, 88].map((x, i) => (
        <svg key={x} viewBox="0 0 60 200" style={{ left: `${x}%`, animationDelay: `${-i * 1.3}s` }}>
          <path d="M30 200 C4 160 56 136 30 100 C8 70 50 50 32 4" fill="none" stroke="#fffaf0" strokeWidth="17" strokeLinecap="round" />
        </svg>
      ))}
    </div>
  )
}

/** A musician with a tuba, marching. */
export function Tubist({ hat = '#3c8d4f' }: { hat?: string }) {
  return (
    <svg viewBox="0 0 110 170" aria-hidden>
      <path d="M42 118 L34 160 H22 V168 H46 L54 126Z M60 118 L70 158 H84 V166 H60 L50 126Z" fill="#2a1710" />
      <path d="M30 66 H74 L78 124 H28Z" fill="#8a5729" />
      <path d="M30 66 H74 L75 86 H29Z" fill="#fffaf0" />
      <circle cx="52" cy="46" r="18" fill="#f2a08f" />
      <path d="M28 38 C32 16 72 16 76 38 L82 42 H22Z" fill={hat} />
      <path d="M70 30 C80 24 82 12 80 6 C70 10 66 20 68 32Z" fill="#d8321f" />
      <path d="M38 54 C44 50 52 52 53 56 C56 52 64 50 70 55 C66 62 57 61 53 58 C49 61 41 61 38 54Z" fill="#2a1710" />
      <circle cx="46" cy="45" r="2.4" fill="#2a1710" />
      <circle cx="61" cy="45" r="2.4" fill="#2a1710" />
      <path d="M62 60 H78 V104 C78 124 44 124 44 104 V88 H54 V103 C54 111 68 111 68 103 V68 H62Z" fill="#ffc53a" />
      <path d="M58 12 C70 2 96 2 106 14 C98 20 88 30 84 70 H72 C74 44 70 26 58 12Z" fill="#ffc53a" />
      <ellipse cx="82" cy="12" rx="25" ry="7" fill="#e39a16" />
    </svg>
  )
}

export function Inspector() {
  return (
    <svg className="kc-inspector" viewBox="0 0 150 150" aria-hidden>
      <path d="M18 150 C20 104 52 96 75 96 C98 96 130 104 132 150Z" fill="#fffaf0" />
      <path d="M66 98 H84 L80 150 H70Z" fill="#1f4fa3" />
      <path d="M44 48 C44 24 106 24 106 48 V72 C106 100 44 100 44 72Z" fill="#f2a08f" />
      <path d="M40 46 C40 14 110 14 110 46Z" fill="#2a1710" />
      <rect x="30" y="42" width="90" height="8" rx="4" fill="#2a1710" />
      <circle cx="60" cy="64" r="12" fill="#fffaf0" stroke="#2a1710" strokeWidth="4" />
      <circle cx="91" cy="64" r="12" fill="#fffaf0" stroke="#2a1710" strokeWidth="4" />
      <path d="M72 62 h7" stroke="#2a1710" strokeWidth="4" />
      <circle cx="63" cy="66" r="4" fill="#2a1710" />
      <circle cx="94" cy="66" r="4" fill="#2a1710" />
      <path d="M62 86 H90" stroke="#2a1710" strokeWidth="5" strokeLinecap="round" />
      <path d="M104 104 L140 92 L148 130 L112 142Z" fill="#c8703a" />
      <path d="M110 108 L136 99 L142 126 L116 135Z" fill="#fffaf0" />
      <path d="M116 113 l16 -5 M118 120 l16 -5 M120 127 l10 -3" stroke="#2a1710" strokeWidth="2.5" />
    </svg>
  )
}

export function SleepingOma() {
  return (
    <svg className="kc-oma" viewBox="0 0 90 60" aria-hidden>
      <path d="M4 60 C4 36 26 30 44 34 L86 44 V60Z" fill="#c8703a" />
      <circle cx="34" cy="26" r="17" fill="#d9d2c5" />
      <circle cx="22" cy="10" r="8" fill="#d9d2c5" />
      <circle cx="37" cy="29" r="13" fill="#f2a08f" />
      <path d="M29 28 q4 4 8 0 M41 27 q4 4 7 -1 M35 36 q4 4 7 0" stroke="#2a1710" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M58 22 h8 l-8 9 h8 M72 6 h10 l-10 11 h10" stroke="#2a1710" strokeWidth="3" fill="none" strokeLinejoin="round" />
    </svg>
  )
}
