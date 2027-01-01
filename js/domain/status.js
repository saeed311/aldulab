// domain/status.js — مصدر الحقيقة الوحيد لحالات القطعة.
// المشكلة اللي الملف ده بيقفلها: البيانات بتخزّن 'needs_wash' والوسوم القديمة
// في common.js كانت مكتوبة 'needs-wash'، فطلعت شارة بمفتاح إنجليزي خام في
// الدولاب وتفاصيل القطعة. الحل: معرّف قانوني واحد + تطبيع متسامح للقراءة
// (بدون أي كتابة فوق بيانات المستخدم) + وصف واحد (اسم/أيقونة/لون) لكل حالة.

/** كل الحالات القانونية ومعرّفها المخزّن. */
export const STATUS_IDS = [
  'clean', 'needs_wash', 'washing', 'repair', 'lent', 'stored', 'archived',
];

const ALIASES = {
  'needs-wash': 'needs_wash',
  needswash: 'needs_wash',
  dirty: 'needs_wash',
  'in-wash': 'washing',
  in_wash: 'washing',
  laundry: 'washing',
  'repair-needed': 'repair',
  repaired: 'repair',
  borrowed: 'lent',
  loaned: 'lent',
  'stored-seasonal': 'stored',
  archive: 'archived',
};

/** يرجّع المعرّف القانوني؛ أي قيمة غريبة ترجع كما هي لا تُخترع لها حالة. */
export function canonicalStatus(id) {
  const raw = String(id ?? '').trim().toLowerCase();
  if (!raw) return 'clean';
  if (STATUS_IDS.includes(raw)) return raw;
  return ALIASES[raw] || String(id);
}

/** وصف الحالة: اسم عربي احتياطي وأيقونة ولون شارة. التعريفات تسبق هذا الجدول. */
export const STATUS_META = {
  clean: { label: 'نظيف', icon: 'check', badge: 'badge-success', available: true },
  needs_wash: { label: 'يحتاج غسيل', icon: 'drop', badge: 'badge-warn', available: false },
  washing: { label: 'في الغسيل', icon: 'bathtub', badge: 'badge-teal', available: false },
  repair: { label: 'عند الخياط', icon: 'scissors', badge: 'badge-danger', available: false },
  lent: { label: 'مُعارة', icon: 'hand-pointing', badge: 'badge-accent', available: false },
  stored: { label: 'مخزّن للموسم', icon: 'archive', badge: '', available: false },
  archived: { label: 'مؤرشف', icon: 'eye-slash', badge: '', available: false },
};

export function statusMeta(id) {
  const key = canonicalStatus(id);
  return STATUS_META[key] || { label: key, icon: 'info', badge: '', available: false };
}

/**
 * حالة قطعة كما تُقرأ في الواجهة. تقبل قطعة أو نصًا.
 * ملاحظة: لا تكتب شيئًا على القرص؛ التطبيع قراءة فقط.
 */
export function statusOf(itemOrId) {
  if (itemOrId && typeof itemOrId === 'object') {
    return canonicalStatus(itemOrId.statusId || itemOrId.status);
  }
  return canonicalStatus(itemOrId);
}

/** هل الحالة تعني إن القطعة متاحة للبس؟ يقرأ تعريف المستخدم ثم الجدول. */
export function isAvailableStatus(id, defs) {
  const key = canonicalStatus(id);
  if (!key || key === 'archived') return false;
  const list = Array.isArray(defs) ? defs : defs?.statuses;
  if (Array.isArray(list)) {
    const hit = list.find((d) => d && (canonicalStatus(d.id) === key));
    if (hit) return !!hit.available;
    return key === 'clean';
  }
  return !!STATUS_META[key]?.available;
}
