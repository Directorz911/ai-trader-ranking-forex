'use strict';
// Engine จำลองโบรกแบบ MT5 (XM Standard): market/pending order, SL/TP ตรวจทุก tick, spread ลอยตัว,
// margin / margin call / stop out, swap รายคืน (x3 วันพุธ), ป้องกันยอดติดลบ
const { SYMBOLS, XM } = require('./config');
const TFMS = { M1: 6e4, M5: 3e5, M15: 9e5, H1: 36e5, H4: 144e5, D1: 864e5 };
const CAP = { M1: 600, M5: 600, M15: 800, H1: 700, H4: 500, D1: 420 };
const OFF = XM.serverOffsetH * 36e5;
const bucket = (t, tf) => { const ms = TFMS[tf]; return (tf === 'H4' || tf === 'D1') ? Math.floor((t + OFF) / ms) * ms - OFF : Math.floor(t / ms) * ms; };
const r2 = x => Math.round(x * 100) / 100;

class Engine {
  constructor(traders, core, bars) {
    this.TR = traders;
    this.s = core || { v: 1, start: 0, end: 0, ticket: 100000, px: {}, typ: {}, lastRoll: null, acct: {}, mem: {}, finished: false };
    this.bars = bars || {}; this.views = {}; this.newTrades = {}; this.now = 0; this.errors = [];
    for (const T of traders) { if (!this.s.acct[T.id]) this.s.acct[T.id] = this.newAcct(); if (!this.s.mem[T.id]) this.s.mem[T.id] = {}; }
    for (const s in SYMBOLS) { this.bars[s] = this.bars[s] || {}; for (const tf in TFMS) this.bars[s][tf] = this.bars[s][tf] || { t: [], o: [], h: [], l: [], c: [] }; }
  }
  newAcct() { return { balance: XM.deposit, equity: XM.deposit, margin: 0, pos: [], ord: [], hist: [], curve: [], peak: XM.deposit, maxDD: 0, mc: false, lastCurve: 0,
    st: { n: 0, w: 0, l: 0, gp: 0, gl: 0, best: 0, worst: 0, swap: 0, so: 0, hold: 0, lots: 0 } }; }

  // ── ราคา / แท่งเทียน ──
  applyBar(s, tf, t, o, h, l, c) {
    const B = this.bars[s][tf], b = bucket(t, tf), n = B.t.length;
    if (!n || b > B.t[n - 1]) { B.t.push(b); B.o.push(o); B.h.push(h); B.l.push(l); B.c.push(c);
      if (B.t.length > CAP[tf] + 60) for (const k of 'tohlc') B[k].splice(0, 60); return n > 0; }
    if (b === B.t[n - 1]) { if (h > B.h[n - 1]) B.h[n - 1] = h; if (l < B.l[n - 1]) B.l[n - 1] = l; B.c[n - 1] = c; }
    return false;
  }
  view(s, tf) { const k = s + tf; if (this.views[k]) return this.views[k]; const B = this.bars[s][tf], n = Math.max(0, B.t.length - 1);
    return this.views[k] = { t: B.t.slice(0, n), o: B.o.slice(0, n), h: B.h.slice(0, n), l: B.l.slice(0, n), c: B.c.slice(0, n), n }; }
  mid(s) { const p = this.s.px[s]; return p ? (p.bid + p.ask) / 2 : NaN; }
  q(sym) { switch (SYMBOLS[sym].quote) { case 'USD': return 1; case 'JPY': return 1 / this.mid('USDJPY'); case 'CHF': return 1 / this.mid('USDCHF'); case 'CAD': return 1 / this.mid('USDCAD'); case 'GBP': return this.mid('GBPUSD'); } return NaN; }
  baseUSD(sym) { const b = SYMBOLS[sym].base; if (b === 'USD') return 1; if (b === 'XAU') return this.mid('GOLD'); return this.mid(b + 'USD'); }
  // เวลาเปิดตลาด (UTC, ฤดูหนาว): Forex อา. 22:05 – ศ. 21:50 ; ทองคำพักทุกวัน 21:55–23:05
  isOpen(sym, now) { const d = new Date(now), dow = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes(), g = sym === 'GOLD';
    if (dow === 6) return false; if (dow === 0) return m >= (g ? 1385 : 1325); if (dow === 5) return m < 1310;
    if (g && m >= 1315 && m < 1385) return false; return true; }
  fresh(sym) { const p = this.s.px[sym]; return !!p && this.now - p.t < 120000 && this.isOpen(sym, this.now); }
  lev(A) { for (const [lim, lv] of XM.levTiers) if (A.equity <= lim) return lv; return 100; }
  marginOf(A, sym, lots) { return lots * SYMBOLS[sym].contract * this.baseUSD(sym) / this.lev(A); }

  // ── คำสั่งซื้อขาย ──
  normLots(l) { return Math.min(XM.maxLot, Math.floor(l / XM.lotStep + 1e-9) * XM.lotStep); }
  lotsFor(A, sym, riskPct, dist, maxLev = 20) {
    const S = SYMBOLS[sym], per = dist * S.contract * this.q(sym), risk = A.equity * riskPct / 100; if (!(per > 0) || !(risk > 0)) return 0;
    let lots = this.normLots(risk / per);
    if (lots < XM.minLot) { if (XM.minLot * per <= risk * 2.5) lots = XM.minLot; else return 0; }
    const cap = this.normLots(A.equity * maxLev / (S.contract * this.baseUSD(sym)));
    return +Math.max(XM.minLot, Math.min(lots, cap)).toFixed(2);
  }
  open(A, sym, side, lots, o = {}, fillPrice) {
    const S = SYMBOLS[sym], p = this.s.px[sym]; if (this.s.finished || A.bust || !this.fresh(sym)) return null;
    lots = +this.normLots(lots).toFixed(2); if (!(lots >= XM.minLot)) return null;
    const price = fillPrice || (side === 'buy' ? p.ask : p.bid), d = S.digits; let sl = o.sl ? +(+o.sl).toFixed(d) : 0, tp = o.tp ? +(+o.tp).toFixed(d) : 0;
    if (side === 'buy') { if (sl && sl >= p.bid) return null; if (tp && tp <= p.bid) tp = 0; } else { if (sl && sl <= p.ask) return null; if (tp && tp >= p.ask) tp = 0; }
    const need = this.marginOf(A, sym, lots); if (!(need >= 0) || need > A.equity - A.margin) return null; // Not enough money
    const pos = { ticket: this.s.ticket++, sym, side, lots, open: price, sl, tp, ot: this.now, swap: 0, reason: o.reason || '', slWhy: o.slWhy || '', tpWhy: o.tpWhy || '',
      trail: o.trail || 0, be: o.be || 0, tag: o.tag || '', slip: p.sp };
    A.pos.push(pos); A.margin += need; return pos;
  }
  close(A, pos, price, exit) {
    const i = A.pos.indexOf(pos); if (i < 0) return; const S = SYMBOLS[pos.sym], p = this.s.px[pos.sym];
    if (price == null) price = pos.side === 'buy' ? p.bid : p.ask;
    const dir = pos.side === 'buy' ? 1 : -1, gross = (price - pos.open) * dir * pos.lots * S.contract * this.q(pos.sym), profit = r2(gross + pos.swap);
    A.pos.splice(i, 1); A.balance = r2(A.balance + profit);
    const tr = { ticket: pos.ticket, sym: pos.sym, side: pos.side, lots: pos.lots, open: pos.open, close: +price.toFixed(S.digits), ot: pos.ot, ct: this.now, sl: pos.sl, tp: pos.tp,
      pips: +((price - pos.open) * dir / S.pip).toFixed(1), swap: r2(pos.swap), profit, bal: A.balance, reason: pos.reason, slWhy: pos.slWhy, tpWhy: pos.tpWhy, exit: exit || 'ปิดเอง', tag: pos.tag };
    A.hist.push(tr); if (A.hist.length > 60) A.hist.shift();
    const st = A.st; st.n++; if (profit >= 0) { st.w++; st.gp = r2(st.gp + profit); } else { st.l++; st.gl = r2(st.gl - profit); }
    st.best = Math.max(st.best, profit); st.worst = Math.min(st.worst, profit); st.swap = r2(st.swap + pos.swap); st.hold += this.now - pos.ot; st.lots = r2(st.lots + pos.lots);
    (this.newTrades[A.id] = this.newTrades[A.id] || []).push(tr); return tr;
  }
  pend(A, sym, type, price, lots, o = {}) { if (this.s.finished || A.bust || !this.fresh(sym)) return null; lots = +this.normLots(lots).toFixed(2); if (!(lots >= XM.minLot)) return null;
    const od = { ticket: this.s.ticket++, sym, type, price: +price.toFixed(SYMBOLS[sym].digits), lots, sl: o.sl || 0, tp: o.tp || 0, exp: o.exp || 0, oco: o.oco || '', t: this.now,
      reason: o.reason || '', slWhy: o.slWhy || '', tpWhy: o.tpWhy || '', tag: o.tag || '' }; A.ord.push(od); return od; }

  tickAcct(A, ticked) {
    for (const od of A.ord.slice()) {
      if (od.exp && this.now > od.exp) { A.ord.splice(A.ord.indexOf(od), 1); continue; }
      if (!ticked.has(od.sym) || !A.ord.includes(od)) continue; const p = this.s.px[od.sym]; let hit = false;
      if (od.type === 'buystop') hit = p.ask >= od.price; else if (od.type === 'sellstop') hit = p.bid <= od.price;
      else if (od.type === 'buylimit') hit = p.ask <= od.price; else if (od.type === 'selllimit') hit = p.bid >= od.price;
      if (!hit) continue; A.ord.splice(A.ord.indexOf(od), 1);
      const pos = this.open(A, od.sym, od.type.startsWith('buy') ? 'buy' : 'sell', od.lots, od);
      if (pos && od.oco) A.ord = A.ord.filter(x => x.oco !== od.oco);
    }
    for (const pos of A.pos.slice()) {
      if (!ticked.has(pos.sym)) continue; const p = this.s.px[pos.sym];
      if (pos.side === 'buy') {
        if (pos.be && p.bid - pos.open >= pos.be && pos.sl < pos.open) { pos.sl = pos.open; pos.be = 0; }
        if (pos.trail && p.bid > pos.open) { const ns = p.bid - pos.trail; if (!pos.sl || ns > pos.sl) pos.sl = +ns.toFixed(SYMBOLS[pos.sym].digits); }
        if (pos.sl && p.bid <= pos.sl) this.close(A, pos, p.bid, 'SL'); else if (pos.tp && p.bid >= pos.tp) this.close(A, pos, pos.tp, 'TP');
      } else {
        if (pos.be && pos.open - p.ask >= pos.be && (!pos.sl || pos.sl > pos.open)) { pos.sl = pos.open; pos.be = 0; }
        if (pos.trail && p.ask < pos.open) { const ns = p.ask + pos.trail; if (!pos.sl || ns < pos.sl) pos.sl = +ns.toFixed(SYMBOLS[pos.sym].digits); }
        if (pos.sl && p.ask >= pos.sl) this.close(A, pos, p.ask, 'SL'); else if (pos.tp && p.ask <= pos.tp) this.close(A, pos, pos.tp, 'TP');
      }
    }
  }
  floating(pos) { const p = this.s.px[pos.sym], cur = pos.side === 'buy' ? p.bid : p.ask; return (cur - pos.open) * (pos.side === 'buy' ? 1 : -1) * pos.lots * SYMBOLS[pos.sym].contract * this.q(pos.sym) + pos.swap; }
  reval(A) {
    for (let guard = 0; guard < 200; guard++) {
      let fl = 0, worst = null, wv = Infinity; for (const pos of A.pos) { const f = this.floating(pos); pos.pl = r2(f); fl += f; if (f < wv) { wv = f; worst = pos; } }
      A.equity = r2(A.balance + fl); let m = 0; for (const pos of A.pos) m += this.marginOf(A, pos.sym, pos.lots); A.margin = r2(m);
      A.level = m > 0 ? A.equity / m * 100 : null; A.mc = m > 0 && A.level <= XM.marginCall;
      if (m > 0 && A.level <= XM.stopOut && worst) { this.close(A, worst, null, 'Stop Out (Margin Level ≤ 20%)'); A.st.so++; continue; }
      break;
    }
    if (!A.pos.length && A.balance < 0) { A.balance = 0; A.equity = 0; } // Negative balance protection
    if (!A.pos.length && A.balance < 2 && !A.bust) { A.bust = this.now; A.ord = []; }
    if (A.equity > A.peak) A.peak = A.equity; const dd = A.peak > 0 ? (A.peak - A.equity) / A.peak * 100 : 0; if (dd > A.maxDD) A.maxDD = r2(dd);
    if (this.now - A.lastCurve >= 30 * 6e4) { A.curve.push([this.now, A.equity]); A.lastCurve = this.now; }
  }
  rollover(now) {
    const sd = Math.floor((now + OFF) / 864e5), s = this.s; if (s.lastRoll == null) { s.lastRoll = sd; return; }
    for (let d = s.lastRoll; d < sd; d++) { const dow = new Date(d * 864e5).getUTCDay(), mult = dow === 3 ? 3 : (dow === 6 || dow === 0 ? 0 : 1); if (!mult) continue;
      for (const id in s.acct) for (const pos of s.acct[id].pos) { const S = SYMBOLS[pos.sym], rate = pos.side === 'buy' ? S.swapLong : S.swapShort;
        pos.swap = r2(pos.swap + rate * S.swapPt * S.contract * pos.lots * this.q(pos.sym) * mult); } }
    s.lastRoll = sd;
  }

  // ── วงรอบหลัก: รับ tick → อัปเดตราคา/แท่งเทียน → SL/TP/pending → margin → ให้ AI ตัดสินใจเมื่อแท่งปิด ──
  step(now, quotes, warm) {
    this.now = now; this.views = {}; const s = this.s, ticked = new Set(), closed = {};
    for (const sym in quotes) {
      const q = quotes[sym], S = SYMBOLS[sym]; if (!S || !q || !(q.bid > 0)) continue; const p = s.px[sym];
      if (p && q.ts <= p.fts) continue; if (!this.isOpen(sym, now)) continue;
      const mid = (q.bid + q.ask) / 2, raw = Math.max(q.ask - q.bid, 0) / S.pip; let typ = s.typ[sym] == null ? S.raw : s.typ[sym];
      if (raw > 0) typ = typ * 0.998 + raw * 0.002; s.typ[sym] = typ;
      const mult = raw > 0 ? Math.min(8, Math.max(0.8, raw / typ)) : 1, sp = Math.max(S.minSpread, S.spread * mult) * S.pip, d = S.digits;
      const bid = +(mid - sp / 2).toFixed(d), ask = +(bid + sp).toFixed(d);
      s.px[sym] = { bid, ask, fts: q.ts, t: now, sp: +((ask - bid) / S.pip).toFixed(1) }; ticked.add(sym);
      for (const tf in TFMS) if (this.applyBar(sym, tf, now, bid, bid, bid, bid)) (closed[tf] = closed[tf] || []).push(sym);
    }
    if (warm || s.finished || !s.start) return;
    this.rollover(now);
    for (const id in s.acct) { const A = s.acct[id]; A.id = id; this.tickAcct(A, ticked); this.reval(A); }
    if (now >= s.end) { for (const id in s.acct) { const A = s.acct[id]; for (const pos of A.pos.slice()) this.close(A, pos, null, 'จบการแข่งขัน'); A.ord = []; this.reval(A); } s.finished = true; return; }
    let acted = false;
    for (const tf in closed) for (const T of this.TR) { if (T.tf !== tf) continue; const A = s.acct[T.id]; if (A.bust) continue;
      const syms = closed[tf].filter(x => T.symbols.includes(x)); if (!syms.length) continue; acted = true;
      try { T.run(this.ctx(T), syms); } catch (e) { if (this.errors.length < 50) this.errors.push(T.id + ': ' + (e.stack || e).toString().slice(0, 300)); } }
    if (acted) for (const id in s.acct) this.reval(s.acct[id]);
  }
  ctx(T) {
    const E = this, A = E.s.acct[T.id], d = new Date(E.now);
    return { T, acct: A, mem: E.s.mem[T.id], brain: E.s.brain || null, now: E.now, utcMin: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: d.getUTCDay(), day: Math.floor(E.now / 864e5),
      b: (s, tf) => E.view(s, tf), px: s => E.s.px[s], S: s => SYMBOLS[s], f: (s, p) => (+p).toFixed(SYMBOLS[s].digits), pip: s => SYMBOLS[s].pip,
      pos: s => A.pos.filter(p => p.sym === s), all: () => A.pos, orders: s => A.ord.filter(o => !s || o.sym === s), fresh: s => E.fresh(s),
      lots: (s, risk, dist) => E.lotsFor(A, s, risk, dist, T.maxLev || 20),
      open: (s, side, lots, o) => E.open(A, s, side, lots, o), close: (p, why) => E.close(A, p, null, why),
      pend: (s, type, price, lots, o) => E.pend(A, s, type, price, lots, o), cancel: o => { const i = A.ord.indexOf(o); if (i >= 0) A.ord.splice(i, 1); },
      enter(s, g) { if (!E.fresh(s)) return null; const p = E.s.px[s], e = g.side === 'buy' ? p.ask : p.bid, dist = Math.abs(e - g.sl), sp = p.ask - p.bid;
        if (!(dist > 0) || dist < sp * 2) return null; const lots = g.lots || E.lotsFor(A, s, g.risk || T.risk || 1, dist, T.maxLev || 20); if (!lots) return null;
        return E.open(A, s, g.side, lots, g); } };
  }

  // ── ข้อมูลสำหรับหน้าเว็บ ──
  publicState() {
    const s = this.s, traders = this.TR.map(T => { const A = s.acct[T.id], st = A.st; const step = Math.max(1, Math.ceil(A.curve.length / 140));
      return { id: T.id, name: T.name, kind: T.kind, technique: T.technique, origin: T.origin, tf: T.tf, markets: T.symbols.length === Object.keys(SYMBOLS).length ? 'ทุกคู่' : T.symbols.join(', '),
        balance: A.balance, equity: A.equity, margin: A.margin, free: r2(A.equity - A.margin), level: A.level == null ? null : r2(A.level), lev: this.lev(A),
        pnl: r2(A.equity - XM.deposit), growth: r2((A.equity - XM.deposit) / XM.deposit * 100), floating: r2(A.equity - A.balance),
        n: st.n, w: st.w, l: st.l, win: st.n ? r2(st.w / st.n * 100) : 0, pf: st.gl > 0 ? r2(st.gp / st.gl) : (st.gp > 0 ? 99 : 0), gp: st.gp, gl: st.gl, best: st.best, worst: st.worst,
        swap: st.swap, so: st.so, lots: st.lots, holdMin: st.n ? Math.round(st.hold / st.n / 6e4) : 0, maxDD: A.maxDD,
        status: A.bust ? 'ล้างพอร์ต' : (A.mc ? 'Margin Call' : 'ปกติ'),
        open: A.pos.map(p => ({ ticket: p.ticket, sym: p.sym, side: p.side, lots: p.lots, open: p.open, sl: p.sl, tp: p.tp, ot: p.ot, pl: p.pl || 0, swap: p.swap, reason: p.reason, slWhy: p.slWhy, tpWhy: p.tpWhy,
          pv: p.lots * SYMBOLS[p.sym].contract * this.q(p.sym) })),
        pending: A.ord.map(o => ({ ticket: o.ticket, sym: o.sym, type: o.type, lots: o.lots, price: o.price, sl: o.sl, tp: o.tp, reason: o.reason })),
        brain: T.usesBrain && s.brain ? { updated: s.brain.updated, fresh: this.now - s.brain.updated < (s.brain.validHours || 8) * 36e5, regime: s.brain.regime, summary: s.brain.summary, riskMult: s.brain.riskMult, views: s.brain.views, avoid: (s.brain.avoid || []).filter(x => x.to > this.now) } : undefined,
        recent: A.hist.slice(-8).reverse(), curve: A.curve.filter((_, i) => i % step === 0 || i === A.curve.length - 1) }; });
    traders.sort((a, b) => b.equity - a.equity); traders.forEach((t, i) => t.rank = i + 1);
    const prices = {}; for (const k in SYMBOLS) if (s.px[k]) prices[k] = { bid: s.px[k].bid, ask: s.px[k].ask, sp: s.px[k].sp, t: s.px[k].t, open: this.isOpen(k, this.now), digits: SYMBOLS[k].digits };
    return { broker: XM.name, deposit: XM.deposit, start: s.start, end: s.end, updated: this.now, finished: s.finished, prices, traders,
      specs: Object.fromEntries(Object.entries(SYMBOLS).map(([k, v]) => [k, { spread: v.spread, swapLong: v.swapLong, swapShort: v.swapShort, contract: v.contract }])) };
  }
}
module.exports = { Engine, TFMS, bucket };
