"""Links: to the menu, to a game, to a room. And what the back button makes of them.

Needs the dev server. Env: SG_BASE, SHOTS=<dir>.

  uv run --with playwright python e2e/links.py
"""
import os
import re
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
GAMES = {"imposter": "Zuagroast", "schafkopf": "Schafkopf", "kart": "Almabtrieb", "geheimrat": "Geheimrat", "stille-post": "Stille Post",
         "wolpertinger": "Wolpertinger", "schmarrn": "Schmarrn", "kuchlchaos": "Kuchlchaos", "gwand": "Gwand", "wiesn": "Ozapft", "hock": "Hock di her"}
errors: list[str] = []
expect.set_options(timeout=15_000)

with sync_playwright() as p:
    browser = p.chromium.launch()

    def phone(w=390, h=780):
        ctx = browser.new_context(bypass_csp=True, viewport={"width": w, "height": h}, permissions=["clipboard-read", "clipboard-write"])
        ctx.add_init_script("delete Navigator.prototype.share")  # copy instead of opening the system's sheet
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        return pg

    title = lambda pg: pg.locator("h1.title")

    # A link to every game opens that game, and its share button copies the very same link.
    for w, h in ((390, 780), (360, 640), (1280, 800)):
        pg = phone(w, h)
        for game, name in GAMES.items():
            link = f"{BASE}?local#/{game}"
            pg.goto(link)
            expect(title(pg)).to_have_text(name)
            expect(pg).to_have_title(f"{name} · Social games")
            share = pg.get_by_role("button", name="Share this game")
            assert pg.evaluate("document.documentElement.scrollWidth") == w, (game, w)
            if SHOTS:
                pg.screenshot(path=f"{SHOTS}/{w}-{game}.png")
            # The rules are there before anybody has opened a room.
            pg.get_by_role("button", name="How to play").click()
            rules = pg.get_by_role("dialog", name="How to play")
            pg.wait_for_function("document.querySelector('.pt-rules').innerText.length > 300")
            rules.get_by_role("button", name="Got it").click()
            expect(rules).to_have_count(0)
            if w == 390:
                share.click()
                expect(pg.get_by_role("button", name="Link copied")).to_be_visible()
                assert pg.evaluate("navigator.clipboard.readText()") == link

    # From the menu: the address follows, and back leads back.
    pg = phone()
    pg.goto(f"{BASE}?local")
    expect(pg.get_by_text("What shall we play?")).to_be_visible()
    pg.get_by_role("button", name="Schafkopf", exact=True).click()
    expect(title(pg)).to_have_text("Schafkopf")
    expect(pg).to_have_url(re.compile(r"#/schafkopf$"))
    pg.go_back()
    expect(pg.get_by_text("What shall we play?")).to_be_visible()

    # The group decides what hangs on the wall, and the clock only picks from that.
    signs = pg.locator(".fz")
    every = signs.count()
    pg.get_by_role("radio", name="10 or more").click()
    assert 0 < signs.count() < every, (signs.count(), every)
    expect(pg.get_by_role("button", name="Schafkopf", exact=True)).to_have_count(0)
    names = set(pg.locator(".fz-name").all_text_contents())
    pg.get_by_role("button", name="Turn the clock").click()
    expect(pg.get_by_role("button", name="Play it")).to_be_visible(timeout=8_000)
    assert pg.locator(".mn-said h2").inner_text() in names
    pg.get_by_role("radio", name="Any").click()
    assert signs.count() == every
    pg.go_forward()
    expect(title(pg)).to_have_text("Schafkopf")

    # A room: back leaves it open, forward returns to the seat, leaving ends at the game's page.
    pg.get_by_placeholder("e.g. Mara").fill("Mara")
    pg.get_by_role("button", name="Create a room").click()
    expect(pg).to_have_url(re.compile(r"#/[A-Z]{4}/schafkopf$"))
    pg.wait_for_function("__sg.snapshot()?.view")
    room, code = pg.url, pg.evaluate("__sg.code")
    pg.go_back()
    expect(pg.get_by_text("What shall we play?")).to_be_visible()
    assert pg.evaluate("__sg.code") is None
    pg.go_forward()
    pg.wait_for_function("c => __sg.snapshot()?.view?.code === c", arg=code)

    guest = pg.context.new_page()
    guest.goto(f"{BASE}?local#/{code}")  # an old link without the game
    expect(title(guest)).to_have_text("Join a game")
    expect(guest.get_by_role("button", name="Share this game")).to_have_count(0)
    guest.get_by_placeholder("e.g. Mara").fill("Jonas")
    guest.get_by_role("button", name=f"Join room {code}").click()
    pg.wait_for_function("__sg.snapshot().view.players.length === 2")
    guest.reload()
    guest.wait_for_function("__sg.snapshot()?.view?.players.length === 2")
    # Another link in the same tab leads out of the room.
    guest.evaluate("location.hash = '#/gwand'")
    expect(title(guest)).to_have_text("Gwand")
    guest.evaluate("h => location.hash = h", room.partition("#")[2])
    guest.wait_for_function("c => __sg.snapshot()?.view?.code === c", arg=code)
    guest.get_by_role("button", name="Leave").click()
    guest.get_by_role("button", name="Leave the room").click()
    expect(title(guest)).to_have_text("Schafkopf")
    expect(guest).to_have_url(re.compile(r"#/schafkopf$"))

assert not errors, errors
print("ok")
