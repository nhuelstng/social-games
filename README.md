# Social Games

**21 party games with a Bavarian accent. Open a page, share a link, play together.**

[![Build and deploy](https://github.com/nhuelstng/social-games/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/nhuelstng/social-games/actions/workflows/deploy.yml)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/license-CC%20BY--NC--SA%204.0-blue.svg)](LICENSE)

### [▶ Play now](https://nhuelstng.github.io/social-games/)

Everybody plays in the browser of their own phone or computer. There is no app, no account, no ads and no tracking.
There is no game server either: the devices talk directly to each other. In English, German and Bavarian.

![The start page with its shelves of games and a carved clock that picks one for you](docs/images/menu.webp)

| | |
|---|---|
| ![Almabtrieb: karts at the starting line in an Alpine village](docs/images/kart.webp) | ![Bavaria Fortress: a castle with houses, fields and woods around it](docs/images/fortress.webp) |
| ![Schafkopf: a card table in a Wirtshaus](docs/images/schafkopf.webp) | ![Bockerlbahn: railway lines on an old map of Bavaria](docs/images/bockerlbahn.webp) |

## The games

| Game | Players | What it is |
|---|---|---|
| **Talk and bluff** | | |
| Zuagroast | 3–12 | Everybody knows the secret word, except the one who only just moved here |
| Wolpertinger | 5–15 | Secret roles, lies and votes in a mountain village |
| Geheimrat | 5–10 | Hidden roles on the village council |
| Mord am Stammtisch | 3–8 | A whodunit in which everybody knows a different piece |
| Schmarrn | 3–10 | Make up an answer, and find the true one among the others |
| Stille Post | 3–10 | The telephone game, with drawings |
| Hock di her | 3–12 | Questions and tall stories, for old friends and new ones |
| **Quick hands** | | |
| Almabtrieb | 1–12 | A kart race with dumplings to throw and cows on the road |
| Ozapft | 1–6 | Run a beer tent together |
| Kuchlchaos | 2–8 | Shout orders across the kitchen, before the Dackel eats the sausage |
| Maibaumdiebe | 1–8 | Two villages, one maypole, and a theft by night |
| Rauhnacht | 1–10 | A snowed-in village, and some of the neighbours are demons |
| Eisstock | 1–8 | Bavarian curling |
| Plattln | 1–8 | A Schuhplattler, in time with the band |
| **Build and rule** | | |
| Kinireich | 1–4 | Real-time strategy with eight peoples from Bavaria and Austria |
| Bavaria Fortress | 1–4 | Build a castle, feed its people, hold the walls |
| Gmoa | 1–6 | A board game about a village: harvest, haggle, and vote on new laws |
| Bockerlbahn | 1–5 | Draw railway lines across Bavaria and the Alps |
| Oane geht no | 1–6 | Run a tiny pub, and know when to stop |
| **Cards** | | |
| Schafkopf | 4 | The Bavarian classic, with your house rules |
| Watten | 1–4 | Five cards, three tricks, and a wink to your partner |
| Gwand | 1–8 | A card duel between two village clubs |

## How it works

- **The host's device runs the game.** Whoever creates a room keeps its full state. The others send what they want
  to do. In games with secrets, they only get back what they are allowed to see: your cards or your role are not sent to other guests.
- **The devices connect directly** over WebRTC. Public [Nostr](https://nostr.com) relays help them find each other.
  If a direct connection fails, most games carry on through those relays, encrypted.
- **Reloads, locked screens and bad connections are normal.** Players come back to their seat, and the host's device
  picks up the game where it was.
- **Each device proves who it is** with a key of its own for every room. The host can lock the room and remove people.

Without a server, some things can't be prevented: a host who changes the code can see everything, and directly
connected players can learn each other's IP address. Play with people you trust.

## Development

You need Node.js 22.

```sh
git clone https://github.com/nhuelstng/social-games.git
cd social-games
npm ci
npm run dev
```

Then open <http://localhost:5173/social-games/?local> in several tabs: with `?local`, every tab is a player of its own.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit tests: rules, networking, attacks, translations |
| `npm run typecheck` | Type check |
| `npm run build` | Type check and production build in `dist/` |
| `uv run --with playwright python e2e/<name>.py` | Browser test of a game; needs [uv](https://docs.astral.sh/uv/) and a running development server |

Built with TypeScript, React, Vite, three.js and [Trystero](https://github.com/dmotz/trystero).

| Folder | Contents |
|---|---|
| `src/game/` | Rules, one folder per game, without any user interface |
| `src/net/` | Rooms, connections, identity |
| `src/ui/` | Everything you see and hear |
| `src/lang/` | Translations |
| `e2e/` | Browser tests |
| `mcp-server/` | Lets AI agents take a seat at the Schafkopf table |

[AGENTS.md](AGENTS.md) describes the architecture in detail and explains step by step how to add a game or a kart
course; [src/lang/README.md](src/lang/README.md) covers translations. Both are in German.

### Your own copy

Every push to `main` is published by GitHub Actions. In a fork, choose "GitHub Actions" as the source under
Settings → Pages. If your repository has another name, change `base` in `vite.config.ts`. For a legal notice
(Impressum), set the repository secrets `IMPRESSUM_NAME`, `IMPRESSUM_ADDRESS` and `IMPRESSUM_MAIL`; without them,
the page only shows the privacy notice. Check that notice too: it has to be true for your copy.

## Contributing

Bug reports, ideas, translations and pull requests are welcome.

- For anything bigger, please open an [issue](https://github.com/nhuelstng/social-games/issues) first.
- Run `npm test` and `npm run build` before you open a pull request. New rules need a test.
- Sign off your commits with `git commit -s`. Your contribution is published under the licence below.
- Please don't describe security problems in a public issue. Report them privately under
  [Security → Report a vulnerability](https://github.com/nhuelstng/social-games/security/advisories/new).

## Licence

© 2026 nhuelstng and contributors. Licensed under
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/)
(CC BY-NC-SA 4.0). The [full text](LICENSE) is what counts; in short:

- **You may** use, share and change the project.
- **Give credit:** name the project, link to it and to the licence, and say what you changed.
- **Not for commercial use.**
- **Keep it free:** if you publish a changed version, use the same licence.

For example: *Based on [Social Games](https://github.com/nhuelstng/social-games) by nhuelstng, CC BY-NC-SA 4.0. Changed: …*

Because commercial use is excluded, this is not "open source" as the
[Open Source Initiative](https://opensource.org/osd) defines it. The aim is that the games stay open and free for everybody.

**Work by others:** Geheimrat is an adaptation of [Secret Hitler](https://www.secrethitler.com), also under
CC BY-NC-SA 4.0; see [its notice](src/game/geheimrat/LICENSE.md). Fonts and libraries keep their own licences, which
the build collects in [`licenses.txt`](https://nhuelstng.github.io/social-games/licenses.txt).
