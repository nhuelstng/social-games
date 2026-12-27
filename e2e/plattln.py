"""Plattln through the UI: a whole song for two with three figures made up by thumb,
a reload in the middle, a late guest who watches, then alone against the Verein.
The slapping is done by the page itself (`__pl.auto`), except for a few real taps.
For the knobs (SG_BASE, SHOTS, WEBRTC, W, H) see party.py.
"""
from party import Table, expect

DANCE = "v.dance && !v.dance.result"


def auto(pg, off):
    pg.wait_for_function("window.__pl")
    pg.evaluate(f"window.__pl.auto = {off}")


def at(pg, ms):
    pg.wait_for_function(f"window.__pl.ms() > {ms}", timeout=60_000)


with Table("Plattln", ["Niclas", "Mara"]) as t:
    host, mara = t.phones
    t.shot(host, "02-lobby", full=True)
    mara.get_by_role("radio", name="Dirndl").click()
    mara.get_by_role("radio", name="Zünftig").click()
    host.get_by_role("radio", name="Blechschaden").click()
    host.get_by_role("radio", name="1", exact=True).click()
    t.until(mara, "v.settings.bots === 1 && v.settings.song === 'polka' && v.levels[v.me] === 'normal'")
    t.shot(mara, "03-lobby-guest", full=True)
    host.get_by_role("button", name="Strike up the band").click()
    for pg, off in ((host, 95), (mara, 40)):
        t.until(pg, DANCE)
        auto(pg, off)
    at(host, -1500)
    t.shot(host, "10-count")
    at(host, 6000)
    t.shot(host, "11-easy")
    t.shot(mara, "11-normal")
    # both hear the same bar at the same time
    a, b = host.evaluate("Date.now() - window.__pl.ms()"), mara.evaluate("Date.now() - window.__pl.ms()")
    assert abs(a - b) < 60, (a, b)
    late = t.join("Lena")
    expect(late.get_by_text("Watching")).to_be_visible()
    t.shot(late, "12-late")
    v = t.view(host)
    bars = [18, 44, 62]  # where the figures begin
    lead = {p["id"]: pg for p, pg in zip(v["players"], (host, mara))}
    beat = 60_000 / 116
    first = lead[v["dance"]["figs"][0]["leader"]]
    other = mara if first is host else host
    at(host, bars[0] * 2 * beat + 2200)
    t.shot(first, "20-my-figure")
    t.shot(other, "20-their-figure")
    at(host, bars[0] * 2 * beat + 4300)
    t.shot(other, "21-echo")
    t.until(host, "v.dance.figs[0].fixed && /[0-3c]/.test(v.dance.figs[0].pattern)")
    at(host, bars[0] * 2 * beat + 7200)
    t.shot(mara, "22-copy")
    before = t.view(mara)["dance"]["reports"]
    mara.reload()
    t.until(mara, DANCE, timeout=45_000)
    auto(mara, 40)
    mara.locator(".pl-canvas").tap(position={"x": 60, "y": 600})
    t.until(host, "v.dance.result", timeout=110_000)
    d = t.view(host)["dance"]
    assert len(before) == 2 and all(sum(r["hits"]) > 60 for r in d["reports"].values()), d["reports"]
    assert all(l["points"] > 250 for l in d["result"]), d["result"]
    host.wait_for_timeout(2300)
    t.shot(host, "30-result", full=True)
    t.shot(mara, "30-result-mara", full=True)
    host.get_by_role("radio", name="Da Verzwickte").click()
    t.shot(host, "31-ten-songs")
    host.get_by_role("button", name="Next dance").click()
    t.until(late, f"{DANCE} && v.dance.song === 'verzwickt' && v.dance.dancers.includes(v.me)")
    auto(late, 30)
    at(late, 9000)
    t.shot(late, "40-zwiefach")
    host.evaluate("window.__sg.send({ type: 'skip' })")
    t.until(late, "v.dance.result")
