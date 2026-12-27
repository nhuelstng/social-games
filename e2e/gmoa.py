"""Gmoa through the UI: settling, rolling, offers in both directions, the market,
building, a reload in the middle, a late guest, Kneißl, and the end. Turns that show nothing
new are played by the game's own computer player, imported from the dev server, so
SG_BASE has to be one. PART=game or cards runs only one half. For the other knobs (SHOTS, WEBRTC, W, H) see party.py.
"""
import os

from party import Table, expect

PART = os.environ.get("PART")
GOODS = ["wood", "barley", "hops", "cheese", "salt"]
# One move for this page by the computer player, straight away.
MOVE = """async () => {
  const { idea } = await import('/social-games/src/game/gmoa/bot.ts'), { peekView } = await import('/social-games/src/game/gmoa/game.ts')
  const t = window.__sg.snapshot().view.table, p = t && t.stage.k !== 'over' && peekView(t), m = p && idea(p, Math.random, true)
  if (m) window.__sg.send(m)
  return m?.type ?? null
}"""

# The same, over and over: once every screen has been seen, both pages hurry to the end.
HURRY = f"setInterval(() => ({MOVE})(), 90)"


def game():
    with Table("Gmoa", ["Niclas", "Mara"]) as t:
        host, mara = t.phones
        shots = set()

        def tb(pg):
            return t.view(pg)["table"]

        def once(pg, name):
            if name not in shots:
                shots.add(name)
                pg.wait_for_timeout(450)
                t.shot(pg, name)

        def turn_of(v):
            return next((pg for pg in t.phones if tb(pg)["me"] == v["turn"]), None)

        def changed(pg, news):
            t.until(pg, f"v.table.news.at(-1)?.id !== {news}")

        def last(pg):
            n = tb(pg)["news"]
            return n[-1]["id"] if n else "undefined"

        t.shot(host, "02-lobby", full=True)
        host.get_by_role("radio", name="1", exact=True).click()
        host.get_by_role("radio", name="7, short").click()
        host.get_by_role("button", name="Settle the land").click()
        for pg in t.phones:
            t.until(pg, "v.table")

        # everybody settles by thumb: on the corner with most dots
        while (v := tb(host))["stage"]["k"] == "setup":
            pg = turn_of(v)
            if not pg:
                t.until(host, f"v.table.turn !== {v['turn']} || v.table.stage.k !== 'setup'")
                continue
            news = last(pg)
            spots = pg.locator(".gm-spot")
            expect(spots.first).to_be_visible()
            once(pg, "10-setup")
            spots.nth(spots.count() // 2).locator("circle").click()
            once(pg, "11-setup-chosen")
            pg.get_by_role("button", name="Build it here").click()
            changed(pg, news)
            t.until(host, f"v.table.news.at(-1).id !== {news}")

        late = t.join("Lena")
        expect(late.get_by_text("You are in from the next game")).to_be_visible()
        t.shot(late, "12-late")
        t.phones.remove(late)

        seen, reloaded, steps = set(), False, 0
        while (v := tb(host))["stage"]["k"] != "over":
            steps += 1
            assert steps < 1500, "the game must end"
            k = v["stage"]["k"]
            if reloaded and {"to-them", "Road"} <= seen and v["n"] >= 9:
                for pg in t.phones:
                    pg.evaluate(HURRY)
                t.until(host, "v.table.stage.k === 'over'", timeout=90_000)
                break
            if k == "drop":
                pg = next((p for p in t.phones if tb(p)["me"] in v["waiting"]), None)
                if pg and "drop" not in seen:
                    seen.add("drop")
                    once(pg, "30-drop")
                    need = next(l["n"] for l in tb(pg)["stage"]["left"] if l["seat"] == tb(pg)["me"])
                    for g in GOODS:
                        while need and (b := pg.get_by_role("button", name=f"Give up: more {g}")).is_enabled():
                            b.click()
                            need -= 1
                    pg.get_by_role("button", name="Take it, then").click()
                    pg.wait_for_timeout(200)
                    continue
            pg = turn_of(v)
            if not pg:
                # the neighbour's turn: answer if asked, make an offer once
                for p in t.phones:
                    x = tb(p)
                    if x["stage"]["k"] == "main" and x["turn"] != x["me"] and "to-them" not in seen and sum(x["hand"].values()):
                        seen.add("to-them")
                        p.get_by_role("button", name="Trade").click()
                        g = next(g for g in GOODS if x["hand"][g])
                        w = next(o for o in GOODS if o != g)
                        p.get_by_role("button", name=f"You give: more {g}").click()
                        p.get_by_role("button", name=f"You get: more {w}").click()
                        p.locator(".gm-sheet .btn.primary").click()
                        once(p, "21-offer-to-neighbour")
                    elif (yes := p.locator(".gm-offers li:not(.own) .btn.secondary")).count():
                        once(p, "22-asked")
                        try:
                            yes.first.click(timeout=800)
                        except Exception:
                            pass  # the neighbour was quicker
                host.wait_for_timeout(120)
                continue
            other = mara if pg is host else host
            if k == "roll" and len([s for s in seen if s.startswith("roll")]) < 3:
                seen.add(f"roll{v['n']}")
                news = last(pg)
                once(pg, "13-roll")
                pg.get_by_role("button", name="Roll the dice").click()
                changed(pg, news)
                once(pg, "14-rolled")
                continue
            if k == "robber" and "robber" not in seen:
                seen.add("robber")
                once(pg, "31-robber")
                pg.locator(".gm-spot").nth(4).locator("circle").click()
                pg.get_by_role("button", name="Off you go").click()
                t.until(pg, "v.table.stage.k !== 'robber'")
                continue
            if k == "main":
                mine, theirs = tb(pg)["hand"], tb(other)["hand"]
                swap = next(((a, b) for a in GOODS for b in GOODS if a != b and mine[a] and theirs[b]), None)
                if "deal" not in seen and swap:
                    seen.add("deal")
                    a, b = swap
                    pg.get_by_role("button", name="Trade").click()
                    pg.get_by_role("button", name=f"You give: more {a}").click()
                    pg.get_by_role("button", name=f"You get: more {b}").click()
                    once(pg, "20-trade")
                    pg.get_by_role("button", name="Ask the others").click()
                    expect(other.locator(".gm-offers li")).to_be_visible()
                    once(other, "23-offer")
                    other.locator(".gm-offers").get_by_role("button", name="Yes").click()
                    name = v["seats"][tb(other)["me"]]["name"]
                    pg.get_by_role("button", name=f"Deal with {name}").click()
                    t.until(pg, f"v.table.hand.{a} === {mine[a] - 1} && v.table.hand.{b} === {mine[b] + 1}")
                    other.reload()
                    t.until(other, "v.table?.hand", timeout=45_000)
                    assert tb(other)["hand"][b] == theirs[b] - 1
                    reloaded = True
                    continue
                for what in ("Farm", "Market", "Road"):
                    b = pg.get_by_role("button", name=what, exact=True)
                    if what in seen or "can" not in (b.get_attribute("class") or ""):
                        continue
                    b.click()
                    if not pg.locator(".gm-spot").count():
                        continue
                    seen.add(what)
                    once(pg, f"15-{what.lower()}")
                    news = last(pg)
                    pg.locator(".gm-spot").first.locator("circle").click()
                    pg.get_by_role("button", name="Build it here").click()
                    changed(pg, news)
                    break
                if tb(pg)["cards"] and "cards" not in seen:
                    seen.add("cards")
                    pg.get_by_role("button", name="Cards (").click()
                    once(pg, "24-cards")
                    pg.get_by_role("button", name="Close").click()
                if v["n"] >= 7:
                    once(pg, "16-middle")
            before = t.view(pg)["seq"]
            for p in (pg, other):
                if p.evaluate(MOVE):
                    break
            pg.wait_for_function(f"window.__sg.snapshot().view.seq > {before}", timeout=9000)

        assert reloaded and {"deal", "Road"} <= seen, seen
        print("turns", tb(host)["n"], "seen", sorted(seen))
        host.wait_for_timeout(2300)
        t.shot(host, "50-over", full=True)
        t.shot(mara, "50-over-mara")
        host.get_by_role("button", name="Another valley").click()
        t.until(late, "v.table.me !== null && v.table.stage.k === 'setup' && v.table.seats.length === 4")


def cards():
    """The computer plays both seats until the host can do the thing we want to see."""
    with Table("Gmoa", ["Niclas", "Mara"]) as t:
        host, mara = t.phones
        host.get_by_role("radio", name="none").click()
        host.get_by_role("radio", name="12, long").click()
        host.get_by_role("button", name="Settle the land").click()
        t.until(mara, "v.table")
        ready = """const v = window.__sg.snapshot().view, t = v.table, mine = t.turn === t.me && t.stage.k === 'main'
          const card = t.turn === t.me && ['main', 'roll'].includes(t.stage.k) && !t.played && t.cards.find((c) => c.turn < t.n && c.kind !== 'chapel' && !window.__had.includes(c.kind))
          const market = mine && t.hand.barley >= 2 && t.hand.salt >= 3 && Object.values(t.farms).some((f) => f.seat === t.me && !f.market) && !window.__had.includes('market')
          const drop = t.stage.k === 'drop' && t.waiting.includes(t.me) && !window.__had.includes('drop')
          window.__hold = t.stage.k === 'over' ? 'over' : drop ? 'drop' : market ? 'market' : card ? card.kind : null"""
        for pg in t.phones:
            only = ready if pg is host else "window.__hold = null"
            pg.evaluate(f"window.__had = []; window.__hold = null; setInterval(() => {{ if (window.__hold) return; {only}; if (!window.__hold) ({MOVE})() }}, 70)")
        done = []
        while len(done) < 4:
            host.wait_for_function("window.__hold", timeout=60_000)
            what = host.evaluate("window.__hold")
            if what == "over":
                host.evaluate("window.__sg.send({ type: 'start' })")
                t.until(host, "v.table.stage.k === 'setup'")
                host.evaluate("window.__hold = null")
                continue
            seq = t.view(host)["seq"]
            tb = t.view(host)["table"]
            print(what, "in turn", tb["n"])
            if what == "drop":
                need = next(l["n"] for l in tb["stage"]["left"] if l["seat"] == tb["me"])
                host.wait_for_timeout(400)
                t.shot(host, "61-drop")
                for g in GOODS:
                    while need and (b := host.get_by_role("button", name=f"Give up: more {g}")).is_enabled():
                        b.click()
                        need -= 1
                host.get_by_role("button", name="Take it, then").click()
            elif what == "market":
                host.get_by_role("button", name="Market", exact=True).click()
                t.shot(host, "62-market")
                host.locator(".gm-spot").first.locator("circle").click()
                host.get_by_role("button", name="Build it here").click()
                t.until(host, "Object.values(v.table.farms).some((f) => f.seat === v.table.me && f.market)")
            else:
                name = {"lads": "The lads", "hands": "Everybody lends a hand", "harvest": "Good harvest", "tithe": "Tithe"}[what]
                host.get_by_role("button", name="Cards (").click()
                card = host.locator(".gm-cards li", has_text=name).first
                card.get_by_role("button", name="Play").click()
                if what in ("harvest", "tithe"):
                    t.shot(host, f"63-{what}")
                    for _ in range(2 if what == "harvest" else 1):
                        card.get_by_role("button", name="Take salt").click()
                    t.until(host, "v.table.played")
                elif what == "hands":
                    t.until(host, "v.table.stage.k === 'free'")
                    t.shot(host, "63-hands")
                else:
                    t.until(host, "v.table.stage.k === 'robber'")
                    host.locator(".gm-spot").nth(2).locator("circle").click()
                    t.shot(host, "63-lads")
                    host.get_by_role("button", name="Off you go").click()
                    t.until(host, "v.table.stage.k !== 'robber'")
            t.until(host, f"v.seq > {seq}")
            done.append(what)
            host.evaluate(f"window.__had.push('{what}'); window.__hold = null")
        assert len(done) >= 3, done


if PART != "cards":
    game()
if PART != "game":
    cards()
