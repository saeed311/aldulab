// ui/defs.js — محلّل التعريفات الوحيد لكل الشاشات.
// قبل v15 كان كل ملف واجهة (today/wardrobe/add/item/settings) بيعيد كتابة
// دالة قراءة تعريفات مختلفة شويّة، فكانت الشاشة تشوف قائمة والثانية تشوف
// غيرها، وأي نوع جديد لازم يتظبط في أربع أماكن. الملف ده بيوحّد القراءة
// ويحافظ على نفس التفضيلات القديمة: labelAr ← label ← name ← id،
// ويحترم أرشيف التعريفات، ويرجع بذور افتراضية لو القسم فاضي.

import { defaultDefinitions } from '../domain/definitions.js';
import { canonicalStatus, statusMeta } from '../domain/status.js';

const AR_KEYS = ['worlds', 'categories', 'statuses', 'seasons', 'occasions', 'colors', 'customFields', 'templates'];
const KIND_ALIASES = {
  world: 'worlds', worlds: 'worlds',
  category: 'categories', categories: 'categories',
  status: 'statuses', statuses: 'statuses',
  season: 'seasons', seasons: 'seasons',
  occasion: 'occasions', occasions: 'occasions',
  color: 'colors', colors: 'colors',
  customField: 'customFields', customFields: 'customFields',
  template: 'templates', templates: 'templates',
};

export function definitionsOf(store) {
  const d = store?.settings?.definitions || store?.definitions || null;
  if (d && typeof d === 'object') return d;
  return defaultDefinitions();
}

function kindKey(kind) {
  return KIND_ALIASES[kind] || kind;
}

function rawList(defs, kind) {
  const key = kindKey(kind);
  if (Array.isArray(defs)) {
    const legacyKind = key.replace(/s$/, '');
    return defs.filter((x) => x && (x.kind === legacyKind || x.kind === key));
  }
  return defs?.[key] || defs?.[key.replace(/s$/, '')] || [];
}

function shape(entry, kind) {
  const id = entry.id ?? entry.key ?? '';
  const meta = kindKey(kind) === 'statuses' ? statusMeta(id) : null;
  return {
    id,
    label: entry.labelAr || entry.label || entry.name || meta?.label || id,
    icon: entry.icon || meta?.icon || '',
    available: kindKey(kind) === 'statuses'
      ? (entry.available !== undefined ? !!entry.available : !!meta?.available)
      : entry.available !== undefined ? !!entry.available : true,
    archived: !!entry.archived,
    role: entry.role,
    subs: entry.subs,
    hex: entry.hex,
    payload: entry.payload || entry,
    raw: entry,
  };
}

const seedCache = new Map();
function seedList(kind) {
  const key = kindKey(kind);
  if (!seedCache.has(key)) {
    const seeds = defaultDefinitions();
    seedCache.set(key, (seeds[key] || []).map((e) => shape(e, key)));
  }
  return seedCache.get(key);
}

/**
 * قائمة تعريفات جاهزة للواجهة. archived مستبعد افتراضيًا.
 * @returns {{id:string,label:string,icon:string,available:boolean,raw:object}[]}
 */
export function listOf(store, kind, { includeArchived = false } = {}) {
  const defs = definitionsOf(store);
  const list = rawList(defs, kind)
    .filter((e) => e && (includeArchived || !e.archived))
    .map((e) => shape(e, kind));
  return list.length ? list : seedList(kind);
}

/** تعريف واحد بالمعرّف، مع تطبيع الحالات. */
export function entryOf(store, kind, id) {
  const key = kindKey(kind);
  const wanted = key === 'statuses' ? canonicalStatus(id) : id;
  const all = listOf(store, kind, { includeArchived: true });
  return all.find((e) => (key === 'statuses' ? canonicalStatus(e.id) : e.id) === wanted) || null;
}

/** الاسم العربي لتعريف؛ لو مش موجود يرجع المعرّف نفسه (بلا اختراع). */
export function labelOf(store, kind, id) {
  return entryOf(store, kind, id)?.label ?? (id ?? '');
}

/** الأنواع الفرعية لفئة، من تعريفات المستخدم نفسها. */
export function subsOf(store, categoryId) {
  const cat = listOf(store, 'categories', { includeArchived: true }).find((c) => c.id === categoryId);
  const subs = (cat?.raw?.subs || []).filter((s) => s && !s.archived);
  return subs.map((s) => ({
    id: s.id,
    label: s.name || s.label || s.id,
    icon: s.icon || '',
    role: s.role,
    raw: s,
  }));
}

/** تعريفات موحّدة للشاشات اللي بتاخد store كامل. */
export function statusesFor(store) {
  return listOf(store, 'statuses').map((s) => ({ ...s, id: canonicalStatus(s.id) }));
}
