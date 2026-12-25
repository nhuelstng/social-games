"""End-to-end test of Geheimrat: a whole game over the UI, with a reload in the middle of a term.

Usage (dev server must be running):
  uv run --with playwright python e2e/geheimrat.py
Env: PLAYERS (default 6, 5 to 10), END=train|elected|prussia|local (how it should end;
default train), and those in party.py (SG_BASE, SHOTS, WEBRTC, W, H).

The script reads who is what from each player's own view and lets them play towards END.
Every kind of screen is waited for and photographed once; after that the host skips the pauses.
"""
import os

from playwright.sync_api import expect

from party import WEBRTC, Table

N = int(os.environ.get("PLAYERS", 6))
END = os.environ.get("END", "train")
NAMES = ["Niclas", "Mara", "Jonas", "Leni", "Korbinian", "Sepp", "Vroni", "Max-Emanuel", "Resi", "Xaver"][:N]
PAUSES = ("counted", "decree", "powered")


def hold(t, pg, sel, shot):
    """Press and hold, look, let go."""
    b = pg.locator(sel).bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    expect(pg.locator(".gh-role")).to_be_visible()
    t.shot(pg, shot)
    pg.mouse.up()
    expect(pg.locator(".gh-role")).to_have_count(0)


def play(t):
    seen: set[str] = set()
    host = t.host
    host.get_by_role("button", name="Open the meeting").click()
    page = {}
    for i, pg in enumerate(t.phones):
        t.until(pg, "v.round?.phase === 'reveal'")
        v = t.view(pg)
        page[v["me"]] = pg
        hold(t, pg, ".gh-pass", f"02-papers-{v['round']['role']}")
        pg.get_by_role("button", name="I know who I am").click()
    roles = {i: t.view(pg)["round"]["role"] for i, pg in page.items()}
    boss = next(i for i, r in roles.items() if r == "geheimrat")
    name = {p["id"]: p["name"] for p in t.view(host)["players"]}
    want_local = END == "local"
    stoves = 0

    def look(key, *pages):
        """A picture of each of these phones, the first time this happens."""
        if key in seen:
            return False
        seen.add(key)
        for suffix, pg in pages:
            pg.wait_for_timeout(150)
            t.shot(pg, f"{len(seen) + 2:02}-{key}-{suffix}")
        return True

    def choose(pg, pid):
        pg.locator("button.gh-seat", has=pg.locator(".gh-name").get_by_text(name[pid], exact=True)).click()

    for _ in range(200):
        r = t.view(host)["round"]
        phase, term, refused = r["phase"], len(r["terms"]), r["refused"]
        if phase == "over":
            break
        mayor, clerk = page[r["mayor"]], page.get(r["clerk"])
        other = next(pg for i, pg in page.items() if i not in (r["mayor"], r["clerk"], *r["out"]))
        danger = len(r["prussian"]) >= 3
        before = f"{phase}/{term}/{refused}"

        if phase == "nominate":
            ok = r["choice"]
            pid = boss if boss in ok and danger and END == "elected" else next((i for i in ok if not (danger and i == boss)), ok[0])
            t.until(mayor, "v.round.phase === 'nominate' && v.round.mayor === v.me")
            choose(mayor, pid)
            look("nominate-danger" if danger else "nominate", ("mayor", mayor), ("other", other))
            mayor.get_by_role("button", name=f"Propose {name[pid]}").click()
        elif phase == "vote":
            # The very first pair is voted down (three for END=local: the Stammtisch steps in), and nobody elects the Geheimrat by accident.
            yes = term >= (3 if want_local else 1) and not (danger and r["clerk"] == boss and END != "elected")
            voters = [i for i in page if i not in r["out"]]
            for k, i in enumerate(voters):
                pg = page[i]
                t.until(pg, "v.round.phase === 'vote'")
                if k == len(voters) - 1:
                    look("vote", ("voted", page[voters[0]]), ("open", pg))
                pg.get_by_role("button", name="Jawoi" if yes or k == 0 else "Naa").click()
        elif phase == "mayor":
            t.until(mayor, "v.round.hand.length === 3")
            wanted = [d for d in t.view(mayor)["round"]["hand"] if (d > 5) == want_local]
            mayor.locator("button.gh-pick").nth(t.view(mayor)["round"]["hand"].index((wanted or t.view(mayor)["round"]["hand"])[0])).click()
            look("mayor-danger" if danger else "mayor", ("mayor", mayor), ("clerk", clerk))
            mayor.get_by_role("button", name="Drop this").click()
        elif phase == "clerk":
            t.until(clerk, "v.round.hand.length === 2")
            if look("clerk", ("clerk", clerk), ("other", other)) and not (WEBRTC and clerk is host):
                clerk.reload()
                t.until(clerk, "v.round?.hand.length === 2", timeout=60_000)
            if len(r["prussian"]) >= 5 and not refused and stoves < 2:
                stoves += 1
                clerk.get_by_role("button", name="to burn both").click()
            else:
                hand = t.view(clerk)["round"]["hand"]
                wanted = [d for d in hand if (d <= 5) == want_local]
                clerk.locator("button.gh-pick").nth(hand.index((wanted or hand)[0])).click()
                look("pass", ("clerk", clerk))
                clerk.get_by_role("button", name="Pass this").click()
        elif phase == "veto":
            t.until(mayor, "v.round.phase === 'veto' && v.round.hand.length === 2")
            look("veto", ("mayor", mayor), ("clerk", clerk))
            mayor.get_by_role("button", name="has to pass one" if stoves == 1 else "Burn both").click()
        elif phase == "power":
            kind = r["power"]
            t.until(mayor, "v.round.phase === 'power'")
            if kind == "drawer":
                look("drawer", ("mayor", mayor), ("other", other))
                mayor.get_by_role("button", name="Close the drawer").click()
            else:
                ok = [i for i in r["choice"] if i != boss]
                pid = boss if kind == "ticket" and END == "train" and boss in r["choice"] else ok[0]
                choose(mayor, pid)
                look(kind, ("mayor", mayor), ("other", other))
                mayor.locator(".actions .btn.primary").click()
        elif phase in PAUSES:
            what = f"powered-{r['terms'][-1]['power']['kind']}" if phase == "powered" else phase
            if phase == "counted" and danger and r["terms"][-1]["elected"]:
                what += "-danger"
            if phase == "decree":
                what += "-stammtisch" if r["terms"][-1].get("stammtisch") else "-local" if r["terms"][-1]["decree"] <= 5 else "-prussian"
            t.until(other, f"v.round.phase === '{phase}'")
            if what not in seen:
                other.wait_for_timeout(1300)
            first = look(what, ("mayor", mayor), ("other", other))
            if what == "powered-papers":
                mayor.get_by_role("button", name="Give them back").click()
            elif not first:
                host.evaluate("window.__sg.send({ type: 'skip' })")
        t.until(host, f"`${{v.round.phase}}/${{v.round.terms.length}}/${{v.round.refused}}` !== '{before}'")
        if term == 3 and "minutes" not in seen:
            other.get_by_role("button", name="Minutes").click()
            look("minutes", ("other", other))
            other.get_by_role("button", name="Close").click()
            hold(t, other, ".gh-peek", "99-peek")

    r = t.view(host)["round"]
    print("ended:", r["winner"], r["ending"], "after", len(r["terms"]), "terms;", sorted(seen))
    ending = {"train": ("local", "train"), "elected": ("prussian", "elected"), "prussia": ("prussian", "decrees"), "local": ("local", "decrees")}[END]
    # Six Prussian decrees can come before the right people meet; then the game is over as well.
    assert (r["winner"], r["ending"]) in (ending, ("prussian", "decrees")), r["ending"]
    host.wait_for_timeout(300)
    t.shot(host, "90-end")
    t.shot(host, "91-end-full", full=True)
    expect(t.phones[1].locator(".gh-cast li")).to_have_count(N)
    host.get_by_role("button", name="Another game").click()
    t.until(t.phones[1], "v.round.phase === 'reveal' && v.round.terms.length === 0")


with Table("Geheimrat", NAMES) as t:
    t.shot(t.host, "01-lobby", full=True)
    t.host.get_by_role("button", name="Rules").click()
    t.shot(t.host, "01-rules")
    t.host.get_by_role("button", name="Got it").click()
    play(t)
