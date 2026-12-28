"""The Impressum: two clicks from everywhere, unreadable until opened, and nobody else asked for anything on the way.

Needs a build or dev server that got IMPRESSUM_NAME, IMPRESSUM_ADDRESS and IMPRESSUM_MAIL. Give the test the
same three (made-up ones will do). Env: SG_BASE, SHOTS=<dir>.

  uv run --with playwright python e2e/impressum.py
"""
import os
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
WHO = [os.environ["IMPRESSUM_NAME"], *os.environ["IMPRESSUM_ADDRESS"].splitlines(), os.environ["IMPRESSUM_MAIL"]]
HOME = urlparse(BASE).netloc
errors: list[str] = []
expect.set_options(timeout=15_000)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])

    def phone(w=390, h=780, lang="en"):
        ctx = browser.new_context(bypass_csp=True, viewport={"width": w, "height": h}, locale=lang)
        pg = ctx.new_page()
        pg.set_default_timeout(20_000)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.strangers = []
        ask = lambda url: urlparse(url).netloc not in (HOME, "") and pg.strangers.append(url)
        pg.on("request", lambda r: ask(r.url))
        pg.on("websocket", lambda ws: "/@vite" in ws.url or ask(ws.url))
        return pg

    def shot(pg, name):
        if SHOTS:
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/{name}.png")

    def read(pg, name=None):
        """The sheet is open: everything is there as text, without scrolling. Then close it."""
        for line in WHO:
            expect(pg.locator(".legal address").get_by_text(line, exact=True)).to_be_in_viewport()
        if name:
            shot(pg, name)
        assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
        pg.keyboard.press("Escape")
        expect(pg.locator(".legal")).to_have_count(0)

    hidden = lambda pg: not any(line in pg.content() for line in WHO)

    for w, h, lang in ((390, 780, "de"), (360, 640, "en"), (320, 568, "de"), (1280, 800, "de")):
        pg = phone(w, h, lang)
        pg.goto(f"{BASE}?local")
        link = pg.get_by_role("link", name="Impressum")
        link.scroll_into_view_if_needed()
        assert hidden(pg)
        shot(pg, f"menu-{w}")
        link.click()
        read(pg, f"sheet-{w}")
        pg.goto(f"{BASE}?local#/schafkopf")
        link.scroll_into_view_if_needed()
        a, b = link.bounding_box(), pg.locator(".home .btn").last.bounding_box()
        assert b["y"] + b["height"] <= a["y"], (w, a, b)
        shot(pg, f"home-{w}")
        link.click()
        read(pg)
        # A link from outside.
        pg.goto("about:blank")
        pg.goto(f"{BASE}?local#/impressum")
        read(pg)
        assert pg.evaluate("location.hash") == ""
        assert not pg.strangers, pg.strangers
        assert not pg.context.cookies()

    # In every kind of room: "Rules" (the race: "Menu"), then the link. The room stays.
    for game, first in (("imposter", "Rules"), ("schafkopf", "Rules"), ("geheimrat", "Rules"), ("boazn", "Rules"), ("stille-post", "Rules"), ("kart", "Menu")):
        pg = phone()
        pg.goto(f"{BASE}?local&gfx=off#/{game}")
        pg.locator("input").first.fill("Mara")
        pg.get_by_role("button", name="Create a room").click()
        button = pg.get_by_role("button", name=first, exact=True)
        button.click()
        link = pg.get_by_role("link", name="Impressum")
        link.scroll_into_view_if_needed()
        shot(pg, f"room-{game}")
        link.click()
        read(pg, f"room-sheet-{game}")
        expect(link).to_be_visible()  # the sheet underneath is still open
        assert pg.evaluate("__sg.snapshot().status") == "connected"
        assert not pg.strangers, (game, pg.strangers)
        fonts = pg.evaluate("[...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('\"', ''))")
        print(game, sorted(set(fonts)))

assert not errors, errors
print("ok")
