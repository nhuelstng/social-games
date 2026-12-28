"""Two players in two different (virtual) networks: does joining work, and which way?

Every player's browser runs in its own network namespace behind a router. The networks have no
way to the internet of their own: web pages and relays go through the machine's usual HTTPS_PROXY,
only the direct connection between the players crosses the virtual network, with its own STUN and DNS server.
Linux with passwordless sudo, iproute2 and nftables. Everything it sets up is called sgl<pid>-*, and gone afterwards;
several runs can go side by side.

  uv run --with playwright python e2e/netlab.py                     # all networks, Chromium, deployed page
  uv run --with playwright python e2e/netlab.py isolated two-homes  # just these
Env: SG_BASE (e.g. http://localhost:5173/social-games/), HOST_BROWSER, GUEST_BROWSER (chromium, firefox, webkit),
GAME, REPORT=1 (print the guest's connection details; the page
     offers them only where something is wrong, e.g. GAME=kart on a detour)
Browsers: uv run --with playwright playwright install firefox webkit, then
          sudo env "PATH=$PATH" uv run --no-project --with playwright playwright install-deps webkit
"""
import atexit, json, os, shutil, signal, socket, subprocess, sys, tempfile, threading, time
from urllib.parse import urlparse

BASE = os.environ.get("SG_BASE", "https://nhuelstng.github.io/social-games/")
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
TAG = f"sgl{os.getpid()}-"
STUN = "203.0.113.1"
STUN_NAMES = ["stun.l.google.com", "stun1.l.google.com", "stun2.l.google.com", "stun.cloudflare.com"]

# name: (what it is, guest's router, rules for the shared Wi-Fi, NAT options, the way it should go)
NETWORKS = {
    "same-wifi": ("same Wi-Fi, nothing in the way", "a", "", "", "direct"),
    "no-mdns": ("same Wi-Fi, local names don't resolve", "a", "udp dport 5353 drop", "", "detour"),
    "isolated": ("guest Wi-Fi: devices can't see each other", "a", "ether type { ip, arp } iifname { ph, pg } oifname { ph, pg } drop", "", "detour"),
    "two-homes": ("two homes, ordinary routers", "b", "", "", "direct"),
    "strict": ("two homes, routers with a new port for everyone", "b", "", "fully-random", "detour"),
}


def sh(cmd, check=True):
    return subprocess.run(["sudo", "-n", "sh", "-ec", cmd.replace("sgl-", TAG)], check=check, capture_output=not check)


def pump(a, b):
    try:
        while d := a.recv(65536):
            b.sendall(d)
    except OSError:
        pass
    for s in (a, b):
        try:
            s.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass


def tunnel(listen, connect):
    """Hands every connection to `listen` on to `connect`; a str is a unix socket, a tuple host and port."""
    kind = lambda a: socket.AF_UNIX if isinstance(a, str) else socket.AF_INET
    srv = socket.socket(kind(listen))
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(listen)
    srv.listen(64)

    def serve():
        while True:
            c, _ = srv.accept()
            u = socket.socket(kind(connect))
            try:
                u.connect(connect)
            except OSError:
                c.close()
                continue
            for pair in ((c, u), (u, c)):
                threading.Thread(target=pump, args=pair, daemon=True).start()

    threading.Thread(target=serve, daemon=True).start()


def tunnels():
    """What a browser in a namespace needs from outside: the proxy, and the dev server if there is one."""
    ends = []
    for url in (PROXY, BASE):
        u = urlparse(url or "")
        if u.hostname in ("127.0.0.1", "localhost"):
            ends.append((u.hostname, u.port))
    return [("127.0.0.1", port) for _, port in ends]


def stun(d, ip, port):
    if len(d) < 20 or d[:2] != b"\x00\x01":
        return None
    cookie = d[4:8]
    addr = bytes(x ^ y for x, y in zip(socket.inet_aton(ip), cookie))
    attr = b"\x00\x20\x00\x08\x00\x01" + (port ^ int.from_bytes(cookie[:2], "big")).to_bytes(2, "big") + addr
    return b"\x01\x01" + len(attr).to_bytes(2, "big") + d[4:20] + attr


def dns(d, *_):
    end, labels = 12, []
    while d[end]:
        labels.append(d[end + 1 : end + 1 + d[end]].decode().lower())
        end += 1 + d[end]
    end += 5
    known = ".".join(labels) in STUN_NAMES
    answer = known and d[end - 4 : end - 2] == b"\x00\x01"  # an A record; there is no IPv6 here
    head = d[:2] + (b"\x81\x80" if known else b"\x81\x83") + b"\x00\x01" + (b"\x00\x01" if answer else b"\x00\x00") + bytes(4)
    return head + d[12:end] + (b"\xc0\x0c\x00\x01\x00\x01\x00\x00\x00\x3c\x00\x04" + socket.inet_aton(STUN) if answer else b"")


def internet():
    """All there is outside: says who you are (STUN) and where that service is (DNS)."""

    def serve(port, answer):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.bind((STUN, port))
        while True:
            d, who = s.recvfrom(2048)
            if out := answer(d, *who):
                s.sendto(out, who)

    for port, answer in ((19302, stun), (3478, stun), (53, dns)):
        threading.Thread(target=serve, args=(port, answer)).start()


SNAP = "(() => { const s = window.__sg?.snapshot(); return s && [s.status, !!s.detour, s.view?.players.filter(p => p.connected).length ?? 0] })()"


def player(name, browser, sockdir):
    """Runs inside a namespace; takes one JSON command per line and answers with one."""
    from playwright.sync_api import sync_playwright

    for addr in tunnels():
        tunnel(addr, f"{sockdir}/{addr[1]}")
    with sync_playwright() as p:
        proxy = {"server": PROXY, "bypass": "localhost,127.0.0.1"} if PROXY else None
        if browser == "firefox":
            # Firefox only knows the certificates in its profile: take the ones Chromium uses (a proxy may have its own).
            profile, store = tempfile.mkdtemp(dir=sockdir), os.path.expanduser("~/.pki/nssdb")
            for f in ("cert9.db", "key4.db"):
                if os.path.exists(f"{store}/{f}"):
                    shutil.copy(f"{store}/{f}", profile)
            pg = p.firefox.launch_persistent_context(profile, proxy=proxy, bypass_csp=True).new_page()
        else:
            pg = getattr(p, browser).launch(proxy=proxy).new_page(bypass_csp=True)
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)[:200]))
        # No clipboard in here, so the page shows the details instead.
        pg.add_init_script("Object.defineProperty(navigator, 'clipboard', { value: undefined })")
        print(json.dumps("ready"), flush=True)
        for line in sys.stdin:
            do, arg = json.loads(line)
            try:
                if do == "check":
                    pg.goto(BASE)
                    pg.locator(".mn-net").click()
                    pg.wait_for_function("document.querySelector('.mn-net').dataset.verdict", timeout=20000)
                    out = pg.locator(".mn-net").get_attribute("data-verdict")
                elif do == "create":
                    pg.goto(f"{BASE}#/{arg}")
                    pg.get_by_placeholder("e.g. Mara").fill(name)
                    pg.get_by_role("button", name="Create a room").click()
                    pg.wait_for_function("location.hash.split('/').length === 3")
                    pg.wait_for_timeout(1500)
                    out = pg.url
                elif do == "join":
                    pg.goto(arg)
                    pg.get_by_placeholder("e.g. Mara").fill(name)
                    pg.get_by_role("button", name="Join room").click()
                    t, out = time.time(), None
                    while time.time() - t < 30:
                        out = pg.evaluate(SNAP)
                        if out and out[0] == "connected":
                            break
                        pg.wait_for_timeout(200)
                    out = [*(out or ["no session", False, 0]), round(time.time() - t, 1), errors]
                elif do == "details":
                    pg.get_by_role("button", name="Copy connection details").click(timeout=arg)
                    out = pg.get_by_label("Connection details", exact=True).input_value()
            except Exception as e:
                out = {"error": str(e)[:300], "page": errors}
            print(json.dumps(out), flush=True)


def clean_up():
    # Some of it may already be gone; that must not keep the rest from going.
    sh("set +e; for n in wan ra rb host guest; do ip netns pids sgl-$n 2>/dev/null | xargs -r kill 2>/dev/null; ip netns del sgl-$n 2>/dev/null; rm -rf /etc/netns/sgl-$n; done", check=False)


def build(guest_router, wifi, nat):
    hosts = f"127.0.0.1 localhost {socket.gethostname()}\\n"
    # No IPv6: its addresses settle late, and a page that is loading then fails with ERR_NETWORK_CHANGED.
    cmd = """
for n in wan ra rb host guest; do ip netns add sgl-$n; ip netns exec sgl-$n sysctl -qw net.ipv6.conf.all.disable_ipv6=1 net.ipv6.conf.default.disable_ipv6=1; ip -n sgl-$n link set lo up; done
ip -n sgl-wan link add name net0 type bridge; ip -n sgl-wan addr add 203.0.113.1/24 dev net0; ip -n sgl-wan link set net0 up
ip netns exec sgl-wan sysctl -qw net.ipv4.ip_unprivileged_port_start=0
i=10
for r in ra rb; do
  ip -n sgl-wan link add $r type veth peer name wan netns sgl-$r
  ip -n sgl-wan link set $r master net0 up
  ip -n sgl-$r addr add 203.0.113.$i/24 dev wan; ip -n sgl-$r link set wan up
  ip -n sgl-$r link add lan type bridge; ip -n sgl-$r addr add 192.168.$i.1/24 dev lan; ip -n sgl-$r link set lan up
  ip netns exec sgl-$r sysctl -qw net.ipv4.ip_forward=1
"""
    # Port-preserving like most home routers; nothing comes in uninvited, and no way back in through the own public address.
    cmd += f"""  ip netns exec sgl-$r nft -f - <<X
table ip r {{ chain post {{ type nat hook postrouting priority 100; oifname wan masquerade {nat}
  }}
  chain uninvited {{ type filter hook input priority 0; ct state established,related accept; iifname wan drop
  }}
  chain through {{ type filter hook forward priority 0; policy drop; ct state established,related accept; iifname lan oifname wan accept
  }}
}}
X
  i=$((i+10))
done
connect() {{ # player, port on the router, router, subnet, address
  ip -n sgl-$3 link add $2 type veth peer name eth0 netns sgl-$1
  ip -n sgl-$3 link set $2 master lan up
  ip -n sgl-$1 addr add 192.168.$4.$5/24 dev eth0; ip -n sgl-$1 link set eth0 up
  ip -n sgl-$1 route add default via 192.168.$4.1
  mkdir -p /etc/netns/sgl-$1; printf '{hosts}' > /etc/netns/sgl-$1/hosts; echo 'nameserver {STUN}' > /etc/netns/sgl-$1/resolv.conf
}}
connect host ph ra 10 11
connect guest pg {"ra 10 12" if guest_router == "a" else "rb 20 12"}
"""
    if wifi:
        cmd += f"ip netns exec sgl-ra nft 'table bridge w {{ chain wifi {{ type filter hook forward priority 0; {wifi}\n}}\n}}'\n"
    sh(cmd)


def inside(ns, *args):
    keep = {k: os.environ[k] for k in ("PATH", "HOME", "HTTPS_PROXY", "https_proxy", "PLAYWRIGHT_BROWSERS_PATH", "VIRTUAL_ENV") if k in os.environ}
    keep["SG_BASE"] = BASE
    cmd = ["sudo", "-n", "ip", "netns", "exec", TAG + ns, "sudo", "-n", "-u", os.environ["USER"], "env", *[f"{k}={v}" for k, v in keep.items()], sys.executable, __file__, *args]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)


def stop(*_):
    # uv passes the signal on, so it comes twice; the second must not interrupt the clean-up.
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, signal.SIG_IGN)
    sys.exit("stopped")


def main(names):
    browsers = [os.environ.get(f"{w}_BROWSER", "chromium") for w in ("HOST", "GUEST")]
    sockdir = tempfile.mkdtemp(prefix="sgl-")
    atexit.register(shutil.rmtree, sockdir, ignore_errors=True)
    for addr in tunnels():
        tunnel(f"{sockdir}/{addr[1]}", addr)

    def ask(p, *cmd):
        p.stdin.write(json.dumps(cmd) + "\n")
        p.stdin.flush()
        return json.loads(p.stdout.readline())

    failed = []
    print(f"{BASE}, host {browsers[0]}, guest {browsers[1]}")
    for name in names:
        what, router, wifi, nat, expected = NETWORKS[name]
        if name == "same-wifi" and browsers.count("webkit") == 1:
            # WebKit on Linux announces its local name through the system's Avahi, outside the virtual network,
            # where no other browser hears it. Safari does this differently, so this says nothing about Safari.
            expected = "detour"
            what += " (but WebKit's local name can't be seen in here)"
        clean_up()
        try:
            build(router, wifi, nat)
            inside("wan", "--internet")
            host, guest = [inside(ns, "--player", n, b, sockdir) for ns, n, b in (("host", "Anna", browsers[0]), ("guest", "Bert", browsers[1]))]
            host.stdout.readline(), guest.stdout.readline()
            # What the start page says about each of the two networks.
            says, want = [ask(p, "check", None) for p in (host, guest)], ["strict" if name == "strict" else "good"] * 2
            print(f"{'ok  ' if says == want else 'FAIL'} {name:10} start page says {says}", flush=True)
            if says != want:
                failed.append(f"{name}: start page")
            link = ask(host, "create", os.environ.get("GAME", "schafkopf"))
            got = ask(guest, "join", link) if isinstance(link, str) else link
            if isinstance(got, list):
                status, detour, players, seconds, errors = got
                way = "nothing" if status != "connected" else "detour" if detour else "direct"
                ok = way == expected and players == 2 and not errors
                print(f"{'ok  ' if ok else 'FAIL'} {name:10} {way:8} {seconds:5}s  {what}{'' if way == expected else f' (expected: {expected})'} {errors or ''}", flush=True)
            else:
                ok = False
                print("FAIL", name, got, flush=True)
            if not ok:
                failed.append(name)
            if os.environ.get("REPORT"):
                print(ask(guest, "details", 15000))
        finally:
            clean_up()
    sys.exit(f"failed: {failed}" if failed else 0)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--internet"]:
        internet()
    elif sys.argv[1:2] == ["--player"]:
        player(*sys.argv[2:])
    else:
        for sig in (signal.SIGTERM, signal.SIGINT):
            signal.signal(sig, stop)
        main(sys.argv[1:] or list(NETWORKS))
