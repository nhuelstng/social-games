"""Hock di her through the UI: a whole evening of twelve cards with five players who
tap whatever the card in front of them offers; one reloads in the middle, one comes
late, somebody gets caught breaking the house rule. Then the bill, and another round.
Afterwards one card of every kind is looked at. For the knobs (SG_BASE, SHOTS,
WEBRTC, W, H) see party.py.
"""
import random

from party import Table, expect

random.seed(4)

with Table("Hock di her", ["Niclas", "Mara", "Jonas", "Maximiliane", "Ben"]) as t:
    host, mara, jonas = t.phones[:3]
    shot = set()

    def rnd(pg):
        return t.view(pg)["match"]["round"]

    def once(kind, phase):
        """One picture per kind and phase, from two phones."""
        if (kind, phase) in shot:
            return
        shot.add((kind, phase))
        host.wait_for_timeout(1500 if phase == "show" else 450)
        t.shot(host, f"{kind}-{phase}", full=True)
        t.shot(mara, f"{kind}-{phase}-mara", full=True)

    def answer(pg):
        """Taps what is there, the way a player would."""
        r = rnd(pg)
        me = t.view(pg)["me"]
        if r["phase"] != "ask" or r.get("mine") is not None or me not in r["ids"]:
            return
        if r["kind"] == "zahl":
            pg.locator(".hk-options button").nth(random.randrange(2)).click()
            pg.locator(".hk-numbers button").nth(random.randrange(len(r["ids"]) + 1)).click()
        elif r["kind"] == "schnell":
            return
        else:
            b = pg.locator(".hk-card .hk-options button, .hk-card .hk-people button")
            if b.count():
                b.nth(random.randrange(b.count())).click()

    def card():
        """One card, from asking to the button for the next."""
        r = rnd(host)
        n = r["n"]
        for pg in t.phones:
            t.until(pg, f"v.match.round.n === {n}")
        if r["phase"] == "ask":
            once(r["kind"], "ask")
            if r["kind"] == "schnell":
                t.phones[-1].locator(".hk-prost").click()
                expect(t.phones[-1].get_by_text("Too early!")).to_be_visible()
                for pg in t.phones[:-1]:
                    pg.evaluate("""() => { const t = setInterval(() => { const b = document.querySelector('.hk-prost.go')
                        if (b) { clearInterval(t); setTimeout(() => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 150 + Math.random() * 400) } }, 20) }""")
            else:
                for pg in t.phones:
                    # The last answer opens the card, perhaps under somebody's finger.
                    if rnd(pg)["n"] == n and rnd(pg)["phase"] == "ask":
                        answer(pg)
            t.until(host, f"v.match.round.n === {n} && v.match.round.phase === 'show'", timeout=25_000)
        once(r["kind"], "show")
        return r["kind"]

    # --- the lobby
    mara.get_by_role("radio", name="Weißbier").click()
    jonas.get_by_role("radio", name="Spezi").click()
    t.phones[4].get_by_role("radio", name="Water").click()
    host.get_by_role("radio", name="12", exact=True).click()
    host.get_by_role("radio", name="Zünftig").click()
    t.until(jonas, "v.settings.cards === 12 && v.settings.cheeky && Object.keys(v.glasses).length === 3")
    t.shot(host, "02-lobby", full=True)
    t.shot(mara, "03-lobby-guest", full=True)
    host.get_by_role("button", name="Prost, let’s go").click()

    # --- twelve cards. The question has to be there, and to be readable.
    seen_text = "(e => { const c = getComputedStyle(e).color.match(/\\d+/g).map(Number); return e.innerText.length > 8 && c[0] + c[1] + c[2] < 300 })(document.querySelector('.hk-card h2'))"
    t.until(host, "v.match")
    expect(host.locator(".hk-card h2")).to_be_visible()
    assert host.evaluate(seen_text), "nobody can read the question"
    caught = False
    for i in range(12):
        t.until(host, f"v.match.at === {i + 1}")
        if i == 3:
            jonas.reload()
            t.until(jonas, "v.match", timeout=60_000)
        if i == 4:
            late = t.join("Zoe")
            expect(late.get_by_text("in from the next card").or_(late.locator(".btn.primary"))).to_be_visible()
        card()
        if t.view(mara)["match"]["rule"] and not caught:
            caught = True
            mara.get_by_role("button", name="Caught!").click()
            t.shot(mara, "caught-who")
            mara.locator(".sheet").get_by_role("button", name="Jonas").click()
            expect(jonas.get_by_text("You were caught")).to_be_visible()
            t.shot(jonas, "caught")
        # not the host: they may be at the bar
        go = t.phones[1 + i % 3].locator(".hk-play .btn.primary")
        expect(go).to_be_enabled()
        go.click()
    for pg in t.phones:
        expect(pg.get_by_role("heading", name="Schee war’s!")).to_be_visible()
    host.wait_for_timeout(2500)
    t.shot(host, "90-end", full=True)
    t.shot(mara, "91-end-guest", full=True)
    assert len(host.evaluate("JSON.parse(localStorage.getItem('sg:hock:seen'))")) >= 8

    # --- more rounds, until every kind has been on the table
    kinds = {"wer", "nia", "oder", "kennst", "zahl", "schwindel", "schnell", "paar", "regel", "wasser"}
    for _ in range(4):
        host.get_by_role("button", name="Another round").click()
        t.until(host, "!v.match.over")
        while not t.view(host)["match"]["over"] and {k for k, _ in shot} != kinds:
            n = rnd(host)["n"]
            card()
            expect(host.locator(".hk-play .btn.primary")).to_be_enabled()
            host.locator(".hk-play .btn.primary").click()
            t.until(host, f"v.match.over || v.match.round.n > {n}")
        if {k for k, _ in shot} == kinds:
            break
    assert {k for k, _ in shot} == kinds, kinds - {k for k, _ in shot}
    if not t.view(host)["match"]["over"]:
        host.evaluate("window.__sg.send({ type: 'end' })")
    host.get_by_role("button", name="Back to the table").click()
    t.until(mara, "!v.match")
