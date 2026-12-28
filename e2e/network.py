"""The network check on the start page: this machine's own network, and three that are made worse.
What a strict router does to it is tested in netlab.py.

  SG_BASE=http://localhost:5173/social-games/ uv run --with playwright python e2e/network.py
Env: SHOTS=<dir>, W and H.
"""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
SIZE = {"width": int(os.environ.get("W", 390)), "height": int(os.environ.get("H", 780))}
ONE_ADDRESS = """class extends EventTarget {
  createDataChannel() {} close() {}
  async setLocalDescription() {
    this.onicecandidate({ candidate: { candidate: 'candidate:1 1 udp 1 203.0.113.5 5000 typ srflx raddr 0.0.0.0 rport 0' } })
    this.onicecandidate({ candidate: null })
  }
}"""
errors = []


def check(browser, name, verdict, party, live, script=None, relays=True, online=True):
    ctx = browser.new_context(bypass_csp=True, viewport=SIZE)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    sockets = []
    pg.on("websocket", lambda ws: ws.url.startswith("wss://") and sockets.append(ws.url))  # not Vite’s own
    if script:
        pg.add_init_script(script)
    # A relay that opens and one that hangs up at once, without the real ones.
    pg.route_web_socket(lambda url: url.startswith("wss://"), lambda ws: None if relays else ws.close())
    pg.goto(BASE)
    button = pg.locator(".mn-net")
    expect(button).to_have_text("Check my network")
    pg.wait_for_timeout(800)
    assert not sockets, "it asked without being asked"
    if not online:
        ctx.set_offline(True)
    if SHOTS:
        pg.screenshot(path=f"{SHOTS}/net-{name}-0.png")
    button.click()
    sheet = pg.get_by_role("dialog", name="Network check")
    expect(sheet).to_be_visible()
    expect(button).to_have_attribute("data-verdict", verdict, timeout=20_000)
    rows = sheet.locator("li b")
    expect(rows).to_have_text([party, live])
    assert pg.evaluate("document.documentElement.scrollWidth") <= SIZE["width"]
    if SHOTS:
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{SHOTS}/net-{name}.png")
    sheet.get_by_role("button", name="Got it").click()
    expect(sheet).to_have_count(0)
    if SHOTS:
        pg.screenshot(path=f"{SHOTS}/net-{name}-9.png")
    if not online:
        ctx.set_offline(False)
        expect(button).to_have_text("Check my network")  # what it said is no longer true
    ctx.close()
    print("ok", name)


with sync_playwright() as p:
    b = p.chromium.launch()
    good = f"window.RTCPeerConnection = {ONE_ADDRESS}"
    check(b, "good", "good", "should work", "should work", good)
    check(b, "no-udp", "detour", "should work", "may not work", "delete window.RTCPeerConnection")
    check(b, "blocked", "blocked", "won’t work", "won’t work", good, relays=False)
    check(b, "offline", "offline", "won’t work", "won’t work", good, online=False)
    b.close()
assert not errors, errors
print("OK")
