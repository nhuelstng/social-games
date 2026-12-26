"""Ozapft: two waiters in the Dackl-Zelt. Mara pours a beer by hand, then everybody works on
their own while both phones have to see the same tent, also after a reload of either.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (two separate browsers).

  uv run --with playwright python e2e/wiesn.py
"""
import party
from party import Table

WZ = "window.__wz.runtime"


def world(pg):
    return pg.evaluate(f"({{ sales: {WZ}.world.sales, tips: {WZ}.world.tips, crew: {WZ}.world.waiters.map(w => w.slot), left: {WZ}.left }})")


def walk(pg, x, y):
    """With the arrow keys, until the spot is reached."""
    down = set()
    for _ in range(120):
        me = pg.evaluate(f"({{ x: {WZ}.body.x, y: {WZ}.body.y }})")
        dx, dy = x - me["x"], y - me["y"]
        want = {k for k, on in (("ArrowRight", dx > 0.2), ("ArrowLeft", dx < -0.2), ("ArrowDown", dy > 0.2), ("ArrowUp", dy < -0.2)) if on}
        for k in down - want:
            pg.keyboard.up(k)
        for k in want - down:
            pg.keyboard.down(k)
        down = want
        if not want:
            return
        pg.wait_for_timeout(40)
    raise AssertionError(f"never got to {x}, {y}, stuck at {me}")


# Drawing without a graphics card is slow, so only for screenshots, and then only one of the two.
plain = party.QUERY + ("&" if party.QUERY else "?")
party.QUERY = plain + ("gfx=low" if party.SHOTS else "gfx=off")
with Table("Ozapft", ["Mara"]) as t:
    party.QUERY = plain + "gfx=off"
    t.join("Jonas")
    a, b = t.phones
    a.evaluate("window.__sg.send({ type: 'settings', settings: { helpers: 1, minutes: 3 } })")
    t.until(b, "v.settings.helpers === 1")
    t.shot(a, "02-lobby")
    a.get_by_role("button", name="Open the tent").click()
    for pg in (a, b):
        pg.wait_for_function(f"window.__wz && {WZ}.world && {WZ}.ms > 200", timeout=40_000)
    t.shot(a, "03-open")

    walk(a, 3, 2.6)
    a.keyboard.down("Space")
    b.wait_for_function(f"{WZ}.world.waiters.find(w => w.slot === 0).load.beer >= 2", timeout=15_000)
    a.keyboard.up("Space")
    t.shot(a, "04-beer")

    for pg in (a, b):
        pg.evaluate(f"{WZ}.autopilot = true")
    a.wait_for_function(f"{WZ}.world.sales > 0", timeout=60_000)
    b.wait_for_function(f"{WZ}.world.sales > 0", timeout=5_000)
    before = world(a)
    assert before["crew"] == [0, 1, 2], before

    for pg, who in ((b, "guest"), (a, "host")):
        pg.reload()
        pg.wait_for_function(f"window.__wz && {WZ}.world?.sales >= {before['sales']}", timeout=45_000)
        print(who, "is back:", world(pg))
    b.wait_for_function("window.__sg.snapshot().status === 'connected'", timeout=45_000)
    a.evaluate(f"{WZ}.autopilot = true")
    a.wait_for_timeout(2500)
    x, y = world(a), world(b)
    assert abs(x["left"] - y["left"]) < 1500, (x, y)
    t.shot(a, "05-later")

    a.get_by_role("button", name="Menu").click()
    t.shot(a, "06-sheet")
    a.get_by_role("button", name="Close the tent and count").click()
    for pg in (a, b):
        t.until(pg, "v.run.phase === 'report'")
    ra, rb = (t.view(pg)["run"]["report"] for pg in (a, b))
    assert ra == rb and ra["sales"] >= before["sales"], (ra, rb)
    a.wait_for_timeout(1500)
    t.shot(a, "07-report")
    a.get_by_role("button", name="Another tent").click()
    t.until(b, "v.run === null")
