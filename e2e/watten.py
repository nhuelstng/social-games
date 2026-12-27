"""Watten through the UI: two friends against each other, each with a computer for a partner. Naming, playing,
bidding, folding, a sign and a caught sign, a reload in the middle of a deal, a guest who
takes over a computer's seat, and the end of the match.
For the knobs (SG_BASE, SHOTS, WEBRTC, W, H) see party.py.
"""
import os
import random

from party import Table, expect

random.seed(int(os.environ.get("SEED", 3)))
TIMEOUT = 20_000 if os.environ.get("WEBRTC") == "1" else 7_000
WIDE = int(os.environ.get("W", 390)) >= 900
done = set()


def once(t, pg, name, wait=0):
    """A picture the first time something comes up."""
    if name not in done:
        done.add(name)
        if wait:
            pg.wait_for_timeout(wait)
        t.shot(pg, name)


def table(t, pg):
    return t.view(pg)["table"]


def tap(loc):
    """The computers go on meanwhile, so a button may be gone again."""
    try:
        loc.click(timeout=1500)
        return True
    except Exception:
        return False


def pull(t, pg, kind):
    if not WIDE:
        if not tap(pg.locator(".wt-pull")):
            return False
        once(t, pg, "20-faces", 200)
    return tap(pg.locator(".wt-signs li button", has_text=kind))


def step(t, pg, who, bid=False, sign=False):
    """Whatever this phone is asked to do right now."""
    tb = table(t, pg)
    if not tb or tb["over"] is not None or tb["me"] is None:
        return
    me, stage = tb["me"], tb["stage"]
    if stage == "schlag" and tb["turn"] == me:
        once(t, pg, "10-schlag")
        if tb["asked"] == "open":
            once(t, pg, "16-asked-for-cards")
            tap(pg.get_by_role("button", name=random.choice(["No, we play", "New cards"])))
            return
        if tb["canAsk"] and random.random() < 0.6 and tap(pg.locator(".wt-ask")):
            return
        tap(pg.locator(".wt-ranks .wt-pick:not(.n0)").first)
    elif stage == "farbe" and tb["turn"] == me:
        once(t, pg, "11-farbe")
        tap(pg.locator(".wt-suits .wt-pick").first)
    elif stage in ("schlag", "farbe") and tb["hand"] is None:
        once(t, pg, "12-face-down")
    elif stage == "done":
        won = tb["result"]["team"] == me % 2
        once(t, pg, f"40-{'won' if won else 'lost'}-{tb['result']['how']}", 1700)
        if random.random() < 0.3 and tap(pg.get_by_role("button", name="Show my cards")):
            once(t, pg, "41-shown", 500)
        tap(pg.get_by_role("button", name="Next deal").or_(pg.get_by_role("button", name="And that is the match")))
    elif stage == "play":
        if tb["bid"] and tb["bid"]["team"] != me % 2:
            once(t, pg, "31-asked" if tb["bid"]["by"] is not None else "33-gespannt", 150)
            pg.wait_for_timeout(300)
            once(t, pg, "32-answer", 1500)
            tap(pg.locator(".wt-fold" if random.random() < 0.25 else ".wt-stay"))
            return
        if sign and tb["maySign"] and pull(t, pg, random.choice(["Maxi", "Schlag", "Bad cards", "An itch"])):
            once(t, pg, f"21-my-sign-{who}", 250)
        twitch = pg.locator(".wt-seat.twitch button:enabled")
        if twitch.count():
            once(t, pg, "22-twitch")
            if tap(twitch.first):
                pg.wait_for_timeout(150)
                if pg.locator(".wt-line.good").count():
                    once(t, pg, "23-caught")
        if bid and tb["canRaise"] and tap(pg.locator(".wt-raise:enabled")):
            once(t, pg, "30-bid", 350)
        elif tb["turn"] == me and not tb["bid"]:
            if tb["trick"] and len(tb["trick"]) < 4:
                once(t, pg, "13-my-card")
            elif not tb["past"]:
                once(t, pg, "14-i-lead")
            card = pg.locator(".wt-hand li:not(.off) button:enabled")
            if card.count():
                tap(card.nth(random.randrange(card.count())))
        if len(tb["trick"]) == 4:
            once(t, pg, "15-trick")


with Table("Watten", ["Niclas", "Maximiliane"]) as t:
    host, maxi = t.phones
    for pg in t.phones:
        pg.set_default_timeout(TIMEOUT)
    t.shot(host, "02-lobby", full=True)
    maxi.locator(".wt-place.p1").click()
    t.until(host, "v.chairs.filter((c) => c.id).length === 2 && v.chairs.findIndex((c) => c.id === v.hostId) % 2 !== v.chairs.findIndex((c) => c.id && c.id !== v.hostId) % 2")
    old = t.view(maxi)["chairs"]
    maxi.locator(".wt-place.p0").click()
    t.until(maxi, f"JSON.stringify(v.chairs.map((c) => c.face)) !== '{[c['face'] for c in old]}'.replaceAll(' ', '')")
    t.shot(maxi, "03-lobby-guest", full=True)
    host.get_by_role("radio", name="allowed (Schönere)").click()
    host.get_by_role("button", name="Rules").click()
    t.shot(host, "04-rules")
    host.get_by_role("button", name="Got it").click()
    host.get_by_role("button", name="Deal the cards").click()
    for pg in t.phones:
        t.until(pg, "v.table")

    reloaded = joined = False
    for n in range(4000):
        tb = table(t, host)
        if tb["over"] is not None:
            break
        for i, pg in enumerate(t.phones):
            step(t, pg, i, bid=random.random() < 0.05, sign=random.random() < 0.12)
        if not reloaded and tb["stage"] == "play" and tb["past"]:
            # by now everybody holds four cards at most, and they are all back after a reload
            maxi.reload()
            t.until(maxi, "v.table?.hand", timeout=45_000)
            reloaded = True
        if not joined and reloaded and tb["stage"] == "play":
            late = t.join("Lena")
            assert table(t, late)["me"] is None or table(t, late)["no"] > tb["no"]
            joined = tb["no"]
            late.locator(".wt-game").wait_for()
            once(t, late, "50-late", 300)
        host.wait_for_timeout(60)
    assert reloaded, "nobody reloaded"
    for pg in t.phones:
        t.until(pg, "v.table.over !== null")
    if joined and joined < table(t, host)["no"]:
        assert table(t, t.phones[2])["me"] is not None, "the guest has a seat by now"
    # a tap meant for the last card must not start the next match
    expect(host.get_by_role("button", name="Revenge")).to_be_disabled()
    host.wait_for_timeout(2300)
    t.shot(host, "60-over")
    t.shot(maxi, "60-over-maxi", full=True)
    host.get_by_role("button", name="Revenge").click()
    t.until(maxi, "v.table.over === null && v.table.scores[0] === 0")
    print(sorted(done))
