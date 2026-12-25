"""Schmarrn through the UI: a whole game with four players, one of whom reloads
while writing, types the truth by accident and asks the cook for help; a fifth
guest comes late, one drops out. For the knobs (SG_BASE, SHOTS, WEBRTC, W, H) see
party.py. The truths come from the dev server, so this needs `npm run dev`.
"""
from party import Table, expect

LIES = ["a wet Tuesday", "three angry geese", "my grandmother's hat", "Nothing at all.", "a bicycle bell"]



with Table("Schmarrn", ["Niclas", "Mara", "Jonas", "Maximiliane"]) as t:
    host, mara, jonas, maxi = t.phones
    truths = dict(host.evaluate(
        "import(location.pathname + 'src/game/schmarrn/questions.ts').then(m => m.QUESTIONS.map(q => [q.q, q.a]))"
    ))

    def match(pg):
        return t.view(pg)["match"]

    def lie(pg, text):
        pg.get_by_label("Your lie").or_(pg.get_by_label("Now a lie, please")).fill(text)
        pg.get_by_role("button", name="Into the pan").click()

    def take(pg, wish=None):
        """Takes a piece: `wish(text)` if there is one like that, else the first that is allowed."""
        m = match(pg)
        ok = [i for i in range(len(m["options"])) if i != m["mine"]]
        i = next((i for i in ok if wish and wish(m["options"][i])), ok[0])
        pg.locator(".sm-pan .sm-piece").nth(i).click()

    t.shot(host, "02-lobby", full=True)
    t.shot(mara, "03-lobby-guest", full=True)
    host.get_by_role("radio", name="4", exact=True).click()
    host.get_by_role("radio", name="2 min").click()
    host.get_by_role("radio", name="1 min").click()
    host.get_by_role("button", name="Sprüch").click()
    host.get_by_role("button", name="Sprüch").click()
    t.until(mara, "v.settings.rounds === 4 && v.settings.cats.length === 3")
    host.get_by_role("button", name="Light the stove").click()

    # --- first question, every detail
    for pg in t.phones:
        t.until(pg, "v.match?.phase === 'write'")
    assert host.evaluate("scrollY") == 0, "the question opens above the screen"
    t.shot(host, "10-write")
    truth = truths[match(mara)["q"]]
    lie(mara, truth)
    expect(mara.get_by_role("alert")).to_contain_text("That is the truth")
    t.shot(mara, "11-caught")
    jonas.get_by_role("button", name="Help me lie").click()
    expect(jonas.get_by_role("button", name="Take it")).to_be_visible()
    t.shot(jonas, "12-whisper")
    jonas.get_by_role("button", name="Take it").click()
    jonas.get_by_role("button", name="Into the pan").click()
    expect(jonas.get_by_text("Your lie is in the pan")).to_be_visible()
    # changing one's mind, but not to the truth
    jonas.get_by_role("button", name="Change it").click()
    lie(jonas, truth)
    expect(jonas.get_by_role("alert")).to_contain_text("That is the truth")
    # a reload with a half-written lie
    maxi.get_by_label("Your lie").fill("half a thou")
    maxi.reload()
    expect(maxi.get_by_label("Your lie")).to_have_value("half a thou", timeout=30_000)
    lie(maxi, LIES[2])
    # a late guest watches
    late = t.join("Zoe")
    expect(late.get_by_text("just in time to watch")).to_be_visible()
    t.shot(late, "13-late")
    lie(host, LIES[0])
    t.shot(host, "14-handed-in")
    lie(mara, LIES[1])
    if match(host)["phase"] == "write" and match(jonas)["myLie"] is None:
        lie(jonas, LIES[3])

    for pg in t.phones:
        t.until(pg, "v.match.phase === 'pick'")
    assert late.locator(".sm-pan .sm-piece:not([disabled])").count() == 0
    mara.wait_for_timeout(900)
    t.shot(mara, "20-pan", full=True)
    take(mara, lambda x: "TUESDAY" in x)
    take(jonas, lambda x: "TUESDAY" in x)
    mara.wait_for_timeout(500)
    t.shot(mara, "21-taken")
    take(host, lambda x: "HAT" in x)
    take(maxi, lambda x: x.lower() in truth.lower())
    # --- the show
    names = set()
    while match(host)["phase"] == "reveal":
        m = match(host)
        name = f"30-reveal-{len(m['shown'])}{'-drum' if m['drumroll'] else '-cook' if m['shown'][-1]['kind'] else '-taken'}"
        host.wait_for_timeout(1300 if name.endswith("-taken") else 500)
        if name not in names:
            t.shot(host, name)
            t.shot(jonas, name + "-jonas")
            names.add(name)
            if m["shown"] and m["shown"][-1]["kind"] == "truth":
                host.wait_for_timeout(1100)
                t.shot(host, name + "-true")
        host.wait_for_timeout(200)
    for pg in t.phones:
        t.until(pg, "v.match.phase === 'score'")
    mara.wait_for_timeout(600)
    t.shot(host, "40-score")
    t.shot(mara, "40-score-all", full=True)
    assert match(mara)["scores"][t.view(host)["me"]] >= 4

    # --- one drops out, the others don't wait forever
    host.get_by_role("button", name="Next question").click()
    t.until(late, "v.match.phase === 'write' && v.match.ids.includes(v.me)")
    maxi.close()
    t.phones.remove(maxi)
    t.until(host, "v.players.some(p => !p.connected)", timeout=60_000)

    for n in range(2, 5):
        for i, pg in enumerate(t.phones):
            t.until(pg, f"v.match.n === {n} && v.match.phase === 'write'")
            lie(pg, LIES[i])
        if n == 2:
            t.shot(host, "50-one-offline")
        t.until(host, "v.match.phase === 'pick'", timeout=15_000)
        if n == 4:
            host.wait_for_timeout(900)
            t.shot(host, "51-last-pan", full=True)
        for i, pg in enumerate(t.phones):
            t.until(pg, "v.match.phase === 'pick'")
            take(pg, lambda x: x == ["THREE ANGRY GEESE", "MY GRANDMOTHER'S HAT", "NOTHING AT ALL", "ZZ"][(i + n) % 4])
        t.until(host, "v.match.phase === 'reveal'", timeout=15_000)
        while match(host)["phase"] == "reveal":
            # by script, because the button may vanish under the mouse
            host.evaluate("[...document.querySelectorAll('.sm-show > button')].find(b => b.innerText === 'Faster')?.click()")
            host.wait_for_timeout(150)
        if n < 4:
            host.locator(".actions .btn.primary").click()
    t.shot(host, "60-last-score")
    host.get_by_role("button", name="The bill, please").click()
    for pg in t.phones:
        expect(pg.locator(".sm-winner")).to_be_visible()
    host.wait_for_timeout(1000)
    t.shot(host, "70-podium-falling")
    host.wait_for_timeout(2500)
    t.shot(host, "71-podium")
    t.shot(mara, "72-podium-all", full=True)
    seen = host.evaluate("JSON.parse(localStorage.getItem('sg:schmarrn:seen')).length")
    assert seen == 4, seen
    host.get_by_role("button", name="Another pan").click()
    t.until(mara, "v.match.n === 1 && v.match.phase === 'write'")
    host.evaluate("window.__sg.send({ type: 'lobby' })")
    t.until(mara, "!v.match")
