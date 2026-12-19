// Device-local persistence: who I am, which room I was in, and (if I host)
// the full room state so a reload or a locked phone doesn't end the game.
import type { AnyState } from '../game/registry'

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

export function playerId(): string {
  let id = read<string>(idStore, 'sg:id')
  if (!id) write(idStore, 'sg:id', (id = randomId()))
  return id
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
  savedAt: number
}

export function loadHost(code: string): HostSave | null {
  const s = read<HostSave>(idStore, `sg:host:${code}`)
  return s && Date.now() - s.savedAt < HOST_TTL_MS ? s : null
}

export function saveHost(state: AnyState, epoch: string) {
  write(idStore, `sg:host:${state.code}`, { state, epoch, savedAt: Date.now() } satisfies HostSave)
}

export function forgetHost(code: string) {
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
