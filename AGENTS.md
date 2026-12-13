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
