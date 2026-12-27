"""Maibaumdiebe: Mara and Jonas in different villages. Mara walks by hand, then the bots' brains take
over for both, both phones reload in the middle of the night, and nobody may learn more than their side knows.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (two separate browsers), MAP=bachhausen, TOGETHER=1
(both in one village).

  uv run --with playwright python e2e/maibaum.py
"""
import os

import party
from party import Table
from playwright.sync_api import TimeoutError

MB = "window.__mb.runtime"
MAP = os.environ.get("MAP", "hinterdupfing")
TOGETHER = os.environ.get("TOGETHER") == "1"
SIZE = 3

party.QUERY += ("&" if party.QUERY else "?") + ("gfx=low" if os.environ.get("LOW") else "")
with Table("Maibaumdiebe", ["Mara", "Jonas"]) as t:
    a, b = t.phones

    def night(n: int):
        for pg in (a, b):
            t.until(pg, f"v.match?.phase === 'night' && v.match.night === {n}")
            pg.wait_for_function(f"window.__mb && {MB}.world", timeout=30_000)
        a.wait_for_timeout(700)
        t.shot(a, f"0{3 + 4 * n}-intro-mara")
        t.shot(b, f"0{3 + 4 * n}-intro-jonas")
        for pg in (a, b):
            pg.wait_for_function(f"{MB}.ms > 300", timeout=20_000)

    def secrets():
        """What each phone holds must be about its own side."""
        for pg in (a, b):
            side, own = pg.evaluate(f"[{MB}.world.side, {MB}.side]")
            assert side == own
        va, vb = t.view(a), t.view(b)
        assert "secret" not in vb and (TOGETHER or va["key"] != vb["key"])

    a.locator(".mb-team").nth(0).click()
    b.locator(".mb-team").nth(0 if TOGETHER else 1).click()
    t.until(a, "Object.keys(v.villages).length === 2")
    a.locator(".mb-maps button", has_text=MAP[1:]).click()
    t.until(b, f"v.settings.map === '{MAP}'")
    t.shot(a, "02-lobby", full=True)
    a.get_by_role("button", name="Into the night").click()
    night(0)
    secrets()

    # By hand: sneaking is quiet, running is not.
    x = a.evaluate(f"[{MB}.body.x, {MB}.body.y]")
    home = a.evaluate(f"{MB}.village.def.home")
    right, down = ("d" if x[0] < home["x"] else "a"), ("s" if x[1] < home["y"] else "w")
    a.keyboard.down("Shift")
    a.keyboard.down(right)
    a.wait_for_timeout(700)
    v = a.evaluate(f"Math.hypot({MB}.body.vx, {MB}.body.vy)")
    a.keyboard.up("Shift")
    a.keyboard.down(down)
    a.wait_for_timeout(700)
    fast = a.evaluate(f"Math.hypot({MB}.body.vx, {MB}.body.vy)")
    a.keyboard.up(right)
    a.keyboard.up(down)
    y = a.evaluate(f"[{MB}.body.x, {MB}.body.y]")
    assert abs(x[0] - y[0]) + abs(x[1] - y[1]) > 1, (x, y)
    assert v < 2 < fast + 0.5, (v, fast)
    t.shot(a, "04-out-mara")
    t.shot(b, "04-out-jonas")

    for pg in (a, b):
        pg.evaluate(f"{MB}.autopilot = true")
    moment = f"({MB}.world.pole.up && {MB}.world.mates.filter(m => m.doing === 'hold').length > 1) || ({MB}.world.side === 1 && {MB}.world.foes.length > 0)"
    try:
        a.wait_for_function(moment, timeout=60_000, polling=100)
    except TimeoutError:
        print("nobody lifted it in a minute")
    a.wait_for_timeout(1200)
    t.shot(a, "05-later-mara")
    t.shot(b, "05-later-jonas")
    secrets()

    if t.view(a)["match"]["phase"] == "night":
        for pg, who in ((b, "guest"), (a, "host")):
            before = pg.evaluate(f"{MB}.world.t")
            pg.reload()
            pg.wait_for_function(f"window.__mb && {MB}.world?.t >= {before - 1500}", timeout=45_000)
            print(who, "is back at", pg.evaluate(f"Math.round({MB}.world.t / 1000)"), "s")
        b.wait_for_function("window.__sg.snapshot().status === 'connected'", timeout=45_000)
        a.wait_for_timeout(1500)
        ta, tb = (pg.evaluate(f"[{MB}.world.crates, {MB}.world.t]") for pg in (a, b))
        assert ta[0] == tb[0] and abs(ta[1] - tb[1]) < 2000, (ta, tb)
        secrets()
        t.shot(a, "06-back-mara")
        t.shot(b, "06-back-jonas")
        a.get_by_role("button", name="Menu").click()
        t.shot(a, "06-sheet")
        a.get_by_role("button", name="End the night now").click()
        a.get_by_role("button", name="Yes, end this night").click()
    for pg in (a, b):
        t.until(pg, "v.match.phase === 'dawn'")
    ra, rb = (t.view(pg)["match"]["results"] for pg in (a, b))
    assert ra == rb and ra[0] and not ra[1], (ra, rb)
    a.wait_for_timeout(1800)
    t.shot(a, "06-dawn", full=True)
    a.get_by_role("button", name="steals").click()

    night(1)
    secrets()
    for pg in (a, b):
        pg.evaluate(f"{MB}.autopilot = true")
    # Which village began is up to the dice: wait until tonight's thief is under the pole, and look at that for a while.
    # (With TOGETHER both may be keeping watch: then wait for a thief in the light.)
    thief = next((pg for pg in (a, b) if pg.evaluate(f"{MB}.side") == 0), None)
    try:
        carrying = f"{MB}.me?.doing === 'hold' && {MB}.world.mates.filter(m => m.doing === 'hold').length > 1"
        (thief or a).wait_for_function(carrying if thief else f"{MB}.world.foes.length > 0", timeout=80_000, polling=100)
    except TimeoutError:
        print("nobody got to carry")
    for i in range(4):
        a.wait_for_timeout(1500)
        if t.view(a)["match"]["phase"] != "night":
            break
        t.shot(a, f"08-{i}-mara")
        t.shot(b, f"08-{i}-jonas")
    if t.view(a)["match"]["phase"] == "night":
        a.evaluate("window.__sg.send({ type: 'skip' })")
    for pg in (a, b):
        t.until(pg, "v.match.phase === 'final'")
    a.wait_for_timeout(3200)
    t.shot(a, "09-final", full=True)
    t.shot(b, "09-final-jonas", full=True)
    a.get_by_role("button", name="Another village").click()
    t.until(b, "v.match === null")
