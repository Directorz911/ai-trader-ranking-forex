#!/bin/bash
# รันครั้งแรกตอนเครื่องบูต (cloud-init, สิทธิ์ root): ติดตั้ง engine แล้วพิมพ์ deploy key (กุญแจสาธารณะ) ลง serial console
U=ubuntu; H=/home/$U
curl -fsSL --retry 8 --retry-delay 15 https://raw.githubusercontent.com/Directorz911/ai-trader-ranking-forex/main/oracle/setup.sh -o /tmp/setup.sh
sudo -u $U -H bash /tmp/setup.sh
systemctl start ai-engine
K=$H/.ssh/engine_deploy.pub
for T in /dev/console /dev/ttyS0; do { echo; echo "AIKEY-BEGIN"; cat $K; echo "AIKEY-HEX $(awk '{print $2}' $K | base64 -d | tail -c 32 | xxd -p -c 64)"; echo "AIKEY-SHA $(sha256sum $K | cut -c1-16)"; echo "AIKEY-END"; } > $T 2>/dev/null || true; done
