// Who runs this page. The repository is public, so name and address are not in it: the
// build gets them from GitHub's secrets (see vite.config.ts) and packs them, so that
// whoever searches the published files for names, streets or @ finds nothing. They are
// unpacked when somebody opens the Impressum. That keeps simple collectors out, not a
// browser that is told to open the Impressum: it has to be readable for everybody.
export interface Imprint {
  name: string
  /** Street, then postcode and town. */
  address: string[]
  /** '' if there is none. */
  mail: string
}

const lines = (s = '') => s.split(/\r?\n|\\n/).map((x) => x.trim()).filter(Boolean)

/** From what is typed into GitHub's settings. null: name or address is missing or can't be complete. */
export function readImprint(env: Record<string, string | undefined>): Imprint | null {
  const name = lines(env.IMPRESSUM_NAME).join(' '), address = lines(env.IMPRESSUM_ADDRESS), mail = lines(env.IMPRESSUM_MAIL).join('')
  return name && address.length > 1 && address.some((l) => /\b\d{5}\b/.test(l)) ? { name, address, mail } : null
}

const mix = (b: Uint8Array, key: Uint8Array) => b.map((x, i) => x ^ key[i % key.length])

/** A new key with every build, stored in front. */
export function pack(i: Imprint): string {
  const key = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...key, ...mix(new TextEncoder().encode(JSON.stringify(i)), key)))
}

export function unpack(s: string): Imprint | null {
  if (!s) return null
  const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(mix(b.slice(32), b.slice(0, 32)))) as Imprint
}
