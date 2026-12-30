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

- `src/game/` – reine, deterministische Reducer (`reduce(state, action, env)`),
  einer pro Spiel. `viewFor()` erzeugt pro Spieler eine Sicht ohne fremde
  Geheimnisse. `registry.ts` wählt den Reducer über `state.game`; jede View trägt
  `game`, damit Clients den passenden Screen zeigen.
  - Zuagroast (`imposter.ts`, Id bleibt `imposter`): Lobby → reveal → discuss → vote → guess → result (`imposter.test.ts`).
    Alle am Stammtisch kennen das Wort, nur der Zuagroaste nicht. Wörter in `words.ts`: jedes bairische mit einer
    kurzen englischen Erklärung, `CHOICES` = was der Host wählen kann („Auswärts“ = gewöhnliche Wörter).
  - Schafkopf (`schafkopf/`): genau 4 Spieler, lobby → [knock] → bid → play →
    result. Sauspiel, Wenz, Solo, Tout, Sie, optional Geier/Farbwenz, Ramsch oder
    Zusammenwerfen (Hausregel), Klopfen/Kontra/Re, Laufende/Schneider/Schwarz.
    Die View enthält `legal` und `bidOptions`, die UI rechnet keine Regeln.
    Host kann für Offline-Spieler ziehen (`autoplay`). Tests: `schafkopf.test.ts`.
  - Kart „Almabtrieb“ (`kart/`): 1–12 Fahrer, Rest Bots; lobby → race → result.
    Der Reducer (`kart.ts`) hält nur Raum, Wahl, Startzeit und Ergebnisse. Das
    Rennen selbst läuft in Echtzeit daneben (`race.ts`): Jedes Gerät fährt sein
    eigenes Kart sofort (`physics.ts`) und meldet es 20×/s dem Host, der Host
    (`sim.ts`) entscheidet Kisten, Items, Treffer, Blumen, Bots und schickt 20×/s
    einen vollständigen Schnappschuss (<1 kB, `codec.ts`) an alle. Verlorene
    Pakete, Reload und spätes Beitreten brauchen deshalb keinen Sonderfall. Wer
    2,5 s schweigt, wird vom Host gefahren (`epoch` regelt, wer am Steuer sitzt).
    Schlechte Leitung: Das eigene Kart gehört immer dem, der es fährt, und wird nicht zurückgesetzt, solange die Seite wach war.
    Wo die anderen gerade sein müssten, schätzt `guess.ts` (folgt der Straße); ab 350 ms Schweigen fährt solange ein Bot
    (`guessed`), wen man nur schätzt, den kann man nicht rammen (`vague`). Gäste sagen einander zusätzlich direkt, wo sie sind (`rt.near`, 10×/s).
    Treffer u. Ä. stehen 1,2 s lang in jedem Schnappschuss (`news`), Item-Knopfdrücke werden gezählt statt gemeldet (`tap`): beides
    übersteht verlorene Pakete. Wessen Leitung verstopft (`strain`), der bekommt seltener Schnappschüsse. Gemessen wird das mit
    `badnet.ts` (schlechte Leitungen im Test, `LINES`): Wer am Netz des Karts etwas ändert, prüft es dort.
    Bis zu 12 Leute (`MAX_RACERS`), Bots füllen nur bis 8 auf (`FIELD`). Voll gezeichnet werden nur die nächsten Karts, der Rest als Silhouette (`scene.ts`).
    `catalog.ts` = 16 Fahrer, 16 Fahrzeuge, Items: neue einfach
    anhängen (Reihenfolge der Items geht über die Leitung). Fahrer brauchen eine Figur in
    `ui/kart/figures.ts` und eine Stimme in `audio.ts`, Fahrzeuge ein Modell in
    `ui/kart/rides.ts` (nichts Hohes mittig hinten: da sitzt die Kamera), Items eins in
    `models.ts`. Fahrzeuge unterscheiden sich über drei Runden um höchstens 4 % (Test). Tests: `kart.test.ts`.
    Was in einer Kiste ist, hängt vom Platz ab: `ODDS` gibt jedem Item drei Gewichte (vorn, Mitte, hinten), `drawItem` mischt dazwischen
    und zählt weit hinten nur, wer auch weit zurückliegt (`LOST`). Die Radi-Raketn (`radi`) bekommt nur, wer den Anschluss verloren hat:
    `mount` setzt `k.ride`, danach fliegt `fly()` in `physics.ts` das Kart der Straße nach, über Löcher und Abgründe weg.
    Was in `BOTH_WAYS` steht, geht mit Bremse oder Wischen nach unten auch in die andere Richtung (`use(i, back)`).
    Driften ist auf Menschen abgestimmt: `human.ts` spielt jemanden mit Reaktionszeit und Tasten, für den sich Driften lohnen muss (Test).
    Namen ändert jeder in Garage und Menü (`rename`), Gäste melden sich bereit (`ready`, gilt je Gerät); der Host muss darauf nicht warten.
    Strecken sind Daten (`maps/*.ts`, `MapDef`); `Track` (`track.ts`) macht daraus Straße,
    Kisten, Blumen, Schanzen. Es gibt keine globale Strecke: Physik, Bots und Host bekommen
    den `Track` übergeben. Der Host wählt in der Garage (`settings.map`, fürs Rennen `race.map`).
    Teams (`settings.teams`): Enzian gegen Almrausch (`TEAMS`), `state.teams` = wer für wen fährt, Einheimische füllen beide
    Seiten gleich auf (`localsFor`), `teamPoints` rechnet die kleinere Seite hoch. Wen ein Item treffen darf, sagt im Host immer `prey`/`mates`.
    Fliegender Start: `flyingStart` (Gas in der letzten Sekunde, je später, desto länger), Bots über `launch`. Wer beim Zeitlimit
    (`stragglerMs`, wächst mit der Renndauer) noch draußen ist, behält seinen Platz vor den Bots hinter ihm. Pause (`race.pausedAt`) gibt es nur,
    solange niemand sonst da ist (`playsAlone`): Das Menü hält dann die Uhr an, beim Weiterfahren rutscht `startAt` nach.
  - Bierzelt „Ozapft“ (`wiesn/`): 1–6 Leute zusammen, dazu 0–3 Aushilfen (Bots); lobby → shift → report.
    Aufgebaut wie der Kart: `game.ts` (Partyspiel, siehe unten) hält nur Raum, Crew, Zeiten und Abrechnung, die
    Schicht läuft daneben in Echtzeit (`shift.ts`). Jedes Gerät geht selbst (`move.ts`), der Host (`sim.ts`) entscheidet
    Gäste, Bestellungen, Zapfen, Grill, Betrunkene, Trinkgeld und schickt vollständige Schnappschüsse (`codec.ts`).
    `act.ts` = was der eine Knopf gerade tut (`deedAt`) und wie lange, `bot.ts` = Aushilfen, auch für wen offline ist.
    Zelte sind Zeichnungen in `tents.ts`, ein Buchstabe pro Meter: neues Zelt = neuer Eintrag in `TENTS`, 3D-Halle,
    Lobby-Bild und Wege folgen daraus. `tents.test.ts` lässt Bots darin arbeiten und prüft, dass alles erreichbar ist
    und die Ziele (`goalsFor`) passen. Regeln: `wiesn.test.ts`.
    Was auf einer Strecke los ist, steht in `MapDef.specials` (`special.ts`). Das erste ist ihr
    Markenzeichen und kommt nur dort vor: Heuballen, Eis, Eisbachwelle, Teufelsrad, K-Punkt, Schweben,
    Käswände, Gärbottich, Nussknacker, Faust, Stau mit Rettungsgasse, Schwanenfähre, Holzrutsche, S-Bahn, Würstelspieße (`bars`), Bumper (`bumpers`), Schleudern (`launch`), Hopfengassen (`rows`), Hochwasser (`flood`), Lawine von hinten (`chase`). Dazu Bausteine für alle: `pads` (Schubpfeile), `roll`
    (kommt entgegengerollt), `pendulum`, `wind`, `belt`, `toll` (Mautschranken), `blast` (Fels, der gesprengt wird), `press` (stampft auf eine Spur), `strike` (schlägt auf angekündigten Flecken ein: Blitz, Steine, Dachlawine), `rings` (Riesenbrezn in der Luft, geben Schub; gehören dahin, wo Karts wirklich fliegen, meist 8 m hinter die Schanze, der Test prüft es), `plates` (Platten, die reihum wegklappen; dazwischen fällt man). Alles rechnet in `step()` auf jedem Gerät nur
    aus der Rennzeit `ms`, es geht also nichts extra über die Leitung; nichts Festes darf aus dem Nichts auf der Straße stehen
    oder dort verschwinden: Rundes hüpft über den Zaun herein und hinaus, Langes und Züge kommen aus einer Tunnelrampe (`depth`, `mouth`) und
    treffen erst, wenn sie oben sind; Schranken und Fels warnen gelb. Nach Dreher oder Sturz ist man kurz sicher (`k.safe`); `aim` sagt den Bots, wo sie
    hinfahren sollen, `hazards`, was sie meiden.
    Rand und Boden: `open` = Stück ohne Zaun, wer drüberfährt, fällt; `holes` = Löcher in der Straße;
    `soft` = zähe Flecken auf der Straße; `wide` = Zaun weiter draußen, dahinter langsames Gelände (mit
    Schub lohnt sich die Abkürzung). Windschatten: Wer gut eine Sekunde dicht hinter jemandem fährt, wird etwas schneller (`draft` in `physics.ts`, jedes Gerät für seine Karts, der Host für die Bots).
    Fallen und Heraufholen durch den Aloisius steht in `fall.ts`
    (`k.sunk` zählt herunter), kostet gut zwei Sekunden und zwei Blumen. Wo der Zaun steht, sagt immer
    `track.edge(s, lat)`, nie `FENCE` direkt. Boost und Edelweiß machen langsamen Boden unwirksam.
    Lange Strecken (rund 2 km): `forks` = Nebenstraße, die sich abspaltet und wieder einmündet, auf Wunsch höher oder
    tiefer (`rise`) oder mit Abgrund dazwischen (`gap`); `bridges` = Stück, unter dem die Strecke sich selbst kreuzen darf.
    Auf einer Nebenstraße ist `lat` groß (etwa ±22): Wo man fährt und wo ihr Rand ist, sagt `track.laneAt(s, lat)`, wie hoch
    sie liegt, `spotAt(s, lat)`, was dort Boden ist, `groundAt`. Was nur auf die Hauptstraße gehört, fragt `offMain`.
    `MapDef.level` = Stufe (`simple`, `medium`, `complex`), danach sortiert die Garage und malt das Pistenzeichen
    (Texte in `LEVELS`, `maps/index.ts`). Schwere Strecken dürfen sich auf gleicher Höhe kreuzen: `track.crossings` findet das
    selbst und macht die Kreuzung eben, dort gibt es keinen Zaun (`crossAt`). Je eine Nebenstraße links und rechts im selben Stück ergibt drei
    Straßen nebeneinander; `branchAt(s, lat)` sagt, welche gemeint ist, `ramps[].fork` = -1 oder 1, auf welcher die Schanze steht.
    Zu einem Punkt im Raum kann es mehrere Straßenstücke geben (`around`); wer Abstände misst, muss auch die Höhe
    vergleichen. Bots wählen über `fork.bots` und meiden, was `passable()` gerade für zu hält.
    Neue Strecke: siehe „Neue Kart-Strecke“.
    Splitscreen: bis zu 4 Fahrer pro Gerät. Zusätzliche Sitze sind normale Spieler mit
    der Id `<Gerät>#1…3` (`seatId`/`ownerOf`), nur das Gerät spricht mit dem Host und nur
    für seine eigenen Karts. `RaceRuntime.drivers` = alle am Steuer dieses Geräts; wer
    womit lenkt (`ui/kart/hands.ts`: Touch, vier Tastenbelegungen, Gamepads, `auto` = was übrig ist) bleibt
    lokal, wird in der Garage oder im Menü gewählt (`Hands.tsx`) und gilt auch mitten im Rennen
    sofort (`Controls.rebind`). Der Touch-Knüppel steht fest (`.kt-stick`, `input.ts` misst von seiner Mitte); ob links oder rechts, stellt jeder im Menü ein (`Stick.tsx`). Wer etwas Vergebenes nimmt, tauscht (`assign`). Eine Szene, eine Kamera pro Fahrer,
    das HUD misst sich per Container-Query an seinem Bildteil.
  - Partyspiele (`party/` + je ein Ordner): Sitzplätze, Beitreten, Rauswurf und Rejoin kommen aus
    `defineParty` (`party/party.ts`), das Spiel liefert nur seine Regeln. `party/index.ts` findet
    sie selbst; was ein Spiel ausmacht, steht im Kopf seiner `game.ts`. Siehe „Neues Partyspiel“.
  - Gwand (`gwand/`): Kartenduell nach Art von Gwent, 1–8 Leute, alle spielen gleichzeitig zu zweit an Tischen,
    der Wirt (`bot.ts`) füllt auf und springt für Abwesende ein. `rules.ts` = ein Duell (kennt keinen Raum),
    `game.ts` = der Abend darum herum. Neue Karte: eine Zeile in `cards.ts` und eine in `ui/gwand/people.tsx`
    (Gwand, Haare, Hut, was sie tragen), dann ins `deck` eines Vereins. Der Test „is a fair match“ lässt alle Vereine
    gegeneinander spielen und meldet, wenn einer zu stark wird.
  - Plattln (`plattln/`): Schuhplattler im Takt, 1–8 Leute, dazu 0–3 vom Verein. `songs.ts` = Musik und Schläge als Daten: Melodie in
    Achteln (Takte zu 6 oder 4, gemischt = Zwiefacher), daraus Takte, Schläge je Stufe und die drei Stellen, an denen jemand eine Figur
    vormacht; neues Lied = ein Eintrag in `SONGS`. Musik und Wertung (`judge.ts`) laufen auf jedem Gerät selbst nach `startsAt`, der Host
    bekommt nur Zählerstände, darum braucht es keinen schnellen Kanal. Eine Figur geht taktweise über die Leitung, die anderen sehen sie zwei Takte
    später (`ECHO`), also wieder im Takt. Die vom Computer rechnet jedes Gerät aus dem Seed (`botReport`).
  - Gmoa (`gmoa/`): Dorf bauen mit Wetter, Räuber und Gemeinderat, 2–6 Plätze (Computer füllt auf). Statt Würfeln ein Kalender: zwei Blätter liegen
    offen, wer dran ist, reißt eines ab, und Felder mit diesem Wetter tragen. Nach zwölf Blättern ist Winter: Vorräte verderben, der Rat stimmt
    geheim über ein Gesetz ab. Was jeden Abend anders macht, steht als Daten in `laws.ts` (Blätter, Gesetze, Ehren, Gefallen); etwas Neues = eine Zeile
    dort, Wirkung in `rules.ts`, Text in `ui/gmoa/words.ts`. `board.ts` = vier Täler (Ecken, Kanten, Wetter, Pässe; `wild` wächst aus einer Zahl), `rules.ts` = ein Zug
    (kennt weder Raum noch Uhr; die Fragen `farmSpots`, `roadSpots`, `rate` … benutzt auch die UI), `bot.ts` sieht nur, was ein Spieler am Platz sähe
    (`Peek`), `game.ts` = Runde, Uhr, wer vertreten wird, wer welche Karten sieht. Nicht zurück zu Würfeln, Zahlenchips, 7er-Räuber oder größter Rittermacht:
    Das Spiel soll keinem bekannten zu ähnlich sein. `SHOW=1 GAMES=40 TARGET=12 npx vitest run src/game/gmoa --silent=false` zeigt Dauer, Siege je Platz, Häuser und Gesetze.
  - Geheimrat (`geheimrat/`): versteckte Rollen im Gemeinderat nach den Regeln von Secret Hitler (CC BY-NC-SA), 5–10 Leute.
    reveal → nominate → vote → mayor → clerk → decree (→ power) → … → over. Entscheidungen zu Abwesenden und
    Hinausgeworfenen stehen oben in `game.ts`, die Beschlüsse in `decrees.ts`. Tests: `geheimrat.test.ts`.
  - Boazn „Oane geht no“ (`boazn/`): 1–6 Wirte; lobby → day (geheim planen) → night (live) → … → final. Ganz im
    Reducer: der Host lässt die Abende im Tick in Schritten von 0,5 s laufen (`night.ts`: `step` = Zeit vergeht, `act` = was
    der Wirt tut). Ein `Bar` hat eine `crew`: im Modus `rivals` je ein Spieler, im Modus `crew` alle zusammen gegen ein Ziel (`goalFor`).
    `people.ts` = Stammgäste als Daten (Eigenheiten, Freunde, Feinde, Sprüche): neuer Gast = ein Eintrag dort, ein Gesicht in
    `ui/boazn/faces.tsx`. `day.ts` = Preise, Einrichtung, Lockmittel, Gemeinheiten, wer wohin geht. `bot.ts` = Wirte vom Computer,
    auch für wen offline ist. Tests (`boazn.test.ts`) halten fest, dass Menschenkenntnis mehr bringt als allen einzuschenken.
  - Kinireich (`bavaria/`): Echtzeitstrategie, 1–4 Leute, dazu Dörfer vom Computer; lobby → battle → over. `game.ts` hält nur Raum,
    Völker und Ergebnis. Die Schlacht läuft daneben im **Gleichschritt** (`game/lockstep.ts`, `battle.ts` sagt ihm nur, worum es geht): Alle Geräte rechnen dieselbe `Sim` (`sim.ts`,
    10 Ticks/s), über die Leitung gehen nur Befehle. Der Host nummeriert sie und schickt jede Sekunde eine Prüfsumme; passt sie nicht oder
    fehlt etwas (Reload, spätes Beitreten), holt sich der Gast den ganzen Stand. Darum in `sim.ts`, `path.ts`, `land.ts` nur + − * / und `sqrt`:
    kein `sin`, `hypot`, `Math.random`, keine Uhr, sonst laufen die Geräte auseinander. Braucht keinen schnellen Kanal, geht also auch über den Umweg.
    `catalog.ts` = Einheiten, Gebäude, Zeitalter, Wunder und die acht Völker als Daten: neue Einheit = Zeile dort und eine Figur in
    `ui/bavaria/units.ts`; neues Volk = Eintrag in `PEOPLES`, Baustil und Wahrzeichen in `ui/bavaria/houses.ts`, Wappen in `art.tsx`.
    `bot.ts` = Bürgermeister vom Computer, auch für wen offline ist (rechnet nur beim Host). Nach Änderungen an Werten Völker gegeneinander
    antreten lassen: `bots.test.ts`. Regeln: `sim.test.ts`, Netz (Verluste, Reload): `battle.test.ts`.
  - Bavaria Fortress (`fortress/`): Burgenspiel nach Art von Stronghold, 1–4 Leute; lobby → siege → over. Modus `hold`: alle in *einer* Burg
    (`Side.ids`) gegen Wellen von Raubrittern (`horde`), `feud`: je eine Burg. Aufbau und Gleichschritt wie Kinireich (`siege.ts`), es gelten
    dieselben Rechenregeln (nur + − * / `sqrt`), und nichts darf neben dem Zustand gemerkt werden, was sich nicht aus ihm ergibt.
    Wer kein Soldat ist, sucht sich selbst Arbeit (`employ`, `toil`: holen, arbeiten, liefern). `reasons` = warum die Stimmung steigt oder sinkt.
    `ways.ts` = zwei Ebenen, Boden (0) und Mauerkrone (1); hinauf nur über eigene Türme, Tore und angelehnte Leitern. `route` = Weg für einen,
    `field` = Weg zum Burgherrn durch alles hindurch (Mauern kosten, was das Einreißen kostet). `land.ts` = Länder, `catalog.ts` = Gebäude, Waren,
    Leute, Wellen (`raid`) als Daten: neues Gebäude = Zeile dort und ein Modell in `ui/fortress/models.ts`. `bot.ts` = Verwalter vom Computer,
    auch für Abwesende. Tests: `fortress.test.ts` (Regeln, Netz), `bots.test.ts` (nach Änderungen an Werten).
  - Watten (`watten/`): Kritisch-Watten, immer vier Plätze, der Computer füllt auf; schlag → farbe → play → done, ein offenes
    Gebot hält das Spiel an. `rules.ts` = ein Spiel (Rangfolge, Bieten, Gespannt, Deuten), `game.ts` = Plätze, Punkte, Uhren.
    Deuten: `view` zeigt Gegnern nur, dass etwas gezuckt hat (ohne `kind`), bis sie rechtzeitig hinschauen. `bot.ts` spielt
    erdachte Karten durch; `MATCHES=100 REPORT=<Datei>` misst die Stärke. Gesichter in `ui/watten/art.tsx`, gleiche Reihenfolge wie `FACES`.
  - Eisstock (`eisstock/`): Stockschießen, 1–8 Leute in zwei Mannschaften oder jeder für sich, Computer füllt auf; aim → slide →
    count → … → over. Über die Leitung geht nur der Wurf (`Shot`, ganze Zahlen); `ice.ts` rechnet daraus auf jedem Gerät dieselbe
    Rutschpartie (nur + − * / und `sqrt`), der Host entscheidet. Braucht keinen schnellen Kanal.
    `rinks.ts` = Bahnen als Daten (Pfosten, Flecken, Wellen, Banden, Wind), Aussehen in `ui/eisstock/world.ts`. `bot.ts` = Plan plus
    menschliche Streuung (`ARMS`). `ui/eisstock/swing.ts` = vom Daumen zum Wurf, `run.ts` = was das Gerät gerade zeigt.
    `SHOW=1 npx vitest run src/game/eisstock --silent=false` zeigt Siege und Dauer.
  - Maibaumdiebe (`maibaum/`): 1–8 Leute, zwei Dörfer, zwei Nächte mit Seitenwechsel, Bots füllen auf. Aufgebaut wie Ozapft: `game.ts` hält Raum und
    Ergebnis, `sim.ts` läuft beim Host, `night.ts` auf jedem Gerät. `World` = alles, was eine Seite wissen darf, auch ihre Bots (`bot.ts`) sehen nur das;
    `seal.ts` verschlüsselt sie je Seite, weil `fast` an alle geht. Neues Dorf = Eintrag in `maps.ts`, `route.ts` sucht Wege für die Stange,
    `maps.test.ts` prüft sie, `drill.ts` spielt Nächte für die Balance. UI (`ui/maibaum/`): 2D-Canvas (`scene.ts`, `paint.ts`, `figures.ts`),
    `?gfx=low|off`, `window.__mb` (`runtime.autopilot = true`).
  - Rauhnacht (`rauhnacht/`): versteckte Rollen in Echtzeit, 1–10 Leute, Bots füllen auf; lobby → night → over. Dorfleute, Perchten, ein bekannter Gendarm.
    Aufgebaut wie Maibaumdiebe (nimmt dessen `Village` und `walk`): `game.ts` hält Raum, Rollen (`secret`) und Ergebnis, `sim.ts` läuft beim Host, `night.ts`
    auf jedem Gerät. `Sim.world(slot)` = alles, was *eine* Person wissen darf; auch ihr Bot (`bot.ts`) sieht nur das. Jeder bekommt seinen eigenen Schnappschuss,
    adressiert über `skip` in `rt.fast`: nie eine Welt an alle schicken. `map.ts` = Orte (`PLACES`) als Daten: neuer Ort = ein Eintrag dort und sein `about` in
    `lang/`, Bild, Lobby-Plan und Tests folgen daraus; Regeln und Bots bekommen den `Place` übergeben. Werte (`HEX`, `BALL`, `FIRE`) oben in `sim.ts`;
    der Test „open contest“ spielt je Ort 40 Nächte. UI (`ui/rauhnacht/`): 2D-Canvas, `?gfx=low|off`, `window.__rn` (`runtime.autopilot = true`).
  - Bockerlbahn (`bockerl/`): Eisenbahnspiel um 1880, 2–5 Bahnen (Computer füllt auf); plan (alle zugleich, geheim) → show → … → over. `land.ts` = Karte
    als Punktnetz (Gelände ein Buchstabe pro Punkt, Orte, Flüsse; daraus Preise und Brücken), `rules.ts` = ein Jahr als `resolve(game, plans)`, kennt weder
    Raum noch Uhr; `price`, `check`, `way` benutzt auch die UI. `bot.ts` = Direktoren mit Temperament (`STYLES`), auch für Abwesende. Halbe Pläne
    liegen beim Host, niemand sonst sieht sie. Das Jahr spielt jedes Gerät ab `since` selbst ab (`script` in `YearShow.tsx`), braucht keinen schnellen Kanal.
    Drei Expressstrecken je Partie (`FAR`, `prizes`): wer am Ende auf eigenem Gleis am schnellsten ist, kriegt `PRIZE`. Tunnel auch unter eigenem
    altem Gleis (`dig`). Im letzten Jahr kommt der König: geheimes Gebot (`Plan.feast`, `FEAST`).
    `SHOW=1 npx vitest run src/game/bockerl --silent=false` zeigt Siege je Platz und Temperament; nach Änderungen an Preisen ansehen.
  - Mord am Stammtisch (`tatort/`): Krimi zum Reden, 3–8 Leute; case → talk 1 → search → talk 2 → alibi → talk 3 → accuse → reveal → over.
    Ein Fall ist ein Gitter Person ↔ Ort ↔ Ding ↔ Streit, der Täter eine Zeile davon. `logic.ts` = was ein Hinweis ausschließt (dieselbe
    Regel füllt das Notizbuch), `make.ts` = erfindet Fälle, die ohne den Täter genau eine Lösung haben; der Test rechnet mit einem
    zweiten Löser nach. Texte liegen nur in der UI: `ui/tatort/words.ts` (Leute, Orte, Dinge; Gesicht in `faces.tsx`, Bild in `icons.tsx`),
    `stories.ts` (Fall mit neun Streitigkeiten, Bild in `Paper.tsx`), `say.ts` (Hinweis → Bierdeckel). Neues: Id in `data.ts`, `tsc`
    meldet, was fehlt. Das Notizbuch bleibt auf dem Gerät (`notes.ts`).
  - Plattln-Lieder: ein Eintrag in `SONGS` (`plattln/songs.ts`, Schreibweise im Kopf der Datei), immer hinten anhängen: Die Schläge hängen
    am Platz in der Liste.
  - Hock di her (`hock/`): Fragen zum Kennenlernen, 3–12 Leute, **kein** Trinkspiel (ab 12: kein Alkohol in Karten, Gläsern und Texten). Jede Karte gilt für alle zugleich: ask → show → … → over.
    `cards.ts` = alle Fragen (neue immer hinten anhängen, `n`/`f`/`s` = nur für Neue / nur für Freunde / frech), `sipsFor` in
    `game.ts` = wer einen Strich auf den Fuizl bekommt. Passen kostet nichts, viele Striche bringen nichts. Was jemand bei `zahl` antwortet, verlässt den Host nie. Neue Kartenart: `Kind`, `clean`, `sipsFor`,
    `WEIGHTS`, dazu Text in `ui/hock/words.ts` und je ein Fall in `Ask.tsx` und `Show.tsx`.
- `src/net/` – host-autoritative Sessions über ein `Transport`-Interface.
  Der Host (Ersteller des Raums) hält den vollen State, Clients senden nur
  Intents. Jede View trägt `(epoch, seq)`; ältere werden verworfen. Stabile
  `PlayerId` (localStorage, je Raum) ⇒ Reload/Sperrbildschirm = Rejoin auf denselben Platz.
  Host speichert den State lokal und setzt nach Reload fort. Timer laufen als
  `endsAt` in Host-Zeit; Clients korrigieren per Clock-Offset.
- Wer ist wer (`identity.ts`): Die `PlayerId` ist ein öffentlicher Schlüssel, pro Raum und Gerät neu, jeder im Raum darf sie sehen. Gast (`hello`)
  und Host (`host`, vor allem anderen) unterschreiben für genau die Verbindung, über die sie es sagen (`Transport.line` = DTLS-Fingerabdrücke bzw.
  ECDH-Schlüssel). Gäste hören nur auf den Host, den der Einladungslink nennt (`#/ABCD/kart/<Anfang der Id>`), sonst auf den, der sich zuerst ausweist und
  gemerkt wird. Neue `Wire`-Nachrichten müssen durch `withIdentity`; ein neuer Transport braucht `line`.
- Gästen ist nichts zu glauben: Der Host prüft Größe, Menge und Form, ein Reducer gibt bei Unbekanntem `s` zurück (nie `undefined`) und übernimmt keine Objekte
  vom Gast in den Zustand. `security.test.ts` spielt die Angriffe durch, auch für jedes neue Spiel. Der Host kann den Raum sperren und Leute
  wirklich hinauswerfen (`Door`, Knöpfe in `Share`).
- `Session.rt` – Echtzeit-Nebenkanal für Spiele, die nicht auf den Reducer warten
  können: `fast` (verlustbehaftet, WebRTC-DataChannel ohne Retransmits) und
  `event` (zuverlässig). Clients sprechen nur mit dem Host; einzige Ausnahme ist `near` (verlustbehaftet, Gast an Gäste, nur als Abkürzung:
  es muss auch ohne gehen).
- Umweg (`detour.ts`, `relay.ts`): Kommt 5 s lang keine direkte Verbindung zustande (VPN, Gäste-WLAN, strenge Router),
  laufen die Nachrichten verschlüsselt (ECDH je Gerätepaar) über öffentliche Nostr-Relays. Reicht für alle Spiele
  außer Kart, Ozapft, Maibaumdiebe und Rauhnacht, die `sendFast` brauchen; die sagen es dem Spieler (`Snapshot.detour`).
- Netzwerk-Check (`probe.ts`, `ui/Network.tsx`): Knopf „Check my network“ im Startmenü, läuft nur auf Wunsch. Fragt dieselben Relays und
  STUN-Server wie ein Raum und sagt getrennt, ob Partyspiele und Echtzeitspiele (`LIVE` in `ui/games.ts`) gehen sollten. Er sieht nur die
  eigene Seite; ob ein Gäste-WLAN Geräte trennt, kann er nicht wissen. Tests: `probe.test.ts`, `e2e/network.py`, und `e2e/netlab.py` vergleicht ihn mit echten Routern.
- Verbindungsbericht (`report.ts`): „Copy connection details“ erscheint, wenn das Beitreten dauert oder ein Spiel die
  direkte Verbindung vermisst. Der Text landet in Chats: nie Adressen, Namen oder Raumcode hineinschreiben.
- Transports: `trystero.ts` (WebRTC, Signaling über öffentliche Nostr-Relays,
  verschlüsselt mit dem Raumcode), `broadcast.ts` (BroadcastChannel, `?local`
  im URL ⇒ jeder Tab ist ein eigener Spieler), `memory.ts` (Tests).
- `src/lang/` – jeder stellt für sein Gerät Englisch, Deutsch oder Boarisch ein. Texte stehen im Code auf Englisch in `t('…')`
  oder `rich('…')`, der englische Text ist der Schlüssel in `de/<spiel>.json` und `bar/<spiel>.json`. `src/game/` kennt keine Sprache.
  Vor jedem neuen Text `src/lang/README.md` lesen (Regeln, Ton, Wörterliste). `lang.test.ts` lässt nichts Unübersetztes durch.
- `src/ui/` – „Papercut Night“-Design, mobile first. Wohin ein Link führt,
  steht im Hash (`app/route.ts`): leer = Menü, `#/kart` = Seite des Spiels, `#/ABCD/kart` = Raum (alte
  `#/ABCD`-Links gehen weiter; umbenannte Spiele heißen dort anders als ihre Id, siehe `PATH`: `#/mord`, `#/kinireich`). Codes sind groß geschrieben, Spiele klein. Was zu sehen ist, folgt aus der
  Adresse, darum stimmen Reload, Einladung und Zurück-Taste überein. Schafkopf (`ui/schafkopf/`):
  Wirtsstube-Look (Entwurf B1 + Wirtshausschild „Eisenring mit Sau“), ab 900px Desktop-Layout mit Tafel und Spielzettel.
  Startseite (`Menu.tsx`): ein Tisch voller Bierfuizl (`Fuizl.tsx`), je Spiel eins, nach Stimmung sortiert (`KINDS` in `games.ts`) und nach
  Gruppengröße gefiltert; Platz für beliebig viele Spiele. Ein Fuizl braucht `kind`, `players`, `short`, `sign` (Farbe). Die Uhr (`clockwork.ts`,
  geschnitztes Uhrenhaus) entscheidet für Unentschlossene: zwölf passende Spiele am Ring, drehen, das oberste ist es. Das Uhrwerk ist ein echtes Räderwerk (Federhaus → Mittelrad → Hemmung →
  Pendel), alle Winkel folgen aus einem Schlag pro Sekunde; Zähnezahlen, Modul und
  Positionen nur zusammen ändern.
  Kart (`ui/kart/`): three.js, erst beim Öffnen eines Kart-Raums geladen. Welt,
  Modelle und alle Klänge entstehen im Code (keine Assets). `world.ts` = Karten-Engine
  (Land, Straße, Zäune, Start, Berge für jede Strecke), `props.ts` = Häuser, Bäume, Leute …,
  `specials.ts` = Modelle der Besonderheiten, `hazards.ts` = Abgründe, Löcher, Flecken, Gelände, `grounds.ts` = Beläge und
  rollende Dinge, `roads.ts` = Nebenstraßen, Brücken, Tunnel, `aloisius.ts` = der Engel mit der Angel, `room.ts` = Wände, Decke, Böden für Strecken im Haus,
  `maps/*.ts` = Aussehen je Strecke. Modelle werden zu einem Mesh mit Vertexfarben gebacken
  (`kit.ts`), Kopien liegen in Kacheln von 80 m, damit nur gezeichnet wird, was man sieht;
  ferne Karts und alle Kartschatten sind grobe Silhouetten. `adapt.ts` regelt die Auflösung.
  Die Welt wird schon in der Garage gebaut, Bilder für Knöpfe (`Pic.tsx`) eins nach dem
  anderen: nichts davon darf die Seite spürbar anhalten. `input.ts`: Touch, Tastatur (vier Belegungen), Gamepads.
  Lautstärke von Musik und Effekten stellt jeder im Menü für sein Gerät ein (`Volume.tsx`, `audio.ts`,
  localStorage; 0 = aus). Motorgeräusch ist aus, bis man es dort einschaltet.
  `?gfx=low|off` für schwache Geräte bzw. Tests ohne GPU; `window.__kart` =
  laufendes Rennen (`runtime.autopilot = true` fährt selbst).
  Plattln (`ui/plattln/`): ein Canvas. `band.ts` = Kapelle, die Wanduhr führt, jeder Takt wird kurz vorher auf die Audio-Uhr gelegt (abzüglich
  `outputLatency`); wie spät ein Gerät ist, lernt es aus den Schlägen (`getDelay`). `dancer.ts` = Tänzer aus Strichen und Gelenken.
  Gmoa (`ui/gmoa/`): `LandMap.tsx` (SVG; ein Tipp nimmt die nächste erlaubte Stelle, gebaut wird erst nach Bestätigung), `Table.tsx`, `art.tsx`, `words.ts`.
  Ozapft (`ui/wiesn/`): three.js mit dem Baukasten und den Klängen des Karts (`kart/kit.ts`, `audio.ts`). `hall.ts` = Zelt,
  `people.ts` = Leute und Speisen, `scene.ts` = Bild und Kamera, `ShiftView.tsx` = Bestellungen über den Tischen und Knöpfe
  (HTML über dem Canvas, `scene.project`), `words.ts` = Beschriftung und Tipps. Auch hier `?gfx=low|off`; `window.__wz` =
  laufende Schicht (`runtime.autopilot = true` arbeitet selbst).
  Kinireich (`ui/bavaria/`): three.js mit dem Baukasten des Karts. `scene.ts` = Bild, Kamera, Nebel, wer unter dem Finger liegt; gezeichnet
  wird in `Pool`s (`pools.ts`, viele Kopien, jedes Bild neu gefüllt, nur was zu sehen ist). `input.ts` = Finger, Maus, Tasten → Wünsche,
  `BattleView.tsx` macht daraus Befehle und zeigt alles am Rand, `advice.ts` = Tipps für Anfänger, `pics.ts` = Bilder für die Knöpfe.
  `?gfx=low|off`; `window.__bv` = laufende Schlacht (`auto = true` lässt einen Bürgermeister für mich spielen).
  Was jedes große Spiel mit Karte braucht, liegt dort zum Mitbenutzen: `stage.ts` (`Stage`: Kamera, Licht, Leute aus Teilen, Balken, Pfeile),
  `input.ts`, `LittleMap.tsx` (`MiniMap`), `panel.tsx` (Knöpfe), `pics.ts` (`takeShots`), `ground.ts` und die Klassen `bv-*`.
  Bavaria Fortress (`ui/fortress/`) baut darauf auf: `scene.ts` (`SiegeScene`; setzt Mauern Feld für Feld zusammen, `hit` = welches Haus unter dem
  Finger liegt, auch oben auf der Mauer), `models.ts` = Gebäude, Waren, Leute und Belagerungsgerät, `SiegeView.tsx` = alles am Rand,
  `Books.tsx` = Haushalt und Lager, `advice.ts` = Tipps. `?gfx=low|off`; `window.__ft` (`auto = true` wie oben).
- `src/ui/music/` – Instrumente (`instruments.ts`), wer was spielt (`arrange.ts`, rein), Stücke als Daten (`pieces.ts`), Musikbox (`jukebox.ts`).
  Plattlns Kapelle nimmt dieselben Instrumente. Neues Stück = ein Eintrag in `PIECES`; `music.test.ts` prüft Akkorde, Sprünge, Umfang.
  Was zu einem Spiel passt, steht in `SUITS`. Musik ist aus, bis jemand auf die Note tippt (`Music.tsx`, `room.ts`, `sg:music:*`);
  Kart, Ozapft, Bavaria und Fortress wählen im Lautstärke-Menü (`sg:kart:piece`), Plattln hat keine Musikbox.
- Impressum und Datenschutz (`ui/Legal.tsx`): `LegalLink` steht unten auf jeder Seite und in jedem Raum (am Ende der Regeln bzw. des Kart-Menüs), höchstens
  zwei Klicks weit, `#/impressum` führt von außen hin. Name, Anschrift und Mail stehen nie im Repo: Der Build nimmt sie aus den Secrets
  `IMPRESSUM_NAME`, `IMPRESSUM_ADDRESS` (zwei Zeilen), `IMPRESSUM_MAIL` und verpackt sie (`app/imprint.ts`), ausgepackt wird erst beim
  Öffnen. Es bleibt Text, kein Bild. Wer einen fremden Dienst einbaut oder etwas Neues speichert, ergänzt den Datenschutztext.
  Schriften kommen aus `@fontsource` (`fonts.css`), nie von Google. Werbung, Spenden- oder Affiliate-Links würden ein volles
  Impressum nach § 5 DDG verlangen.
- Alter (`ui/Age.tsx`, `age` in jeder `info.tsx`): Seit Juni 2026 muss vor dem Spiel stehen, ab wann und warum (§ 5c Abs. 3 JMStV). Selbst
  eingeschätzt, darum nie wie ein USK-Zeichen aussehen lassen. Wer ein Spiel ändert, prüft es mit; mehr als 12 soll keins brauchen.
- Lizenzen (`licenses.ts`): Der Build legt die Texte aller mitgelieferten Pakete als `licenses.txt` neben die Seite und bricht ab, wenn
  eins keinen hat. Das Projekt selbst steht unter CC BY-NC-SA 4.0 (`LICENSE`), Geheimrat muss es wegen Secret Hitler
  (`src/game/geheimrat/LICENSE.md`): nichts damit verdienen, nichts Fremdes einbauen, das dazu nicht passt.
- `README.md` ist die Seite für Leute von außen (Englisch). Neues Spiel: dort eine Zeile in die Tabelle. Bilder in `docs/images/`.
- `window.__sg` – Automations-Hook (`snapshot()`, `send(intent)`) für E2E und
  den MCP-Server; zeigt nur, was der Spieler ohnehin sieht.

## Entwicklung

- Node 22 via `mise` (`mise.toml`). `npm run dev`, `npm test`, `npm run build`.
- Lokal mehrspielern: `http://localhost:5173/social-games/?local` in mehreren Tabs.
- E2E (Playwright/Python, Dev-Server muss laufen):
  `uv run --with playwright python e2e/play_local.py` (Zuagroast, ganze Runde, 4 Tabs),
  `e2e/languages.py` (Sprache umstellen, dann eine Runde in allen dreien),
  `e2e/impressum.py` (Impressum von überall erreichbar, vorher nicht lesbar, keine fremden Server; Daten per Umgebung, siehe dort),
  `e2e/age.py` (Altershinweis auf jeder Spielseite und im Raum, Lizenzen, alte Adressen umbenannter Spiele),
  `e2e/door.py` (Raum sperren, hinauswerfen, wieder hereinlassen), `e2e/csp.py` (jedes Spiel unter der Content-Security-Policy der gebauten Seite aus `vite.config.ts`; alle anderen Tests brauchen `bypass_csp=True`), `e2e/links.py` (Links auf Menü, Spiele und Räume, Zurück-Taste),
  `e2e/schafkopf_local.py` (Schafkopf, ein Spiel über die UI; `W=1440 H=860` für Desktop),
  `e2e/kart_local.py` (Almabtrieb, ganzes Rennen; `COURSE=Sudhaus` wählt die Strecke, `WEBRTC=1` für zwei getrennte
  Browser über echtes WebRTC), `e2e/kart_split.py` (3 Fahrer an einem Gerät gegen 2 an
  einem anderen, ebenso mit `WEBRTC=1`), `e2e/kart_twelve.py` (12 Fahrer in 12 Tabs, eine Runde; `WEBRTC=1 N=4` mit echtem WebRTC), `e2e/kart_teams.py` (Teams, Pause, fliegender Start, Zeitlimit), `e2e/kart_controls.py` (4 Fahrer an einem Gerät, Steuerung
  zuweisen und tauschen, Lautstärke am Ausgang gemessen; `PADS=real` nimmt ein virtuelles Gamepad des Systems aus
  `vpad.py`, braucht sudo ohne Passwort), `e2e/wiesn.py` (Ozapft, eine Schicht zu zweit mit Reloads, ebenso `WEBRTC=1`), `e2e/rauhnacht.py` (Rauhnacht, eine Nacht zu dritt mit Reload, ebenso `WEBRTC=1`), `e2e/boazn.py` (Oane geht no, ein Abend, Rauferei, Finale, gemeinsame Boazn), `e2e/bavaria.py` (Kinireich, zu zweit, beide müssen dieselbe Schlacht rechnen, mit Reloads, ebenso `WEBRTC=1`), `e2e/fortress.py` (Bavaria Fortress, zu zweit in einer Burg, ebenso), `e2e/plattln.py` (ein Lied zu zweit mit Reload und Zuschauer; `window.__pl.auto = 40` plattelt selbst, höchstens 40 ms daneben), `e2e/gmoa.py` (`PART=game|village`, eine Partie, Winter, Rat und Gefallen; braucht den Dev-Server, weil die Seite sich ihren Computergegner als Modul holt), `e2e/watten.py` (Watten, ein ganzes Match zu zweit gegeneinander, mit Reload und spätem Gast), `e2e/eisstock.py` (`PART=teams|alone`), `e2e/maibaum.py` (Maibaumdiebe, `MAP=`, `TOGETHER=1`, `WEBRTC=1`), `e2e/bockerl.py` (Bockerlbahn, eine ganze Partie), `e2e/tatort.py` (Mord am Stammtisch, ein ganzer Fall, `N=3…8`), `e2e/music.py` (Musikbox an, aus, Wechsel, am Ausgang gemessen), `e2e/hock.py` (Hock di her, ein Abend und jede Kartenart einmal), `e2e/fastlane.py` (nur der schnelle Kanal) und
  `e2e/detour.py` (Beitreten und Spielen ohne direkte Verbindung, über die Relays),
  `e2e/netlab.py` (Linux, sudo: zwei Spieler in virtuellen Netzen – gleiches WLAN, Gäste-WLAN, zwei Haushalte, strenge
  Router – gegen die deployte Seite oder `SG_BASE`; `HOST_BROWSER`/`GUEST_BROWSER` = chromium, firefox, webkit),
  `e2e/webrtc.py` (echtes WebRTC zwischen zwei isolierten Browsern; in VMs
  Chromium mit `--disable-features=WebRtcHideLocalIpsWithMdns`).

## Neue Kart-Strecke

1. `src/game/kart/maps/<id>.ts`: `MapDef` mit Stufe (`level`), Mittellinie (`points`, Ziel am ersten Punkt),
   Schanzen (`kick` = Absprung nach oben, für echte Sprünge), Kisten- und Blumenreihen, optional jemand, der die Straße quert,
   mindestens je ein `open`, `wide` und `soft`, und `specials`: zuerst etwas, das es nur hier gibt, dann Bausteine (neue Art: in `special.ts` Regel, `aim` und Test, in
   `ui/kart/specials.ts` das Modell, in `RaceView.tsx` Klang und Ausruf für ihren Moment). In
   `maps/index.ts` an `MAPS` anhängen.
2. `src/ui/kart/maps/<id>.ts`: `MapLook` mit Farben, Licht, Hügeln, Seen, dem Aussehen von `soft`, `wild` (Gelände), `pit` (Abgrund),
   bei Bedarf `hole`, `roller`, `pendulum`, `bar`, `press`, `plates`, `bumper`, `launch`, `rows`, `flood`, `chase`, `strike`, und `decor(site)`; in
   `LOOKS` eintragen (fehlt es, meckert `tsc`). `site` kennt `place` (ein Modell an der
   Straße), `street` (Häuserzeile, lässt aus, was nicht passt), `scatter` + `beside`/`row` (viele Kopien), `crowd`, `sign`, `tunnel`, `band`,
   `put`, `tick`. Alles in Streckenkoordinaten: `f` = Anteil der Runde, `lat` = Meter
   rechts der Mitte. `place` misst ab dem äußersten Zaun, `placeAt` von der Mitte (für Nebenstraßen und Inseln),
   `tube` baut einen Tunnel über Haupt- oder Nebenstraße. Großes zuerst, Bewuchs zuletzt. `frost` legt Schnee auf alles, `snow` erst ab einer Höhe (Schneegrenze),
   `road.paint` malt einen eigenen Belag, `road.plaza` die Kreuzung, `lakes[].dug` gräbt einem See seine Mulde, `pit.glow` lässt den Abgrund leuchten, `land.floor` einen Boden statt Wiese, `sky.ts` hat Sterne, Mond, Schneefall und Lichter.
3. `npm test`: beide `maps.test.ts` prüfen jede Strecke in `MAPS` von selbst (Kurven weit genug,
   Bots kommen rum und fallen kaum, es gibt immer einen Weg vorbei, jede Schanze trägt, nichts steht auf der Straße, leicht genug fürs
   Handy) und sagen, an welcher Stelle der Runde etwas nicht passt.

## Neues Partyspiel

Keine gemeinsame Datei anfassen, nur zwei Ordner anlegen (Menü, Registry, Raum finden sie per `import.meta.glob`):

1. `src/game/<id>/game.ts` exportiert `game = defineParty({...})`. Konventionen: `start`, `lobby`, `skip`, `settings`
   nur vom Host; Zeiten als `endsAt` in Host-Zeit; wer offline ist, hält nie auf; `view` verrät nichts Fremdes.
2. `src/game/<id>/sample.ts` exportiert `sample(view, rng)`: was ein zufällig tippender Spieler schickt. Damit spielt
   `party/party.test.ts` ganze Partien mit Kommen, Gehen und Unsinn vom Netz. Dazu eigene `<id>.test.ts` für die Regeln.
3. `src/ui/<id>/info.tsx` exportiert `info: PartyUi` (Name, Texte, `icon` dunkel auf Creme, `kind`, `players`, `short`, `sign` fürs Fuizl auf der Startseite, `Backdrop`, `homeClass`,
   `Room` als `lazy`; `age` = ab 0, 6 oder 12 und warum, siehe `ui/games.ts`) und `src/ui/<id>/rules.tsx` exportiert `Rules` (Spielregeln ohne Props: stehen auf der Seite des Spiels, bevor es
   einen Raum gibt, und im Raum; `ui/Rules.tsx` findet sie, `rules.test.tsx` vermisst sie). Rahmen `ui/party/PartyRoom.tsx`, Bausteine `ui/party/kit.tsx`; eigene CSS-Klassen mit Präfix.
   Texte des Spiels auf Deutsch und Boarisch, siehe `src/lang/README.md`; die aus `info.tsx` stehen in `core.json`.
   Knöpfe, die den Schlussbildschirm für alle wegwerfen, erst nach `useSettled()` scharf schalten (`ui/party/settled.ts`).
4. `e2e/<id>.py` auf Basis von `e2e/party.py`: ein ganzes Spiel über die Oberfläche (`SHOTS=<dir>`, `WEBRTC=1`; `SHOT_LANG=de,bar I18N=1` zeigt
   dieselben Bilder in den anderen Sprachen und findet, was keiner übersetzt hat).

## KI-Mitspieler (Schafkopf)

- `mcp-server/schafkopf_table.py` – MCP-Server (in `.mcp.json` registriert, läuft
  über `uv`, `mcp<2` + Playwright). Jeder Spieler ist ein eigener headless
  Browser-Kontext auf der deployten Seite (`SG_BASE` zum Überschreiben, z. B. Dev-Server).
  Tools: `join`, `wait` (blockiert bis man dran ist), `knock`, `bid`, `play`,
  `kontra_re`, `state`, `leave`, `create_room`, `next_game`.
- `.claude/agents/schafkopf-player.md` – Haiku-Agent, der einen Platz spielt.
  Nutzung: Raum auf der Seite erstellen, dann z. B. „spawn 3 schafkopf-player
  agents for room ABCD“ (je ein Agent mit eigenem Namen).
