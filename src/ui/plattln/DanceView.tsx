// The dance itself: a stage above, the slaps coming down to four pads below. One canvas,
// drawn once per frame; React only writes the few words around it.
import { useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { BOTS, botOf, type Dance, type PlIntent, type PlView, reportOf, shownAt, slapsOf, standings } from '../../game/plattln/game'
import { Judge, Recorder, WINDOW } from '../../game/plattln/judge'
import { type Bar, CLAP, FIG_BARS, figure, type Slap, sheet, slaps, slapsIn, songOf } from '../../game/plattln/songs'
import { awake, getDelay, perform, setDelay, slap, wake } from './band'
import { drawDancer, dress, type Dress, type Pose } from './dancer'

export const nameIn = (v: PlView, id: string | null) =>
  id === null ? t('The Verein') : botOf(id) >= 0 ? BOTS[botOf(id)] : (v.players.find((p) => p.id === id)?.name ?? t('Someone'))
export const lookOf = (v: PlView, id: string) => (botOf(id) >= 0 ? (botOf(id) === 1 ? 'dirndl' : 'hosn') : (v.looks[id] ?? 'hosn'))
/** Fixed colours for a dancer: seats first, the Verein after them. */
export const colourOf = (v: PlView, id: string) => (botOf(id) >= 0 ? 5 + botOf(id) : Math.max(0, v.players.findIndex((p) => p.id === id)))

export const WORD = ['Bassd!', 'Good', 'Close'] as const
const COLOUR = ['#ffd866', '#cfe8a8', '#e6c9a0'] as const
/** From the top to the line, in ms. */
const FALL = { easy: 1700, normal: 1450, hard: 1250 } as const
const PAD = ['#b5523b', '#d79a35', '#d79a35', '#b5523b'] as const
const KEYS: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, Space: CLAP }

declare global {
  interface Window {
    /** For tests: `auto` slaps by itself, that many ms off at most. */
    __pl?: { ms: () => number; auto: number | null; streak: () => number }
  }
}

export function DanceView({ view, d, offset, send }: { view: PlView; d: Dance; offset: number; send: (i: PlIntent) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // The newest props, for the loop.
  const live = useRef({ view, d, send })
  live.current = { view, d, send }
  const me = d.dancers.includes(view.me) ? view.me : null
  const level = d.levels[view.me] ?? 'normal'
  // Fixed for the whole song: a clock that wanders would be worse than one that is a little off.
  const [zero] = useState(() => d.startsAt - offset - Date.now() + performance.now())
  const ms = useRef(() => performance.now() - zero).current
  const [learnt, setLearnt] = useState<number | null>(null)

  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')
    if (!g) return
    const { song, n } = d, sh = sheet(song), end = sh.ms
    const known = () => live.current.d
    const fixedPatterns = () => known().figs.map((f) => (f.fixed ? f.pattern : ''))
    const said = { word: WORD.map((x) => t(x)), missed: t('Missed'), clap: t('CLAP  ·  any pad'), row: t('in a row') }
    const judge = new Judge(me ? slaps(song, level, fixedPatterns()).filter((s) => s.t > ms() - WINDOW[0]) : [], me ? d.reports[me] : undefined)
    let learnedFrom = fixedPatterns().join(' ')
    const rec = d.figs.map((f, i) => (me && f.leader === me && !f.fixed ? new Recorder(song, i) : null))
    const sent = d.figs.map(() => '')
    let lastReport = 0, done = false
    const flash = [0, 0, 0, 0], mine = { lane: -1, at: -1e9 }
    const pops: { lane: number; at: number; text: string; colour: string }[] = []
    const rising: { lane: number; at: number }[] = []
    let echoed = ms()

    const barAt = (t: number): Bar | undefined => {
      const i = sh.bars.findIndex((b) => b.t > t)
      return t < 0 ? undefined : sh.bars[(i < 0 ? sh.bars.length : i) - 1]
    }
    const beatAt = (t: number) => t / (60_000 / songOf(song).bpm)

    // ---------- slapping ----------
    const hit = (lane: number, when: number) => {
      wake()
      const now = performance.now()
      const t = when - zero - getDelay()
      if (lane < CLAP) flash[lane] = now
      else flash.fill(now)
      Object.assign(mine, { lane, at: now })
      const bar = barAt(t + 100)
      const r = bar?.part === 'show' && bar.fig >= 0 ? rec[bar.fig] : null
      if (r && r.tap(lane, t)) {
        rising.push({ lane, at: now })
        slap(lane)
        return
      }
      const free = !me || !bar || bar.part === 'show' || bar.part === 'watch' || bar.part === 'intro' || bar.part === 'end'
      const v = me ? judge.tap(lane, t, free) : null
      if (!v) return slap(lane)
      if (v.kind === 'stray') {
        slap(lane, false)
        pops.push({ lane: Math.min(lane, 3), at: now, text: 'Oha', colour: '#f0a090' })
        return
      }
      slap(v.slap.lane)
      mine.lane = v.slap.lane
      pops.push({ lane: v.slap.lane, at: now, text: said.word[v.kind], colour: COLOUR[v.kind] })
    }

    // ---------- where things are ----------
    let W = 0, H = 0, dpr = 1, wide = false, lw = 0, lx = 0, top = 0, line = 0, sw = 0, floor = 0
    const measure = () => {
      const r = c.getBoundingClientRect()
      W = r.width
      H = r.height
      dpr = Math.min(2.5, devicePixelRatio || 1)
      c.width = Math.round(W * dpr)
      c.height = Math.round(H * dpr)
      wide = W > H * 1.15
      lw = wide ? Math.min(520, W * 0.46) : Math.min(W, 540)
      lx = wide ? W - lw : (W - lw) / 2
      sw = wide ? lx : W
      top = wide ? 0 : H * 0.36
      floor = wide ? H * 0.9 : top - 10
      line = H - Math.max(66, Math.min(110, (H - top) * 0.2))
    }
    const lanes = level === 'easy' ? 2 : 4
    const laneX = (lane: number) => (lanes === 2 ? lx + lw * (lane < 2 ? 0.25 : 0.75) : lx + (lw * (lane + 0.5)) / 4)
    const laneW = () => lw / lanes
    const laneOf = (x: number) => {
      const k = Math.max(0, Math.min(lanes - 1, Math.floor(((x - lx) / lw) * lanes)))
      return lanes === 2 ? k + 1 : k
    }
    const ro = new ResizeObserver(measure)
    ro.observe(c)
    measure()

    const down = (e: PointerEvent) => {
      e.preventDefault()
      const r = c.getBoundingClientRect(), y = e.clientY - r.top
      if (!wide && y < top) return wake()
      // The time of the touch, not of the frame that gets to hear about it.
      const at = Math.abs(performance.now() - e.timeStamp) < 200 ? e.timeStamp : performance.now()
      hit(laneOf(e.clientX - r.left), at)
    }
    const key = (e: KeyboardEvent) => {
      const k = KEYS[e.code]
      if (k === undefined || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('button, input, [role=dialog]')) return
      e.preventDefault()
      hit(k === CLAP || level !== 'easy' ? k : k < 2 ? 1 : 2, performance.now())
    }
    c.addEventListener('pointerdown', down)
    addEventListener('keydown', key)
    const stop = perform(sh, ms)

    // ---------- drawing ----------
    const dresses = new Map<string, Dress>()
    const dressOf = (id: string) => {
      const v = live.current.view, k = `${id} ${lookOf(v, id)}`
      if (!dresses.has(k)) dresses.set(k, dress(colourOf(v, id), lookOf(v, id)))
      return dresses.get(k)!
    }
    /** What the others dance: their own steps, as well as their streak says. */
    const steps = new Map<string, { key: string; list: Slap[] }>()
    const stepsOf = (id: string) => {
      const p = known().figs.map((f) => f.pattern).join(' ')
      let s = steps.get(id)
      if (s?.key !== p) {
        const lv = known().levels[id] ?? 'normal'
        const shown = known().figs.flatMap((f, i) => (f.leader === id ? figure(song, i, f.pattern, lv, botOf(id) >= 0 ? 'show' : 'echo') : []))
        steps.set(id, (s = { key: p, list: [...slapsOf(known(), id), ...shown].sort((a, b) => a.t - b.t) }))
      }
      return s.list
    }
    const poseOf = (id: string, t: number): Pose => {
      if (id === me) return { lane: mine.lane, hit: Math.max(0, 1 - (performance.now() - mine.at) / 330), beat: beatAt(t), off: judge.streak || t < 6000 ? 0 : 0.8, cheer: t > end - 600 }
      const list = stepsOf(id)
      let last: Slap | null = null
      for (const s of list) {
        if (s.t > t) break
        last = s
      }
      const r = reportOf(known(), id, t)
      const off = r.streak < 2 && t > 8000 && r.hits.some(Boolean)
      return { lane: last?.lane ?? -1, hit: last ? Math.max(0, 1 - (t - last.t) / 330) * (off ? 0.6 : 1) : 0, beat: beatAt(t) + (off ? 0.25 : 0), off: off ? 0.8 : 0, cheer: t > end - 600 }
    }

    const hall = (g: CanvasRenderingContext2D) => {
      const h = wide ? H : top
      const sky = g.createLinearGradient(0, 0, 0, floor)
      sky.addColorStop(0, '#27464f')
      sky.addColorStop(1, '#e0a765')
      g.fillStyle = sky
      g.fillRect(0, 0, wide ? W : sw, h)
      // A painted backcloth: mountains, a church, a few trees.
      const range = (pts: number[], base: number, col: string) => {
        g.fillStyle = col
        g.beginPath()
        g.moveTo(0, floor)
        pts.forEach((p, i) => g.lineTo((sw * i) / (pts.length - 1), floor - (floor * base * p)))
        g.lineTo(sw, floor)
        g.fill()
      }
      range([0.5, 0.85, 0.6, 1, 0.7, 0.95, 0.55, 0.8, 0.5], 0.74, '#6b8794')
      range([0.6, 0.5, 0.8, 0.55, 0.9, 0.6, 0.75, 0.5], 0.5, '#48685f')
      range([0.7, 0.8, 0.6, 0.7, 0.9, 0.8], 0.3, '#33513f')
      const cx = sw * 0.84, cy = floor * 0.74, u = floor / 230
      g.fillStyle = '#efe3c6'
      g.fillRect(cx, cy, 13 * u, 34 * u)
      g.fillRect(cx + 12 * u, cy + 16 * u, 27 * u, 18 * u)
      g.fillStyle = '#7d3a2c'
      g.beginPath()
      g.moveTo(cx - 2 * u, cy)
      g.quadraticCurveTo(cx - 2 * u, cy - 9 * u, cx + 6.5 * u, cy - 21 * u)
      g.quadraticCurveTo(cx + 15 * u, cy - 9 * u, cx + 15 * u, cy)
      g.moveTo(cx + 11 * u, cy + 17 * u)
      g.lineTo(cx + 18 * u, cy + 8 * u)
      g.lineTo(cx + 41 * u, cy + 17 * u)
      g.fill()
      // Boards.
      const f = floor - Math.min(46, floor * 0.16)
      g.fillStyle = '#8f5d33'
      g.fillRect(0, f, sw, (wide ? H : top) - f)
      g.fillStyle = 'rgba(60,34,14,.4)'
      for (let i = -9; i <= 9; i++) {
        const a = sw / 2 + (i * sw) / 13, b = sw / 2 + (i * sw) / 8
        g.beginPath()
        g.moveTo(a, f)
        g.lineTo(a + 1, f)
        g.lineTo(b + 3, wide ? H : top)
        g.lineTo(b, wide ? H : top)
        g.fill()
      }
      // Curtain and lights.
      g.fillStyle = '#7c2b2a'
      g.beginPath()
      g.moveTo(0, 0)
      const folds = Math.round(sw / 46), hang = Math.min(26, floor * 0.09)
      for (let i = 0; i < folds; i++) g.quadraticCurveTo(((i + 0.5) * sw) / folds, hang * 2, ((i + 1) * sw) / folds, hang * 0.6)
      g.lineTo(sw, 0)
      g.fill()
      g.fillStyle = '#e6b04a'
      for (let i = 0; i <= folds; i++) g.beginPath(), g.arc((i * sw) / folds, hang * 0.62, 2.6, 0, 7), g.fill()
    }
    // The hall doesn't change: paint it once per size.
    let still: { c: HTMLCanvasElement; key: string } | null = null
    const paintHall = () => {
      const k = `${W} ${H} ${dpr}`
      if (still?.key !== k) {
        const off = document.createElement('canvas')
        off.width = c.width
        off.height = c.height
        const og = off.getContext('2d')!
        og.setTransform(dpr, 0, 0, dpr, 0, 0)
        hall(og)
        still = { c: off, key: k }
      }
      g.drawImage(still.c, 0, 0, W, H)
    }

    const label = (text: string, x: number, y: number, size: number, col: string, weight = 700) => {
      g.font = `${weight} ${size}px Karla, system-ui, sans-serif`
      g.textAlign = 'center'
      g.lineWidth = size / 4
      g.lineJoin = 'round'
      g.strokeStyle = 'rgba(25,18,10,.75)'
      g.strokeText(text, x, y)
      g.fillStyle = col
      g.fillText(text, x, y)
    }

    const shoe = (x: number, y: number, r: number, m: number, col: string) => {
      g.save()
      g.translate(x, y)
      g.scale((m * r) / 20, r / 20)
      g.fillStyle = col
      g.strokeStyle = '#24170d'
      g.lineWidth = 2.4
      g.beginPath()
      g.moveTo(-18, 10)
      g.lineTo(-18, -9)
      g.quadraticCurveTo(-10, -13, -5, -9)
      g.quadraticCurveTo(3, 0, 13, 0)
      g.quadraticCurveTo(20, 2, 19, 10)
      g.closePath()
      g.fill()
      g.stroke()
      g.fillStyle = '#24170d'
      g.fillRect(-19, 9, 39, 5)
      g.strokeStyle = '#f3e3bd'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(-6, -4), g.lineTo(-1, -8), g.moveTo(-1, -1), g.lineTo(4, -5)
      g.stroke()
      g.restore()
    }
    /** A hand: slap your thigh with it. */
    const palm = (x: number, y: number, r: number, m: number, col: string) => {
      g.save()
      g.translate(x, y)
      g.scale((m * r) / 20, r / 20)
      g.rotate(0.12)
      const shape = () => {
        g.beginPath()
        ;[[-11, -14, 14], [-5, -18, 18], [1, -17, 17], [7, -12, 12]].forEach(([fx, fy, len]) => g.roundRect(fx, fy, 5.4, len + 6, 2.7))
        g.roundRect(-11.4, -3, 24, 20, 8)
        g.moveTo(-10, 8)
        g.quadraticCurveTo(-20, 3, -19, -4)
        g.quadraticCurveTo(-14, -6, -9, 1)
      }
      // Outline first, wide; the filling covers what is inside.
      shape()
      g.strokeStyle = '#24170d'
      g.lineWidth = 5
      g.lineJoin = 'round'
      g.stroke()
      g.fillStyle = col
      g.fill()
      g.restore()
    }
    const thing = (lane: number, x: number, y: number, r: number, col?: string) => {
      const m = lane < 2 ? -1 : 1
      if (lane === 0 || lane === 3) shoe(x, y, r, m, col ?? PAD[0])
      else palm(x, y, r, m, col ?? PAD[1])
    }
    const clapBar = (y: number, a: number) => {
      g.globalAlpha = a
      g.fillStyle = '#f6ead0'
      g.strokeStyle = '#24170d'
      g.lineWidth = 2.4
      g.beginPath()
      g.roundRect(lx + 12, y - 13, lw - 24, 26, 13)
      g.fill()
      g.stroke()
      g.font = '800 15px Karla, system-ui, sans-serif'
      g.textAlign = 'center'
      g.fillStyle = '#6b2a20'
      g.fillText(said.clap, lx + lw / 2, y + 5)
      g.globalAlpha = 1
    }

    const auto = new Set<Slap>()
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const now = performance.now(), t = ms(), seen = t - getDelay()
      const cur = known(), bar = barAt(t)
      // ----- keep the books
      const patterns = fixedPatterns().join(' ')
      if (me && patterns !== learnedFrom) {
        learnedFrom = patterns
        judge.learn(slaps(song, level, fixedPatterns()), seen)
      }
      if (me) for (const s of judge.sweep(seen)) pops.push({ lane: s.lane, at: now, text: said.missed, colour: '#e8a194' })
      const bot = window.__pl?.auto
      if (me && typeof bot === 'number') {
        for (const s of judge.ahead) if (s.t <= seen && !auto.has(s)) auto.add(s), hit(s.lane, now + (Math.random() * 2 - 1) * bot)
        const k = rec.findIndex((r, i) => r && bar?.fig === i && bar.part === 'show')
        if (k >= 0 && now - mine.at > 420) hit(Math.floor(Math.random() * 4), now)
      }
      rec.forEach((r, i) => {
        if (!r) return
        const p = r.pattern(), first = sh.bars.findIndex((b) => b.fig === i)
        const past = sh.bars.slice(first, first + FIG_BARS).filter((b) => b.t + b.slots * b.slot + 90 < seen).length
        // A bar is sent when it is over; the rest is still in the making.
        const upTo = sh.bars.slice(first, first + past).reduce((n, b) => n + b.slots, 0)
        const ready = p.slice(0, upTo).padEnd(p.length, '.')
        if (past && ready !== sent[i] && t < shownAt(song, i) + 1200) {
          sent[i] = ready
          if (slapsIn(ready)) live.current.send({ type: 'figure', n, fig: i, pattern: ready })
        }
      })
      if (me && !done && t > 0 && (now - lastReport > 1600 || t > end)) {
        lastReport = now
        done = t > end
        live.current.send({ type: 'report', n, report: judge.report(), done })
        if (done && judge.errs.length >= 25) {
          const mid = [...judge.errs].sort((a, b) => a - b)[judge.errs.length >> 1]
          if (Math.abs(mid) > 14) {
            setDelay(getDelay() + mid * 0.8)
            setLearnt(Math.round(mid))
          }
        }
      }

      // ----- the stage
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      paintHall()
      const v = live.current.view
      const showing = bar && (bar.part === 'show' || bar.part === 'watch') ? cur.figs[bar.fig] : null
      const star = showing?.leader && cur.dancers.includes(showing.leader) ? showing.leader : (me ?? cur.dancers[0])
      const rest = cur.dancers.filter((x) => x !== star)
      const big = Math.min(floor * 0.72, sw * (wide ? 0.62 : 0.5)), small = big * (rest.length > 4 ? 0.56 : 0.68)
      rest.forEach((id, i) => {
        // Left and right in turns, from the middle outwards.
        const k = Math.floor(i / 2) + 1, side = i % 2 ? 1 : -1, per = Math.ceil(rest.length / 2)
        const x = sw / 2 + side * (sw * (wide ? 0.4 : 0.38)) * (0.42 + (0.58 * k) / per) * (per === 1 ? 0.72 : 1), y = floor - 14 - (k % 2) * 6
        drawDancer(g, x, y, small, dressOf(id), poseOf(id, t))
        label(nameIn(v, id), x, y + 13, 11, '#f8eed8')
      })
      if (showing && star !== me) {
        const cone = g.createLinearGradient(0, 0, 0, floor)
        cone.addColorStop(0, 'rgba(255,240,190,.5)')
        cone.addColorStop(1, 'rgba(255,240,190,.12)')
        g.fillStyle = cone
        g.beginPath()
        g.moveTo(sw / 2 - 12, 0), g.lineTo(sw / 2 + 12, 0), g.lineTo(sw / 2 + big * 0.4, floor + 4), g.lineTo(sw / 2 - big * 0.4, floor + 4)
        g.fill()
      }
      drawDancer(g, sw / 2, floor, big, dressOf(star), poseOf(star, t))
      if (star !== me) label(nameIn(v, star), sw / 2, floor + (wide ? 18 : 4), 13, '#ffe9b5')

      // ----- the lanes
      g.fillStyle = wide ? 'rgba(28,20,13,.88)' : '#21170f'
      g.fillRect(wide ? lx : 0, top, wide ? lw : W, H - top)
      const w = laneW()
      for (let i = 0; i < lanes; i++) {
        const lane = lanes === 2 ? i + 1 : i, lit = Math.max(0, 1 - (now - flash[lane]) / 180)
        g.fillStyle = i % 2 ? '#3a2919' : '#332414'
        g.fillRect(lx + i * w + 1, top, w - 2, H - top)
        if (lit) {
          const gl = g.createLinearGradient(0, line, 0, top + (line - top) * 0.45)
          gl.addColorStop(0, `rgba(255,216,130,${0.45 * lit})`)
          gl.addColorStop(1, 'rgba(255,216,130,0)')
          g.fillStyle = gl
          g.fillRect(lx + i * w + 1, top, w - 2, line - top)
        }
      }
      const fall = FALL[level], yAt = (s: number) => line - ((s - seen) / fall) * (line - top)
      g.save()
      g.beginPath()
      g.rect(lx, top, lw, H - top)
      g.clip()
      // Bars and beats come along, so everybody can count.
      for (const b of sh.bars) {
        if (b.t > seen + fall || b.t + b.slots * b.slot < seen - 100) continue
        for (let i = 0; i < b.slots; i += 2) {
          g.fillStyle = i ? 'rgba(246,234,208,.1)' : 'rgba(246,234,208,.32)'
          g.fillRect(lx, yAt(b.t + i * b.slot) - 1, lw, i ? 1 : 2)
        }
      }
      g.fillStyle = '#e8903c'
      g.fillRect(lx, line - 2, lw, 4)
      const r = Math.min(w * 0.3, (H - line) * 0.42, 34)
      for (let i = 0; i < lanes; i++) {
        const lane = lanes === 2 ? i + 1 : i, lit = Math.max(0, 1 - (now - flash[lane]) / 160), x = laneX(lane)
        g.fillStyle = lit ? '#6b4a26' : '#4a331d'
        g.beginPath()
        g.roundRect(x - w / 2 + 5, line - r - 4, w - 10, Math.min(H - line + r - 2, r * 2 + 8), 14)
        g.fill()
        g.strokeStyle = lit ? '#ffd866' : '#8d6a3c'
        g.lineWidth = 2
        g.stroke()
        g.globalAlpha = 0.35 + lit * 0.6
        thing(lane, x, line, r * (1 + lit * 0.12))
        g.globalAlpha = 1
      }
      // The figure as it was made up, two bars later. No need to slap along.
      if (bar && (bar.part === 'show' || bar.part === 'watch') && cur.figs[bar.fig].leader !== me) {
        for (const s of figure(song, bar.fig, cur.figs[bar.fig].pattern, level, 'echo')) {
          if (s.t < seen - 60 || s.t > seen + fall) continue
          if (s.lane === CLAP) clapBar(yAt(s.t), 0.5)
          else {
            g.globalAlpha = 0.5
            thing(s.lane, laneX(s.lane), yAt(s.t), r)
            g.globalAlpha = 1
          }
        }
        for (const s of figure(song, bar.fig, cur.figs[bar.fig].pattern, level, 'echo')) {
          if (s.t > echoed && s.t <= seen) {
            slap(s.lane, true, 0.6)
            if (s.lane < CLAP) flash[s.lane] = now
          }
        }
      }
      echoed = seen
      if (me && judge.streak >= 5) {
        g.globalAlpha = 0.55
        label(`${judge.streak}`, lx + lw / 2, top + (line - top) * 0.3, 40, '#ffe9b5', 800)
        label(said.row, lx + lw / 2, top + (line - top) * 0.3 + 18, 13, '#ffe9b5')
        g.globalAlpha = 1
      }
      const list = me ? judge.ahead : slaps(song, 'normal', fixedPatterns())
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i]
        if (s.t > seen + fall || s.t < seen - WINDOW[2]) continue
        if (s.lane === CLAP) clapBar(yAt(s.t), 1)
        else thing(s.lane, laneX(s.lane), yAt(s.t), r)
      }
      for (let i = rising.length - 1; i >= 0; i--) {
        const a = (now - rising[i].at) / fall
        if (a > 1) rising.splice(i, 1)
        else if (rising[i].lane === CLAP) clapBar(line - a * (line - top), 1 - a)
        else {
          g.globalAlpha = 1 - a
          thing(rising[i].lane, laneX(rising[i].lane), line - a * (line - top), r)
          g.globalAlpha = 1
        }
      }
      g.restore()
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i], a = (now - p.at) / 600
        if (a > 1) pops.splice(i, 1)
        else {
          g.globalAlpha = 1 - a * a
          label(p.text, p.lane === CLAP ? lx + lw / 2 : laneX(p.lane), line - r - 16 - a * 26, 16, p.colour, 800)
          g.globalAlpha = 1
        }
      }
    }
    window.__pl = { ms, auto: window.__pl?.auto ?? null, streak: () => judge.streak }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      stop()
      ro.disconnect()
      c.removeEventListener('pointerdown', down)
      removeEventListener('keydown', key)
    }
    // One effect per dance; everything that changes comes through `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.n, me, level])

  return (
    <div className="pl-dance">
      <canvas ref={canvas} className="pl-canvas" aria-label={t('Dance floor. Slap the pads in time: D, F, J, K, or the arrow keys; space claps.')} role="img" />
      <Words view={view} d={d} ms={ms} me={me} learnt={learnt} />
    </div>
  )
}

/** Place, points, and what is going on. */
function Words({ view, d, ms, me, learnt }: { view: PlView; d: Dance; ms: () => number; me: string | null; learnt: number | null }) {
  const [, again] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => again((n) => n + 1), 200)
    return () => clearInterval(timer)
  }, [])
  const at = ms(), sh = sheet(d.song)
  const bar = at < 0 ? null : [...sh.bars].reverse().find((b) => b.t <= at)
  const list = standings(d, at), place = list.findIndex((l) => l.id === me)
  const f = bar && bar.fig >= 0 ? d.figs[bar.fig] : null
  const mine = !!f && f.leader === me
  const says =
    at < 0 ? (at > -3200 ? `${Math.min(3, Math.ceil(-at / 1000))}` : sh.song.name)
    : at > sh.ms ? 'Juchhu!'
    : bar?.part === 'show' ? (mine ? t('Your figure! Slap anything, in time') : bar.at < 2 ? t('{name} makes something up', { name: nameIn(view, f!.leader) }) : f!.leader ? t('Watch {name}', { name: nameIn(view, f!.leader) }) : t('Watch the Verein'))
    : bar?.part === 'watch' ? t(mine ? 'Remember it. The others are watching' : 'Remember it!')
    : bar?.part === 'copy' && bar.at < 2 ? t('Now everybody!')
    : ''
  return (
    <>
      <div className="pl-hud">
        <span className="pl-place">{place >= 0 ? t('{n}. of {all}', { n: place + 1, all: list.length }) : t('Watching')}</span>
        <ol>
          {list.slice(0, 3).map((l) => (
            <li key={l.id} className={l.id === me ? 'me' : ''}>
              {nameIn(view, l.id)} <b>{l.points}</b>
            </li>
          ))}
        </ol>
        <i style={{ width: `${Math.max(0, Math.min(100, (at / sh.ms) * 100))}%` }} />
      </div>
      <p className={`pl-call ${at < 0 && at > -3200 ? 'count' : ''} ${mine ? 'mine' : ''}`} role="status">{says}</p>
      {!awake() && <p className="pl-hush">{t('Tap once to hear the band')}</p>}
      {learnt !== null && at > sh.ms && <p className="pl-hush">{t(learnt > 0 ? '{n} ms late on average. Next time this device allows for that.' : '{n} ms early on average. Next time this device allows for that.', { n: Math.abs(learnt) })}</p>}
    </>
  )
}
