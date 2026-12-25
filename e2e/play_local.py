# End-to-end: 4 phones (tabs in one browser context, ?local BroadcastChannel mode)
import sys, re
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173/social-games/?local"
import os; OUT = os.environ.get("OUT", "/tmp"); BASE = os.environ.get("BASE", BASE)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    def page(name):
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        pg.on("console", lambda m: m.type == "error" and errors.append(f"{name} console: {m.text}"))
        return pg
    host = page("host")
    host.goto(BASE); host.wait_for_timeout(1600)
    host.screenshot(path=f"{OUT}/00-menu.png")
    # the dial: a sealed slot hides Play, the mask slot brings it back
    host.locator(".cw-slot.sealed").nth(2).click(); host.wait_for_timeout(700)
    assert not host.get_by_role("button", name="Play").is_visible()
    host.screenshot(path=f"{OUT}/00-menu-sealed.png")
    host.locator(".cw-slot.game").first.click(); host.wait_for_timeout(700)
    host.get_by_role("button", name="Play").click()
    host.get_by_role("button", name="← All games").click()
    host.get_by_role("button", name="Play").click()
    host.screenshot(path=f"{OUT}/01-home.png")
    host.get_by_placeholder("e.g. Mara").fill("Niclas")
    host.get_by_role("button", name="Create a room").click()
    code = host.locator(".room-code").inner_text().strip()
    print("code", code)
    link = f"{BASE}#/{code}"  # an old link, without the game
    players = []
    for n in ["Mara", "Jonas", "Lea"]:
        pg = page(n); pg.goto(link); pg.wait_for_timeout(300)
        if n == "Mara": pg.screenshot(path=f"{OUT}/02-invited.png")
        pg.get_by_placeholder("e.g. Mara").fill(n)
        pg.get_by_role("button", name=f"Join room {code}").click()
        players.append(pg)
    for pg in players: expect(pg.locator(".room-code")).to_have_text(code, timeout=8000)
    expect(host.locator(".slip:not(.empty)")).to_have_count(4, timeout=8000)
    host.screenshot(path=f"{OUT}/03-lobby-host.png", full_page=True)
    players[0].screenshot(path=f"{OUT}/04-lobby-guest.png", full_page=True)
    host.get_by_role("button", name="Show QR").click(); host.wait_for_timeout(300)
    host.screenshot(path=f"{OUT}/05-qr.png", full_page=True)
    host.get_by_role("button", name="Hide QR").click()
    host.get_by_role("radio", name="Viecher").click()
    host.get_by_role("button", name="Start round").click()
    all_ = [host] + players
    for pg in all_: expect(pg.get_by_role("button", name="I've seen it")).to_be_visible(timeout=8000)
    host.screenshot(path=f"{OUT}/06-reveal-closed.png")
    # hold to reveal on every phone, find the imposter
    roles = {}
    for i, pg in enumerate(all_):
        r = pg.locator(".reveal"); box = r.bounding_box()
        pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2); pg.mouse.down(); pg.wait_for_timeout(150)
        roles[i] = pg.locator(".secret .role").inner_text()
        pg.screenshot(path=f"{OUT}/07-reveal-open-{i}.png")
        pg.mouse.up()
    print("roles", roles)
    assert list(roles.values()).count("Zuagroaste") == 1, roles
    for pg in all_: pg.get_by_role("button", name="I've seen it").click()
    for pg in all_: expect(pg.get_by_text("Give your clues")).to_be_visible(timeout=8000)
    host.wait_for_timeout(1200)
    host.screenshot(path=f"{OUT}/08-discuss.png")
    host.get_by_role("button", name="Start the vote now").click()
    for pg in all_: expect(pg.get_by_text("Who isn't from here?")).to_be_visible(timeout=8000)
    imp = [i for i, r in roles.items() if r == "Zuagroaste"][0]
    names = ["Niclas", "Mara", "Jonas", "Lea"]
    for i, pg in enumerate(all_):
        target = names[imp] if i != imp else names[(imp + 1) % 4]
        pg.get_by_role("radio", name=re.compile(target)).click()
        if i == 1: pg.screenshot(path=f"{OUT}/09-vote.png")
    imp_pg = all_[imp]
    expect(imp_pg.get_by_text("Dawischt!")).to_be_visible(timeout=8000)
    imp_pg.screenshot(path=f"{OUT}/10-guess.png")
    all_[(imp+1)%4].screenshot(path=f"{OUT}/11-guess-other.png")
    imp_pg.locator(".chip.big").first.click()
    for pg in all_: expect(pg.locator(".verdict")).to_be_visible(timeout=8000)
    host.screenshot(path=f"{OUT}/12-result.png", full_page=True)
    # reload a guest mid-game: should rejoin same seat
    host.get_by_role("button", name="Another round").click()
    expect(players[1].get_by_role("button", name="I've seen it")).to_be_visible(timeout=8000)
    players[1].reload()
    expect(players[1].get_by_role("button", name="I've seen it")).to_be_visible(timeout=10000)
    expect(host.locator("text=Round 2")).to_be_visible()
    # leave sheet
    players[2].get_by_role("button", name="Leave").click(); players[2].wait_for_timeout(250)
    players[2].screenshot(path=f"{OUT}/13-leave.png")
    print("OK; errors:", errors)
    b.close()
