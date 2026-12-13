"""Browser driver for agent playtests.

Holds one isolated, phone-sized browser context per player (separate storage,
like separate phones) and exposes simple commands over HTTP so several agents
can play the same game together:

  curl 'localhost:8765/p/<player>/look'                 text + numbered controls
  curl 'localhost:8765/p/<player>/goto?url=...'
  curl 'localhost:8765/p/<player>/click?i=3'            (or ?text=Join)
  curl 'localhost:8765/p/<player>/fill?i=1&value=Mara'
  curl 'localhost:8765/p/<player>/hold?i=2&ms=1200'     press-and-hold, look while held
  curl 'localhost:8765/p/<player>/reload'
  curl 'localhost:8765/p/<player>/offline?on=1'         cut / restore network
  curl 'localhost:8765/p/<player>/shot'                 saves a screenshot, returns path
  curl 'localhost:8765/p/<player>/wait?ms=2000'

Run: uv run --with playwright python e2e/agent_driver.py [--port 8765] [--out DIR]
"""

import argparse
import json
import os
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

SNAPSHOT_JS = r"""
() => {
  const sel = 'button, input, textarea, select, a[href], [role=radio], [role=button]'
  const vis = (el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  document.querySelectorAll('[data-agent]').forEach((e) => e.removeAttribute('data-agent'))
  const controls = []
  let i = 0
  for (const el of document.querySelectorAll(sel)) {
    if (!vis(el) || (el.tagName === 'BUTTON' && el.closest('[role=radio]') )) continue
    el.setAttribute('data-agent', String(++i))
    const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '').trim().replace(/\s+/g, ' ')
    const bits = [`[${i}] ${el.tagName.toLowerCase()}${el.getAttribute('role') ? '/' + el.getAttribute('role') : ''}: "${label.slice(0, 80)}"`]
    if (el.tagName === 'INPUT') bits.push(`value="${el.value}" placeholder="${el.placeholder}"`)
    if (el.disabled) bits.push('DISABLED')
    if (el.getAttribute('aria-checked') === 'true') bits.push('SELECTED')
    controls.push(bits.join(' '))
  }
  return { url: location.href, text: document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 2500), controls }
}
"""


class Players:
    def __init__(self, pw, out):
        self.browser = pw.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
        self.pages = {}
        self.ctxs = {}
        self.errors = {}
        self.out = out

    def page(self, name):
        if name not in self.pages:
            ctx = self.browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True
            )
            pg = ctx.new_page()
            self.errors[name] = []
            pg.on("pageerror", lambda e, n=name: self.errors[n].append(f"pageerror: {e}"))
            pg.on("console", lambda m, n=name: m.type == "error" and self.errors[n].append(f"console: {m.text[:300]}"))
            self.pages[name], self.ctxs[name] = pg, ctx
        return self.pages[name]

    def look(self, name):
        pg = self.page(name)
        snap = pg.evaluate(SNAPSHOT_JS)
        errs = self.errors[name][-5:]
        lines = [f"URL: {snap['url']}", "--- SCREEN TEXT ---", snap["text"], "--- CONTROLS ---", *snap["controls"]]
        if errs:
            lines += ["--- RECENT BROWSER ERRORS ---", *errs]
        return "\n".join(lines)

    def target(self, name, q):
        pg = self.page(name)
        if "i" in q:
            self.look(name)  # refresh numbering so indices match the last look
            return pg.locator(f'[data-agent="{q["i"]}"]')
        return pg.get_by_role("button", name=q["text"]).or_(pg.get_by_role("radio", name=q["text"])).first

    def run(self, name, cmd, q):
        pg = self.page(name)
        if cmd == "look":
            return self.look(name)
        if cmd == "goto":
            pg.goto(q["url"])
            pg.wait_for_timeout(800)
        elif cmd == "click":
            self.target(name, q).click(timeout=5000)
            pg.wait_for_timeout(600)
        elif cmd == "fill":
            self.target(name, q).fill(q.get("value", ""), timeout=5000)
        elif cmd == "hold":
            box = self.target(name, q).bounding_box()
            pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            pg.mouse.down()
            pg.wait_for_timeout(int(q.get("ms", 1000)))
            held = self.look(name)
            pg.mouse.up()
            return "WHILE HOLDING:\n" + held
        elif cmd == "reload":
            pg.reload()
            pg.wait_for_timeout(1500)
        elif cmd == "offline":
            self.ctxs[name].set_offline(q.get("on", "1") == "1")
            return f"offline={q.get('on', '1') == '1'}"
        elif cmd == "wait":
            pg.wait_for_timeout(min(int(q.get("ms", 1000)), 30000))
        elif cmd == "shot":
            path = os.path.join(self.out, f"{name}-{int(time.time() * 1000)}.png")
            pg.screenshot(path=path)
            return path
        else:
            return f"unknown command {cmd}"
        return self.look(name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--out", default="/tmp/playtest")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    with sync_playwright() as pw:
        players = Players(pw, a.out)

        class H(BaseHTTPRequestHandler):
            def do_GET(self):
                u = urlparse(self.path)
                q = {k: v[0] for k, v in parse_qs(u.query).items()}
                parts = u.path.strip("/").split("/")
                try:
                    if len(parts) != 3 or parts[0] != "p":
                        raise ValueError("use /p/<player>/<command>")
                    body, code = players.run(parts[1], parts[2], q), 200
                except Exception as e:  # report, don't crash the driver
                    body, code = f"ERROR: {type(e).__name__}: {str(e)[:500]}", 400
                data = body.encode()
                self.send_response(code)
                self.send_header("content-type", "text/plain; charset=utf-8")
                self.send_header("content-length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, *args):
                pass

        print(f"driver on :{a.port}", flush=True)
        HTTPServer(("127.0.0.1", a.port), H).serve_forever()


if __name__ == "__main__":
    main()
