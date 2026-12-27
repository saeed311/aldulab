// مشتقات سجل اللبس والإهمال (§8.2، ALG-52/57). السجل مصدر الحقيقة الوحيد؛
// لا عدّاد مخزّن على القطعة. منطق نقي: اليوم يمرَّر من الخارج.

import { defaultDefinitions, findDefinition, statusAvailable } from './definitions.js';

const seedWorlds = Object.fromEntries(defaultDefinitions().worlds.map((w) => [w.id, w]));

// مفتاح يوم محلي YYYY-MM-DD.
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const parseKey = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
};

// فرق أيام تقويمية بين مفتاحين (b - a). لبس اليوم صفر وأمس واحد.
export function daysBetween(a, b) {
  if (!a || !b) return null;
  return Math.round((parseKey(b) - parseKey(a)) / 86400000);
}

// فترة إهمال عالم القطعة: إعداد صريح يغلب تعريف العالم يغلب البذرة.
export function neglectPeriodFor(item, settings = {}) {
  const fromSettings = settings?.neglectDays?.[item?.world];
  if (Number.isFinite(fromSettings) && fromSettings > 0) return fromSettings;
  const fromDefs = findDefinition(settings?.definitions, 'worlds', item?.world)?.neglectDays;
  if (Number.isFinite(fromDefs) && fromDefs > 0) return fromDefs;
  return seedWorlds[item?.world]?.neglectDays ?? 14;
}

export function itemWearDates(itemId, wearLog) {
  const dates = [];
  for (const entry of wearLog || []) {
    if (entry && Array.isArray(entry.itemIds) && entry.itemIds.includes(itemId) && entry.date) {
      dates.push(entry.date);
    }
  }
  return dates.sort();
}

// مشتقات قطعة واحدة. costPerWear null بلا سعر أو بلا لبسة (شرطة لا صفر).
export function deriveItemStats(item, wearLog, today = todayKey(), settings = {}) {
  const dates = itemWearDates(item.id, wearLog);
  const wearCount = dates.length;
  const lastWorn = wearCount ? dates[dates.length - 1] : null;
  const daysSince = lastWorn ? Math.max(0, daysBetween(lastWorn, today)) : null;
  const createdKey = item.createdAt ? todayKey(new Date(item.createdAt)) : today;
  const ageDays = Math.max(0, daysBetween(createdKey, today) ?? 0);
  const period = neglectPeriodFor(item, settings);
  const neverWorn = wearCount === 0;
  const neglectRatio = neverWorn ? ageDays / period : daysSince / period;
  const isNeglected = neverWorn ? ageDays >= 7 : daysSince >= period;
  const avgInterval = wearCount >= 2
    ? daysBetween(dates[0], dates[dates.length - 1]) / (wearCount - 1)
    : null;
  const costPerWear = Number.isFinite(item.price) && item.price > 0 && wearCount >= 1
    ? item.price / wearCount : null;
  return {
    wearCount, lastWorn, daysSince, neglectRatio, neverWorn, costPerWear,
    ageDays, avgInterval, neglectPeriod: period, isNeglected,
    firstWorn: wearCount ? dates[0] : null,
  };
}

// منسيات تستاهل فرصة (ALG-57): متاحة فقط، بلا تأجيل سارٍ، مرتبة بالنسبة
// ثم الأيام ثم المعرف. كل عنصر نسخة من القطعة مع stats مرفقة.
export function neglectedItems(items, wearLog, today = todayKey(), settings = {}) {
  const defs = settings?.definitions;
  const out = [];
  for (const item of items || []) {
    if (!statusAvailable(item.status, defs)) continue;
    if (item.neglectDismissedUntil && item.neglectDismissedUntil > today) continue;
    const stats = deriveItemStats(item, wearLog, today, settings);
    if (!stats.isNeglected) continue;
    out.push({ ...item, stats });
  }
  const effectiveDays = (x) => (x.stats.neverWorn ? x.stats.ageDays : x.stats.daysSince);
  out.sort((a, b) => (b.stats.neglectRatio - a.stats.neglectRatio)
    || (effectiveDays(b) - effectiveDays(a))
    || String(a.id).localeCompare(String(b.id)));
  return out;
}

// ملخص تدوير الدولاب للإحصائيات؛ كل رقم مشتق من السجل وحده.
export function rotationSummary(items, wearLog, today = todayKey(), settings = {}) {
  const list = (items || []).filter((it) => it.status !== 'archived');
  const log = wearLog || [];
  const wornIds30 = new Set();
  let wearsLast30 = 0;
  for (const entry of log) {
    const d = daysBetween(entry.date, today);
    if (d !== null && d >= 0 && d < 30) {
      wearsLast30 += 1;
      for (const id of entry.itemIds || []) wornIds30.add(id);
    }
  }
  const wornInWardrobe = list.filter((it) => wornIds30.has(it.id)).length;

  const byWorld = {};
  const byCategory = {};
  const byColor = {};
  let neverWorn = 0;
  for (const item of list) {
    byWorld[item.world] = (byWorld[item.world] || 0) + 1;
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    if (item.colorName) byColor[item.colorName] = (byColor[item.colorName] || 0) + 1;
    if (deriveItemStats(item, log, today, settings).neverWorn) neverWorn += 1;
  }

  // سلسلة تسجيل: أيام متتالية فيها سجل حتى اليوم أو أمس.
  const loggedDays = new Set(log.map((e) => e.date));
  let streak = 0;
  let cursor = today;
  if (!loggedDays.has(cursor)) {
    const y = new Date(parseKey(today) - 86400000);
    cursor = todayKey(new Date(y.getUTCFullYear(), y.getUTCMonth(), y.getUTCDate()));
  }
  while (loggedDays.has(cursor)) {
    streak += 1;
    const prev = new Date(parseKey(cursor) - 86400000);
    cursor = todayKey(new Date(prev.getUTCFullYear(), prev.getUTCMonth(), prev.getUTCDate()));
  }

  return {
    total: list.length,
    totalWears: log.length,
    wearsLast30,
    wornLast30: wornInWardrobe,
    wornRatio30: list.length ? wornInWardrobe / list.length : 0,
    neverWorn,
    neglected: neglectedItems(list, log, today, settings).length,
    byWorld, byCategory, byColor,
    streak,
  };
}

// توافق اسم مع خطة §13.2.
export const wardrobeStats = rotationSummary;

export function daysLabel(days) {
  if (days === null || days === undefined) return 'لسه ما اتلبستش';
  if (days === 0) return 'اتلبست النهاردة';
  if (days === 1) return 'اتلبست امبارح';
  if (days === 2) return 'من يومين';
  return `من ${days} يوم`;
}
