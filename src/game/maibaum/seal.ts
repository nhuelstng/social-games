// The fast lane reaches every device in the room, so what is meant for one
// village has to be unreadable for the other. Each side gets its own key with
// its view (reliable, personal), and the snapshots travel under ChaCha20.
// WebCrypto would do it too, but only with promises, and a promise per packet
// is a queue we don't want sixty times a second.

const rot = (x: number, n: number) => (x << n) | (x >>> (32 - n))
function block(key: Uint32Array, count: number, n0: number, n1: number, n2: number, out: Uint32Array) {
  const s = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574, ...key, count, n0, n1, n2], x = Uint32Array.from(s)
  const q = (a: number, b: number, c: number, d: number) => {
    x[a] += x[b]
    x[d] = rot(x[d] ^ x[a], 16)
    x[c] += x[d]
    x[b] = rot(x[b] ^ x[c], 12)
    x[a] += x[b]
    x[d] = rot(x[d] ^ x[a], 8)
    x[c] += x[d]
    x[b] = rot(x[b] ^ x[c], 7)
  }
  for (let i = 0; i < 10; i++) {
    q(0, 4, 8, 12), q(1, 5, 9, 13), q(2, 6, 10, 14), q(3, 7, 11, 15)
    q(0, 5, 10, 15), q(1, 6, 11, 12), q(2, 7, 8, 13), q(3, 4, 9, 14)
  }
  for (let i = 0; i < 16; i++) out[i] = x[i] + s[i]
}
/** XORs `data` in place; the same call opens it again. */
export function chacha(key: Uint8Array, nonce: Uint8Array, data: Uint8Array, count = 0) {
  const kv = new DataView(key.buffer, key.byteOffset, 32), k = Uint32Array.from({ length: 8 }, (_, i) => kv.getUint32(i * 4, true))
  const nv = new DataView(nonce.buffer, nonce.byteOffset, 12), out = new Uint32Array(16), bytes = new DataView(new ArrayBuffer(64))
  for (let at = 0; at < data.length; at += 64, count++) {
    block(k, count, nv.getUint32(0, true), nv.getUint32(4, true), nv.getUint32(8, true), out)
    for (let i = 0; i < 16; i++) bytes.setUint32(i * 4, out[i], true)
    for (let i = 0; i < 64 && at + i < data.length; i++) data[at + i] ^= bytes.getUint8(i)
  }
}
export const hexKey = (rng: () => number) => Array.from({ length: 32 }, () => Math.floor(rng() * 256).toString(16).padStart(2, '0')).join('')
const bytesOf = (hex: string) => Uint8Array.from({ length: 32 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0)

const KIND = 21
/** All packets have one of few lengths, or the length would tell how many people are in sight. */
const PAD = 256
const HEAD = 13
const MAGIC = 0x4d42

export class Seal {
  private key: Uint8Array
  /** Twelve bytes that never come twice under one key: where counting starts is random, for hosts that reload. */
  constructor(hex: string, private n = 0, private salt = Math.floor(Math.random() * 2 ** 32)) {
    this.key = bytesOf(hex)
  }
  /** `data` starts with its real length once it is opened. */
  close(data: Uint8Array): Uint8Array {
    const size = Math.ceil((data.length + 4) / PAD) * PAD, out = new Uint8Array(HEAD + size), d = new DataView(out.buffer)
    out[0] = KIND
    d.setUint32(1, this.salt)
    d.setUint32(5, ++this.n)
    d.setUint32(9, Math.floor(Math.random() * 2 ** 32))
    d.setUint16(HEAD, MAGIC)
    d.setUint16(HEAD + 2, data.length)
    out.set(data, HEAD + 4)
    chacha(this.key, out.subarray(1, HEAD), out.subarray(HEAD))
    return out
  }
  /** null if it is somebody else's. */
  open(packet: Uint8Array): Uint8Array | null {
    if (packet[0] !== KIND || packet.length < HEAD + 4) return null
    const body = packet.slice(HEAD), d = new DataView(body.buffer)
    chacha(this.key, packet.slice(1, HEAD), body)
    if (d.getUint16(0) !== MAGIC || d.getUint16(2) > body.length - 4) return null
    return body.slice(4, 4 + d.getUint16(2))
  }
}
