// محرك اقتراح الأطقم (§7، ALG-19..ALG-48). منطق نقي حتمي: لا DOM ولا تخزين
// ولا ساعة نظام؛ today من السياق. الدرجة 100 بأوزان قابلة للتعديل مطبّعة.

import { outfitColorScore, colorMeta, pairHarmony, hexToHsl, ROLE_AREA_WEIGHT } from './colors.js';
import { normalizeWeights, statusAvailable, findDefinition } from './definitions.js';
import {
  structuresFor, allowedInWorld, seasonFits, roleFor, ROLE_NAMES, ROLE_ORDER,
} from './rules.js';
import { daysBetween, neglectPeriodFor, todayKey } from './rotation.js';

export const COMPONENT_CEILINGS = {
  neglect: 30, antiRepeat: 25, color: 25, context: 10, preferences: 10,
};

// مفتاح تركيبة من معرفات القطع الأساسية مرتبة ومفصولة بـ |.
export function outfitKey(itemIds) {
  return [...(itemIds || [])].sort().join('|');
}

// تحويل مكونات خام (بسقوفها الافتراضية) إلى نقاط موزونة (ALG-41/43).
export function weightedScore(rawComponents, weights) {
  const { effective } = normalizeWeights(weights);
  const components = {};
  let score = 0;
  for (const key of Object.keys(COMPONENT_CEILINGS)) {
    const raw = Math.max(0, Math.min(COMPONENT_CEILINGS[key], rawComponents?.[key] ?? 0));
    components[key] = effective[key] * (raw / COMPONENT_CEILINGS[key]);
    score += components[key];
  }
  return { score, components, effectiveWeights: effective };
}

const REPEAT_STRENGTH = { light: 0.6, normal: 1.0, strict: 1.6 };

function repeatStrength(settings) {
  const v = settings?.repeatStrength;
  if (Number.isFinite(v)) return v;
  return REPEAT_STRENGTH[v] ?? 1.0;
}

// --- قواعد شخصية ---
function payloadItemIds(payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload.itemIds)) return payload.itemIds.filter(Boolean);
  const ids = [payload.itemIdA, payload.itemIdB, payload.itemId].filter(Boolean);
  return [...new Set(ids)];
}

function ruleApplies(rule, context) {
  const scope = rule?.payload?.scope;
  if (!scope || typeof scope !== 'object') return true;
  if (Array.isArray(scope.worlds) && scope.worlds.length && !scope.worlds.includes(context.world)) return false;
  if (Array.isArray(scope.occasions) && scope.occasions.length && !scope.occasions.includes(context.occasion)) return false;
  if (Array.isArray(scope.weathers) && scope.weathers.length && !scope.weathers.includes(context.weather)) return false;
  return true;
}

function parseRules(rules, context) {
  const parsed = {
    forbiddenColors: [], forbiddenItemPairs: [], favorites: new Set(),
    mustTogether: [], soft: [],
  };
  for (const rule of rules || []) {
    if (!rule || rule.disabled || rule.enabled === false) continue;
    if (!ruleApplies(rule, context)) continue;
    const p = rule.payload || {};
    switch (rule.type) {
      case 'forbidden_colors': {
        const a = p.colorA || p.colors?.[0];
        const b = p.colorB || p.colors?.[1];
        if (a && b) parsed.forbiddenColors.push({ a, b, rule });
        break;
      }
      case 'forbidden_items': {
        const ids = payloadItemIds(p);
        for (let i = 0; i < ids.length; i += 1) {
          for (let j = i + 1; j < ids.length; j += 1) {
            parsed.forbiddenItemPairs.push({ a: ids[i], b: ids[j], rule });
          }
        }
        break;
      }
      case 'favorite':
      case 'favorite_item':
        for (const id of payloadItemIds(p)) parsed.favorites.add(id);
        break;
      case 'must_together': {
        const ids = payloadItemIds(p);
        if (ids.length >= 2) {
          parsed.mustTogether.push({
            ids, direction: p.direction === 'one-way' ? 'one-way' : 'both', rule,
          });
        }
        break;
      }
      case 'prefer':
      case 'avoid': {
        const ids = payloadItemIds(p);
        if (ids.length) {
          parsed.soft.push({
            ids, sign: rule.type === 'prefer' ? 1 : -1,
            strength: Math.max(1, Math.min(3, p.strength || 1)), rule,
          });
        }
        break;
      }
      default:
        break;
    }
  }
  return parsed;
}

function targetFormality(context, defs) {
  if (context.world === 'home' || context.world === 'inner') return 1;
  if (context.world === 'sport') return 2;
  const occ = findDefinition(defs, 'occasions', context.occasion);
  return occ && Number.isFinite(occ.formality) ? occ.formality : 2;
}

const ROLE_LABEL = { ...ROLE_NAMES, shoes: 'حذاء' };

export function suggestOutfits({ items, wearLog = [], rules = [], settings = {}, context = {} } = {}) {
  const ctx = {
    world: context.world || 'outing',
    weather: context.weather || 'mild',
    occasion: context.occasion || 'casual',
    today: context.today || todayKey(),
    lockedItemIds: context.lockedItemIds || [],
    excludeOutfitKeys: new Set(context.excludeOutfitKeys || []),
    savedOutfits: context.savedOutfits || [],
    count: context.count || 3,
    skipReasons: !!context.skipReasons,
  };
  const defs = settings.definitions;
  const allItems = (items || []).filter(Boolean);
  const byId = new Map(allItems.map((it) => [it.id, it]));
  const roleOf = (it) => it.role || roleFor(it.category, it.subcategory, defs);
  const parsed = parseRules(rules, ctx);
  const S = repeatStrength(settings);

  // --- مشتقات لكل قطعة مرة واحدة ---
  const wearDates = new Map();
  const outfitLastWorn = new Map();
  const savedWearCount = new Map();
  for (const entry of wearLog || []) {
    if (!entry) continue;
    for (const id of entry.itemIds || []) {
      if (!wearDates.has(id)) wearDates.set(id, []);
      wearDates.get(id).push(entry.date);
    }
    if (entry.outfitId) savedWearCount.set(entry.outfitId, (savedWearCount.get(entry.outfitId) || 0) + 1);
    const coreKey = outfitKey((entry.itemIds || []).filter((id) => {
      const it = byId.get(id);
      return !it || roleOf(it) !== 'accessory';
    }));
    if (coreKey) {
      const prev = outfitLastWorn.get(coreKey);
      if (!prev || entry.date > prev) outfitLastWorn.set(coreKey, entry.date);
    }
  }
  const wearCountOf = (it) => (wearDates.get(it.id) || []).length;
  const categoryAvg = new Map();
  {
    const groups = new Map();
    for (const it of allItems) {
      if (it.status === 'archived') continue;
      const key = `${it.world}|${it.category}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(wearCountOf(it));
    }
    for (const [key, counts] of groups) {
      categoryAvg.set(key, counts.reduce((s, c) => s + c, 0) / counts.length);
    }
  }

  const statsOf = new Map();
  for (const it of allItems) {
    const dates = (wearDates.get(it.id) || []).slice().sort();
    const lastWorn = dates.length ? dates[dates.length - 1] : null;
    const daysSince = lastWorn ? Math.max(0, daysBetween(lastWorn, ctx.today)) : null;
    const createdKey = it.createdAt ? todayKey(new Date(it.createdAt)) : ctx.today;
    const ageDays = Math.max(0, daysBetween(createdKey, ctx.today) ?? 0);
    const period = neglectPeriodFor(it, settings);

    // إهمال فردي من 30 (ALG-24/25)
    let agePart;
    if (daysSince === null) agePart = 22 * Math.min(1, 0.5 + 0.5 * (ageDays / 7));
    else agePart = 22 * (Math.min(daysSince, 2 * period) / (2 * period));
    const avg = categoryAvg.get(`${it.world}|${it.category}`) ?? 0;
    const rarityPart = 8 * Math.max(0, Math.min(1, 1 - dates.length / (2 * Math.max(avg, 1))));
    const neglectPoints = agePart + rarityPart;

    // منع تكرار فردي من 25 (ALG-26)
    const penalty = daysSince === null ? 0 : S * 18 * Math.max(0, 1 - daysSince / 7);
    const antiRepeatPoints = Math.max(0, 25 - penalty);

    const meta = colorMeta(it.colorName, defs);
    const versatility = meta.neutral ? 1.0 : ((it.pattern || 0) === 2 ? 0.4 : 0.7);
    // بيانات محسوبة مرة واحدة حتى لا تتكرر في كل تركيبة (ميزانية TEST-126).
    const seasonDef = findDefinition(defs, 'seasons', it.season);
    const affinity = seasonDef ? seasonDef.weather
      : (it.season === 'summer' ? 'hot' : it.season === 'winter' ? 'cold' : 'all');
    const seasonValue = !seasonFits(it, ctx.weather, defs) ? 0
      : (affinity === 'all' || affinity === ctx.weather ? 1 : 0.7);

    statsOf.set(it.id, {
      wearCount: dates.length, lastWorn, daysSince, ageDays, period,
      neglectPoints, antiRepeatPoints, versatility,
      meta, hsl: hexToHsl(it.colorHex || meta.hex || '#808080'),
      areaWeight: ROLE_AREA_WEIGHT[roleOf(it)] ?? 0.20,
      formality: it.formality || 2, seasonValue,
      secondaryMetas: (it.secondaryColors || []).map((c) => colorMeta(c.name, defs)),
    });
  }

  // --- القفل اليدوي (ALG-21) ---
  const lockedUnavailable = [];
  const lockedItems = [];
  const lockedIds = new Set(ctx.lockedItemIds);
  const structures = structuresFor(ctx.world, ctx.weather, defs);
  const structureRoles = new Set(structures.flatMap((s) => [...s.required, ...s.optional]));
  const lockedRolesSeen = new Map();
  for (const id of ctx.lockedItemIds) {
    const item = byId.get(id);
    if (!item) {
      lockedUnavailable.push({ itemId: id, reason: 'القطعة المقفولة مش موجودة في الدولاب' });
      continue;
    }
    if (!statusAvailable(item.status, defs)) {
      const st = findDefinition(defs, 'statuses', item.status);
      lockedUnavailable.push({
        itemId: id,
        reason: `«${item.name}» حالتها ${st?.name || item.status}، فك القفل أو اختار غيرها`,
      });
      continue;
    }
    if (!allowedInWorld(item, ctx.world)) {
      lockedUnavailable.push({
        itemId: id,
        reason: `«${item.name}» مش مسموح لها تدخل عالم ${ctx.world}، فك القفل أو وسّع عالمها من تفاصيلها`,
      });
      continue;
    }
    const role = roleOf(item);
    if (role !== 'accessory' && !structureRoles.has(role)) {
      lockedUnavailable.push({
        itemId: id,
        reason: `دور ${ROLE_LABEL[role] || role} لا يدخل طقم العالم ده، فك القفل أو اختار غيرها`,
      });
      continue;
    }
    if (role !== 'accessory' && lockedRolesSeen.has(role)) {
      lockedUnavailable.push({
        itemId: id,
        reason: `قفلت قطعتين لدور ${ROLE_LABEL[role] || role}، فك قفل واحدة منهما`,
      });
      continue;
    }
    lockedRolesSeen.set(role, item);
    lockedItems.push(item);
  }
  // تعارض المقفل مع قاعدة منع صلبة أو لازم-مع-بعض غير متاح.
  if (!lockedUnavailable.length && lockedItems.length) {
    const lockedSet = new Set(lockedItems.map((i) => i.id));
    for (const pair of parsed.forbiddenItemPairs) {
      if (lockedSet.has(pair.a) && lockedSet.has(pair.b)) {
        lockedUnavailable.push({
          itemId: pair.b,
          reason: 'القطعتان المقفولتان ممنوع جمعهما بقاعدة شخصية، فك القفل أو عدّل القاعدة',
        });
      }
    }
    for (const pair of parsed.forbiddenColors) {
      const names = lockedItems.map((i) => i.colorName);
      if (names.includes(pair.a) && names.includes(pair.b) && pair.a !== pair.b) {
        lockedUnavailable.push({
          itemId: lockedItems.find((i) => i.colorName === pair.b)?.id,
          reason: `قاعدة شخصية تمنع جمع ${pair.a} و${pair.b}، فك القفل أو عدّل القاعدة`,
        });
      }
    }
  }
  if (!lockedUnavailable.length && lockedItems.length) {
    const lockedSet = new Set(lockedItems.map((i) => i.id));
    for (const must of parsed.mustTogether) {
      const lockedSide = must.ids.filter((id) => lockedSet.has(id));
      const trigger = must.direction === 'both' ? lockedSide.length > 0 : lockedSet.has(must.ids[0]);
      if (!trigger) continue;
      for (const partnerId of must.ids) {
        if (lockedSet.has(partnerId)) continue;
        const partner = byId.get(partnerId);
        const usable = partner && statusAvailable(partner.status, defs)
          && allowedInWorld(partner, ctx.world);
        if (!usable) {
          lockedUnavailable.push({
            itemId: lockedSide[0] || must.ids[0],
            reason: `«${partner?.name || 'رفيق القطعة المقفولة'}» لازم ييجي مع القطعة المقفولة بقاعدة «لازم مع بعض» وهو غير متاح النهاردة، فك القفل أو عدّل القاعدة`,
          });
        }
      }
    }
  }
  if (lockedUnavailable.length) {
    return { outfits: [], missingRoles: [], lockedUnavailable, truncated: false };
  }
  const lockedCore = lockedItems.filter((i) => roleOf(i) !== 'accessory');
  const lockedAccessories = lockedItems.filter((i) => roleOf(i) === 'accessory');

  // --- مرشحات صلبة وبرك الأدوار (ALG-19/22) ---
  const target = targetFormality(ctx, defs);
  const eligible = (it) => statusAvailable(it.status, defs)
    && allowedInWorld(it, ctx.world)
    && (lockedIds.has(it.id) || seasonFits(it, ctx.weather, defs));

  const poolFor = (role) => {
    const lockedForRole = lockedCore.find((i) => roleOf(i) === role);
    if (lockedForRole) return [lockedForRole];
    const candidates = allItems.filter((it) => roleOf(it) === role && eligible(it) && !lockedIds.has(it.id));
    if (candidates.length <= 10) return candidates;
    const byIndividual = [...candidates].sort((a, b) => {
      const sa = statsOf.get(a.id); const sb = statsOf.get(b.id);
      return (sb.neglectPoints + sb.antiRepeatPoints) - (sa.neglectPoints + sa.antiRepeatPoints)
        || String(a.id).localeCompare(String(b.id));
    }).slice(0, 6);
    const byVersatility = [...candidates].sort((a, b) => {
      const sa = statsOf.get(a.id); const sb = statsOf.get(b.id);
      const va = 10 * sa.versatility + (3 - Math.abs((a.formality || 2) - target));
      const vb = 10 * sb.versatility + (3 - Math.abs((b.formality || 2) - target));
      return vb - va || String(a.id).localeCompare(String(b.id));
    }).slice(0, 4);
    const union = new Map();
    for (const it of [...byIndividual, ...byVersatility]) union.set(it.id, it);
    return [...union.values()].slice(0, 10);
  };

  const pools = new Map();
  const getPool = (role) => {
    if (!pools.has(role)) pools.set(role, poolFor(role));
    return pools.get(role);
  };

  // هياكل متوافقة مع المقفل: كل دور مقفل داخل الهيكل، ولا قطعة واحدة مع منفصل مقفل.
  const lockedRoleSet = new Set(lockedCore.map(roleOf));
  const compatibleStructures = structures.filter((s) => {
    const roles = new Set([...s.required, ...s.optional]);
    return [...lockedRoleSet].every((r) => roles.has(r));
  });
  const usableStructures = compatibleStructures.length ? compatibleStructures : structures;

  // اختيار هياكل قابلة للاكتمال، وإلا الأقرب للنقص الصريح (ALG-40).
  const structureMissing = (s) => s.required.filter((r) => getPool(r).length === 0);
  const completeStructures = usableStructures.filter((s) => structureMissing(s).length === 0);
  let missingRoles = [];
  let activeStructures;
  let partial = false;
  if (completeStructures.length) {
    activeStructures = completeStructures;
  } else {
    partial = true;
    const ranked = [...usableStructures].sort((a, b) => structureMissing(a).length - structureMissing(b).length);
    activeStructures = ranked.slice(0, 1);
    missingRoles = structureMissing(activeStructures[0]).map((role) => ({
      role, name: ROLE_LABEL[role] || role, reason: missingReason(role),
    }));
  }

  function missingReason(role) {
    const label = ROLE_LABEL[role] || role;
    const withRole = allItems.filter((it) => roleOf(it) === role && it.status !== 'archived');
    if (!withRole.length) return `ما عندكش ${label} لسه`;
    const inWorld = withRole.filter((it) => allowedInWorld(it, ctx.world));
    if (!inWorld.length) return `اللي عندك من ${label} مش مسموح له يدخل العالم ده`;
    const available = inWorld.filter((it) => statusAvailable(it.status, defs));
    if (!available.length) {
      const statusNames = [...new Set(inWorld.map((it) => findDefinition(defs, 'statuses', it.status)?.name || it.status))];
      return `كل ${label} في: ${statusNames.join('، ')}`;
    }
    const inSeason = available.filter((it) => seasonFits(it, ctx.weather, defs));
    if (!inSeason.length) return `المتاح من ${label} موسمه لا يناسب جو النهاردة`;
    return `مفيش ${label} متاح النهاردة`;
  }

  // --- تقييم تركيبة ---
  const savedSets = ctx.savedOutfits.map((o) => ({
    id: o.id,
    ids: new Set((o.slots || []).map((s) => s.itemId).filter((id) => {
      const it = byId.get(id);
      return !it || roleOf(it) !== 'accessory';
    })),
  })).filter((s) => s.ids.size);


  // نقاط لون سريعة ببيانات محسوبة مسبقًا؛ تطابق outfitColorScore وتُختبر
  // بالأمثلة العددية نفسها في §7.9.
  const scratchShares = [0, 0, 0, 0, 0, 0];
  function fastColorPoints(coreItems) {
    const n = coreItems.length;
    let totalW = 0;
    for (const it of coreItems) totalW += statsOf.get(it.id).areaWeight;
    const shares = scratchShares;
    const famNames = []; const famShares = [];
    let neutralShare = 0; let distinctShare = 0;
    const distinctFamilies = [];
    let minL = Infinity; let maxL = -Infinity;
    let distinctCount = 0;
    let warmShare = 0; let coolShare = 0; let neutralTempShare = 0;
    let hasWarm = false; let hasCool = false;
    let bold = 0; let lightCount = 0; let lightType = null; let lightMixed = false;
    let patternedCount = 0;
    coreItems.forEach((it, i) => {
      const st = statsOf.get(it.id);
      const share = st.areaWeight / totalW;
      shares[i] = share;
      const fam = st.meta.family || st.meta.name;
      const fi = famNames.indexOf(fam);
      if (fi >= 0) famShares[fi] += share;
      else { famNames.push(fam); famShares.push(share); }
      if (st.meta.neutral) neutralShare += share;
      else {
        distinctShare += share;
        distinctCount += 1;
        if (!distinctFamilies.includes(fam)) distinctFamilies.push(fam);
        if (st.meta.temperature === 'warm') { warmShare += share; hasWarm = true; }
        else if (st.meta.temperature === 'cool') { coolShare += share; hasCool = true; }
        else neutralTempShare += share;
      }
      if (st.hsl.l < minL) minL = st.hsl.l;
      if (st.hsl.l > maxL) maxL = st.hsl.l;
      if ((it.pattern || 0) > 0) {
        patternedCount += 1;
        if (it.pattern === 2) bold += 1;
        else {
          lightCount += 1;
          const t = it.patternType || '';
          if (lightType === null) lightType = t;
          else if (lightType !== t) lightMixed = true;
        }
      }
    });
    let distinctPart;
    if (distinctFamilies.length <= 1) distinctPart = 6;
    else if (distinctFamilies.length === 2) distinctPart = distinctShare <= 0.45 ? 5 : 3.5;
    else if (distinctFamilies.length === 3) distinctPart = 1.5;
    else distinctPart = 0;

    let tempPart;
    if (distinctCount <= 1 || !(hasWarm && hasCool)) tempPart = 4;
    else {
      const dominant = Math.max(warmShare, coolShare, neutralTempShare);
      if (distinctShare > 0 && dominant / distinctShare >= 0.80) tempPart = 4;
      else if (neutralShare >= 0.40) tempPart = 3;
      else tempPart = 1;
    }

    let pairPart;
    if (n === 1) pairPart = 5;
    else {
      let num = 0; let den = 0;
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          const a = statsOf.get(coreItems[i].id); const b = statsOf.get(coreItems[j].id);
          let harmony;
          if (a.meta.neutral || b.meta.neutral || a.hsl.s < 0.15 || b.hsl.s < 0.15) harmony = 1.0;
          else {
            let delta = Math.abs(a.hsl.h - b.hsl.h) % 360;
            if (delta > 180) delta = 360 - delta;
            if (delta <= 30) harmony = 0.95;
            else if (delta <= 70) harmony = 0.80;
            else if (delta >= 110 && delta <= 130) harmony = 0.65;
            else if (delta >= 150) harmony = neutralShare >= 0.30 ? 0.85 : 0.60;
            else harmony = 0.45;
          }
          const w = Math.sqrt(shares[i] * shares[j]);
          num += w * harmony; den += w;
        }
      }
      pairPart = den > 0 ? 6 * (num / den) : 5;
    }

    famShares.sort((a, b) => b - a);
    const ratioPart = 4 * Math.max(0, 1 - (Math.abs((famShares[0] || 0) - 0.60)
      + Math.abs((famShares[1] || 0) - 0.30) + Math.abs((famShares[2] || 0) - 0.10)) / 1.2);
    const contrastPart = 0.4 + 1.6 * Math.min((maxL - minL) / 0.35, 1);

    let hasSecondary = false; let hasEcho = false;
    coreItems.forEach((it, i) => {
      for (const secMeta of statsOf.get(it.id).secondaryMetas) {
        hasSecondary = true;
        const echoes = coreItems.some((other, j) => j !== i
          && statsOf.get(other.id).meta.family === secMeta.family);
        if (echoes) hasEcho = true;
      }
    });
    let patternPart = 2.4 + (!hasSecondary || hasEcho ? 0.6 : 0);
    if (bold >= 2) patternPart -= 2.0;
    else if (bold === 1 && lightCount >= 1) patternPart -= 0.8;
    else if (lightCount >= 2) patternPart -= lightMixed ? 0.4 : 0.8;
    if (patternedCount >= 3) patternPart -= 1.0;
    patternPart = Math.max(0, Math.min(3, patternPart));

    return distinctPart + tempPart + pairPart + ratioPart + contrastPart + patternPart;
  }

  function comboRejected(coreItems) {
    let minF = Infinity; let maxF = -Infinity;
    for (const it of coreItems) {
      const f = statsOf.get(it.id).formality;
      if (f < minF) minF = f;
      if (f > maxF) maxF = f;
    }
    if (maxF - minF > 2) {
      const lockedExtreme = coreItems.some((it) => lockedIds.has(it.id)
        && (statsOf.get(it.id).formality === maxF || statsOf.get(it.id).formality === minF));
      if (!lockedExtreme) return true;
    }
    if (ctx.weather === 'hot' && ctx.world === 'outing') {
      const outer = coreItems.find((i) => roleOf(i) === 'outer');
      if (outer && !lockedIds.has(outer.id)) return true;
    }
    if (parsed.forbiddenItemPairs.length || parsed.mustTogether.length) {
      const idSet = new Set(coreItems.map((i) => i.id));
      for (const pair of parsed.forbiddenItemPairs) {
        if (idSet.has(pair.a) && idSet.has(pair.b)) return true;
      }
      for (const must of parsed.mustTogether) {
        const present = must.ids.filter((id) => idSet.has(id));
        if (must.direction === 'both') {
          if (present.length > 0 && present.length < must.ids.length) return true;
        } else if (idSet.has(must.ids[0]) && !must.ids.slice(1).every((id) => idSet.has(id))) {
          return true;
        }
      }
    }
    for (const pair of parsed.forbiddenColors) {
      let countA = 0; let countB = 0;
      for (const it of coreItems) {
        if (it.colorName === pair.a) countA += 1;
        if (it.colorName === pair.b) countB += 1;
      }
      if (pair.a === pair.b ? countA >= 2 : (countA > 0 && countB > 0)) return true;
    }
    return false;
  }

  function scoreCombo(coreItems, structure) {
    const n = coreItems.length;
    let neglectSum = 0; let antiSum = 0;
    let minF = Infinity; let maxF = -Infinity; let madSum = 0; let seasonSum = 0;
    let hasOuter = false; let hasShoes = false; let hasSocks = false; let hasFavorite = false;
    for (const it of coreItems) {
      const st = statsOf.get(it.id);
      neglectSum += st.neglectPoints;
      antiSum += st.antiRepeatPoints;
      if (st.formality < minF) minF = st.formality;
      if (st.formality > maxF) maxF = st.formality;
      madSum += Math.abs(st.formality - target);
      seasonSum += st.seasonValue;
      const role = roleOf(it);
      if (role === 'outer') hasOuter = true;
      else if (role === 'shoes') hasShoes = true;
      else if (role === 'socks') hasSocks = true;
      if (parsed.favorites.has(it.id)) hasFavorite = true;
    }
    const neglect = n ? neglectSum / n : 0;
    let antiRepeat = n ? antiSum / n : 0;
    const key = outfitKey(coreItems.map((i) => i.id));
    const lastCombo = outfitLastWorn.get(key);
    if (lastCombo) {
      const dOutfit = Math.max(0, daysBetween(lastCombo, ctx.today));
      antiRepeat -= S * 10 * Math.max(0, 1 - dOutfit / 14);
    }
    antiRepeat = Math.max(0, Math.min(25, antiRepeat));

    const color = fastColorPoints(coreItems);

    // سياق (ALG-33)
    const closeness = 4 * Math.max(0, 1 - (n ? maxF - minF : 0) / 4);
    const occasionPart = 3 * Math.max(0, 1 - (n ? madSum / n : 0) / 3);
    const seasonPart = n ? 2 * (seasonSum / n) : 0;
    let completeness;
    if (ctx.world === 'outing') {
      completeness = ctx.weather === 'cold' ? (hasOuter ? 1 : 0)
        : ctx.weather === 'hot' ? (hasOuter ? 0.3 : 1) : 0.8;
    } else if (ctx.world === 'home') completeness = hasShoes ? 1 : 0.7;
    else if (ctx.world === 'inner') completeness = hasSocks ? 1 : 0.7;
    else if (ctx.world === 'sport') {
      completeness = structure.id === 'onepiece' ? 1 : (hasShoes ? 1 : 0.7);
    } else completeness = 0.8;
    const contextPoints = closeness + occasionPart + seasonPart + completeness;

    // تفضيلات (ALG-34/45)
    const idSet = (savedSets.length || parsed.soft.length)
      ? new Set(coreItems.map((i) => i.id)) : null;
    let preferences = hasFavorite ? 4 : 0;
    let savedPart = 0;
    for (const saved of savedSets) {
      const intersection = [...saved.ids].filter((id) => idSet.has(id)).length;
      const union = saved.ids.size + idSet.size - intersection;
      const jaccard = union ? intersection / union : 0;
      let part = 0;
      if (intersection === saved.ids.size && saved.ids.size === idSet.size) {
        part = 1.5 + 1.5 * Math.min(1, (savedWearCount.get(saved.id) || 0) / 3);
      } else if (jaccard >= 0.5) part = 1.0 * jaccard;
      if (part > savedPart) savedPart = part;
    }
    preferences += savedPart;
    const feedback = settings.feedback?.[key];
    if (feedback === 'like' || feedback === true || feedback === 'عجبني') preferences += 3;
    else if (feedback === 'dislike' || feedback === false || feedback === 'ما عجبنيش') preferences += 0;
    else preferences += 1.5;
    let softDelta = 0;
    for (const soft of parsed.soft) {
      const hit = soft.ids.length === 1
        ? idSet.has(soft.ids[0])
        : soft.ids.every((id) => idSet.has(id));
      if (hit) softDelta += soft.sign * 1.5 * soft.strength;
    }
    preferences += Math.max(-4, Math.min(4, softDelta));
    preferences = Math.max(0, Math.min(10, preferences));

    return {
      raw: { neglect, antiRepeat, color, context: contextPoints, preferences },
      key,
    };
  }

  // --- توليد التركيبات بحد أقصى (ALG-23) ---
  const effectiveWeights = normalizeWeights(settings.weights).effective;
  const effNeglect = effectiveWeights.neglect / 30;
  const effAnti = effectiveWeights.antiRepeat / 25;
  const effColor = effectiveWeights.color / 25;
  const effContext = effectiveWeights.context / 10;
  const effPref = effectiveWeights.preferences / 10;
  let truncated = false;
  const combos = [];
  // التنوع يحتاج أفضل 50 فقط؛ الاحتفاظ بأفضل 300 يوفّر ذاكرة وفرزًا.
  const keepLimit = ctx.count > 10 ? Infinity : 300;
  let worstKeptScore = -Infinity;
  let worstKeptIndex = -1;
  const considerCombo = (coreItems, structure) => {
    if (comboRejected(coreItems)) return;
    const { raw, key } = scoreCombo(coreItems, structure);
    if (ctx.excludeOutfitKeys.has(key)) return;
    const score = effNeglect * raw.neglect + effAnti * raw.antiRepeat
      + effColor * raw.color + effContext * raw.context + effPref * raw.preferences;
    if (combos.length >= keepLimit && score <= worstKeptScore) return;
    const entry = {
      items: [...coreItems], raw, key, score,
      structureId: structure.id,
      missing: partial ? missingRoles.map((m) => m.role) : [],
    };
    if (combos.length < keepLimit) {
      combos.push(entry);
      if (combos.length === keepLimit) {
        worstKeptIndex = 0;
        for (let i = 1; i < combos.length; i += 1) {
          if (combos[i].score < combos[worstKeptIndex].score) worstKeptIndex = i;
        }
        worstKeptScore = combos[worstKeptIndex].score;
      }
    } else {
      combos[worstKeptIndex] = entry;
      worstKeptIndex = 0;
      for (let i = 1; i < combos.length; i += 1) {
        if (combos[i].score < combos[worstKeptIndex].score) worstKeptIndex = i;
      }
      worstKeptScore = combos[worstKeptIndex].score;
    }
  };
  for (const structure of activeStructures) {
    const requiredRoles = structure.required.filter((r) => getPool(r).length > 0);
    const optionalRoles = partial ? [] : structure.optional.filter((r) => r !== 'accessory');
    const optionalVariants = [[]];
    for (const role of optionalRoles) {
      const mustInclude = lockedRoleSet.has(role);
      const next = [];
      for (const variant of optionalVariants) {
        if (!mustInclude) next.push(variant);
        if (getPool(role).length) next.push([...variant, role]);
      }
      optionalVariants.length = 0;
      optionalVariants.push(...next);
    }
    for (const variant of optionalVariants) {
      const roles = [...requiredRoles, ...variant];
      if (!roles.length) continue;
      let rolePools = roles.map((r) => getPool(r));
      let product = rolePools.reduce((sum, pool) => sum * pool.length, 1);
      while (product > 10000) {
        truncated = true;
        const biggest = rolePools.reduce((bi, pool, i) => (pool.length > rolePools[bi].length ? i : bi), 0);
        if (rolePools[biggest].length <= 1) break;
        rolePools = rolePools.map((pool, i) => (i === biggest ? pool.slice(0, pool.length - 1) : pool));
        product = rolePools.reduce((sum, pool) => sum * pool.length, 1);
      }
      const core = new Array(rolePools.length);
      const walk = (depth) => {
        if (depth === rolePools.length) {
          considerCombo(core, structure);
          return;
        }
        for (const item of rolePools[depth]) {
          core[depth] = item;
          walk(depth + 1);
        }
      };
      walk(0);
    }
  }

  // كسر تعادل حتمي (ALG-37)
  combos.sort((a, b) => {
    if (Math.abs(a.score - b.score) > 1e-9) return b.score - a.score;
    if (Math.abs(a.raw.neglect - b.raw.neglect) > 1e-9) return b.raw.neglect - a.raw.neglect;
    if (Math.abs(a.raw.antiRepeat - b.raw.antiRepeat) > 1e-9) return b.raw.antiRepeat - a.raw.antiRepeat;
    if (Math.abs(a.raw.color - b.raw.color) > 1e-9) return b.raw.color - a.raw.color;
    return a.key.localeCompare(b.key);
  });

  // تنوع البدائل (ALG-35): اشتراك قطعة أساسية واحدة كحد أقصى ثم إرخاء.
  let picked = [];
  for (const maxShare of [1, 2, Infinity]) {
    picked = [];
    const window = maxShare === Infinity ? combos : combos.slice(0, 50);
    for (const combo of window) {
      if (picked.length >= ctx.count) break;
      const ids = new Set(combo.items.map((i) => i.id));
      const ok = picked.every((p) => p.items.filter((i) => ids.has(i.id)).length <= maxShare);
      if (ok) picked.push(combo);
    }
    if (picked.length >= Math.min(ctx.count, combos.length)) break;
  }

  const outfits = picked.map((combo) => {
    const itemsSorted = [...combo.items, ...lockedAccessories]
      .sort((a, b) => ROLE_ORDER.indexOf(roleOf(a)) - ROLE_ORDER.indexOf(roleOf(b)));
    return {
      items: itemsSorted,
      score: combo.score,
      components: weightedScore(combo.raw, settings.weights).components,
      rawComponents: combo.raw,
      reasons: ctx.skipReasons ? [] : buildReasons(combo),
      key: combo.key,
      missing: combo.missing,
      complete: combo.missing.length === 0,
      structureId: combo.structureId,
    };
  });

  function buildReasons(combo) {
    combo.components = weightedScore(combo.raw, settings.weights).components;
    const signals = [];
    const core = combo.items;
    // كسر قفل لقاعدة يتصدر دائمًا.
    for (const item of core) {
      if (!lockedIds.has(item.id)) continue;
      if (!seasonFits(item, ctx.weather, defs)) {
        signals.push({ type: 'locked', weight: 100, text: `اخترت «${item.name}» بنفسك رغم إن موسمها لا يناسب جو النهاردة` });
      } else if (ctx.weather === 'hot' && roleOf(item) === 'outer' && ctx.world === 'outing') {
        signals.push({ type: 'locked', weight: 100, text: `اخترت «${item.name}» بنفسك رغم إن الجو حر` });
      }
    }
    const fs = core.map((i) => i.formality || 2);
    if (core.length > 1 && Math.max(...fs) - Math.min(...fs) > 2
      && core.some((i) => lockedIds.has(i.id))) {
      signals.push({ type: 'locked', weight: 99, text: 'اخترتها بنفسك رغم اختلاف الرسمية' });
    }
    // منسية أو لم تُلبس
    let bestNeglected = null;
    for (const item of core) {
      const st = statsOf.get(item.id);
      if (st.daysSince !== null && st.daysSince >= st.period) {
        if (!bestNeglected || st.daysSince > bestNeglected.st.daysSince) bestNeglected = { item, st };
      } else if (st.daysSince === null && st.ageDays >= 7) {
        if (!bestNeglected) bestNeglected = { item, st };
      }
    }
    if (bestNeglected) {
      const { item, st } = bestNeglected;
      signals.push({
        type: 'neglect',
        weight: 50 + combo.raw.neglect / 30,
        text: st.daysSince === null
          ? `«${item.name}» لسه ما اتلبسش من يوم ما ضفته من ${st.ageDays} يوم`
          : `«${item.name}» ما اتلبسش من ${st.daysSince} يوم`,
      });
    }
    const favorite = core.find((i) => parsed.favorites.has(i.id));
    if (favorite) {
      signals.push({ type: 'favorite', weight: 60 + combo.raw.preferences / 10, text: `«${favorite.name}» من مفضلاتك` });
    }
    if (combo.raw.color >= 20) {
      const colorReasons = outfitColorScore(core, defs).reasons;
      signals.push({
        type: 'color',
        weight: 40 + combo.raw.color / 25,
        text: colorReasons[0] || 'ألوانه ماشية مع بعض بهدوء',
      });
    }
    if (combo.raw.antiRepeat >= 23 && core.length) {
      signals.push({ type: 'antiRepeat', weight: 30 + combo.raw.antiRepeat / 25, text: 'ولا قطعة من دول اتلبست في آخر أسبوع' });
    }
    const expanded = core.find((i) => i.world !== ctx.world);
    if (expanded) {
      signals.push({ type: 'expanded', weight: 58, text: `«${expanded.name}» داخل الطقم لأنك سمحت له يدخل العالم ده` });
    }
    const feedback = settings.feedback?.[combo.key];
    if (feedback === 'like' || feedback === true || feedback === 'عجبني') {
      signals.push({ type: 'feedback', weight: 56, text: 'الطقم ده لابسته قبل كده وعجبك' });
    }

    signals.sort((a, b) => b.weight - a.weight);
    const reasons = [];
    const seenTypes = new Set();
    for (const signal of signals) {
      if (seenTypes.has(signal.type)) continue;
      seenTypes.add(signal.type);
      reasons.push(signal.text);
      if (reasons.length >= 2) break;
    }
    if (combo.missing.length) {
      const notes = missingRoles.map((m) => `ناقص ${m.name}: ${m.reason}`);
      return [...notes, ...reasons].slice(0, 3);
    }
    return reasons.length ? reasons : ['أقرب طقم متاح النهاردة من القطع النظيفة'];
  }

  return {
    outfits,
    missingRoles: partial ? missingRoles : [],
    lockedUnavailable: [],
    emptyReason: !outfits.length && !partial
      ? 'كل التركيبات الممكنة مرفوضة بقواعدك الشخصية أو فارق الرسمية أو استبعادات النهاردة'
      : null,
    truncated,
    effectiveWeights: normalizeWeights(settings.weights).effective,
  };
}

// عدّ أطقم ممكنة فوق عتبة لون، مع شرح الحساب (DATA-66، TEST-040).
export function countPossibleOutfits(items, { world = 'outing', weather = 'mild', threshold = 0.6, settings = {}, wearLog = [], rules = [] } = {}) {
  const result = suggestOutfits({
    items, wearLog, rules, settings,
    context: { world, weather, count: Number.MAX_SAFE_INTEGER, skipReasons: true },
  });
  // suggestOutfits يعيد بدائل متنوعة لا كل التركيبات؛ العدّ هنا تقريبي معلن.
  const counted = result.outfits.filter((o) => o.complete
    && outfitColorScore(o.items, settings.definitions).score01 >= threshold).length;
  return {
    count: counted,
    truncated: result.truncated,
    explanation: 'عدّ من أفضل التركيبات المتاحة النظيفة في العالم ده فوق عتبة تناسق اللون',
  };
}

// قطع تليق مع قطعة: متاحة، نفس العالم المسموح، دور مختلف، مرتبة بالتناسق والإهمال.
export function complementsFor(item, items, limit = 5, settings = {}, wearLog = [], today = todayKey()) {
  if (!item) return [];
  const defs = settings.definitions;
  const roleOf = (it) => it.role || roleFor(it.category, it.subcategory, defs);
  const out = [];
  for (const other of items || []) {
    if (other.id === item.id || roleOf(other) === roleOf(item)) continue;
    if (!statusAvailable(other.status, defs)) continue;
    if (!allowedInWorld(other, item.world)) continue;
    const harmony = pairHarmony(item, other, 0.5, defs);
    const dates = (wearLog || []).filter((e) => (e.itemIds || []).includes(other.id)).map((e) => e.date).sort();
    const daysSince = dates.length ? Math.max(0, daysBetween(dates[dates.length - 1], today)) : null;
    const neglectBoost = daysSince === null ? 0.2 : Math.min(0.3, daysSince / 100);
    out.push({
      item: other,
      score: harmony + neglectBoost,
      reason: harmony >= 0.95 ? 'لونه يمشي معاها على طول'
        : harmony >= 0.8 ? 'ألوان هادية جنب بعض' : 'اختيار جريء شوية',
    });
  }
  return out.sort((a, b) => b.score - a.score || String(a.item.id).localeCompare(String(b.item.id))).slice(0, limit);
}
