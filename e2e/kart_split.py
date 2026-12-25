"""Almabtrieb on split screens: three drivers on one device race two on another.

Host device: arrow keys, WASD and a (simulated) gamepad. Guest device: the same
keyboard split between two. With WEBRTC=1 the devices are two isolated browsers.
Needs the dev server. Env: SG_BASE, SHOTS=<dir>.

  uv run --with playwright python e2e/kart_split.py
"""
import json
import os
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
WEBRTC = os.environ.get("WEBRTC") == "1"
QUERY = "?gfx=off" if WEBRTC else "?local&gfx=off"
GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-features=WebRtcHideLocalIpsWithMdns"]
PAD = """() => {
  window.PAD = {index: 2, connected: true, id: 'test', axes: [0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))}
  navigator.getGamepads = () => [null, null, PAD]
}"""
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


def inputs(page):
    return page.evaluate("__kart.all.map(c => [c.input.gas, Math.round(c.input.steer)])")


with sync_playwright() as p:
    size = {"width": 1280, "height": 720}
    first = p.chromium.launch(args=GL).new_context(viewport=size)
    host = watch(first.new_page(), "host")
    host.goto(f"{BASE}{QUERY}")
    host.wait_for_timeout(900)  # the dial swings in first
    for _ in range(8):
        host.locator(".cw-slot.game").nth(2).click()
        host.wait_for_timeout(500)
        if host.locator(".cw-info h2").inner_text() == "Almabtrieb":
            break
    host.locator(".cw-play").click()
    host.fill("input", "Mara")
    host.get_by_role("button", name="Create a room").click()
    host.wait_for_selector(".kt-pick img")
    code = host.evaluate("__sg.snapshot().view.code")
    host.locator(".kt-maps button", has_text="Rauhnacht").click()
    host.wait_for_function("__sg.snapshot().view.settings.map === 'rauhnacht'")

    # Second driver takes the arrow keys, the third just presses a button on a gamepad.
    host.evaluate(PAD)
    add = host.get_by_role("button", name="Add a driver on this screen")
    add.click()
    host.locator(".kt-option", has_text="Arrow keys").click()
    host.get_by_label("Name").fill("Beni")
    host.get_by_label("Name").press("Enter")
    expect(host.get_by_role("tab", name="Beni")).to_be_visible()
    add.click()
    expect(host.locator(".kt-option", has_text="Beni has this")).to_be_disabled()
    host.evaluate("PAD.buttons[3].pressed = true")
    expect(host.locator(".kt-hand").nth(2)).to_contain_text("Gamepad 3")
    host.evaluate("PAD.buttons[3].pressed = false")
    # The stick picks that driver's character, nobody else's.
    before = host.evaluate("__sg.snapshot().view.picks")
    host.evaluate("PAD.axes[0] = 1")
    host.wait_for_function("b => JSON.stringify(__sg.snapshot().view.picks) !== JSON.stringify(b)", arg=before)
    host.evaluate("PAD.axes[0] = 0")
    after = host.evaluate("__sg.snapshot().view.picks")
    assert [k.partition("#")[2] for k in after if after[k] != before[k]] == ["2"]
    host.get_by_role("tab", name="Mara").click()
    expect(host.locator(".kt-hand").nth(0)).to_contain_text("W A S D")

    other = p.chromium.launch(args=GL).new_context(viewport=size) if WEBRTC else first
    guest = watch(other.new_page(), "guest")
    guest.goto(f"{BASE}{QUERY}#/{code}/kart")
    guest.fill("input", "Jonas")
    guest.get_by_role("button", name=f"Join room {code}").click()
    guest.wait_for_selector(".kt-pick img", timeout=45_000)
    guest.get_by_role("button", name="Add a driver on this screen").click()
    guest.locator(".kt-option", has_text="W A S D").click()
    expect(host.locator(".kt-players li")).to_have_count(5)
    expect(host.locator(".kt-players li", has_text="with Jonas")).to_have_count(1)
    host.get_by_role("radio", name="1", exact=True).click()
    shot(host, "split-garage")

    host.get_by_role("button", name="Start the race").click()
    for page, n in ((host, 3), (guest, 2)):
        page.wait_for_function("window.__kart?.runtime.ms > 300", timeout=30_000)
        expect(page.locator(".kt-pane")).to_have_count(n)

    # Every hand moves its own kart and no other.
    host.keyboard.down("KeyW")
    host.keyboard.down("KeyA")
    host.keyboard.down("ArrowRight")
    host.evaluate("PAD.buttons[7].pressed = true")
    host.wait_for_function("__kart.all[0].input.steer < -0.9 && __kart.all[1].input.steer > 0.9")
    assert inputs(host) == [[True, -1], [False, 1], [True, 0]], inputs(host)
    guest.keyboard.down("ArrowUp")
    guest.wait_for_function("__kart.runtime.drivers[0].kart.v > 5")
    assert guest.evaluate("__kart.all[1].input.gas") is False
    for k in ("KeyW", "KeyA", "ArrowRight"):
        host.keyboard.up(k)
    guest.keyboard.up("ArrowUp")

    # A reload in the middle of the race brings both back with their own keys.
    guest.reload()
    guest.wait_for_function("window.__kart?.runtime.ms > 0 && __kart.runtime.slots.length > 0", timeout=45_000)
    expect(guest.locator(".kt-pane")).to_have_count(2)
    guest.keyboard.down("KeyW")
    guest.wait_for_function("__kart.all[1].input.gas && !__kart.all[0].input.gas")
    guest.keyboard.up("KeyW")

    # An unplugged gamepad is noticed.
    host.evaluate("PAD.connected = false")
    expect(host.get_by_text("Gamepad lost")).to_be_visible()
    host.evaluate("PAD.connected = true")
    expect(host.get_by_text("Gamepad lost")).to_have_count(0)

    # The engine is silent unless someone wants it.
    host.get_by_role("button", name="Menu").click()
    expect(host.get_by_role("switch", name="Engine sound")).not_to_be_checked()
    host.get_by_role("button", name="Back to the race").click()

    for page in (host, guest):
        page.evaluate("__kart.runtime.autopilot = true")
    host.wait_for_timeout(3000)
    # Both devices see everybody in the same place. Several looks, because a busy test machine stalls now and then.
    look = "__kart.runtime.shown.map(k => Math.round((k.lap - 1) * 1030 + k.s))"
    looks = []
    for _ in range(7):
        a, c = host.evaluate(look), guest.evaluate(look)
        looks.append(max(abs(x - y) for x, y in zip(a, c)))
        host.wait_for_timeout(500)
    print("karts apart by at most, in m:", looks)
    assert sorted(looks)[3] < 10, looks

    host.wait_for_function("__sg.snapshot().view.race.results !== null", timeout=180_000)
    for page, n in ((host, 3), (guest, 2)):
        expect(page.locator(".kt-board li")).to_have_count(8)
        expect(page.locator(".kt-board li.me")).to_have_count(n)
    shot(host, "split-results")
    v = host.evaluate("__sg.snapshot().view")
    res = [(v["race"]["racers"][r["racer"]], r) for r in v["race"]["results"]]
    print("results:", [(x["name"], r["ms"], r["points"]) for x, r in res])
    assert all(r["ms"] for x, r in res if not x["bot"])
    # Start on the gamepad gets the next race going.
    host.wait_for_timeout(300)
    host.evaluate("PAD.buttons[9].pressed = true")
    guest.wait_for_function("__sg.snapshot().view.race.n === 2")

assert not errors, json.dumps(errors, indent=1)
print("ok")
