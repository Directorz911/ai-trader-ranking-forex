#!/bin/bash
# ตัวเริ่ม engine ของ service: อัปเดตโค้ดล่าสุดก่อนทุกครั้ง แล้วรันเป็นตัวหลัก (ลำดับความสำคัญสูงกว่า GitHub)
cd "$(dirname "$0")/.."
git pull -q --ff-only || true
npm install --no-audit --no-fund --silent || true
export DATA_DIR="$PWD/data" PUSH=1 ENGINE_ID=oracle ENGINE_PRIO=2 RUN_MINUTES=1440 GITHUB_REPOSITORY=Directorz911/ai-trader-ranking-forex
exec node engine/run.js
