// العوالم والفئات والأدوار وقوالب التركيب والفصل الصلب بين العوالم (§2-§3).
// الثوابت مشتقة من بذور التعريفات؛ الدوال تقبل defs اختيارية حتى تحترم
// تعريفات المستخدم بلا تغيير كود (ALG-47/48). منطق نقي بلا DOM.

import {
  defaultDefinitions, findDefinition, statusAvailable,
} from './definitions.js';

const seeds = defaultDefinitions();

const byId = (list) => Object.fromEntries(list.map((e) => [e.id, e]));

export const WORLDS = byId(seeds.worlds);
export const WORLD_IDS = seeds.worlds.map((w) => w.id);
export const CATEGORIES = byId(seeds.categories);
export const CATEGORY_IDS = seeds.categories.map((c) => c.id);
export const STATUSES = byId(seeds.statuses);
export const STATUS_IDS = seeds.statuses.map((s) => s.id);
export const OCCASIONS = byId(seeds.occasions);
export const SEASONS = byId(seeds.seasons);

export const ROLE_NAMES = {
  top: 'علوي', bottom: 'سفلي', one: 'قطعة واحدة', outer: 'جاكت',
  shoes: 'كوتشي أو حذاء', inner_top: 'داخلي علوي', inner_bottom: 'داخلي سفلي',
  socks: 'شراب', accessory: 'إكسسوار',
};
// ترتيب العرض على الجسم من الأعلى للأسفل (§3.2).
export const ROLE_ORDER = ['outer', 'one', 'top', 'inner_top', 'bottom', 'inner_bottom', 'socks', 'shoes', 'accessory'];

// دور التركيب من الفئة والفرعية. الفرعية قد تكون معرفًا أو اسمًا عربيًا.
// إعادة تسمية فئة لا تغير الدور؛ تغيير دور الفئة في التعريفات ينعكس فورًا.
export function roleFor(category, subcategory, defs) {
  const cats = defs && Array.isArray(defs.categories) ? defs.categories : seeds.categories;
  const cat = cats.find((c) => c.id === category || c.name === category)
    || seeds.categories.find((c) => c.id === category);
  if (subcategory) {
    const pools = cat ? [cat] : cats;
    for (const c of pools) {
      const sub = (c.subs || []).find((s) => s.id === subcategory || s.name === subcategory);
      if (sub) return sub.role || c.role;
    }
    // احتياط نصي لفرعيات حرة كتبها المستخدم بلا تعريف.
    const text = String(subcategory);
    if (text.includes('شراب')) return 'socks';
    if (text.includes('بوكسر') || text.includes('سليب') || text.includes('حراري سفلي')) return 'inner_bottom';
    if (text.includes('فانلة') || text.includes('حراري علوي')) return 'inner_top';
  }
  return cat ? cat.role : 'top';
}

// قوالب أدوار كل عالم بحسب الجو (§3.1، ALG-20). عالم مخصص بلا قالب معرّف
// يأخذ قالبًا عامًا علوي+سفلي أو قطعة واحدة؛ وقالب صريح في تعريفه يغلب.
export function structuresFor(world, weather = 'mild', defs) {
  const worldDef = findDefinition(defs, 'worlds', world);
  if (worldDef && Array.isArray(worldDef.structures) && worldDef.structures.length) {
    return worldDef.structures.map((s, i) => ({
      id: s.id || `custom_${i}`,
      required: [...(s.required || [])],
      optional: [...(s.optional || [])],
    }));
  }
  switch (world) {
    case 'outing': {
      const outerReq = weather === 'cold' ? ['outer'] : [];
      const outerOpt = weather === 'mild' ? ['outer'] : [];
      return [
        { id: 'separates', required: ['top', 'bottom', 'shoes', ...outerReq], optional: [...outerOpt, 'accessory'] },
        { id: 'onepiece', required: ['one', 'shoes', ...outerReq], optional: [...outerOpt, 'accessory'] },
      ];
    }
    case 'home':
      return [
        { id: 'separates', required: ['top', 'bottom'], optional: ['shoes', 'outer'] },
        { id: 'onepiece', required: ['one'], optional: ['shoes', 'outer'] },
      ];
    case 'inner':
      return [{ id: 'inner', required: ['inner_top', 'inner_bottom'], optional: ['socks'] }];
    case 'sport':
      return [
        { id: 'onepiece', required: ['one'], optional: ['shoes', 'outer'] },
        { id: 'separates', required: ['top', 'bottom'], optional: ['shoes', 'outer'] },
      ];
    default:
      return [
        { id: 'separates', required: ['top', 'bottom'], optional: ['shoes', 'outer', 'accessory'] },
        { id: 'onepiece', required: ['one'], optional: ['shoes', 'outer', 'accessory'] },
      ];
  }
}

// الفصل الصلب (§3.3): الداخلي لا يدخل أي عالم آخر كطبقة ظاهرة أبدًا ولا
// يستقبل غيره، ولو وُسّع allowedWorlds خطأً. غيره بالتوسيع الصريح فقط.
export function allowedInWorld(item, world) {
  if (!item || !world) return false;
  const itemIsInner = item.world === 'inner';
  const targetIsInner = world === 'inner';
  if (itemIsInner !== targetIsInner) return false;
  const allowed = Array.isArray(item.allowedWorlds) && item.allowedWorlds.length
    ? item.allowedWorlds : [item.world];
  return allowed.includes(world);
}

// ملاءمة الموسم للجو عبر انتماء الموسم في التعريفات (ALG-48):
// موسم «سفر الصيف» بانتماء حر يُستبعد في البرد كالصيفي تمامًا.
export function seasonFits(item, weather, defs) {
  if (!weather || weather === 'mild') return true;
  const seasonDef = findDefinition(defs, 'seasons', item?.season);
  const affinity = seasonDef ? seasonDef.weather
    : (item?.season === 'summer' ? 'hot' : item?.season === 'winter' ? 'cold' : 'all');
  if (affinity === 'all' || affinity === 'mild') return true;
  if (weather === 'hot') return affinity !== 'cold';
  if (weather === 'cold') return affinity !== 'hot';
  return true;
}

// جو افتراضي من شهر السنة (القاهرة تقريبًا)؛ المستخدم يبدّله بلمسة.
export function defaultWeather(date = new Date()) {
  const m = date.getMonth() + 1;
  if (m >= 6 && m <= 9) return 'hot';
  if (m === 12 || m <= 2) return 'cold';
  return 'mild';
}

export function worldName(world, defs) {
  return findDefinition(defs, 'worlds', world)?.name || WORLDS[world]?.name || world;
}

// تحقق تركيب يدوي: قائمة مشاكل بشرية، فارغة تعني سليمًا. لا يخفي نقصًا.
export function validateComposition(world, items, weather = 'mild', defs) {
  const problems = [];
  const list = (items || []).filter(Boolean);
  const seenIds = new Set();
  for (const it of list) {
    if (seenIds.has(it.id)) problems.push(`«${it.name}» مكررة في الطقم`);
    seenIds.add(it.id);
    if (!allowedInWorld(it, world)) {
      problems.push(`«${it.name}» من عالم ${worldName(it.world, defs)} ولا تدخل طقم ${worldName(world, defs)}`);
    }
    if (!statusAvailable(it.status, defs)) {
      const st = findDefinition(defs, 'statuses', it.status);
      problems.push(`«${it.name}» حالتها ${st?.name || it.status} فلا تُقترح`);
    }
    if (!seasonFits(it, weather, defs)) {
      problems.push(`«${it.name}» موسمها لا يناسب جو النهاردة`);
    }
  }

  const roles = list.map((i) => i.role || roleFor(i.category, i.subcategory, defs));
  const roleCounts = {};
  for (const r of roles) roleCounts[r] = (roleCounts[r] || 0) + 1;
  for (const [role, count] of Object.entries(roleCounts)) {
    if (count > 1 && role !== 'accessory') {
      problems.push(`دور ${ROLE_NAMES[role] || role} فيه ${count} قطع، والمطلوب واحدة`);
    }
  }
  if (roles.includes('one') && (roles.includes('top') || roles.includes('bottom'))) {
    problems.push('القطعة الواحدة تلغي العلوي والسفلي معًا');
  }
  if (weather === 'hot' && roles.includes('outer') && world === 'outing') {
    problems.push('جاكت في جو حر');
  }

  if (list.length) {
    const structures = structuresFor(world, weather, defs);
    const fits = structures.some((s) => s.required.every((r) => roles.includes(r))
      && roles.every((r) => s.required.includes(r) || s.optional.includes(r)));
    if (!fits) {
      // أقرب قالب: أقل أدوار ناقصة، ويُسمّى النقص صراحة.
      let best = null;
      for (const s of structures) {
        const missing = s.required.filter((r) => !roles.includes(r));
        const extra = roles.filter((r) => !s.required.includes(r) && !s.optional.includes(r));
        const score = missing.length + extra.length;
        if (!best || score < best.score) best = { missing, extra, score };
      }
      if (best.missing.length) {
        problems.push(`ناقص: ${best.missing.map((r) => ROLE_NAMES[r] || r).join('، ')}`);
      }
      for (const r of best.extra) {
        problems.push(`دور ${ROLE_NAMES[r] || r} لا يدخل طقم ${worldName(world, defs)}`);
      }
    }
  }

  const core = list.filter((i) => (i.role || roleFor(i.category, i.subcategory, defs)) !== 'accessory');
  if (core.length > 1) {
    const fs = core.map((i) => i.formality || 2);
    if (Math.max(...fs) - Math.min(...fs) > 2) {
      problems.push('فارق الرسمية بين القطع أكبر من درجتين');
    }
  }
  return problems;
}
