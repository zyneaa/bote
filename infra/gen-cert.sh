#!/usr/bin/env sh
# Creates a local CA + a leaf cert (SAN = LAN IP) once, into /certs.
# Phones that trust rootCA.crt will treat the leaf as valid → camera works.
set -e

CERT_DIR=/certs
IP="${LAN_IP:-}"
[ -z "$IP" ] && IP="$(hostname -i | awk '{print $1}')"

if [ -f "$CERT_DIR/cert.pem" ] && [ -f "$CERT_DIR/rootCA.crt" ]; then
  echo "certs already exist"
  exit 0
fi

mkdir -p "$CERT_DIR"

# 1) Root CA
openssl req -x509 -newkey rsa:2048 -nodes -days 3650 \
  -keyout "$CERT_DIR/rootCA.key" -out "$CERT_DIR/rootCA.crt" \
  -subj "/CN=Voting Local CA/O=Voting Dev" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign"

# 2) Leaf cert signed by the CA, with the LAN IP in the SAN
openssl req -newkey rsa:2048 -nodes \
  -keyout "$CERT_DIR/key.pem" -out "$CERT_DIR/leaf.csr" \
  -subj "/CN=${IP}"

cat > "$CERT_DIR/ext.cnf" <<EOF
subjectAltName=IP:${IP},IP:127.0.0.1,DNS:localhost
basicConstraints=CA:FALSE
keyUsage=digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
EOF

openssl x509 -req -in "$CERT_DIR/leaf.csr" -CA "$CERT_DIR/rootCA.crt" -CAkey "$CERT_DIR/rootCA.key" \
  -CAcreateserial -out "$CERT_DIR/cert.pem" -days 825 \
  -extfile "$CERT_DIR/ext.cnf"

echo "generated CA + leaf for IP=${IP}"
