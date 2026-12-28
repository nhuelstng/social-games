import { t } from '../../lang'

/** The nights need a direct connection; the detour over the relays is too slow for them. */
export function NoDirect() {
  return (
    <p className="mb-direct" role="alert">
      {t('No direct connection to the host, and this game needs one. Turn off any VPN, or connect both devices to the same phone hotspot. Until then the computer plays for you.')}
    </p>
  )
}
