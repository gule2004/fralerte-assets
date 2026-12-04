#!/bin/bash
# =========================================================================
# First Responder 112 France — Installation du serveur SMTP Send-Only (CT 101)
# Expéditeur officiel : webmaster.frresponder112@gulehome.fr (émission seule)
# Installe Postfix (127.0.0.1:25 uniquement, IPv4, STARTTLS) + OpenDKIM (clé 2048b)
# =========================================================================
set -e

DOMAIN="gulehome.fr"
HOSTNAME_FQDN="frresponder112.gulehome.fr"
SELECTOR="fr112"
DKIM_DIR="/etc/opendkim/keys/${DOMAIN}"

echo "=== [1/4] Installation de Postfix (Send-Only) et OpenDKIM sur CT 101 ==="
export DEBIAN_FRONTEND=noninteractive
echo "postfix postfix/main_mailer_type string 'Internet Site'" | debconf-set-selections || true
echo "postfix postfix/mailname string ${HOSTNAME_FQDN}" | debconf-set-selections || true
apt-get update -qq
apt-get install -y -qq postfix opendkim opendkim-tools ca-certificates dnsutils >/dev/null

echo "=== [2/4] Generation / Verification de la cle DKIM (${SELECTOR}._domainkey.${DOMAIN}) ==="
mkdir -p "${DKIM_DIR}"
if [ ! -f "${DKIM_DIR}/${SELECTOR}.private" ]; then
  opendkim-genkey -b 2048 -d "${DOMAIN}" -D "${DKIM_DIR}" -s "${SELECTOR}" -v
fi
chown -R opendkim:opendkim /etc/opendkim
chmod 600 "${DKIM_DIR}/${SELECTOR}.private"

cat > /etc/opendkim.conf <<EOF
Syslog                  yes
UMask                   007
Domain                  ${DOMAIN}
Selector                ${SELECTOR}
KeyFile                 ${DKIM_DIR}/${SELECTOR}.private
Socket                  inet:8891@127.0.0.1
PidFile                 /run/opendkim/opendkim.pid
OversignHeaders         From
UserID                  opendkim
KeyTable                refile:/etc/opendkim/KeyTable
SigningTable            refile:/etc/opendkim/SigningTable
ExternalIgnoreList      refile:/etc/opendkim/TrustedHosts
InternalHosts           refile:/etc/opendkim/TrustedHosts
EOF

if [ -f /etc/default/opendkim ]; then
  sed -i 's|^SOCKET=.*|SOCKET="inet:8891@127.0.0.1"|' /etc/default/opendkim || true
fi

cat > /etc/opendkim/KeyTable <<EOF
${SELECTOR}._domainkey.${DOMAIN} ${DOMAIN}:${SELECTOR}:${DKIM_DIR}/${SELECTOR}.private
EOF

cat > /etc/opendkim/SigningTable <<EOF
webmaster.frresponder112@${DOMAIN} ${SELECTOR}._domainkey.${DOMAIN}
*@${DOMAIN} ${SELECTOR}._domainkey.${DOMAIN}
EOF

cat > /etc/opendkim/TrustedHosts <<EOF
127.0.0.1
localhost
${HOSTNAME_FQDN}
*.${DOMAIN}
EOF

mkdir -p /run/opendkim
chown opendkim:opendkim /run/opendkim
systemctl enable opendkim >/dev/null 2>&1 || true
systemctl restart opendkim

echo "=== [3/4] Configuration de Postfix en mode Emission Seule (loopback-only) ==="
echo "${HOSTNAME_FQDN}" > /etc/mailname
postconf -e "myhostname = ${HOSTNAME_FQDN}"
postconf -e "mydomain = ${DOMAIN}"
postconf -e "myorigin = ${DOMAIN}"
postconf -e "inet_interfaces = loopback-only"
postconf -e "inet_protocols = ipv4"
postconf -e "mydestination = localhost"
postconf -e "mynetworks = 127.0.0.0/8"
postconf -e "smtp_tls_security_level = may"
postconf -e "smtp_tls_CAfile = /etc/ssl/certs/ca-certificates.crt"
postconf -e "smtpd_banner = \$myhostname ESMTP"
postconf -e "biff = no"
postconf -e "readme_directory = no"
postconf -e "milter_protocol = 6"
postconf -e "milter_default_action = accept"
postconf -e "smtpd_milters = inet:127.0.0.1:8891"
postconf -e "non_smtpd_milters = inet:127.0.0.1:8891"
if [ "${FR112_REWRITE_ENVELOPE:-0}" = "1" ]; then
  echo '/^([^@]+)@gulehome\.fr$/ ${1}@frresponder112.gulehome.fr' > /etc/postfix/sender_canonical
  postconf -e "sender_canonical_classes = envelope_sender"
  postconf -e "sender_canonical_maps = regexp:/etc/postfix/sender_canonical"
else
  postconf -X sender_canonical_classes sender_canonical_maps 2>/dev/null || true
fi
if [ -n "${FR112_SMTP_RELAY:-}" ]; then
  postconf -e "relayhost = ${FR112_SMTP_RELAY}"
fi

systemctl enable postfix >/dev/null 2>&1 || true
systemctl restart postfix

echo "=== [4/4] Enregistrements DNS a verifier pour ${DOMAIN} ==="
PUB_IP="$(curl -4 -s --max-time 4 https://ifconfig.me || curl -4 -s --max-time 4 https://api.ipify.org || echo 'VOTRE_IP_PUBLIQUE')"
echo ""
echo "-------------------------------------------------------------------------"
echo "1) Enregistrement SPF (Type TXT sur @ / ${DOMAIN}) :"
echo "   v=spf1 ip4:${PUB_IP} a mx ~all"
echo ""
echo "2) Enregistrement DMARC (Type TXT sur _dmarc.${DOMAIN}) :"
echo "   v=DMARC1; p=none; sp=none; adkim=r; aspf=r;"
echo ""
echo "3) Enregistrement DKIM (Type TXT sur ${SELECTOR}._domainkey.${DOMAIN}) :"
cat "${DKIM_DIR}/${SELECTOR}.txt" || true
echo "-------------------------------------------------------------------------"
echo "Serveur SMTP local actif sur 127.0.0.1:25 (Expediteur : webmaster.frresponder112@${DOMAIN})"
