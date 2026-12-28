"""Joining when devices can't connect directly (VPN, guest Wi-Fi, strict routers).

Four isolated browsers whose WebRTC finds no way to each other play a hand of Schafkopf over
the public relays; one reloads in between, and the host goes to the menu and back. A kart room
says that it needs a direct connection. Needs internet and the dev server. Env: SG_BASE, SHOTS=<dir>.

  uv run --with playwright python e2e/detour.py
"""
import os, time
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
# Relay-only without a relay server: signaling works as always, but no connection ever comes up.
BLOCK = """(() => { const R = RTCPeerConnection
  window.RTCPeerConnection = class extends R { constructor(c) { super({ ...c, iceServers: [], iceTransportPolicy: 'relay' }) } } })()"""
SNAP = "(() => { const s = window.__sg?.snapshot(); return s && { status: s.status, detour: s.detour, players: s.view?.players.filter(p => p.connected).length } })()"
errors = []


def until(page, js, what, seconds=30):
    end = time.time() + seconds
    while time.time() < end:
        if page.evaluate(js):
            return
        page.wait_for_timeout(200)
    raise AssertionError(f"{what}: {page.evaluate(SNAP)}")


with sync_playwright() as p:
    b = p.chromium.launch()

    def device(name):
        pg = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
        pg.add_init_script(BLOCK)
        pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        return pg

    def host(game):
        pg = device("Anna")
        pg.goto(BASE + "#/" + game)
        pg.get_by_placeholder("e.g. Mara").fill("Anna")
        pg.get_by_role("button", name="Create a room").click()
        until(pg, "location.hash.split('/').length === 3", "room")
        return pg

    def join(link, name):
        pg = device(name)
        pg.goto(link)
        pg.get_by_placeholder("e.g. Mara").fill(name)
        pg.get_by_role("button", name="Join room").click()
        return pg

    anna = host("schafkopf")
    t = time.time()
    table = [anna] + [join(anna.url, n) for n in ["Bert", "Cilli", "Done"]]
    for pg in table:
        until(pg, f"({SNAP})?.players === 4", "all four at the table")
    assert all(pg.evaluate(SNAP)["detour"] for pg in table[1:]), "that was a direct connection"
    print(f"four at the table after {time.time() - t:.1f}s")

    anna.get_by_role("button", name="Deal the cards").click()
    for pg in table:
        pg.get_by_role("button", name="No", exact=True).click(timeout=10_000)
    announced, end, reloaded = False, time.time() + 90, False
    while not anna.locator(".sk-result").count():
        assert time.time() < end, "the hand never ended"
        for pg in table:
            if pg.locator(".sk-bid").count():
                chips = pg.locator(".sk-bid .chip")
                if not announced and chips.count():
                    chips.first.click()
                    pg.locator(".sk-bid .btn.primary").click()
                    announced = True
                else:
                    pg.locator(".sk-bid .btn:not(.primary)").click()
                pg.wait_for_timeout(500)
            elif pg.locator(".sk-hand-card:not([disabled])").count():
                pg.locator(".sk-hand-card:not([disabled])").first.click()
                pg.wait_for_timeout(500)
                if not reloaded:
                    reloaded = True
                    table[2].reload()
                    until(table[2], f"({SNAP})?.status === 'connected'", "back after a reload")
        anna.wait_for_timeout(50)
    for pg in table:
        expect(pg.locator(".sk-result")).to_be_visible(timeout=10_000)
    print("a whole hand played")
    if SHOTS:
        table[1].screenshot(path=f"{SHOTS}/detour-schafkopf.png")

    anna.go_back()
    anna.wait_for_timeout(2000)
    anna.go_forward()
    until(anna, f"({SNAP})?.players === 4", "everybody again after the host was in the menu")
    print("host left and came back")
    for pg in table:
        pg.context.close()

    anna = host("kart")
    bert = join(anna.url, "Bert")
    expect(bert.locator(".no-fast-lane")).to_be_visible(timeout=40_000)
    if SHOTS:
        bert.screenshot(path=f"{SHOTS}/detour-kart.png")
    b.close()

assert not errors, errors
print("OK")
