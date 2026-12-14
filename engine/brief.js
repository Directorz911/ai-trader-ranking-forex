'use strict';
// สรุปสภาพตลาดและตารางคะแนนจากข้อมูลสดของการแข่งขัน ให้ "สมองวิเคราะห์" ของ Apex Ai อ่านก่อนเขียนมุมมอง
//   node engine/brief.js <data-dir>          → พิมพ์สรุป
//   node engine/brief.js --check <apex.json> → ตรวจรูปแบบไฟล์มุมมอง
const fs = require('fs'), path = require('path'), I = require('./indicators'); const { SYMBOLS } = require('./config'); const { validBrain } = require('./brain');
if (process.argv[2] === '--check') { const b = validBrain(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))); if (!b) { console.error('INVALID brain file'); process.exit(1); }
  console.log('OK', new Date(b.updated).toISOString(), b.regime, 'views:', Object.entries(b.views).map(([k, v]) => k + ' ' + v.bias).join(', '), '| avoid windows:', b.avoid.length); process.exit(0); }
const dir = process.argv[2] || 'data', rd = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), bars = rd('bars.json'), st = rd('state.json');
const V = (s, tf) => { const B = bars[s][tf], n = B.t.length - 1; return { t: B.t.slice(0, n), o: B.o.slice(0, n), h: B.h.slice(0, n), l: B.l.slice(0, n), c: B.c.slice(0, n), n }; }, last = (a, k = 1) => a[a.length - k], ar = x => x > 0 ? 'UP' : x < 0 ? 'DOWN' : 'FLAT';
console.log(`# Market brief @ ${new Date(st.updated).toISOString()} (competition day ${Math.floor((st.updated - st.start) / 864e5) + 1}/30)\n`);
console.log('symbol   price      D1trend H4trend H1trend  chg1d%  chg5d%  chg20d%  pos-in-20d-range  ATR(D1)%  RSI(H4)  XM swap L/S');
for (const s in SYMBOLS) { const D = V(s, 'D1'), H4 = V(s, 'H4'), H = V(s, 'H1'), p = st.prices[s], px = p ? p.bid : last(H.c), pc = k => ((px / last(D.c, k) - 1) * 100).toFixed(2), hi = I.hi(D.h, 20), lo = I.lo(D.l, 20);
  console.log(s.padEnd(8), String(px).padEnd(10), ar(last(D.c) - last(I.ema(D.c, 20))).padEnd(7), ar(last(I.ema(H4.c, 20)) - last(I.ema(H4.c, 60))).padEnd(7), ar(last(I.ema(H.c, 21)) - last(I.ema(H.c, 55))).padEnd(7),
    pc(1).padStart(7), pc(5).padStart(7), pc(20).padStart(8), (((px - lo) / (hi - lo) * 100).toFixed(0) + '%').padStart(12), ((I.atr(D) / px * 100).toFixed(2)).padStart(13), last(I.rsi(H4.c)).toFixed(0).padStart(8), `  ${SYMBOLS[s].swapLong}/${SYMBOLS[s].swapShort}`); }
console.log('\n# Leaderboard (rank name equity growth% trades win% open)');
for (const t of st.traders) console.log(String(t.rank).padStart(2), t.name.padEnd(22), String(t.equity).padStart(8), String(t.growth).padStart(7), String(t.n).padStart(4), String(t.win).padStart(6), t.open.map(o => `${o.side[0].toUpperCase()}${o.lots} ${o.sym} pl${o.pl}`).join(' | '));
const ap = st.traders.find(t => t.id === 'apex'); if (ap) { console.log('\n# Apex Ai recent closed trades'); for (const r of ap.recent) console.log(`${r.side} ${r.lots} ${r.sym} ${r.pips}pips $${r.profit} exit:${r.exit}`); if (ap.brain) console.log('\n# Current brain view (written ' + new Date(ap.brain.updated).toISOString() + ')\n' + JSON.stringify(ap.brain.views)); }
