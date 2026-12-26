"""Oane geht no: two landlords and one night through the real buttons, with Jonas reloading
in the middle of it. Then a jump to late on Sunday with a fight about to break out, the final, and
the same bar for both (not with WEBRTC=1: the jump needs the host to reload).

Needs the dev server. Env: SG_BASE, SHOTS=<dir>, W/H, WEBRTC=1 (two separate browsers).

  uv run --with playwright python e2e/boazn.py
"""
import time

from party import WEBRTC, Table

LIVE = "v.run.phase === 'night' && v.run.bar.night"


def serve(t, pg):
    """One sensible move with the finger, whatever the evening asks for. Says what it was."""
    if pg.locator(".bz-fight").count():
        pg.locator(".bz-fight button").nth(0).click(timeout=1500)
        return "fight"
    free = pg.locator(".bz-stool.free")
    if free.count():
        free.last.click(timeout=1500)
        return "seat"
    n = t.view(pg)["run"]["bar"]["night"]
    todo = sorted((g for g in n["guests"] if g["seat"] >= 0 and g["want"]), key=lambda g: g["want"]["until"])
    if not todo:
        return None
    g = todo[0]
    pg.locator(f'[data-g="{g["id"]}"]').click(timeout=1500)
    w = g["want"]
    if w["kind"] == "item":
        pg.locator(f'[data-item="{"wasser" if g["pegel"] > 74 else w["item"]}"]').click(timeout=1500)
    else:
        pg.locator(".bz-talk button").nth(1 if w["kind"] == "talk" and w["flip"] else 0).click(timeout=1500)
    return w["kind"]


def evening(t, pages, seconds, shots=()):
    did, end, shots = {}, time.time() + seconds, list(shots)
    begin = time.time()
    while time.time() < end:
        for pg in pages:
            try:
                what = serve(t, pg)
            except Exception as e:  # the guest has just left, or somebody else was faster
                if "Timeout" not in str(e):
                    raise
                what = "late"
            did[what] = did.get(what, 0) + 1
        if shots and time.time() - begin > shots[0][0]:
            t.shot(pages[0], shots.pop(0)[1])
        pages[0].wait_for_timeout(200)
    return did


JUMP = """(code) => {
  const save = JSON.parse(sessionStorage.getItem('sg:host:' + code)), r = save.state.run, t = 88000
  r.day = r.nights
  r.startAt = Date.now() - t
  for (const b of r.bars) {
    const n = b.night, d = t - n.t
    b.gear = ['jukebox', 'tv', 'slot']
    b.stock.schnaps = 5
    n.t = t
    n.queue = []
    n.heat = 60
    n.guests = ['gerda', 'huber', 'kare', 'alois', 'luggi', 'sepp'].map((who, i) => ({
      id: 900 + i, who, seat: i === 2 ? 3 : i === 4 ? 4 : i === 3 ? 2 : i, mood: 70 - i * 9, pegel: 20 + i * 13, tab: 8 + i, want: null, next: t + 3000 + i * 900, asleep: false, song: 0 }))
    n.fight = b.id ? null : { a: 902, b: 904, until: t + 30000 }
  }
  sessionStorage.setItem('sg:host:' + code, JSON.stringify(save))
}"""


with Table("Oane geht no", ["Mara", "Jonas"]) as t:
    a, b = t.phones
    a.get_by_role("radio", name="None").click()
    t.until(b, "v.settings.bots === 0")
    t.shot(a, "02-lobby", full=True)
    a.get_by_role("button", name="Unlock the door").click()
    t.until(b, "v.run?.phase === 'day'")
    t.shot(a, "03-day", full=True)
    a.get_by_role("button", name="One crate of Helles more").click()
    a.get_by_role("tab", name="Board").click()
    a.get_by_role("button", name="Schafkopf night").click()
    t.shot(a, "03-board")
    b.get_by_role("tab", name="Tricks").click()
    b.get_by_role("button", name="Tip off the neighbour").click()
    t.until(a, "v.run.bar.plan.buy.helles === 1 && v.run.bar.plan.lure === 'cards'")
    assert t.view(a)["run"]["occasion"] is None
    for pg in (a, b):
        pg.get_by_role("button", name="Open the door").click()
    for pg in (a, b):
        t.until(pg, LIVE)
    t.shot(a, "04-opening")
    did = evening(t, [a, b], 34, [(9, "05-early"), (30, "06-full")])
    print("moves:", did)
    assert did.get("item", 0) > 4 and did.get("seat", 0) > 4, did
    before = t.view(b)["run"]["bar"]
    b.reload()
    t.until(b, LIVE, timeout=45_000)
    assert t.view(b)["run"]["bar"]["id"] == before["id"]
    evening(t, [a, b], 34, [(26, "07-late")])
    t.until(a, "v.run.bar.night.t >= 60000 || v.run.bar.night.closed", timeout=60_000)
    for pg in (a, b):
        call = pg.get_by_role("button", name="Last orders!")
        if call.count():
            call.click()
    t.until(a, "v.run.bar.night?.closed")
    t.shot(a, "08-closed", full=True)
    t.until(a, "v.run.phase === 'day' && v.run.day === 2", timeout=70_000)
    assert "Somebody had a word with the neighbour." in t.view(a)["run"]["bar"]["last"]["trick"]
    t.shot(a, "09-morning", full=True)
    print("OK, a night and the morning after")

    if not WEBRTC:
        for pg in (a, b):
            pg.get_by_role("button", name="Open the door").click()
        t.until(a, "v.run.phase === 'night'")
        a.wait_for_timeout(3500)
        a.evaluate(JUMP, t.code)
        a.reload()
        t.until(a, "v.run.bar.night.fight", timeout=45_000)
        a.locator(".bz-fight").wait_for()
        a.wait_for_timeout(400)
        t.shot(a, "10-fight")
        a.get_by_role("button", name="Two Obstler").click()
        t.until(a, "!v.run.bar.night.fight && v.run.bar.stock.schnaps === 3")
        a.locator('[data-who="luggi"]').click()
        t.shot(a, "11-late")
        t.until(b, "v.run.bar.night.t > 88000", timeout=45_000)
        for pg in (a, b):
            pg.get_by_role("button", name="Last orders!").click()
        t.until(b, "v.run.phase === 'final'")
        a.wait_for_timeout(600)
        t.shot(a, "12-final", full=True)
        a.get_by_role("button", name="Back to the lobby").click()
        a.get_by_role("radio", name="One bar together").click()
        for name in ("Resi", "Korbi", "Vroni"):
            t.join(name)
        t.until(a, "v.players.length === 5")
        t.shot(a, "13-crew-lobby", full=True)
        a.get_by_role("button", name="Unlock the door").click()
        a.evaluate("window.__sg.send({ type: 'skip' })")
        t.until(b, LIVE)
        assert t.view(a)["run"]["bar"]["id"] == t.view(b)["run"]["bar"]["id"]
        assert t.view(a)["run"]["stools"] == 10
        did = evening(t, [a, b], 22, [(18, "14-crew")])
        print("together:", did)
        assert did.get("seat", 0) > 4, did
