"""Browser driver for agent playtests.

Holds one isolated, phone-sized browser context per player (separate storage,
like separate phones) and exposes simple commands over HTTP so several agents
can play the same game together:

  curl 'localhost:8765/p/<player>/look'                 text + numbered controls
  curl 'localhost:8765/p/<player>/goto?url=...'
  curl 'localhost:8765/p/<player>/click?i=3'            (or ?text=Join)
  curl 'localhost:8765/p/<player>/fill?i=1&value=Mara'
  curl 'localhost:8765/p/<player>/hold?i=2&ms=1200'     press-and-hold, look while held
  curl 'localhost:8765/p/<player>/draw?path=.1,.2+.5,.8;.3,.3+.4,.4'   strokes on the canvas, points
                                                        as fractions of its width,height; '+' between
                                                        points, ';' between strokes (or ?i=3 for a control)
  curl 'localhost:8765/p/<player>/reload'
  curl 'localhost:8765/p/<player>/offline?on=1'         cut / restore network
  curl 'localhost:8765/p/<player>/shot'                 saves a screenshot, returns path
  curl "localhost:8765/p/<player>/wait?ms=2000"   (max 20000)

Run: uv run --with playwright python e2e/agent_driver.py [--port 8765] [--out DIR]
"""

import argparse
import json
import os
import time
import asyncio
from urllib.parse import parse_qs, urlparse

from playwright.async_api import async_playwright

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
    if (!vis(el) || el.parentElement?.closest('[role=radio], button')) continue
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
    """One browser, one isolated context per player. Commands for the same player
    run one at a time; different players run concurrently."""

    def __init__(self, browser, out):
        self.browser = browser
        self.pages, self.ctxs, self.errors, self.locks = {}, {}, {}, {}
        self.out = out

    async def page(self, name):
        if name not in self.pages:
            ctx = await self.browser.new_context(bypass_csp=True,
                viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True
            )
            pg = await ctx.new_page()
            self.errors[name] = []
            pg.on("pageerror", lambda e, n=name: self.errors[n].append(f"pageerror: {e}"))
            pg.on("console", lambda m, n=name: m.type == "error" and self.errors[n].append(f"console: {m.text[:300]}"))
            self.pages[name], self.ctxs[name] = pg, ctx
        return self.pages[name]

    async def look(self, name):
        pg = await self.page(name)
        snap = await pg.evaluate(SNAPSHOT_JS)
        errs = self.errors[name][-5:]
        lines = [f"URL: {snap['url']}", "--- SCREEN TEXT ---", snap["text"], "--- CONTROLS ---", *snap["controls"]]
        if errs:
            lines += ["--- RECENT BROWSER ERRORS ---", *errs]
        return "\n".join(lines)

    async def target(self, name, q):
        pg = await self.page(name)
        if "i" in q:
            await self.look(name)  # refresh numbering so indices match the last look
            return pg.locator(f'[data-agent="{q["i"]}"]')
        return pg.get_by_role("button", name=q["text"]).or_(pg.get_by_role("radio", name=q["text"])).first

    async def run(self, name, cmd, q):
        lock = self.locks.setdefault(name, asyncio.Lock())
        async with lock:
            return await asyncio.wait_for(self._run(name, cmd, q), timeout=45)

    async def _run(self, name, cmd, q):
        pg = await self.page(name)
        if cmd == "look":
            return await self.look(name)
        if cmd == "goto":
            await pg.goto(q["url"], wait_until="domcontentloaded")
            await pg.wait_for_timeout(800)
        elif cmd == "click":
            await (await self.target(name, q)).click(timeout=5000)
            await pg.wait_for_timeout(600)
        elif cmd == "fill":
            await (await self.target(name, q)).fill(q.get("value", ""), timeout=5000)
        elif cmd == "hold":
            box = await (await self.target(name, q)).bounding_box()
            await pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            await pg.mouse.down()
            await pg.wait_for_timeout(int(q.get("ms", 1000)))
            held = await self.look(name)
            await pg.mouse.up()
            return "WHILE HOLDING:\n" + held
        elif cmd == "draw":
            where = await self.target(name, q) if "i" in q else pg.locator("canvas").first
            box = await where.bounding_box()
            for stroke in q["path"].split(";"):
                pts = [[float(v) for v in p.split(",")] for p in stroke.replace("+", " ").split()]
                at = [(box["x"] + x * box["width"], box["y"] + y * box["height"]) for x, y in pts]
                await pg.mouse.move(*at[0])
                await pg.mouse.down()
                for x, y in at[1:] or at:
                    await pg.mouse.move(x, y, steps=4)
                await pg.mouse.up()
        elif cmd == "reload":
            await pg.reload(wait_until="domcontentloaded")
            await pg.wait_for_timeout(1500)
        elif cmd == "offline":
            await self.ctxs[name].set_offline(q.get("on", "1") == "1")
            return f"offline={q.get('on', '1') == '1'}"
        elif cmd == "wait":
            await pg.wait_for_timeout(min(int(q.get("ms", 1000)), 20000))
        elif cmd == "shot":
            path = os.path.join(self.out, f"{name}-{int(time.time() * 1000)}.png")
            await pg.screenshot(path=path)
            return path
        else:
            return f"unknown command {cmd}"
        return await self.look(name)


async def handle(players, reader, writer):
    try:
        line = (await reader.readline()).decode()
        while (await reader.readline()) not in (b"\r\n", b"\n", b""):
            pass  # skip headers
        path = line.split(" ")[1] if " " in line else "/"
        u = urlparse(path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        parts = u.path.strip("/").split("/")
        try:
            if len(parts) != 3 or parts[0] != "p":
                raise ValueError("use /p/<player>/<command>")
            body, code = await players.run(parts[1], parts[2], q), 200
        except Exception as e:  # report, don't crash the driver
            body, code = f"ERROR: {type(e).__name__}: {str(e)[:500]}", 400
        data = body.encode()
        writer.write(f"HTTP/1.1 {code} OK\r\ncontent-type: text/plain; charset=utf-8\r\ncontent-length: {len(data)}\r\nconnection: close\r\n\r\n".encode() + data)
        await writer.drain()
    finally:
        writer.close()


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--out", default="/tmp/playtest")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
        players = Players(browser, a.out)
        server = await asyncio.start_server(lambda r, w: handle(players, r, w), "127.0.0.1", a.port)
        print(f"driver on :{a.port}", flush=True)
        async with server:
            await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
