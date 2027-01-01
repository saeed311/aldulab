// IndexedDB: فتح وترحيلات ومعاملات وأخطاء تخزين (§9، DATA-01/12/14/23).
// المخازن: items/photos/outfits/wearLog/rules/settings/meta.

// اسم القاعدة. الـoverride عبر globalThis موجود للاختبارات فقط (كل اختبار
// بيفتح قاعدة معزولة)؛ التطبيق نفسه مابيحطش القيمة دي أبدًا.
export const DB_NAME = globalThis.__ALDULAB_DB_NAME__ || 'aldulab';
export const DB_VERSION = 1;
export const STORES = ['items', 'photos', 'outfits', 'wearLog', 'rules', 'settings', 'meta'];

export class StorageError extends Error {
  constructor(message, { quota = false, cause = null } = {}) {
    super(message);
    this.name = 'StorageError';
    this.quota = quota;
    this.cause = cause;
  }
}

function wrapError(err) {
  if (err instanceof StorageError) return err;
  if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
    return new StorageError(
      'مساحة التخزين على الموبايل خلصت، فآخر خطوة ما اتحفظتش. اعمل نسخة احتياطية وحرّر مساحة وبعدين جرّب تاني.',
      { quota: true, cause: err },
    );
  }
  if (err && err.name === 'VersionError') {
    return new StorageError(
      'بيانات الدولاب على الجهاز من إصدار أحدث من التطبيق. حدّث التطبيق الأول، وبياناتك زي ما هي ما اتلمستش.',
      { cause: err },
    );
  }
  return new StorageError(
    `حصلت مشكلة في حفظ البيانات على الجهاز${err?.message ? `: ${err.message}` : ''}. جرّب تاني، ولو استمرت اعمل نسخة احتياطية.`,
    { cause: err || null },
  );
}

export function uid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 6)}`;
}

let dbPromise = null;

export function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new StorageError('المتصفح ده لا يدعم تخزين IndexedDB، فالدولاب مش هيقدر يحفظ على الجهاز.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const from = event.oldVersion;
      // ترحيلات متتابعة إضافية فقط: لا حذف مخزن ولا إعادة تفسير حقل (DATA-12).
      if (from < 1) {
        const items = db.createObjectStore('items', { keyPath: 'id' });
        items.createIndex('world', 'world');
        items.createIndex('category', 'category');
        items.createIndex('status', 'status');
        items.createIndex('world_category', ['world', 'category']);
        db.createObjectStore('photos', { keyPath: 'id' });
        const outfits = db.createObjectStore('outfits', { keyPath: 'id' });
        outfits.createIndex('world', 'world');
        const wearLog = db.createObjectStore('wearLog', { keyPath: 'id' });
        wearLog.createIndex('date', 'date');
        wearLog.createIndex('world_date', ['world', 'date']);
        db.createObjectStore('rules', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'key' });
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(wrapError(request.error));
    };
    request.onblocked = () => {
      /* v15: reset the cached promise — it used to stay rejected forever, so
         every later open failed with the same stale error even after the
         other window closed. */
      dbPromise = null;
      reject(new StorageError('فيه نافذة تانية مفتوحة للدولاب مانعة تحديث البيانات. اقفل النوافذ التانية وافتح التطبيق من جديد.'));
    };
  });
  return dbPromise;
}

export function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(wrapError(request.error));
  });
}

// معاملة واحدة على مخازن مسماة. fn تستلم أدوات مربوطة بالمعاملة وتعيد قيمة
// أو وعدًا؛ النجاح لا يُعلن إلا بعد اكتمال المعاملة نفسها (DATA-69).
export async function tx(storeNames, mode, fn) {
  const db = await openDb();
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(names, mode);
    } catch (err) {
      reject(wrapError(err));
      return;
    }
    const helpers = {
      store: (name) => transaction.objectStore(name),
      getAll: (name) => reqToPromise(transaction.objectStore(name).getAll()),
      getAllKeys: (name) => reqToPromise(transaction.objectStore(name).getAllKeys()),
      getOne: (name, key) => reqToPromise(transaction.objectStore(name).get(key)),
      put: (name, value) => reqToPromise(transaction.objectStore(name).put(value)),
      delete: (name, key) => reqToPromise(transaction.objectStore(name).delete(key)),
      clear: (name) => reqToPromise(transaction.objectStore(name).clear()),
    };
    let result;
    let fnError = null;
    Promise.resolve()
      .then(() => fn(helpers))
      .then((value) => { result = value; })
      .catch((err) => {
        fnError = err;
        try { transaction.abort(); } catch { /* المعاملة انتهت أصلًا */ }
      });
    transaction.oncomplete = () => {
      if (fnError) reject(wrapError(fnError));
      else resolve(result);
    };
    transaction.onerror = () => reject(wrapError(fnError || transaction.error));
    transaction.onabort = () => reject(wrapError(fnError || transaction.error));
  });
}

export async function getAll(store) {
  return tx([store], 'readonly', (h) => h.getAll(store));
}

export async function getAllKeys(store) {
  return tx([store], 'readonly', (h) => h.getAllKeys(store));
}

export async function getOne(store, id) {
  const value = await tx([store], 'readonly', (h) => h.getOne(store, id));
  return value ?? null;
}

export async function putOne(store, value) {
  await tx([store], 'readwrite', (h) => h.put(store, value));
  return value;
}

export async function deleteOne(store, id) {
  await tx([store], 'readwrite', (h) => h.delete(store, id));
}
