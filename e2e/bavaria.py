"""Age of Bavaria: two villages and one of the computer's. Mara plays by touch: picks people,
sends them to work, builds, raises a villager. Then a mayor plays for both, and both phones have
to work out the same battle, also after a reload of either.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (two separate browsers).

  uv run --with playwright python e2e/bavaria.py
"""
import party
from party import Table
from playwright.sync_api import expect

RT = "window.__bv.runtime"


def world(pg):
    return pg.evaluate(f"""({{ t: {RT}.sim.s.t, sum: {RT}.sim.sum(), syncs: {RT}.syncs,
        pop: {RT}.run.sides.map((_, i) => {RT}.sim.pop(i)), res: {RT}.sim.s.players.map(p => p.res.map(Math.floor)) }})""")


def begun(pg):
    pg.wait_for_function(f"window.__bv && {RT}.sim && {RT}.sim.s.t > 0 && !document.querySelector('.bv-wait')", timeout=60_000)


def tap_on(pg, js, times=1):
    """Tap a point of the land; `js` gives [x, height, y] from `s` (the state) and `me`."""
    x, y = pg.evaluate(f"""(() => {{ const {{ scene, runtime }} = window.__bv, s = runtime.sim.s, land = runtime.sim.land, me = runtime.slot
        return [...scene.project(...({js}))] }})()""")
    for _ in range(times):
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
    assert all(x[k] == y[k] for k in both), "the two phones see different battles"


# Drawing without a graphics card is slow, so the second phone doesn't.
plain = party.QUERY + ("&" if party.QUERY else "?")
party.QUERY = plain + "gfx=low"
with Table("Age of Bavaria", ["Mara"]) as t:
    party.QUERY = plain + "gfx=off"
    t.join("Jonas")
    a, b = t.phones
    a.get_by_role("radio", name="Tyrol").click()
    b.get_by_role("radio", name="Vienna").click()
    a.get_by_role("radio", name="1", exact=True).click()
    t.until(a, "Object.values(v.picks).sort().join() === 'tirol,wien'")
    t.shot(a, "02-lobby")
    a.get_by_role("button", name="To battle").click()
    for pg in (a, b):
        begun(pg)
    t.shot(a, "03-start")

    # Twice on a villager picks all four, a tap on the mushrooms sends them.
    villager = "(() => { const u = s.units.find(u => u.own === me && u.k === 'leit'); return [u.x, 0.4, u.y] })()"
    tap_on(a, villager, 2)
    expect(a.locator(".bv-kinds b")).to_have_text("4")
    food = """(() => { const h = s.buildings.find(b => b.own === me), n = land.nodes.filter(n => n.k === 1)
        .sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y))[0]; return [n.x + 0.5, 0.1, n.y + 0.5] })()"""
    tap_on(a, food)
    a.wait_for_function(f"{RT}.sim.s.units.filter(u => u.own === {RT}.slot && u.o === 'work' && u.cr === 0).length === 4", timeout=8000)
    t.shot(a, "04-work")

    a.get_by_role("button", name="Village square", exact=True).click()
    a.get_by_role("button", name="Villager", exact=True).click()
    expect(a.locator(".bv-queue button")).to_have_count(1)

    # One of them builds a farmhouse where the ghost stands.
    a.evaluate(f"window.__bv.pick([{RT}.sim.s.units.find(u => u.own === {RT}.slot && u.k === 'leit').id])")
    a.get_by_role("button", name="Build", exact=True).click()
    a.get_by_role("button", name="Farmhouse").click()
    here = a.get_by_role("button", name="Build here")
    for x, y in ((195, 300), (120, 260), (270, 260), (110, 430), (280, 430), (60, 340), (330, 340)):
        a.wait_for_timeout(250)
        if here.is_enabled():
            break
        a.touchscreen.tap(x, y)
    t.shot(a, "05-place")
    here.click()
    b.wait_for_function(f"{RT}.sim.s.buildings.some(b => b.own !== {RT}.slot && b.k === 'haus')", timeout=8000)

    for pg in (a, b):
        pg.evaluate("window.__bv.auto = true")
    same(a, b)
    a.wait_for_function(f"{RT}.sim.s.units.filter(u => u.own === {RT}.slot).length >= 7", timeout=60_000)
    before = world(a)
    print("before the reloads:", before)

    for pg, who in ((b, "guest"), (a, "host")):
        pg.reload()
        begun(pg)
        pg.wait_for_function(f"{RT}.sim.s.t >= {before['t'] - 20}", timeout=45_000)
        print(who, "is back:", world(pg))
    b.wait_for_function(f"window.__sg.snapshot().status === 'connected' && !{RT}.waiting", timeout=60_000)
    same(a, b)
    t.shot(a, "06-later")

    a.get_by_role("button", name="Menu").click()
    t.shot(a, "07-sheet")
    a.get_by_role("button", name="End the battle and count points").click()
    a.get_by_role("button", name="Sure?").click()
    for pg in (a, b):
        t.until(pg, "v.run.phase === 'over'")
    oa, ob = (t.view(pg)["run"]["outcome"] for pg in (a, b))
    assert oa == ob and oa["how"] == "stopped" and len(oa["tally"]) == 3, (oa, ob)
    a.wait_for_timeout(1500)
    t.shot(a, "08-over", full=True)
    a.get_by_role("button", name="Change the rules").click()
    t.until(b, "v.run === null")
