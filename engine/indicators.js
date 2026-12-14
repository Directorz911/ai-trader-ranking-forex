'use strict';
const I = {};
I.ema = (a, n) => { const k = 2 / (n + 1), o = []; let e = a[0]; for (let i = 0; i < a.length; i++) { e = i ? a[i] * k + e * (1 - k) : a[0]; o.push(e); } return o; };
I.sma = (a, n, end = a.length) => { if (end < n) return NaN; let s = 0; for (let i = end - n; i < end; i++) s += a[i]; return s / n; };
I.std = (a, n, end = a.length) => { const m = I.sma(a, n, end); let s = 0; for (let i = end - n; i < end; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / n); };
I.rsi = (c, n = 14) => { const o = new Array(c.length).fill(50); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], u = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += u / n; l += dn / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + dn) / n; }
    if (i >= n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return o; };
I.tr = B => { const o = [B.h[0] - B.l[0]]; for (let i = 1; i < B.n; i++) o.push(Math.max(B.h[i] - B.l[i], Math.abs(B.h[i] - B.c[i - 1]), Math.abs(B.l[i] - B.c[i - 1]))); return o; };
I.atrArr = (B, n = 14) => { const tr = I.tr(B), o = []; let a = tr[0]; for (let i = 0; i < tr.length; i++) { a = i < n ? (a * i + tr[i]) / (i + 1) : (a * (n - 1) + tr[i]) / n; o.push(a); } return o; };
I.atr = (B, n = 14) => { const a = I.atrArr(B, n); return a[a.length - 1]; };
I.macd = (c, f = 12, s = 26, g = 9) => { const a = I.ema(c, f), b = I.ema(c, s), line = a.map((x, i) => x - b[i]), sig = I.ema(line, g); return { line, sig, hist: line.map((x, i) => x - sig[i]) }; };
I.boll = (c, n = 20, k = 2, end = c.length) => { const m = I.sma(c, n, end), sd = I.std(c, n, end); return { m, u: m + k * sd, l: m - k * sd, sd }; };
I.hi = (a, n, end = a.length) => { let m = -Infinity; for (let i = Math.max(0, end - n); i < end; i++) if (a[i] > m) m = a[i]; return m; };
I.lo = (a, n, end = a.length) => { let m = Infinity; for (let i = Math.max(0, end - n); i < end; i++) if (a[i] < m) m = a[i]; return m; };
I.stoch = (B, kn = 14, sm = 3, dn = 3) => { const raw = []; for (let i = 0; i < B.n; i++) { const h = I.hi(B.h, kn, i + 1), l = I.lo(B.l, kn, i + 1); raw.push(h > l ? (B.c[i] - l) / (h - l) * 100 : 50); }
  const K = raw.map((_, i) => i + 1 >= sm ? I.sma(raw, sm, i + 1) : raw[i]); const D = K.map((_, i) => i + 1 >= dn ? I.sma(K, dn, i + 1) : K[i]); return { K, D }; };
I.adx = (B, n = 14) => { const tr = I.tr(B), adx = [0], pdi = [0], mdi = [0]; let sTR = 0, sP = 0, sM = 0, a = 0;
  for (let i = 1; i < B.n; i++) { const up = B.h[i] - B.h[i - 1], dn = B.l[i - 1] - B.l[i], p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { sTR += tr[i]; sP += p; sM += m; } else { sTR = sTR - sTR / n + tr[i]; sP = sP - sP / n + p; sM = sM - sM / n + m; }
    const pd = sTR ? 100 * sP / sTR : 0, md = sTR ? 100 * sM / sTR : 0, dx = pd + md ? 100 * Math.abs(pd - md) / (pd + md) : 0;
    a = i <= 2 * n ? (a * (i - 1) + dx) / i : (a * (n - 1) + dx) / n; adx.push(a); pdi.push(pd); mdi.push(md); } return { adx, pdi, mdi }; };
I.psar = (B, step = 0.02, max = 0.2) => { const sar = [B.l[0]], up = [true]; let u = true, af = step, ep = B.h[0], s = B.l[0];
  for (let i = 1; i < B.n; i++) { s = s + af * (ep - s);
    if (u) { s = Math.min(s, B.l[i - 1], i > 1 ? B.l[i - 2] : B.l[i - 1]); if (B.l[i] < s) { u = false; s = ep; ep = B.l[i]; af = step; } else if (B.h[i] > ep) { ep = B.h[i]; af = Math.min(max, af + step); } }
    else { s = Math.max(s, B.h[i - 1], i > 1 ? B.h[i - 2] : B.h[i - 1]); if (B.h[i] > s) { u = true; s = ep; ep = B.h[i]; af = step; } else if (B.l[i] < ep) { ep = B.l[i]; af = Math.min(max, af + step); } }
    sar.push(s); up.push(u); } return { sar, up }; };
I.mid = (B, n, end) => (I.hi(B.h, n, end) + I.lo(B.l, n, end)) / 2;
I.ichi = (B, end = B.n) => { const tk = I.mid(B, 9, end), kj = I.mid(B, 26, end), e2 = end - 26; return { tk, kj, a: (I.mid(B, 9, e2) + I.mid(B, 26, e2)) / 2, b: I.mid(B, 52, e2) }; };
I.swings = (B, w = 3, look = 120) => { const out = []; for (let i = Math.max(w, B.n - look); i < B.n - w; i++) { let H = true, L = true;
    for (let k = 1; k <= w; k++) { if (B.h[i] <= B.h[i - k] || B.h[i] < B.h[i + k]) H = false; if (B.l[i] >= B.l[i - k] || B.l[i] > B.l[i + k]) L = false; }
    if (H) out.push({ i, type: 'H', p: B.h[i] }); if (L) out.push({ i, type: 'L', p: B.l[i] }); } return out; };
module.exports = I;
