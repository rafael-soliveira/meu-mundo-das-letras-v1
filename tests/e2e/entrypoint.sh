#!/bin/sh
# Imita o que o responsável faz no tablet: baixar a CA do Caddy por HTTP e
# instalá-la como confiável. O Chromium só registra service worker (modo offline)
# em origens com certificado válido, então o teste precisa confiar na CA.
set -e

HOST="${BASE_URL#https://}"
mkdir -p "$HOME/.pki/nssdb"
[ -f "$HOME/.pki/nssdb/cert9.db" ] || certutil -d "sql:$HOME/.pki/nssdb" -N --empty-password

echo "Baixando a CA de http://$HOST/ca.crt ..."
curl -fsS "http://$HOST/ca.crt" -o /tmp/ca.crt
certutil -d "sql:$HOME/.pki/nssdb" -A -t "C,," -n mundo-das-letras-ca -i /tmp/ca.crt

exec "$@"
