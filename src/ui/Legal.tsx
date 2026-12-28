// Impressum and privacy notice: a link that is on every page, and the sheet it opens. The
// address `#/impressum` opens the same sheet over the menu, for links from outside.
// Whoever adds a service, or stores something new, has to say so here.
import { type MouseEvent, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../lang'
import { type Imprint, unpack } from '../app/imprint'
import { DETOUR_RELAYS } from '../net/relay'
import { SIGNAL_RELAYS } from '../net/trystero'

const RELAYS = [...new Set([...SIGNAL_RELAYS, ...DETOUR_RELAYS])].map((u) => u.replace('wss://', '')).sort()

export function LegalLink({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const show = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return // a new tab, as asked
    // Not by the address: that would leave the room.
    e.preventDefault()
    setOpen(true)
  }
  return (
    <>
      <a className={`legal-link ${className}`} href="#/impressum" aria-haspopup="dialog" onClick={show}>
        {t(__IMPRINT__ ? 'Impressum & privacy' : 'Privacy')}
      </a>
      {open && <LegalSheet onClose={() => setOpen(false)} />}
    </>
  )
}

export function LegalSheet({ onClose }: { onClose: () => void }) {
  // Only now, not when the page loads.
  const [who] = useState(() => unpack(__IMPRINT__))
  const sheet = useRef<HTMLDivElement>(null)
  // Not the button: that would scroll down, away from the address.
  useEffect(() => sheet.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation() // the sheet underneath stays
      onClose()
    }
    addEventListener('keydown', esc, true)
    return () => removeEventListener('keydown', esc, true)
  }, [onClose])
  return createPortal(
    <div className="sheet-backdrop legal" onClick={(e) => (e.stopPropagation(), onClose())}>
      <div ref={sheet} tabIndex={-1} className="sheet pt-rules" role="dialog" aria-modal="true" aria-label={t(who ? 'Impressum & privacy' : 'Privacy')} onClick={(e) => e.stopPropagation()}>
        {who && <Who {...who} />}
        <Privacy who={who} />
        <p>
          {t('The page is built with free fonts and software by other people.')}{' '}
          <a href={`${import.meta.env.BASE_URL}licenses.txt`} target="_blank" rel="noreferrer">{t('Licences of the fonts and software')}</a>
        </p>
        <button className="btn primary" onClick={onClose}>{t('Close')}</button>
      </div>
    </div>,
    document.body,
  )
}

function Who({ name, address, mail }: Imprint) {
  return (
    <section>
      <h3>{t('Impressum')}</h3>
      <p>{t('Provider of this website (§ 18 (1) of the German Interstate Media Treaty, MStV):')}</p>
      <address>
        {[name, ...address].map((l) => <span key={l}>{l}</span>)}
        {mail && <a href={`mailto:${mail}`}>{mail}</a>}
      </address>
    </section>
  )
}

function Privacy({ who }: { who: Imprint | null }) {
  return (
    <section>
      <h3>{t('Privacy')}</h3>
      <p>{t('No accounts, no cookies, no ads, no tracking. The games run on your devices, and nobody collects what you play.')}</p>
      {who && <p>{t('Responsible for data protection is the person named in the Impressum.')}</p>}
      <h4>{t('When you open the page')}</h4>
      <p>
        {t('The page is hosted by GitHub in the USA. GitHub receives your IP address and stores it for security reasons. The provider of this website can’t see these records.')}{' '}
        <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">{t('GitHub’s privacy statement')}</a>
      </p>
      <h4>{t('When you play')}</h4>
      <p>{t('When you open or join a room, or check your network, your device talks to:')}</p>
      <ul>
        <li>{t('Public relay servers (Nostr) that help devices find each other. They see your IP address and encrypted messages. If a direct connection doesn’t work, the game itself takes this way, encrypted as well. The relays are run by different people, some of them outside the EU.')}</li>
        <li>{t('Servers of Google and Cloudflare (STUN) that tell your device its own address on the internet. They see your IP address.')}</li>
        <li>{t('The devices of the others in the room. To connect directly, they learn each other’s IP address. The others also see the name you enter and what you do in the game.')}</li>
      </ul>
      <details>
        <summary>{t('All relay servers')}</summary>
        <p className="legal-relays">{RELAYS.join(', ')}</p>
      </details>
      <h4>{t('What stays on your device')}</h4>
      <p>{t('Your browser remembers your name, a random key for each room, your language, your settings and notes for the games, and the state of rooms you opened. It stays there until you delete the data of this website in your browser.')}</p>
      <h4>{t('Legal basis')}</h4>
      <p>{t('Art. 6 (1) (f) GDPR: without these connections, neither the page nor the games would work. The same goes for what is stored on your device (§ 25 (2) TDDDG). GitHub, Google and Cloudflare are US companies certified under the EU-U.S. Data Privacy Framework.')}</p>
      <h4>{t('Your rights')}</h4>
      <p>{t('You can ask for access to your data, have it corrected, deleted or restricted, and object to its use. You can also complain to a data protection authority.')}</p>
      {who?.mail && <p>{t('If you write an email, it is only used to answer you, and deleted when the matter is settled.')}</p>}
    </section>
  )
}
