"""The music in the rooms: off until somebody asks, one tap on, another style, still there
on the next screen, gone when leaving or when the page is hidden; and in the kart's own menu.
Listens to what goes to the loudspeaker, so "on" means that something can be heard.

  SG_BASE=http://localhost:5173/social-games/ uv run --with playwright python e2e/music.py
Env: SHOTS=<dir>, W and H.
"""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
SIZE = {"width": int(os.environ.get("W", 390)), "height": int(os.environ.get("H", 780))}
GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
errors: list[str] = []
expect.set_options(timeout=20_000)

# Every context gets an ear next to its loudspeaker.
EAR = """() => {
  window.EARS = []
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      const ear = this.context.createAnalyser()
      ear.fftSize = 2048
      connect.call(this, ear)
      EARS.push(ear)
    }
    return connect.call(this, to, ...rest)
  }
}"""


def loud(pg, ms=2500):
    """The loudest moment in that time."""
    return pg.evaluate("""async (ms) => {
      const d = new Float32Array(2048), end = performance.now() + ms; let top = 0
      while (performance.now() < end) {
        for (const e of EARS) if (e.context.state === 'running') { e.getFloatTimeDomainData(d); for (const x of d) top = Math.max(top, Math.abs(x)) }
        await new Promise((r) => setTimeout(r, 40))
      }
      return top }""", ms)


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=f"{SHOTS}/{name}.png")


def fits(pg, name):
    wide = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    assert wide <= 1, f"{name} is {wide}px wider than the screen"
    bar = pg.locator(".topbar, .sk-bar").first
    assert bar.bounding_box()["height"] < 72, f"{name}: the top bar has wrapped"


def room(pg, game):
    pg.goto(f"{BASE}?local&gfx=off#/{game}")
    pg.get_by_placeholder("e.g. Mara").fill("Mara")
    pg.get_by_role("button", name="Create a room").click()
    pg.wait_for_function("window.__sg?.snapshot()?.view", timeout=45_000)


with sync_playwright() as p:
    browser = p.chromium.launch(args=GL)
    ctx = browser.new_context(bypass_csp=True, viewport=SIZE, has_touch=True, device_scale_factor=2)
    ctx.add_init_script(f"({EAR})()")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    fetched = []
    pg.on("request", lambda r: "/music/" in r.url and fetched.append(r.url.split("/")[-1].split("?")[0]))

    # Nothing by itself, and nothing fetched that is not needed.
    room(pg, "schmarrn")
    pg.mouse.click(20, 300)
    assert loud(pg, 1200) == 0
    assert not any("jukebox" in f or "instruments" in f for f in fetched), fetched
    note = pg.get_by_role("button", name="Turn music on")
    expect(note).to_be_visible()
    fits(pg, "schmarrn")
    shot(pg, "music-off")

    # One tap.
    note.click()
    expect(pg.get_by_role("dialog", name="Music")).to_be_visible()
    expect(pg.get_by_text("Now playing")).to_be_visible()
    level = loud(pg)
    assert 0.005 < level < 0.6, level
    shot(pg, "music-panel")
    what = pg.get_by_label("What to play")
    title = pg.locator(".mu-now b")
    what.select_option("fuchs")
    expect(title).to_have_text("Da Fuchs geht um")
    assert loud(pg) > 0.005
    what.select_option("stubn")
    expect(title).to_have_text(__import__("re").compile("Kachelofen|schneibt|Bach"))
    was = title.inner_text()
    pg.get_by_role("button", name="Next piece").click()
    expect(title).not_to_have_text(was)

    # Another screen of the same room: the same piece goes on.
    was = title.inner_text()
    pg.get_by_role("button", name="Back to the game").click()
    pg.get_by_role("button", name="Rules").click()
    pg.get_by_role("button", name="Got it").click()
    expect(pg.get_by_role("button", name="Music is on")).to_be_visible()
    assert loud(pg) > 0.005
    pg.get_by_role("button", name="Music is on").click()
    assert title.inner_text() == was

    # Hidden: still. (Headless pages are never really hidden, so the page is told so.)
    hide = "(h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }"
    pg.evaluate(hide, True)
    pg.wait_for_timeout(300)
    assert loud(pg, 800) == 0
    pg.evaluate(hide, False)
    assert loud(pg) > 0.005
    pg.get_by_role("button", name="Back to the game").click()

    # Leaving ends it; the next room remembers, and needs only a touch.
    pg.get_by_role("button", name="Leave", exact=True).click()
    pg.get_by_role("button", name="Close the room").click()
    pg.wait_for_timeout(1500)
    assert loud(pg, 1000) == 0
    for game in ("imposter", "schafkopf", "geheimrat", "wolpertinger"):
        room(pg, game)
        expect(pg.get_by_role("button", name="Music is on")).to_be_visible()
        fits(pg, game)
        shot(pg, f"music-{game}")
        pg.mouse.click(8, 400)
        pg.wait_for_timeout(700)
        assert loud(pg) > 0.005, game
    pg.get_by_role("button", name="Music is on").click()
    pg.get_by_role("button", name="Turn it off").click()
    pg.wait_for_timeout(900)
    assert loud(pg, 1000) == 0
    pg.get_by_role("button", name="Back to the game").click()

    # The kart keeps its own switch, and the dance its own band.
    room(pg, "plattln")
    expect(pg.locator(".mu-note")).to_have_count(0)
    room(pg, "kart")
    expect(pg.locator(".mu-note")).to_have_count(0)
    pg.wait_for_selector(".kt-maps button")
    pg.get_by_role("button", name="Menu").first.click()
    piece = pg.get_by_label("What to play")
    expect(piece).to_have_value("oompah")
    piece.select_option("halbe")
    pg.wait_for_timeout(1200)
    assert loud(pg) > 0.005
    piece.scroll_into_view_if_needed()
    shot(pg, "music-kart")
    pg.wait_for_timeout(4000)
    assert loud(pg, 800) == 0
    # The same piece during the race, and nothing at all with both sliders down.
    pg.get_by_label("Effects").fill("0")
    pg.get_by_role("button", name="Stay").click()
    pg.get_by_role("button", name="Start the race").click()
    pg.wait_for_function("window.__kart?.runtime?.ms > 1500", timeout=60_000)
    assert loud(pg) > 0.005
    pg.get_by_role("button", name="Menu").first.click()
    pg.get_by_label("Music").fill("0")
    pg.wait_for_timeout(600)
    assert loud(pg, 1000) < 0.002
    browser.close()

assert not errors, errors
print("OK music")
