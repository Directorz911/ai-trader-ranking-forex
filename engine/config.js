'use strict';
// ───────────────────────── สเปกโบรก (อ้างอิง XM Global – บัญชี MT5 Standard) ─────────────────────────
// Leverage สูงสุด 1:1000, Margin Call 50%, Stop Out 20%, 1 lot = 100,000 หน่วย (ทองคำ 100 oz), ไม่มีค่าคอมมิชชัน
// Leverage ลดอัตโนมัติตาม Equity: ≤$20,000 = 1:1000, ≤$100,000 = 1:200, มากกว่านั้น = 1:100
exports.XM = {
  name: 'XM Global · MT5 Standard (Demo จำลอง)', deposit: 500, currency: 'USD',
  marginCall: 50, stopOut: 20, serverOffsetH: 2, // เวลา server XM = GMT+2 (ฤดูหนาว)
  minLot: 0.01, lotStep: 0.01, maxLot: 50, days: 30,
  levTiers: [[20000, 1000], [100000, 200], [Infinity, 100]],
};
// spread = ค่าเฉลี่ยบัญชี Standard (pip) ; swap = ค่า Swap Long/Short ของ XM Group (หน่วย pip ต่อ 1 lot ต่อคืน, ทองคำหน่วย point)
// ที่มา swap: myfxbook.com/forex-broker-swaps/xm-group (ดึงเมื่อ 14 ธ.ค. 2026) ; x3 คืนวันพุธ
const fx = (base, quote, spread, swapLong, swapShort, raw) => ({
  feed: base + '/' + quote, duka: (base + quote).toLowerCase(), base, quote,
  digits: quote === 'JPY' ? 3 : 5, pip: quote === 'JPY' ? 0.01 : 0.0001, contract: 100000,
  spread, minSpread: +(spread * 0.8).toFixed(1), swapLong, swapShort, swapPt: quote === 'JPY' ? 0.01 : 0.0001, raw,
});
exports.SYMBOLS = {
  EURUSD: fx('EUR', 'USD', 1.7, -0.804, 0.183, 0.2),
  GBPUSD: fx('GBP', 'USD', 2.1, -0.464, -0.283, 0.4),
  USDJPY: fx('USD', 'JPY', 1.6, 0.211, -2.959, 0.3),
  USDCHF: fx('USD', 'CHF', 1.9, 0.555, -1.551, 0.5),
  AUDUSD: fx('AUD', 'USD', 1.8, -0.046, -0.375, 0.3),
  NZDUSD: fx('NZD', 'USD', 2.3, -0.378, -0.028, 0.5),
  USDCAD: fx('USD', 'CAD', 2.3, 0.236, -1.064, 0.5),
  EURJPY: fx('EUR', 'JPY', 2.3, -0.387, -2.242, 0.6),   // spread คู่ cross เป็นค่าประมาณ
  GBPJPY: fx('GBP', 'JPY', 3.5, 0.309, -4.051, 1.0),
  EURGBP: fx('EUR', 'GBP', 2.0, -0.557, 0.071, 0.5),
  AUDJPY: fx('AUD', 'JPY', 3.0, 0.464, -1.659, 0.7),
  GOLD: { feed: 'XAU/USD', duka: 'xauusd', base: 'XAU', quote: 'USD', digits: 2, pip: 0.1, contract: 100,
    spread: 3.5, minSpread: 2.8, swapLong: -74.84, swapShort: 17.79, swapPt: 0.01, raw: 3 },
};
