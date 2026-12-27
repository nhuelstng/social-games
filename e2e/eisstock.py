"""Eisstock through the UI: two teams, throws by thumb and by keyboard, the others watching
the aim and sweeping, the same slide on both phones, a reload in the middle of one, a late
guest, counting, and the end. Then one alone, everybody for themselves, on another rink.
Flicks are dispatched as pointer events with their own time stamps, so that a slow machine
doesn't turn them into something else. PART=teams or alone runs one half.
For the knobs (SG_BASE, SHOTS, WEBRTC, W, H) see party.py.
"""
import os

from party import Table, expect

PART = os.environ.get("PART")
AIM = "v.match?.stage === 'aim'"
# Pulls back in real time, so that others can see it; flicks when `go` is called.
FINGER = """({ back, dx }) => {
  const el = document.querySelector('.es-touch'), x = innerWidth / 2, y = innerHeight * 0.45
  const ev = (type, x, y, t) => {
    const e = new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y })
    Object.defineProperty(e, 'timeStamp', { value: t })
    el.dispatchEvent(e)
  }
  el.setPointerCapture = () => {}
  const t = performance.now()
  ev('pointerdown', x, y, t)
  for (let i = 1; i <= 10; i++) ev('pointermove', x + (dx * i) / 10, y + (back * i) / 10, t + i * 16)
  window.__go = (speed, hook) => {
    const t = performance.now() + 300, n = 8, len = 140
    ev('pointermove', x + dx, y + back, t)
    for (let i = 1; i <= n && document.querySelector('.es-touch.mine'); i++) {
      const u = i / n
      ev('pointermove', x + dx * (1 - (len * u) / back) + hook * Math.max(0, u - 0.5) * 2, y + back - len * u, t + ((len * u) / speed) * 1000)
    }
    ev('pointerup', x + dx * (1 - len / back) + hook, y + back - len, t + (len / speed) * 1000)
  }
}"""
# Whoever's turn it is throws at once; the host doesn't wait for anything.
HURRY = """setInterval(() => {
  const v = window.__sg.snapshot()?.view, m = v?.match
  if (!m || m.stage === 'over') return
  if (m.stage !== 'aim') return v.me === v.hostId && window.__sg.send({ type: 'skip' })
  if (m.seats[m.turn.seat].id === v.me) window.__sg.send({ type: 'throw', n: m.turn.n, seen: 0, shot: { a: Math.random() * 200 - 100, p: 1900 + Math.random() * 300, w: 0 } })
}, 200)"""


def modest(pg):
    """Big windows are too much for a computer without a graphics card."""
    if pg.viewport_size["width"] > 700:
        pg.evaluate("history.replaceState(history.state, '', location.pathname + (location.search ? location.search + '&' : '?') + 'gfx=low' + location.hash); Object.defineProperty(window, 'devicePixelRatio', { value: 1 })")


def idle(pg):
    pg.wait_for_function("window.__es && !window.__es.busy()", timeout=40_000)


def next_end(pg):
    """Goes on by itself after a while; on a slow machine that may be before the click."""
    try:
        pg.get_by_role("button", name="Next end").click(timeout=3000)
    except Exception:
        pg.wait_for_function("window.__sg.snapshot().view.match.end > 1", timeout=10_000)


def teams():
    with Table("Eisstock", ["Niclas", "Mara"]) as t:
        host, mara = t.phones
        t.shot(host, "02-lobby", full=True)
        host.get_by_role("radio", name="3", exact=True).last.click()
        host.get_by_role("radio", name="45 s").click()
        mara.get_by_role("button", name="Join Blue").click()
        t.until(host, "v.teams[v.players[1].id] === 0")
        mara.get_by_role("button", name="Join Red").click()
        t.until(host, "v.teams[v.players[1].id] === 1 && v.settings.ends === 3 && v.settings.clock === 45")
        t.shot(mara, "03-lobby-guest", full=True)
        for pg in t.phones:
            modest(pg)
        host.get_by_role("button", name="Onto the ice").click()

        def up():
            """Phone whose turn it is, and the other one, both at rest."""
            for pg in t.phones[:2]:
                t.until(pg, AIM, timeout=40_000)
                idle(pg)
            v = t.view(host)
            who = v["match"]["seats"][v["match"]["turn"]["seat"]]["id"]
            return (host, mara) if who == v["me"] else (mara, host)

        def same(n):
            for pg in t.phones[:2]:
                t.until(pg, f"v.match.slide?.n === {n}", timeout=20_000)
                pg.wait_for_function("window.__es && !window.__es.busy()", timeout=40_000)
            a, b = [sorted((x["key"], round(x["x"], 3), round(x["y"], 3)) for x in pg.evaluate("window.__es.lay()") if "gone" not in x and not x["key"].startswith("up")) for pg in (host, mara)]
            assert a == b, (a, b)

        def throw(me, back, dx, speed=1150, hook=0):
            n = t.view(me)["match"]["turn"]["n"]
            me.evaluate(FINGER, {"back": back, "dx": dx})
            me.evaluate(f"window.__go({speed}, {hook})")
            return n

        # The first throw, slowly: everybody looks.
        me, other = up()
        t.shot(me, "10-my-turn")
        t.shot(other, "10-their-turn")
        me.evaluate(FINGER, {"back": 118, "dx": 4})
        me.wait_for_timeout(900)
        t.shot(me, "11-aim")
        t.shot(other, "11-their-aim")
        W, H = other.viewport_size["width"], other.viewport_size["height"]
        other.mouse.click(W / 2, H * 0.6)
        t.until(me, "v.match.turn.sweeps.length === 1")
        other.wait_for_timeout(350)
        t.shot(other, "12-sweeping")
        expect(other.get_by_text("Swept")).to_be_visible()
        other.get_by_role("button", name="Geh weida!").click()
        t.until(me, "v.shouts.length === 1")
        me.wait_for_timeout(800)
        t.shot(me, "12-swept")
        n = t.view(me)["match"]["turn"]["n"]
        me.evaluate("window.__go(1200, 0)")
        expect(me.get_by_text("There it goes")).to_be_visible()
        me.wait_for_timeout(1500)
        t.shot(me, "13-slide")
        me.locator(".es-toast").wait_for(timeout=20_000)
        t.shot(me, "14-how-far")
        same(n)
        assert len(t.view(me)["match"]["slide"]["sweeps"]) == 1

        # With a hook, and the other phone reloads while it slides.
        me, other = up()
        n = throw(me, 120, -6, 1300, 60)
        t.until(other, f"v.match.slide?.n === {n}")
        assert t.view(me)["match"]["slide"]["shot"]["w"] > 300
        other.reload()
        t.until(other, "v.match", timeout=60_000)
        same(n)

        # A flick that is none.
        me, other = up()
        me.evaluate(FINGER, {"back": 100, "dx": 0})
        me.evaluate("window.__go(120, 0)")
        expect(me.get_by_text("Too slow")).to_be_visible()
        # By keyboard.
        n = t.view(me)["match"]["turn"]["n"]
        for _ in range(3):
            me.keyboard.press("ArrowLeft")
        me.keyboard.down(" ")
        me.wait_for_timeout(500)
        t.shot(me, "15-keys")
        me.keyboard.up(" ")
        same(n)
        assert t.view(me)["match"]["slide"]["shot"]["a"] == -36

        late = t.join("Lena")
        expect(late.get_by_text("You’re in from the next end")).to_be_visible(timeout=20_000)
        t.shot(late, "16-late")

        me, other = up()
        n = throw(me, 150, 3, 2400)
        same(n)
        me, _ = up()
        t.shot(me, "17-later")
        for pg in (host, mara):
            pg.evaluate(HURRY.replace("if (m.stage !== 'aim') return v.me === v.hostId && window.__sg.send({ type: 'skip' })", "if (m.stage === 'slide' && v.me === v.hostId) return window.__sg.send({ type: 'skip' }); if (m.stage !== 'aim') return"))
        t.until(host, "v.match.stage === 'count'", timeout=40_000)
        idle(host)
        host.wait_for_timeout(1500)
        t.shot(host, "20-count")
        t.shot(mara, "20-count-guest")
        next_end(host)
        t.until(late, "v.match.end === 2 && v.match.seats.some((s) => s.id === v.me)")
        print("cost", host.evaluate("window.__es.cost()"), "fps", host.evaluate("window.__es.fps()"))
        for pg in t.phones:
            pg.evaluate(HURRY)
        t.until(host, "v.match.stage === 'over'", timeout=90_000)
        expect(host.get_by_role("button", name="Another game")).to_be_enabled(timeout=60_000)
        host.wait_for_timeout(600)
        t.shot(host, "30-over")
        t.shot(host, "30-over-all", full=True)
        t.shot(mara, "30-over-guest")
        host.get_by_role("button", name="Back to the lobby").click()
        expect(late.locator(".room-code")).to_be_visible()


def alone():
    with Table("Eisstock", ["Niclas"]) as t:
        host = t.host
        host.get_by_role("radio", name=os.environ.get("RINK", "Bergsee")).click()
        host.get_by_role("radio", name="Everybody for themselves").click()
        host.get_by_role("radio", name="3", exact=True).first.click()
        host.get_by_role("radio", name="45 s").click()
        t.until(host, "v.settings.bots === 3 && v.settings.mode === 'each'")
        t.shot(host, "04-lobby-alone", full=True)
        modest(host)
        host.get_by_role("button", name="Onto the ice").click()
        t.until(host, AIM)
        shots = 0
        for _ in range(400):
            m = t.view(host)["match"]
            if m["stage"] == "count":
                break
            if m["stage"] == "aim" and m["seats"][m["turn"]["seat"]]["id"] and not host.evaluate("window.__es.busy()"):
                host.wait_for_timeout(500)
                host.evaluate(FINGER, {"back": 118, "dx": 2})
                host.wait_for_timeout(600)
                t.shot(host, f"40-alone-{shots}")
                host.evaluate("window.__go(1150, 0)")
                shots += 1
            host.wait_for_timeout(250)
        assert shots == 2, shots
        idle(host)
        host.wait_for_timeout(1500)
        t.shot(host, "41-alone-count")
        next_end(host)
        host.get_by_role("button", name="End game").click()
        t.shot(host, "42-end-it")
        host.get_by_role("button", name="Back to the lobby").click()
        expect(host.locator(".room-code")).to_be_visible()


if PART != "alone":
    teams()
if PART != "teams":
    alone()
