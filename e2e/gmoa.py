"""Gmoa through the UI: settling, tearing off pages, offers in both directions,
building, a reload in the middle, a late guest, Kneißl, winter and the council, and the end. Turns that show nothing
new are played by the game's own computer player, imported from the dev server, so
SG_BASE has to be one. PART=game or village runs only one half; VALLEY="Around the lake" picks the map of the second. For the other knobs (SHOTS, WEBRTC, W, H) see party.py.
"""
import os

from party import Table, expect

PART = os.environ.get("PART")
VALLEY = os.environ.get("VALLEY", "Around the lake")
HOUSES = {"stadl": "Barn", "wirt": "Tavern", "kapelle": "Chapel"}
FAVOURS = {"kneissl": "A word with Kneißl", "help": "Many hands", "frog": "The weather frog", "trader": "The horse trader", "kirta": "Kirta", "path": "The shortcut"}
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
        host.get_by_role("radio", name="9, short").click()
        host.get_by_role("button", name="Settle the land").click()
        for pg in t.phones:
            t.until(pg, "v.table")

        # everybody settles by thumb: anywhere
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
            if k in ("spoil", "council"):
                pg = next((p for p in t.phones if tb(p)["me"] in v["waiting"]), None)
                if pg:
                    winter(t, pg, once, seen)
                else:
                    host.wait_for_timeout(120)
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
            if k == "page" and len([s for s in seen if s.startswith("page")]) < 3:
                seen.add(f"page{v['n']}")
                news = last(pg)
                expect(pg.locator(".gm-pages button")).to_have_count(min(2, v["left"]))
                once(pg, "13-pages")
                pg.locator(".gm-pages button").first.click()
                once(pg, "13-pages-chosen")
                pg.get_by_role("button", name="Tear it off").click()
                changed(pg, news)
                once(pg, "14-torn")
                continue
            if k == "kneissl" and "kneissl" not in seen:
                seen.add("kneissl")
                pg.locator(".gm-spot").first.locator("circle").click()
                once(pg, "31-kneissl")
                pg.get_by_role("button", name="Off you go").click()
                t.until(pg, "v.table.stage.k !== 'kneissl'")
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
                for what in ("Farm", "Road"):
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
                if "sheet" not in seen:
                    seen.add("sheet")
                    pg.get_by_role("button", name="Honours and law").click()
                    once(pg, "24-honours")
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


def winter(t, pg, once, seen):
    """The barn is too full, or the council meets."""
    v = t.view(pg)["table"]
    if v["stage"]["k"] == "spoil":
        need = next(l["n"] for l in v["stage"]["left"] if l["seat"] == v["me"])
        expect(pg.get_by_role("button", name=f"{need} more")).to_be_disabled()
        once(pg, "40-spoil")
        for g in GOODS:
            while need and (b := pg.get_by_role("button", name=f"Give up: more {g}")).is_enabled():
                b.click()
                need -= 1
        pg.get_by_role("button", name="Away with it").click()
        t.until(pg, "v.table.stage.k !== 'spoil' || !v.table.waiting.includes(v.table.me)")
        seen.add("spoil")
        return
    year, snacks = v["years"], v["seats"][v["me"]]["snacks"]
    pg.get_by_role("radio").first.click()
    if snacks:
        pg.get_by_role("button", name="One Brotzeit more").click()
    once(pg, "41-council")
    pg.get_by_role("button", name="Raise your hand").click()
    t.until(pg, f"v.table.years !== {year} || v.table.stage.k !== 'council' || !v.table.waiting.includes(v.table.me)")
    if t.view(pg)["table"]["stage"]["k"] == "council":
        assert t.view(pg)["table"]["stage"]["votes"][v["me"]]["law"] == 0
        once(pg, "42-voted")
    seen.add("council")


def village():
    """The computer plays both seats until the host can do the thing we want to see."""
    with Table("Gmoa", ["Niclas", "Mara"]) as t:
        host, mara = t.phones
        host.get_by_role("radio", name="none").click()
        host.get_by_role("radio", name="15, long").click()
        host.get_by_role("radio", name=VALLEY).click()
        host.get_by_role("button", name="Settle the land").click()
        t.until(mara, "v.table")
        ready = """const v = window.__sg.snapshot().view, t = v.table, mine = t.turn === t.me && t.stage.k === 'main', has = (g) => Object.entries(g).every(([k, n]) => t.hand[k] >= n)
          const card = mine && !t.played && t.favours.find((c) => c.turn < t.n && !['collect'].includes(c.kind) && !window.__had.includes(c.kind))
          const grows = mine && Object.values(t.farms).some((f) => f.seat === t.me && !f.house)
          const house = grows && [['wirt', { barley: 2, hops: 3, wood: 2 }], ['stadl', { wood: 2, barley: 2, salt: 2 }], ['kapelle', { salt: 3, hops: 2, cheese: 2 }]].find(([k, g]) => has(g) && !window.__had.includes(k))
          const winter = ['spoil', 'council'].includes(t.stage.k) && t.waiting.includes(t.me) && !window.__had.includes(t.stage.k)
          window.__hold = t.stage.k === 'over' ? 'over' : winter ? t.stage.k : house ? house[0] : card ? card.kind : null"""
        for pg in t.phones:
            only = ready if pg is host else "window.__hold = null"
            pg.evaluate(f"window.__had = []; window.__hold = null; setInterval(async () => {{ if (window.__hold || window.__busy) return; {only}; if (window.__hold) return; window.__busy = true; await ({MOVE})(); window.__busy = false }}, 70)")
        done, shots = [], set()

        def once(pg, name):
            if name not in shots:
                shots.add(name)
                pg.wait_for_timeout(400)
                t.shot(pg, name)

        while len(done) < 7 or not {"spoil", "council"} <= set(done):
            host.wait_for_function("window.__hold", timeout=60_000)
            what = host.evaluate("window.__hold")
            if what == "over":
                once(host, "65-over")
                host.evaluate("window.__sg.send({ type: 'start' })")
                t.until(host, "v.table.stage.k === 'setup'")
                host.evaluate("window.__hold = null")
                continue
            seq, tb = t.view(host)["seq"], t.view(host)["table"]
            print(what, "in turn", tb["n"])
            if what in ("spoil", "council"):
                winter(t, host, once, set())
            elif what in HOUSES:
                host.get_by_role("button", name="House", exact=True).click()
                once(host, "62-houses")
                host.locator(".gm-cards li", has_text=HOUSES[what]).first.get_by_role("button", name="Choose a farm").click()
                host.locator(".gm-spot").first.locator("circle").click()
                once(host, f"62-{what}")
                host.get_by_role("button", name="Build it here").click()
                t.until(host, f"Object.values(v.table.farms).some((f) => f.seat === v.table.me && f.house === '{what}')")
            else:
                host.get_by_role("button", name="Favours (").click()
                once(host, "63-favours")
                card = host.locator(".gm-cards li", has_text=FAVOURS[what]).first
                use = card.get_by_role("button", name="Call it in")
                if not use.count():  # of no use right now
                    host.get_by_role("button", name="Close").click()
                    host.evaluate(f"window.__had.push('{what}'); window.__hold = null")
                    continue
                use.click()
                if what == "frog":
                    once(host, "63-frog")
                    card.locator(".gm-pickgood:enabled").first.click()
                elif what in ("path", "kneissl"):
                    host.locator(".gm-spot").first.locator("circle").click()
                    once(host, f"63-{what}")
                    host.get_by_role("button", name="Build it here" if what == "path" else "Off you go").click()
                t.until(host, "v.table.played && v.table.stage.k === 'main'")
                once(host, f"64-{what}")
            t.until(host, f"v.seq > {seq}")
            done.append(what)
            host.evaluate(f"window.__had.push('{what}'); window.__hold = null")


if PART != "village":
    game()
if PART != "game":
    village()
