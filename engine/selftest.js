'use strict';
// ตรวจสูตรโบรก: margin, P/L, swap (x3 วันพุธ), TP/SL, stop out
const { Engine } = require('./core'); const assert = require('assert');
const T = [{ id: 't', name: 't', tf: 'XX', symbols: [], run() {} }]; const E = new Engine(T); const A = E.s.acct.t; A.id = 't';
let t = Date.UTC(2026, 11, 15, 12, 0, 0); // อังคาร 12:00 UTC
const tick = (px, dt = 10000) => { t += dt; const q = {}; for (const s in px) q[s] = { bid: px[s], ask: px[s], ts: t }; E.step(t, q); };
E.s.start = t; E.s.end = t + 30 * 864e5;
tick({ EURUSD: 1.08, USDJPY: 156, GOLD: 3700 });
const p = E.s.px.EURUSD; assert.strictEqual(+(p.ask - p.bid).toFixed(5), 0.00017, 'spread EURUSD 1.7 pips');
E.now = t; const pos = E.open(A, 'EURUSD', 'buy', 0.1, { sl: 1.07, tp: 1.09 }); E.reval(A);
assert.ok(Math.abs(A.margin - 0.1 * 100000 * 1.08 / 1000) < 0.01, 'margin 1:1000 = $10.80'); assert.ok(Math.abs(A.equity - (500 - 1.7)) < 0.02, 'เปิดไม้ติดลบเท่า spread $1.70');
const g = E.open(A, 'GOLD', 'sell', 0.01, {}); const j = E.open(A, 'USDJPY', 'buy', 0.1, {});
t = Date.UTC(2026, 11, 15, 21, 59, 0); tick({ EURUSD: 1.08, USDJPY: 156, GOLD: 3700 }); tick({ EURUSD: 1.08, USDJPY: 156 }, 120000); // ข้าม 22:00 UTC คืนวันอังคาร = x1
assert.strictEqual(pos.swap, -0.8, 'swap long EURUSD 0.1 lot = -0.80'); assert.strictEqual(g.swap, 0.18, 'swap short GOLD 0.01 lot = +0.18'); assert.ok(Math.abs(j.swap - 0.211 * 0.01 * 100000 * 0.1 / 156) < 0.01, 'swap USDJPY แปลงจาก JPY');
t = Date.UTC(2026, 11, 16, 21, 59, 0); tick({ EURUSD: 1.08, USDJPY: 156 }); tick({ EURUSD: 1.08, USDJPY: 156 }, 120000); // คืนวันพุธ = x3
assert.strictEqual(pos.swap, -3.21, 'swap x3 วันพุธ (-0.80 + -2.41)');
t = Date.UTC(2026, 11, 17, 10, 0, 0); tick({ EURUSD: 1.0905, USDJPY: 156, GOLD: 3700 });
const tr = A.hist.find(x => x.ticket === pos.ticket); assert.ok(tr && tr.exit === 'TP' && tr.close === 1.09, 'TP ปิดที่ราคา TP'); assert.strictEqual(tr.profit, +(((1.09 - pos.open) * 10000) + pos.swap).toFixed(2), 'กำไร TP รวม swap');
E.close(A, g, null, 'x'); E.close(A, j, null, 'x'); E.reval(A); const bal = A.balance;
const big = E.open(A, 'EURUSD', 'buy', 4, {}); assert.ok(big, 'เปิด 4 lot ได้ด้วย leverage 1:1000'); assert.strictEqual(E.open(A, 'EURUSD', 'buy', 50, {}), null, 'margin ไม่พอต้องถูกปฏิเสธ');
tick({ EURUSD: 1.0905 - 0.0002 }); assert.ok(A.pos.length === 1, 'ยังไม่ stop out'); tick({ EURUSD: 1.0905 - 0.0013 });
assert.ok(A.pos.length === 0 && A.st.so === 1, 'Stop Out เมื่อ margin level ≤ 20%'); assert.ok(A.balance < bal && A.balance >= 0);
console.log('selftest ผ่านทุกข้อ | balance หลัง stop out =', A.balance);
