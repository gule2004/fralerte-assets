#!/bin/bash
# Installation / mise à jour dans le conteneur (CT 101) — à lancer en root depuis le dossier extrait
set -e
SRC="$(cd "$(dirname "$0")/.." && pwd)"
command -v node >/dev/null || { apt-get update -qq && apt-get install -y -qq nodejs >/dev/null; }
# 1. Site statique (copie filtrée : uniquement les fichiers d'exécution)
# (les départements générés dans /var/www/html/departements sont conservés)
find /var/www/html -mindepth 1 -maxdepth 1 ! -name 'departements' -exec rm -rf {} +
for f in "$SRC"/*.html "$SRC"/*.css "$SRC"/*.js "$SRC"/*.json "$SRC"/*.ico "$SRC"/*.webmanifest "$SRC"/*.txt "$SRC"/*.xml; do
  [ -f "$f" ] || continue
  base="$(basename "$f")"
  case "$base" in
    verify_*.js|package_*.js|test_*.js|inspect_*.js|*.bak|*.tmp) continue ;;
  esac
  cp "$f" /var/www/html/
done
if [ -d "$SRC/assets" ]; then cp -r "$SRC/assets" /var/www/html/; fi
if [ -d "$SRC/.well-known" ]; then cp -r "$SRC/.well-known" /var/www/html/; fi
mkdir -p /var/www/html/departements /opt/fr112-tools
if [ -f "$SRC/tools/build-departements.js" ]; then
  cp "$SRC/tools/build-departements.js" /opt/fr112-tools/
fi
if [ -f "$SRC/tools/update-hopitaux-sae.js" ]; then
  cp "$SRC/tools/update-hopitaux-sae.js" /opt/fr112-tools/
fi
# 2. Serveur des sessions + script SMTP local + notes de mise a jour
mkdir -p /opt/fr112-sessions
cp "$SRC/server/sessions-server.js" /opt/fr112-sessions/
if [ -f "$SRC/changelog.json" ]; then
  cp "$SRC/changelog.json" /opt/fr112-sessions/changelog.json
  chmod 644 /opt/fr112-sessions/changelog.json
fi
if [ -f "$SRC/server/setup-smtp.sh" ]; then
  cp "$SRC/server/setup-smtp.sh" /opt/fr112-sessions/setup-smtp.sh
  chmod +x /opt/fr112-sessions/setup-smtp.sh
fi
cp "$SRC/server/fr112-sessions.service" /etc/systemd/system/
# Permissions : /opt/fr112-sessions doit être lisible par DynamicUser=yes de systemd,
# tandis que les données sensibles sont isolées dans /var/lib/fr112-sessions (0700)
chmod 755 /opt/fr112-sessions
chmod 644 /opt/fr112-sessions/sessions-server.js
chmod 600 /var/lib/fr112-sessions/*.json /var/lib/fr112-sessions/*.token 2>/dev/null || true
systemctl daemon-reload
systemctl enable --now fr112-sessions >/dev/null 2>&1
systemctl restart fr112-sessions
# 2b. Installation automatique de Postfix Send-Only + OpenDKIM si absent
if [ -x /opt/fr112-sessions/setup-smtp.sh ] && ! command -v postfix >/dev/null 2>&1; then
  /opt/fr112-sessions/setup-smtp.sh || echo "Avertissement: setup-smtp.sh a rencontre une erreur non bloquante"
fi
# 3. nginx : relais /api/ + durcissement sécurité HTTP
CONF=/etc/nginx/sites-available/default
if ! grep -q "fr112-sessions" "$CONF"; then
  cp "$CONF" "$CONF.bak-fr112"
  sed -i '0,/location \/ {/s//# fr112-sessions\n\tlocation \/api\/ {\n\t\tproxy_pass http:\/\/127.0.0.1:3112;\n\t\tproxy_set_header Host $host;\n\t\tproxy_set_header X-Real-IP $remote_addr;\n\t\tproxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n\t}\n\n\tlocation \/ {/' "$CONF"
fi
if ! grep -q "X-Real-IP" "$CONF"; then
  sed -i 's#\(proxy_set_header Host \$host;\)#\1\n\t\tproxy_set_header X-Real-IP $remote_addr;#' "$CONF"
fi
# Taille des états partagés + compression JSON (multijoueur) + timeout relais LLM (75s)
if ! grep -q "client_max_body_size 4m" "$CONF"; then
  sed -i 's#\(proxy_pass http://127.0.0.1:3112;\)#\1\n\t\tclient_max_body_size 4m;\n\t\tgzip on;\n\t\tgzip_types application/json;\n\t\tproxy_read_timeout 75s;#' "$CONF"
else
  sed -i 's/proxy_read_timeout 30s;/proxy_read_timeout 75s;/g' "$CONF"
fi
# Durcissement sécurité Nginx (masquage version + en-têtes HTTP de sécurité)
cat > /etc/nginx/conf.d/fr112-security.conf <<'SEC'
server_tokens off;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' blob: data:; connect-src 'self' https: http://127.0.0.1:* http://localhost:*; worker-src 'self'; frame-ancestors 'self';" always;
SEC
if ! grep -q "fr112-deny-hidden" "$CONF"; then
  sed -i '0,/location \/ {/s//# fr112-deny-hidden\n\tlocation ^~ \/.well-known\/ { allow all; }\n\tlocation ~ \/\\. { deny all; return 404; }\n\tlocation ~* \\.(bak|token|sh|log|tmp)$ { deny all; return 404; }\n\n\tlocation \/ {/' "$CONF"
fi
if [ -f /etc/nginx/mime.types ] && ! grep -q "webmanifest" /etc/nginx/mime.types; then
  sed -i 's/application\/json[[:space:]]*json;/application\/json json;\n\tapplication\/manifest+json webmanifest;/' /etc/nginx/mime.types
fi
nginx -t && systemctl reload nginx
# 4. Génération des départements : reprise automatique des départements manquants chaque nuit (v0.95)
cat > /etc/systemd/system/fr112-gen.service <<'UNIT'
[Unit]
Description=First Responder 112 France - génération des départements manquants
After=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/bash -c 'flock -n /run/fr112-gen.lock node /opt/fr112-tools/build-departements.js all --out=/var/www/html/departements >> /var/log/fr112-gen.log 2>&1 && flock -n /run/fr112-hosp-update.lock node /opt/fr112-tools/update-hopitaux-sae.js all --out=/var/www/html/departements >> /var/log/fr112-hosp-update.log 2>&1 || true'
UNIT
cat > /etc/systemd/system/fr112-gen.timer <<'UNIT'
[Unit]
Description=Reprise nocturne de la génération des départements
[Timer]
OnCalendar=*-*-* 04:00:00
RandomizedDelaySec=20min
Persistent=true
[Install]
WantedBy=timers.target
UNIT
# 4b. Mise à jour nocturne des capacités & services réels hospitaliers (DREES SAE / FINESS) pour toutes les régions
cat > /etc/systemd/system/fr112-hosp-update.service <<'UNIT'
[Unit]
Description=First Responder 112 France - mise a jour nocturne des hopitaux (DREES SAE / FINESS)
After=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/bash -c 'flock -n /run/fr112-hosp-update.lock node /opt/fr112-tools/update-hopitaux-sae.js all --out=/var/www/html/departements >> /var/log/fr112-hosp-update.log 2>&1'
UNIT
cat > /etc/systemd/system/fr112-hosp-update.timer <<'UNIT'
[Unit]
Description=Mise a jour nocturne des capacites hospitalieres des departements
[Timer]
OnCalendar=*-*-* 03:30:00
RandomizedDelaySec=15min
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now fr112-gen.timer fr112-hosp-update.timer >/dev/null 2>&1

sleep 1
echo "node $(node -v)"
node -e 'require("http").get("http://127.0.0.1/api/health",r=>{let b="";r.on("data",c=>b+=c);r.on("end",()=>console.log("api",r.statusCode,b))})'

# 5. Diffusion automatique par email des nouveautes aux joueurs inscrits (desactivable avec FR112_SKIP_AUTO_MAIL=1 ou dans Admin)
if [ "${FR112_SKIP_AUTO_MAIL:-0}" != "1" ] && [ -f /var/lib/fr112-sessions/admin.token ]; then
  node -e '
  const fs = require("fs");
  (async () => {
    const tok = fs.readFileSync("/var/lib/fr112-sessions/admin.token", "utf8").trim();
    if (!tok) return;
    const r = await fetch("http://127.0.0.1:3112/api/accounts/newsletter/auto-update", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Token": tok },
      body: "{}"
    });
    const j = await r.json().catch(() => ({}));
    console.log("Newsletter MAJ:", r.status, JSON.stringify({ version: j.version, started: j.started, triggered: j.triggered, reason: j.reason, total: j.job && j.job.total }));
  })().catch(e => console.log("Newsletter MAJ skip:", e.message));
  ' || true
fi

# 6. Notification automatique IndexNow (Bing, Qwant, DuckDuckGo, Ecosia, Yahoo, Yandex)
INDEXNOW_KEY="f112a9e8c7b64d50812394ef01234567"
printf "%s" "$INDEXNOW_KEY" > "/var/www/html/${INDEXNOW_KEY}.txt"
chown www-data:www-data "/var/www/html/${INDEXNOW_KEY}.txt" 2>/dev/null || true
node -e '
const key = "f112a9e8c7b64d50812394ef01234567";
const body = JSON.stringify({
  host: "frresponder112.gulehome.fr",
  key,
  keyLocation: "https://frresponder112.gulehome.fr/" + key + ".txt",
  urlList: [
    "https://frresponder112.gulehome.fr/",
    "https://frresponder112.gulehome.fr/sitemap.xml"
  ]
});
fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body
}).then(r => console.log("IndexNow (Bing/Qwant/DuckDuckGo/Ecosia/Yahoo) HTTP:", r.status)).catch(e => console.log("IndexNow skip:", e.message));
' || true
