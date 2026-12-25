# Uferlos

Spielen: https://holgerbuick.github.io/uferlos/

Ein Sturm hat alle Inseln verschluckt. Ein Otter malt mit seiner Schnur neues Land ins Meer, rettet seine Freunde von ihren Flößen und holt sie auf die Heimatinsel.

- **Vom Otter aus eine Spur aufs Wasser malen**, mit dem Daumen oder der Maus: Er schwimmt ihr nach. Am Ende der Spur kann man weitermalen. Dazu Pfeiltasten, WASD oder Gamepad.
- **Ohne Frust:** ↩ nimmt den letzten Bogen zurück, 💡 zeigt aus fast jeder Lage einen geprüften Weg, und in den Einstellungen gibt es gemütliche Seetiere (kein Herz geht verloren).
- **Zeigen statt erklären:** Eine Hand malt den ersten Bogen vor. Beim Malen zeigen Spur und Tiere sofort, ob es klappt (grün) oder nicht (rot). Tiere antippen zeigt, was sie mögen. 💡 malt aus jeder Lage den nächsten guten Bogen vor.
- **Kleiderschrank:** Hüte und Schnüre für den Otter. Bewohner der Heimatinsel finden alle 20 Minuten Muscheln.
- **Nachdenken:** Wer darf mit wem in einen Bogen? Schafe nur als ganze Herde, Fuchs nie mit Küken (außer der Hund ist dabei), der Bär nur allein, die Katze nie mit dem Hund, Pinguine genau zu zweit, die Entenmama nur mit allen Küken, Minen nie. Ziel ist die Bestzahl an Schnüren.
- **Nervenkitzel:** Seetiere zünden die Schnur an. Sie wachen erst auf, wenn man losschwimmt.
- **60 Meere in zehn Welten**, am Ende jeder Welt bewacht ein Krake eine Sonnenperle. Die Seekarte zeigt die Reise.
- **Heimatinsel:** wächst mit jedem Geretteten, sechs Gebäude helfen im Spiel.
- **Logbuch** mit Tierbuch und Abzeichen.
- **Endlos** (der Lauf bleibt gespeichert) und **Tagesmeer** (mit Serie und Teilen). Installierbar, läuft offline, aktualisiert sich selbst.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/sim.js` | Spielregeln, ohne Browser und Uhr; der Zustand ist reine Daten (Grundlage für späteres Zusammenspiel) |
| `js/specs.js`, `places.js`, `levels.js` | Vorgaben der Meere, berechnete Plätze, fertige Liste |
| `js/plan.js` | Löser: beweist die Bestzahl und rechnet die Tipps |
| `js/hint.js` | rechnet den 💡-Tipp nebenbei |
| `js/home.js` | Heimatinsel und Gebäude |
| `js/voyage.js`, `book.js`, `portraits.js` | Seekarte, Logbuch und Tierbilder |
| `js/bot.js` | spielt die Kraken-Meere in den Prüfungen |
| `js/render.js`, `models.js`, `worlds.js`, `post.js` | Darstellung mit Three.js |
| `js/input.js`, `audio.js`, `app.js`, `main.js` | Steuerung, Klang, Installieren und Update, Ablauf |

Kein Bauschritt. Vor jedem Commit:

```
node tools/test.mjs     # Regeln, alle Meere mit Bots (Teile 0 bis 3 einzeln möglich)
node tools/bake.mjs     # nur nach Änderungen an specs.js: sucht die Plätze neu
node tools/stamp.mjs    # Dateiliste und Prüfsumme in sw.js, löst das Update aus
```

Three.js: MIT. Schrift Baloo 2: SIL Open Font License.
