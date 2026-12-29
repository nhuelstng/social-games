"""Rauhnacht: three phones, the computer fills up. Mara walks by hand, then the bots' brains take over, a guest
and the host reload, nobody may learn more than they should, and the night is played to its end.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (separate browsers), LOW=1, PLACE=Eisgrub.

  uv run --with playwright python e2e/rauhnacht.py
"""
import os

import party
from party import Table

RN = "window.__rn.runtime"
party.QUERY += ("&" if party.QUERY else "?") + ("gfx=low" if os.environ.get("LOW") else "")
with Table("Rauhnacht", ["Mara", "Jonas", "Alma"]) as t:
    a, b, c = t.phones
    place = os.environ.get("PLACE", "Finsterau")
    a.get_by_role("radio", name=place).click()
    t.until(b, f"v.settings.map === '{place.split()[-1].lower()}'")
    t.shot(a, "02-lobby", full=True)
    a.get_by_role("button", name="Bar the doors").click()
    for pg in t.phones:
        pg.wait_for_function(f"window.__rn && {RN}.world", timeout=30_000)
    a.wait_for_timeout(600)
    for i, pg in enumerate(t.phones):
        t.shot(pg, f"03-intro-{i}")

    def secrets():
        for pg in (b, c):
            v = t.view(pg)
            assert "secret" not in v and v["round"]["roles"] is None, v
            role, pack = pg.evaluate(f"[{RN}.world.me.role, {RN}.world.pack]")
            assert role == v["role"] and (role == "percht") == bool(pack), (role, pack)
        ws = [pg.evaluate(f"{RN}.world.me.slot") for pg in t.phones]
        assert ws == [0, 1, 2], ws

    secrets()
    for pg in t.phones:
        pg.wait_for_function(f"{RN}.ms > 300", timeout=20_000)
    x = b.evaluate(f"{RN}.body.x")
    b.bring_to_front()
    b.keyboard.down("a")
    b.wait_for_timeout(900)
    b.keyboard.up("a")
    assert b.evaluate(f"{RN}.body.x") < x - 1
    t.shot(b, "04-out")
    for pg in t.phones:
        pg.evaluate(f"{RN}.autopilot = true")
    a.wait_for_timeout(6000)
    for i, pg in enumerate(t.phones):
        t.shot(pg, f"05-later-{i}")
    secrets()
    for pg, who in ((c, "guest"), (a, "host")):
        if t.view(a)["round"]["phase"] != "night":
            break
        before = pg.evaluate(f"{RN}.world.t")
        pg.reload()
        pg.wait_for_function(f"window.__rn && {RN}.world?.t >= {before - 1500}", timeout=45_000)
        print(who, "is back")
        pg.evaluate(f"{RN}.autopilot = true")
    a.wait_for_timeout(1500)
    a.get_by_role("button", name="Menu").click()
    t.shot(a, "06-sheet")
    a.get_by_role("button", name="Back into the night").click()
    for n in range(40):
        if t.view(a)["round"]["phase"] == "over":
            break
        if n in (3, 9, 15):
            for i, pg in enumerate(t.phones):
                t.shot(pg, f"07-{n:02}-{i}")
        a.wait_for_timeout(5000 if n else 1000)
    for pg in t.phones:
        t.until(pg, "v.round?.phase === 'over'", timeout=60_000)
    reports = [t.view(pg)["round"]["report"] for pg in t.phones]
    assert reports[0] == reports[1] == reports[2] and reports[0]["winner"], reports
    print("winner", reports[0]["winner"], "after", reports[0]["secs"], "s")
    a.wait_for_timeout(1500)
    t.shot(a, "09-over", full=True)
    a.get_by_role("button", name="Another place").click()
    t.until(b, "v.round === null")
