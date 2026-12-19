"""MCP server: AI players at a Schafkopf table on the social-games page.

Each player is an isolated headless browser context (its own storage, its own
WebRTC peer), exactly like a separate phone. Agents join a room by code, wait
until it's their move, and act through the page's `window.__sg` hook, which
only exposes what that player is allowed to see.

Run (Claude Code starts it from .mcp.json):
  uv run --with "mcp<2" --with playwright python mcp-server/schafkopf_table.py

Env:
  SG_BASE   page to play on (default: the deployed GitHub Pages site).
            A URL with ?local uses one shared browser context (BroadcastChannel
            only works inside one context), handy for agent-only local tests.
  SG_HEADED set to 1 to watch the browsers.
"""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
import time
from typing import Any

from mcp.server.fastmcp import FastMCP
from playwright.async_api import Browser, BrowserContext, Page, async_playwright

DEFAULT_BASE = os.environ.get("SG_BASE", "https://nhuelstng.github.io/social-games/")

mcp = FastMCP(
    "schafkopf-table",
    instructions=(
        "Play Schafkopf as one or more seats on the social-games page. Call join(player, code) once, "
        "then loop: wait(player) -> decide -> knock/bid/play. wait() blocks until that player has to act."
    ),
)

# ---------- browser management ----------

_pw = None
_browser: Browser | None = None
_shared: BrowserContext | None = None
_pages: dict[str, Page] = {}
_lock = asyncio.Lock()


async def _ensure_browser() -> Browser:
    global _pw, _browser
    if _browser:
        return _browser
    _pw = await async_playwright().start()
    args = ["--disable-features=WebRtcHideLocalIpsWithMdns"]  # WebRTC inside VMs
    headless = os.environ.get("SG_HEADED") != "1"
    try:
        _browser = await _pw.chromium.launch(headless=headless, args=args)
    except Exception:
        # First run on this machine: fetch Chromium once.
        subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], check=False)
        _browser = await _pw.chromium.launch(headless=headless, args=args)
    return _browser


async def _new_page(base: str) -> Page:
    global _shared
    browser = await _ensure_browser()
    if "local" in base.split("?", 1)[-1] and "?" in base:
        if not _shared:
            _shared = await browser.new_context(viewport={"width": 1280, "height": 860})
        return await _shared.new_page()
    ctx = await browser.new_context(viewport={"width": 1280, "height": 860})
    return await ctx.new_page()


def _page(player: str) -> Page:
    if player not in _pages:
        raise ValueError(f"'{player}' has not joined a table yet. Call join first.")
    return _pages[player]


def _url(base: str, code: str = "") -> str:
    base = base.split("#")[0]
    return f"{base}#/{code}/schafkopf" if code else base


async def _snapshot(page: Page) -> dict[str, Any] | None:
    return await page.evaluate("() => window.__sg && window.__sg.snapshot ? window.__sg.snapshot() : null")


async def _send(page: Page, intent: dict[str, Any]) -> None:
    await page.evaluate("(i) => window.__sg.send(i)", intent)


async def _wait_connected(page: Page, timeout: float = 45) -> dict[str, Any]:
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        snap = await _snapshot(page)
        if snap and snap.get("view") and snap.get("status") == "connected":
            return snap
        if snap and snap.get("status") in ("full", "closed"):
            raise RuntimeError(f"Room is {snap['status']}.")
        await asyncio.sleep(0.4)
    raise TimeoutError("Could not reach the room. Check the code and that the host has the page open.")


# ---------- describing the table ----------

SUIT = {"E": "Eichel", "G": "Gras", "H": "Herz", "S": "Schellen"}
RANK = {"A": "Sau", "X": "Zehn", "K": "König", "O": "Ober", "U": "Unter", "9": "Neun", "8": "Acht", "7": "Sieben"}
POINTS = {"A": 11, "X": 10, "K": 4, "O": 3, "U": 2, "9": 0, "8": 0, "7": 0}


def _trump_rule(c: dict | None) -> tuple[bool, bool, str | None]:
    kind = (c or {}).get("kind")
    if kind == "wenz":
        return (False, True, None)
    if kind == "geier":
        return (True, False, None)
    if kind == "farbwenz":
        return (False, True, c["suit"])
    if kind == "solo":
        return (True, True, c["suit"])
    return (True, True, "H")


def _is_trump(card: str, rule: tuple[bool, bool, str | None]) -> bool:
    ober, unter, suit = rule
    return (card[1] == "O" and ober) or (card[1] == "U" and unter) or card[0] == suit


def _card(card: str, rule=None) -> str:
    t = " (trump)" if rule and _is_trump(card, rule) else ""
    return f"{card} {SUIT[card[0]]}-{RANK[card[1]]} [{POINTS[card[1]]}]{t}"


def _contract(c: dict | None) -> str:
    if not c:
        return "none"
    k = c["kind"]
    tout = " Tout" if c.get("tout") else ""
    if k == "sauspiel":
        return f"Sauspiel on the {SUIT[c['suit']]}-Sau"
    if k in ("solo", "farbwenz"):
        return f"{SUIT[c['suit']]}-{'Solo' if k == 'solo' else 'Wenz'}{tout}"
    return {"wenz": "Wenz", "geier": "Geier", "sie": "Sie", "ramsch": "Ramsch"}[k] + tout


def _todo(view: dict) -> str | None:
    """What this player has to do right now, or None."""
    h = view.get("hand")
    me = view["me"]
    if not h:
        return None
    if me not in h["seats"]:
        return None
    if h["phase"] == "knock" and me not in h["knockAnswered"]:
        return "knock"
    if h["phase"] == "bid" and h["turn"] == me:
        return "bid"
    if h["phase"] == "play" and h["turn"] == me and h["legal"]:
        return "play"
    return None


def _describe(snap: dict | None) -> dict[str, Any]:
    if not snap or not snap.get("view"):
        return {"status": (snap or {}).get("status", "not connected")}
    v = snap["view"]
    if v.get("game") != "schafkopf":
        return {"status": snap["status"], "note": "This room is not a Schafkopf room."}
    names = {p["id"]: p["name"] for p in v["players"]}
    me = v["me"]
    nm = lambda pid: "you" if pid == me else names.get(pid, "?")  # noqa: E731
    out: dict[str, Any] = {
        "status": snap["status"],
        "room": v["code"],
        "you": names.get(me),
        "scores": {nm(p["id"]): v["scores"].get(p["id"], 0) for p in v["players"]},
    }
    h = v.get("hand")
    if not h:
        out["phase"] = "lobby"
        out["players"] = [nm(p["id"]) + ("" if p["connected"] else " (offline)") for p in v["players"]]
        out["todo"] = None
        out["hint"] = "Waiting in the lobby for the host to deal. Call wait() again."
        return out

    rule = _trump_rule(h["contract"]) if h["phase"] in ("play", "result") else _trump_rule(None)
    seats = h["seats"]
    vorhand = seats[(h["dealer"] + 1) % 4]
    out.update(
        {
            "game_no": h["n"],
            "phase": h["phase"],
            "todo": _todo(v),
            "seat_order_from_vorhand": [nm(seats[(h["dealer"] + 1 + k) % 4]) for k in range(4)],
            "dealer": nm(seats[h["dealer"]]),
            "turn": nm(h["turn"]) if h["turn"] else None,
            "your_cards": [_card(c, rule) for c in h["myCards"]],
            "house_rules": v["settings"],
        }
    )
    if h["phase"] == "knock":
        out["note"] = "You only see your first 4 cards. Knocking doubles the game value."
        out["knocked"] = [nm(p) for p in h["knocks"]]
    if h["phase"] == "bid":
        out["bids"] = {
            nm(p): ("pass" if "pass" in b else _contract(b["contract"])) for p, b in h["bids"].items()
        }
        out["knocked"] = [nm(p) for p in h["knocks"]]
        if h["turn"] == me:
            out["bid_options"] = [{"index": i, "game": _contract(c)} for i, c in enumerate(h["bidOptions"])]
            out["vorhand"] = nm(vorhand)
    if h["contract"]:
        c = h["contract"]
        out["contract"] = _contract(c)
        out["declarer"] = nm(h["declarer"]) if h["declarer"] else None
        if c["kind"] == "sauspiel":
            ace = f"{c['suit']}A"
            if h["partner"] == me:
                out["team"] = f"You hold the called {SUIT[c['suit']]}-Sau: you are the SECRET partner of {nm(h['declarer'])}."
            elif h["declarer"] == me:
                out["team"] = f"You play with whoever holds {ace}" + (
                    f": that is {nm(h['partner'])}." if h["partner"] else " (still secret)."
                )
            else:
                out["team"] = (
                    f"The declarer {nm(h['declarer'])} plays with {nm(h['partner'])}; you are against them."
                    if h["partner"]
                    else f"You are against {nm(h['declarer'])} and the unknown holder of {ace}."
                )
        elif c["kind"] == "ramsch":
            out["team"] = "Ramsch: everyone alone. Avoid taking points; most points pays."
        else:
            out["team"] = "You play alone against three." if h["declarer"] == me else f"You and the other two play against {nm(h['declarer'])}."
        out["kontra"] = nm(h["kontra"]) if h["kontra"] else None
        out["re"] = nm(h["re"]) if h["re"] else None
        if h["canKontra"]:
            out["can_say"] = "kontra"
        elif h["canRe"]:
            out["can_say"] = "re"
    if h["phase"] in ("play", "result"):
        out["tricks_won"] = {nm(p): n for p, n in h["trickCounts"].items()}
        trick = h["trick"]
        if h["collecting"]:
            out["table"] = "empty (last trick being collected)"
            if h["turn"] == me:
                out["note"] = "You won the last trick and lead the next one."
        else:
            cards = [f"{nm(p['by'])}: {_card(p['card'], rule)}" for p in trick["cards"]]
            out["table"] = cards or ("empty, you lead" if h["turn"] == me else "empty")
        if h["lastTrick"]:
            out["last_trick"] = {
                "cards": [f"{nm(p['by'])}: {p['card']}" for p in h["lastTrick"]["cards"]],
                "won_by": nm(h["lastTrick"]["winner"]),
            }
        if h["turn"] == me and h["legal"]:
            out["legal_cards"] = [_card(c, rule) for c in h["legal"]]
    if h["phase"] == "result" and h["result"]:
        r = h["result"]
        out["result"] = {
            "contract": _contract(r["contract"]),
            "declarer": nm(r["declarer"]) if r["declarer"] else None,
            "partner": nm(r["partner"]) if r["partner"] else None,
            "declarer_side_won": r["won"],
            "points": {nm(p): n for p, n in r["points"].items()},
            "payout": {nm(p): n for p, n in r["deltas"].items()},
            "schneider": r["schneider"],
            "schwarz": r["schwarz"],
            "laufende": r["laufende"],
        }
        out["hint"] = "Hand over. A human deals the next game; call wait() to continue."
    return out


# ---------- tools ----------


@mcp.tool()
async def join(player: str, code: str, base_url: str = DEFAULT_BASE) -> str:
    """Take a seat at the Schafkopf table with room `code` (4 letters) as `player` (your display name).
    Opens a separate browser for this player. Calling it again for the same player rejoins."""
    code = "".join(ch for ch in code.upper() if ch.isalpha())[:4]
    async with _lock:
        page = _pages.get(player)
        if not page:
            page = await _new_page(base_url)
            _pages[player] = page
    await page.goto(_url(base_url, code))
    name_box = page.get_by_placeholder("e.g. Mara")
    try:
        await name_box.wait_for(timeout=15000)
        await name_box.fill(player)
        await page.get_by_role("button", name=f"Join room {code}").click()
    except Exception:
        pass  # already in the room (reload with a saved name rejoins by itself)
    snap = await _wait_connected(page)
    return json.dumps(_describe(snap), ensure_ascii=False, indent=1)


@mcp.tool()
async def create_room(player: str, base_url: str = DEFAULT_BASE) -> str:
    """Create a new Schafkopf room and be its host (for agent-only tables). Returns the room code.
    The host's browser must stay open, so keep this server running while the game goes on."""
    async with _lock:
        page = _pages.get(player) or await _new_page(base_url)
        _pages[player] = page
    await page.goto(_url(base_url) + "#/")
    slot = page.locator(".cw-slot.game").nth(1)
    await slot.wait_for(timeout=20000)
    await page.wait_for_timeout(1200)  # let the dial finish its intro
    await slot.click()
    # the dial turns before the game under the pointer changes
    await page.locator(".cw-info h2", has_text="Schafkopf").wait_for(timeout=10000)
    await page.wait_for_timeout(400)
    await page.get_by_role("button", name="Play").click()
    await page.locator("h1.title", has_text="Schafkopf").wait_for(timeout=10000)
    await page.get_by_placeholder("e.g. Mara").fill(player)
    await page.get_by_role("button", name="Create a room").click()
    snap = await _wait_connected(page)
    return json.dumps({"code": snap["view"]["code"], **_describe(snap)}, ensure_ascii=False, indent=1)


@mcp.tool()
async def state(player: str) -> str:
    """The table as `player` sees it right now: phase, your cards, legal moves, trick, scores."""
    return json.dumps(_describe(await _snapshot(_page(player))), ensure_ascii=False, indent=1)


@mcp.tool()
async def wait(player: str, timeout_s: int = 120) -> str:
    """Block until `player` has to act (knock, bid or play), the game ends, or `timeout_s` passes
    (max 600). Returns the table state. `todo` says what to do: knock | bid | play | null."""
    page = _page(player)
    end = time.monotonic() + max(5, min(600, timeout_s))
    last_phase = None
    first = True
    while True:
        snap = await _snapshot(page)
        d = _describe(snap)
        if d.get("status") in ("closed", "full"):
            d["hint"] = "The room is gone. Stop playing."
            return json.dumps(d, ensure_ascii=False, indent=1)
        if d.get("todo"):
            return json.dumps(d, ensure_ascii=False, indent=1)
        phase = (d.get("phase"), d.get("game_no"))
        # report a freshly finished hand once, so the agent sees the result
        if not first and phase != last_phase and d.get("phase") == "result":
            return json.dumps(d, ensure_ascii=False, indent=1)
        last_phase, first = phase, False
        if time.monotonic() > end:
            d["hint"] = (d.get("hint") or "") + " Nothing to do yet; call wait() again."
            return json.dumps(d, ensure_ascii=False, indent=1)
        await asyncio.sleep(0.35)


async def _act(player: str, intent: dict[str, Any]) -> str:
    page = _page(player)
    before = await _snapshot(page)
    seq = before["view"]["seq"] if before and before.get("view") else -1
    await _send(page, intent)
    for _ in range(20):  # wait for the host to confirm (a new view)
        await asyncio.sleep(0.15)
        snap = await _snapshot(page)
        if snap and snap.get("view") and snap["view"]["seq"] != seq:
            return json.dumps({"ok": True, **_describe(snap)}, ensure_ascii=False, indent=1)
    snap = await _snapshot(page)
    return json.dumps({"ok": False, "why": "The host did not accept that move (not your turn or not allowed).", **_describe(snap)}, ensure_ascii=False, indent=1)


@mcp.tool()
async def knock(player: str, yes: bool) -> str:
    """Knocking phase: knock (double the game) or not, after seeing your first four cards."""
    return await _act(player, {"type": "knock", "knock": yes})


@mcp.tool()
async def bid(player: str, option: int = -1) -> str:
    """Bidding: announce the game `bid_options[option].index` from wait()/state(), or pass with option=-1.
    If you were outbid, -1 means giving way."""
    if option < 0:
        return await _act(player, {"type": "bid", "bid": {"pass": True}})
    snap = await _snapshot(_page(player))
    opts = snap["view"]["hand"]["bidOptions"] if snap and snap["view"].get("hand") else []
    if not 0 <= option < len(opts):
        return json.dumps({"ok": False, "why": f"No bid option {option}. Options: {len(opts)}."})
    return await _act(player, {"type": "bid", "bid": {"contract": opts[option]}})


@mcp.tool()
async def play(player: str, card: str) -> str:
    """Play a card, given by its two-letter code from legal_cards (e.g. 'EO', 'HX', 'G7')."""
    card = card.strip()[:2].upper()
    return await _act(player, {"type": "play", "card": card})


@mcp.tool()
async def kontra_re(player: str) -> str:
    """Say Kontra (as an opponent) or Re (as the playing side) when `can_say` is set. Doubles the game."""
    snap = await _snapshot(_page(player))
    h = snap["view"].get("hand") if snap and snap.get("view") else None
    if not h or not (h["canKontra"] or h["canRe"]):
        return json.dumps({"ok": False, "why": "You can't say Kontra or Re now."})
    return await _act(player, {"type": "kontra" if h["canKontra"] else "re"})


@mcp.tool()
async def next_game(player: str) -> str:
    """After a result: deal the next game. Only do this if the humans asked the agents to deal."""
    snap = await _snapshot(_page(player))
    h = snap["view"].get("hand") if snap and snap.get("view") else None
    if not h or h["phase"] != "result":
        return json.dumps({"ok": False, "why": "No finished game to move on from."})
    return await _act(player, {"type": "next", "n": h["n"]})


@mcp.tool()
async def leave(player: str) -> str:
    """Leave the table and close this player's browser."""
    page = _pages.pop(player, None)
    if not page:
        return "Not at a table."
    try:
        await _send(page, {"type": "leave"})
        await asyncio.sleep(0.4)
    finally:
        if page.context is not _shared:
            await page.context.close()
        else:
            await page.close()
    return f"{player} left the table."


@mcp.tool()
async def seats() -> str:
    """List the players this server is currently running."""
    return json.dumps(sorted(_pages))


if __name__ == "__main__":
    mcp.run()
