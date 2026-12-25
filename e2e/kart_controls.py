"""Almabtrieb: who steers with what, and how loud it is. Four drivers on one screen:
keyboard, arrow keys and two gamepads; swapped in the garage, changed during the race.

Needs the dev server. The gamepads are simulated in the page; with PADS=real the second one
is a virtual device of the system (Linux, passwordless sudo, see vpad.py). Env: SG_BASE, SHOTS=<dir>.

  uv run --with playwright python e2e/kart_controls.py
"""
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
REAL = os.environ.get("PADS") == "real"
GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
errors: list[str] = []
expect.set_options(timeout=20_000)

# Listens in on everything that goes to the loudspeaker.
EAR = """() => {
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !window.EAR) {
      window.EAR = this.context.createAnalyser()
      EAR.fftSize = 2048
      connect.call(this, EAR)
    }
    return connect.call(this, to, ...rest)
  }
}"""
# Whatever the system has, and simulated ones in the places left.
FAKE = """(n) => {
  const real = navigator.getGamepads.bind(navigator)
  const pad = (index) => ({index, connected: true, id: 'Microsoft X-Box 360 pad (STANDARD GAMEPAD)', axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))})
  const taken = real().findIndex(Boolean)
  window.PADS = [0, 1, 2].filter(i => i !== taken).slice(0, n).map(pad)
  navigator.getGamepads = () => { const all = [...real()]; for (const p of PADS) all[p.index] = p.connected ? p : null; return all }
  return [...PADS.map(p => p.index), ...(taken < 0 ? [] : [taken])]
}"""
BUTTON = {"a": 0, "b": 1, "lb": 4, "rb": 5, "rt": 7, "start": 9}


class Pads:
    """Two gamepads, 0 and 1. `names` is what the game calls them."""

    def __init__(self, page):
        self.page, self.real = page, None
        if REAL:
            self.real = subprocess.Popen(["sudo", "-n", "python3", str(Path(__file__).with_name("vpad.py"))], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
            assert self.real.stdout.readline().strip() == "ready", "no virtual gamepad: is sudo allowed, is there a /dev/uinput?"

    def show(self):
        if self.real:
            # Browsers hide gamepads until a button is pressed.
            self.page.evaluate("navigator.getGamepads()")
            self.page.wait_for_timeout(1000)
            for _ in range(2):
                self.tap(1, "lb")
        at = self.page.evaluate(FAKE, 1 if self.real else 2)
        assert len(at) == 2, "the browser does not see the virtual gamepad"
        self.names = [f"Gamepad {i + 1}" for i in at]

    def set(self, pad, what, v):
        if self.real and pad == 1:
            return self.say(f"{what} {v}")
        self.page.evaluate("([p, i, v]) => PADS[p].buttons[i].pressed = !!v", [pad, BUTTON[what], v])

    def there(self, pad, on):
        return self.say("back" if on else "gone") if self.real and pad == 1 else self.page.evaluate("([p, on]) => PADS[p].connected = on", [pad, on])

    def say(self, line):
        self.real.stdin.write(line + "\n")
        self.real.stdin.flush()
        assert self.real.stdout.readline().strip() == "ok"

    def tap(self, pad, what="a"):
        self.set(pad, what, 1)
        self.page.wait_for_timeout(250)
        self.set(pad, what, 0)
        self.page.wait_for_timeout(150)

    def close(self):
        if self.real:
            self.real.stdin.close()
            self.real.wait()


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{SHOTS}/{name}.png")


def loudness(page):
    """The loudest moment within two seconds."""
    return page.evaluate("""async () => {
      const d = new Float32Array(2048); let top = 0
      for (let i = 0; i < 40; i++) { EAR.getFloatTimeDomainData(d); for (const x of d) top = Math.max(top, Math.abs(x)); await new Promise(r => setTimeout(r, 50)) }
      return top }""")


with sync_playwright() as p:
    ctx = p.chromium.launch(args=GL).new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    page.set_default_timeout(90_000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(f"({EAR})()")
    page.goto(f"{BASE}?local&gfx=off")
    page.wait_for_timeout(900)
    for _ in range(8):
        page.locator(".cw-slot.game").nth(2).click()
        page.wait_for_timeout(500)
        if page.locator(".cw-info h2").inner_text() == "Almabtrieb":
            break
    page.locator(".cw-play").click()
    page.fill("input", "Mara")
    page.get_by_role("button", name="Create a room").click()
    page.wait_for_selector(".kt-maps button")
    pads = Pads(page)
    try:
        pads.show()
        # Two more on the keyboard and the pads: choosing or just pressing a button.
        add = page.get_by_role("button", name="Add a driver on this screen")
        add.click()
        page.locator(".kt-option", has_text="Arrow keys").click()
        for n in (0, 1):
            add.click()
            page.wait_for_timeout(200)
            pads.tap(n)
        row = lambda n: page.locator(".kt-hand").nth(n)
        for n, what in enumerate(["W A S D", "Arrow keys", *pads.names]):
            expect(row(n)).to_contain_text(what)
        expect(row(2)).to_contain_text("X-Box 360 pad")

        # The dot moves for whoever holds the thing, and for nobody else.
        live = "[...document.querySelectorAll('.kt-live')].map(e => e.dataset.is || '')"
        pads.set(1, "rt", 1)
        page.wait_for_function(f"{live}.join() === ',,,gas'")
        pads.set(1, "rt", 0)
        page.keyboard.down("ArrowLeft")
        page.wait_for_function(f"{live}.join() === ',steer,,'")
        page.keyboard.up("ArrowLeft")
        page.keyboard.down("KeyW")
        page.wait_for_function(f"{live}.join() === 'gas,,,'")
        page.keyboard.up("KeyW")
        shot(page, "hands-garage")

        # Driver 3 wants the gamepad of driver 4: they swap.
        row(2).click()
        shot(page, "hands-pick")
        page.locator(".kt-option", has_text=pads.names[1]).click()
        expect(row(2)).to_contain_text(pads.names[1])
        expect(row(3)).to_contain_text(pads.names[0])

        # Sound: effects off, then listen to the music alone.
        page.get_by_role("button", name="Menu").click()
        music, fx = page.get_by_role("slider", name="Music"), page.get_by_role("slider", name="Effects")
        expect(music).to_have_value("60")
        shot(page, "menu")
        fx.focus()
        page.keyboard.press("Home")
        page.get_by_role("button", name="Stay").click()
        page.get_by_role("radio", name="1", exact=True).click()
        page.get_by_role("button", name="Start the race").click()
        page.wait_for_function("window.__kart?.runtime.ms > 500")
        heard = {}
        for level in (100, 60, 20, 0):
            page.get_by_role("button", name="Menu").click()
            music.focus()
            page.keyboard.press("End")
            for _ in range((100 - level) // 5):
                page.keyboard.press("ArrowLeft")
            expect(music).to_have_value(str(level))
            page.get_by_role("button", name="Back to the race").click()
            page.wait_for_timeout(1200)
            heard[level] = round(loudness(page), 4)
        print("music slider -> peak at the loudspeaker:", heard)
        assert heard[100] > heard[60] > heard[20] > heard[0] and heard[0] < 0.001, heard

        # Everybody moves their own kart.
        speeds = "__kart.all.map(c => +c.input.gas).join('')"
        for down, up, who in [
            (lambda: page.keyboard.down("KeyW"), lambda: page.keyboard.up("KeyW"), "1000"),
            (lambda: page.keyboard.down("ArrowUp"), lambda: page.keyboard.up("ArrowUp"), "0100"),
            (lambda: pads.set(1, "rt", 1), lambda: pads.set(1, "rt", 0), "0010"),
            (lambda: pads.set(0, "rt", 1), lambda: pads.set(0, "rt", 0), "0001"),
        ]:
            down()
            page.wait_for_function(f"{speeds} === '{who}'")
            up()
            page.wait_for_function(f"{speeds} === '0000'")

        # In the middle of the race driver 2 moves over to I J K L.
        page.get_by_role("button", name="Menu").click()
        page.get_by_role("button", name="Controls").click()
        shot(page, "hands-race")
        row(1).click()
        page.locator(".kt-option", has_text="I J K L").click()
        expect(row(1)).to_contain_text("I J K L")
        page.get_by_role("button", name="Back to the race").click()
        page.keyboard.down("KeyI")
        page.wait_for_function(f"{speeds} === '0100'")
        page.keyboard.up("KeyI")
        page.keyboard.down("ArrowUp")  # now part of whatever is left, so Mara's
        page.wait_for_function(f"{speeds} === '1000'")
        page.keyboard.up("ArrowUp")

        # A gamepad dies; its driver goes on with the number pad.
        pads.there(1, False)
        expect(page.get_by_text("Gamepad lost")).to_be_visible()
        shot(page, "hands-lost")
        page.get_by_role("button", name="Menu").click()
        page.get_by_role("button", name="Controls").click()
        expect(row(2)).to_contain_text("not connected")
        row(2).click()
        page.locator(".kt-option", has_text="Number pad").click()
        page.get_by_role("button", name="Back to the race").click()
        expect(page.get_by_text("Gamepad lost")).to_have_count(0)
        page.keyboard.down("Numpad8")
        page.wait_for_function(f"{speeds} === '0010'")
        page.keyboard.up("Numpad8")

        # All of it survives a reload.
        page.reload()
        page.wait_for_function("window.__kart?.runtime.ms > 0")
        page.keyboard.down("KeyI")
        page.wait_for_function(f"{speeds} === '0100'")
        page.keyboard.up("KeyI")
        page.get_by_role("button", name="Menu").click()
        expect(music).to_have_value("0")
        expect(page.locator(".kt-vol output").first).to_have_text("off")

        # Somebody else's device has its own volume.
        other = ctx.browser.new_context().new_page()
        other.goto(f"{BASE}?local&gfx=off")
        assert other.evaluate("localStorage.getItem('sg:kart:music')") is None
    finally:
        pads.close()

assert not errors, json.dumps(errors, indent=1)
print("ok")
