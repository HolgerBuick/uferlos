# Lichtbruch

3D-Spiel für Handy und PC, das Logik und Action verbindet: Spiegel drehen, Lichtstrahlen auf Kristalle lenken und mit denselben Strahlen den Schwarm verbrennen, der dich jagt.

**Adresse (sobald GitHub Pages eingeschaltet ist):** https://holgerbuick.github.io/3d-game/

## Spielen
- 24 Level in vier Welten, jede endet mit einem Boss.
- Endlosmodus mit immer neuen, garantiert lösbaren Räumen: nach jedem Raum ein Upgrade, jeder fünfte Raum ein Boss.
- Tagesraum: für alle derselbe Lauf, wechselt um Mitternacht.
- Drei Schwierigkeitsgrade, acht Figuren zum Freischalten (Sterne sammeln), Einstellungen für Ton, Grafik und Linkshänder.
- Zu zweit an einem Gerät (Tastatur und/oder Gamepad).
- **Handy:** links wischen zum Laufen, rechts *Drehen*, *Sprint*, *Fokus*.
- **PC:** WASD/Pfeile, `E` oder Linksklick dreht, `Leertaste` oder Rechtsklick sprintet, `Q` hält den Fokus (Zeitlupe mit Vorschau), `Esc` Pause.

## Installieren, Teilen, Updates
- **Installieren:** im Titelbild auf *Installieren*. Android, Chrome und Edge installieren direkt, iPhone/iPad über *Teilen → Zum Home-Bildschirm*. Danach eigenes Symbol, Vollbild, läuft offline.
- **Teilen:** öffnet auf dem Handy das Teilen-Menü, am PC wird der Link kopiert. Auch Ergebnisse lassen sich teilen.
- **Automatische Updates:** Die App sucht beim Start, beim Zurückkehren und alle 30 Minuten nach einer neuen Fassung, lädt sie im Hintergrund und übernimmt sie im Menü, nie mitten im Spiel.

## Etwas ändern
1. Dateien bearbeiten (kein Build-Schritt nötig). Lokal starten: `python3 -m http.server`, dann http://localhost:8000
2. `node tools/test.mjs` prüft alle Karten, spielt sie mit einem Bot durch, testet den Rechenkern und stellt sicher, dass ein „Faulpelz“, der nur in einer Ecke steht, überall verliert.
3. `node tools/stamp.mjs` **vor jedem Commit**: trägt eine neue Prüfsumme in `sw.js` ein. Ohne sie bekommen installierte Apps das Update nicht.

## Dateien
- `js/sim.js` Spiellogik ohne Grafik · `js/gen.js` Raumgenerator · `js/levels.js` die 24 Level, erzeugt von `tools/bake.mjs`
- `js/render.js` 3D-Darstellung (Three.js in `vendor/`) · `js/post.js` Leuchten und Farbstimmung · `js/worlds.js` Aussehen der vier Welten · `js/skins.js` Figuren · `js/input.js` Tastatur, Maus, Touch, Gamepad · `js/audio.js` Klänge und Musik · `js/main.js` Ablauf und Menüs · `js/app.js` + `sw.js` Installieren, Teilen, Updates

## Weg zum Online-Mehrspieler
`sim.js` kennt weder Browser noch Uhr noch Zufall von außen: `step(zustand, eingaben)` rechnet einen Schritt für beliebig viele Spieler, und der Zustand ist reines JSON (rund 4 KB). Es fehlen noch: ein kleiner Server (z. B. WebSocket), der `sim.js` ausführt, Eingaben einsammelt und etwa 20-mal pro Sekunde den Zustand verschickt, dazu Räume/Einladungslinks und eine Vorausberechnung der eigenen Figur gegen Verzögerung.
