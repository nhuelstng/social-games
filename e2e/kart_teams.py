"""Almabtrieb in two teams: sides in the garage, flying start, time limit, pause, results.

Two tabs of one browser. Needs the dev server. Env: SG_BASE, SHOTS=<dir>, LOCALE=de-DE.

  uv run --with playwright python e2e/kart_teams.py
"""
import json
import os
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("SG_BASE", "http://localhost:5173/social-games/")
SHOTS = os.environ.get("SHOTS")
GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
errors: list[str] = []
expect.set_options(timeout=20_000)


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{SHOTS}/{name}.png")


with sync_playwright() as p:
    b = p.chromium.launch(args=GL)
    ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True, locale="en-US")

    def tab(gfx, hash):
        page = ctx.new_page()
        page.set_default_timeout(30_000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{BASE}?local&gfx={gfx}#/{hash}")
        return page

    host = tab("low", "kart")
    host.fill("input", "Mara")
    host.get_by_role("button", name="Create a room").click()
    host.wait_for_selector(".kt-pick img")
    code = host.evaluate("__sg.snapshot().view.code")
    race = "__sg.snapshot().view.race"
    send = lambda page, i: page.evaluate("i => __sg.send(i)", i)

    # Alone: the menu stops the clock, also while still on the grid, and closing it goes on.
    host.get_by_role("radio", name="1", exact=True).click()
    host.get_by_role("button", name="Start the race").click()
    host.wait_for_function("window.__kart?.runtime.ms > 1000")
    host.evaluate("__kart.runtime.autopilot = true")
    host.get_by_role("button", name="Menu").click()
    expect(host.get_by_text("The race is paused.")).to_be_visible()
    host.wait_for_timeout(600)  # until a frame has seen it
    before = host.evaluate("[__kart.runtime.ms, __kart.runtime.kart.s]")
    host.wait_for_timeout(1500)
    assert host.evaluate("[__kart.runtime.ms, __kart.runtime.kart.s]") == before, "the race goes on in the menu"
    shot(host, "paused")
    host.get_by_role("button", name="Back to the race").click()
    host.wait_for_function(f"__kart.runtime.ms > {before[0]} + 300 && __kart.runtime.ms < {before[0]} + 5000")
    host.get_by_role("button", name="Menu").click()
    host.get_by_role("button", name="Stop the race for everyone").click()

    # Two teams. Everyone picks a side, the host can move others.
    guest = tab("off", f"{code}/kart")
    guest.fill("input", "Jonas")
    guest.get_by_role("button", name=f"Join room {code}").click()
    guest.wait_for_selector(".kt-pick img")
    expect(guest.get_by_role("radio", name="Enzian")).to_have_count(0)
    host.get_by_role("radio", name="Two teams").click()
    expect(guest.get_by_role("radio", name="Almrausch")).to_be_checked()
    guest.get_by_role("radio", name="Enzian").click()
    host.get_by_role("button", name="Move Jonas to Almrausch").click()
    expect(guest.get_by_role("radio", name="Almrausch")).to_be_checked()
    host.locator(".kt-players").scroll_into_view_if_needed()
    shot(host, "sides")

    # With nobody on the other side and no locals, there is no race.
    host.get_by_role("radio", name="Nobody").click()
    guest.get_by_role("radio", name="Enzian").click()
    expect(host.get_by_role("button", name="Each side needs somebody")).to_be_disabled()
    guest.get_by_role("radio", name="Almrausch").click()
    host.get_by_role("radio", name="Normal", exact=True).click()
    host.get_by_role("button", name="Start the next race").click()

    # On the gas during the last second before the start.
    host.wait_for_function("window.__kart?.runtime.ms > -4500")
    shot(host, "briefing")
    host.wait_for_function("__kart.runtime.ms > -700")
    host.keyboard.down("ArrowUp")
    expect(host.get_by_text("Flying start!")).to_be_visible()
    assert host.evaluate("__kart.runtime.kart.boost > 0")
    host.keyboard.up("ArrowUp")
    host.evaluate("__kart.runtime.autopilot = true")
    host.wait_for_function("__kart.runtime.ms > 7000")
    expect(host.locator(".kt-score span")).to_have_count(2)
    shot(host, "team-race")
    # With somebody else in the race, the menu stops nothing.
    host.get_by_role("button", name="Menu").click()
    host.wait_for_timeout(500)
    assert host.evaluate(f"{race}.pausedAt ?? null") is None
    host.get_by_role("button", name="Back to the race").click()

    # The host comes home, the guest hasn't moved: they see what time is left, and keep their place in the end.
    host.wait_for_function(f"Object.keys({race}.finished).some(i => {race}.racers[i].id === __sg.snapshot().view.me)", timeout=120_000)
    expect(guest.locator(".kt-left")).to_contain_text("Time left: 0:")
    expect(guest.get_by_text("Mara is home")).to_be_visible()
    shot(guest, "time-left")
    expect(host.locator(".kt-note")).to_contain_text("Time left")
    expect(host.locator(".kt-board li")).to_have_count(8, timeout=60_000)
    r = host.evaluate(race)
    print("sides:", r["teams"], "board:", [(r["racers"][x["racer"]]["name"], r["racers"][x["racer"]]["team"], x["points"]) for x in r["results"]])
    expect(host.locator(".kt-results .kt-score")).to_contain_text(str(r["teams"]["points"][0]))
    expect(host.locator(".kt-results h2")).to_contain_text(["Enzian", "Almrausch"][r["teams"]["won"]])
    shot(host, "team-results")
    b.close()

assert not errors, json.dumps(errors, indent=1)
print("ok")
