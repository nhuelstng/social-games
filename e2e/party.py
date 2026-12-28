"""Shared set-up for the party games' end-to-end tests: a table full of phones.

  from party import Table
  with Table("Wolpertinger", ["Niclas", "Mara", "Jonas"]) as t:
      t.host.get_by_role("button", name="Start").click()
      t.view(t.phones[1])      # what that player may know
      t.shot(t.host, "lobby")  # only with SHOTS=<dir>

Phones are tabs of one browser (BroadcastChannel). With WEBRTC=1 each is its own
browser context and they find each other through the real signaling.
Env: SG_BASE, SHOTS, WEBRTC, W and H (viewport, default 390x780).
SHOT_LANG=de,bar also takes every picture in those languages (00-menu.de.png) and
lists buttons whose text doesn't fit. I18N=1 lists what was on the screen in any of
the pictures without being looked up in a book (see src/lang).
At the end it fails on any page error, and on pages that scroll sideways.
"""
import json
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
WEBRTC = os.environ.get("WEBRTC") == "1"
SIZE = {"width": int(os.environ.get("W", 390)), "height": int(os.environ.get("H", 780))}
QUERY = "" if WEBRTC else "?local"
LANGS = [x for x in os.environ.get("SHOT_LANG", "").split(",") if x]
I18N = os.environ.get("I18N") == "1"
NOISE = ("ERR_", "WebSocket", "Failed to load resource")

# Texts on the screen that didn't come out of `t` or `rich`. Names are nobody's business.
LOOSE = """(names) => {
  const said = [...window.__lang.said].map((s) => s.trim()).filter((s) => s.length > 1).sort((a, b) => b.length - a.length)
  const out = new Set()
  const look = (s) => {
    let rest = s
    for (const x of [...said, ...names]) if (rest.includes(x)) rest = rest.replaceAll(x, ' ')
    if (/\\p{Ll}{2}/u.test(rest)) out.add(s.trim())
  }
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('style,script,svg defs,.lang-pick')) look(walk.currentNode.data)
  for (const e of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) if (!e.closest('.lang-pick')) for (const a of ['aria-label', 'title', 'placeholder', 'alt']) look(e.getAttribute(a) ?? '')
  return [...out]
}"""
TIGHT = """() => [...document.querySelectorAll('button, h1, h2, h3, .label, .btn')]
  .filter((e) => e.offsetParent && e.innerText.trim() && (e.scrollWidth > e.clientWidth + 2 || (getComputedStyle(e).overflowY === 'hidden' && e.scrollHeight > e.clientHeight + 3)) && getComputedStyle(e).display !== 'inline')
  .map((e) => e.innerText.trim().slice(0, 80))"""


class Table:
    def __init__(self, game: str, names: list[str]):
        self.game, self.names, self.errors = game, names, []
        self.loose, self.tight = {}, {}

    def __enter__(self):
        self.pw = sync_playwright().start()
        self.browser = self.pw.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
        self.shared = None if WEBRTC else self._context()
        self.host = self._phone(self.names[0])
        self.host.goto(BASE + QUERY)
        sign = self.host.locator(".fz", has_text=self.game).first
        expect(sign).to_be_visible()
        self.shot(self.host, "00-menu")
        sign.click()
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
        return self.browser.new_context(bypass_csp=True, viewport=SIZE, device_scale_factor=2, has_touch=True, is_mobile=SIZE["width"] < 700)

    def _phone(self, who: str):
        pg = (self.shared or self._context()).new_page()
        if LANGS or I18N:
            pg.add_init_script("window.__lang = { asked: new Set(), said: new Set() }")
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
        if I18N:
            for text in pg.evaluate(LOOSE, self.names):
                self.loose.setdefault(text, name)
        for l in LANGS:
            pg.evaluate("(l) => window.__lang.show(l)", l)
            wide = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            if wide > 1:
                self.errors.append(f"{name}: in {l} the page is {wide}px wider than the screen")
            for text in pg.evaluate(TIGHT):
                self.tight.setdefault(f"{l}: {text}", name)
            if SHOTS:
                pg.screenshot(path=f"{SHOTS}/{name}.{l}.png", full_page=full)
        if LANGS:
            pg.evaluate("window.__lang.show('en')")

    def __exit__(self, kind, *_):
        if kind and SHOTS:
            for i, pg in enumerate(getattr(self, "phones", [self.host])):
                pg.screenshot(path=f"{SHOTS}/failed-{i}.png")
        self.browser.close()
        self.pw.stop()
        if not kind:
            assert not self.errors, self.errors
            for what, found in (("Never looked up", self.loose), ("Doesn't fit", self.tight)):
                for text, where in found.items():
                    print(f"{what} ({where}): {json.dumps(text, ensure_ascii=False)}")
            print("OK", self.game)
