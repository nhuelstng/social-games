"""Kuchlchaos over the real UI: three cooks shout at each other through this script.

One shift is played by hand (every kind of control the panels happen to have), one
phone reloads in the middle of it, then every kind of happening is put on the host's
table once and dealt with. With WEBRTC=1 the happenings are skipped (they need the
host to reload, and finding each other again takes a while there).
  SHOTS=<dir> W= H= WEBRTC=1, see party.py
  KITCHEN=de|bar  what the whole kitchen shouts in, to see its orders and names in the pictures
"""
import os
import time

from party import WEBRTC, Table
from playwright.sync_api import expect

NAMES = ["Niclas", "Mara", "Jonas"]


def use(pg, key, want):
    """Do what the slip says, the way a finger would."""
    plate = pg.locator(f'.kc-plate[data-key="{key}"]')
    kind = plate.get_attribute("class").split("is-")[1].split()[0]
    mouse = pg.mouse

    def middle(loc):
        b = loc.bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, b

    if kind in ("button", "switch"):
        plate.get_by_role("button" if kind == "button" else "switch").click()
    elif kind == "tap":
        b = plate.get_by_role("button")
        for _ in range(plate.locator(".pips i").count()):
            b.click(delay=5)
    elif kind == "hold":
        x, y, _ = middle(plate.get_by_role("button"))
        mouse.move(x, y), mouse.down(), pg.wait_for_timeout(1350), mouse.up()
    elif kind in ("swipe", "pull"):
        x, y, b = middle(plate.locator(".tool"))
        way = plate.locator(".way").bounding_box()
        mouse.move(x, y), mouse.down()
        mouse.move(x, y + way["height"], steps=6) if kind == "pull" else mouse.move(x + way["width"], y, steps=6)
        mouse.up()
    elif kind == "slider":
        x, y, _ = middle(plate.locator(".knob"))
        n = plate.locator(".scale span").count()
        t = plate.locator(".track").bounding_box()
        mouse.move(x, y), mouse.down(), mouse.move(t["x"] + t["width"] * want / (n - 1), y, steps=5), mouse.up()
    elif kind == "dial":
        words = plate.locator(".list span")
        if words.count():
            words.nth(want).click()
        else:
            plate.get_by_role("slider").focus()
            now = int(plate.get_by_role("slider").get_attribute("aria-valuenow"))
            for _ in range(abs(want - now)):
                pg.keyboard.press("ArrowRight" if want > now else "ArrowLeft")
            pg.wait_for_timeout(400)
    return kind


def serve(t, seen):
    """One order: read it on one phone, find the thing on another."""
    orders = [(p, t.view(p)["run"]) for p in t.phones]
    due = [(r["seat"]["order"], p) for p, r in orders if r["phase"] == "shift" and r["seat"] and r["seat"]["order"] and not r["frozen"]]
    if not due:
        return False
    order, reader = min(due, key=lambda x: x[0]["until"])
    for p in t.phones:
        if p.locator(f'.kc-plate[data-key="{order["key"]}"]').count():
            kind = use(p, order["key"], order["want"])
            seen.add(kind)
            try:
                t.until(reader, f"v.run.seat?.order?.id !== {order['id']}", timeout=4000)
            except Exception:
                print("not done:", kind, order, t.view(p)["run"]["seat"])
                raise
            return True
    return False


def everybody_ready(t):
    for p in t.phones:
        p.get_by_role("button", name="Ready").click()
    expect(t.host.locator(".kc-count")).to_be_visible(timeout=5000)


def happen(t, kind):
    """Plan a happening for after the next order: change what the host has saved, and reload it."""
    t.host.evaluate(
        """([code, kind]) => {
          const save = JSON.parse(sessionStorage.getItem('sg:host:' + code))
          const r = save.state.run
          r.plan = [{ at: 2, kind }]; r.event = null; r.done = 1; r.goal = 40; r.mood = 45
          sessionStorage.setItem('sg:host:' + code, JSON.stringify(save))
        }""",
        [t.code, kind],
    )
    t.host.reload()
    t.until(t.host, "v.players.every((p) => p.connected)")
    t.host.wait_for_timeout(700)  # the panel has to stand still before a mouse can drag anything
    while t.view(t.host)["run"]["done"] < 2:
        serve(t, set())
    for p in t.phones:
        t.until(p, f"v.run.event?.kind === '{kind}'")


def rub(pg, selector, ms):
    """Rub up and down over it until it is gone (that phone has finished) or the time is up."""
    if not pg.locator(selector).count():
        return
    b = pg.locator(selector).bounding_box()
    pg.mouse.move(b["x"] + 10, b["y"] + 10)
    pg.mouse.down()
    end, i = time.time() + ms / 1000, 0
    while time.time() < end and pg.locator(selector).count():
        i += 1
        y = b["y"] + 12 + (i * 47) % (b["height"] - 24)
        pg.mouse.move(b["x"] + (b["width"] - 12 if i % 2 else 12), y, steps=4)
    pg.mouse.up()


with Table("Kuchlchaos", NAMES) as t:
    mara, jonas = t.phones[1:]
    t.shot(t.host, "02-lobby", full=True)
    t.shot(mara, "03-lobby-guest")
    # The first run of the evening is a gentle one, the machine that plays it is slow.
    t.host.get_by_role("radio", name="Sunday lunch").click()
    if speech := os.environ.get("KITCHEN"):
        t.host.evaluate("(speech) => window.__sg.send({ type: 'settings', settings: { speech } })", speech)
        t.until(mara, f"v.settings.speech === '{speech}'")
    t.host.get_by_role("button", name="Open the kitchen").click()
    t.until(mara, "v.run?.phase === 'break'")
    t.shot(mara, "04-first-break")
    everybody_ready(t)
    t.shot(jonas, "05-countdown")
    t.until(t.host, "v.run.phase === 'shift'")

    seen = set()
    served = 0
    while t.view(t.host)["run"]["phase"] == "shift" and served < 60:
        served += serve(t, seen)
        if served == 2:
            t.shot(mara, "06-shift")
            t.shot(t.host, "06-shift-host")
        if served == 4:
            # A reload in the middle of it: the same panel, every setting where it was.
            before = {c["id"]: c["key"] for c in t.view(jonas)["run"]["seat"]["panel"]}
            jonas.reload()
            t.until(jonas, "v.run?.seat")
            assert {c["id"]: c["key"] for c in t.view(jonas)["run"]["seat"]["panel"]} == before
            t.until(t.host, "v.players.every((p) => p.connected)")
            served += 1
    v = t.view(t.host)["run"]
    assert v["phase"] == "break" and v["shift"] == 2, v
    print("shift 1 done with", sorted(seen))
    t.until(mara, "v.run.phase === 'break'")
    t.shot(mara, "07-break")
    everybody_ready(t)
    t.until(t.host, "v.run.phase === 'shift'")

    # Something nobody asked for.
    wanted = [t.view(p)["run"]["seat"]["order"]["key"] for p in t.phones]
    for p in t.phones:
        idle = [c for c in t.view(p)["run"]["seat"]["panel"] if c["key"] not in wanted]
        if idle:
            use(p, idle[0]["key"], 0 if idle[0]["v"] else 1)
            expect(p.locator(".kc-verdict.no")).to_be_visible(timeout=2000)
            t.shot(p, "08-nobody-asked")
            break
    # One slip runs out.
    t.until(mara, "v.run.seat.slip?.end === 'late' || v.run.phase !== 'shift'", timeout=45_000)
    mara.wait_for_timeout(260)
    t.shot(mara, "09-too-late")

    if not WEBRTC:
        happen(t, "prosit")
        t.host.wait_for_timeout(400)
        t.shot(mara, "10-prosit")
        for p in t.phones[1:]:
            b = p.locator(".kc-lift").bounding_box()
            p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
            p.mouse.down()
        mara.wait_for_timeout(250)
        t.shot(mara, "11-prosit-up")
        t.host.locator(".kc-lift").focus()
        t.host.keyboard.down("Space")
        t.until(mara, "v.run.echo?.kind === 'prosit' && v.run.echo.ok")
        t.host.keyboard.up("Space")
        for p in t.phones[1:]:
            p.mouse.up()
        t.shot(mara, "12-prosit-done")

        happen(t, "band")
        t.shot(jonas, "13-band-coming")
        mara.wait_for_timeout(4200)
        jonas.mouse.click(120, 420)
        t.until(mara, "v.run.event?.who.length === 1")
        t.shot(mara, "14-band")
        t.until(mara, "v.run.echo?.kind === 'band' && !v.run.echo.ok")

        happen(t, "steam")
        mara.wait_for_timeout(300)
        t.shot(mara, "15-steam")
        rub(mara, ".kc-fog", 700)
        t.shot(mara, "16-steam-half")
        for p in t.phones:
            rub(p, ".kc-fog", 9000)
        t.until(mara, "v.run.echo?.kind === 'steam'")
        assert t.view(mara)["run"]["echo"]["ok"]

        happen(t, "shake")
        rub(mara, ".kc-churn", 900)
        t.shot(mara, "17-churn")
        t.host.locator(".kc-churn").focus()
        for _ in range(21):
            t.host.keyboard.press("Space")
        for p in t.phones[1:]:
            rub(p, '.kc-churn:has(.who:text-matches("^\\\\d"))', 6000)  # until it no longer says a percentage
        t.until(mara, "v.run.echo?.kind === 'shake'")
        assert t.view(mara)["run"]["echo"]["ok"]

        happen(t, "inspector")
        told = next(p for p in t.phones if t.view(p)["run"]["event"]["want"] is not None)
        other = next(p for p in t.phones if p is not told)
        other.wait_for_timeout(300)
        t.shot(told, "18-inspector-told")
        t.shot(other, "19-inspector")
        want = t.view(told)["run"]["event"]["want"]
        for p in t.phones:
            p.locator(".options button").nth(want).click()
        t.until(mara, "v.run.echo?.kind === 'inspector' && v.run.echo.ok")

        panel = [c["id"] for c in t.view(mara)["run"]["seat"]["panel"]]
        happen(t, "swap")
        mara.wait_for_timeout(600)
        t.shot(mara, "20-swap")
        assert [c["id"] for c in t.view(mara)["run"]["seat"]["panel"]] != panel
        t.until(mara, "!v.run.event")

        happen(t, "whisper")
        assert serve(t, seen)
        t.shot(mara, "21-whisper")

    late = t.join("Lea")
    t.until(late, "v.run && !v.run.seat")
    expect(late.get_by_text("The kitchen is full")).to_be_visible()
    t.shot(late, "22-watching")
    t.host.get_by_role("button", name="Close the kitchen").click()
    t.shot(t.host, "23-close-sheet")
    t.host.get_by_role("button", name="Close and see the report").click()
    t.until(mara, "v.run.phase === 'report'")
    expect(mara.locator(".kc-awards li")).to_have_count(3)
    mara.wait_for_timeout(1300)
    t.shot(mara, "24-report", full=True)
    t.shot(t.host, "25-report-host")
    t.host.get_by_role("button", name="Open again").click()
    t.until(late, "v.run.phase === 'break' && v.run.seat")
    t.host.wait_for_timeout(200)
    t.host.evaluate("window.__sg.send({ type: 'lobby' })")
    expect(t.host.locator(".room-code")).to_be_visible()
    print("controls used:", sorted(seen))
