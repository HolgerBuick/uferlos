# Lichtbruch

3D-Spiel für Handy und PC: Lauf über die Dächer einer dunklen Stadt, lenk mit Spiegeln das Licht und mach jedes Fenster wieder hell.

**Adresse:** https://holgerbuick.github.io/3d-game/

## Spielen
- **Stadt:** vier Viertel mit 35 Dächern auf verschiedenen Höhen, verbunden durch Brücken und Treppen. Rätseldächer sind friedlich, Kampfdächer haben feste Wellen, am Ende steht ein Turm. Gelöste Dächer werden gespeichert.
- **Arena:** 24 Level mit Bossen, Endlosmodus mit Upgrades, Tagesraum (für alle gleich, wechselt um Mitternacht).
- Drei Schwierigkeitsgrade, acht Figuren zum Freischalten (Sterne sammeln), Einstellungen für Ton, Grafik und Linkshänder.
- Zu zweit an einem Gerät (Tastatur und/oder Gamepad).
- **Handy:** links wischen zum Laufen, rechts *Drehen*, *Sprint*, *Überblick*. Stick und Tasten sind einstellbar.
- **PC:** WASD/Pfeile, `E` oder Linksklick dreht, `Leertaste` oder Rechtsklick sprintet, `Q` zeigt das ganze Dach (in der Arena: Zeitlupe mit Vorschau), `Esc` Pause.

## Zusammen online
Bis zu vier Spieler in einer Stadt, per Link oder vierstelligem Code. Der Gastgeber rechnet (`js/net.js`), der Server reicht nur weiter (`server/relay.mjs`) und speichert nichts. Einrichten oder aktualisieren auf dem Server: `server/lichtbruch.sh`, der Befehl steht oben in der Datei. Der Server muss nur neu eingerichtet werden, wenn sich `relay.src.mjs` ändert; dann `relay.mjs` neu bündeln: `npx esbuild server/relay.src.mjs --bundle --platform=node --format=esm` (Kopfzeilen der alten Datei behalten). Prüfen: `node tools/testnet.mjs`.
Ändern sich Nachrichten oder Karten, `PROTO` in `js/net.js` erhöhen.

## Installieren, Teilen, Updates
- **Installieren:** im Titelbild auf *Installieren*. Android, Chrome und Edge installieren direkt, iPhone/iPad über *Teilen → Zum Home-Bildschirm*. Danach eigenes Symbol, Vollbild, läuft offline.
- **Teilen:** öffnet auf dem Handy das Teilen-Menü, am PC wird der Link kopiert. Auch Ergebnisse lassen sich teilen.
- **Automatische Updates:** Die App sucht beim Start, beim Zurückkehren und alle 30 Minuten nach einer neuen Fassung, lädt sie im Hintergrund und übernimmt sie im Menü, nie mitten im Spiel.

## Etwas ändern
1. Dateien bearbeiten (kein Build-Schritt nötig). Lokal starten: `python3 -m http.server`, dann http://localhost:8000
2. `node tools/test.mjs` prüft die Arena, spielt sie mit einem Bot durch, testet den Rechenkern und stellt sicher, dass ein „Faulpelz“, der nur in einer Ecke steht, überall verliert. `node tools/testcity.mjs` prüft genauso die Stadt, `node tools/bakecity.mjs` baut sie neu (Bauplan steht oben in der Datei).
3. `node tools/stamp.mjs` **vor jedem Commit**: trägt eine neue Prüfsumme in `sw.js` ein. Ohne sie bekommen installierte Apps das Update nicht.

## Dateien
- `js/sim.js` Spiellogik ohne Grafik · `js/gen.js` Raumgenerator · `js/levels.js` die 24 Level, erzeugt von `tools/bake.mjs`
- `js/render.js` 3D-Darstellung (Three.js in `vendor/`) · `js/post.js` Leuchten und Farbstimmung · `js/worlds.js` Aussehen der vier Welten · `js/skins.js` Figuren · `js/input.js` Tastatur, Maus, Touch, Gamepad · `js/audio.js` Klänge und Musik · `js/main.js` Ablauf und Menüs · `js/app.js` + `sw.js` Installieren, Teilen, Updates

## Weg zum Online-Mehrspieler
`sim.js` kennt weder Browser noch Uhr noch Zufall von außen: `step(zustand, eingaben)` rechnet einen Schritt für beliebig viele Spieler, und der Zustand ist reines JSON (rund 4 KB). Es fehlen noch: ein kleiner Server (z. B. WebSocket), der `sim.js` ausführt, Eingaben einsammelt und etwa 20-mal pro Sekunde den Zustand verschickt, dazu Räume/Einladungslinks und eine Vorausberechnung der eigenen Figur gegen Verzögerung.
