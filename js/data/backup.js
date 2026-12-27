// النسخة الاحتياطية: بناء وتحقق وبصمة وتسلسل صور (§9.6، DATA-15..21/78).
// البصمة FNV-1a لكشف التلف لا للتشفير، ويُقال ذلك بلا ادعاء حماية.

import {
  defaultDefinitions, normalizeDefinitions, normalizeWeights, WEIGHT_KEYS,
} from '../domain/definitions.js';

export const BACKUP_APP = 'aldulab';
export const BACKUP_SCHEMA = 1;

// FNV-1a بثمانية أرقام سداسية على نص UTF-8.
export function checksum(text) {
  const bytes = new TextEncoder().encode(String(text));
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('صورة ما اتقرتش أثناء عمل النسخة الاحتياطية'));
    reader.readAsDataURL(blob);
  });
}

// تحويل الخام (صور Blob) إلى قابل للتسلسل JSON. ترتيب مفاتيح data حتمي.
export async function serializeForExport(raw) {
  const photos = [];
  for (const photo of raw.photos || []) {
    const copy = { ...photo };
    if (copy.blob) {
      copy.dataUrl = await blobToDataUrl(copy.blob);
      delete copy.blob;
    }
    if (copy.thumbBlob) {
      copy.thumbDataUrl = await blobToDataUrl(copy.thumbBlob);
      delete copy.thumbBlob;
    }
    photos.push(copy);
  }
  return {
    items: raw.items || [],
    photos,
    outfits: raw.outfits || [],
    wearLog: raw.wearLog || [],
    rules: raw.rules || [],
    settings: raw.settings || {},
  };
}

// بناء ملف النسخة من بيانات مسلسلة أصلًا (صور data URL). للخام بصور Blob
// استخدم serializeForExport أولًا أو buildBackupAsync.
export function buildBackup(raw, exportedAt = new Date()) {
  const at = exportedAt instanceof Date ? exportedAt : new Date(exportedAt);
  const data = {
    items: raw.items || [],
    photos: raw.photos || [],
    outfits: raw.outfits || [],
    wearLog: raw.wearLog || [],
    rules: raw.rules || [],
    settings: raw.settings || {},
  };
  const backup = {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA,
    userSchemaVersion: 1,
    exportedAt: at.toISOString(),
    data,
    checksum: checksum(JSON.stringify(data)),
  };
  const datePart = at.toISOString().slice(0, 10);
  return {
    json: JSON.stringify(backup),
    filename: `aldulab-backup-${datePart}.json`,
    backup,
  };
}

export async function buildBackupAsync(raw, exportedAt) {
  return buildBackup(await serializeForExport(raw), exportedAt);
}

function fail(message) {
  throw new Error(message);
}

// تحقق كامل قبل أي كتابة (DATA-17). يرمي برسالة تسمي السبب، أو يعيد
// {data, report} حيث data جاهزة للاستبدال (تعريفات مفقودة تُبذر، أوزان تُقص).
export function parseBackup(text) {
  let obj;
  try {
    obj = typeof text === 'string' ? JSON.parse(text) : text;
  } catch {
    fail('الملف ده مش JSON صالح، اختار ملف نسخة احتياطية من الدولاب');
  }
  if (!obj || typeof obj !== 'object') fail('الملف ده مش نسخة احتياطية من الدولاب');
  if (obj.app !== BACKUP_APP) fail('الملف ده مش نسخة احتياطية من الدولاب');
  if (!Number.isFinite(obj.schemaVersion)) fail('النسخة ناقصها رقم إصدار المخطط');
  if (obj.schemaVersion > BACKUP_SCHEMA) {
    fail('النسخة دي من إصدار أحدث من التطبيق، حدّث التطبيق الأول وبعدين استوردها');
  }
  const data = obj.data;
  if (!data || typeof data !== 'object') fail('النسخة ناقصها قسم البيانات');
  for (const section of ['items', 'photos', 'outfits', 'wearLog', 'rules']) {
    if (!Array.isArray(data[section])) fail(`قسم ${section} في النسخة مش قائمة صالحة`);
  }
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) {
    fail('قسم الإعدادات في النسخة مش صالح');
  }

  const warnings = [];

  const seenIds = new Set();
  for (const item of data.items) {
    if (!item || !item.id || !item.name || !item.world || !item.category) {
      fail('فيه قطعة في النسخة ناقصها معرف أو اسم أو عالم أو فئة');
    }
    if (seenIds.has(item.id)) fail('فيه معرف قطعة مكرر داخل النسخة نفسها');
    seenIds.add(item.id);
  }
  for (const photo of data.photos) {
    if (!photo || !photo.id || typeof photo.dataUrl !== 'string'
      || !photo.dataUrl.startsWith('data:image/')) {
      fail('فيه صورة في النسخة ناقصها معرف أو بيانات صورة صالحة');
    }
  }
  for (const section of ['outfits', 'wearLog', 'rules']) {
    const ids = new Set();
    for (const record of data[section]) {
      if (!record || !record.id) fail(`فيه سجل في ${section} ناقصه معرف`);
      if (ids.has(record.id)) fail(`فيه معرف مكرر داخل قسم ${section} في النسخة`);
      ids.add(record.id);
    }
  }

  if (obj.checksum !== undefined) {
    const actual = checksum(JSON.stringify(data));
    if (actual !== obj.checksum) {
      fail('بصمة النسخة مش مطابقة، الملف غالبًا تالف أو اتعدل. بياناتك الحالية ما اتلمستش');
    }
  } else {
    warnings.push('النسخة بلا بصمة تحقق، اتأكد إنها من مصدر تثق فيه');
  }

  // إعدادات: تعريفات مفقودة (نسخة قديمة) تُبذر افتراضيًا، والأوزان تُقص ويُبلَّغ.
  const settings = { ...data.settings };
  const hasDefinitions = !!settings.definitions;
  if (!hasDefinitions) {
    settings.definitions = defaultDefinitions();
    warnings.push('النسخة قديمة بلا تعريفات مخصصة، هتتطبق التعريفات الافتراضية');
  } else {
    settings.definitions = normalizeDefinitions(settings.definitions);
  }
  const weightsClamped = [];
  if (settings.weights && typeof settings.weights === 'object') {
    const { raw, clamped } = normalizeWeights(settings.weights);
    for (const key of clamped) {
      if (WEIGHT_KEYS.includes(key)) {
        weightsClamped.push({ key, from: settings.weights[key], to: raw[key] });
      }
    }
    if (clamped.includes('all-zero-reset')) {
      warnings.push('أوزان الاقتراح في النسخة كلها صفر، رجعت للافتراضي');
    }
    settings.weights = raw;
  }

  // إشارات معلقة تُبقى وتُعرض بتدهور رشيق، لا تُسقط الملف (DATA-20).
  const itemIds = new Set(data.items.map((i) => i.id));
  let dangling = 0;
  for (const outfit of data.outfits) {
    for (const slot of outfit.slots || []) if (!itemIds.has(slot.itemId)) dangling += 1;
  }
  for (const entry of data.wearLog) {
    for (const id of entry.itemIds || []) if (!itemIds.has(id)) dangling += 1;
  }
  if (dangling) warnings.push(`فيه ${dangling} إشارة لقطع مش موجودة في النسخة، هتتعرض بتنبيه`);

  const report = {
    exportedAt: obj.exportedAt || null,
    schemaVersion: obj.schemaVersion,
    hasDefinitions,
    counts: {
      items: data.items.length,
      photos: data.photos.length,
      outfits: data.outfits.length,
      wearLog: data.wearLog.length,
      rules: data.rules.length,
    },
    weightsClamped,
    warnings,
  };
  return { data: { ...data, settings }, report };
}

// توافق مع توقيع خطة §13.2.
export function validateBackup(obj) {
  return parseBackup(obj).report;
}

// فك data URL إلى Blob قبل معاملة الاستبدال (DATA-19). repo.replaceAll
// يقبل الشكلين، وهذه الدالة لمن يريد الفك صراحة قبل الكتابة.
export function deserializeForImport(backup) {
  const data = backup?.data || backup;
  const toBlob = (dataUrl) => {
    const [header, base64] = String(dataUrl).split(',');
    const mime = /data:([^;]+)/.exec(header)?.[1] || 'image/webp';
    const binary = atob(base64 || '');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  };
  return {
    ...data,
    photos: (data.photos || []).map((photo) => {
      const copy = { ...photo };
      if (copy.dataUrl) { copy.blob = toBlob(copy.dataUrl); delete copy.dataUrl; }
      if (copy.thumbDataUrl) { copy.thumbBlob = toBlob(copy.thumbDataUrl); delete copy.thumbDataUrl; }
      return copy;
    }),
  };
}
