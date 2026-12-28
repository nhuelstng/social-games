"""Almabtrieb, a whole race: host + guest + six bots.

Both players are tabs of one browser; with WEBRTC=1 they are two isolated
browsers that find each other through the real signaling and talk over WebRTC.

Needs the dev server. Rendering is switched off for the guest because CI and VM
machines draw WebGL in software. Env: SG_BASE, SHOTS=<dir> for screenshots.

  uv run --with playwright python e2e/kart_local.py
"""
import json
import os
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
WEBRTC = os.environ.get("WEBRTC") == "1"
COURSE = os.environ.get("COURSE")  # name on the card, e.g. Sudhaus
QUERY = "?gfx=off" if WEBRTC else "?local&gfx=off"
GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-features=WebRtcHideLocalIpsWithMdns"]
errors: list[str] = []
expect.set_options(timeout=20_000)


def watch(page, who):
    page.set_default_timeout(90_000)  # software rendering takes its time
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: errors.append(f"{who}: {m.text}") if m.type == "error" and "ERR_" not in m.text and "WebSocket" not in m.text else None)
    return page


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{SHOTS}/{name}.png")


def view(page):
    return page.evaluate("window.__sg.snapshot()?.view")


with sync_playwright() as p:
    b = p.chromium.launch(args=GL)
    phone = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True)
    host = watch(phone.new_page(), "host")
    host.goto(f"{BASE}{QUERY}")
    host.locator(".fz", has_text="Almabtrieb").click()
    host.fill("input", "Mara")
    host.get_by_role("button", name="Create a room").click()
    host.wait_for_selector(".kt-pick img")
    code = view(host)["code"]

    other = p.chromium.launch(args=GL).new_context(bypass_csp=True, viewport={"width": 390, "height": 780}) if WEBRTC else phone
    guest = watch(other.new_page(), "guest")
    guest.goto(f"{BASE}{QUERY}#/{code}/kart")
    guest.fill("input", "Jonas")
    guest.get_by_role("button", name=f"Join room {code}").click()
    guest.wait_for_selector(".kt-pick img", timeout=45_000)
    # The host's driver is taken, everything else is free.
    expect(guest.get_by_role("radio", name="Mara")).to_be_disabled()
    guest.get_by_role("radio", name="Da Kini").click()
    guest.get_by_role("radio", name="Bulldog").click()
    host.get_by_role("radio", name="1", exact=True).click()
    expect(host.locator(".kt-players li")).to_have_count(2)
    host.wait_for_function("Object.values(__sg.snapshot().view.picks).some(p => p.driver === 'kini' && p.vehicle === 'bulldog')")
    shot(host, "garage")

    # A new name reaches everybody, also from the menu, and the host sees who is ready.
    guest.locator(".kt-seat input").fill("Jonas II")
    guest.keyboard.press("Enter")
    expect(host.locator(".kt-players")).to_contain_text("Jonas II")
    host.get_by_role("button", name="Menu").click()
    host.locator(".kt-sheet .kt-field input").fill("Wirtin")
    shot(host, "menu")
    host.get_by_role("button", name="Stay").click()
    expect(guest.locator(".kt-players")).to_contain_text("Wirtin")
    expect(host.locator(".kt-actions")).to_contain_text("0 of 1 ready")
    guest.get_by_role("button", name="I’m ready").click()
    expect(host.locator(".kt-actions")).to_contain_text("Everybody’s ready")
    expect(host.locator(".kt-ready")).to_have_count(1)
    expect(host.get_by_text("Everybody’s ready")).to_be_in_viewport()
    expect(guest.get_by_text("Waiting for Wirtin to start")).to_be_in_viewport()
    assert host.evaluate("getComputedStyle(document.querySelector('.kt-hostnote')).position") == "static"  # not the look of the countdown
    shot(host, "ready")
    shot(guest, "guest")
    # The new name survives a reload.
    guest.reload()
    guest.wait_for_selector(".kt-pick img", timeout=45_000)
    expect(host.locator(".kt-players")).to_contain_text("Jonas II")

    if COURSE:
        host.locator(".kt-maps button", has_text=COURSE).click()
    host.get_by_role("button", name="Start the race").click()
    for page in (host, guest):
        page.wait_for_function("window.__kart?.runtime.ms > 500", timeout=30_000)

    # Nobody touches anything: the kart stays on the line, and the game says how to go.
    speed = "Math.abs(__kart.runtime.kart.v)"
    host.wait_for_function("__kart.runtime.ms > 3000")
    assert host.evaluate(speed) < 1, "the kart drives without gas: " + host.evaluate("JSON.stringify([__kart.runtime.ms, __kart.runtime.kart, __kart.runtime.slots[0]])")
    expect(host.get_by_text("Push your left thumb forward to drive")).to_be_visible()

    # Touch: left thumb forward drives, sideways steers, letting go rolls out.
    cdp = phone.new_cdp_session(host)
    touch = lambda t, pts: cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [{"x": x, "y": y, "id": i} for i, x, y in pts]})
    # The stick stays where it is, also when the thumb lands beside it or wanders off.
    middle = lambda: host.evaluate("(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('.kt-stick').getBoundingClientRect())")
    x, y = middle()
    touch("touchStart", [(0, x + 50, y - 30)])
    host.wait_for_function("__kart.controls.input.gas && __kart.controls.input.steer > 0.5")
    touch("touchMove", [(0, x, y - 30)])
    host.wait_for_function("__kart.controls.input.gas && __kart.controls.input.steer === 0")
    host.wait_for_function(f"{speed} > 8")
    shot(host, "driving")
    touch("touchMove", [(0, x + 100, y - 30)])
    host.wait_for_function("__kart.controls.input.gas && __kart.controls.input.steer > 0.8")
    assert middle() == [x, y], "the stick moved"
    touch("touchMove", [(0, x - 20, y - 30)])
    host.wait_for_function("__kart.controls.input.steer < -0.05")
    touch("touchStart", [(0, x - 20, y - 30), (1, 260, 700)])
    host.wait_for_function("__kart.controls.input.drift")
    touch("touchEnd", [])
    host.wait_for_function("(i => !i.drift && !i.gas && Math.abs(i.steer) < 0.01)(__kart.controls.input)")
    host.wait_for_function(f"{speed} < 1", timeout=15_000)
    # The stick can change sides in the middle of a race, and everything else makes room.
    side = lambda name: (host.get_by_role("button", name="Menu").click(), host.get_by_role("radio", name=name, exact=True).check(), shot(host, f"menu-{name}"), host.get_by_role("button", name="Back to the race").click())
    side("Right")
    assert middle() == [390 - x, y], middle()
    touch("touchStart", [(0, 390 - x - 40, y - 30)])
    host.wait_for_function("__kart.controls.input.gas && __kart.controls.input.steer < -0.3 && !__kart.controls.input.drift")
    touch("touchStart", [(0, 390 - x - 40, y - 30), (1, 130, 400)])
    host.wait_for_function("__kart.controls.input.drift")
    shot(host, "right")
    touch("touchEnd", [])
    assert host.evaluate("localStorage.getItem('sg:kart:stick')") == "right"
    side("Left")
    assert middle() == [x, y], middle()
    # Keys on the same page.
    host.keyboard.down("ArrowUp")
    host.keyboard.down("ArrowLeft")
    host.wait_for_function("__kart.controls.input.gas && __kart.controls.input.steer < -0.8")
    host.keyboard.up("ArrowLeft")
    host.keyboard.up("ArrowUp")
    host.wait_for_function("!__kart.controls.input.gas")

    for page in (host, guest):
        page.evaluate("__kart.runtime.autopilot = true")
    host.wait_for_timeout(6000)
    # Both screens show the same race.
    look = "({ms: __kart.runtime.ms, s: __kart.runtime.shown.map(k => Math.round((k.lap - 1) * __kart.runtime.track.len + k.s))})"
    a, c = host.evaluate(look), guest.evaluate(look)
    drift = [abs(x - y) for x, y in zip(a["s"], c["s"])]
    print("clock apart by", round(abs(a["ms"] - c["ms"])), "ms; karts apart by at most", max(drift), "m")
    assert max(drift) < 15, (a, c)

    host.wait_for_function("__sg.snapshot().view.race.results !== null", timeout=180_000)
    for page in (host, guest):
        expect(page.locator(".kt-board li")).to_have_count(8)
    shot(guest, "results")
    v = view(guest)
    print("results:", [(v["race"]["racers"][r["racer"]]["name"], r["ms"], r["points"]) for r in v["race"]["results"]])
    host.get_by_role("button", name="Change karts").click()
    expect(guest.locator(".kt-garage")).to_be_visible()
    b.close()

assert not errors, json.dumps(errors, indent=1)
print("ok")
