"""Every game under the Content-Security-Policy of the published page: menu, page, room, and a game begun.
Needs the built page (`npm run build && npx vite preview`), SG_BASE says where. All other tests switch the policy off,
because Playwright's own scripts would trip over it."""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:4173/social-games/")
WATCH = "window.__csp = []; addEventListener('securitypolicyviolation', (e) => __csp.push(e.violatedDirective + ' ' + (e.blockedURI || e.sourceFile)))"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 390, "height": 780})
    ctx.add_init_script(WATCH)
    pg, wrong, begun = ctx.new_page(), [], []
    pg.on("pageerror", lambda e: wrong.append(str(e)))
    pg.goto(BASE + "?local&gfx=low")
    expect(pg.locator(".fz").first).to_be_visible()
    assert pg.locator('meta[http-equiv="Content-Security-Policy"]').count() == 1, "no policy: is this the built page?"
    # It has to bite: this is what it is for.
    pg.evaluate("() => { const s = document.createElement('script'); s.textContent = 'window.__bad = 1'; document.body.append(s) }")
    assert pg.evaluate("() => window.__bad") is None
    pg.wait_for_timeout(100)
    assert pg.evaluate("() => window.__csp.splice(0).length") > 0
    for game in (os.environ.get("GAMES") or "imposter schafkopf kart wiesn gwand geheimrat boazn plattln maibaum rauhnacht bavaria fortress gmoa watten eisstock bockerl tatort hock wolpertinger schmarrn stille-post kuchlchaos").split():
        pg.goto("about:blank")
        pg.goto(f"{BASE}?local&gfx=low#/{game}")
        pg.get_by_placeholder("e.g. Mara").fill("Niclas")
        pg.get_by_role("button", name="Create a room").click()
        expect(pg.get_by_role("switch", name="Lock the room")).to_be_visible(timeout=20_000)
        pg.evaluate("() => window.__sg.send({ type: 'start' })")
        pg.wait_for_timeout(1500)
        v = pg.evaluate("() => { const v = window.__sg.snapshot().view; return !!(v.race || v.run || v.match || v.table || v.round || v.evening || v.dance) }")
        if v:
            begun.append(game)
        wrong += [f"{game}: {x}" for x in pg.evaluate("() => window.__csp")]
    b.close()
assert not wrong, wrong
print("begun:", " ".join(begun))
print("OK policy")
