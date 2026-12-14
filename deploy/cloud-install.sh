set -euo pipefail
command -v apt-get >/dev/null
if ! command -v curl >/dev/null; then apt-get update -qq;apt-get install -y ca-certificates curl;fi
cd /opt/night-chess/releases/__RELEASE__
tar -xzf release.tar.gz
rm release.tar.gz
id nightchess >/dev/null 2>&1 || useradd --system --home /opt/night-chess --shell /usr/sbin/nologin nightchess
if ! command -v node >/dev/null || ! runuser -u nightchess -- "$(command -v node)" -e 'process.exit(0)' 2>/dev/null || [ "$(node -p 'Number(process.versions.node.split(".")[0])')" -lt 22 ]; then
  command -v apt-get >/dev/null
  apt-get update -qq
  apt-get install -y ca-certificates curl xz-utils
  case "$(uname -m)" in x86_64) arch=x64;; aarch64) arch=arm64;; *) echo '不支持的服务器架构'; exit 1;; esac
  curl -fsS https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt -o sums.txt
  filename=$(awk -v arch="$arch" '$2 ~ ("linux-" arch "[.]tar[.]xz$") {print $2;exit}' sums.txt)
  test -n "$filename"
  curl -fsS "https://nodejs.org/dist/latest-v22.x/$filename" -o "$filename"
  grep "  $filename$" sums.txt | sha256sum -c -
  tar -xJf "$filename" --strip-components=1 -C /usr/local
  rm "$filename" sums.txt
fi
hash -r
node_bin=$(command -v node)
if ! runuser -u nightchess -- "$node_bin" -e 'process.exit(0)' 2>/dev/null; then node_bin=/usr/local/bin/node;fi
export PATH="$(dirname "$node_bin"):$PATH"
npm ci --omit=dev --ignore-scripts
# Check imports as the service user before changing the active version.
id nightchess >/dev/null 2>&1 || useradd --system --home /opt/night-chess --shell /usr/sbin/nologin nightchess
chown -R nightchess:nightchess /opt/night-chess
runuser -u nightchess -- "$node_bin" --input-type=module -e 'await import("./server/index.js"); console.log("启动依赖检查通过")'
previous=$(readlink /opt/night-chess/current || true)
ln -sfn /opt/night-chess/releases/__RELEASE__ /opt/night-chess/current
cat >/etc/systemd/system/night-chess.service <<'UNIT'
[Unit]
Description=Night Chess
After=network.target
[Service]
Type=simple
User=nightchess
WorkingDirectory=/opt/night-chess/current
Environment=PORT=42880
Environment=DATA_DIR=/opt/night-chess/data
ExecStart=/usr/local/bin/node server/index.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
# Respect distributions where a compatible Node is already installed elsewhere.
sed -i "s|ExecStart=/usr/local/bin/node|ExecStart=$node_bin|" /etc/systemd/system/night-chess.service
systemctl daemon-reload
systemctl enable night-chess
systemctl restart night-chess
healthy=0
for attempt in $(seq 1 20); do
  if curl -fsS --max-time 2 http://127.0.0.1:42880/health 2>/dev/null | grep -q 'night-chess'; then healthy=1;break;fi
  sleep 1
done
if [ "$healthy" != 1 ]; then
  echo '服务未能启动，以下为本次启动日志：'
  journalctl -u night-chess -n 30 --no-pager -o cat || true
  if [ -n "$previous" ]; then ln -sfn "$previous" /opt/night-chess/current;systemctl restart night-chess;fi
  echo '健康检查失败，已尝试恢复上一版本';exit 1
fi
echo '夜棋服务已就绪。请在云服务器安全组允许 TCP 42880。'
