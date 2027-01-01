// تعريفات المستخدم القابلة للتحرير: عوالم وفئات وألوان ومواسم ومناسبات وحالات
// وحقول مخصصة وقوالب ودرجات رسمية. بذور افتراضية لا حدود نظام (§2، ALG-47/48،
// DATA-72..80). منطق نقي بلا DOM.

import { COLOR_DICTIONARY, isValidHex, normalizeHex } from './colors.js';

export const DEFINITION_SECTIONS = [
  'worlds', 'categories', 'colors', 'seasons', 'occasions',
  'statuses', 'formalityLabels', 'customFields', 'templates',
];

export const ROLES = [
  'top', 'bottom', 'one', 'outer', 'shoes',
  'inner_top', 'inner_bottom', 'socks', 'accessory',
];

export const DEFAULT_WEIGHTS = { neglect: 30, antiRepeat: 25, color: 25, context: 10, preferences: 10 };
export const WEIGHT_KEYS = Object.keys(DEFAULT_WEIGHTS);

const COLOR_IDS = {
  'أسود': 'black', 'أبيض': 'white', 'أوف وايت': 'off_white', 'رمادي فاتح': 'light_gray',
  'فحمي': 'charcoal', 'كحلي': 'navy', 'أزرق جينز': 'denim', 'بيج': 'beige',
  'جملي': 'camel', 'كاكي': 'khaki', 'بني': 'brown', 'بني غامق': 'dark_brown',
  'ذهبي': 'gold', 'فضي': 'silver', 'أزرق': 'blue', 'سماوي': 'sky',
  'تركوازي': 'teal', 'أخضر': 'green', 'زيتي': 'olive', 'نعناعي': 'mint',
  'أحمر': 'red', 'نبيتي': 'burgundy', 'مرجاني': 'coral', 'وردي': 'pink',
  'برتقالي': 'orange', 'أصفر': 'yellow', 'خردلي': 'mustard', 'موف': 'mauve',
  'ليلكي': 'lilac',
};

// [id, name, {role?, icon?}] — icon معرف أيقونة الملابس الافتراضية للنوع.
function subs(list) {
  return list.map(([id, name, opts], i) => {
    const s = { id, name, sortOrder: i, archived: false };
    if (opts?.role) s.role = opts.role;
    if (opts?.icon) s.icon = opts.icon;
    return s;
  });
}

// بذور جديدة في كل استدعاء؛ تعديل الناتج لا يلوث الافتراضي.
export function defaultDefinitions() {
  return {
    worlds: [
      { id: 'outing', name: 'خروج', icon: 'briefcase', neglectDays: 21, sortOrder: 0, archived: false },
      { id: 'home', name: 'بيت', icon: 'house', neglectDays: 14, sortOrder: 1, archived: false },
      { id: 'inner', name: 'داخلي', icon: 'shield-check', neglectDays: 10, sortOrder: 2, archived: false },
      { id: 'sport', name: 'ترنجات ورياضي', icon: 'wind', neglectDays: 14, sortOrder: 3, archived: false },
    ],
    categories: [
      {
        id: 'top', name: 'علوي', role: 'top', icon: 't-shirt', sortOrder: 0, archived: false,
        subs: subs([
          ['tshirt', 'تيشيرت', { icon: 'tshirt' }],
          ['tshirt_long', 'تيشيرت بكم', { icon: 'tshirt_long' }],
          ['shirt', 'قميص بأكمام', { icon: 'shirt_long' }],
          ['shirt_short', 'قميص نص كم', { icon: 'shirt_short' }],
          ['polo', 'بولو', { icon: 'polo' }],
          ['blouse', 'بلوزة', { icon: 'blouse' }],
          ['pullover', 'بلوفر', { icon: 'pullover' }],
          ['turtleneck', 'هايكول', { icon: 'turtleneck' }],
          ['sweatshirt', 'سويت شيرت', { icon: 'sweatshirt' }],
          ['hoodie', 'هودي', { icon: 'hoodie' }],
          ['vest', 'صديري', { icon: 'vest' }],
          ['home_tshirt', 'تيشيرت بيت', { icon: 'tshirt' }],
          ['home_shirt', 'قميص بيت', { icon: 'shirt_long' }],
          ['home_pullover', 'بلوفر بيت', { icon: 'pullover' }],
          ['home_sweatshirt', 'سويت شيرت بيت', { icon: 'sweatshirt' }],
          ['sport_tshirt', 'تيشيرت تمرين', { icon: 'tshirt' }],
          ['sport_hoodie', 'هودي رياضي', { icon: 'hoodie' }],
          ['sport_sweatshirt', 'سويت شيرت رياضي', { icon: 'sweatshirt' }],
        ]),
      },
      {
        id: 'bottom', name: 'سفلي', role: 'bottom', icon: 'pants', sortOrder: 1, archived: false,
        subs: subs([
          ['jeans', 'بنطلون جينز', { icon: 'jeans' }],
          ['trousers', 'بنطلون قماش', { icon: 'trousers' }],
          ['sirwal', 'شروال', { icon: 'sirwal' }],
          ['shorts', 'شورت', { icon: 'shorts' }],
          ['skirt', 'تنورة', { icon: 'skirt' }],
          ['leggings', 'ليجن', { icon: 'leggings' }],
          ['pajama_pants', 'بنطلون بيجامة', { icon: 'trousers' }],
          ['home_pants', 'بنطلون بيت', { icon: 'trousers' }],
          ['home_shorts', 'شورت بيت', { icon: 'shorts' }],
          ['sport_pants', 'بنطلون رياضي', { icon: 'sport_pants' }],
          ['sport_shorts', 'شورت تمرين', { icon: 'shorts' }],
        ]),
      },
      {
        id: 'one', name: 'قطعة واحدة', role: 'one', icon: 'coat-hanger', sortOrder: 2, archived: false,
        subs: subs([
          ['galabeya', 'جلابية خروج', { icon: 'galabeya' }],
          ['abaya', 'عباية', { icon: 'abaya' }],
          ['dress', 'فستان', { icon: 'dress' }],
          ['suit', 'بدلة', { icon: 'suit' }],
          ['pajama', 'بيجامة كاملة', { icon: 'pajama' }],
          ['home_galabeya', 'جلابية بيت', { icon: 'galabeya' }],
          ['robe', 'روب', { icon: 'robe' }],
          ['tracksuit', 'ترنج كامل', { icon: 'tracksuit' }],
          ['jumpsuit', 'جمبسوت', { icon: 'jumpsuit' }],
        ]),
      },
      {
        id: 'outer', name: 'طبقة خارجية', role: 'outer', icon: 'jacket', sortOrder: 3, archived: false,
        subs: subs([
          ['jacket', 'جاكت', { icon: 'jacket' }],
          ['denim_jacket', 'جاكت جينز', { icon: 'denim_jacket' }],
          ['leather_jacket', 'جاكت جلد', { icon: 'leather_jacket' }],
          ['puffer', 'جاكت منفوخ', { icon: 'puffer' }],
          ['coat', 'بالطو', { icon: 'coat' }],
          ['blazer', 'بليزر', { icon: 'blazer' }],
          ['cardigan', 'كارديجان', { icon: 'cardigan' }],
          ['home_jacket', 'جاكت بيت', { icon: 'jacket' }],
          ['home_cardigan', 'كارديجان بيت', { icon: 'cardigan' }],
          ['sport_jacket', 'جاكت رياضي', { icon: 'jacket' }],
        ]),
      },
      {
        id: 'shoes', name: 'حذاء', role: 'shoes', icon: 'sneaker', sortOrder: 4, archived: false,
        subs: subs([
          ['sneakers', 'كوتشي', { icon: 'sneakers' }],
          ['running_shoes', 'كوتشي جري', { icon: 'running_shoes' }],
          ['leather_shoes', 'حذاء جلد', { icon: 'classic_shoes' }],
          ['classic_shoes', 'حذاء كلاسيك', { icon: 'classic_shoes' }],
          ['boots', 'بوت', { icon: 'boots' }],
          ['sandals', 'صندل', { icon: 'sandals' }],
          ['slippers', 'شبشب', { icon: 'slippers' }],
          ['home_slippers', 'شبشب بيت', { icon: 'slippers' }],
          ['sport_shoes', 'كوتشي رياضي', { icon: 'sneakers' }],
        ]),
      },
      {
        id: 'inner', name: 'داخلي', role: 'inner_top', icon: 'shield-check', sortOrder: 5, archived: false,
        subs: subs([
          ['undershirt', 'فانلة داخلية', { role: 'inner_top', icon: 'undershirt' }],
          ['boxer', 'بوكسر', { role: 'inner_bottom', icon: 'boxer' }],
          ['slip', 'سليب', { role: 'inner_bottom', icon: 'brief' }],
          ['inner_set', 'طقم داخلي', { role: 'inner_top', icon: 'inner_set' }],
          ['thermal_set', 'طقم حراري', { role: 'inner_top', icon: 'thermal_set' }],
          ['thermal_top', 'طقم حراري علوي', { role: 'inner_top', icon: 'thermal_set' }],
          ['thermal_bottom', 'طقم حراري سفلي', { role: 'inner_bottom', icon: 'thermal_set' }],
          ['socks', 'شراب', { role: 'socks', icon: 'socks' }],
          ['socks_short', 'شراب قصير', { role: 'socks', icon: 'socks' }],
          ['socks_long', 'شراب طويل', { role: 'socks', icon: 'socks' }],
          ['socks_sport', 'شراب رياضي', { role: 'socks', icon: 'socks' }],
          ['sports_bra', 'حمالة رياضية', { role: 'inner_top', icon: 'sports_bra' }],
        ]),
      },
      {
        id: 'accessory', name: 'إكسسوار', role: 'accessory', icon: 'watch', sortOrder: 6, archived: false,
        subs: subs([
          ['cap', 'كاب', { icon: 'cap' }],
          ['beanie', 'آيس كاب', { icon: 'beanie' }],
          ['bucket_hat', 'كاب دلو', { icon: 'bucket_hat' }],
          ['scarf', 'شال / كوفية', { icon: 'scarf' }],
          ['tarha', 'طرحة / حجاب', { icon: 'tarha' }],
          ['apron', 'مريلة', { icon: 'apron' }],
          ['gloves', 'جوانتي', { icon: 'gloves' }],
          ['belt', 'حزام', { icon: 'belt' }],
          ['tie', 'كرافتة', { icon: 'tie' }],
          ['watch', 'ساعة', { icon: 'watch' }],
          ['glasses', 'نظارة', { icon: 'glasses' }],
          ['sunglasses', 'نظارة شمس', { icon: 'sunglasses' }],
          ['backpack', 'شنطة ظهر', { icon: 'backpack' }],
          ['handbag', 'شنطة يد', { icon: 'handbag' }],
          ['wallet', 'محفظة', { icon: 'wallet' }],
          ['perfume', 'عطر', { icon: 'perfume' }],
        ]),
      },
    ],
    colors: COLOR_DICTIONARY.map((c, i) => ({
      id: COLOR_IDS[c.name] || `color_${i}`,
      name: c.name, hex: c.hex, neutral: c.neutral, temperature: c.temperature,
      family: c.family, sortOrder: i, archived: false,
    })),
    seasons: [
      { id: 'summer', name: 'صيفي', weather: 'hot', sortOrder: 0, archived: false },
      { id: 'winter', name: 'شتوي', weather: 'cold', sortOrder: 1, archived: false },
      { id: 'all', name: 'طوال السنة', weather: 'all', sortOrder: 2, archived: false },
    ],
    occasions: [
      { id: 'casual', name: 'عادي', formality: 2, worlds: ['outing', 'sport'], sortOrder: 0, archived: false },
      { id: 'work', name: 'جامعة وشغل', formality: 3, worlds: ['outing'], sortOrder: 1, archived: false },
      { id: 'occasion', name: 'مناسبة', formality: 4, worlds: ['outing'], sortOrder: 2, archived: false },
    ],
    statuses: [
      { id: 'clean', name: 'نظيف', icon: 'check-circle', available: true, sortOrder: 0, archived: false },
      { id: 'needs_wash', name: 'يحتاج غسيل', icon: 'drop', available: false, sortOrder: 1, archived: false },
      { id: 'washing', name: 'في الغسيل', icon: 'arrows-clockwise', available: false, sortOrder: 2, archived: false },
      { id: 'repair', name: 'عند الخياط أو الإصلاح', icon: 'scissors', available: false, sortOrder: 3, archived: false },
      { id: 'lent', name: 'مُعارة', icon: 'swap', available: false, sortOrder: 4, archived: false },
      { id: 'stored', name: 'مخزّن للموسم', icon: 'archive', available: false, sortOrder: 5, archived: false },
      { id: 'archived', name: 'مؤرشف', icon: 'archive-box', available: false, sortOrder: 6, archived: false },
    ],
    formalityLabels: {
      '1': 'بيتي خالص', '2': 'كاجوال', '3': 'مرتب', '4': 'رسمي', '5': 'مناسبات',
    },
    customFields: [],
    templates: [],
  };
}

const clone = (v) => JSON.parse(JSON.stringify(v));

// تطبيع عربي للمقارنة: تشكيل وة/ه وي/ى ومسافات.
export function normalizeArabic(text) {
  return String(text || '')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[إأآ]/g, 'ا')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function sanitizeList(rawList, fallbackList, sanitizeOne) {
  if (!Array.isArray(rawList) || rawList.length === 0) return clone(fallbackList);
  const seen = new Set();
  const out = [];
  rawList.forEach((entry, i) => {
    if (!entry || typeof entry !== 'object' || !entry.id) return;
    if (seen.has(entry.id)) return;
    seen.add(entry.id);
    const clean = sanitizeOne(clone(entry), i);
    if (clean) out.push(clean);
  });
  return out.length ? out : clone(fallbackList);
}

const baseFields = (e, i) => {
  e.name = typeof e.name === 'string' && e.name.trim() ? e.name.trim() : String(e.id);
  e.sortOrder = Number.isFinite(e.sortOrder) ? e.sortOrder : i;
  e.archived = !!e.archived;
  return e;
};

// يحوّل أي شكل وارد (نسخة قديمة بلا تعريفات، حقول ناقصة) إلى تعريفات كاملة آمنة.
// قسم موجود غير فارغ يُحترم كما هو بعد التنظيف؛ لا إعادة بذر فوق تعديلات المستخدم.
export function normalizeDefinitions(raw) {
  const defaults = defaultDefinitions();
  if (!raw || typeof raw !== 'object') return defaults;
  const defs = {};

  defs.worlds = sanitizeList(raw.worlds, defaults.worlds, (e, i) => {
    baseFields(e, i);
    e.icon = e.icon || 'circle';
    e.neglectDays = Number.isFinite(e.neglectDays)
      ? Math.max(1, Math.min(365, Math.round(e.neglectDays))) : 14;
    return e;
  });
  if (!defs.worlds.some((w) => !w.archived)) defs.worlds[0].archived = false;

  defs.categories = sanitizeList(raw.categories, defaults.categories, (e, i) => {
    baseFields(e, i);
    e.role = ROLES.includes(e.role) ? e.role : 'top';
    e.icon = e.icon || 'tag';
    e.subs = Array.isArray(e.subs)
      ? e.subs.filter((s) => s && s.id).map((s, j) => baseFields(clone(s), j))
      : [];
    return e;
  });

  defs.colors = sanitizeList(raw.colors, defaults.colors, (e, i) => {
    baseFields(e, i);
    e.hex = normalizeHex(e.hex) || '#808080';
    e.neutral = !!e.neutral;
    e.temperature = ['warm', 'cool', 'neutral'].includes(e.temperature) ? e.temperature : 'neutral';
    e.family = e.family || e.name;
    return e;
  });

  defs.seasons = sanitizeList(raw.seasons, defaults.seasons, (e, i) => {
    baseFields(e, i);
    e.weather = ['hot', 'mild', 'cold', 'all'].includes(e.weather) ? e.weather : 'all';
    return e;
  });

  defs.occasions = sanitizeList(raw.occasions, defaults.occasions, (e, i) => {
    baseFields(e, i);
    e.formality = Number.isFinite(e.formality) ? Math.max(1, Math.min(5, e.formality)) : 2;
    e.worlds = Array.isArray(e.worlds) ? e.worlds.filter((w) => typeof w === 'string') : [];
    return e;
  });

  defs.statuses = sanitizeList(raw.statuses, defaults.statuses, (e, i) => {
    baseFields(e, i);
    e.icon = e.icon || 'circle';
    e.available = !!e.available;
    return e;
  });
  // سلامة لا ذوق: «نظيفة» متاحة دائمًا و«مؤرشفة» غير متاحة دائمًا (ALG-47).
  for (const s of defs.statuses) {
    if (s.id === 'clean') { s.available = true; s.archived = false; }
    if (s.id === 'archived') s.available = false;
  }
  if (!defs.statuses.some((s) => s.available && !s.archived)) {
    defs.statuses[0].available = true;
    defs.statuses[0].archived = false;
  }

  defs.formalityLabels = { ...defaults.formalityLabels };
  if (raw.formalityLabels && typeof raw.formalityLabels === 'object') {
    for (const [k, v] of Object.entries(raw.formalityLabels)) {
      if (typeof v === 'string' && v.trim()) defs.formalityLabels[k] = v.trim();
    }
  }

  defs.customFields = Array.isArray(raw.customFields)
    ? raw.customFields.filter((f) => f && f.id).map((f, i) => {
      const e = baseFields(clone(f), i);
      e.type = ['text', 'number', 'boolean', 'choice', 'date'].includes(e.type) ? e.type : 'text';
      e.options = Array.isArray(e.options) ? e.options.filter((o) => typeof o === 'string') : [];
      return e;
    })
    : [];

  defs.templates = Array.isArray(raw.templates)
    ? raw.templates.filter((t) => t && t.id).map((t, i) => {
      const e = baseFields(clone(t), i);
      e.kind = typeof e.kind === 'string' ? e.kind : 'outfit';
      e.payload = e.payload && typeof e.payload === 'object' ? e.payload : {};
      return e;
    })
    : [];

  return defs;
}

// تحقق قبل حفظ تعريف واحد. يعيد رسالة خطأ عربية أو null (DATA-80).
export function validateDefinition(section, def, all) {
  if (!DEFINITION_SECTIONS.includes(section)) return 'قسم تعريفات غير معروف';
  if (!def || typeof def !== 'object') return 'التعريف ناقص';
  const defs = all && typeof all === 'object' ? all : defaultDefinitions();

  if (section === 'formalityLabels') {
    const label = def.label ?? def.name;
    if (!label || !String(label).trim()) return 'اسم درجة الرسمية لا يمكن أن يكون فارغًا';
    if (String(label).trim().length > 40) return 'الاسم أطول من 40 حرفًا';
    return null;
  }

  const name = typeof def.name === 'string' ? def.name.trim() : '';
  if (!name) return 'الاسم لا يمكن أن يكون فارغًا';
  if (name.length > 40) return 'الاسم أطول من 40 حرفًا';

  const siblings = Array.isArray(defs[section]) ? defs[section] : [];
  const dup = siblings.some((s) => s.id !== def.id
    && normalizeArabic(s.name) === normalizeArabic(name));
  if (dup) return `فيه تعريف بنفس الاسم «${name}» في القسم ده`;

  switch (section) {
    case 'worlds':
      if (def.neglectDays != null
        && (!Number.isFinite(def.neglectDays) || def.neglectDays < 1 || def.neglectDays > 365)) {
        return 'فترة الإهمال لازم تكون من يوم إلى 365 يوم';
      }
      break;
    case 'categories':
      if (!ROLES.includes(def.role)) return 'دور التركيب غير معروف';
      if (Array.isArray(def.subs)) {
        const names = new Set();
        for (const sub of def.subs) {
          if (!sub.name || !String(sub.name).trim()) return 'اسم فئة فرعية فارغ';
          const key = normalizeArabic(sub.name);
          if (names.has(key)) return `فئة فرعية مكررة «${sub.name}»`;
          names.add(key);
          if (sub.role && !ROLES.includes(sub.role)) return 'دور فئة فرعية غير معروف';
        }
      }
      break;
    case 'colors':
      if (!isValidHex(def.hex)) return 'لون الهيكس غير صالح، مثال #1F2A44';
      if (def.temperature && !['warm', 'cool', 'neutral'].includes(def.temperature)) {
        return 'حرارة اللون لازم تكون دافئة أو باردة أو محايدة';
      }
      break;
    case 'seasons':
      if (!['hot', 'mild', 'cold', 'all'].includes(def.weather)) {
        return 'انتماء الموسم للجو لازم يكون حر أو معتدل أو برد أو طوال السنة';
      }
      break;
    case 'occasions':
      if (!Number.isFinite(def.formality) || def.formality < 1 || def.formality > 5) {
        return 'رسمية المناسبة المستهدفة من 1 إلى 5';
      }
      break;
    case 'statuses':
      if (def.id === 'clean' && def.available === false) {
        return 'حالة «نظيف» لازم تفضل متاحة للاقتراح';
      }
      if (def.id === 'archived' && def.available === true) {
        return 'المؤرشفة لا تدخل الاقتراح أبدًا';
      }
      break;
    case 'customFields':
      if (!['text', 'number', 'boolean', 'choice', 'date'].includes(def.type)) {
        return 'نوع الحقل المخصص غير معروف';
      }
      if (def.type === 'choice' && (!Array.isArray(def.options) || def.options.length === 0)) {
        return 'حقل الاختيار محتاج خيارات';
      }
      break;
    case 'templates':
      if (!def.kind) return 'نوع القالب ناقص';
      break;
    default:
      break;
  }
  return null;
}

// ترحيل تصنيف الملابس (v2): يضيف الفئات الفرعية الجديدة الغائبة فقط إلى
// فئات موجودة بمعرفها، ولا يمس إعادة تسمية/أرشفة/فرعيات المستخدم. يُستدعى
// مرة واحدة من repo بعلم إصدار محفوظ، فحذف المستخدم لاحقًا لا يُبعث من جديد.
export function mergeGarmentTaxonomy(defs) {
  const current = normalizeDefinitions(defs);
  const defaults = defaultDefinitions();
  let added = 0;
  for (const defCat of defaults.categories) {
    const cat = current.categories.find((c) => c.id === defCat.id);
    if (!cat) continue;
    cat.subs = Array.isArray(cat.subs) ? cat.subs : [];
    const haveIds = new Set(cat.subs.map((x) => x.id));
    const haveNames = new Set(cat.subs.map((x) => normalizeArabic(x.name)));
    for (const sub of defCat.subs) {
      if (haveIds.has(sub.id) || haveNames.has(normalizeArabic(sub.name))) {
        // فرعية قائمة بلا أيقونة: اربطها بأيقونتها الافتراضية دون مساس بالاسم.
        const existing = cat.subs.find((x) => x.id === sub.id)
          || cat.subs.find((x) => normalizeArabic(x.name) === normalizeArabic(sub.name));
        if (existing && !existing.icon && sub.icon) existing.icon = sub.icon;
        continue;
      }
      cat.subs.push({ ...clone(sub), sortOrder: cat.subs.length });
      haveIds.add(sub.id);
      haveNames.add(normalizeArabic(sub.name));
      added += 1;
    }
  }
  return { defs: current, added };
}

// استعادة بذور قسم واحد فقط؛ بقية الأقسام والقطع لا تُمس (DATA-79).
export function restoreSection(defs, section) {
  const current = normalizeDefinitions(defs);
  const defaults = defaultDefinitions();
  if (!DEFINITION_SECTIONS.includes(section)) return current;
  if (Array.isArray(defaults[section])) {
    const defaultIds = new Set(defaults[section].map((d) => d.id));
    const extras = (current[section] || []).filter((d) => !defaultIds.has(d.id))
      .map((d) => ({ ...clone(d), archived: true }));
    current[section] = [...clone(defaults[section]), ...extras];
  } else {
    current[section] = clone(defaults[section]);
  }
  return current;
}

// عدّ أثر حذف/أرشفة تعريف قبل تنفيذه (DATA-76). يعيد تفصيلًا ومجموعًا.
export function impactCount(section, id, items = [], outfits = [], rules = []) {
  const itemList = items || [];
  const outfitList = outfits || [];
  const ruleList = rules || [];
  let itemHits = 0;
  let outfitHits = 0;
  let ruleHits = 0;

  const payloadHas = (payload, value) => {
    if (!payload || typeof payload !== 'object') return false;
    return Object.values(payload).some((v) => v === value
      || (Array.isArray(v) && v.includes(value)));
  };

  switch (section) {
    case 'worlds':
      itemHits = itemList.filter((it) => it.world === id
        || (it.allowedWorlds || []).includes(id)).length;
      outfitHits = outfitList.filter((o) => o.world === id).length;
      break;
    case 'categories':
      itemHits = itemList.filter((it) => it.category === id).length;
      break;
    case 'subcategories':
      itemHits = itemList.filter((it) => it.subcategory === id).length;
      break;
    case 'colors':
      itemHits = itemList.filter((it) => it.colorName === id
        || (it.secondaryColors || []).some((c) => c.name === id)).length;
      ruleHits = ruleList.filter((r) => payloadHas(r.payload, id)).length;
      break;
    case 'seasons':
      itemHits = itemList.filter((it) => it.season === id).length;
      break;
    case 'statuses':
      itemHits = itemList.filter((it) => it.status === id).length;
      break;
    case 'occasions':
      outfitHits = outfitList.filter((o) => o.occasion === id).length;
      ruleHits = ruleList.filter((r) => payloadHas(r.payload?.scope, id)).length;
      break;
    case 'customFields':
      itemHits = itemList.filter((it) => it.customValues
        && it.customValues[id] !== undefined && it.customValues[id] !== ''
        && it.customValues[id] !== null).length;
      break;
    case 'formalityLabels':
      itemHits = itemList.filter((it) => String(Math.round(it.formality || 0)) === String(id)).length;
      break;
    default:
      break;
  }
  return { items: itemHits, outfits: outfitHits, rules: ruleHits, total: itemHits + outfitHits + ruleHits };
}

// إعادة ترتيب عنصر خطوة واحدة؛ يعيد قائمة جديدة بـ sortOrder معاد ترقيمه.
export function reorder(list, id, dir) {
  const arr = [...(list || [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const idx = arr.findIndex((e) => e.id === id);
  const step = dir === 'up' || dir === -1 ? -1 : 1;
  const target = idx + step;
  if (idx >= 0 && target >= 0 && target < arr.length) {
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
  }
  return arr.map((e, i) => ({ ...e, sortOrder: i }));
}

// أوزان الاقتراح (ALG-41/42): خام مقصوص 0..70، وفعلي مطبّع لمجموع 100.
// مجموع خام صفر مستحيل: يرجع للافتراضي ويُبلَّغ في clamped.
export function normalizeWeights(w) {
  const raw = {};
  const clamped = [];
  for (const key of WEIGHT_KEYS) {
    const v = w && Number.isFinite(w[key]) ? w[key] : DEFAULT_WEIGHTS[key];
    const c = Math.max(0, Math.min(70, v));
    if (c !== v) clamped.push(key);
    raw[key] = c;
  }
  let sum = WEIGHT_KEYS.reduce((s, k) => s + raw[k], 0);
  if (sum <= 0) {
    Object.assign(raw, DEFAULT_WEIGHTS);
    sum = 100;
    clamped.push('all-zero-reset');
  }
  const effective = {};
  for (const key of WEIGHT_KEYS) effective[key] = (raw[key] / sum) * 100;
  return { raw, effective, clamped };
}

// اسم عرض تعريف بمعرفه؛ الفرعيات تُبحث داخل الفئات، والرسمية من الملصقات.
export function defLabel(defs, section, id, fallback) {
  const d = defs && typeof defs === 'object' ? defs : defaultDefinitions();
  if (section === 'formalityLabels') {
    return d.formalityLabels?.[String(id)] ?? fallback ?? String(id ?? '');
  }
  if (section === 'subcategories') {
    for (const cat of d.categories || []) {
      const sub = (cat.subs || []).find((s) => s.id === id || s.name === id);
      if (sub) return sub.name;
    }
    return fallback ?? String(id ?? '');
  }
  const list = Array.isArray(d[section]) ? d[section] : [];
  const hit = list.find((e) => e.id === id || e.name === id);
  return hit ? hit.name : (fallback ?? String(id ?? ''));
}

export function findDefinition(defs, section, id) {
  const list = defs && Array.isArray(defs[section]) ? defs[section] : [];
  return list.find((e) => e.id === id || e.name === id) || null;
}

// هل حالة متاحة للاقتراح بحسب تعريفها؟ المؤرشفة مستبعدة دائمًا (ALG-47).
export function statusAvailable(statusId, defs) {
  if (!statusId || statusId === 'archived') return false;
  const def = findDefinition(defs, 'statuses', statusId);
  if (def) return !!def.available; // أرشفة التعريف تخفيه من الاختيارات الجديدة ولا تغيّر حالة قطع قائمة
  return statusId === 'clean';
}
