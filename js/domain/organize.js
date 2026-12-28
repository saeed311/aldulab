// domain/organize.js — تنظيم الدولاب حسب الدور + تحليل النواقص والمكررات.
// منطق نقي بلا DOM: التجميع يطبق بعد الفلاتر/البحث/الفرز في الواجهة،
// وترتيب القطع داخل كل قسم يفضل كما وصل (الفرز المختار محفوظ).

import { roleFor, structuresFor, allowedInWorld } from './rules.js';
import { statusAvailable, findDefinition } from './definitions.js';
import { deriveItemStats } from './rotation.js';

// ترتيب أقسام الدولاب (v14): علوي ثم سفلي ثم بقية الأدوار بترتيب اللبس.
export const ROLE_SECTIONS = [
  { role: 'top', label: 'علوي' },
  { role: 'bottom', label: 'سفلي' },
  { role: 'one', label: 'قطعة واحدة' },
  { role: 'outer', label: 'طبقة خارجية' },
  { role: 'shoes', label: 'أحذية' },
  { role: 'inner_top', label: 'داخلي علوي' },
  { role: 'inner_bottom', label: 'داخلي سفلي' },
  { role: 'socks', label: 'شراب' },
  { role: 'accessory', label: 'إكسسوارات' },
];
export const ROLE_SECTION_LABEL = Object.fromEntries(ROLE_SECTIONS.map((s) => [s.role, s.label]));

const wid = (i) => i.worldId || i.world;
const sid = (i) => i.statusId || i.status;

export const roleOfItem = (item, defs) =>
  item?.role || roleFor(item?.category || item?.categoryId, item?.subcategory, defs);

// تجميع قائمة (مفلترة ومرتبة أصلًا) في أقسام أدوار غير فارغة فقط.
// كل قسم: العدد + النظيف + المنسي (بنفس تعريف الإهمال في rotation).
export function groupByRole(items, { defs, wearLog = [], today, settings = {} } = {}) {
  const byRole = new Map(ROLE_SECTIONS.map((s) => [s.role, []]));
  for (const item of items || []) {
    const role = roleOfItem(item, defs);
    if (!byRole.has(role)) byRole.set(role, []);
    byRole.get(role).push(item);
  }
  const sections = [];
  for (const { role, label } of ROLE_SECTIONS) {
    const list = byRole.get(role) || [];
    if (!list.length) continue;
    sections.push({
      role, label, items: list, count: list.length,
      cleanCount: list.filter((i) => statusAvailable(sid(i), defs)).length,
      neglectedCount: list.filter((i) =>
        statusAvailable(sid(i), defs)
        && deriveItemStats(i, wearLog, today, settings).isNeglected).length,
    });
  }
  // أدوار غير معروفة (تعريفات معدّلة) تظهر في الآخر بدل ما تختفي.
  for (const [role, list] of byRole) {
    if (ROLE_SECTION_LABEL[role] || !list.length) continue;
    sections.push({
      role, label: role, items: list, count: list.length,
      cleanCount: list.filter((i) => statusAvailable(sid(i), defs)).length,
      neglectedCount: 0,
    });
  }
  return sections;
}

// «ناقصك إيه؟»: لكل عالم، الأدوار المطلوبة لبناء طقم (من structuresFor)
// وعدد النظيف المتاح فيها دلوقتي. مستوى: missing=صفر نظيف، low=واحدة، ok=اتنين+.
export function gapAnalysis(items, { defs, weather = 'mild' } = {}) {
  const active = (items || []).filter((i) => sid(i) !== 'archived');
  const worlds = (defs?.worlds || []).filter((w) => !w.archived);
  return worlds.map((world) => {
    const structures = structuresFor(world.id, weather, defs);
    const required = [...new Set(structures.flatMap((s) => s.required))];
    // القطعة الواحدة بديل عن علوي+سفلي، فلا تُحسب نقصًا لو العلوي والسفلي موجودين.
    const roles = required.map((role) => {
      const inWorld = active.filter((i) => allowedInWorld({ ...i, world: wid(i) }, world.id)
        && roleOfItem(i, defs) === role);
      const clean = inWorld.filter((i) => statusAvailable(sid(i), defs)).length;
      return {
        role, label: ROLE_SECTION_LABEL[role] || role,
        total: inWorld.length, clean,
        level: clean === 0 ? 'missing' : clean === 1 ? 'low' : 'ok',
      };
    });
    const canDress = structures.some((s) =>
      s.required.every((r) => roles.find((x) => x.role === r)?.clean > 0));
    // دور ناقص لكن في تركيبة كاملة من غيره (قطعة واحدة بدل علوي+سفلي أو
    // العكس) مش نقص فعلي — ما يتلونش أحمر ويخوف على الفاضي.
    for (const r of roles) {
      if (r.level !== 'missing') continue;
      const covered = structures.some((s) => !s.required.includes(r.role)
        && s.required.every((x) => roles.find((y) => y.role === x)?.clean > 0));
      if (covered) { r.level = 'ok'; r.alternative = true; }
    }
    return {
      worldId: world.id,
      worldLabel: world.name || world.label || world.id,
      roles, canDress,
      gaps: roles.filter((r) => r.level !== 'ok'),
    };
  });
}

// اكتمال النهاردة لعالم واحد: نظيف متاح لكل دور مطلوب + هل يتبني طقم.
export function completenessFor(items, worldId, { defs, weather = 'mild' } = {}) {
  const all = gapAnalysis(items, { defs, weather });
  return all.find((g) => g.worldId === worldId) || null;
}

const normalizeName = (s) => String(s ?? '')
  .replace(/[ً-ٰٟ]/g, '')
  .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ـ/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

function nameSimilarity(a, b) {
  const ta = new Set(normalizeName(a).split(' ').filter(Boolean));
  const tb = new Set(normalizeName(b).split(' ').filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  const inter = [...ta].filter((t) => tb.has(t)).length;
  return inter / Math.max(ta.size, tb.size);
}

// مكررات محتملة: نفس العالم والدور واللون (اسم لون أو hex قريب بالتطابق)
// واسم متشابه. تلميح لطيف فقط — ممكن تكون نسخ مقصودة للتدوير.
export function findDuplicates(items, { defs } = {}) {
  const active = (items || []).filter((i) => sid(i) !== 'archived');
  const groups = [];
  const used = new Set();
  for (let a = 0; a < active.length; a++) {
    if (used.has(active[a].id)) continue;
    const group = [active[a]];
    for (let b = a + 1; b < active.length; b++) {
      const x = active[a]; const y = active[b];
      if (wid(x) !== wid(y)) continue;
      if (roleOfItem(x, defs) !== roleOfItem(y, defs)) continue;
      const sameColor = (x.colorName && y.colorName
        && normalizeName(x.colorName) === normalizeName(y.colorName))
        || (x.colorHex && y.colorHex
          && x.colorHex.toLowerCase() === y.colorHex.toLowerCase());
      if (!sameColor) continue;
      if (nameSimilarity(x.name, y.name) < 0.5) continue;
      group.push(y);
    }
    if (group.length > 1) {
      group.forEach((i) => used.add(i.id));
      groups.push({
        role: roleOfItem(group[0], defs),
        roleLabel: ROLE_SECTION_LABEL[roleOfItem(group[0], defs)] || '',
        colorName: group[0].colorName || '',
        items: group,
      });
    }
  }
  return groups;
}

export { findDefinition };
