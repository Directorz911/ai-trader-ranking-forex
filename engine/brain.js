'use strict';
// ตรวจและจำกัดค่าของไฟล์มุมมอง (brain/apex.json) ก่อนให้ engine ใช้
const { SYMBOLS } = require('./config');
function validBrain(j) { if (!j || typeof j !== 'object' || !(j.updated > 0) || !j.views || typeof j.views !== 'object') return null; const views = {};
  for (const k in SYMBOLS) { const v = j.views[k]; if (v && Number.isFinite(+v.bias)) views[k] = { bias: Math.max(-2, Math.min(2, Math.round(+v.bias))), why: String(v.why || '').slice(0, 300) }; }
  return { updated: +j.updated, validHours: Math.max(1, Math.min(24, +j.validHours || 8)), regime: String(j.regime || 'neutral').slice(0, 30), summary: String(j.summary || '').slice(0, 1200), riskMult: Math.max(0.3, Math.min(1.5, +j.riskMult || 1)), views,
    avoid: (Array.isArray(j.avoid) ? j.avoid : []).filter(a => a && a.from > 0 && a.to > a.from && Array.isArray(a.ccy)).slice(0, 40).map(a => ({ from: +a.from, to: +a.to, ccy: a.ccy.map(String).slice(0, 8), why: String(a.why || '').slice(0, 120) })) }; }
module.exports = { validBrain };
