# social-games

Web-App für soziale Deduktionsspiele, deployed auf GitHub Pages:
<https://nhuelstng.github.io/social-games/>

## Brief

> Erstelle eine Web-App für soziale Deduktionsspiele auf Basis von React und
> Vite. Die Anwendung muss komplett ohne Backend funktionieren und den gesamten
> Spielzustand in Echtzeit über die BroadcastChannel-API oder WebRTC zwischen
> den Clients synchronisieren. Beachte dabei ein robustes State-Management für
> Rollenverteilung, Timer und Abstimmungen, damit das Spiel ohne Server zuverlässig läuft.

## Rahmenbedingungen

- **Stack:** React + Vite, TypeScript. Kein Backend, kein Server — GitHub Pages
  ist statisches Hosting.
- **Sync:** BroadcastChannel-API (gleicher Browser, mehrere Tabs/Fenster) oder
  WebRTC (mehrere Geräte/Netzwerke). Spielzustand deterministic repliziert;
  Rollenverteilung, Timer und Abstimmungen müssen auch bei rejoins und
  Race-Conditions konsistent bleiben.
- **Deploy:** GitHub Pages aus dem `main`-Branch; Vite `base`-Pfad auf
  `/social-games/` setzen. Deployment über GitHub Actions
  (`.github/workflows/deploy.yml`).
- **Arbeitsweise:** Vertikale Slices, TDD wo sinnvoll, signoff commits (`git commit -s`).

## Architektur

- `src/game/` – reiner, deterministischer Reducer (`reduce(state, action, env)`)
  für Lobby → reveal → discuss → vote → guess → result. `viewFor()` erzeugt pro
  Spieler eine Sicht ohne fremde Geheimnisse. Tests: `imposter.test.ts`.
- `src/net/` – host-autoritative Sessions über ein `Transport`-Interface.
  Der Host (Ersteller des Raums) hält den vollen State, Clients senden nur
  Intents. Jede View trägt `(epoch, seq)`; ältere werden verworfen. Stabile
  `PlayerId` (localStorage) ⇒ Reload/Sperrbildschirm = Rejoin auf denselben Platz.
  Host speichert den State lokal und setzt nach Reload fort. Timer laufen als
  `endsAt` in Host-Zeit; Clients korrigieren per Clock-Offset.
- Transports: `trystero.ts` (WebRTC, Signaling über öffentliche Nostr-Relays,
  verschlüsselt mit dem Raumcode), `broadcast.ts` (BroadcastChannel, `?local`
  im URL ⇒ jeder Tab ist ein eigener Spieler), `memory.ts` (Tests).
- `src/ui/` – „Papercut Night“-Design, mobile first. Raumcode steht im Hash
  (`#/ABCD`), damit Links einladen und Reloads automatisch rejoinen.

## Entwicklung

- Node 22 via `mise` (`mise.toml`). `npm run dev`, `npm test`, `npm run build`.
- Lokal mehrspielern: `http://localhost:5173/social-games/?local` in mehreren Tabs.
- E2E (Playwright/Python, Dev-Server muss laufen):
  `uv run --with playwright python e2e/play_local.py` (ganze Runde, 4 Tabs) und
  `e2e/webrtc.py` (echtes WebRTC zwischen zwei isolierten Browsern; in VMs
  Chromium mit `--disable-features=WebRtcHideLocalIpsWithMdns`).
