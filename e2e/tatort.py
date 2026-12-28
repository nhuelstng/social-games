"""Mord am Stammtisch through the UI: a whole case with four players, one of whom
reloads in the middle of it, a late guest who watches, one who leaves and whose
mats land on the table, and then a second case. For the knobs (SG_BASE, SHOTS,
WEBRTC, W, H) see party.py. N=8 plays with a full table.
"""
import os

from party import SIZE, Table, expect

NAMES = ["Niclas", "Mara", "Jonas", "Maximiliane", "Zoe", "Ben", "Lisbeth", "Tom"][: int(os.environ.get("N", 4))]
WIDE = SIZE["width"] >= 1080

with Table("Mord am Stammtisch", NAMES) as t:
    host, mara, jonas = t.phones[:3]

    def match(pg):
        return t.view(pg)["match"]

    def tab(pg, name):
        if not WIDE:
            pg.get_by_role("navigation", name="What to look at").get_by_role("button", name=name).click()

    def everybody(js):
        for pg in t.phones:
            t.until(pg, js)

    def done(names=None):
        for pg in names or t.phones:
            tab(pg, "Table")
            pg.locator(".tt-todo .btn.primary").click()

    t.shot(host, "02-lobby", full=True)
    t.shot(mara, "03-lobby-guest", full=True)
    host.get_by_role("radio", name="Seasoned detectives").click()
    host.get_by_role("radio", name="9 min").click()
    t.until(mara, "v.settings.level === 'tricky' && v.settings.talk === 9")
    host.get_by_role("radio", name="First cases").click()
    host.get_by_role("button", name="Open the case").click()

    # --- the newspaper, and who I am
    everybody("v.match?.phase === 'case'")
    assert host.evaluate("scrollY") == 0
    t.shot(mara, "10-paper", full=True)
    for i, pg in enumerate(t.phones):
        if not WIDE:
            pg.get_by_role("button", name="And who am I?").click()
        if i == 1:
            t.shot(pg, "11-quest", full=True)
        expect(pg.get_by_role("button", name="Turn over your mat first")).to_be_disabled()
        pg.locator(".tt-role.shut").click()
    guilty = next((pg for pg in t.phones if match(pg)["guilty"]), None)
    good = [pg for pg in t.phones if pg is not guilty]
    t.shot(good[0], "12-innocent", full=True)
    if guilty:
        t.shot(guilty, "13-guilty", full=True)
    for pg in t.phones:
        pg.get_by_role("button", name="I know who I am").click()

    # --- round one
    everybody("v.match.phase === 'talk' && v.match.act === 1")
    t.shot(host, "20-round1", full=True)
    late = t.join("Zenta") if len(NAMES) < 8 else None
    if late:
        t.phones.remove(late)
        expect(late.locator(".tt-todo")).to_be_visible()
        t.shot(late, "21-late")
    tab(mara, "My mats")
    t.shot(mara, "22-mats", full=True)
    first = mara.locator(".tt-mine .tt-mat").first
    first.get_by_role("button", name="Note it").click()
    expect(first.get_by_role("button", name="In your notebook")).to_be_disabled()
    first.get_by_role("button", name="Put on the table").click()
    everybody("v.match.table.length === 1")
    expect(mara.get_by_role("button", name="Put on the table")).to_have_count(0)
    t.shot(jonas, "23-table", full=True)
    tab(mara, "Notebook")
    t.shot(mara, "24-notebook", full=True)
    mara.locator(".tt-deed .tt-line.m-none").last.click()
    marks = mara.locator(".tt-deed .m-1").count()
    mara.get_by_role("tab", name="Who had what").click()
    mara.locator(".tt-cell.m-none").first.click()
    mara.locator(".tt-cell.m-none").first.click(click_count=2)
    t.shot(mara, "25-grid", full=True)
    mara.get_by_role("tab", name="Scribbles").click()
    mara.locator("textarea").fill("Jonas coughed at the word sauna.")
    t.shot(mara, "26-scribbles")
    # The notebook survives a reload, and nobody else has heard of it.
    mara.reload()
    t.until(mara, "v.match?.phase === 'talk'", timeout=60_000)
    tab(mara, "Notebook")
    expect(mara.locator(".tt-deed .m-1")).to_have_count(marks)
    mara.get_by_role("tab", name="Scribbles").click()
    expect(mara.locator("textarea")).to_have_value("Jonas coughed at the word sauna.")
    assert "coughed" not in host.evaluate("JSON.stringify({...localStorage}) + JSON.stringify(window.__sg.snapshot())") or not os.environ.get("WEBRTC")
    # One comes out with the secret early.
    tab(jonas, "My mats")
    jonas.get_by_role("button", name="Say now where you were").click()
    expect(jonas.locator(".tt-early")).to_be_visible()
    if match(jonas)["guilty"]:
        jonas.locator(".tt-early .tt-spots button").first.click()
    t.shot(jonas, "27-early", full=True)
    jonas.get_by_role("button", name="Out with it").click()
    jonas.get_by_role("button", name="Yes, tell everybody").click()
    t.until(host, "v.match.seats[2].said !== null")
    tab(host, "Table")
    host.locator(".tt-people button").nth(2).click()
    t.shot(host, "28-dossier")
    host.get_by_role("button", name="Back").click()
    done(t.phones[:2])
    t.shot(host, "29-waiting")
    done(t.phones[2:])

    # --- everybody looks somewhere, two want the same place
    everybody("v.match.phase === 'search'")
    t.shot(host, "30-search", full=True)
    host.locator(".tt-map button").nth(1).click()
    mara.locator(".tt-map button").nth(1).click()
    host.locator(".tt-stick").click()
    expect(mara.locator(".tt-stick")).to_contain_text("was faster")
    t.shot(mara, "31-faster")
    t.shot(host, "32-found", full=True)
    for pg in t.phones[1:]:
        pg.locator(".tt-map button:not([disabled])").last.click()
        pg.locator(".tt-stick").click()
        t.until(pg, "v.match.phase !== 'search' || v.match.seats[v.match.seat].looked !== null")

    # --- round two
    everybody("v.match.phase === 'talk' && v.match.act === 2")
    for pg in t.phones:
        tab(pg, "My mats")
        pg.get_by_role("button", name="Put on the table").first.click()
        t.until(pg, "v.match.may === 0")
    everybody(f"v.match.table.length === {len(NAMES) + 1}")
    tab(jonas, "Table")
    for b in jonas.get_by_role("button", name="Note it").all()[:]:
        jonas.get_by_role("button", name="Note it").first.click()
    t.shot(jonas, "40-round2", full=True)
    tab(jonas, "Notebook")
    t.shot(jonas, "41-notebook2", full=True)
    jonas.get_by_role("tab", name="Who had what").click()
    for i, name in enumerate(["Who + where", "Where + what", "What + why"]):
        jonas.get_by_role("tab", name=name).click()
        t.shot(jonas, f"42-grid{i}", full=True)
    done()

    # --- alibis
    everybody("v.match.phase === 'alibi'")
    t.shot(good[-1], "50-alibi", full=True)
    if guilty:
        t.shot(guilty, "51-alibi-guilty", full=True)
    for pg in t.phones:
        if match(pg)["seats"][match(pg)["seat"]]["early"]:
            continue
        if match(pg)["guilty"]:
            truth = match(pg)["mine"]["p"]
            pg.locator(".tt-spots button").nth(0 if truth else 1).click()
        pg.get_by_role("button", name="That is what I say").click()
    everybody("v.match.phase === 'talk' && v.match.act === 3")
    t.shot(host, "52-round3", full=True)

    # --- one leaves for good: the mats stay
    out = len(NAMES) - 1
    gone = t.phones[out]
    was = host.evaluate("window.__sg.snapshot().view.match.table.length")
    host.evaluate(f"window.__sg.send({{ type: 'kick', target: window.__sg.snapshot().view.match.seats[{out}].id }})")
    t.until(host, f"v.match.seats[{out}].gone && v.match.table.length > {was}")
    t.phones.remove(gone)
    t.shot(host, "53-left", full=True)
    done()

    # --- accusations
    everybody("v.match.phase === 'accuse'")
    t.shot(host, "60-accuse", full=True)
    for i, pg in enumerate(t.phones):
        for f in range(4):
            pg.locator(".tt-accuse fieldset").nth(f).locator("button").nth((i + 1 + f) % 5).click()
        if i == 1:
            t.shot(pg, "61-accuse-full", full=True)
            pg.reload()
            expect(pg.locator(".tt-accuse .on")).to_have_count(4, timeout=60_000)
        pg.get_by_role("button", name="Into the envelope").click()
        if i == 0:
            t.shot(pg, "62-envelope")

    # --- the end
    everybody("v.match.phase === 'reveal'")
    host.wait_for_timeout(1200)
    t.shot(host, "70-votes", full=True)
    n = len(match(host)["cast"])
    for step in range(1, n + 1):
        host.locator(".actions .btn.primary").click()
        everybody(f"v.match.step === {step}")
        if step in (1, n - 1):
            host.wait_for_timeout(1000)
            t.shot(host, f"71-not-me-{step}", full=True)
    host.wait_for_timeout(700)
    t.shot(host, "72-it-was")
    host.wait_for_timeout(2600)
    t.shot(host, "73-confession", full=True)
    t.shot(mara, "74-confession-guest")
    host.locator(".actions .btn.primary").click()
    everybody("v.match.phase === 'over'")
    t.shot(host, "80-over", full=True)
    t.shot(mara, "81-over-core", full=True)
    host.wait_for_timeout(2100)
    host.get_by_role("button", name="Another case").click()
    everybody("v.match.phase === 'case' && v.match.n === 2 && v.match.seat >= 0")
    t.shot(host, "90-second", full=True)
    if late:
        t.until(late, "v.match.seat >= 0")
    host.evaluate("window.__sg.send({ type: 'lobby' })")
    t.until(mara, "!v.match")
