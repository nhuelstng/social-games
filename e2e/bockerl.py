"""Bockerlbahn through the UI: drawing track by thumb, tapping a town, undo, an order,
tunnels, an express line, a reload in the middle of a plan, a late guest, the year as a show, the King, the finale.
Years that show nothing new are planned by the game's own computer player, imported from
the dev server, so SG_BASE has to be one. For the other knobs (SHOTS, WEBRTC, W, H) see party.py.
"""
from party import Table, expect

# Where a town is on this page's screen.
AT = """async (name) => {
  const { TOWNS } = await import('/social-games/src/game/bockerl/land.ts'), { pt } = await import('/social-games/src/ui/bockerl/Ground.tsx')
  const p = pt(TOWNS.find((t) => t.name === name).at), m = document.querySelector('.bk-lines').getScreenCTM()
  const q = new DOMPoint(p.x, p.y).matrixTransform(m)
  return [q.x, q.y]
}"""
# What the computer would do on this page, straight away.
MOVE = """async () => {
  const { plan, STYLES } = await import('/social-games/src/game/bockerl/bot.ts'), t = window.__sg.snapshot().view.table
  if (t && t.phase === 'plan' && !t.chairs[t.me].ready) window.__sg.send({ type: 'plan', year: t.year, ready: true, plan: plan(t, t.me, STYLES.steady, Math.random) })
}"""


def main():
    with Table("Bockerlbahn", ["Niclas", "Mara"]) as t:
        host, mara = t.phones

        def tb(pg):
            return t.view(pg)["table"]

        def at(pg, name):
            return pg.evaluate(AT, name)

        def tap(pg, name):
            x, y = at(pg, name)
            pg.mouse.click(x, y)

        def drag(pg, *names, hold=None):
            for i, name in enumerate(names):
                x, y = at(pg, name)
                pg.mouse.move(x, y, steps=1 if i == 0 else 14)
                if i == 0:
                    pg.mouse.down()
            if hold:
                t.shot(pg, hold)
            pg.mouse.up()

        def done(pg):
            pg.get_by_role("button", name="Done with").click()
            if (sure := pg.get_by_role("button", name="Yes, done anyway")).count():
                sure.click()

        t.shot(host, "02-lobby", full=True)
        host.get_by_role("button", name="Rules").click()
        host.wait_for_timeout(400)
        t.shot(host, "03-rules")
        host.get_by_role("button", name="Got it").click()
        host.get_by_role("radio", name="1", exact=True).click()
        host.get_by_role("radio", name="6 years").click()
        host.get_by_role("radio", name="no limit").click()
        host.get_by_role("button", name="Found the railways").click()
        for pg in t.phones:
            t.until(pg, "v.table?.phase === 'plan'")
        host.wait_for_timeout(500)
        t.shot(host, "10-first-year")

        # The host draws with a thumb, rubs out a bit, and takes it back.
        drag(host, "Munich", "Landshut", "Munich", "Rosenheim", hold="11-drawing")
        t.until(host, "v.table.plan?.track.length >= 1")
        track = tb(host)["plan"]["track"]
        t.shot(host, "12-drawn")
        host.get_by_role("button", name="Undo").click()
        t.until(host, "v.table.plan.track.length === 0")
        drag(host, "Munich", "Rosenheim")
        t.until(host, f"v.table.plan.track.length === {len(track)}")

        # Mara tries one section into the mountains: over the top, then a tunnel over the same line, then rather not.
        (x, y), (far, _) = at(mara, "Füssen"), at(mara, "Garmisch")

        def section():
            mara.mouse.move(x, y)
            mara.mouse.down()
            mara.mouse.move((x + far) / 2, y, steps=10)
            mara.mouse.up()

        section()
        t.until(mara, "v.table.plan?.track.length === 1 && v.table.plan.track[0].t === 0")
        t.shot(mara, "12-rack")
        dig = mara.get_by_role("button", name="Tunnels")
        dig.click()
        section()
        t.until(mara, "v.table.plan.track.length === 1 && v.table.plan.track[0].t === 1")
        t.shot(mara, "12-tunnel")
        dig.click()
        mara.get_by_role("button", name="Undo").click()
        t.until(mara, "v.table.plan.track[0].t === 0")
        mara.get_by_role("button", name="Undo").click()
        t.until(mara, "v.table.plan.track.length === 0")

        # Mara taps: a town to begin in, then where to go. She reloads, and it is all still there.
        tap(mara, "Ulm")
        expect(mara.locator(".bk-hint")).to_contain_text("You begin in Ulm")
        tap(mara, "Augsburg")
        t.until(mara, "v.table.plan?.track.length >= 2")
        plan = tb(mara)["plan"]
        assert "plan" not in str(tb(host)["chairs"])
        mara.reload()
        t.until(mara, "v.table?.plan", timeout=45_000)
        assert tb(mara)["plan"] == plan
        expect(mara.get_by_role("button", name="Undo")).to_be_enabled()

        # The express lines, an order, and a change of mind after "done"
        host.locator(".bk-order.bk-blue").click()
        t.shot(host, "13-express")
        host.get_by_role("button", name="Close", exact=True).click()
        orders = host.locator(".bk-order:not(.bk-blue)")
        orders.first.click()
        t.shot(host, "13-order")
        host.get_by_role("button", name="Close", exact=True).click()
        done(host)
        expect(host.get_by_text("Waiting for Mara")).to_be_visible()
        t.shot(host, "14-waiting")
        host.get_by_role("button", name="Change my plan").click()
        expect(host.get_by_role("button", name="Undo")).to_be_enabled()
        done(host)

        late = t.join("Lena")
        expect(late.get_by_text("You are in from the next game")).to_be_visible()
        t.shot(late, "15-late")
        t.phones.remove(late)

        done(mara)
        t.until(host, "v.table.phase === 'show'")
        host.wait_for_timeout(900)
        t.shot(host, "20-laying")
        expect(host.get_by_text("The first train ever in")).to_be_visible()
        host.wait_for_timeout(500)
        t.shot(host, "21-opening")

        seen, years = set(), 0
        while True:
            t.until(host, "v.table.phase !== 'plan'")
            v = tb(host)
            if v["phase"] == "over":
                break
            years += 1
            assert years <= 6, "the game must end"
            # The show of the year: a race if there is one.
            by = {}
            for x in v["last"]["trips"]:
                if x["path"]:
                    by.setdefault(x["order"]["id"], []).append(x)
            if any(len(x) == 1 for x in by.values()) and "solo" not in seen:
                seen.add("solo")
                expect(host.locator(".bk-say ul.wide")).to_be_visible(timeout=12_000)
                host.wait_for_timeout(1500)
                t.shot(host, "22-trains")
            if any(len(x) > 1 for x in by.values()) and "race" not in seen:
                seen.add("race")
                expect(host.get_by_text("A race for the")).to_be_visible(timeout=20_000)
                host.wait_for_timeout(1500)
                t.shot(host, "23-race")
                host.wait_for_timeout(1700)
                t.shot(host, "24-race-won")
            if v["last"]["feast"]:
                seen.add("king")
                expect(host.get_by_text("party best")).to_be_visible(timeout=60_000)
                host.wait_for_timeout(500)
                t.shot(host, "26-king")
            for pg in t.phones:
                if (skip := pg.get_by_role("button", name="Straight to the till")).count():
                    try:
                        skip.click(timeout=1500)
                    except Exception:
                        pass  # it was just over
                expect(pg.locator(".bk-ledger")).to_be_visible(timeout=15_000)
            t.shot(host, f"25-till-{years}")
            last = v["year"] > v["years"]
            for pg in t.phones:
                pg.get_by_role("button", name="Who is the railway king?" if last else "On to").click()
            if last:
                break
            t.until(host, "v.table.phase === 'plan'")
            t.until(mara, "v.table.phase === 'plan'")
            if years == 2:
                # A plan by hand: an order, its track, tunnels, a train.
                host.wait_for_timeout(400)
                n = orders.count()
                for i in range(n):
                    orders.nth(i).click()
                    lay = host.get_by_role("button", name="Lay the track")
                    if lay.count() and lay.is_enabled():
                        t.shot(host, "30-missing-track")
                        lay.click()
                        seen.add("laid")
                    send = host.locator(".bk-way").first
                    if send.count() and send.is_enabled():
                        t.shot(host, "31-send")
                        send.click()
                        expect(host.get_by_role("button", name="Call it back")).to_be_visible()
                        t.shot(host, "32-sent")
                        seen.add("sent")
                        break
                    host.get_by_role("button", name="Close", exact=True).click()
                if (close := host.get_by_role("button", name="Close", exact=True)).count():
                    close.click()
                host.get_by_role("button", name="Closer").click()
                host.wait_for_timeout(300)
                t.shot(host, "34-zoomed")
                host.get_by_role("button", name="Whole map").click()
                done(host)
            elif years == 4:
                t.shot(host, "35-middle")
            elif years == 5:
                # The King is coming: the host gives him all there is.
                host.wait_for_timeout(400)
                host.locator(".bk-order.bk-blue").first.click()
                slider = host.locator(".bk-feast input")
                slider.focus()
                slider.press("End")
                t.until(host, "v.table.plan?.feast > 0")
                t.shot(host, "36-king")
                host.get_by_role("button", name="Close", exact=True).click()
                done(host)
            for pg in t.phones:
                pg.evaluate(MOVE)

        t.until(host, "v.table.phase === 'over'")
        host.wait_for_timeout(3000)
        t.shot(host, "40-lights")
        host.wait_for_timeout(6900)
        t.shot(host, "41-king")
        expect(host.get_by_role("heading", name="railway king")).to_be_visible(timeout=15_000)
        host.wait_for_timeout(2300)
        t.shot(host, "42-result")
        t.shot(mara, "42-result-mara")
        assert "king" in seen, "he comes in the last year"
        print("seen", sorted(seen), "worth", [s["money"] for s in tb(host)["seats"]])
        host.get_by_role("button", name="Another game").click()
        t.until(late, "v.table?.me !== null && v.table?.phase === 'plan' && v.table.chairs.length === 4")


main()
