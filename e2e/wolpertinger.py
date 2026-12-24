"""End-to-end test of Wolpertinger: whole games over the UI, with a reload at night.

Usage (dev server must be running):
  uv run --with playwright python e2e/wolpertinger.py
Env: PLAYERS (default 8, 5 to 15), WINNER=wolpi (the village never catches on), and those in party.py (SG_BASE, SHOTS, WEBRTC, W, H).

The script knows who is what from each player's own view, and lets them play so that
the pictures show something: the village first errs, then catches on.
"""
import os

from playwright.sync_api import expect

from party import WEBRTC, Table

N = int(os.environ.get("PLAYERS", 8))
LOST = os.environ.get("WINNER") == "wolpi"
NAMES = ["Niclas", "Mara", "Jonas", "Leni", "Korbinian", "Sepp", "Vroni", "Max-Emanuel", "Resi", "Xaver", "Zenzi", "Ludwig", "Burgi", "Toni", "Annamirl"][:N]


def round_of(t, pg):
    return t.view(pg)["round"]


def phase(t, pg):
    r = round_of(t, pg)
    return r and r["phase"]


def by_id(t):
    return {t.view(pg)["me"]: pg for pg in t.phones}


def name(t, pid):
    return next(p["name"] for p in t.view(t.host)["players"] if p["id"] == pid)


def house_of(t, pg, pid):
    return pg.locator(".wp-house", has=pg.locator(".wp-name").get_by_text(name(t, pid), exact=True))


def tap_house(t, pg, pid):
    house = house_of(t, pg, pid)
    house.click()
    expect(house).to_have_attribute("aria-checked", "true")


def hold(pg, sel):
    """Press and hold; returns what lets go again."""
    b = pg.locator(sel).bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    return pg.mouse.up


def skip(t, label):
    t.host.get_by_role("button", name=label).click()
    t.host.get_by_role("button", name="Sure? Tap again", exact=True).click()


def reveal(t, shots=False):
    t.until(t.host, "v.round?.phase === 'reveal'")
    if shots:
        t.shot(t.host, "10-reveal-closed")
    for pg in t.phones:
        t.until(pg, "v.round")
        role = round_of(t, pg)["role"]
        up = hold(pg, ".wp-big")
        expect(pg.locator(".wp-role")).to_contain_text("You are")
        pg.wait_for_timeout(350)
        if shots:
            t.shot(pg, f"11-reveal-{role}")
        up()
        expect(pg.locator(".wp-role")).to_have_text("Hold the shutters open")
        pg.get_by_role("button", name="I know who I am").click()
    t.until(t.host, "v.round.phase === 'night'")


def night(t, n, victim, reload=False):
    """Everybody taps twice, as asked. The Wolpertingers go for `victim`."""
    pages = by_id(t)
    alive = round_of(t, t.host)["alive"]
    t.host.wait_for_timeout(1200)
    t.shot(t.host, f"2{n}-night-gossip")
    for k, pid in enumerate(alive):
        pg = pages[pid]
        t.until(pg, f"v.round.phase === 'night' && v.round.night === {n}")
        others = [x for x in alive if x != pid]
        tap_house(t, pg, others[(k * k) % min(3, len(others))])
        expect(pg.get_by_role("tab", name="2. Your night")).to_have_attribute("aria-selected", "true")
        r = round_of(t, pg)
        if reload and k == 2:
            pg.reload()  # half-way through: the answer is still there, the rest can go on
            t.until(pg, "v.round?.myAnswer", timeout=60_000)
            expect(pg.get_by_role("tab", name="2. Your night")).to_have_attribute("aria-selected", "true")
        if r["role"] == "wolpi":
            target = victim
        elif r["role"] == "kraeuter":
            target = next(x for x in others if x != victim)
        else:
            target = next((x for x in others if x not in (victim, r["notAgain"])), victim)
        tap_house(t, pg, target)
        t.until(pg, "v.round.myAct")
        if r["role"] in ("wolpi", "villager", "kraeuter"):
            t.shot(pg, f"2{n}-night-{r['role']}")
    ghosts = [p for i, p in pages.items() if i not in alive]
    if ghosts:
        g = ghosts[0]
        g.locator(".wp-offer").nth(1).click()
        up = hold(g, ".wp-peek")
        g.wait_for_timeout(200)
        t.shot(g, f"2{n}-night-ghost-peek")
        up()
        t.shot(g, f"2{n}-night-ghost")
    # nobody skips: the bell has to ring by itself, on time for all
    t.until(t.host, "v.round.phase === 'morning'", timeout=45_000)


def morning(t, n):
    dead = round_of(t, t.host)["news"]["dead"]
    t.host.wait_for_timeout(700)
    t.shot(t.host, f"3{n}-morning-cock")
    expect(t.host.locator(".wp-told")).to_be_visible(timeout=9_000)
    t.host.wait_for_timeout(1600)
    t.shot(t.host, f"3{n}-morning-told")
    if dead:
        t.shot(by_id(t)[dead], f"3{n}-morning-dead")
    seer = next((pg for pg in t.phones if round_of(t, pg)["role"] == "kraeuter"), None)
    if seer and n == 1:
        up = hold(seer, ".wp-peek")
        expect(seer.locator(".wp-secret")).to_contain_text("tea leaves")
        t.shot(seer, "3-peek-kraeuter")
        up()
    t.host.locator(".btn.primary").click()
    shot(t, "day")


def shot(t, then):
    """If it was the Jaga: one last shot, at anybody but the Wolpertingers."""
    t.until(t.host, "v.round.phase !== 'morning' && v.round.phase !== 'verdict'")
    if phase(t, t.host) != "shot":
        return
    r = round_of(t, t.host)
    jaga = by_id(t)[r["shooter"]]
    t.until(jaga, "v.round.phase === 'shot'")
    if jaga != t.host:
        t.shot(t.host, "50-shot-others")
    target = next(x for x in r["alive"] if round_of(t, by_id(t)[x])["role"] not in ("wolpi", "wirt"))
    tap_house(t, jaga, target)
    t.shot(jaga, "50-shot-jaga")
    jaga.get_by_role("button", name="Shoot", exact=False).first.click()
    t.until(t.host, "v.round.phase === 'bang'")
    t.host.wait_for_timeout(2600)
    t.shot(t.host, "51-bang")
    t.host.locator(".btn.primary").click()
    t.until(t.host, f"v.round.phase === '{then}' || v.round.phase === 'end'")


def day(t, n, out, runoff=False):
    if phase(t, t.host) == "end":
        return
    pages = by_id(t)
    r = round_of(t, t.host)
    alive = r["alive"]
    t.host.wait_for_timeout(2300)
    t.shot(t.host, f"4{n}-day")
    for pid, pg in pages.items():
        if pid not in alive:
            t.until(pg, "v.round.phase === 'day'")
            pg.locator(".wp-house").nth(1).click()
            t.shot(pg, f"4{n}-day-ghost", full=True)
            break
    for k in range(len(alive) // 2 + 1):
        pages[alive[k]].get_by_role("button", name="Let’s vote").click()
        if k == 0:
            t.until(t.host, "v.round.enough.length === 1")
            t.shot(pages[alive[-1]], f"4{n}-day-enough")
    t.until(t.host, "v.round.phase === 'vote'")
    if runoff:
        a, b = out, next(x for x in alive if x != out)
        for k, pid in enumerate(alive):
            want = a if k % 2 else b
            tap_vote(t, pages[pid], pid, want if want != pid else (a if want == b else b))
            if k == len(alive) - 2:
                t.until(t.host, f"v.round.voted.length === {k + 1}")
                t.shot(t.host, f"4{n}-vote")
        t.host.wait_for_timeout(500)
        if round_of(t, t.host)["runoff"]:
            t.shot(t.host, f"4{n}-vote-runoff")
    if phase(t, t.host) == "vote":
        for k, pid in enumerate(alive):
            t.until(pages[pid], "v.round.phase === 'vote'")
            tap_vote(t, pages[pid], pid, out if pid != out else None)
    t.until(t.host, "v.round.phase === 'verdict'")
    t.host.wait_for_timeout(900)
    t.shot(t.host, f"5{n}-verdict-hush")
    expect(t.host.locator(".wp-flip")).to_be_visible(timeout=9_000)
    t.shot(t.host, f"5{n}-verdict-name")
    expect(t.host.locator(".wp-flip.on")).to_be_visible(timeout=9_000)
    t.host.wait_for_timeout(700)
    t.shot(t.host, f"5{n}-verdict-role")
    t.host.locator(".btn.primary").click()
    shot(t, "night")


def tap_vote(t, pg, pid, target):
    if target is None:
        pg.get_by_role("button", name="Nobody today").click()
    else:
        house_of(t, pg, target).click()


with Table("Wolpertinger", NAMES) as t:
    t.host.wait_for_timeout(300)
    t.shot(t.host, "02-lobby")
    t.shot(t.host, "03-lobby-full", full=True)
    t.shot(t.phones[1], "04-lobby-guest", full=True)
    t.host.get_by_role("button", name="Rules").click()
    t.shot(t.host, "05-rules")
    t.host.get_by_role("button", name="Got it").click()
    t.host.get_by_role("radio", name="Secret", exact=True).click()
    t.until(t.host, "v.settings.openVote === false")
    t.host.get_by_role("radio", name="Open", exact=True).click()
    t.host.get_by_role("button", name="Let night fall").click()
    reveal(t, shots=True)

    roles = {pid: round_of(t, pg)["role"] for pid, pg in by_id(t).items()}
    me = t.view(t.host)["me"]
    of = lambda *want: [i for i, x in roles.items() if x in want]
    wolpis = of("wolpi")
    # nobody but the pack knows a Wolpertinger
    for pid, pg in by_id(t).items():
        known = round_of(t, pg)["roles"]
        assert set(known) == (set(wolpis) if pid in wolpis else {pid}), (roles[pid], known)

    victims = of("villager") + of("kraeuter") + of("tandler") + of("wirt")
    victims.sort(key=lambda i: i == me)  # keep the host's own light on for the pictures
    night(t, 1, victims[0], reload=True)
    assert round_of(t, t.host)["news"]["tracks"] == victims[0]
    morning(t, 1)
    t.phones[-1].reload()  # and once more in broad daylight
    t.until(t.phones[-1], "v.round?.phase === 'day' && v.round.role", timeout=60_000)
    jaga = of("jaga")
    day(t, 1, jaga[0] if jaga and N > 7 else victims[1] if LOST else wolpis[0], runoff=True)

    n = 2
    while phase(t, t.host) != "end":
        alive = round_of(t, t.host)["alive"]
        night(t, n, next(v for v in victims + jaga if v in alive))
        morning(t, n)
        if phase(t, t.host) == "end":
            break
        alive = round_of(t, t.host)["alive"]
        day(t, n, next(w for w in (victims[::-1] if LOST else wolpis) if w in alive))
        n += 1

    for pg in t.phones:
        t.until(pg, "v.round.phase === 'end'")
    e = round_of(t, t.host)["ending"]
    assert e["winner"] == ("wolpi" if LOST else "village")
    print("winner:", e["winner"], "after", n, "nights")
    # a late tap on "Go on" must not start the next game before anybody has seen this
    expect(t.host.get_by_role("button", name="Another game")).to_be_disabled(timeout=1000)
    t.host.wait_for_timeout(2500)
    t.shot(t.host, "90-end")
    t.shot(t.host, "91-end-full", full=True)
    t.shot(t.phones[1], "92-end-guest")

    if not WEBRTC:
        # somebody comes late to the next game and is told to wait
        t.host.get_by_role("button", name="Another game").click()
        t.until(t.host, "v.round.phase === 'reveal' && v.round.n === 2")
        if N < 15:
            late = t.join("Zuagroaster")
            expect(late.get_by_text("You’re a visitor today")).to_be_visible()
            t.shot(late, "95-visitor")
        t.host.get_by_role("button", name="End the game").click()
        t.host.get_by_role("button", name="Tap again to end").click()
        expect(t.host.locator(".room-code")).to_be_visible()
        t.shot(t.host, "96-lobby-again", full=True)
