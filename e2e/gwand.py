"""Gwand through the UI: a whole duel for two with every kind of move, a reload
in the middle of a round, then an evening of four with a late guest who watches,
and somebody who drops out and is replaced by the Wirt.
For the knobs (SG_BASE, SHOTS, WEBRTC, W, H) see party.py. PART=duel or evening runs only one half.
"""
import os
import random

from party import Table, expect

random.seed(int(os.environ.get("SEED", 5)))
PART = os.environ.get("PART")
PICK = ".gw-ways .gw-strip.pick button"


# A click that does not land is a bug: say so quickly.
TIMEOUT = 20_000 if os.environ.get("WEBRTC") == "1" else 6_000


def table(t, pg):
    return t.view(pg)["table"]


def mine(tb):
    return tb["phase"] == "play" and tb["turn"] == tb["seat"]


def move(t, pg, shots=None, keep=7):
    """One turn the way a thumb would do it. Returns what was played."""
    tb = table(t, pg)
    me, they = tb["sides"][tb["seat"]], tb["sides"][1 - tb["seat"]]
    playable = pg.locator(".gw-hand li:not(.off)")
    n = playable.count()
    enough = tb["round"] < 3 and len(tb["hand"]) <= keep - 3 * tb["round"]
    if n == 0 or enough or they["passed"] and pg.get_by_role("button", name="Pass and win").count():
        pg.locator(".gw-act.pass").click()
        if pg.get_by_role("button", name="Yes, pass").count():
            if shots:
                t.shot(pg, f"{shots}-pass")
            pg.get_by_role("button", name="Yes, pass").click()
        what = "pass"
    else:
        lead = pg.locator(".gw-bar.low .gw-act:not(.pass):not([disabled])")
        if lead.count() and random.random() < 0.15:
            what = "leader"
            lead.click()
        else:
            card = playable.nth(random.randrange(n))
            what = card.get_attribute("data-c")
            card.locator("button").click(position={"x": 8, "y": 40})
        expect(pg.locator(".gw-panel")).to_be_visible()
        if shots:
            pg.wait_for_timeout(200)
            t.shot(pg, f"{shots}-{what}")
        way = pg.locator(PICK).or_(pg.locator(".gw-ways .btn.primary:not([disabled])"))
        way.nth(random.randrange(way.count())).click(position={"x": 8, "y": 12})
    t.until(pg, f"v.table.n > {tb['n']} || v.table.round > {tb['round']}")
    return what


def swaps(t, pg, n=0):
    for _ in range(n):
        pg.locator(".gw-strip.grid button").first.click()
        pg.locator(".gw-swap .btn.secondary").click()
    pg.get_by_role("button", name="Keep these").click()


def duel():
    with Table("Gwand", ["Niclas", "Maximiliane"]) as t:
        host, maxi = t.phones
        for pg in t.phones:
            pg.set_default_timeout(TIMEOUT)
        t.shot(host, "02-lobby", full=True)
        host.get_by_role("radio", name="Oberland").click()
        maxi.get_by_role("radio", name="Kloster").click()
        host.get_by_role("radio", name="no limit").click()
        t.shot(maxi, "03-lobby-guest", full=True)
        maxi.get_by_role("button", name="See the cards").click()
        maxi.wait_for_timeout(300)
        t.shot(maxi, "04-deck")
        maxi.locator(".gw-deck li button").nth(3).click()
        t.shot(maxi, "05-card")
        maxi.locator(".gw-close .btn").click()
        maxi.get_by_role("button", name="Close").click()
        t.until(host, "Object.keys(v.clubs).length === 2")
        host.get_by_role("button", name="Shuffle the cards").click()
        for pg in t.phones:
            t.until(pg, "v.table?.phase === 'swap'")
        host.locator(".gw-strip.grid button").nth(2).click()
        t.shot(host, "10-swap")
        host.locator(".gw-strip.grid button").nth(2).click()
        swaps(t, host, 2)
        expect(host.get_by_text("Waiting for Maximiliane")).to_be_visible()
        t.shot(host, "11-swap-waiting")
        swaps(t, maxi)
        for pg in t.phones:
            t.until(pg, "v.table.phase === 'play'")
        t.shot(host, "20-start")

        played, reloaded, n = set(), False, 0
        while (tb := table(t, host))["phase"] != "over":
            if tb["phase"] == "round":
                host.wait_for_timeout(2200)
                t.shot(host, f"40-round-{tb['round']}")
                t.shot(maxi, f"40-round-{tb['round']}-maxi")
                for pg in t.phones:
                    t.until(pg, f"v.table.round > {tb['round']}", timeout=15_000)
                continue
            on = host if mine(tb) else maxi
            off = maxi if on is host else host
            t.until(on, f"v.table.n === {tb['n']} && v.table.turn === v.table.seat")
            n += 1
            what = move(t, on, None if n > 14 else f"30-{n:02}")
            t.until(off, f"v.table.n > {tb['n']}")
            if what not in played:
                played.add(what)
                off.wait_for_timeout(300)
                t.shot(off, f"31-news-{what}")
            if n == 7:
                t.shot(host, "32-board")
                maxi.reload()
                t.until(maxi, "v.table?.phase === 'play'", timeout=45_000)
                assert table(t, maxi)["hand"], "the hand is back after a reload"
                reloaded = True
        assert reloaded and n > 12, n
        for pg in t.phones:
            t.until(pg, "v.table.phase === 'over'")
        # a tap meant for the last card must not start the next game
        expect(host.get_by_role("button", name="Another duel")).to_be_disabled()
        host.wait_for_timeout(2300)
        t.shot(host, "50-over")
        t.shot(maxi, "50-over-maxi", full=True)
        maxi.get_by_role("radio", name="Franken").click()
        host.get_by_role("button", name="Another duel").click()
        t.until(maxi, "v.heat === 2 && v.table.phase === 'swap' && v.table.sides[v.table.seat].verein === 'franken'")


def evening():
    with Table("Gwand", ["Niclas", "Mara", "Jonas", "Zoe"]) as t:
        host = t.host
        for pg in t.phones:
            pg.set_default_timeout(TIMEOUT)
        host.get_by_role("button", name="Shuffle the cards").click()
        for pg in t.phones:
            t.until(pg, "v.table?.phase === 'swap'")
        late = t.join("Lena")
        expect(late.get_by_text("You are in from the next duel")).to_be_visible()
        t.shot(late, "60-late", full=True)
        t.phones.remove(late)
        for pg in t.phones:
            swaps(t, pg)
        t.until(late, "v.table.phase === 'play'")
        # one of them leaves for good: the Wirt sits down in their place
        t.phones.pop(1).close()
        stays = t.phones
        shot = False
        for _ in range(400):
            if all(x["over"] for x in t.view(host)["tables"]):
                break
            for pg in stays:
                tb = table(t, pg)
                if tb["seat"] is not None and mine(tb):
                    move(t, pg, keep=11)
                elif tb["phase"] == "round" and pg.get_by_role("button", name="Next round").count():
                    pg.get_by_role("button", name="Next round").click(timeout=3000)
            if not shot and table(t, late)["n"] > 5:
                late.wait_for_timeout(2500)
                t.shot(late, "61-watching")
                late.get_by_role("button", name="Table 2").click()
                t.until(late, "v.table.id === 1")
                shot = True
            v = t.view(host)
            if v["table"]["phase"] == "over" and not all(x["over"] for x in v["tables"]) and v["table"]["id"] == v["mine"]:
                t.shot(host, "62-others-playing", full=True)
                host.locator(".gw-tables button:not([disabled])").first.click()
                t.until(host, "v.table.id !== v.mine")
                t.shot(host, "63-over-the-shoulder")
            if shot:
                # nobody has to watch the Wirt think
                host.evaluate("""() => { const { view: v } = window.__sg.snapshot()
                  for (const x of v.tables) if (!x.over && x.id !== v.mine) window.__sg.send({ type: 'skip', table: x.id }) }""")
            host.wait_for_timeout(200)
        assert all(x["over"] for x in t.view(host)["tables"])
        host.wait_for_timeout(2300)
        t.shot(host, "64-evening", full=True)
        assert sum(s["played"] for s in t.view(host)["scores"].values()) == 4
        host.get_by_role("button", name="Next duels, new pairs").click()
        t.until(late, "v.heat === 2 && v.table.seat !== null")
        host.evaluate("window.__sg.send({ type: 'lobby' })")
        t.until(late, "!v.table")


if PART != "evening":
    duel()
if PART != "duel":
    evening()
