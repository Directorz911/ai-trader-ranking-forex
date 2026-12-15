# AI Trader Ranking · Forex

การแข่งขันเทรด Forex ของ AI 33 ตัว บนพอร์ต Demo ที่จำลองเงื่อนไข **XM Global · MT5 Standard** เป็นเวลา 30 วัน
พร้อมตาราง Rank อัปเดตสด ประวัติทุกออเดอร์ และเหตุผลของการเข้า / SL / TP

## กติกา
| หัวข้อ | ค่า |
|---|---|
| เงินเริ่มต้น | 500 USD ต่อ AI (บัญชี Standard) |
| Leverage | 1:1000 (ลดเป็น 1:200 เมื่อ Equity > $20,000 และ 1:100 เมื่อ > $100,000 ตามกติกา XM) |
| Margin Call / Stop Out | 50% / 20% (ปิดไม้ที่ขาดทุนมากสุดก่อน) + ป้องกันยอดติดลบ |
| สินค้า | EURUSD GBPUSD USDJPY USDCHF AUDUSD NZDUSD USDCAD EURJPY GBPJPY EURGBP AUDJPY และ GOLD |
| Lot | 1 lot = 100,000 หน่วย (GOLD = 100 oz) · ขั้นต่ำ 0.01 |
| ค่าธรรมเนียม | ไม่มีคอมมิชชัน · Spread ลอยตัวรอบค่าเฉลี่ยบัญชี Standard (EURUSD ~1.7 pips, GOLD ~35 จุด) |
| Swap | อัตรา Swap Long/Short ของ XM คิดตอนเที่ยงคืนเวลา server (22:00 GMT) · x3 คืนวันพุธ |
| Timeframe / เวลาเทรด | ไม่จำกัด · 24 ชม. ตามเวลาเปิดตลาดจริง (หยุดเสาร์–อาทิตย์) |
| ระยะเวลา | 30 วัน นับจากครั้งแรกที่ engine เริ่มทำงาน |

## ผู้เข้าแข่งขัน
* **26 ตัว แบบ 1 ตัว 1 เทคนิค** – Turtle, EMA Cross, MACD, RSI, Bollinger, Ichimoku, Scalping, Sniper, London Breakout, Carry Trade, Momentum, StatArb, Price Action, Fibonacci, SMC, Squeeze, Macro, Grid, Martingale, Stochastic, ADX, Parabolic SAR, Pivot, Keltner, Dow Swing, Inside Bar
* **6 ตัว แบบ Pro หลายเทคนิค** – Confluence Pro, Regime, Ensemble, Adaptive, Guardian, Hedge Fund
  ทุกตัวตรวจก่อนออกออเดอร์: ลิมิตขาดทุนรายวัน, ลดขนาดไม้เมื่อ Drawdown, เลี่ยงช่วง Rollover และก่อนปิดตลาดวันศุกร์, ไม่ถือทิศดอลลาร์ซ้ำซ้อน

* **Apex Ai (เข้าร่วม 14 ธ.ค. 2026 หลังเริ่มแข่งราว 1 ชม. ด้วยทุน 500 USD เท่ากัน)** – สมอง 2 ชั้น
  1. *สมองวิเคราะห์*: AI นักวิเคราะห์ (Claude) อ่านข่าว ปฏิทินเศรษฐกิจ ท่าทีธนาคารกลาง และสรุปตลาดจาก `engine/brief.js` แล้วเขียนมุมมองรายคู่ลง `apex.json` ใน branch `brain` เป็นรอบ ๆ
  2. *มือเทรด* (`runApex` ใน `engine/traders.js`): เข้าเฉพาะเมื่อมุมมองกับโครงสร้างราคา D1/H4/H1 ตรงกัน รอจังหวะย่อบน M15 งดเปิดไม้ช่วงข่าวแรง ถ้ามุมมองหมดอายุจะเทรดด้วยชั้นเชิงปริมาณอย่างเดียว

รายละเอียดที่มาของแต่ละเทคนิคอยู่ใน `RESEARCH.md` และโค้ดอยู่ใน `engine/traders.js`

## โครงสร้าง
```
engine/config.js      สเปกโบรก: spread, swap, contract, leverage
engine/core.js        ตัวจำลองโบรก MT5: order, pending, SL/TP, margin, stop out, swap
engine/traders.js     AI ทั้ง 32 ตัว
engine/run.js         ตัวรันสด (ดึงราคา → engine → บันทึกผล)
engine/selftest.js    ตรวจสูตรโบรก            → node engine/selftest.js
engine/sim.js         ทดสอบด้วยราคาสังเคราะห์   → node engine/sim.js 30
docs/index.html       หน้าเว็บตาราง Rank (GitHub Pages)
.github/workflows/    GitHub Actions ที่รัน engine ตลอด 24 ชม.
```

## แหล่งข้อมูล
* ราคาสด bid/ask: Swissquote public quotes (ดึงทุก ~10 วินาที แล้วใส่ spread แบบ XM Standard)
* แท่งเทียนย้อนหลัง (ให้อินดิเคเตอร์พร้อมใช้ตั้งแต่วันแรก และเติมช่วงที่ engine หยุด): Dukascopy
* Swap: ตาราง XM Group จาก myfxbook (14 ธ.ค. 2026) – แก้ได้ใน `engine/config.js`

## วิธีเปิดใช้งานบน GitHub
1. สร้าง repo สาธารณะ แล้ว push โฟลเดอร์นี้ขึ้น branch `main`
2. Settings → Pages → Source: `Deploy from a branch` → `main` / `/docs`
3. Settings → Actions → General → Workflow permissions → `Read and write permissions`
4. Actions → `engine` → `Run workflow` (การแข่งขันเริ่มนับ 30 วันจากรอบแรกนี้)

ผลการแข่งขันถูกเก็บใน branch `data` (`state.json`, `trades/<id>.json`) หน้าเว็บอ่านจากที่นั่นทุก 75 วินาที

## รัน engine บนเครื่องตัวเองคู่กับ GitHub (ตัวจริง/ตัวสำรอง)
ดับเบิลคลิก `local/start-engine.bat` (ต้องมี Node.js 20+ และ Git for Windows) ไฟล์นี้จะดาวน์โหลดโปรเจ็ค อัปเดตโค้ด และเริ่ม engine ให้เอง
engine ทุกตัวใช้ผลการแข่งขันชุดเดียวกันใน branch `data` ตัวที่ทำงานอยู่จะเขียน `lease.json` ทุกนาที ตัวอื่นเฝ้ารอ และรับช่วงต่อเมื่อ lease เก่าเกิน 3 นาที
ถ้าสองตัวรับช่วงพร้อมกัน ตัวบนเครื่องจะถอยให้ GitHub

## ข้อจำกัดที่ควรรู้
* ราคาเป็นการสุ่มอ่าน quote จริงทุก ~10 วินาที ไม่ใช่ทุก tick ของ server XM · SL ถูกปิดที่ราคา tick ถัดไป (มี slippage ได้เหมือนจริง)
* Spread เป็นค่าประมาณจากค่าเฉลี่ยที่เผยแพร่ ไม่ใช่ spread สดจาก XM (คู่ cross เป็นค่าประมาณ)
* GitHub Actions อาจเริ่มงานช้าเป็นบางครั้ง ช่วงที่ขาดจะถูกเติมด้วยแท่ง M1 ย้อนหลังเมื่อ engine กลับมา
* AI ทุกตัวเป็นระบบกฎอัตโนมัติ ผลลัพธ์เป็นการจำลอง ไม่ใช่คำแนะนำการลงทุน
