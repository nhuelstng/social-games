"""Stille Post, a whole game over the real UI: four phones write, draw with real
pointer events, describe, one phone reloads in the middle of its drawing, then the
letters are opened, reactions fly, edelweiss are given, a letter is saved.

  SG_BASE=http://localhost:5202/social-games/ SHOTS=/tmp/shots uv run --with playwright python e2e/stille-post.py
"""
import math
import re

from party import Table, expect

NAMES = ["Niclas", "Mara", "Jonas", "Leni", "Korbinian"]


def stroke(pg, box, points):
    """One line with the mouse; points are 0..1 of the paper."""
    xy = [(box["x"] + x * box["width"], box["y"] + y * box["height"]) for x, y in points]
    pg.mouse.move(*xy[0])
    pg.mouse.down()
    for x, y in xy[1:]:
        pg.mouse.move(x, y, steps=2)
    pg.mouse.up()


def ring(cx, cy, r, ry=None, n=28, a0=0.0, a1=1.0):
    return [(cx + r * math.cos((a0 + (a1 - a0) * i / n) * math.tau), cy + (ry or r) * math.sin((a0 + (a1 - a0) * i / n) * math.tau)) for i in range(n + 1)]


def cow(pg, tag=0):
    box = pg.locator(".sp-board").bounding_box()
    pick = lambda name: pg.get_by_role("radio", name=name, exact=True).click()
    stroke(pg, box, ring(0.45, 0.5, 0.24, 0.15))
    stroke(pg, box, ring(0.75, 0.34, 0.1, 0.09))
    for x in (0.28, 0.38, 0.54, 0.62):
        stroke(pg, box, [(x, 0.62), (x + 0.01, 0.7), (x, 0.8)])
    stroke(pg, box, [(0.21, 0.47), (0.12, 0.4), (0.1, 0.55), (0.06, 0.62)])
    stroke(pg, box, [(0.69, 0.27), (0.64, 0.18), (0.7, 0.2)])
    stroke(pg, box, [(0.8, 0.26), (0.87, 0.18), (0.8, 0.19)])
    pick("Broad")
    pick("Brown")
    stroke(pg, box, [(0.36, 0.44), (0.42, 0.47), (0.38, 0.52), (0.44, 0.54)])
    pick("Pink")
    stroke(pg, box, [(0.73, 0.38), (0.78, 0.38)])
    pick("Green")
    stroke(pg, box, [(0.03, 0.84), (0.3, 0.82), (0.6, 0.85), (0.97, 0.83)])
    pick("Yellow")
    stroke(pg, box, ring(0.14 + tag * 0.05, 0.14, 0.05))
    pick("Medium")
    pick("Red")
    stroke(pg, box, [(0.4, 0.33), (0.47, 0.2), (0.55, 0.33), (0.4, 0.33)])


with Table("Stille Post", NAMES) as t:
    t.host.get_by_role("radio", name="Relaxed").click()
    t.until(t.host, "v.settings.pace === 'relaxed'")
    t.shot(t.host, "02-lobby", full=True)
    t.shot(t.phones[1], "03-lobby-guest")
    t.host.get_by_role("button", name="Hand out the paper").click()

    texts = ["A cow on a surfboard in the English Garden", None, "Grandma overtakes a sports car on her sledge", "Two dumplings getting married", None]
    for pg, text in zip(t.phones, texts):
        expect(pg.locator(".sp-hand")).to_be_visible()
        if text:
            pg.locator(".sp-hand").fill(text)
        else:
            pg.locator(".sp-idea").first.click()
    t.shot(t.host, "04-write")
    t.shot(t.phones[1], "05-write-idea")
    t.host.get_by_role("button", name="Send it off").click()
    t.host.wait_for_timeout(450)
    t.shot(t.host, "06-fly")
    t.host.wait_for_timeout(1300)
    t.shot(t.host, "07-office")
    for pg in t.phones[1:]:
        pg.get_by_role("button", name="Send it off").click()

    # ---- drawing
    t.until(t.host, "v.round.step === 1")
    t.host.wait_for_timeout(500)
    t.shot(t.host, "08-arrival")
    t.host.wait_for_timeout(1500)
    t.shot(t.host, "09-draw-empty")
    for i, pg in enumerate(t.phones):
        cow(pg, i)
    t.shot(t.host, "10-draw")
    # the rubber, undo, and the safety step
    pg = t.host
    ink = lambda pg: pg.evaluate("Object.entries(sessionStorage).find(([k]) => k.startsWith('sp:'))[1]")
    whole = ink(pg)
    pg.get_by_role("button", name="Rubber").click()
    stroke(pg, pg.locator(".sp-board").bounding_box(), [(0.2, 0.5), (0.7, 0.5)])
    t.shot(pg, "11-rubbed")
    assert ink(pg) != whole
    pg.get_by_role("button", name="Undo").click()
    assert ink(pg) == whole
    pg.get_by_role("button", name="Start over").click()
    t.shot(pg, "12-sure")
    pg.get_by_role("button", name="Really start over?").click()
    assert ink(pg) == ""
    pg.get_by_role("button", name="Undo").click()
    assert ink(pg) == whole
    # fingers: one draws, a pinch leaves nothing, a hand put down later changes nothing
    pg = t.phones[3]
    box = pg.locator(".sp-board").bounding_box()
    cdp = pg.context.new_cdp_session(pg)
    count = lambda: (ink(pg).count("|") + 1) if ink(pg) else 0

    def touch(kind, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": box["x"] + x * box["width"], "y": box["y"] + y * box["height"], "id": i} for i, x, y in points]})

    n = count()
    touch("touchStart", (0, 0.1, 0.9))
    for i in range(1, 12):
        touch("touchMove", (0, 0.1 + i * 0.03, 0.9 - (i % 2) * 0.04))
    pg.wait_for_timeout(200)
    touch("touchStart", (0, 0.43, 0.86), (1, 0.8, 0.95))
    touch("touchMove", (0, 0.5, 0.9), (1, 0.6, 0.5))
    touch("touchEnd")
    assert count() == n + 1, "a finger and a resting hand should make one line"
    after = ink(pg)
    touch("touchStart", (0, 0.3, 0.3))
    touch("touchStart", (0, 0.3, 0.3), (1, 0.7, 0.7))
    for i in range(1, 6):
        touch("touchMove", (0, 0.3 + i * 0.02, 0.3), (1, 0.7 - i * 0.02, 0.7))
    touch("touchEnd")
    assert ink(pg) == after, "a pinch left a line"
    t.shot(pg, "12b-touch")
    pg = t.host
    # nothing scrolls while drawing
    assert pg.evaluate("document.documentElement.scrollHeight - innerHeight") <= 1, "the drawing screen scrolls"
    # a reload brings the drawing back
    pg = t.phones[2]
    before = ink(pg)
    pg.reload()
    expect(pg.locator(".sp-board")).to_be_visible(timeout=60_000)
    pg.wait_for_timeout(300)
    assert ink(pg) == before, "the drawing is gone after a reload"
    t.shot(pg, "13-reloaded")
    # and so does the host's copy, when this phone has forgotten everything
    pg.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    t.until(pg, "v.round.work.task.saved")
    pg.evaluate("Object.keys(sessionStorage).filter(k => k.startsWith('sp:')).forEach(k => sessionStorage.removeItem(k))")
    pg.reload()
    expect(pg.locator(".sp-board")).to_be_visible(timeout=60_000)
    pg.wait_for_function("Object.entries(sessionStorage).some(([k, v]) => k.startsWith('sp:') && v.length > 100)", timeout=15_000)
    assert ink(pg) == before, "the host's copy is not what was drawn"
    # thrown away is thrown away, even if the host still has a copy
    pg.get_by_role("button", name="Start over").click()
    pg.get_by_role("button", name="Really start over?").click()
    pg.wait_for_timeout(3500)
    assert ink(pg) == "", "the host's copy came back"
    pg.get_by_role("button", name="Undo").click()
    assert ink(pg) == before
    for pg in t.phones:
        pg.get_by_role("button", name="Send it off").click()

    # ---- describing
    t.until(t.host, "v.round.step === 2")
    t.host.wait_for_timeout(1700)
    for i, pg in enumerate(t.phones):
        expect(pg.locator(".sp-sheet-wait")).to_have_count(0, timeout=10_000)
        pg.locator(".sp-hand").fill(["A sad horse watches the sunrise", "A dog with a party hat", "The cow is late for school", "A very round goat under a red tent", "Somebody parked a table in a field"][i])
    t.shot(t.host, "14-describe")
    for pg in t.phones:
        pg.get_by_role("button", name="Send it off").click()
    t.until(t.host, "v.round.step === 3")
    for i, pg in enumerate(t.phones):
        expect(pg.locator(".sp-board")).to_be_visible()
        cow(pg, i)
        pg.get_by_role("button", name="Send it off").click()
    t.until(t.host, "v.round.step === 4")
    late = t.join("Zenzi")
    expect(late.locator(".sp-boxes")).to_be_visible(timeout=20_000)
    t.shot(late, "15-late")
    # the host closes the stop: one has a draft, one has nothing at all
    for i, pg in enumerate(t.phones[:5]):
        expect(pg.locator(".sp-hand")).to_be_visible()
        if i < 4:
            pg.locator(".sp-hand").fill(f"The end of the world, seen by {NAMES[i]}")
    t.phones[1].get_by_role("button", name="Finish the letter").click()
    t.host.get_by_role("button", name="Host", exact=True).click()
    t.shot(t.host, "16-host-menu")
    t.host.get_by_role("button", name="Close this stop now").click()

    # ---- the reveal
    t.until(t.host, "v.round.phase === 'reveal'")
    order = [s["id"] for s in t.view(t.host)["round"]["seats"]]
    phone = {t.view(pg)["me"]: pg for pg in t.phones}
    for c, owner in enumerate(order):
        pg = phone[owner]
        other = next(p for p in t.phones[1:5] if p is not pg)
        pg.wait_for_timeout(900)
        if c == 0:
            t.shot(pg, "20-sealed-mine")
            t.shot(other, "21-sealed")
        for k in range(5):
            pg.locator(".sp-next").click()
            t.until(other, f"v.round.show.shown === {k + 1}")
            if k == 1 and c == 0:
                pg.wait_for_timeout(1500)
                t.shot(other, "22-replay")
                other.get_by_role("button", name="Laugh").click()
                pg.get_by_role("button", name="Love it").click()
                late.get_by_role("button", name="Cheers").click()
                pg.wait_for_timeout(500)
                t.shot(other, "23-reactions")
                assert other.locator(".sp-sky span").count() >= 3, "reactions did not arrive"
            expect(pg.locator(".sp-next")).to_be_enabled(timeout=12_000)
            if c == 0 and k in (1, 2):
                pg.wait_for_timeout(700)
                t.shot(pg, f"24-page-{k}")
            if c == 1 and k == 2:
                # a reload in the middle of the reveal: all pages are back
                other.reload()
                other.wait_for_function("document.querySelectorAll('.sp-link').length === 3", timeout=60_000)
                expect(other.locator(".sp-sheet-wait")).to_have_count(0, timeout=10_000)
        for i, p in enumerate(t.phones):
            p.locator("button.sp-like").nth((i + c) % 2).click()
        t.until(t.host, "v.round.show.links.reduce((n, l) => n + l.likes, 0) === 6")
        if c == 0:
            t.host.wait_for_timeout(500)
            t.shot(pg, "25-liked", full=True)
            other.evaluate("scrollTo(0, 0)")
            t.shot(other, "26-open-top")
            other.get_by_role("button", name="Save this letter").click()
            expect(other.locator(".sp-keep-view img")).to_be_visible(timeout=15_000)
            t.shot(other, "27-keep")
            with other.expect_download() as d:
                other.get_by_text("Download", exact=True).click()
            assert re.match(r"stille-post-.*\.png", d.value.suggested_filename)
            import os
            if os.environ.get("SHOTS"):
                d.value.save_as(os.environ["SHOTS"] + "/28-letter.png")
            other.get_by_role("button", name="Close", exact=True).click()
        pg.locator(".sp-next").click()

    # ---- prizes
    t.until(t.host, "v.round.phase === 'awards'")
    assert len(t.view(t.host)["round"]["end"]["awards"]) >= 5
    t.host.wait_for_timeout(2600)
    assert t.host.evaluate("scrollY") == 0, "the prize-giving does not start at the top"
    t.shot(t.host, "30-prizes")
    t.shot(t.phones[1], "31-prizes", full=True)
    # the late one saves a letter
    late.locator(".sp-letters button").first.click()
    expect(late.locator(".sp-keep-view img")).to_be_visible(timeout=15_000)
    t.host.get_by_role("button", name="Another round").click()
    t.until(late, "v.round.phase === 'work' && v.round.work.task")
    t.host.get_by_role("button", name="Host", exact=True).click()
    t.host.get_by_role("button", name="Back to the lobby").click()
    t.until(late, "!v.round")
