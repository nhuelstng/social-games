"""The door of a room: lock it, throw somebody out, let them back in, and a reload of the host in between.
Also with WEBRTC=1. For the other knobs see party.py."""
from party import BASE, QUERY, Table, expect

with Table("Watten", ["Niclas", "Mara"]) as t:
    host, mara = t.phones
    link = host.evaluate("window.__sg.snapshot().view.hostId")[:16]
    lock = host.get_by_role("switch", name="new people")
    expect(mara.get_by_role("switch", name="new people")).to_have_count(0)
    lock.click()
    expect(lock).to_be_checked()
    t.shot(host, "10-locked")

    def knock(name):
        pg = t._phone(name)
        pg.goto(f"{BASE}{QUERY}#/{t.code}/{t.id}/{link}")
        pg.get_by_placeholder("e.g. Mara").fill(name)
        pg.get_by_role("button", name=f"Join room {t.code}").click()
        return pg

    late = knock("Lena")
    expect(late.get_by_text("This room is locked")).to_be_visible(timeout=45_000)
    t.shot(late, "11-refused")
    host.reload()
    expect(host.get_by_role("switch", name="new people")).to_be_checked(timeout=20_000)
    t.until(mara, "v.players.every((p) => p.connected)", timeout=45_000)
    mara.reload()  # somebody with a seat gets back in
    t.until(mara, "v.me && v.players.length === 2", timeout=45_000)
    host.get_by_role("switch", name="new people").click()
    late.reload()
    t.until(late, "v.players.length === 3", timeout=45_000)
    host.get_by_role("button", name="Remove Lena").click()
    expect(late.get_by_text("You’re out of this room")).to_be_visible()
    t.shot(late, "12-removed")
    late.reload()
    expect(late.get_by_text("You’re out of this room")).to_be_visible(timeout=45_000)
    host.get_by_role("button", name="Let removed people back in").click()
    late.reload()
    t.until(late, "v.players.length === 3", timeout=45_000)
