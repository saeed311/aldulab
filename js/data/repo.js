// مستودع البيانات: تحميل وحفظ وحذف متتابع واستبدال ذرّي (§9).
// التعريفات تعيش داخل settings.definitions؛ الصور Blob في مخزنها.

import { tx, getAll, getOne, putOne, deleteOne, getAllKeys, uid, STORES } from './db.js';
import {
  defaultDefinitions, normalizeDefinitions, normalizeWeights, DEFAULT_WEIGHTS,
  mergeGarmentTaxonomy,
} from '../domain/definitions.js';
import { roleFor } from '../domain/rules.js';

export const DEFAULT_SETTINGS = {
  theme: 'light',
  accent: '#925400', // v11 saffron thread (was teal #0e7c6b; migrated once below)
  weights: { ...DEFAULT_WEIGHTS },
  repeatStrength: 'normal',
  neglectDays: { outing: 21, home: 14, inner: 10, sport: 14 },
  enabledWorlds: ['outing', 'home', 'inner', 'sport'],
  gridDensity: { outing: 3, home: 3, inner: 4, sport: 3 },
  lastBackupAt: null,
  backupReminderDays: 30,
  morningReminder: null,
  feedback: {},
  onboarded: false,
  definitions: null, // تُبذر من defaultDefinitions عند التحميل
};

function mergeSettings(stored) {
  const settings = { ...structuredCloneSafe(DEFAULT_SETTINGS), ...(stored || {}) };
  // v11 accent migration (once): the old teal DEFAULT becomes saffron.
  // A user who later re-picks that exact teal keeps it (flag is set).
  if (String(settings.accent || '').toLowerCase() === '#0e7c6b'
      && !settings.accentMigratedV11) {
    settings.accent = DEFAULT_SETTINGS.accent;
    settings.accentMigratedV11 = true;
  }
  settings.weights = normalizeWeights(settings.weights).raw;
  settings.definitions = normalizeDefinitions(settings.definitions || defaultDefinitions());
  settings.neglectDays = {
    ...DEFAULT_SETTINGS.neglectDays,
    ...(settings.neglectDays && typeof settings.neglectDays === 'object' ? settings.neglectDays : {}),
  };
  settings.gridDensity = {
    ...DEFAULT_SETTINGS.gridDensity,
    ...(settings.gridDensity && typeof settings.gridDensity === 'object' ? settings.gridDensity : {}),
  };
  if (!settings.feedback || typeof settings.feedback !== 'object') settings.feedback = {};
  if (!Array.isArray(settings.enabledWorlds) || !settings.enabledWorlds.length) {
    settings.enabledWorlds = settings.definitions.worlds.filter((w) => !w.archived).map((w) => w.id);
  }
  return settings;
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

// تحميل كل شيء + بذر التعريفات + عودة الغسيل التلقائية (DATA-11).
export async function loadAll(now = Date.now()) {
  const [items, outfits, wearLog, rules, settingRecords, photoIds] = await Promise.all([
    getAll('items'), getAll('outfits'), getAll('wearLog'), getAll('rules'),
    getAll('settings'), getAllKeys('photos'),
  ]);
  const stored = {};
  for (const record of settingRecords) {
    if (record && record.key) stored[record.key] = record.value;
  }
  const settings = mergeSettings(stored);
  if (settings.accentMigratedV11 && !stored.accentMigratedV11) {
    await putOne('settings', { key: 'accent', value: settings.accent });
    await putOne('settings', { key: 'accentMigratedV11', value: true });
  }
  if (!stored.definitions) {
    await putOne('settings', { key: 'definitions', value: settings.definitions });
  }
  // ترحيل تصنيف الملابس مرة واحدة: فرعيات جديدة (هايكول، شروال، طرحة، جمبسوت...)
  // تُضاف للنسخ المثبتة دون مساس ببيانات القطع أو تعديلات المستخدم، وبعلم إصدار
  // محفوظ حتى لا يُبعث ما يحذفه المستخدم لاحقًا. v3 (2027-01): +جمبسوت، حمالة
  // رياضية، كاب دلو، طرحة، مريلة.
  if (stored.garmentTaxonomyV !== 3) {
    const merged = mergeGarmentTaxonomy(settings.definitions);
    settings.definitions = merged.defs;
    settings.garmentTaxonomyV = 3;
    await putOne('settings', { key: 'definitions', value: settings.definitions });
    await putOne('settings', { key: 'garmentTaxonomyV', value: 3 });
  }

  // غسيل انتهى وقته يرجع نظيفًا في معاملة واحدة.
  const returned = items.filter((it) => it.status === 'washing'
    && Number.isFinite(it.statusUntil) && it.statusUntil <= now);
  if (returned.length) {
    await tx(['items'], 'readwrite', async (h) => {
      for (const item of returned) {
        item.status = 'clean';
        item.statusUntil = null;
        item.updatedAt = now;
        await h.put('items', item);
      }
    });
  }

  return {
    items, outfits, wearLog, rules, settings, photoIds,
    returnedFromLaundry: returned.map((i) => i.id),
  };
}

// قطعة جديدة بقيم افتراضية آمنة؛ الدور مشتق من الفئة والفرعية.
export function newItem(fields = {}, defs) {
  const now = Date.now();
  const world = fields.world || 'outing';
  const category = fields.category || 'top';
  const subcategory = fields.subcategory || '';
  return {
    id: fields.id || uid(),
    name: fields.name || 'قطعة جديدة',
    world,
    allowedWorlds: Array.isArray(fields.allowedWorlds) && fields.allowedWorlds.length
      ? [...new Set(fields.allowedWorlds)] : [world],
    category,
    subcategory,
    colorHex: fields.colorHex || '#808080',
    colorName: fields.colorName || 'رمادي فاتح',
    secondaryColors: Array.isArray(fields.secondaryColors) ? fields.secondaryColors.slice(0, 2) : [],
    season: fields.season || 'all',
    formality: Number.isFinite(fields.formality) ? fields.formality : 2,
    status: fields.status || 'clean',
    statusUntil: fields.statusUntil ?? null,
    tags: Array.isArray(fields.tags) ? [...fields.tags] : [],
    brand: fields.brand || '',
    notes: fields.notes || '',
    price: Number.isFinite(fields.price) ? fields.price : null,
    purchasedAt: fields.purchasedAt || null,
    photoId: fields.photoId || null,
    iconId: fields.iconId || null, // اختيار أيقونة صريح؛ null = الافتراضي حسب النوع
    role: fields.role || roleFor(category, subcategory, defs),
    customValues: fields.customValues && typeof fields.customValues === 'object'
      ? { ...fields.customValues } : {},
    pattern: [0, 1, 2].includes(fields.pattern) ? fields.pattern : 0,
    patternType: fields.patternType || null,
    // v16: نقشة القطعة بلونها — السادة = null (كل القطع القديمة سادة).
    patternHex: typeof fields.patternHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(fields.patternHex)
      ? fields.patternHex.toUpperCase() : null,
    patternScale: [1, 1.6].includes(Number(fields.patternScale)) ? Number(fields.patternScale) : 1,
    neglectDismissedUntil: fields.neglectDismissedUntil || null,
    createdAt: fields.createdAt || now,
    updatedAt: now,
  };
}

export async function saveItem(item) {
  const toSave = { ...item, updatedAt: Date.now() };
  if (!toSave.id) toSave.id = uid();
  if (!toSave.role) toSave.role = roleFor(toSave.category, toSave.subcategory);
  await putOne('items', toSave);
  return toSave;
}

// دفعة قطع وصورها في معاملة واحدة: الكل أو لا شيء.
export async function saveItemsBatch(items, photos = []) {
  const now = Date.now();
  const prepared = (items || []).map((item) => ({
    ...item, id: item.id || uid(), updatedAt: now,
    role: item.role || roleFor(item.category, item.subcategory),
  }));
  await tx(['items', 'photos'], 'readwrite', async (h) => {
    for (const photo of photos || []) await h.put('photos', photo);
    for (const item of prepared) await h.put('items', item);
  });
  return prepared;
}

// حذف قطعة بتتابع كامل في معاملة واحدة (DATA-28): الصورة بعدّاد مراجع،
// الأطقم تفقد الخانة، سجل اللبس يفقد المعرف، والقواعد الشبح تُحذف.
export async function deleteItem(itemId) {
  await tx(['items', 'photos', 'outfits', 'wearLog', 'rules'], 'readwrite', async (h) => {
    const item = await h.getOne('items', itemId);
    if (!item) return;
    const [allItems, outfits, wearLog, rules] = await Promise.all([
      h.getAll('items'), h.getAll('outfits'), h.getAll('wearLog'), h.getAll('rules'),
    ]);

    const deletedOutfitIds = new Set();
    for (const outfit of outfits) {
      const slots = (outfit.slots || []).filter((s) => s.itemId !== itemId);
      if (slots.length !== (outfit.slots || []).length) {
        if (slots.length === 0) {
          deletedOutfitIds.add(outfit.id);
          await h.delete('outfits', outfit.id);
        } else {
          await h.put('outfits', { ...outfit, slots });
        }
      }
    }
    for (const entry of wearLog) {
      const itemIds = (entry.itemIds || []).filter((id) => id !== itemId);
      const outfitGone = entry.outfitId && deletedOutfitIds.has(entry.outfitId);
      if (itemIds.length !== (entry.itemIds || []).length || outfitGone) {
        if (itemIds.length === 0) await h.delete('wearLog', entry.id);
        else {
          await h.put('wearLog', {
            ...entry, itemIds, outfitId: outfitGone ? null : entry.outfitId,
          });
        }
      }
    }
    for (const rule of rules) {
      const p = rule.payload || {};
      const refs = [p.itemId, p.itemIdA, p.itemIdB, ...(Array.isArray(p.itemIds) ? p.itemIds : [])];
      if (refs.includes(itemId)) await h.delete('rules', rule.id);
    }
    await h.delete('items', itemId);
    if (item.photoId) {
      const stillUsed = allItems.some((it) => it.id !== itemId && it.photoId === item.photoId);
      if (!stillUsed) await h.delete('photos', item.photoId);
    }
  });
}

export async function savePhoto(photo) {
  const toSave = { createdAt: Date.now(), ...photo, id: photo.id || uid() };
  await putOne('photos', toSave);
  return toSave;
}

export async function getPhoto(id) {
  if (!id) return null;
  return getOne('photos', id);
}

export async function deletePhoto(id) {
  await deleteOne('photos', id);
}

/**
 * v15: صور يتيمة. تغيير صورة القطعة أو مسحها كان بيسيب الـBlob القديم في
 * مخزن photos للأبد. التنظيف بيتشغّل مرة عند الإقلاع، وبيمسح بس الصور
 * اللي مفيش قطعة بتشاور عليها وعمرها أكتر من 24 ساعة (هامش أمان للتراجع).
 * @returns {Promise<number>} عدد الصور الممسوحة
 */
export async function gcPhotos({ olderThanMs = 24 * 36e5, now = Date.now() } = {}) {
  const [items, photos] = await Promise.all([getAll('items'), getAll('photos')]);
  const referenced = new Set();
  for (const it of items) {
    if (it?.photoId) referenced.add(it.photoId);
    for (const id of it?.photoIds || []) referenced.add(id);
  }
  const orphaned = (photos || []).filter((p) => p && p.id && !referenced.has(p.id)
    && Number.isFinite(p.createdAt) && now - p.createdAt > olderThanMs);
  if (!orphaned.length) return 0;
  await tx(['photos'], 'readwrite', async (h) => {
    for (const photo of orphaned) await h.delete('photos', photo.id);
  });
  return orphaned.length;
}

export async function saveOutfit(outfit) {
  const slots = Array.isArray(outfit.slots) ? outfit.slots : [];
  const toSave = {
    id: outfit.id || uid(),
    name: outfit.name || 'طقم محفوظ',
    world: outfit.world || 'outing',
    slots,
    /* v16: كان الحقلين دول بيتحسبوا في الشاشة وبعدين يضيعوا هنا — الشارة
       «ناقص» والتسمية «اتحفظ ناقص» كانوا بيتقالوا والبيانات تخالفهم. */
    itemIds: Array.isArray(outfit.itemIds) && outfit.itemIds.length
      ? outfit.itemIds : slots.map((s) => s.itemId).filter(Boolean),
    incomplete: !!outfit.incomplete,
    season: outfit.season || 'all',
    occasion: outfit.occasion || null,
    createdAt: outfit.createdAt || Date.now(),
  };
  await putOne('outfits', toSave);
  return toSave;
}

// حذف طقم يصفّر outfitId في سجلاته ويبقي القطع والتاريخ (DATA-29).
export async function deleteOutfit(id) {
  await tx(['outfits', 'wearLog'], 'readwrite', async (h) => {
    await h.delete('outfits', id);
    const wearLog = await h.getAll('wearLog');
    for (const entry of wearLog) {
      if (entry.outfitId === id) await h.put('wearLog', { ...entry, outfitId: null });
    }
  });
}

export async function addWear(entry) {
  const toSave = {
    id: entry.id || uid(),
    date: entry.date,
    world: entry.world || 'outing',
    itemIds: Array.isArray(entry.itemIds) ? [...entry.itemIds] : [],
    outfitId: entry.outfitId || null,
    occasion: entry.occasion || null,
    source: entry.source || 'manual',
    createdAt: entry.createdAt || Date.now(),
  };
  await putOne('wearLog', toSave);
  return toSave;
}

export async function deleteWear(id) {
  await deleteOne('wearLog', id);
}

export async function updateWear(entry) {
  await putOne('wearLog', entry);
  return entry;
}

export async function saveRule(rule) {
  const toSave = { ...rule, id: rule.id || uid(), payload: rule.payload || {}, createdAt: rule.createdAt || Date.now() };
  await putOne('rules', toSave);
  return toSave;
}

export async function deleteRule(id) {
  await deleteOne('rules', id);
}

export async function saveSetting(key, value) {
  let toSave = value;
  if (key === 'weights') toSave = normalizeWeights(value).raw;
  if (key === 'definitions') toSave = normalizeDefinitions(value);
  await putOne('settings', { key, value: toSave });
  return toSave;
}

export async function saveSettings(settings) {
  const entries = Object.entries(settings || {});
  await tx(['settings'], 'readwrite', async (h) => {
    for (const [key, value] of entries) {
      let toSave = value;
      if (key === 'weights') toSave = normalizeWeights(value).raw;
      if (key === 'definitions') toSave = normalizeDefinitions(value);
      await h.put('settings', { key, value: toSave });
    }
  });
  return settings;
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl).split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] || 'image/webp';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

// استبدال كامل ذرّي (DATA-19): فك الصور قبل فتح المعاملة حتى لا تُغلق تلقائيًا.
export async function replaceAll(data) {
  const photos = (data.photos || []).map((photo) => {
    const copy = { ...photo };
    if (typeof copy.dataUrl === 'string') {
      copy.blob = dataUrlToBlob(copy.dataUrl);
      delete copy.dataUrl;
    }
    if (typeof copy.thumbDataUrl === 'string') {
      copy.thumbBlob = dataUrlToBlob(copy.thumbDataUrl);
      delete copy.thumbDataUrl;
    }
    return copy;
  });
  const settings = mergeSettings(data.settings || {});
  const settingRecords = Object.entries(settings).map(([key, value]) => ({ key, value }));

  await tx(STORES.filter((s) => s !== 'meta'), 'readwrite', async (h) => {
    for (const store of ['items', 'photos', 'outfits', 'wearLog', 'rules', 'settings']) {
      await h.clear(store);
    }
    for (const item of data.items || []) await h.put('items', item);
    for (const photo of photos) await h.put('photos', photo);
    for (const outfit of data.outfits || []) await h.put('outfits', outfit);
    for (const entry of data.wearLog || []) await h.put('wearLog', entry);
    for (const rule of data.rules || []) await h.put('rules', rule);
    for (const record of settingRecords) await h.put('settings', record);
  });
  return loadAll();
}

// الخام كما في المخازن؛ الصور Blob وتحويلها للتصدير في backup.js.
export async function exportRaw() {
  const [items, photos, outfits, wearLog, rules, settingRecords] = await Promise.all([
    getAll('items'), getAll('photos'), getAll('outfits'),
    getAll('wearLog'), getAll('rules'), getAll('settings'),
  ]);
  const stored = {};
  for (const record of settingRecords) {
    if (record && record.key) stored[record.key] = record.value;
  }
  return { items, photos, outfits, wearLog, rules, settings: mergeSettings(stored) };
}
