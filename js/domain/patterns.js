// patterns.js — نقشات الملابس (خطوط طولية/عرضية، كاروهات، منقط، رسمة، مموه).
// منطق نقي بلا DOM: تعريف النقشات، تطبيع نقشة القطعة، خريطة SVG، وكشف النقشة
// من عيّنات الصورة (بروفايلات سطوع). الأيقونة بتتلون بلون القطعة + لون النقشة.

import { normalizeHex, rgbToHsl } from './colors.js';

// depth = العمق اللي محرك التناسق بيستخدمه (0 سادة، 1 خفيف، 2 جسور).
export const PATTERN_TYPES = [
  { id: 'none', label: 'سادة', depth: 0 },
  { id: 'striped', label: 'مخطط طولي', depth: 1 },
  { id: 'striped_h', label: 'مخطط عرضي', depth: 1 },
  { id: 'checked', label: 'كاروهات', depth: 2 },
  { id: 'dotted', label: 'منقط', depth: 1 },
  { id: 'print', label: 'برسمة', depth: 1 },
  { id: 'camo', label: 'مموه', depth: 2 },
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERN_TYPES.map((p) => [p.id, p]));

export function patternLabel(id) {
  return PATTERN_BY_ID[id]?.label || '';
}

export function patternDepth(id) {
  return PATTERN_BY_ID[id]?.depth || 0;
}

export function isPatternId(id) {
  return !!PATTERN_BY_ID[id] && id !== 'none';
}

// أغمق/أفتح نسخة من اللون — الافتراضي للون النقشة لو المستخدم ما اختارش.
export function defaultPatternHex(garmentHex) {
  const hex = normalizeHex(garmentHex);
  if (!hex) return '#F7F7F2';
  const { r, g, b } = {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
  const { l } = rgbToHsl({ r, g, b });
  return l > 0.55 ? '#25224D' : '#F7F7F2';
}

// نقشة القطعة كما هي محفوظة (تتسامح مع الحقول القديمة/الناقصة).
// النقشة الافتراضية بلون ثانوي محفوظ من الصورة، وإلا لون مشتق من لون القطعة.
export function patternOf(item) {
  const type = item?.patternType;
  if (!isPatternId(type)) return null;
  const hex = normalizeHex(item?.patternHex)
    || normalizeHex((item?.secondaryColors || [])[0]?.hex)
    || defaultPatternHex(item?.colorHex);
  const scale = [1, 1.6].includes(Number(item?.patternScale)) ? Number(item.patternScale) : 1;
  return { type, hex, scale };
}

// الحقول اللي بتتحفظ على القطعة من نقشة مختارة (أو سادة).
export function patternFields(pattern) {
  if (!pattern || !isPatternId(pattern.type)) {
    return { pattern: 0, patternType: null, patternHex: null, patternScale: 1 };
  }
  return {
    pattern: patternDepth(pattern.type),
    patternType: pattern.type,
    patternHex: normalizeHex(pattern.hex) || null,
    patternScale: [1, 1.6].includes(Number(pattern.scale)) ? Number(pattern.scale) : 1,
  };
}

// ---------- خريطة SVG ----------
// ترجع <defs><pattern id=...>...</pattern></defs>. الإحداثيات بوحدات
// viewBox الأيقونة 120×110؛ patternUnits userSpaceOnUse عشان الخطوط تفضل
// متصلة بين أجزاء الجسم المجاورة (كم/جسم/رقبة).
const TILE = 10;
export function patternTileSize(scale) {
  return scale >= 1.6 ? TILE * 1.6 : TILE;
}

export function patternDefs(id, type, scale = 1) {
  const t = patternTileSize(scale);
  const half = t / 2;
  const bg = `<rect width="${t}" height="${t}" fill="var(--garment)"/>`;
  const ink = (inner) => `<g fill="var(--garment-pattern)">${inner}</g>`;
  let tile = '';
  switch (type) {
    case 'striped':
      tile = bg + ink(`<rect width="${half}" height="${t}"/>`);
      break;
    case 'striped_h':
      tile = bg + ink(`<rect width="${t}" height="${half}"/>`);
      break;
    case 'checked':
      tile = bg + ink(`<rect width="${half}" height="${t}" fill-opacity=".85"/><rect width="${t}" height="${half}" fill-opacity=".85"/>`);
      break;
    case 'dotted':
      tile = bg + ink(`<circle cx="${half}" cy="${half}" r="${t * 0.17}"/>`);
      break;
    case 'print':
      tile = bg + ink(`<rect x="${t * 0.18}" y="${t * 0.18}" width="${t * 0.28}" height="${t * 0.28}" transform="rotate(20 ${half} ${half})"/>`
        + `<circle cx="${t * 0.78}" cy="${t * 0.74}" r="${t * 0.13}"/>`);
      break;
    case 'camo':
      tile = bg + ink(`<ellipse cx="${t * 0.7}" cy="${t * 0.3}" rx="${t * 0.34}" ry="${t * 0.24}"/>`
        + `<ellipse cx="${t * 0.24}" cy="${t * 0.76}" rx="${t * 0.3}" ry="${t * 0.22}"/>`);
      break;
    default:
      return '';
  }
  return `<defs><pattern id="${id}" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="rotate(0)">${tile}</pattern></defs>`;
}

// ---------- الكشف من الصورة ----------
// بروفايلات سطوع: صفوف أفقية (بتكشف الخطوط الطولية) وأعمدة رأسية (بتكشف
// الخطوط العرضية). القيم 0..1. نقي ومُختبَر بدون canvas.
function seriesStats(values) {
  const v = (values || []).filter((x) => Number.isFinite(x));
  if (v.length < 8) return { range: 0, periods: 0, jumpFrac: 0 };
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const range = Math.max(...v) - Math.min(...v);
  if (range < 0.02) return { range, periods: 0, jumpFrac: 0 };
  const band = range * 0.12;
  let crossings = 0;
  let jumps = 0;
  let side = 0; // +1 فوق المتوسط، -1 تحته (هيستيريسيس عشان الضوضاء)
  for (let i = 0; i < v.length; i += 1) {
    if (v[i] > mean + band) { if (side === -1) crossings += 1; side = 1; }
    else if (v[i] < mean - band) { if (side === 1) crossings += 1; side = -1; }
    if (i > 0 && Math.abs(v[i] - v[i - 1]) > range * 0.2) jumps += 1;
  }
  return {
    range,
    periods: crossings / 2,
    jumpFrac: jumps / (v.length - 1),
  };
}

// نتيجة { id: type, confidence 0..1 }. العيّنات: مصفوفة بروفايلات ألوان
// [{r,g,b}] لكل صف/عمود في منطقة الوسط. الكشف على السطوع:
// خطوط = دورات منتظمة في محور واحد؛ كاروهات = دورات في الاتجاهين؛
// بقع/رسمة = تبدّل في السطوع من غير دورات منتظمة.
export function detectPatternFromProfiles({ rows = [], cols = [] } = {}) {
  const lum = (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  const axis = (profiles) => profiles.map((p) => seriesStats(p.map(lum)));
  const rx = axis(rows); // تغيّر على المحور الأفقي => خطوط طولية
  const cy = axis(cols); // تغيّر على المحور الرأسي => خطوط عرضية
  const avg = (arr, key) => (arr.length ? arr.reduce((s, x) => s + x[key], 0) / arr.length : 0);
  const xP = avg(rx, 'periods');
  const yP = avg(cy, 'periods');
  const xR = avg(rx, 'range');
  const yR = avg(cy, 'range');
  const xJ = avg(rx, 'jumpFrac');
  const yJ = avg(cy, 'jumpFrac');
  const periodic = (p, r) => p >= 2 && r > 0.15;

  if (periodic(xP, xR) && periodic(yP, yR)) {
    return { id: 'checked', confidence: Math.min(1, 0.6 + Math.min(xP, yP) / 20) };
  }
  if (periodic(xP, xR) && yP < 1.5) {
    return { id: 'striped', confidence: Math.min(1, 0.6 + xP / 20) };
  }
  if (periodic(yP, yR) && xP < 1.5) {
    return { id: 'striped_h', confidence: Math.min(1, 0.6 + yP / 20) };
  }
  // بقع متفرقة عالية التباين في الاتجاهين بلا دورات منتظمة => منقط/رسمة.
  const busy = xR > 0.15 && yR > 0.15 && (xJ + yJ) / 2 > 0.06;
  if (busy) return { id: 'dotted', confidence: 0.45 };
  if (xR > 0.12 || yR > 0.12) return { id: 'print', confidence: 0.4 };
  return { id: 'none', confidence: 1 - Math.max(xR, yR) };
}

// لون النقشة المقترح من الصورة: تاني لون مختلف عن اللون الأساسي بمسافة Lab.
export function suggestPatternHex(colors = [], garmentHex) {
  const main = normalizeHex(garmentHex);
  for (const c of colors || []) {
    const hex = normalizeHex(c?.hex);
    if (!hex || hex === main) continue;
    return hex;
  }
  return defaultPatternHex(main);
}
