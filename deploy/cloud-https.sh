set -euo pipefail
ip='__PUBLIC_IP__'
test "$(id -u)" = 0
command -v apt-get >/dev/null
curl -fsS --max-time 4 http://127.0.0.1:42880/health | grep -q night-chess
apt-get update -qq
apt-get install -y nginx python3-venv ca-certificates
python3 -c 'import sys; assert sys.version_info >= (3,10), "HTTPS 配置需要 Python 3.10+，请使用 Ubuntu 22.04+ 或 Debian 12+"'
python3 -m venv /opt/night-chess/certbot
/opt/night-chess/certbot/bin/pip install --upgrade 'certbot>=5.4,<6'
mkdir -p /var/lib/night-chess-acme
conf=/etc/nginx/conf.d/night-chess.conf
if [ -f "$conf" ]; then cp "$conf" "$conf.previous";fi
cat >"$conf" <<NGINX
server {
 listen 80;
 server_name $ip;
 location /.well-known/acme-challenge/ { root /var/lib/night-chess-acme; }
 location / { proxy_pass http://127.0.0.1:42880; proxy_http_version 1.1; proxy_set_header Upgrade \$http_upgrade; proxy_set_header Connection "upgrade"; proxy_set_header Host \$host; proxy_read_timeout 120s; }
}
NGINX
nginx -t
systemctl enable --now nginx
systemctl reload nginx
name="night-chess-${ip//./-}"
if ! /opt/night-chess/certbot/bin/certbot certonly --non-interactive --agree-tos --register-unsafely-without-email --preferred-profile shortlived --webroot -w /var/lib/night-chess-acme --ip-address "$ip" --cert-name "$name"; then
 if [ -f "$conf.previous" ]; then cp "$conf.previous" "$conf"; nginx -t && systemctl reload nginx; fi
 echo '证书申请失败，请确认云防火墙放行 80，且公网 IP 正确。';exit 1
fi
cat >>"$conf" <<NGINX
server {
 listen 443 ssl;
 server_name $ip;
 ssl_certificate /etc/letsencrypt/live/$name/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/$name/privkey.pem;
 ssl_protocols TLSv1.2 TLSv1.3;
 location / { proxy_pass http://127.0.0.1:42880; proxy_http_version 1.1; proxy_set_header Upgrade \$http_upgrade; proxy_set_header Connection "upgrade"; proxy_set_header Host \$host; proxy_set_header X-Forwarded-Proto https; proxy_read_timeout 120s; }
}
NGINX
nginx -t
systemctl reload nginx
cat >/etc/systemd/system/night-chess-cert-renew.service <<'UNIT'
[Unit]
Description=Renew Night Chess IP certificate
[Service]
Type=oneshot
ExecStart=/opt/night-chess/certbot/bin/certbot renew --quiet --deploy-hook "systemctl reload nginx"
UNIT
cat >/etc/systemd/system/night-chess-cert-renew.timer <<'UNIT'
[Unit]
Description=Night Chess certificate renewal schedule
[Timer]
OnCalendar=*-*-* 00,06,12,18:00:00
RandomizedDelaySec=30m
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now night-chess-cert-renew.timer
curl --fail --silent --show-error --max-time 5 --resolve "$ip:443:127.0.0.1" "https://$ip/health"
