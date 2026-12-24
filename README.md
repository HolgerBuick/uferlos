# Uferlos

Spielen: https://holgerbuick.github.io/3d-game/

Ein kleiner Otter zieht eine Schnur durchs Meer. Schließt sie sich, wird alles Umschlossene zur Insel. Je mutiger der Bogen, desto mehr Punkte. Aber: Berührt ein Tier die Schnur, läuft ein Funke auf den Otter zu.

- **Ein Daumen genügt:** Der Otter macht jede Daumenbewegung genau nach, egal wo auf dem Bildschirm. Am PC Pfeiltasten, WASD, Maus oder Gamepad.
- **25 Meere in fünf Welten:** Blumeninseln, Palmenwüste, Eisreich, Feuerland, Lichterstadt. Jede Welt hat eigene Tiere, Regeln und Bauten, am Ende wartet ein Krake.
- **Schätze:** zwei gleiche in einem Zug umschließen, ohne fremde und ohne Fluchstein.
- **Endlos** und **Tagesmeer** (für alle gleich).
- Installierbar, läuft offline, aktualisiert sich selbst.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/sim.js` | Spielregeln, ohne Browser und Uhr; der Zustand ist reine Daten (Grundlage für späteres Zusammenspiel) |
| `js/levels.js` | 25 Meere, dazu Endlos und Tagesmeer |
| `js/bot.js` | spielt von selbst: Titelbild und Prüfungen |
| `js/render.js`, `models.js`, `worlds.js`, `post.js` | Darstellung mit Three.js |
| `js/input.js`, `audio.js`, `app.js`, `main.js` | Steuerung, Klang, Installieren und Update, Ablauf |

Kein Bauschritt. Vor jedem Commit:

```
node tools/test.mjs     # Regeln, alle Meere mit Bots (Teile 0 bis 3 einzeln möglich)
node tools/stamp.mjs    # Dateiliste und Prüfsumme in sw.js, löst das Update aus
```

Three.js: MIT. Schrift Baloo 2: SIL Open Font License.
