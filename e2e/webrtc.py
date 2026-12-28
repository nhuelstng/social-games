# Real WebRTC via Trystero/Nostr: two isolated browser contexts (like two phones)
from playwright.sync_api import sync_playwright, expect
import os; BASE = os.environ.get("BASE", "http://localhost:5173/social-games/")
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
    a = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    c = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    for n, pg in (("host", a), ("guest", c)):
        pg.on("console", lambda m, n=n: logs.append(f"{n} {m.type}: {m.text[:200]}"))
    a.goto(BASE); a.get_by_role("button", name="Zuagroast", exact=True).click(); a.get_by_placeholder("e.g. Mara").fill("Host"); a.get_by_role("button", name="Create a room").click()
    code = a.locator(".room-code").inner_text().strip(); print("code", code)
    c.goto(BASE + "#/" + code); c.get_by_placeholder("e.g. Mara").fill("Guest"); import time; t0=time.time(); c.get_by_role("button", name=f"Join room {code}").click()
    try:
        expect(c.locator(".room-code")).to_have_text(code, timeout=45000)
        expect(a.locator(".slip:not(.empty)")).to_have_count(2, timeout=10000)
        print(f"CONNECTED over WebRTC in {time.time()-t0:.1f}s")
    except Exception as e:
        print("FAILED", str(e)[:200])
        c.screenshot(path="/tmp/net-fail.png")
    print("\n".join(l for l in logs if "vite" not in l and "DevTools" not in l)[-3000:])
    b.close()
