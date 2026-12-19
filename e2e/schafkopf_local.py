# End-to-end: one Schafkopf hand with 4 tabs (?local BroadcastChannel mode).
# Picks Schafkopf on the dial, creates a room, three friends join by link,
# everyone plays through the UI until the result. Screenshots go to $OUT.
import os, re
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE", "http://localhost:5173/social-games/?local")
OUT = os.environ.get("OUT", "/tmp")
W, H = int(os.environ.get("W", 390)), int(os.environ.get("H", 844))
errors = []

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2 if W < 600 else 1)

    def page(name):
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        pg.on("console", lambda m: m.type == "error" and errors.append(f"{name} console: {m.text}"))
        return pg

    host = page("host")
    host.goto(BASE); host.wait_for_timeout(1200)
    host.locator(".cw-slot.game").nth(1).click(); host.wait_for_timeout(700)
    expect(host.locator(".cw-info h2")).to_have_text("Schafkopf")
    host.screenshot(path=f"{OUT}/sk-00-menu.png")
    host.get_by_role("button", name="Play").click()
    host.screenshot(path=f"{OUT}/sk-01-home.png")
    host.get_by_placeholder("e.g. Mara").fill("Anna")
    host.get_by_role("button", name="Create a room").click()
    code = host.locator(".room-code").inner_text().strip()
    assert "/schafkopf" in host.url, host.url
    link = f"{BASE}#/{code}/schafkopf"
    players = [host]
    for n in ["Bert", "Cilli", "Done"]:
        pg = page(n); pg.goto(link); pg.wait_for_timeout(300)
        if n == "Bert": pg.screenshot(path=f"{OUT}/sk-02-invited.png")
        pg.get_by_placeholder("e.g. Mara").fill(n)
        pg.get_by_role("button", name=f"Join room {code}").click()
        players.append(pg)
    expect(host.locator(".sk-seats .slip:not(.empty)")).to_have_count(4, timeout=8000)
    host.get_by_role("radio", name="Play a Ramsch").click()
    host.wait_for_timeout(300)
    host.screenshot(path=f"{OUT}/sk-03-lobby.png", full_page=True)
    players[1].screenshot(path=f"{OUT}/sk-04-lobby-guest.png", full_page=True)
    host.get_by_role("button", name="Deal the cards").click()

    # knock: Anna knocks, the rest don't
    for i, pg in enumerate(players):
        expect(pg.get_by_role("button", name="Knock")).to_be_visible(timeout=8000)
        if i == 0: pg.screenshot(path=f"{OUT}/sk-05-knock.png")
        pg.get_by_role("button", name="Knock" if i == 0 else "No", exact=True).click()

    # bidding: whoever is asked first announces the first game offered, everyone else passes
    announced = False
    for _ in range(12):
        host.wait_for_timeout(250)
        turn = [pg for pg in players if pg.locator(".sk-bid").count()]
        if not turn: break
        pg = turn[0]
        chips = pg.locator(".sk-bid .chip")
        if not announced and chips.count():
            chips.first.click()
            pg.screenshot(path=f"{OUT}/sk-06-bid.png")
            pg.locator(".sk-bid .btn.primary").click()
            announced = True
        else:
            pg.locator(".sk-bid .btn:not(.primary)").click()

    # play all tricks through the UI
    shot = 0
    for _ in range(80):
        if host.locator(".sk-result").count(): break
        moved = False
        for i, pg in enumerate(players):
            cards = pg.locator(".sk-hand-card:not([disabled])")
            if cards.count():
                if shot < 3 and i == 0:
                    pg.screenshot(path=f"{OUT}/sk-07-play-{shot}.png"); shot += 1
                cards.first.click(); moved = True
                pg.wait_for_timeout(120)
                break
        if not moved: host.wait_for_timeout(300)
    for pg in players: expect(pg.locator(".sk-result")).to_be_visible(timeout=8000)
    host.screenshot(path=f"{OUT}/sk-08-result.png")
    print("result:", host.locator(".sk-result h2").inner_text())

    # reload a guest: same seat, same scores
    before = players[2].locator(".sk-deltas").inner_text()
    players[2].reload()
    expect(players[2].locator(".sk-result")).to_be_visible(timeout=10000)
    assert players[2].locator(".sk-deltas").inner_text() == before
    players[1].get_by_role("button", name="Next game").click()
    expect(host.get_by_role("button", name="Knock")).to_be_visible(timeout=8000)
    host.screenshot(path=f"{OUT}/sk-09-next.png")
    b.close()

print("errors:", errors)
assert not errors, errors
print("OK")
