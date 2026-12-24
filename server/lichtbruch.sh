#!/usr/bin/env bash
# Richtet den Vermittler von Lichtbruch auf dem Server ein (nochmal ausfuehren = aktualisieren).
#   curl -fsSL https://holgerbuick.github.io/3d-game/server/lichtbruch.sh | sudo bash
# Wieder entfernen:  sudo bash /opt/lichtbruch/lichtbruch.sh weg
#
# Eigener Ordner, eigener Container, keine gespeicherten Daten. Einzige Beruehrung mit den anderen Apps: Der gemeinsame
# Eingang (Caddy) bekommt die Weiche "/lichtbruch", eingetragen in /opt/lernapp/Caddyfile. Er wird nur neu geladen, nicht
# neu gestartet. Schreibt die Lern-App ihre Caddyfile neu, diesen Befehl einfach noch einmal ausfuehren.
set -euo pipefail
main() {
  local LB="${LB_DIR:-/opt/lichtbruch}" CF="${CADDYFILE:-/opt/lernapp/Caddyfile}" CADDY="${CADDY:-mpgame-caddy-1}" SRC="${SRC:-https://holgerbuick.github.io/3d-game/server}" BASE="${BASE:-https://insel.tsoo.de}" i ok
  stop() { echo; echo "ABGEBROCHEN: $*"; exit 1; }
  [ "$(id -u)" = 0 ] || stop "Bitte mit sudo ausfuehren."
  docker compose version >/dev/null 2>&1 || stop "Docker fehlt."
  [ -f "$CF" ] || stop "$CF fehlt. Es wurde nichts geaendert."
  docker network inspect lernapp >/dev/null 2>&1 || stop "Das Netz lernapp fehlt. Es wurde nichts geaendert."
  exec 9>/tmp/mpgame-update.lock; flock -w 600 9 || stop "Das Inselspiel wird gerade aktualisiert. Bitte spaeter noch einmal."
  # ohne unsere Weiche: alles zwischen den beiden Marken entfernen
  plain() { sed '/# lichtbruch-anfang/,/# lichtbruch-ende/d' "$CF"; }
  # Inhalt ersetzen, nicht die Datei: sonst sieht der Container die Aenderung nicht
  use() { cat "$1" > "$CF" && docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; }
  mkdir -p "$LB"; cp "$CF" "$LB/Caddyfile.vorher"

  if [ "${1:-}" = weg ]; then
    plain > "$LB/Caddyfile.neu"; use "$LB/Caddyfile.neu" || stop "Der Eingang liess sich nicht neu laden."
    if [ -f "$LB/docker-compose.yml" ]; then (cd "$LB" && docker compose down); fi; echo "Entfernt."; return
  fi

  echo "1/3 Vermittler einrichten"
  for i in relay.mjs lichtbruch.sh; do curl -fsSL "$SRC/$i" -o "$LB/$i.neu" || stop "$i konnte nicht geladen werden."; done
  grep -q "Vermittler laeuft auf" "$LB/relay.mjs.neu" || stop "Die geladene Datei ist nicht die richtige."
  mv "$LB/relay.mjs.neu" "$LB/relay.mjs"; mv "$LB/lichtbruch.sh.neu" "$LB/lichtbruch.sh"; chmod 644 "$LB/relay.mjs"
  cat > "$LB/docker-compose.yml" <<'Y'
name: lichtbruch
services:
  lichtbruch:
    image: node:22-slim
    command: ["node", "/app/relay.mjs"]
    container_name: lichtbruch
    restart: unless-stopped
    user: "1000:1000"
    read_only: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 192m
    cpus: 0.5
    environment: { PORT: "3200", HOST: "0.0.0.0", PROXY: "1" }
    volumes:
      - ./relay.mjs:/app/relay.mjs:ro
    networks: [lernapp]
networks:
  lernapp: { external: true }
Y
  (cd "$LB" && docker compose up -d --force-recreate)
  ok=""; for i in $(seq 20); do if docker exec lichtbruch node -e "fetch('http://127.0.0.1:3200/lichtbruch').then(r=>r.text()).then(t=>process.exit(t==='ok'?0:1),()=>process.exit(1))"; then ok=1; break; fi; sleep 1; done
  [ -n "$ok" ] || { docker logs --tail 20 lichtbruch || true; stop "Der Vermittler startet nicht. Am Eingang wurde nichts geaendert."; }

  echo "2/3 Weiche im gemeinsamen Eingang eintragen"
  plain > "$LB/Caddyfile.ohne"; [ "$(head -1 "$LB/Caddyfile.ohne")" = '{$DOMAIN} {' ] || stop "Der Eingang sieht anders aus als erwartet. Es wurde nichts geaendert."
  { head -1 "$LB/Caddyfile.ohne"; printf '\t# lichtbruch-anfang\n\thandle /lichtbruch* {\n\t\treverse_proxy lichtbruch:3200\n\t}\n\t# lichtbruch-ende\n'; tail -n +2 "$LB/Caddyfile.ohne"; } > "$LB/Caddyfile.neu"
  docker run --rm -e DOMAIN=example.org -v "$LB/Caddyfile.neu:/etc/caddy/Caddyfile:ro" caddy:2 caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1 || stop "Die neue Weiche ist fehlerhaft. Es wurde nichts geaendert."
  back() { use "$LB/Caddyfile.vorher" || true; stop "$1 Der Eingang ist wieder wie vorher."; }
  use "$LB/Caddyfile.neu" || back "Der Eingang nimmt die Weiche nicht an."

  echo "3/3 Pruefen"
  ok=""; for i in $(seq 15); do if [ "$(curl -fsS --max-time 5 "$BASE/lichtbruch" 2>/dev/null || true)" = ok ] && [ "$(curl -fsS --max-time 5 "$BASE/api/lernstand" 2>/dev/null || true)" = ok ] && curl -fsS --max-time 5 -o /dev/null "$BASE/" 2>/dev/null; then ok=1; break; fi; sleep 2; done
  [ -n "$ok" ] || back "Eine der drei Apps antwortet nicht von aussen."
  echo; echo "FERTIG. Lichtbruch online laeuft, Insel und Lernstaende auch."
}
main "$@"; exit
