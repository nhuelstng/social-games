# Sprachen

Jeder stellt für sein Gerät Englisch, Deutsch oder Boarisch ein (`LanguagePick`). Im Code stehen die Texte
auf Englisch, und der englische Text ist zugleich der Schlüssel in `de/<spiel>.json` und `bar/<spiel>.json`.
`core.json` gehört zu allem rund um die Spiele (Menü, Raum, Lobby, Baukasten, Musik, alle `info.tsx`, `ui/games.ts`).
Fehlt eine Übersetzung, erscheint Englisch.

## Im Code

- `t('Waiting for {name}…', { name })` gibt einen String, `rich('<b>Farm</b> {cost}', { cost: <Cost /> })` JSX.
  Eigene Tags gehen auch: `rich('A <red>…</red>', { red: (x) => <span className="red">{x}</span> })`.
- Ganze Sätze übersetzen, nie zusammenstückeln: Andere Sprachen haben eine andere Reihenfolge und Fälle. Kommt ein Ding im Satz
  vor („{who} builds {thing}“), muss {thing} im Deutschen in jedem Fall passen: Satz so bauen, dass es im Nominativ
  allein steht („{who} baut: {thing}“), oder pro Ding ein eigener Satz.
- Mehrzahl: zwei Schlüssel, im Code gewählt: `t(n === 1 ? '{n} point' : '{n} points', { n })`. Beide müssen als Literale dastehen.
- Hat ein englisches Wort zwei deutsche Bedeutungen: `t('Play##button')`; alles ab `##` ist nur eine Notiz.
- `t` nur aufrufen, wenn gezeichnet wird, nie beim Laden eines Moduls (`const X = t('…')` ganz oben ist falsch:
  das Buch ist noch nicht da). Daten bleiben englisch, die Anzeige übersetzt: `t(card.name)`.
  Solche Texte zählt `content/<spiel>.ts` auf (`export const texts: string[]`), aus den Daten berechnet, nicht abgeschrieben.
- Der Reducer und alles in `src/game/` kennt keine Sprache. Schickt der Host einen Satz mit Namen darin, dann in
  Teilen (`{ text: '{who} takes the pole', vars: { who } }`), und jedes Gerät setzt ihn mit `t(x.text, x.vars)` zusammen.
- Was alle gleich hören oder lesen müssen (zugerufene Knöpfe, selbst geschriebene Antworten neben fertigen), steht in der
  Sprache des Raums: `tIn(sprache, text)` nach `loadBook(sprache, spiel)`.
- `listOf(names)` = „Anna, Ben und Cem“, `num(2.5, 1)` = „2,5“. Eigennamen, die in jeder Sprache gleich sind, stehen als `{'Zuagroast'}`.

## Prüfen

- `npx vitest run src/lang -t <spiel>`: fehlt etwas, ist etwas übrig, passen `{…}` und `<…>`, steht Text ungeprüft im JSX.
  `LANG_OUT=/tmp/x` davor schreibt alles Fehlende nach `/tmp/x/<spiel>.json`.
- `SHOT_LANG=de,bar I18N=1 SHOTS=/tmp/x uv run --with playwright python e2e/<spiel>.py`: jedes Bild auch auf Deutsch und Boarisch,
  dazu, was auf dem Schirm stand, ohne je nachgeschlagen worden zu sein, und welche Knöpfe zu voll sind. `e2e/languages.py`: umstellen in Menü und Raum.

## Ton

Es sind keine Wort-für-Wort-Übersetzungen, sondern der Text, den jemand auf Deutsch oder Boarisch geschrieben hätte: gleicher Witz,
gleiche Knappheit, gleiche Regeln. Knöpfe so kurz wie im Englischen. Gedankenstriche vermeiden. „…“ mit Leerzeichen davor (Warten …),
Anführungszeichen „so“.

**Deutsch:** ein Mensch = du, die Runde = ihr. Normales, lockeres Deutsch, keine Mundart (außer Namen der Spiele und Figuren).
Wer spielt, hat kein Geschlecht: „{name} ist dran“, „wer …“, „alle“, „Leute“; kein „der Spieler“, kein Sternchen. Aus „they“ bei einer Person
wird ein Satz ohne Pronomen oder der Name.

**Boarisch:** wie man es sich in München schreibt, sofort lesbar, auch für Leute aus Hamburg nach zweimal Hinschauen. Lieber ein paar kräftige Wörter und
boarischer Satzbau als jedes Wort lautschriftlich. Regeln müssen genauso klar bleiben. Darf derber und lustiger sein als das Deutsche.
Generisches „er/da“ ist hier in Ordnung, für einen bestimmten Spieler („{name}“) trotzdem vermeiden.

| | | | |
|---|---|---|---|
| ich, du, er, wir, ihr | i, du, er, mia, es (Verb auf -ts: *es spuits*) | euch, euer | eich, eia |
| nicht, nichts, kein | ned, nix, koa(ne) | alle, alles, jeder | olle, ois, a jeda / a jeds |
| ein, eine, einer | a, a, oana (vor Vokal *an*) | der, die, das; den/dem | da, d’ / de, as / des; an / am |
| ist, sind, war, wäre | is, san, war, waar | hat, haben, gehabt | hod, hom, ghabt |
| wird, werden, geworden | werd, wern, worn | kommt, kommen, gekommen | kimmt, kemma(n), kemma |
| geht, gehen, gegangen | geht, genga(n) / geh, ganga | kann, darf, muss, will | ko (du *konnst*), deaf, muaß, wui |
| machen, gemacht | macha, gmacht | sieht, gesehen | siehgt, gseng |
| auf, hinauf, hinunter, hinein | auf, auffe, owe, nei | mit dem, von, für, über | mit’m, vo, fia, üba |
| wenn du, dass du | wennst, dassd | dann, jetzt, noch, schon | nachad, jetza, no, scho |
| immer, wieder, nur, auch | oiwei, wieda, bloß, aa | viel, ein bisschen, genug | vui, a bissl, gnua |
| Spiel, spielen, gewinnen, verloren | Spui, spuin, gwinga, valorn | Runde, Karte, Stich, Punkte | Rundn, Kartn, Stich, Punkt |
| Holz, Geld, Salz, Bier, Wurst | Hoiz, Goid, Soiz, Bier, Wurscht | Tisch, Wirtshaus, Straße | Disch, Wirtshaus, Straß |
| Leute, Mädel, Mann, Kind | Leit, Madl, Mo, Kind | Raum (Netz), Host, Lobby | Stubn, Host, Lobby |
| zwei, zwei Leute, drei, eins | zwoa, zwoa Leit, drei, oans | anfangen, aufhören, warten | ofanga, aufhörn, wartn |

-en am Ende meist *-n* oder *-a* (kaffa, lacha, Wagn), l nach Vokal meist *i/u* (Woid, oid, Schuid), a oft *o* (Dog, frong, hoitn).
Dieselbe Sache heißt in Regeln, Knöpfen und Hinweisen immer gleich.

**Schmarrn** hat statt Bucheinträgen eigene Fragen je Sprache (`src/ui/schmarrn/decks/{de,bar}.ts`): Eine neue Frage braucht dort je eine Zeile.
