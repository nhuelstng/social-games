"""Shared set-up for the party games' end-to-end tests: a table full of phones.

  from party import Table
  with Table("Wolpertinger", ["Niclas", "Mara", "Jonas"]) as t:
      t.host.get_by_role("button", name="Start").click()
      t.view(t.phones[1])      # what that player may know
      t.shot(t.host, "lobby")  # only with SHOTS=<dir>

Phones are tabs of one browser (BroadcastChannel). With WEBRTC=1 each is its own
browser context and they find each other through the real signaling.
Env: SG_BASE, SHOTS, WEBRTC, W and H (viewport, default 390x780).
At the end it fails on any page error, and on pages that scroll sideways.
"""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
WEBRTC = os.environ.get("WEBRTC") == "1"
SIZE = {"width": int(os.environ.get("W", 390)), "height": int(os.environ.get("H", 780))}
QUERY = "" if WEBRTC else "?local"
NOISE = ("ERR_", "WebSocket", "Failed to load resource")


class Table:
    def __init__(self, game: str, names: list[str]):
        self.game, self.names, self.errors = game, names, []

    def __enter__(self):
        self.pw = sync_playwright().start()
        self.browser = self.pw.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
        self.shared = None if WEBRTC else self._context()
        self.host = self._phone(self.names[0])
        self.host.goto(BASE + QUERY)
        slot = self.host.get_by_role("button", name=self.game, exact=True)
        slot.click()
        expect(self.host.locator(".cw-info h2")).to_have_text(self.game)
        self.host.wait_for_timeout(700)  # the dial swings round
        self.shot(self.host, "00-menu")
        self.host.locator(".cw-play").click()
        self.shot(self.host, "01-home")
        self.host.get_by_placeholder("e.g. Mara").fill(self.names[0])
        self.host.get_by_role("button", name="Create a room").click()
        expect(self.host.locator(".room-code")).to_be_visible(timeout=10_000)
        v = self.view(self.host)
        self.code, self.id = v["code"], v["game"]
        self.phones = [self.host]
        for n in self.names[1:]:
            self.join(n)
        expect(self.host.locator(".slip:not(.empty)")).to_have_count(len(self.names), timeout=45_000)
        return self

    def join(self, name: str):
        """One more phone, through the invite link."""
        pg = self._phone(name)
        pg.goto(f"{BASE}{QUERY}#/{self.code}/{self.id}")
        pg.get_by_placeholder("e.g. Mara").fill(name)
        pg.get_by_role("button", name=f"Join room {self.code}").click()
        pg.wait_for_function("window.__sg?.snapshot()?.view", timeout=60_000)
        self.phones.append(pg)
        return pg

    def _context(self):
        return self.browser.new_context(viewport=SIZE, device_scale_factor=2, has_touch=True, is_mobile=SIZE["width"] < 700)

    def _phone(self, who: str):
        pg = (self.shared or self._context()).new_page()
        pg.on("pageerror", lambda e: self.errors.append(f"{who}: {e}"))
        pg.on("console", lambda m: m.type == "error" and not any(x in m.text for x in NOISE) and self.errors.append(f"{who}: {m.text}"))
        return pg

    def view(self, pg):
        return pg.evaluate("window.__sg.snapshot()?.view")

    def until(self, pg, js: str, timeout=20_000):
        """Wait until `js` (an expression over `v`, the player's view) is true."""
        pg.wait_for_function(f"(() => {{ const v = window.__sg.snapshot()?.view; return v && ({js}) }})()", timeout=timeout)

    def shot(self, pg, name: str, full=False):
        wide = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        if wide > 1:
            self.errors.append(f"{name}: page is {wide}px wider than the screen")
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True)
            pg.screenshot(path=f"{SHOTS}/{name}.png", full_page=full)

    def __exit__(self, kind, *_):
        if kind and SHOTS:
            for i, pg in enumerate(getattr(self, "phones", [self.host])):
                pg.screenshot(path=f"{SHOTS}/failed-{i}.png")
        self.browser.close()
        self.pw.stop()
        if not kind:
            assert not self.errors, self.errors
            print("OK", self.game)
