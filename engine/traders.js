'use strict';
// AI เทรดเดอร์: 26 ตัวแบบ "1 ตัว 1 เทคนิค" + 6 ตัวแบบ Pro (หลายเทคนิค + บริหารความเสี่ยงเหมือนเทรดเดอร์มืออาชีพ)
const I = require('./indicators'); const { SYMBOLS } = require('./config');
const MAJ = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD'], ALL = Object.keys(SYMBOLS);
const last = (a, k = 1) => a[a.length - k], n1 = x => x.toFixed(1), n2 = x => x.toFixed(2);
const pips = (c, s, d) => n1(Math.abs(d) / c.pip(s)) + ' pips';
const mk = (c, s, side, sl, tp, o) => Object.assign({ side, sl, tp }, o);
const up = side => side === 'buy' ? 1 : -1;

// ════════════════ สัญญาณของแต่ละเทคนิค (คืน null = ไม่เข้า) ════════════════
const SIG = {
  turtle(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; const N = I.atr(B, 20), cl = last(B.c), hi = I.hi(B.h, 55, B.n - 1), lo = I.lo(B.l, 55, B.n - 1);
    if (cl > hi) return { side: 'buy', sl: cl - 2 * N, tp: 0, reason: `ราคาปิด H1 ${c.f(s, cl)} ทะลุ High 55 แท่ง (${c.f(s, hi)}) → Breakout ขาขึ้นตามกฎ Turtle`, slWhy: `SL = 2N (2×ATR20 = ${pips(c, s, 2 * N)}) ตามกฎ Turtle เสี่ยง 1% ต่อไม้`, tpWhy: 'ไม่ตั้ง TP ปล่อยกำไรวิ่งตามเทรนด์ ออกเมื่อปิดหลุด Low 20 แท่ง' };
    if (cl < lo) return { side: 'sell', sl: cl + 2 * N, tp: 0, reason: `ราคาปิด H1 ${c.f(s, cl)} หลุด Low 55 แท่ง (${c.f(s, lo)}) → Breakout ขาลงตามกฎ Turtle`, slWhy: `SL = 2N (2×ATR20 = ${pips(c, s, 2 * N)}) ตามกฎ Turtle เสี่ยง 1% ต่อไม้`, tpWhy: 'ไม่ตั้ง TP ปล่อยกำไรวิ่งตามเทรนด์ ออกเมื่อปิดเหนือ High 20 แท่ง' }; },
  emacross(c, s) { const B = c.b(s, 'H1'); if (B.n < 120) return; const a = I.ema(B.c, 21), b = I.ema(B.c, 55), A = I.atr(B), cl = last(B.c);
    const u = last(a) > last(b) && last(a, 2) <= last(b, 2), d = last(a) < last(b) && last(a, 2) >= last(b, 2); if (!u && !d) return;
    return { side: u ? 'buy' : 'sell', sl: cl - up(u ? 'buy' : 'sell') * 2.5 * A, tp: 0, trail: 3 * A, reason: `EMA21 ตัด${u ? 'ขึ้นเหนือ' : 'ลงใต้'} EMA55 บน H1 (${c.f(s, last(a))} / ${c.f(s, last(b))}) → เทรนด์เปลี่ยนเป็น${u ? 'ขาขึ้น' : 'ขาลง'}`, slWhy: `SL 2.5×ATR (${pips(c, s, 2.5 * A)}) พ้นระยะแกว่งปกติ`, tpWhy: 'ไม่ตั้ง TP ใช้ Trailing 3×ATR และออกเมื่อ EMA ตัดกลับ' }; },
  macd(c, s) { const B = c.b(s, 'H1'); if (B.n < 80) return; const m = I.macd(B.c), A = I.atr(B), cl = last(B.c);
    const u = last(m.line) > last(m.sig) && last(m.line, 2) <= last(m.sig, 2) && last(m.line) < 0, d = last(m.line) < last(m.sig) && last(m.line, 2) >= last(m.sig, 2) && last(m.line) > 0; if (!u && !d) return;
    const k = u ? 1 : -1; return { side: u ? 'buy' : 'sell', sl: cl - k * 1.5 * A, tp: cl + k * 3 * A, reason: `MACD ตัด${u ? 'ขึ้น' : 'ลง'}เส้น Signal ${u ? 'ใต้' : 'เหนือ'}เส้นศูนย์ บน H1 → โมเมนตัมกลับตัว${u ? 'ขึ้น' : 'ลง'}`, slWhy: `SL 1.5×ATR (${pips(c, s, 1.5 * A)})`, tpWhy: `TP 2 เท่าของ SL (RR 1:2 = ${pips(c, s, 3 * A)})` }; },
  rsi(c, s) { const B = c.b(s, 'M15'); if (B.n < 60) return; const r = I.rsi(B.c), A = I.atr(B), cl = last(B.c);
    const u = last(r, 2) < 30 && last(r) >= 30, d = last(r, 2) > 70 && last(r) <= 70; if (!u && !d) return; const k = u ? 1 : -1;
    return { side: u ? 'buy' : 'sell', sl: cl - k * 1.5 * A, tp: cl + k * 2.25 * A, reason: `RSI(14) M15 ${u ? `ดีดกลับขึ้นจากโซน Oversold (${n1(last(r, 2))}→${n1(last(r))})` : `หักลงจากโซน Overbought (${n1(last(r, 2))}→${n1(last(r))})`}`, slWhy: `SL 1.5×ATR (${pips(c, s, 1.5 * A)}) เผื่อราคาทำจุดต่ำ/สูงใหม่`, tpWhy: 'TP 1.5 เท่าของ SL คาดราคากลับเข้าค่าเฉลี่ย' }; },
  boll(c, s) { const B = c.b(s, 'M15'); if (B.n < 60) return; const b = I.boll(B.c), p = I.boll(B.c, 20, 2, B.n - 1), A = I.atr(B), cl = last(B.c), pc = last(B.c, 2);
    const u = pc < p.l && cl > b.l, d = pc > p.u && cl < b.u; if (!u && !d) return; const k = u ? 1 : -1, sl = cl - k * 1.2 * A; if ((b.m - cl) * k < 0.8 * 1.2 * A) return;
    return { side: u ? 'buy' : 'sell', sl, tp: b.m, reason: `ราคาปิดนอก Bollinger Band ${u ? 'ล่าง' : 'บน'} แล้วกลับเข้ากรอบ (M15) → คาดกลับสู่ค่าเฉลี่ย`, slWhy: `SL 1.2×ATR (${pips(c, s, 1.2 * A)}) เลยจุดที่ราคาเพิ่งทำไว้`, tpWhy: `TP ที่เส้นกลาง SMA20 = ${c.f(s, b.m)}` }; },
  ichimoku(c, s) { const B = c.b(s, 'H1'); if (B.n < 90) return; const x = I.ichi(B), p = I.ichi(B, B.n - 1), A = I.atr(B), cl = last(B.c), top = Math.max(x.a, x.b), bot = Math.min(x.a, x.b);
    const u = x.tk > x.kj && p.tk <= p.kj && cl > top, d = x.tk < x.kj && p.tk >= p.kj && cl < bot; if (!u && !d) return; const k = u ? 1 : -1;
    const sl = u ? Math.min(x.kj - 0.3 * A, cl - 1.2 * A) : Math.max(x.kj + 0.3 * A, cl + 1.2 * A);
    return { side: u ? 'buy' : 'sell', sl, tp: cl + k * Math.abs(cl - sl) * 2.5, reason: `Tenkan ตัด${u ? 'ขึ้น' : 'ลง'} Kijun และราคาอยู่${u ? 'เหนือ' : 'ใต้'}เมฆ Kumo (H1) → สัญญาณ TK Cross แบบแข็งแรง`, slWhy: `SL หลังเส้น Kijun (${c.f(s, x.kj)})`, tpWhy: 'TP 2.5 เท่าของระยะ SL' }; },
  scalp(c, s) { if (c.utcMin < 420 || c.utcMin > 960) return; const B = c.b(s, 'M5'); if (B.n < 60) return; const e8 = I.ema(B.c, 8), e21 = I.ema(B.c, 21), r = I.rsi(B.c, 7), A = I.atr(B), cl = last(B.c), op = last(B.o), sp = c.px(s).ask - c.px(s).bid;
    const u = last(e8) > last(e21) && last(e21) > last(e21, 4) && last(B.l) <= last(e8) && cl > last(e8) && cl > op && last(r) > 50;
    const d = last(e8) < last(e21) && last(e21) < last(e21, 4) && last(B.h) >= last(e8) && cl < last(e8) && cl < op && last(r) < 50; if (!u && !d) return;
    const k = u ? 1 : -1, dist = Math.max(A, 3 * sp); return { side: u ? 'buy' : 'sell', sl: cl - k * dist, tp: cl + k * 1.5 * dist, reason: `M5 เทรนด์${u ? 'ขึ้น' : 'ลง'} (EMA8${u ? '>' : '<'}EMA21) ราคาย่อแตะ EMA8 แล้วปิด${u ? 'บวก' : 'ลบ'} RSI7=${n1(last(r))} ช่วง London/NY`, slWhy: `SL ${pips(c, s, dist)} (1×ATR M5 หรืออย่างน้อย 3 เท่าของ spread)`, tpWhy: 'TP 1.5 เท่าของ SL เก็บสั้น ปิดเองถ้าถือเกิน 60 นาที' }; },
  sniper(c, s) { const H = c.b(s, 'H1'), B = c.b(s, 'M15'); if (H.n < 60 || B.n < 60) return; if (c.mem['d' + s] === c.day) return; const e50 = I.ema(H.c, 50), e20 = last(I.ema(B.c, 20)), A = I.atr(B);
    const o = last(B.o), h = last(B.h), l = last(B.l), cl = last(B.c), rng = h - l, body = Math.abs(cl - o); if (rng < 0.8 * A) return;
    const u = last(H.c) > last(e50) && last(e50) > last(e50, 6) && Math.min(o, cl) - l >= Math.max(2 * body, 0.6 * rng) && l <= e20 && cl > e20;
    const d = last(H.c) < last(e50) && last(e50) < last(e50, 6) && h - Math.max(o, cl) >= Math.max(2 * body, 0.6 * rng) && h >= e20 && cl < e20; if (!u && !d) return;
    c.mem['d' + s] = c.day; const sl = u ? l - 0.2 * A : h + 0.2 * A, k = u ? 1 : -1;
    return { side: u ? 'buy' : 'sell', sl, tp: cl + k * Math.abs(cl - sl) * 3, reason: `รอจังหวะเดียว: เทรนด์ H1 ${u ? 'ขึ้น' : 'ลง'} (EMA50) + Pin Bar ปฏิเสธราคาที่ EMA20 บน M15`, slWhy: `SL หลังไส้เทียน Pin Bar (${c.f(s, sl)})`, tpWhy: 'TP 3 เท่าของ SL (RR 1:3) ยิงวันละ 1 ไม้ต่อคู่' }; },
  london(c, s) { if (c.utcMin < 420 || c.utcMin > 600 || c.mem['d' + s] === c.day) return; const B = c.b(s, 'M15'); if (B.n < 60) return; const d0 = c.day * 864e5; let hi = -Infinity, lo = Infinity, k = 0;
    for (let i = B.n - 1; i >= 0 && B.t[i] >= d0; i--) if (B.t[i] < d0 + 7 * 36e5) { hi = Math.max(hi, B.h[i]); lo = Math.min(lo, B.l[i]); k++; }
    if (k < 16) return; const cl = last(B.c), ht = hi - lo, A = I.atr(c.b(s, 'H1')); if (ht > 3 * A || ht <= 0) return; const u = cl > hi, d = cl < lo; if (!u && !d) return; c.mem['d' + s] = c.day;
    return { side: u ? 'buy' : 'sell', sl: (hi + lo) / 2, tp: cl + (u ? 1 : -1) * ht, reason: `เปิดตลาด London ราคาปิด M15 ${u ? 'ทะลุ High' : 'หลุด Low'} ของกรอบ Asian Session (${c.f(s, lo)}–${c.f(s, hi)})`, slWhy: `SL กึ่งกลางกรอบ Asian (${c.f(s, (hi + lo) / 2)}) ถ้ากลับเข้ากรอบถือว่า Breakout หลอก`, tpWhy: `TP เท่าความสูงกรอบ (${pips(c, s, ht)}) ปิดทั้งหมดก่อน 16:00 UTC` }; },
  carry(c, s) { const S = c.S(s), side = S.swapLong > 0.15 ? 'buy' : S.swapShort > 0.15 ? 'sell' : null; if (!side) return; const B = c.b(s, 'H4'); if (B.n < 60) return; const e = last(I.ema(B.c, 50)), cl = last(B.c), A = I.atr(B), k = up(side);
    if ((cl - e) * k <= 0) return; return { side, sl: cl - k * 4 * A, tp: 0, reason: `Carry Trade: ${side === 'buy' ? 'Long' : 'Short'} ${s} ได้รับ Swap +${side === 'buy' ? S.swapLong : S.swapShort} ต่อคืน และเทรนด์ H4 หนุนทิศเดียวกัน (ราคา${k > 0 ? 'เหนือ' : 'ใต้'} EMA50)`, slWhy: `SL กว้าง 4×ATR H4 (${pips(c, s, 4 * A)}) เพราะถือยาวเก็บดอกเบี้ย`, tpWhy: 'ไม่ตั้ง TP ถือเก็บ Swap จนกว่าเทรนด์ H4 จะกลับทิศ' }; },
  momentum(c, s) { const B = c.b(s, 'H4'); if (B.n < 60) return; const A = I.atr(B), cl = last(B.c), m = (cl - last(B.c, 31)) / (A * Math.sqrt(30)), m5 = cl - last(B.c, 6); if (Math.abs(m) < 1 || m * m5 <= 0) return; const k = m > 0 ? 1 : -1;
    return { side: k > 0 ? 'buy' : 'sell', sl: cl - k * 3 * A, tp: 0, trail: 3 * A, reason: `Time-Series Momentum: ผลตอบแทน 30 แท่ง H4 = ${n2(m)}σ ${k > 0 ? 'บวก' : 'ลบ'}ชัดเจน และ 5 แท่งล่าสุดไปทางเดียวกัน`, slWhy: `SL 3×ATR H4 (${pips(c, s, 3 * A)})`, tpWhy: 'ไม่ตั้ง TP ใช้ Trailing 3×ATR ออกเมื่อโมเมนตัม 10 แท่งกลับทิศ' }; },
  priceaction(c, s) { const B = c.b(s, 'H1'); if (B.n < 40) return; const A = I.atr(B), o = last(B.o), cl = last(B.c), po = last(B.o, 2), pc = last(B.c, 2);
    const u = pc < po && cl > o && cl > po && o <= pc && Math.min(last(B.l), last(B.l, 2)) <= I.lo(B.l, 20), d = pc > po && cl < o && cl < po && o >= pc && Math.max(last(B.h), last(B.h, 2)) >= I.hi(B.h, 20); if (!u && !d) return;
    const sl = u ? Math.min(last(B.l), last(B.l, 2)) - 0.2 * A : Math.max(last(B.h), last(B.h, 2)) + 0.2 * A, k = u ? 1 : -1; if (Math.abs(cl - sl) > 3 * A) return;
    return { side: u ? 'buy' : 'sell', sl, tp: cl + k * Math.abs(cl - sl) * 2, reason: `แท่ง ${u ? 'Bullish' : 'Bearish'} Engulfing บน H1 ที่จุด${u ? 'ต่ำ' : 'สูง'}สุดรอบ 20 แท่ง → แรง${u ? 'ซื้อ' : 'ขาย'}กลืนแรงฝั่งตรงข้าม`, slWhy: `SL หลังไส้เทียนของแท่งกลับตัว (${c.f(s, sl)})`, tpWhy: 'TP 2 เท่าของ SL (RR 1:2)' }; },
  fib(c, s) { const B = c.b(s, 'H1'); if (B.n < 70) return; const A = I.atr(B), n = B.n; let iH = n - 60, iL = n - 60; for (let i = n - 60; i < n; i++) { if (B.h[i] > B.h[iH]) iH = i; if (B.l[i] < B.l[iL]) iL = i; }
    const H = B.h[iH], L = B.l[iL], leg = H - L, cl = last(B.c), key = B.t[iH] + B.t[iL]; if (leg < 4 * A || c.mem['k' + s] === key) return;
    const u = iL < iH && iH >= n - 25 && last(B.l) <= H - 0.5 * leg && cl >= H - 0.618 * leg && cl > last(B.o), d = iH < iL && iL >= n - 25 && last(B.h) >= L + 0.5 * leg && cl <= L + 0.618 * leg && cl < last(B.o); if (!u && !d) return; c.mem['k' + s] = key;
    return { side: u ? 'buy' : 'sell', sl: u ? H - 0.786 * leg - 0.2 * A : L + 0.786 * leg + 0.2 * A, tp: u ? H : L, reason: `ราคาย่อเข้าโซน Fibonacci 50–61.8% ของคลื่น ${c.f(s, L)}→${c.f(s, H)} แล้วเกิดแท่งกลับตัว (H1)`, slWhy: 'SL เลยระดับ 78.6% ถ้าหลุดถือว่าโครงสร้างคลื่นเสีย', tpWhy: `TP ที่จุด${u ? 'สูง' : 'ต่ำ'}สุดเดิมของคลื่น (${c.f(s, u ? H : L)})` }; },
  smc(c, s) { if (c.utcMin < 420 || c.utcMin > 1020) return; const B = c.b(s, 'M15'), D = c.b(s, 'D1'); if (B.n < 40 || D.n < 2) return; const pdh = last(D.h), pdl = last(D.l), A = I.atr(B), h = last(B.h), l = last(B.l), cl = last(B.c), o = last(B.o);
    const d = h > pdh && cl < pdh && cl < o && c.mem['h' + s] !== c.day, u = l < pdl && cl > pdl && cl > o && c.mem['l' + s] !== c.day; if (!u && !d) return; c.mem[(u ? 'l' : 'h') + s] = c.day;
    const sl = u ? l - 0.2 * A : h + 0.2 * A, k = u ? 1 : -1; return { side: u ? 'buy' : 'sell', sl, tp: cl + k * Math.abs(cl - sl) * 2.5, reason: `Liquidity Sweep: ราคากวาด Stop ${u ? 'ใต้ Low' : 'เหนือ High'} ของวันก่อน (${c.f(s, u ? pdl : pdh)}) แล้วปิดกลับเข้ากรอบ (M15) → Smart Money กลับทิศ`, slWhy: `SL หลังไส้เทียนที่กวาดสภาพคล่อง (${c.f(s, sl)})`, tpWhy: 'TP 2.5 เท่าของ SL มุ่งหาสภาพคล่องฝั่งตรงข้าม' }; },
  squeeze(c, s) { const B = c.b(s, 'H1'); if (B.n < 130) return; const bw = []; for (let e = B.n - 100; e < B.n; e++) { const x = I.boll(B.c, 20, 2, e); bw.push((x.u - x.l) / x.m); }
    const sorted = bw.slice().sort((a, b) => a - b), th = sorted[20], b = I.boll(B.c), cl = last(B.c); if (last(bw) > th) return; const u = cl > b.u, d = cl < b.l; if (!u && !d) return; const k = u ? 1 : -1;
    return { side: u ? 'buy' : 'sell', sl: b.m, tp: cl + k * Math.abs(cl - b.m) * 2, reason: `Bollinger Squeeze: ความกว้างแบนด์บีบตัวต่ำสุดกลุ่ม 20% ของ 100 แท่ง แล้วราคาปิด${u ? 'ทะลุแบนด์บน' : 'หลุดแบนด์ล่าง'} (H1) → ความผันผวนกำลังระเบิด`, slWhy: `SL ที่เส้นกลางแบนด์ (${c.f(s, b.m)})`, tpWhy: 'TP 2 เท่าของ SL' }; },
  stoch(c, s) { const B = c.b(s, 'M15'); if (B.n < 60) return; const x = I.stoch(B), A = I.atr(B), cl = last(B.c), K = last(x.K), D = last(x.D), pK = last(x.K, 2), pD = last(x.D, 2);
    const u = K > D && pK <= pD && pK < 20, d = K < D && pK >= pD && pK > 80; if (!u && !d) return; const k = u ? 1 : -1;
    return { side: u ? 'buy' : 'sell', sl: cl - k * 1.5 * A, tp: cl + k * 2.25 * A, reason: `Stochastic %K ตัด${u ? 'ขึ้น' : 'ลง'} %D ในโซน ${u ? 'Oversold (<20)' : 'Overbought (>80)'} บน M15 (K=${n1(K)})`, slWhy: `SL 1.5×ATR (${pips(c, s, 1.5 * A)})`, tpWhy: 'TP 1.5 เท่าของ SL' }; },
  adx(c, s) { const B = c.b(s, 'H1'); if (B.n < 80) return; const x = I.adx(B), A = I.atr(B), cl = last(B.c), a = last(x.adx); if (a < 25 || a <= last(x.adx, 3)) return;
    const u = last(x.pdi) > last(x.mdi) && last(x.pdi, 2) <= last(x.mdi, 2), d = last(x.pdi) < last(x.mdi) && last(x.pdi, 2) >= last(x.mdi, 2); if (!u && !d) return; const k = u ? 1 : -1;
    return { side: u ? 'buy' : 'sell', sl: cl - k * 2 * A, tp: cl + k * 6 * A, reason: `ADX=${n1(a)} (>25 และกำลังเพิ่ม) พร้อม ${u ? '+DI ตัดขึ้นเหนือ −DI' : '−DI ตัดขึ้นเหนือ +DI'} บน H1 → เทรนด์${u ? 'ขาขึ้น' : 'ขาลง'}มีกำลัง`, slWhy: `SL 2×ATR (${pips(c, s, 2 * A)})`, tpWhy: 'TP 3 เท่าของ SL และออกก่อนถ้า ADX ต่ำกว่า 20' }; },
  sar(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; const x = I.psar(B), cl = last(B.c), u = last(x.up) && !last(x.up, 2), d = !last(x.up) && last(x.up, 2); if (!u && !d) return;
    return { side: u ? 'buy' : 'sell', sl: last(x.sar), tp: 0, reason: `Parabolic SAR พลิกมาอยู่${u ? 'ใต้' : 'เหนือ'}ราคา (H1) → เริ่มรอบเทรนด์${u ? 'ขึ้น' : 'ลง'}ใหม่`, slWhy: `SL ที่จุด SAR (${c.f(s, last(x.sar))}) และเลื่อนตาม SAR ทุกแท่ง`, tpWhy: 'ไม่ตั้ง TP ออกเมื่อ SAR พลิกกลับ' }; },
  pivot(c, s) { const B = c.b(s, 'M15'), D = c.b(s, 'D1'); if (B.n < 20 || D.n < 2) return; const H = last(D.h), L = last(D.l), C = last(D.c), P = (H + L + C) / 3, R1 = 2 * P - L, S1 = 2 * P - H, cl = last(B.c), o = last(B.o);
    const u = last(B.l) <= S1 && cl > S1 && cl > o && c.mem['s' + s] !== c.day, d = last(B.h) >= R1 && cl < R1 && cl < o && c.mem['r' + s] !== c.day; if (!u && !d) return;
    const sl = u ? S1 - 0.5 * (P - S1) : R1 + 0.5 * (R1 - P); if (Math.abs(P - cl) < 0.8 * Math.abs(cl - sl)) return; c.mem[(u ? 's' : 'r') + s] = c.day;
    return { side: u ? 'buy' : 'sell', sl, tp: P, reason: `ราคาแตะ ${u ? 'แนวรับ S1' : 'แนวต้าน R1'} ของ Daily Pivot (${c.f(s, u ? S1 : R1)}) แล้วเด้งกลับ (M15)`, slWhy: `SL เลย ${u ? 'S1' : 'R1'} ไปครึ่งระยะถึง Pivot (${c.f(s, sl)})`, tpWhy: `TP ที่ Pivot Point กลางวัน = ${c.f(s, P)}` }; },
  keltner(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; const e = I.ema(B.c, 20), a = I.atrArr(B, 20), cl = last(B.c), pc = last(B.c, 2), A = last(a);
    const u = cl > last(e) + 2 * A && pc <= last(e, 2) + 2 * last(a, 2), d = cl < last(e) - 2 * A && pc >= last(e, 2) - 2 * last(a, 2); if (!u && !d) return;
    return { side: u ? 'buy' : 'sell', sl: last(e), tp: 0, trail: 2.5 * A, reason: `ราคาปิด${u ? 'ทะลุขอบบน' : 'หลุดขอบล่าง'} Keltner Channel (EMA20 ± 2×ATR) บน H1 → Breakout ตามความผันผวน`, slWhy: `SL ที่เส้นกลาง EMA20 (${c.f(s, last(e))})`, tpWhy: 'ไม่ตั้ง TP ใช้ Trailing 2.5×ATR ออกเมื่อปิดกลับข้ามเส้นกลาง' }; },
  swing(c, s) { const B = c.b(s, 'H1'); if (B.n < 130) return; const sw = I.swings(B, 3), Hs = sw.filter(x => x.type === 'H'), Ls = sw.filter(x => x.type === 'L'); if (Hs.length < 2 || Ls.length < 2) return;
    const h1 = last(Hs, 2), h2 = last(Hs), l1 = last(Ls, 2), l2 = last(Ls), cl = last(B.c), pc = last(B.c, 2), A = I.atr(B);
    const u = l2.p > l1.p && h2.p > h1.p && cl > h2.p && pc <= h2.p, d = h2.p < h1.p && l2.p < l1.p && cl < l2.p && pc >= l2.p; if (!u && !d) return;
    const sl = u ? l2.p - 0.1 * A : h2.p + 0.1 * A; if (Math.abs(cl - sl) > 4 * A || (cl - sl) * (u ? 1 : -1) <= 0) return;
    return { side: u ? 'buy' : 'sell', sl, tp: cl + (u ? 1 : -1) * Math.abs(cl - sl) * 2, reason: `Dow Theory: โครงสร้าง ${u ? 'Higher High / Higher Low' : 'Lower High / Lower Low'} และราคาปิด${u ? 'ทะลุ Swing High' : 'หลุด Swing Low'} ล่าสุด (${c.f(s, u ? h2.p : l2.p)})`, slWhy: `SL หลัง Swing ${u ? 'Low' : 'High'} ล่าสุด (${c.f(s, sl)}) ถ้าหลุดโครงสร้างเทรนด์เสีย`, tpWhy: 'TP 2 เท่าของ SL' }; },
};
// การดูแลไม้ที่เปิดอยู่ (ออกตามสัญญาณ)
const MAN = {
  turtle(c, s) { const B = c.b(s, 'H1'); if (B.n < 25) return; const cl = last(B.c); for (const p of c.pos(s)) { if (p.side === 'buy' && cl < I.lo(B.l, 20, B.n - 1)) c.close(p, 'ราคาปิดหลุด Low 20 แท่ง (Turtle Exit)'); else if (p.side === 'sell' && cl > I.hi(B.h, 20, B.n - 1)) c.close(p, 'ราคาปิดเหนือ High 20 แท่ง (Turtle Exit)'); } },
  emacross(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; const k = last(I.ema(B.c, 21)) > last(I.ema(B.c, 55)) ? 1 : -1; for (const p of c.pos(s)) if (up(p.side) !== k) c.close(p, 'EMA21 ตัดกลับ EMA55'); },
  scalp(c, s) { for (const p of c.pos(s)) if (c.now - p.ot > 36e5) c.close(p, 'ถือเกิน 60 นาที ปิดตามกฎ Scalping'); },
  london(c, s) { if (c.utcMin >= 960) for (const p of c.pos(s)) c.close(p, 'ครบเวลา 16:00 UTC ปิดไม้ London Breakout'); },
  carry(c, s) { const B = c.b(s, 'H4'); if (B.n < 60) return; const e = last(I.ema(B.c, 50)), cl = last(B.c); for (const p of c.pos(s)) if ((cl - e) * up(p.side) < 0) c.close(p, 'เทรนด์ H4 กลับทิศ (ราคาข้าม EMA50) เลิกถือ Carry'); },
  momentum(c, s) { const B = c.b(s, 'H4'); if (B.n < 12) return; const m = last(B.c) - last(B.c, 11); for (const p of c.pos(s)) if (m * up(p.side) < 0) c.close(p, 'โมเมนตัม 10 แท่ง H4 กลับทิศ'); },
  adx(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; if (last(I.adx(B).adx) < 20) for (const p of c.pos(s)) c.close(p, 'ADX ต่ำกว่า 20 เทรนด์หมดแรง'); },
  sar(c, s) { const B = c.b(s, 'H1'); if (B.n < 60) return; const x = I.psar(B), u = last(x.up), v = +last(x.sar).toFixed(c.S(s).digits);
    for (const p of c.pos(s)) { if ((p.side === 'buy') !== u) c.close(p, 'Parabolic SAR พลิกกลับ'); else if (p.side === 'buy' ? v > p.sl && v < c.px(s).bid : v < p.sl && v > c.px(s).ask) p.sl = v; } },
  keltner(c, s) { const B = c.b(s, 'H1'); if (B.n < 30) return; const e = last(I.ema(B.c, 20)), cl = last(B.c); for (const p of c.pos(s)) if ((cl - e) * up(p.side) < 0) c.close(p, 'ราคาปิดกลับข้ามเส้นกลาง Keltner'); },
};
function runSignal(c, syms) { const T = c.T; for (const s of syms) { if (MAN[T.sig]) MAN[T.sig](c, s); if (c.pos(s).length >= (T.maxPerSym || 1) || c.all().length >= (T.maxPos || 4)) continue; const g = SIG[T.sig](c, s); if (g) c.enter(s, g); } }

// ════════════════ เทคนิคที่ต้องเขียนเฉพาะ ════════════════
function runStatArb(c, syms) {
  for (const [a, b] of [['EURUSD', 'GBPUSD'], ['AUDUSD', 'NZDUSD']]) { if (!syms.includes(a)) continue; const A = c.b(a, 'H1'), B = c.b(b, 'H1'); if (A.n < 130 || B.n < 130) continue;
    const sp = []; for (let i = 120; i >= 1; i--) sp.push(Math.log(last(A.c, i)) - Math.log(last(B.c, i))); const m = I.sma(sp, 100), sd = I.std(sp, 100), z = sd ? (last(sp) - m) / sd : 0, tag = 'sa:' + a + b, P = c.all().filter(p => p.tag === tag);
    if (P.length) { const held = c.now - P[0].ot; const why = Math.abs(z) < 0.4 ? `Z-score กลับสู่ค่าเฉลี่ย (${n2(z)}) ปิดทำกำไรทั้งคู่` : Math.abs(z) > 3.6 ? `Z-score ถ่างเกิน 3.6 (${n2(z)}) ความสัมพันธ์เสีย ตัดขาดทุน` : held > 5 * 864e5 ? 'ถือเกิน 5 วัน ปิดตามกฎ' : null; if (why) P.forEach(p => c.close(p, why)); continue; }
    if (Math.abs(z) < 2 || Math.abs(z) > 3.2 || !c.fresh(a) || !c.fresh(b)) continue; const k = z > 0 ? -1 : 1, aa = I.atr(A), ab = I.atr(B);
    const o = side => ({ tag, tp: 0, reason: `Statistical Arbitrage: ส่วนต่าง ${a}/${b} เบี่ยงจากค่าเฉลี่ย 100 แท่ง Z=${n2(z)} → ${k > 0 ? 'ซื้อ' : 'ขาย'} ${a} คู่กับ${k > 0 ? 'ขาย' : 'ซื้อ'} ${b} รอส่วนต่างหุบ`, slWhy: 'SL กันภัย 4×ATR ต่อขา (ออกจริงเมื่อ |Z|>3.6)', tpWhy: 'ไม่ตั้ง TP ปิดทั้งคู่เมื่อ |Z|<0.4' });
    const pa = c.px(a), pb = c.px(b), sa = k > 0 ? 'buy' : 'sell', sb = k > 0 ? 'sell' : 'buy';
    const la = c.lots(a, 0.8, 3 * aa), lb = c.lots(b, 0.8, 3 * ab); if (!la || !lb) continue;
    const p1 = c.open(a, sa, la, Object.assign(o(), { sl: (k > 0 ? pa.ask - 4 * aa : pa.bid + 4 * aa) })); if (!p1) continue;
    const p2 = c.open(b, sb, lb, Object.assign(o(), { sl: (k > 0 ? pb.bid + 4 * ab : pb.ask - 4 * ab) })); if (!p2) c.close(p1, 'เปิดขาที่สองไม่สำเร็จ'); }
}
function usdTrend(c) { const n = 90, ser = []; for (const s of MAJ) if (c.b(s, 'H4').n < n + 1) return null;
  for (let i = n; i >= 1; i--) { let v = 0; for (const s of MAJ) v += (c.S(s).base === 'USD' ? 1 : -1) * Math.log(last(c.b(s, 'H4').c, i)); ser.push(v / MAJ.length); }
  const e20 = last(I.ema(ser, 20)), e60 = last(I.ema(ser, 60)); return last(ser) > e20 && e20 > e60 ? 1 : last(ser) < e20 && e20 < e60 ? -1 : 0; }
function runMacro(c, syms) {
  const t = usdTrend(c); if (t == null) return; const dirOf = s => (c.S(s).base === 'USD' ? 1 : -1) * t;
  for (const p of c.all().slice()) if (t === 0 || up(p.side) !== dirOf(p.sym)) c.close(p, 'ภาพใหญ่ของดอลลาร์เปลี่ยนทิศ ปิดสถานะ Macro');
  if (t === 0) return;
  for (const s of syms) { const B = c.b(s, 'H4'), A = I.atr(B), k = dirOf(s), P = c.pos(s), px = c.px(s); if (!c.fresh(s)) continue;
    if (P.length && P.length < 3) { const lastP = last(P), gain = ((k > 0 ? px.bid : px.ask) - lastP.open) * k; if (gain >= 1.5 * A) { const sl = (k > 0 ? px.ask : px.bid) - k * 2 * A;
        const np = c.enter(s, { side: lastP.side, sl, tp: 0, lots: P[0].lots, reason: `Pyramiding ไม้ที่ ${P.length + 1}: กำไรวิ่งแล้ว ${pips(c, s, gain)} และเทรนด์ดอลลาร์${t > 0 ? 'แข็ง' : 'อ่อน'}ยังอยู่ → เพิ่มน้ำหนักเมื่อถูกทาง`, slWhy: 'เลื่อน SL ทุกไม้มาที่ 2×ATR จากราคาปัจจุบัน ล็อกกำไรไม้แรก', tpWhy: 'ไม่ตั้ง TP ถือจนภาพใหญ่เปลี่ยน' }); if (np) P.forEach(p => { if ((sl - p.sl) * k > 0) p.sl = np.sl; }); } continue; }
    if (P.length || c.all().length >= 4) continue; const e20 = last(I.ema(B.c, 20)), e60 = last(I.ema(B.c, 60)), cl = last(B.c); if ((e20 - e60) * k <= 0 || (cl - e20) * k <= 0 || Math.abs(e20 - e60) < 0.5 * A) continue;
    c.enter(s, { side: k > 0 ? 'buy' : 'sell', sl: cl - k * 2.5 * A, tp: 0, reason: `Global Macro: ดัชนีดอลลาร์ (ตะกร้า 7 คู่หลัก H4) เป็นเทรนด์${t > 0 ? 'แข็งค่า' : 'อ่อนค่า'} และ ${s} เรียงตัวทางเดียวกัน (EMA20/60) → เดิมพันตามภาพใหญ่`, slWhy: `SL 2.5×ATR H4 (${pips(c, s, 2.5 * A)})`, tpWhy: 'ไม่ตั้ง TP เพิ่มไม้เมื่อถูกทาง (สูงสุด 3 ไม้) ถือจนภาพใหญ่เปลี่ยน' }); }
}
function runGrid(c, syms) {
  const m = c.mem; for (const s of syms) { const px = c.px(s); if (!c.fresh(s)) continue; const P = c.pos(s), g = m[s] = m[s] || {};
    if (g.pause && c.now < g.pause) continue; const fl = P.reduce((a, p) => a + (p.pl || 0), 0);
    if (P.length && fl < -0.08 * c.acct.equity) { P.forEach(p => c.close(p, 'ขาดทุนรวมของ Grid เกิน 8% ของพอร์ต ตัดทั้งตะกร้าและพัก 12 ชม.')); g.pause = c.now + 12 * 36e5; g.anchor = 0; continue; }
    if (!g.anchor) { if (P.length) continue; const H = c.b(s, 'H1'); if (H.n < 30) continue; g.step = 0.6 * I.atr(H); g.anchor = px.bid; }
    const k = Math.round((px.bid - g.anchor) / g.step); if (!k) continue; if (Math.abs(k) > 5) { if (!P.length) g.anchor = 0; continue; }
    const tag = 'g' + k; if (P.some(p => p.tag === tag)) continue; const side = k < 0 ? 'buy' : 'sell', e = side === 'buy' ? px.ask : px.bid;
    c.open(s, side, 0.01, { tag, sl: 0, tp: e + (side === 'buy' ? 1 : -1) * g.step, reason: `Grid ระดับ ${k}: ราคา${k < 0 ? 'ต่ำ' : 'สูง'}กว่าจุดตั้งต้น ${Math.abs(k)} ช่อง (ช่องละ ${pips(c, s, g.step)}) → ${side === 'buy' ? 'ซื้อ' : 'ขาย'}สวนเพื่อเก็บการแกว่งกลับ`, slWhy: 'ไม่ตั้ง SL รายไม้ ใช้ตัดทั้งตะกร้าเมื่อขาดทุนรวมเกิน 8% ของพอร์ต', tpWhy: `TP 1 ช่อง Grid (${pips(c, s, g.step)})` }); }
}
function runMartingale(c, syms) {
  const s = 'EURUSD', m = c.mem; if (!syms.includes(s) || c.pos(s).length || !c.fresh(s)) return; const B = c.b(s, 'M15'); if (B.n < 5) return;
  const lt = last(c.acct.hist.filter(t => t.tag === 'mg')); if (lt && m.seen !== lt.ticket) { m.seen = lt.ticket; m.step = lt.profit < 0 ? Math.min((m.step || 0) + 1, 6) : 0; }
  const step = m.step || 0, lots = +(0.01 * 2 ** step).toFixed(2), side = last(B.c) >= last(B.o) ? 'buy' : 'sell', px = c.px(s), e = side === 'buy' ? px.ask : px.bid, k = up(side), d = 15 * c.pip(s);
  c.open(s, side, lots, { tag: 'mg', sl: e - k * d, tp: e + k * d, reason: step ? `Martingale ขั้นที่ ${step + 1}: ไม้ก่อนขาดทุน → เพิ่มขนาดเป็น 2 เท่า (${lots} lot) เพื่อเอาทุนคืนในไม้เดียว` : `Martingale เริ่มรอบใหม่ 0.01 lot ตามทิศแท่ง M15 ล่าสุด (${side === 'buy' ? 'เขียว' : 'แดง'})`, slWhy: 'SL 15 pips คงที่', tpWhy: 'TP 15 pips คงที่ (แพ้เบิ้ล ชนะกลับไปเริ่ม 0.01)' });
}
function runInsideBar(c, syms) {
  for (const s of syms) { const B = c.b(s, 'H4'); if (B.n < 30 || c.pos(s).length || c.orders(s).length || !c.fresh(s)) continue; const h = last(B.h), l = last(B.l), ph = last(B.h, 2), pl = last(B.l, 2), A = I.atr(B), rng = ph - pl;
    if (!(h < ph && l > pl) || rng < 0.8 * A || rng > 3 * A) continue; const px = c.px(s), sp = px.ask - px.bid, pp = c.pip(s), lots = c.lots(s, 1, rng + sp), oco = 'ib' + s + last(B.t), exp = c.now + 12 * 36e5;
    const txt = 'Inside Bar บน H4: แท่งล่าสุดอยู่ในกรอบแท่งแม่ทั้งแท่ง → ตลาดพักตัว วาง Pending 2 ฝั่ง (OCO) รอเลือกทาง';
    c.pend(s, 'buystop', ph + sp + pp, lots, { oco, exp, sl: pl - pp, tp: ph + 1.5 * rng, reason: txt + ' [Buy Stop เหนือ High แท่งแม่]', slWhy: 'SL ใต้ Low ของแท่งแม่', tpWhy: 'TP 1.5 เท่าของความสูงแท่งแม่' });
    c.pend(s, 'sellstop', pl - pp, lots, { oco, exp, sl: ph + sp + pp, tp: pl - 1.5 * rng, reason: txt + ' [Sell Stop ใต้ Low แท่งแม่]', slWhy: 'SL เหนือ High ของแท่งแม่', tpWhy: 'TP 1.5 เท่าของความสูงแท่งแม่' }); }
}

// ════════════════ Pro: หลายเทคนิค + บริหารความเสี่ยง ════════════════
function usdExposure(c) { let n = 0; for (const p of c.all()) { const S = c.S(p.sym); if (S.base === 'USD') n += up(p.side); else if (S.quote === 'USD' && S.base !== 'XAU') n -= up(p.side); } return n; }
function guard(c, s, side) { // ตรวจก่อนออกออเดอร์ทุกครั้ง
  const T = c.T, m = c.mem, A = c.acct, sd = Math.floor((c.now + 72e5) / 864e5); if (m.gd !== sd) { m.gd = sd; m.gEq = A.equity; m.gLoss = 0; }
  if (A.equity < m.gEq * (1 - (T.dayLoss || 3) / 100)) return null;                         // หยุดเมื่อขาดทุนถึงลิมิตรายวัน
  if (c.utcMin >= 1300 && c.utcMin <= 1390) return null;                                    // เลี่ยงช่วง Rollover (spread ถ่าง)
  if (c.dow === 5 && c.utcMin >= 1140) return null;                                         // ไม่เปิดไม้ใหม่ก่อนปิดตลาดวันศุกร์
  const S = c.S(s), e = S.base === 'USD' ? up(side) : S.quote === 'USD' && S.base !== 'XAU' ? -up(side) : 0; if (e && Math.abs(usdExposure(c) + e) > 2) return null; // กันถือทิศดอลลาร์ซ้ำซ้อน
  const dd = A.peak > 0 ? (A.peak - A.equity) / A.peak * 100 : 0; return { mult: dd > 20 ? 0.25 : dd > 10 ? 0.5 : 1, dd };
}
const riskNote = (c, g, r) => ` | ความเสี่ยง ${n2(r * g.mult)}% ของพอร์ต${g.mult < 1 ? ` (ลดลงเพราะ Drawdown ${n1(g.dd)}%)` : ''}`;
function proEnter(c, s, sig, r) { const g = guard(c, s, sig.side); if (!g) return null; sig.risk = r * g.mult; sig.reason += riskNote(c, g, r); return c.enter(s, sig); }

function runConfluence(c, syms) {
  for (const s of syms) { if (c.pos(s).length || c.all().length >= 4) continue; const B = c.b(s, 'H1'), B4 = c.b(s, 'H4'), BD = c.b(s, 'D1'); if (B.n < 80 || B4.n < 55 || BD.n < 22) continue;
    const e21 = I.ema(B.c, 21), e55 = I.ema(B.c, 55), A = I.atr(B), cl = last(B.c), x = I.adx(B), m = I.macd(B.c), r = last(I.rsi(B.c)), sp = c.px(s).ask - c.px(s).bid;
    for (const k of [1, -1]) { const ch = [
        [(last(BD.c) - last(I.ema(BD.c, 20))) * k > 0, 'เทรนด์ D1'], [(last(B4.c) - last(I.ema(B4.c, 50))) * k > 0, 'เทรนด์ H4'], [(last(e21) - last(e55)) * k > 0, 'EMA21/55 H1'],
        [last(x.adx) > 20, `ADX ${n1(last(x.adx))}`], [last(m.hist) * k > 0 && (last(m.hist) - last(m.hist, 2)) * k > 0, 'MACD เร่งตัว'], [k > 0 ? r > 45 && r < 68 : r < 55 && r > 32, `RSI ${n1(r)} ไม่สุดโต่ง`],
        [Math.abs(cl - last(e21)) <= A, 'ราคาย่อใกล้ EMA21'], [(cl - last(B.o)) * k > 0, 'แท่งยืนยัน'], [sp <= 0.12 * A, 'ต้นทุน spread ต่ำ']];
      const ok = ch.filter(z => z[0]); if (ok.length < 7 || !ch[0][0] || !ch[1][0]) continue;
      proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', sl: cl - k * 1.8 * A, tp: cl + k * 4.5 * A, be: 1.8 * A, reason: `Confluence ${ok.length}/9 ข้อ ฝั่ง${k > 0 ? 'ซื้อ' : 'ขาย'}: ` + ch.map(z => (z[0] ? '✓' : '✗') + z[1]).join(' · '), slWhy: `SL 1.8×ATR H1 (${pips(c, s, 1.8 * A)}) และเลื่อนมาที่ทุนเมื่อกำไรถึง 1R`, tpWhy: 'TP 2.5 เท่าของ SL (RR 1:2.5)' }, 1); break; } }
}
function runRegime(c, syms) {
  for (const s of syms) { const B = c.b(s, 'H1'); if (B.n < 80) continue; const a = last(I.adx(B).adx), A = I.atr(B), cl = last(B.c), r = I.rsi(B.c), e21 = I.ema(B.c, 21), e55 = I.ema(B.c, 55), b = I.boll(B.c);
    for (const p of c.pos(s)) if (p.tag === 'range' && a > 28) c.close(p, `ตลาดเปลี่ยนจาก Sideway เป็น Trend (ADX ${n1(a)}) ปิดไม้ Mean Reversion`);
    if (c.pos(s).length || c.all().length >= 4) continue;
    if (a > 25) { const k = last(e21) > last(e55) ? 1 : -1, dip = k > 0 ? Math.min(last(r, 2), last(r, 3), last(r, 4)) < 45 : Math.max(last(r, 2), last(r, 3), last(r, 4)) > 55; if (!dip || (cl - last(e21)) * k <= 0 || (cl - last(B.o)) * k <= 0) continue;
      proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', tag: 'trend', sl: cl - k * 1.5 * A, tp: 0, trail: 2 * A, reason: `สภาวะตลาด = TREND (ADX ${n1(a)}) → ใช้ชุดเทคนิคตามเทรนด์: EMA21${k > 0 ? '>' : '<'}EMA55 + RSI ย่อพักแล้วราคากลับยืน${k > 0 ? 'เหนือ' : 'ใต้'} EMA21`, slWhy: `SL 1.5×ATR (${pips(c, s, 1.5 * A)})`, tpWhy: 'ไม่ตั้ง TP ใช้ Trailing 2×ATR ให้กำไรวิ่ง' }, 1);
    } else if (a < 18) { const u = cl < b.l && last(r) < 30, d = cl > b.u && last(r) > 70; if (!u && !d) continue; const k = u ? 1 : -1; if ((b.m - cl) * k < 1.2 * A) continue;
      proEnter(c, s, { side: u ? 'buy' : 'sell', tag: 'range', sl: cl - k * 1.5 * A, tp: b.m, reason: `สภาวะตลาด = SIDEWAY (ADX ${n1(a)}) → ใช้ชุดเทคนิคกลับสู่ค่าเฉลี่ย: ราคาปิดนอก Bollinger + RSI ${n1(last(r))}`, slWhy: `SL 1.5×ATR (${pips(c, s, 1.5 * A)})`, tpWhy: `TP เส้นกลาง Bollinger ${c.f(s, b.m)}` }, 0.8); } }
}
const POOL = ['turtle', 'macd', 'rsi', 'boll', 'ichimoku', 'stoch', 'adx', 'sar', 'keltner', 'squeeze', 'priceaction', 'swing'];
const NAME = { turtle: 'Turtle', macd: 'MACD', rsi: 'RSI', boll: 'Bollinger', ichimoku: 'Ichimoku', stoch: 'Stochastic', adx: 'ADX', sar: 'Parabolic SAR', keltner: 'Keltner', squeeze: 'Squeeze', priceaction: 'Price Action', swing: 'Dow Swing' };
function sub(c) { const m = {}; return Object.assign({}, c, { mem: m }); } // เรียกสัญญาณเทคนิคอื่นโดยไม่แตะ memory ของตัวเอง
function runEnsemble(c, syms) {
  const V = c.mem.v = c.mem.v || {}; for (const s of syms) { const v = V[s] = V[s] || {}; for (const t of POOL) { const g = SIG[t](sub(c), s); if (g) v[t] = [g.side, c.now]; }
    for (const t in v) if (c.now - v[t][1] > 6 * 36e5) delete v[t]; if (c.pos(s).length || c.all().length >= 4) continue;
    const bu = Object.keys(v).filter(t => v[t][0] === 'buy'), se = Object.keys(v).filter(t => v[t][0] === 'sell'), net = bu.length - se.length; if (Math.abs(net) < 3) continue;
    const H = c.b(s, 'H1'); if (H.n < 30) continue; const A = I.atr(H), k = net > 0 ? 1 : -1, px = c.px(s), e = k > 0 ? px.ask : px.bid, agree = (k > 0 ? bu : se).map(t => NAME[t]).join(', ');
    if (proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', sl: e - k * 2 * A, tp: e + k * 4 * A, be: 2 * A, reason: `โหวตจาก ${POOL.length} เทคนิค: ${k > 0 ? 'ซื้อ' : 'ขาย'} ${(k > 0 ? bu : se).length} เสียง (${agree}) ต่อ ${(k > 0 ? se : bu).length} เสียง ภายใน 6 ชม. → เข้าตามเสียงข้างมาก`, slWhy: `SL 2×ATR H1 (${pips(c, s, 2 * A)}) เลื่อนมาที่ทุนเมื่อถึง 1R`, tpWhy: 'TP 2 เท่าของ SL' }, 1)) V[s] = {}; }
}
function runAdaptive(c, syms) { // เรียนรู้จากผลงาน "เสมือน" ของทุกเทคนิค แล้วเลือกใช้เฉพาะเทคนิคที่กำลังเข้ากับตลาด
  const M = c.mem, V = M.virt = M.virt || {}, R = M.R = M.R || {}; for (const t of POOL) { V[t] = V[t] || []; R[t] = R[t] || []; }
  for (const s of syms) { const B = c.b(s, 'M15'); if (B.n < 5) continue; const h = last(B.h), l = last(B.l), cl = last(B.c);
    for (const t of POOL) { V[t] = V[t].filter(v => { if (v.s !== s) return true; const k = up(v.side); let r = null;
        if (k > 0 ? l <= v.sl : h >= v.sl) r = -1; else if (k > 0 ? h >= v.tp : l <= v.tp) r = v.rr; else if (c.now - v.t > 48 * 36e5) r = (cl - v.e) * k / v.d;
        if (r == null) return true; R[t].push(+r.toFixed(2)); if (R[t].length > 20) R[t].shift(); return false; }); }
    const score = t => R[t].reduce((a, b) => a + b, 0), rankd = POOL.filter(t => R[t].length >= 5 && score(t) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3);
    for (const t of POOL) { const g = SIG[t](sub(c), s); if (!g) continue; const e = cl, d = Math.abs(e - g.sl); if (!(d > 0)) continue; const tp = g.tp || e + up(g.side) * 2 * d;
      if (!V[t].some(v => v.s === s)) V[t].push({ s, side: g.side, e, sl: g.sl, tp, d, rr: Math.abs(tp - e) / d, t: c.now });
      const i = rankd.indexOf(t); if (i < 0 || c.pos(s).length || c.all().length >= 4) continue; if (!g.tp) { g.tp = tp; g.tpWhy = 'TP 2 เท่าของ SL'; }
      g.reason = `เลือกใช้เทคนิค ${NAME[t]} (อันดับ ${i + 1} จากผลงานเสมือน ${n1(score(t))}R ใน ${R[t].length} ไม้ล่าสุด) → ` + g.reason; proEnter(c, s, g, 1); } }
}
function runGuardian(c, syms) {
  const m = c.mem, sd = Math.floor((c.now + 72e5) / 864e5); if (m.d !== sd) { m.d = sd; m.n0 = c.acct.st.l; } if (c.acct.st.l - m.n0 >= 2) return; // แพ้ 2 ไม้ในวันเดียว = หยุด
  for (const s of syms) { if (c.pos(s).length || c.all().length >= 2) continue; const B = c.b(s, 'H4'), D = c.b(s, 'D1'); if (B.n < 60 || D.n < 22) continue; const A = I.atr(B), cl = last(B.c), r = I.rsi(B.c);
    const k = last(D.c) > last(I.ema(D.c, 20)) && cl > last(I.ema(B.c, 50)) ? 1 : last(D.c) < last(I.ema(D.c, 20)) && cl < last(I.ema(B.c, 50)) ? -1 : 0; if (!k) continue;
    const turn = k > 0 ? Math.min(last(r, 2), last(r, 3)) < 42 && last(r) > last(r, 2) && cl > last(B.o) : Math.max(last(r, 2), last(r, 3)) > 58 && last(r) < last(r, 2) && cl < last(B.o); if (!turn) continue;
    proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', sl: cl - k * 1.5 * A, tp: cl + k * 7.5 * A, be: 2 * A, trail: 3 * A, reason: `รักษาเงินต้นก่อน: เทรนด์ D1 และ H4 ${k > 0 ? 'ขึ้น' : 'ลง'}ตรงกัน + RSI H4 ย่อพักแล้วหันกลับ (${n1(last(r))}) เข้าเฉพาะจังหวะที่ได้เปรียบ 5:1`, slWhy: `SL 1.5×ATR H4 (${pips(c, s, 1.5 * A)}) เลื่อนมาที่ทุนเมื่อกำไร 2×ATR`, tpWhy: 'TP 5 เท่าของ SL (RR 1:5) พร้อม Trailing 3×ATR' }, 0.5); }
}
function runHedgeFund(c, syms) {
  for (const s of syms) { const B = c.b(s, 'H4'); if (B.n < 60) continue; const S = c.S(s), cl = last(B.c), A = I.atr(B), tr = Math.sign(last(I.ema(B.c, 20)) - last(I.ema(B.c, 60))), mo = Math.sign(cl - last(B.c, 31)), ca = S.swapLong > 0.15 ? 1 : S.swapShort > 0.15 ? -1 : 0, sc = tr + mo + ca;
    for (const p of c.pos(s)) if (sc * up(p.side) < 1) c.close(p, `คะแนนรวม Trend+Momentum+Carry เหลือ ${sc} ปิดสถานะ`);
    if (c.pos(s).length || c.all().length >= 6 || Math.abs(sc) < 2) continue; const k = Math.sign(sc);
    proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', sl: cl - k * 3 * A, tp: 0, reason: `พอร์ตแบบกองทุน: Trend ${tr > 0 ? '+1' : tr} · Momentum ${mo > 0 ? '+1' : mo} · Carry ${ca > 0 ? '+1' : ca} = ${sc > 0 ? '+' : ''}${sc} → ถือ${k > 0 ? ' Long' : ' Short'} ขนาดไม้ผกผันกับความผันผวน (Volatility Targeting)`, slWhy: `SL 3×ATR H4 (${pips(c, s, 3 * A)}) เสี่ยงเท่ากันทุกคู่ 0.5%`, tpWhy: 'ไม่ตั้ง TP ปรับพอร์ตทุกแท่ง H4 ปิดเมื่อคะแนนรวมต่ำกว่า 1' }, 0.5); }
}

// ════════════════ Apex Ai: สมอง 2 ชั้น ════════════════
// ชั้น 1 "สมองวิเคราะห์" = มุมมองภาพใหญ่ที่ AI นักวิเคราะห์ (Claude) เขียนจากข่าว/ปฏิทินเศรษฐกิจ/ธนาคารกลางทั่วโลกเป็นรอบ ๆ (ไฟล์ brain/apex.json)
// ชั้น 2 "มือเทรด"      = คะแนนเชิงปริมาณหลาย Timeframe + จับจังหวะย่อแล้วไปต่อบน M15 + คุมความเสี่ยงแบบ Pro
// ถ้ามุมมองจากสมองหมดอายุ จะเทรดด้วยชั้น 2 อย่างเดียวและเข้มขึ้น
function apexBrain(c) { const b = c.brain; return b && b.views && c.now - b.updated < (b.validHours || 8) * 36e5 ? b : null; }
function apexQuant(c, s) { const D = c.b(s, 'D1'), H4 = c.b(s, 'H4'), H = c.b(s, 'H1'); if (D.n < 22 || H4.n < 62 || H.n < 60) return null;
  const d = Math.sign(last(D.c) - last(I.ema(D.c, 20))), h4 = Math.sign(last(I.ema(H4.c, 20)) - last(I.ema(H4.c, 60))), h1 = Math.sign(last(I.ema(H.c, 21)) - last(I.ema(H.c, 55)));
  return { d, h4, h1, q: d + h4 + h1, adx: last(I.adx(H).adx), A: I.atr(H) }; }
function apexBlocked(c, b, s) { if (!b || !b.avoid) return null; const S = c.S(s), cc = [S.base, S.quote]; for (const a of b.avoid) if (c.now >= a.from && c.now <= a.to && (a.ccy || []).some(x => cc.includes(x))) return a; return null; }
function runApex(c, syms) {
  const b = apexBrain(c), arrow = x => x > 0 ? '↑' : x < 0 ? '↓' : '→';
  for (const s of syms) { const Q = apexQuant(c, s); if (!Q) continue; const v = b && b.views[s] ? b.views[s] : null, bias = v ? Math.max(-2, Math.min(2, Math.round(+v.bias || 0))) : 0, blk = apexBlocked(c, b, s);
    for (const p of c.pos(s)) { const k = up(p.side);
      if (b && bias * k < 0) c.close(p, `สมองวิเคราะห์กลับมุมมอง ${s} เป็น${bias > 0 ? 'ขาขึ้น' : 'ขาลง'}: ${v.why || ''}`.slice(0, 220));
      else if (Q.q * k <= -2) c.close(p, `โครงสร้างราคา D1/H4/H1 กลับทิศ (คะแนน ${Q.q}) ปิดก่อนถึง SL`);
      else if (blk && (p.pl || 0) > 0 && p.sl && (p.open - p.sl) * k > 0) { p.sl = p.open; } }           // ก่อนข่าวแรง: ไม้ที่กำไรเลื่อน SL มาที่ทุน
    if (c.pos(s).length || c.all().length >= 4 || blk || c.utcMin < 360 || c.utcMin > 1200) continue;
    let k = 0, mode = '';
    if (b) { if (!bias || Q.q * bias <= 0 || Math.abs(Q.q) < (Math.abs(bias) >= 2 ? 1 : 2)) continue; k = Math.sign(bias); mode = 'brain'; }
    else { if (Math.abs(Q.q) < 3 || Q.adx < 22) continue; k = Math.sign(Q.q); mode = 'solo'; }
    const B = c.b(s, 'M15'); if (B.n < 80) continue; const e20 = last(I.ema(B.c, 20)), e50 = last(I.ema(B.c, 50)), a15 = I.atr(B), cl = last(B.c), o = last(B.o), px = c.px(s), sp = px.ask - px.bid;
    const ext = k > 0 ? I.lo(B.l, 8) : I.hi(B.h, 8), pulled = k > 0 ? ext <= e50 + 0.3 * a15 : ext >= e50 - 0.3 * a15, resume = (cl - e20) * k > 0 && (cl - o) * k > 0 && (k > 0 ? cl > last(B.h, 2) : cl < last(B.l, 2));
    if (!pulled || !resume || Math.abs(cl - e20) > 1.5 * a15) continue;
    let dist = Math.abs(cl - (ext - k * 0.3 * a15)); if (dist < 0.6 * Q.A || dist > 2.2 * Q.A) dist = 1.2 * Q.A; if (sp > 0.08 * dist) continue;
    const base = (mode === 'brain' ? (Math.abs(bias) >= 2 ? 1.2 : 0.8) : 0.6) * (b ? Math.max(0.3, Math.min(1.5, +b.riskMult || 1)) : 1);
    const head = mode === 'brain' ? `สมองวิเคราะห์ (${b.regime || 'neutral'}) มอง ${s} ${bias > 0 ? 'ขาขึ้น' : 'ขาลง'} ระดับ ${Math.abs(bias)}/2: ${v.why || ''}` : 'มุมมองภาพใหญ่หมดอายุ → เทรดด้วยชั้นเชิงปริมาณอย่างเดียว (ต้องเรียงตัวครบ 3 Timeframe และ ADX>22)';
    proEnter(c, s, { side: k > 0 ? 'buy' : 'sell', sl: cl - k * dist, tp: cl + k * 3 * dist, be: dist, trail: 1.5 * Q.A,
      reason: `${head} | โครงสร้างราคา: D1${arrow(Q.d)} H4${arrow(Q.h4)} H1${arrow(Q.h1)} (คะแนน ${Q.q > 0 ? '+' : ''}${Q.q}, ADX ${n1(Q.adx)}) | จังหวะ M15: ย่อถึงโซน EMA50 แล้วปิดกลับ${k > 0 ? 'เหนือ' : 'ใต้'} EMA20 พร้อมทำ${k > 0 ? ' High' : ' Low'} ใหม่ | spread ${n1(sp / dist * 100)}% ของระยะ SL`,
      slWhy: `SL ${pips(c, s, dist)} หลังจุดกลับตัวของรอบย่อ (จำกัดไว้ 0.6–2.2×ATR H1) เลื่อนมาที่ทุนเมื่อกำไรถึง 1R และเลื่อนเมื่อใกล้ข่าวแรง`, tpWhy: 'TP 3 เท่าของ SL (RR 1:3) พร้อม Trailing 1.5×ATR H1 และปิดก่อนถ้าสมองหรือโครงสร้างราคากลับทิศ' }, base); }
}

// ════════════════ รายชื่อผู้เข้าแข่งขัน ════════════════
const S1 = (id, name, sig, tf, technique, origin, o = {}) => Object.assign({ id, name, kind: 'single', sig, tf, technique, origin, symbols: ALL, risk: 1, maxPos: 4, run: runSignal }, o);
const TRADERS = [
  S1('turtle', 'Turtle Ai', 'turtle', 'H1', 'Donchian Channel Breakout 55/20', 'กฎ Turtle Trading ของ Richard Dennis และ William Eckhardt (1983)'),
  S1('emacross', 'EMA Cross Ai', 'emacross', 'H1', 'EMA 21/55 Crossover', 'Moving Average Crossover ระบบตามเทรนด์พื้นฐานของกองทุน CTA'),
  S1('macd', 'MACD Ai', 'macd', 'H1', 'MACD Signal Cross', 'Gerald Appel ผู้คิดค้น MACD'),
  S1('rsi', 'RSI Ai', 'rsi', 'M15', 'RSI 14 Overbought/Oversold', 'J. Welles Wilder ผู้คิดค้น RSI (1978)'),
  S1('boll', 'Bollinger Ai', 'boll', 'M15', 'Bollinger Bands Mean Reversion', 'John Bollinger ผู้คิดค้น Bollinger Bands'),
  S1('ichimoku', 'Ichimoku Ai', 'ichimoku', 'H1', 'Ichimoku TK Cross + Kumo', 'Goichi Hosoda ผู้คิดค้น Ichimoku Kinko Hyo'),
  S1('scalp', 'Scalping Ai', 'scalp', 'M5', 'EMA Pullback Scalping M5', 'สไตล์ Scalper ช่วง London/NY overlap', { symbols: ['EURUSD', 'USDJPY', 'GBPUSD', 'GOLD'], risk: 0.5, maxPos: 2 }),
  S1('sniper', 'Sniper Ai', 'sniper', 'M15', 'Pin Bar ที่ EMA ตามเทรนด์ใหญ่ RR 1:3', 'แนวคิด "รอจังหวะที่ได้เปรียบเท่านั้น" ของ Bill Lipschutz', { risk: 1.5, maxPos: 2 }),
  S1('london', 'London Breakout Ai', 'london', 'M15', 'Asian Range Breakout ตอนเปิด London', 'กลยุทธ์ Session Breakout ที่เทรดเดอร์สถาบันฝั่งยุโรปนิยม', { symbols: ['GBPUSD', 'EURUSD', 'GBPJPY', 'EURJPY', 'GOLD'] }),
  S1('carry', 'Carry Trade Ai', 'carry', 'H4', 'Carry Trade (เก็บ Swap บวก)', 'กลยุทธ์ Carry ของกองทุน Macro และธนาคาร (G10 Carry)', { risk: 0.75, maxPos: 5 }),
  S1('momentum', 'Momentum Ai', 'momentum', 'H4', 'Time-Series Momentum', 'งานวิจัย Moskowitz-Ooi-Pedersen (2012) และกองทุน CTA เช่น AQR, Man AHL, Winton', { maxPos: 3 }),
  { id: 'statarb', name: 'StatArb Ai', kind: 'single', tf: 'H1', technique: 'Statistical Arbitrage / Pairs Trading (Z-score)', origin: 'Pairs Trading ของทีม Nunzio Tartaglia (Morgan Stanley) และแนว Quant แบบ Renaissance', symbols: ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD'], run: runStatArb },
  S1('priceaction', 'Price Action Ai', 'priceaction', 'H1', 'Engulfing ที่จุดกลับตัว', 'Candlestick ของ Munehisa Homma เผยแพร่โดย Steve Nison'),
  S1('fib', 'Fibonacci Ai', 'fib', 'H1', 'Fibonacci Retracement 50–61.8%', 'Fibonacci Retracement ที่นักเทคนิคใช้กันแพร่หลาย'),
  S1('smc', 'SMC Ai', 'smc', 'M15', 'Smart Money Concept: Liquidity Sweep', 'แนวคิด ICT ของ Michael J. Huddleston'),
  S1('squeeze', 'Squeeze Ai', 'squeeze', 'H1', 'Volatility Squeeze Breakout', 'Bollinger Squeeze ของ John Bollinger / TTM Squeeze ของ John Carter'),
  { id: 'macro', name: 'Macro Ai', kind: 'single', tf: 'H4', technique: 'Global Macro: เทรนด์ดอลลาร์ + Pyramiding', origin: 'แนว Global Macro ของ George Soros และ Stanley Druckenmiller (เดิมพันหนักเมื่อภาพใหญ่ชัด)', symbols: MAJ, risk: 1.2, run: runMacro },
  { id: 'grid', name: 'Grid Ai', kind: 'single', tf: 'M15', technique: 'Grid Trading', origin: 'ระบบ Grid ที่นิยมใน EA (ความเสี่ยงสูงเมื่อเกิดเทรนด์)', symbols: ['EURGBP', 'AUDUSD'], run: runGrid },
  { id: 'martingale', name: 'Martingale Ai', kind: 'single', tf: 'M15', technique: 'Martingale (แพ้เบิ้ล)', origin: 'ระบบเดิมพัน Martingale ศตวรรษที่ 18 (ความเสี่ยงล้างพอร์ตสูง)', symbols: ['EURUSD'], run: runMartingale },
  S1('stoch', 'Stochastic Ai', 'stoch', 'M15', 'Stochastic Oscillator Cross', 'George Lane ผู้คิดค้น Stochastic'),
  S1('adx', 'ADX Ai', 'adx', 'H1', 'ADX / DMI Trend Strength', 'J. Welles Wilder ผู้คิดค้น ADX'),
  S1('sar', 'Parabolic SAR Ai', 'sar', 'H1', 'Parabolic SAR Stop-and-Reverse', 'J. Welles Wilder ผู้คิดค้น Parabolic SAR'),
  S1('pivot', 'Pivot Ai', 'pivot', 'M15', 'Daily Pivot Point S1/R1', 'Pivot Point ของ Floor Trader ในตลาดฟิวเจอร์สชิคาโก'),
  S1('keltner', 'Keltner Ai', 'keltner', 'H1', 'Keltner Channel Breakout', 'Chester Keltner (1960) ปรับปรุงโดย Linda Raschke'),
  S1('swing', 'Dow Swing Ai', 'swing', 'H1', 'Dow Theory Market Structure', 'ทฤษฎี Dow ของ Charles Dow'),
  { id: 'insidebar', name: 'Inside Bar Ai', kind: 'single', tf: 'H4', technique: 'Inside Bar Breakout (Pending OCO)', origin: 'รูปแบบ Inside Bar ของสาย Price Action', symbols: ALL, run: runInsideBar },
  { id: 'pro1', name: 'Confluence Pro Ai', kind: 'pro', tf: 'H1', technique: 'หลายเทคนิค: Multi-Timeframe + EMA + ADX + MACD + RSI + Price Action (9 ข้อ)', origin: 'วิธีคิดแบบ Checklist ของเทรดเดอร์มืออาชีพ + คุมความเสี่ยงแบบ Bruce Kovner', symbols: ALL, dayLoss: 3, run: runConfluence },
  { id: 'pro2', name: 'Regime Ai', kind: 'pro', tf: 'H1', technique: 'หลายเทคนิค: แยกสภาวะตลาด Trend / Sideway แล้วสลับกลยุทธ์', origin: 'Regime Switching ที่กองทุน Quant ใช้', symbols: ALL, dayLoss: 3, run: runRegime },
  { id: 'pro3', name: 'Ensemble Ai', kind: 'pro', tf: 'M15', technique: 'หลายเทคนิค: โหวตเสียงข้างมากจาก 12 เทคนิค', origin: 'แนวคิดรวมสัญญาณ (Signal Combination) ของกองทุน Quant', symbols: ALL, dayLoss: 3, run: runEnsemble },
  { id: 'pro4', name: 'Adaptive Ai', kind: 'pro', tf: 'M15', technique: 'หลายเทคนิค: เรียนรู้ผลงานแต่ละเทคนิคแล้วเลือกตัวที่เข้ากับตลาด', origin: 'Online Learning / Strategy Allocation ของกองทุน Multi-Strategy', symbols: ALL, dayLoss: 3, run: runAdaptive },
  { id: 'pro5', name: 'Guardian Ai', kind: 'pro', tf: 'H4', technique: 'หลายเทคนิค: Multi-Timeframe + RSI Pullback + RR 1:5 + รักษาเงินต้น', origin: 'กฎ 5:1 และ "Defense ก่อน Offense" ของ Paul Tudor Jones', symbols: ALL, dayLoss: 2, run: runGuardian },
  { id: 'pro6', name: 'Hedge Fund Ai', kind: 'pro', tf: 'H4', technique: 'หลายเทคนิค: Trend + Momentum + Carry + Volatility Targeting', origin: 'พอร์ต Multi-Factor FX แบบกองทุน Quant-Macro เช่น AQR', symbols: ALL, dayLoss: 3, run: runHedgeFund },
  { id: 'apex', name: 'Apex Ai', kind: 'pro', tf: 'M15', technique: 'สมอง 2 ชั้น: AI วิเคราะห์ข่าวและเศรษฐกิจโลก (Macro View) + คะแนนหลาย Timeframe + จับจังหวะ Pullback + คุมความเสี่ยง', origin: 'วิธีทำงานของโต๊ะเทรด Discretionary Macro: นักวิเคราะห์กำหนดทิศ มือเทรดเลือกจังหวะ (แนว Druckenmiller / Kovner) โดยมี Claude เป็นนักวิเคราะห์', symbols: ALL, dayLoss: 2.5, usesBrain: true, run: runApex },
];
module.exports = { TRADERS, SIG };
