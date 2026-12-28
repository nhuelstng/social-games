"""Almabtrieb with twelve people: twelve tabs of one browser, no bots, one lap.

With WEBRTC=1 every player is an isolated browser session that finds the others through the real
signaling (N=4 is enough); then it also checks that guests hear each other directly.

Needs the dev server. Only the host draws (in software, coarsely); it also prints what
a picture costs in the thick of it. Env: SG_BASE, N, W and H for the host's window during the race, SHOTS=<dir>.

  uv run --with playwright python e2e/kart_twelve.py
"""
import os
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
N = int(os.environ.get("N", "12"))
WEBRTC = os.environ.get("WEBRTC") == "1"
SIZE = {"width": int(os.environ.get("W", 390)), "height": int(os.environ.get("H", 780))}
LOCAL = "" if WEBRTC else "local&"
GL = ["--disable-features=WebRtcHideLocalIpsWithMdns", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
expect.set_options(timeout=30_000)
errors: list[str] = []

with sync_playwright() as p:
    browser = p.chromium.launch(args=GL)

    def session():
        c = browser.new_context(bypass_csp=True, viewport={"width": 390, "height": 780})
        c.set_default_timeout(90_000)
        return c

    room = session()
    host = room.new_page()
    host.on("pageerror", lambda e: errors.append(str(e)))
    host.goto(f"{BASE}?{LOCAL}gfx=low#/kart")
    host.wait_for_timeout(900)
    host.fill("input", "Mara")
    host.get_by_role("button", name="Create a room").click()
    host.wait_for_selector(".kt-players")
    code = host.evaluate("__sg.snapshot().view.code")
    pages = [host]
    for i in range(1, N):
        g = (session() if WEBRTC else room).new_page()
        g.set_viewport_size({"width": 340, "height": 400})  # small: they all draw on the same few cores
        g.emulate_media(reduced_motion="reduce")
        g.on("pageerror", lambda e: errors.append(str(e)))
        g.goto(f"{BASE}?{LOCAL}gfx=off#/{code}/kart")
        if i == 1:  # the name is remembered per tab
            g.wait_for_selector("input")
        g.fill("input", f"Gast {i}")
        g.get_by_role("button", name=f"Join room {code}").click()
        g.wait_for_selector(".kt-players")
        g.get_by_role("button", name="I’m ready").click()
        pages.append(g)
    print("everybody is in")
    host.bring_to_front()
    expect(host.locator(".kt-players li")).to_have_count(N)
    expect(host.get_by_text("Everybody’s ready")).to_be_visible()
    host.get_by_role("radio", name="1", exact=True).click()
    if SHOTS:
        host.locator(".kt-players").scroll_into_view_if_needed()
        host.screenshot(path=f"{SHOTS}/twelve-room.png")
    host.get_by_role("button", name="Start the race").click()
    for g in pages:
        g.wait_for_function("window.__kart?.runtime.ms > 300")
        g.evaluate("__kart.runtime.autopilot = true")
    host.set_viewport_size(SIZE)
    host.wait_for_timeout(2500)
    print("in the thick of it:", host.evaluate("({...__kart.scene.stats(), place: __kart.runtime.order().indexOf(__kart.runtime.mine) + 1, near: __kart.runtime.shown.filter((k) => Math.hypot(k.x - __kart.runtime.kart.x, k.z - __kart.runtime.kart.z) < 32).length})"))
    print("ms of host logic per frame:", host.evaluate("(() => { const t = performance.now(); for (let i = 0; i < 60; i++) __kart.runtime.host.step(__kart.runtime.ms + i / 60, {}); return (performance.now() - t) / 60 })()"))
    if SHOTS:
        host.screenshot(path=f"{SHOTS}/twelve-race.png")
    heard = pages[1].evaluate("__kart.runtime.direct.size")
    print("guests heard directly by a guest:", heard)
    assert heard == N - 2
    host.wait_for_function("__sg.snapshot().view.race.results !== null", timeout=150_000)
    for g in (host, pages[-1]):
        expect(g.locator(".kt-board li")).to_have_count(max(N, 8))  # bots fill up to eight
    if SHOTS:
        host.screenshot(path=f"{SHOTS}/twelve-results.png")
    res = host.evaluate("__sg.snapshot().view.race.results.map((r) => [r.ms, r.points])")
    print("results:", res)
    assert all(ms is not None for ms, _ in res)

assert not errors, errors
print("ok")
