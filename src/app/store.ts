// Device-local persistence: who I am, which room I was in, and (if I host)
// the full room state so a reload or a locked phone doesn't end the game.
import type { AnyState } from '../game/registry'
import { type Identity, isIdentity, newIdentity } from '../net/identity'
import type { Door } from '../net/session'

/** ?local = same-browser test mode: each tab is its own player. */
export const LOCAL_MODE = new URLSearchParams(location.search).has('local')

// In local mode tabs share localStorage, so identity must be per tab.
const idStore: Storage = LOCAL_MODE ? sessionStorage : localStorage

const HOST_TTL_MS = 12 * 60 * 60 * 1000

function read<T>(store: Storage, key: string): T | null {
  try {
    const raw = store.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(store: Storage, key: string, value: unknown) {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or disabled: the game still works, it just can't resume */
  }
}

export function randomId(len = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len))
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('')
}

const KEY_TTL_MS = 30 * 24 * 60 * 60 * 1000
/** If nothing can be stored, at least the same until the page is reloaded. */
const known = new Map<string, Identity>()

function sweep(prefix: string, ttl: number) {
  try {
    for (const k of Object.keys(idStore)) {
      if (k.startsWith(prefix) && Date.now() - (read<{ at: number }>(idStore, k)?.at ?? 0) > ttl) idStore.removeItem(k)
    }
  } catch {
    /* no storage */
  }
}

/** Who I am in this room: a new key for each, so nobody can be recognised from one room to the next. */
export function identity(code: string): Identity {
  const saved = read<Identity & { at: number }>(idStore, `sg:key:${code}`)
  const me = isIdentity(saved) ? { id: saved.id, secret: saved.secret } : (known.get(code) ?? newIdentity())
  if (!isIdentity(saved)) sweep('sg:key:', KEY_TTL_MS)
  known.set(code, me)
  write(idStore, `sg:key:${code}`, { ...me, at: Date.now() })
  return me
}

/** The host of this room, once met: nobody else can pass for them later. */
export function knownHost(code: string): string | null {
  const s = read<{ id: string; at: number }>(idStore, `sg:host-of:${code}`)
  return s && Date.now() - s.at < HOST_TTL_MS ? s.id : null
}
export function rememberHost(code: string, id: string) {
  sweep('sg:host-of:', HOST_TTL_MS)
  write(idStore, `sg:host-of:${code}`, { id, at: Date.now() })
}

export function savedName(): string {
  return read<string>(idStore, 'sg:name') ?? ''
}

export function saveName(name: string) {
  write(idStore, 'sg:name', name)
}

export interface HostSave {
  state: AnyState
  epoch: string
  door?: Door
  savedAt: number
}

export function loadHost(code: string): HostSave | null {
  const s = read<HostSave>(idStore, `sg:host:${code}`)
  return s && Date.now() - s.savedAt < HOST_TTL_MS ? s : null
}

export function saveHost(state: AnyState, epoch: string, door?: Door) {
  write(idStore, `sg:host:${state.code}`, { state, epoch, door, savedAt: Date.now() } satisfies HostSave)
}

export function forgetHost(code: string) {
  idStore.removeItem(`sg:host-of:${code}`)
  idStore.removeItem(`sg:host:${code}`)
}

// Unambiguous letters only (no I/O/0/1) so codes are easy to read out loud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const CODE_LENGTH = 4

export function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, CODE_LENGTH)
}
