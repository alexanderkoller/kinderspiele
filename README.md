# Unsere Spiele

Der eigene Programmcode steht unter der [Apache License 2.0](LICENSE). Für Drittinhalte gelten die [gesonderten Lizenzangaben](CREDITS.md).

Vier deutschsprachige Browserspiele. Die Startseite und die Spiele laufen unter einem gemeinsamen URL-Präfix, zum Beispiel `/kinderspiele/`. Alle Laufzeitdateien liegen lokal.

| Pfad | Inhalt |
| --- | --- |
| `ampelspiel/` | Ampelstadt mit drei Stadtplänen |
| `zugspiel/` | Fahrpläne und animierte Zugfahrten in 15 Leveln |
| `dinos/` | Ausgrabung, Labor und Museum für sieben Dinosaurier und Urzeittiere |
| `silbenwege/` | Zufällige Silbenrätsel mit Elternbereich und Druckansicht |

## Lokal starten

Mit Python 3.10 oder neuer im Projektverzeichnis ausführen.

```sh
python3 scripts/build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

[Startseite öffnen](http://127.0.0.1:8000/). Nach Änderungen erneut bauen. Der Build ersetzt den gesamten Ordner `dist/`. Bei der Entwicklung kann der Service Worker alte Dateien liefern. In den Browser-Entwicklertools die Netzwerkumgehung für Service Worker einschalten oder alle Tabs der Sammlung schließen und neu öffnen.

## Veröffentlichen

Vor der Veröffentlichung die [Quellen und Lizenzen](CREDITS.md) prüfen. Die Brandenburger Vorlage steht unter CC BY-NC-ND 4.0. Ob die aufbereiteten Stichwörter in dieser Form öffentlich weitergegeben werden dürfen, ist offen. Bei Bedarf vor der Veröffentlichung die Erlaubnis einholen oder eine eigene Wortliste einsetzen.

In den GitHub-Repository-Einstellungen unter **Pages → Build and deployment → Source** die Option **GitHub Actions** wählen. Der Workflow prüft Pull Requests und veröffentlicht bei Pushes auf `main` nach erfolgreichen Tests ausschließlich `dist/`. Unter **Actions → Spiele** lässt sich der Lauf auch von Hand für `main` starten. Ein separater Veröffentlichungsbranch ist überflüssig.

## Offline und auf dem iPad

Die Startseite in Safari öffnen und über **Teilen → Zum Home-Bildschirm** hinzufügen. Für den Offline-Einsatz die installierte App online öffnen, **Alle Spiele herunterladen** wählen und die Anzeige **Alle Spiele offline verfügbar** abwarten. Der Download umfasst etwa 28 MB. Sonst werden die Modelle beim Spielen einzeln geladen. Browser können lokale Daten bei Speicherknappheit entfernen.

Einstellungen, Fotos und Fortschritt bleiben im jeweiligen Browser. Ein Wechsel zu einer neuen Domain überträgt vorhandene Spielstände nicht. Ein neuer Service Worker übernimmt nach dem Schließen der bisherigen Tabs.

## Entwicklung

- `games.json` bestimmt Reihenfolge, Titel, Farbe und Pfad. Für ein weiteres statisches Spiel einen Ordner in `games/`, ein Vorschaubild in `overview/images/` und einen Eintrag in der Liste anlegen. Weitere Dateitypen bei Bedarf in `scripts/build.py` ergänzen.
- `shared/vendor/` enthält genau eine Three.js-Version (r160) für alle 3D-Spiele. Nur Dino-Grabung importiert den GLTFLoader. Die originalen GLB-Dateien liegen in `games/dinos/models/`.
- `games/zugspiel/src/` enthält die Module. Das Build-Skript setzt sie in Abhängigkeitsreihenfolge zu `game.js` zusammen.
- `games/silbenwege/words.mjs` enthält Lernstufen, Wortlisten und Silbengrenzen. Der Generator läuft im Browser.
- `overview/` enthält Startseite, Symbole, Manifest und Registrierung. `scripts/sw.js` erhält beim Build eine Dateiliste und eine aus dem Inhalt berechnete Version.

## Tests

Mit Node.js ab Version 22 im Projektverzeichnis ausführen. Playwright wird nur für den Browsertest benötigt.

```sh
node games/zugspiel/test/sim.test.js
node --test tests/*.test.mjs
python3 scripts/build.py
npm install --no-save --no-package-lock --ignore-scripts playwright@1.66.1
./node_modules/.bin/playwright install chromium
node tests/smoke.cjs
```

Der Browsertest startet einen temporären lokalen Server unter einem Unterpfad, lädt die Spiele herunter, schaltet das Netzwerk ab und prüft Navigation, Spielstart und Einstellungen.
