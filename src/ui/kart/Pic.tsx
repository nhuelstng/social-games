// Still pictures of drivers, karts and items for buttons and lists. Each is drawn once
// per visit, one at a time between frames, in the order they are asked for.
import { useEffect, useSyncExternalStore } from 'react'
import type { DriverId, ItemId, VehicleId } from '../../game/kart/catalog'
import { buildHead, buildItem, buildKart } from './models'
import { Stage } from './scene'

export type PicKey = `face:${DriverId}` | `item:${ItemId}` | `ride:${DriverId}:${VehicleId}`

const urls = new Map<PicKey, string>()
const queue: PicKey[] = []
/** How many places show it right now. What nobody looks at any more is not drawn. */
const shown = new Map<PicKey, number>()
const listeners = new Set<() => void>()
let stage: { s: Stage; c: HTMLCanvasElement } | null = null
let drawing = false
let timer: ReturnType<typeof setTimeout> | undefined

const wait = (ms: number) => {
  clearTimeout(timer)
  timer = setTimeout(() => void next(), ms)
}
async function next() {
  while (queue.length && !shown.get(queue[0])) queue.shift()
  const key = queue[0]
  if (!key) {
    stage?.s.dispose()
    stage = null
    return
  }
  const [kind, a, b] = key.split(':')
  let blob: Blob | null = null
  drawing = true
  try {
    if (!stage) {
      await Stage.turn
      const c = document.createElement('canvas')
      stage = { c, s: new Stage(c) }
    }
    const { s, c } = stage
    await s.showSoon(kind === 'item' ? buildItem(a as ItemId) : kind === 'face' ? buildHead(a as DriverId) : buildKart(a as DriverId, b as VehicleId, 1).root)
    if (kind === 'item') s.draw(128, 128, 0.35, 'item', 1)
    else if (kind === 'face') s.draw(128, 128, 0.4, 'face', 1)
    else s.draw(176, 150, 0.6, 'kart', 1)
    await s.drawn()
    blob = await new Promise<Blob | null>((done) => c.toBlob(done))
  } catch {
    // no WebGL: names have to do
  }
  drawing = false
  queue.shift()
  urls.set(key, blob ? URL.createObjectURL(blob) : '')
  listeners.forEach((f) => f())
  // The renderer stays for a while: another driver needs a set of new pictures.
  wait(queue.length ? 0 : 4000)
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f))

export const picsBusy = () => queue.length > 0

export function Pic({ of: key }: { of: PicKey }) {
  // Asking puts it in the queue, also again after it was dropped from there.
  const url = useSyncExternalStore(subscribe, () => {
    if (!urls.has(key) && !queue.includes(key)) {
      queue.push(key)
      if (queue.length === 1 && !drawing) wait(0)
    }
    return urls.get(key)
  })
  useEffect(() => {
    shown.set(key, (shown.get(key) ?? 0) + 1)
    return () => void shown.set(key, shown.get(key)! - 1)
  }, [key])
  return url ? <img src={url} alt="" draggable={false} /> : <i className="kt-nopic" />
}
