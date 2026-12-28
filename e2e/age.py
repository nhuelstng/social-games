"""The age notice: on the page of every game, and once in the room for whoever comes straight in.
Also: the licences are there, and the renamed games answer to both of their addresses.

  uv run --with playwright python e2e/age.py        (Env: SG_BASE, SHOTS=<dir>)
"""
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
SRC = Path(__file__).parent.parent / "src/ui"
IDS = ["imposter", "schafkopf", "kart", *sorted(p.parent.name for p in SRC.glob("*/info.tsx"))]
expect.set_options(timeout=15_000)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    errors = []

    def phone(lang="en"):
        pg = browser.new_context(bypass_csp=True, viewport={"width": 390, "height": 780}, locale=lang).new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        return pg

    def shot(pg, name):
        if SHOTS:
            Path(SHOTS).mkdir(parents=True, exist_ok=True)
            pg.screenshot(path=f"{SHOTS}/{name}.png")

    pg = phone()
    for game in IDS:
        pg.goto("about:blank")
        pg.goto(f"{BASE}?local#/{game}")
        link = pg.get_by_role("button", name=re.compile(r"^Age rating: (6\+|12\+|all)$"))
        create, box = pg.get_by_role("button", name="Create a room").bounding_box(), link.bounding_box()
        assert box["y"] + box["height"] < create["y"], f"{game}: has to be read before the game starts"
        shot(pg, f"page-{game}")
        link.click()
        sheet = pg.get_by_role("dialog", name="Age rating")
        expect(sheet).to_contain_text(re.compile(r"(For all ages\.|For ages (6|12) and up: .+\.)\s*Our own assessment"))
        if game in ("tatort", "gmoa"):
            shot(pg, f"sheet-{game}")
        sheet.get_by_role("button", name="Got it").click()
        expect(sheet).to_have_count(0)

    # Seen on the page: not again in the room.
    pg.goto("about:blank")
    pg.goto(f"{BASE}?local#/imposter")
    pg.get_by_label("Your name").fill("Mara")
    pg.get_by_role("button", name="Create a room").click()
    expect(pg.get_by_text("Mara").first).to_be_visible()
    assert not pg.locator(".age-note").count()
    room = re.search(r"#/([A-Z]{4})/", pg.url)[1]

    # In German the three links still fit.
    for w in (360, 390):
        de = phone("de")
        de.set_viewport_size({"width": w, "height": 780})
        de.goto(f"{BASE}?local#/tatort")
        de.get_by_role("button", name="Altersempfehlung: 12+").click()
        shot(de, f"sheet-de-{w}")
        de.get_by_role("dialog").get_by_role("button").last.click()
        shot(de, f"page-de-{w}")

    # Straight into a room with a name from before: there.
    for lang, words in (("en", "For ages 12 and up: murder"), ("de", "Ab 12 Jahren: Mord")):
        guest = phone(lang)
        guest.goto(BASE)
        guest.evaluate("localStorage.setItem('sg:name', JSON.stringify('Ben')); sessionStorage.setItem('sg:name', JSON.stringify('Ben'))")
        guest.goto("about:blank")
        guest.goto(f"{BASE}?local#/{room[:3]}X/mord")
        expect(guest.locator(".age-note")).to_contain_text(words)
        guest.wait_for_timeout(600)
        shot(guest, f"note-{lang}")
        expect(guest.locator(".age-note")).to_have_count(0)
        guest.reload()
        guest.wait_for_timeout(1000)
        assert not guest.locator(".age-note").count(), "once is enough"

    # Both addresses, and the licences.
    for old, new, name in (("tatort", "mord", "Mord am Stammtisch"), ("bavaria", "kinireich", "Kinireich")):
        for path in (old, new):
            pg.goto("about:blank")
            pg.goto(f"{BASE}?local#/{path}")
            expect(pg.get_by_role("heading", name=name)).to_be_visible()
    pg.goto("about:blank")
    pg.goto(f"{BASE}#/impressum")
    with pg.expect_popup() as tab:
        pg.get_by_role("link", name="Licences of the fonts and software").click()
    text = tab.value.locator("body").inner_text()
    assert "SIL OPEN FONT LICENSE" in text and "Permission is hereby granted" in text
    assert not errors, errors
    browser.close()
print("OK")
