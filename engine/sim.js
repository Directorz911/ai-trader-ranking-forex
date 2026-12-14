'use strict';
// ทดสอบกลไก engine ด้วยราคาสังเคราะห์ (random walk) — ใช้ตรวจความถูกต้องของระบบเท่านั้น ไม่ใช่ผลการแข่งขันจริง
const { Engine } = require('./core'); const { TRADERS } = require('./traders'); const { SYMBOLS, XM } = require('./config');
let seed = +(process.argv[3] || 7); const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 0.7071; };
const DAYS = +(process.argv[2] || 10), START = Date.UTC(2026, 11, 14, 0, 0, 0);
const P0 = { EURUSD: 1.0786, GBPUSD: 1.337, USDJPY: 156.5, USDCHF: 0.795, AUDUSD: 0.665, NZDUSD: 0.60, USDCAD: 1.377, EURJPY: 168.8, GBPJPY: 209.2, EURGBP: 0.8067, AUDJPY: 104.1, GOLD: 3708 };
const st = {}; for (const s in P0) st[s] = { p: P0[s], drift: 0 };
const vol = s => (s === 'GOLD' ? 0.011 : 0.006) / Math.sqrt(1440 * 6); // ต่อ 10 วินาที (ผันผวนรายวัน ~0.6%, ทอง ~1.1%)
function move(s, steps) { const x = st[s]; if (rnd() < 0.0005 * steps) x.drift = gauss() * 0.15; const v = vol(s) * Math.sqrt(steps); x.p *= 1 + v * (gauss() + x.drift * Math.sqrt(steps) * 0.05); return x.p; }
const E = new Engine(TRADERS);
// ประวัติ H1 420 วัน + M1 10 วัน (เลียนแบบขั้น bootstrap)
for (let t = START - 420 * 864e5; t < START - 10 * 864e5; t += 36e5) for (const s in P0) { const o = st[s].p; let h = o, l = o, c = o; for (let k = 0; k < 6; k++) { c = move(s, 60); h = Math.max(h, c); l = Math.min(l, c); } for (const tf of ['H1', 'H4', 'D1']) E.applyBar(s, tf, t, o, h, l, c); }
for (let t = START - 10 * 864e5; t < START; t += 6e4) for (const s in P0) { const o = st[s].p; let h = o, l = o, c = o; for (let k = 0; k < 3; k++) { c = move(s, 2); h = Math.max(h, c); l = Math.min(l, c); } for (const tf of Object.keys(E.bars[s])) E.applyBar(s, tf, t, o, h, l, c); }
if (process.env.BRAIN === 'fresh') E.s.brain = { updated: START, validHours: 1e6, regime: 'test', riskMult: 1, views: Object.fromEntries(Object.keys(P0).map((k, i) => [k, { bias: [2, -1, 1, -2, 0][i % 5], why: 'ทดสอบ' }])), avoid: [{ from: START + 36e5, to: START + 2 * 36e5, ccy: ['USD'], why: 'ทดสอบ' }] };
E.s.start = START; E.s.end = START + XM.days * 864e5;
const t0 = Date.now(); let steps = 0;
for (let t = START; t < START + DAYS * 864e5; t += 10000) { const q = {}; for (const s in P0) { const m = move(s, 1), raw = SYMBOLS[s].raw * SYMBOLS[s].pip * (0.7 + rnd() * 0.6); q[s] = { bid: m - raw / 2, ask: m + raw / 2, ts: t }; } E.step(t, q); steps++; }
const S = E.publicState();
console.log(`จำลอง ${DAYS} วัน, ${steps} ticks/คู่, ใช้เวลา ${((Date.now() - t0) / 1000).toFixed(1)}s, errors=${E.errors.length}`); E.errors.slice(0, 8).forEach(e => console.log('ERR', e));
console.log('อันดับ ชื่อ                    Equity   กำไร%   ไม้  ชนะ%   PF   MaxDD  Swap   สถานะ');
for (const t of S.traders) console.log(String(t.rank).padStart(2), t.name.padEnd(22), String(t.equity).padStart(8), String(t.growth).padStart(7), String(t.n).padStart(5), String(t.win).padStart(6), String(t.pf).padStart(5), String(t.maxDD).padStart(6), String(t.swap).padStart(7), t.status, 'open=' + t.open.length);
// ตรวจบัญชี: balance ต้องเท่ากับ 500 + ผลรวมกำไรขาดทุนของทุกไม้ที่ปิด
let bad = 0; for (const T of TRADERS) { const A = E.s.acct[T.id], sum = (E.newTrades[T.id] || []).reduce((a, x) => a + x.profit, 0); if (Math.abs(A.balance - (500 + sum)) > 0.02 && !A.bust) { bad++; console.log('BALANCE MISMATCH', T.id, A.balance, 500 + sum); } }
console.log('ตรวจยอด balance:', bad ? 'ผิด ' + bad : 'ถูกต้องทุกบัญชี');
module.exports = { E, S };
if (process.argv[4]) { const fs = require('fs'); fs.mkdirSync(process.argv[4] + '/trades', { recursive: true }); fs.writeFileSync(process.argv[4] + '/state.json', JSON.stringify(S)); for (const id in E.newTrades) fs.writeFileSync(`${process.argv[4]}/trades/${id}.json`, JSON.stringify(E.newTrades[id])); }
