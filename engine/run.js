'use strict';
// ตัวรันการแข่งขันสด: ดึงราคา bid/ask จริงทุก ~10 วินาที → ป้อนเข้า engine → บันทึกผลให้หน้าเว็บ
// ออกแบบให้รันบน GitHub Actions (ไม่ต้องเปิดเครื่องตัวเอง) และรันต่อเนื่องเป็นรอบ ๆ
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { Engine } = require('./core'); const { TRADERS } = require('./traders'); const { SYMBOLS, XM } = require('./config'); const { validBrain } = require('./brain');
const DATA = process.env.DATA_DIR || path.join(__dirname, '..', 'data'), RUN_MIN = +(process.env.RUN_MINUTES || 330), CYCLE = +(process.env.CYCLE_MS || 10000);
const PUSH = process.env.PUSH === '1', MOCK = process.env.FEED === 'mock', FEED = 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), sleep = ms => new Promise(r => setTimeout(r, ms));
const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return null; } };
const wr = (f, o) => { const p = path.join(DATA, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p + '.tmp', JSON.stringify(o)); fs.renameSync(p + '.tmp', p); };

// ── ราคาสด: Swissquote public quotes (bid/ask จริงของตลาด) ──
let mockP = null;
async function quote(sym) {
  if (MOCK) { mockP = mockP || {}; const b = { GOLD: 3700, USDJPY: 156, EURJPY: 168, GBPJPY: 209, AUDJPY: 104 }[sym] || 1.1; mockP[sym] = (mockP[sym] || b) * (1 + (Math.random() - 0.5) * 2e-4); return { bid: mockP[sym], ask: mockP[sym] * 1.00002, ts: Date.now() }; }
  const r = await fetch(FEED + SYMBOLS[sym].feed, { signal: AbortSignal.timeout(7000), headers: { 'user-agent': 'ai-trader-ranking-forex' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); let best = null, ts = 0;
  for (const e of j) { ts = Math.max(ts, e.ts || 0); for (const p of e.spreadProfilePrices || []) if (p.bid > 0 && p.ask >= p.bid && (!best || p.ask - p.bid < best.ask - best.bid)) best = { bid: p.bid, ask: p.ask }; }
  if (!best) throw new Error('no quote'); best.ts = ts; return best;
}
async function quotes() { const out = {}; let fail = 0; await Promise.all(Object.keys(SYMBOLS).map(async s => { try { out[s] = await quote(s); } catch (e) { fail++; } })); return { out, fail }; }

// ── ข้อมูลย้อนหลัง: Dukascopy (ใช้เตรียมแท่งเทียนให้อินดิเคเตอร์ และเติมช่วงที่ engine หยุด) ──
async function hist(sym, tf, from, to) {
  const { getHistoricalRates } = require('dukascopy-node');
  const rows = await getHistoricalRates({ instrument: SYMBOLS[sym].duka, dates: { from: new Date(from), to: new Date(to) }, timeframe: tf, format: 'json', priceType: 'bid', volumes: false, retryCount: 3, pauseBetweenRetriesMs: 800, batchSize: 8, pauseBetweenBatchesMs: 400 });
  return (rows || []).filter(r => r && r.open > 0);
}
async function bootstrap(E) {
  const now = Date.now(); let ok = 0;
  for (const s in SYMBOLS) { try {
      const h1 = await hist(s, 'h1', now - 420 * 864e5, now), m1 = await hist(s, 'm1', now - 8 * 864e5, now);
      for (const r of h1) for (const tf of ['H1', 'H4', 'D1']) E.applyBar(s, tf, r.timestamp, r.open, r.high, r.low, r.close);
      for (const r of m1) for (const tf of ['M1', 'M5', 'M15', 'H1', 'H4', 'D1']) E.applyBar(s, tf, r.timestamp, r.open, r.high, r.low, r.close);
      log('history', s, 'H1', h1.length, 'M1', m1.length); if (h1.length > 300) ok++;
    } catch (e) { log('history FAILED', s, String(e).slice(0, 150)); } }
  return ok;
}
// เติมช่วงที่ขาด: เล่นแท่ง M1 ย้อนหลังเป็น tick (O-H-L-C) ผ่าน engine เพื่อให้ SL/TP และ AI ทำงานครบเหมือนไม่เคยหยุด
async function backfill(E, from) {
  const now = Date.now(); if (now - from < 3 * 6e4) return; const byT = new Map(); let n = 0;
  for (const s in SYMBOLS) { try { for (const r of await hist(s, 'm1', from - 6e4, now)) { if (r.timestamp <= from) continue; if (!byT.has(r.timestamp)) byT.set(r.timestamp, {}); byT.get(r.timestamp)[s] = r; n++; } } catch (e) { log('backfill FAILED', s, String(e).slice(0, 120)); } }
  for (const t of [...byT.keys()].sort((a, b) => a - b)) { const m = byT.get(t); ['open', 'high', 'low', 'close'].forEach((k, i) => { const q = {}; for (const s in m) q[s] = { bid: m[s][k], ask: m[s][k], ts: t + i * 15000 }; E.step(t + i * 15000, q); }); }
  log('backfill', n, 'M1 bars from', new Date(from).toISOString());
}

// ── สมองวิเคราะห์ของ Apex Ai: อ่านมุมมองล่าสุดจาก branch "brain" ทุก 5 นาที ──
async function loadBrain(E) { const repo = process.env.GITHUB_REPOSITORY; if (!repo || MOCK) return;
  try { const r = await fetch(`https://raw.githubusercontent.com/${repo}/brain/apex.json?t=${Date.now()}`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) return; const b = validBrain(await r.json());
    if (b && b.updated <= Date.now() + 6e5 && (!E.s.brain || b.updated > E.s.brain.updated)) { E.s.brain = b; log('brain updated', new Date(b.updated).toISOString(), b.regime); } } catch (e) {} }

// ── บันทึกผล + ระบบตัวจริง/ตัวสำรอง ──
// engine หลายตัว (GitHub Actions, เครื่องของผู้ใช้) ใช้ผลการแข่งขันชุดเดียวกันใน branch data
// ตัวที่เป็น "ตัวจริง" เขียน lease.json ทุกนาที ตัวอื่นเฝ้ารอ และรับช่วงต่อเมื่อ lease เก่าเกิน 3 นาที
const ME = process.env.ENGINE_ID || 'github', PRIO = +(process.env.ENGINE_PRIO || (ME === 'github' ? 1 : 0)), LEASE_MS = +(process.env.LEASE_TEST ? 8000 : 180000);
const git = (...a) => execFileSync('git', a, { cwd: DATA, stdio: 'pipe', timeout: 90000 }).toString();
function remoteLease() { // undefined = ติดต่อ GitHub ไม่ได้, null = ยังไม่มี lease
  try { git('fetch', '-q', '--depth', '1', 'origin', 'data'); } catch (e) { try { if (!git('ls-remote', '--heads', 'origin', 'data').trim()) { try { git('update-ref', '-d', 'FETCH_HEAD'); } catch (x) {} return null; } } catch (x) {} return undefined; } // ยังไม่มี branch data = การแข่งขันใหม่
  try { return JSON.parse(git('show', 'FETCH_HEAD:lease.json')); } catch (e) { return null; } }
const heldByOther = L => !!L && L.owner !== ME && Date.now() - L.t < LEASE_MS;
const prioOf = L => (L && L.prio != null ? +L.prio : 1);
// ตัวที่ลำดับความสำคัญสูงกว่า (เช่นเครื่อง Oracle) แย่งเป็นตัวจริงได้ ถ้าตัวจริงปัจจุบันรู้จักกติกานี้ (lease v2) และจะถอยให้เอง
const canPreempt = L => heldByOther(L) && L.v >= 2 && PRIO > prioOf(L);
const mustYield = L => heldByOther(L) && (prioOf(L) > PRIO || (prioOf(L) === PRIO && ME !== 'github'));
let tradeCache = {}, pushFails = 0;
function save(E, full) {
  wr('state.json', E.publicState()); wr('core.json', E.s); wr('lease.json', { owner: ME, t: Date.now(), prio: PRIO, v: 2 });
  for (const id in E.newTrades) { const add = E.newTrades[id]; if (!add.length) continue; const all = tradeCache[id] = tradeCache[id] || rd(`trades/${id}.json`) || []; all.push(...add); if (all.length > 4000) all.splice(0, all.length - 4000); wr(`trades/${id}.json`, all); E.newTrades[id] = []; }
  if (full) wr('bars.json', E.bars);
  if (PUSH) try { git('add', '-A'); let has = true; try { git('rev-parse', '-q', '--verify', 'HEAD'); } catch (e) { has = false; }
    git('commit', '-q', '--allow-empty', ...(has ? ['--amend'] : []), '-m', 'live state'); git('push', '-q', '-f', 'origin', 'HEAD:data'); pushFails = 0; } catch (e) { pushFails++; log('push failed', String(e.stderr || e).slice(0, 200)); }
}

(async () => {
  fs.mkdirSync(DATA, { recursive: true }); const deadline = Date.now() + RUN_MIN * 6e4; let E = null, stop = false, lastSave = 0, lastFull = 0, lastBrain = 0, failRun = 0, n = 0;
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop = true; });
  const takeover = async synced => { // โหลดผลล่าสุดจาก GitHub → เติมช่วงที่ขาด → ประกาศตัวเป็นตัวจริง
    if (PUSH && synced) try { git('reset', '-q', '--hard', 'FETCH_HEAD'); } catch (e) {}
    tradeCache = {}; const core = rd('core.json'); E = new Engine(TRADERS, core, rd('bars.json') || undefined);
    if (!core) { log('เริ่มการแข่งขันใหม่ – เตรียมข้อมูลย้อนหลัง'); if (!MOCK) { const ok = await bootstrap(E); log('history ok for', ok, 'symbols'); }
      E.s.start = Date.now(); E.s.end = E.s.start + XM.days * 864e5; log('START', new Date(E.s.start).toISOString(), 'END', new Date(E.s.end).toISOString()); }
    else if (!E.s.finished && !MOCK) { const lastT = Math.max(0, ...Object.values(E.s.px).map(p => p.t || 0)); if (lastT) await backfill(E, lastT); }
    await loadBrain(E); lastBrain = lastFull = Date.now(); save(E, true); lastSave = Date.now(); if (pushFails) { log(`[${ME}] ส่งผลขึ้น GitHub ไม่ได้ จึงยังไม่เป็นตัวจริง (ตรวจสิทธิ์ push / deploy key)`); E = null; pushFails = 0; return; } log(`[${ME}] เป็นตัวจริงแล้ว – เริ่มรัน engine`); };
  log(`engine id = ${ME}`);
  while (Date.now() < deadline && !stop) {
    if (!E) { // โหมดตัวสำรอง
      const L = PUSH ? remoteLease() : null;
      if (L === undefined) { log('ติดต่อ GitHub ไม่ได้ ลองใหม่ใน 30 วินาที'); await sleep(process.env.LEASE_TEST ? 2000 : 30000); continue; }
      if (canPreempt(L)) { log(`[${ME}] ลำดับความสำคัญสูงกว่า "${L.owner}" → ขอเป็นตัวจริงแทน`); await takeover(true); if (!E) { await sleep(60000); continue; } if (E.s.finished) break; continue; }
      if (heldByOther(L)) { if (n++ % 10 === 0) log(`[${ME}] ตัวสำรอง – "${L.owner}" กำลังรันอยู่ (อัปเดตล่าสุด ${Math.round((Date.now() - L.t) / 1000)} วินาทีก่อน)`); await sleep(process.env.LEASE_TEST ? 2000 : 30000); continue; }
      log(`[${ME}] ไม่มี engine อื่นทำงาน${L ? ` ("${L.owner}" เงียบไป ${Math.round((Date.now() - L.t) / 6e4)} นาที)` : ''} → รับช่วงต่อ`); await takeover(true); if (!E) { await sleep(60000); continue; } if (E.s.finished) break; continue; }
    if (Date.now() - lastBrain >= 5 * 6e4) { lastBrain = Date.now(); loadBrain(E); }
    const t0 = Date.now(), { out, fail } = await quotes(); failRun = fail >= Object.keys(SYMBOLS).length ? failRun + 1 : 0;
    if (failRun === 30) log('WARNING: ดึงราคาไม่ได้ต่อเนื่อง 30 รอบ');
    E.step(Date.now(), out); n++;
    if (E.errors.length) { E.errors.splice(0).forEach(e => log('STRATEGY ERROR', e)); }
    if (Date.now() - lastSave >= (process.env.LEASE_TEST ? 3000 : 60000) || E.s.finished) {
      if (PUSH && mustYield(remoteLease())) { log(`[${ME}] มี engine อื่นเป็นตัวจริงแล้ว → กลับไปเป็นตัวสำรอง`); E = null; n = 0; continue; } // ชนกัน: ตัวลำดับต่ำกว่าถอย
      const full = Date.now() - lastFull >= 10 * 6e4; save(E, full); if (pushFails >= 3) { log(`[${ME}] ส่งผลขึ้น GitHub ไม่ได้ 3 ครั้งติด → กลับไปเป็นตัวสำรอง`); E = null; pushFails = 0; n = 0; continue; } if (full) lastFull = Date.now(); lastSave = Date.now(); if (n % 30 < 6) log('saved | ticks', n, '| top', E.publicState().traders.slice(0, 3).map(t => t.name + ' ' + t.equity).join(', ')); }
    if (E.s.finished) { log('การแข่งขันจบแล้ว'); break; }
    await sleep(Math.max(500, CYCLE - (Date.now() - t0)));
  }
  if (E) save(E, true); log('exit');
})().catch(e => { console.error(e); process.exit(1); });
