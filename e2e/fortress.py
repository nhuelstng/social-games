"""Bavaria Fortress: two in one castle. Mara plays by touch: builds a woodcutter, draws a wall,
recruits, sends soldiers up, trades and changes the taxes; Jonas sees the same castle. Then a
steward plays for both, the first wave comes, and both phones have to work out the same siege,
also after a reload of either.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (two separate browsers).

  uv run --with playwright python e2e/fortress.py
"""
import party
from party import Table
from playwright.sync_api import expect

RT = "window.__ft.runtime"


def world(pg):
    return pg.evaluate(f"""({{ t: {RT}.sim.s.t, sum: {RT}.sim.sum(), syncs: {RT}.syncs, houses: {RT}.sim.s.houses.length,
        folk: {RT}.sim.folk(0), wave: {RT}.sim.s.wave.n, foes: {RT}.sim.s.units.filter(u => u.own === 1).length }})""")


def begun(pg):
    pg.wait_for_function(f"window.__ft && {RT}.sim && {RT}.sim.s.t > 0 && !document.querySelector('.bv-wait')", timeout=60_000)


def tap_on(pg, js):
    """Tap a point of the land; `js` gives [x, height, y] from the simulation `sim` and its state `s`."""
    x, y = pg.evaluate(f"""(() => {{ const {{ scene, runtime }} = window.__ft, sim = runtime.sim, s = sim.s, home = sim.keep(0)
        return [...scene.project(...({js}))] }})()""")
    pg.touchscreen.tap(x, y)


def same(a, b):
    """Both phones agree: note the checksum of one at a tick and compare at the same tick."""
    for pg in (a, b):
        pg.evaluate(f"""(() => {{ window.__sums = {{}}
            const kind = Object.getPrototypeOf({RT}.sim), {{ step }} = kind // a fresh start brings a new sim
            kind.step = function (o) {{ step.call(this, o); window.__sums[this.s.t] = this.sum() }} }})()""")
    for _ in range(90):  # over WebRTC it takes a moment to notice that the other one was gone
        a.wait_for_timeout(500)
        x, y = (pg.evaluate("window.__sums") for pg in (a, b))
        both = x.keys() & y.keys()
        if len(both) > 15:
            break
    else:
        raise AssertionError(("no common ticks", len(x), len(y), len(both)))
    assert all(x[k] == y[k] for k in both), "the two phones see different sieges"


# Drawing without a graphics card is slow, so the second phone doesn't.
plain = party.QUERY + ("&" if party.QUERY else "?")
party.QUERY = plain + "gfx=low"
with Table("Bavaria Fortress", ["Mara"]) as t:
    party.QUERY = plain + "gfx=off"
    t.join("Jonas")
    a, b = t.phones
    t.until(a, "v.players.filter(p => p.connected).length === 2")
    t.shot(a, "02-lobby")
    a.get_by_role("button", name="To the castle").click()
    for pg in (a, b):
        begun(pg)
    t.shot(a, "03-start")

    # A woodcutter, wherever the ghost fits.
    a.get_by_role("button", name="Build", exact=True).click()
    t.shot(a, "04-build")
    a.get_by_role("button", name="Woodcutter").click()
    here = a.get_by_role("button", name="Build here")
    for x, y in ((195, 330), (90, 300), (300, 300), (80, 470), (310, 470), (195, 520)):
        a.wait_for_timeout(300)
        if here.is_enabled():
            break
        a.touchscreen.tap(x, y)
    t.shot(a, "05-place")
    here.click()
    b.wait_for_function(f"{RT}.sim.count(0, 'woodcutter') === 1", timeout=8000)

    # The menu stays open for more. A quarry finds its rock by itself.
    a.get_by_role("button", name="Quarry").click()
    expect(here).to_be_enabled()
    a.wait_for_timeout(300)
    t.shot(a, "06-quarry")
    here.click()
    b.wait_for_function(f"{RT}.sim.count(0, 'quarry') === 1", timeout=8000)

    # A wall: beginning, end, and the end again.
    a.get_by_role("button", name="Keep", exact=True).click()
    a.get_by_role("tab", name="Castle").click()
    a.get_by_role("button", name="Stone wall").click()
    a.wait_for_timeout(300)
    for i, x in enumerate(("home.x - 2.5", "home.x + 3.5", "home.x + 3.5")):
        tap_on(a, f"[{x}, 0, home.y + 9.5]")
        a.wait_for_timeout(500)
        if i == 1:
            t.shot(a, "07-wall")
    b.wait_for_function(f"{RT}.sim.count(0, 'wall') === 7", timeout=8000)
    a.get_by_role("button", name="Done").click()

    # Archers pick up their bows, and the taxes go up.
    a.get_by_role("button", name="All soldiers").click()
    expect(a.locator(".bv-kinds b")).to_have_text(["2", "2"])
    a.get_by_role("button", name="Mood").click()
    a.get_by_role("radio", name="Low").click()
    b.wait_for_function(f"{RT}.sim.s.lords[0].tax === 2", timeout=8000)
    t.shot(a, "08-household")
    b.get_by_role("button", name="gold", exact=False).first.click()
    expect(b.get_by_text("Build a market to buy and sell.")).to_be_visible()
    b.get_by_role("button", name="Close").click()
    a.get_by_role("button", name="Mood").click()

    for pg in (a, b):
        pg.evaluate("window.__ft.auto = true")
    same(a, b)
    a.wait_for_function(f"{RT}.sim.s.houses.length >= 18", timeout=60_000)
    # No waiting: the first wave comes now.
    b.get_by_role("button", name="Now").click()
    b.wait_for_function(f"{RT}.sim.s.wave.n === 1 && {RT}.sim.s.units.some(u => u.own === 1)", timeout=20_000)
    before = world(a)
    print("before the reloads:", before)

    for pg, who in ((b, "guest"), (a, "host")):
        pg.reload()
        begun(pg)
        pg.wait_for_function(f"{RT}.sim.s.t >= {before['t'] - 20}", timeout=45_000)
        print(who, "is back:", world(pg))
    b.wait_for_function(f"window.__sg.snapshot().status === 'connected' && !{RT}.waiting", timeout=60_000)
    same(a, b)
    t.shot(a, "09-later")

    a.get_by_role("button", name="Menu").click()
    t.shot(a, "10-sheet")
    a.get_by_role("button", name="Call it off").click()
    a.get_by_role("button", name="Sure?").click()
    for pg in (a, b):
        t.until(pg, "v.run.phase === 'over'")
    oa, ob = (t.view(pg)["run"]["outcome"] for pg in (a, b))
    assert oa == ob and oa["how"] == "stopped" and len(oa["tally"]) == 2, (oa, ob)
    a.wait_for_timeout(1500)
    t.shot(a, "11-over", full=True)
    a.get_by_role("button", name="Change the rules").click()
    t.until(b, "v.run === null")
