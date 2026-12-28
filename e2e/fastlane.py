# Proves the lossy fast lane over real WebRTC: two isolated browsers connect
# through Trystero, then the guest sends 20 small packets a second to the host.
import os, time
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE", "http://localhost:5173/social-games/")
JOIN = """async (code) => {
  const { trysteroTransport } = await import('/social-games/src/net/trystero.ts')
  const t = window.__t = trysteroTransport(code)
  window.__got = []; window.__peers = []
  t.onPeerJoin((p) => window.__peers.push(p)); t.onFast((d) => window.__got.push([d[0], d.length, performance.now()]))
}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
    pages = [b.new_context(bypass_csp=True).new_page() for _ in range(2)]
    code = "Z" + str(int(time.time()))[-6:]
    for pg in pages:
        pg.goto(BASE); pg.evaluate(JOIN, code)
    for pg in pages: pg.wait_for_function("window.__peers.length", timeout=45000)
    time.sleep(0.5)
    pages[1].evaluate("new Promise(r => { let i = 0; const h = setInterval(() => { window.__t.sendFast(new Uint8Array(200).fill(i)); if (++i === 40) { clearInterval(h); r() } }, 50) })")
    time.sleep(0.3)
    got = pages[0].evaluate("window.__got")
    gaps = [round(b[2] - a[2]) for a, b in zip(got, got[1:])]
    print(f"received {len(got)}/40, size {got[0][1] if got else 0}, gap max {max(gaps or [0])} ms, median {sorted(gaps)[len(gaps)//2] if gaps else 0} ms")
    ch = pages[0].evaluate("typeof window.__t.send")
    assert len(got) >= 36, "fast lane did not deliver"
    b.close()
