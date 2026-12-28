"""Languages: everybody picks their own, on the menu, on a game's page and in a room,
and keeps their seat. Then a round of Zuagroast, with pictures in all three.

  SG_BASE=… SHOTS=<dir> uv run --with playwright python e2e/languages.py
"""
import os

os.environ.setdefault("SHOT_LANG", "de,bar")
os.environ.setdefault("I18N", "1")
from party import BASE, Table, expect, sync_playwright  # noqa: E402

pick = lambda pg, name: pg.get_by_role("radio", name=name, exact=True).click()

with sync_playwright() as p:
    browser = p.chromium.launch()
    # What the browser speaks, until somebody chooses.
    for locale, text in (("en-GB", "All games"), ("de-DE", "Alle Spiele"), ("fr-FR", "All games")):
        pg = browser.new_context(bypass_csp=True, locale=locale).new_page()
        pg.goto(f"{BASE}?local#/imposter")
        expect(pg.locator(".back-link")).to_contain_text(text)
        assert pg.evaluate("document.documentElement.lang") == locale[:2].replace("fr", "en")
    # Chosen on the menu, kept on the next page and after a reload.
    pg = browser.new_context(bypass_csp=True, viewport={"width": 390, "height": 780}).new_page()
    pg.goto(BASE + "?local")
    pick(pg, "Boarisch")
    expect(pg.locator("h1").first).to_contain_text("Wos spuin ma?")
    pg.goto(f"{BASE}?local#/imposter")
    pg.reload()
    expect(pg.locator(".back-link")).to_contain_text("Olle Spui")
    pick(pg, "English")
    expect(pg.locator(".back-link")).to_contain_text("All games")
    browser.close()

with Table("Zuagroast", ["Niclas", "Mara", "Jonas"]) as t:
    t.shot(t.host, "02-lobby", full=True)
    # In the room: one phone turns German, nobody else does, and Mara keeps the seat.
    mara = t.phones[1]
    me = t.view(mara)["me"]
    pick(mara, "Deutsch")
    expect(mara.get_by_text("bis Niclas die Runde startet")).to_be_visible()
    t.until(mara, f"v.me === '{me}' && v.players.length === 3")
    expect(t.host.get_by_role("button", name="Start round")).to_be_enabled()
    t.host.get_by_role("button", name="Start round").click()
    expect(mara.get_by_text("Deine geheime Rolle")).to_be_visible()
    for i, pg in enumerate(t.phones):
        if i == 1:
            continue
        expect(pg.get_by_text("Your secret role")).to_be_visible()
        card = pg.get_by_role("button", name="Hold to see")
        box = card.bounding_box()
        pg.mouse.move(box["x"] + 60, box["y"] + 60)
        pg.mouse.down()
        t.shot(pg, f"03-role-{i}")
        pg.mouse.up()
    for pg, name in ((t.host, "I’ve seen it"), (t.phones[2], "I’ve seen it"), (mara, "Hab’s gesehen")):
        pg.get_by_role("button", name=name).click()
    expect(t.host.get_by_text("Give your clues")).to_be_visible()
    t.shot(t.host, "04-clues")
    t.host.get_by_role("button", name="Start the vote now").click()
    expect(t.host.get_by_text("Who isn’t from here?")).to_be_visible()
    t.shot(t.host, "05-vote")
    for pg, whom in ((t.host, "Jonas"), (t.phones[2], "Niclas"), (mara, "Jonas")):
        pg.locator(".vote, .slip, li button").filter(has_text=whom).first.click()
    t.host.wait_for_timeout(800)
    t.shot(t.host, "06-after", full=True)
