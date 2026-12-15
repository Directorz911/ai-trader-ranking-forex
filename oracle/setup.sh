#!/bin/bash
# ติดตั้ง engine บนเครื่อง Ubuntu (Oracle Cloud Always Free) ให้รันเป็น service ตลอด 24 ชม.
# รันครั้งเดียวด้วยผู้ใช้ ubuntu:  bash setup.sh
set -e
REPO=Directorz911/ai-trader-ranking-forex
cd "$HOME"
if ! swapon --show | grep -q .; then sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null; fi
sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git curl ca-certificates >/dev/null
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - >/dev/null && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null; fi
[ -f "$HOME/.ssh/engine_deploy" ] || ssh-keygen -q -t ed25519 -N "" -C "oracle-engine" -f "$HOME/.ssh/engine_deploy"
ssh-keyscan -t ed25519 github.com 2>/dev/null >> "$HOME/.ssh/known_hosts"; sort -u -o "$HOME/.ssh/known_hosts" "$HOME/.ssh/known_hosts"
[ -d ai-trader-ranking-forex/.git ] || git clone -q "https://github.com/$REPO.git" ai-trader-ranking-forex
cd ai-trader-ranking-forex && git pull -q --ff-only && npm install --no-audit --no-fund --silent
if [ ! -d data/.git ]; then git clone -q --branch data --depth 1 "https://github.com/$REPO.git" data; fi
git -C data config user.name "oracle-engine"; git -C data config user.email "oracle-engine@users.noreply.github.com"
git -C data remote set-url --push origin "git@github.com:$REPO.git"
git -C data config core.sshCommand "ssh -i $HOME/.ssh/engine_deploy -o IdentitiesOnly=yes"
chmod +x oracle/run.sh
sudo tee /etc/systemd/system/ai-engine.service >/dev/null <<UNIT
[Unit]
Description=AI Trader Ranking Forex engine
After=network-online.target
Wants=network-online.target
[Service]
User=$USER
WorkingDirectory=$HOME/ai-trader-ranking-forex
ExecStart=$HOME/ai-trader-ranking-forex/oracle/run.sh
Restart=always
RestartSec=20
[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload && sudo systemctl enable -q ai-engine
echo "=== node $(node -v) | deploy key (เพิ่มใน GitHub เป็น Deploy key แบบ Allow write access) ==="
cat "$HOME/.ssh/engine_deploy.pub"
