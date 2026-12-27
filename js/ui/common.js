/* «الدولاب» shared UI helpers. Pure string builders, no DOM access.
   Icons: Phosphor regular (MIT, phosphoricons.com), one family, inline
   sprite symbols #i-<name> declared in index.html / assets/icons.svg. */
import { anim } from './anim.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** icon('sun') | icon('sun', 'icon-20') -> sprite <use>, decorative by default. */
export function icon(name, cls = '') {
  return `<svg class="icon${cls ? ' ' + esc(cls) : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(name)}"/></svg>`;
}

export function fmtDate(value, opts = {}) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    day: 'numeric', month: 'long', year: 'numeric', ...opts,
  }).format(d);
}

export function debounce(fn, ms = 160) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/** WCAG contrast ratio between two #rgb/#rrggbb colors, 1..21. */
export function contrastRatio(hexA, hexB) {
  const lum = (hex) => {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    const [r, g, b] = [0, 2, 4].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(hexA), lum(hexB)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

/* Definition lookup: accepts defs as {worlds|categories|statuses: [...]},
   a bare array, or an id->label map. Entries may use label or name.
   Argument order may be (id, defs) or (defs, id); both are honored. */
const DEFAULT_LABELS = {
  out: 'خروج', home: 'بيت', under: 'داخلي', sport: 'ترنجات ورياضي',
  clean: 'نظيف', 'needs-wash': 'يحتاج غسيل', washing: 'في الغسيل',
  repair: 'يحتاج إصلاح', lent: 'مُعار', stored: 'مخزّن موسميًا',
  archived: 'مؤرشف',
};
function lookup(kind, a, b) {
  const [id, defs] = (typeof a === 'string' || a == null) ? [a, b] : [b, a];
  const list = Array.isArray(defs) ? defs : defs?.[kind];
  if (Array.isArray(list)) {
    const hit = list.find((d) => d && (d.id === id || d.key === id));
    if (hit) return hit.label ?? hit.name ?? id;
  } else if (defs && typeof defs === 'object' && typeof defs[id] === 'string') {
    return defs[id];
  }
  return DEFAULT_LABELS[id] ?? id ?? '';
}
export const worldLabel = (a, b) => lookup('worlds', a, b);
export const categoryLabel = (a, b) => lookup('categories', a, b);
export const statusLabel = (a, b) => lookup('statuses', a, b);

const STATUS_META = {
  clean: ['check', 'badge-success'],
  'needs-wash': ['drop', 'badge-warn'],
  washing: ['bathtub', 'badge-teal'],
  repair: ['scissors', 'badge-danger'],
  lent: ['hand-pointing', 'badge-accent'],
  stored: ['archive', ''],
  archived: ['eye-slash', ''],
};

/** Status badge (icon + text). Clean items get no badge unless forced. */
export function statusBadge(item, defs, { force = false } = {}) {
  const status = typeof item === 'string' ? item : item?.status;
  if (!status || (status === 'clean' && !force)) return '';
  const [ic, cls] = STATUS_META[status] ?? ['info', ''];
  return `<span class="badge ${cls}">${icon(ic)}${esc(statusLabel(status, defs))}</span>`;
}

/** Empty state: transparent ANIM art, one title, one line, one action. */
export function emptyState({ animId = 'ANIM-10', title = '', body = '', actionLabel = '', actionId = '' } = {}) {
  return `<div class="empty-state">
    <div class="anim-wrap">${anim(animId)}</div>
    ${title ? `<h2 class="display-title">${esc(title)}</h2>` : ''}
    ${body ? `<p>${esc(body)}</p>` : ''}
    ${actionLabel ? `<button type="button" class="btn btn-accent" ${actionId ? `id="${esc(actionId)}"` : ''} data-action="${esc(actionId || 'empty-action')}">${esc(actionLabel)}</button>` : ''}
  </div>`;
}


/* Transparent garment illustration per category, tinted with the item's own
   color. Used wherever a piece has no photo yet, so cards never degrade to
   a plain color block with text. No background rect: the drawing floats on
   a soft tint of the garment color mixed into the surface token. */
const GARMENT_PATHS = {
  top: '<path d="M38 30 L20 44 L31 58 L37 52 L37 92 L83 92 L83 52 L89 58 L100 44 L82 30 Q60 42 38 30 Z"/><path class="g-stitch" d="M44 74 H76"/>',
  bottom: '<path d="M40 18 H80 L84 96 H66 L60 48 L54 96 H36 Z"/><path class="g-line" d="M40 32 H80 M60 32 V46"/><path class="g-stitch" d="M42 86 H52 M68 86 H78"/>',
  outer: '<path d="M42 18 L24 32 L32 86 L40 82 L40 98 L80 98 L80 82 L88 86 L96 32 L78 18 L66 32 H54 Z"/><path class="g-line" d="M54 18 L60 34 L66 18 M60 34 V98 M40 90 H80"/><path class="g-stitch" d="M45 78 H55 M65 78 H75"/>',
  shoes: '<path d="M14 72 L15 50 Q15 44 22 44 L34 44 Q48 44 58 32 Q66 22 78 30 Q94 44 108 54 Q118 60 117 72 Z"/><path class="g-sole" d="M12 72 H118 L116 86 Q64 91 14 86 Z"/><path class="g-stitch" d="M20 79 H110"/><path class="g-line" d="M60 40 L72 50 M70 34 L82 44 M80 36 L90 46 M22 54 Q34 50 44 54"/>',
  one: '<path d="M42 16 Q60 8 78 16 L92 30 L82 44 L78 40 L78 62 L42 62 L42 40 L38 44 L28 30 Z"/><path d="M44 62 H76 L79 98 H65 L60 74 L55 98 H41 Z"/><path class="g-stitch" d="M42 54 H78"/>',
  inner: '<path d="M40 24 Q60 38 80 24 L88 38 L80 44 L80 62 L40 62 L40 44 L32 38 Z"/><path d="M40 70 H80 L78 96 Q69 86 60 86 Q51 86 42 96 Z"/><path class="g-stitch" d="M46 54 H74 M46 78 H74"/>',
  inner_top: '<path d="M38 26 Q60 42 82 26 L92 42 L82 50 L82 94 L38 94 L38 50 L28 42 Z"/><path class="g-stitch" d="M46 80 H74"/><path class="g-line" d="M44 34 Q60 46 76 34"/>',
  inner_bottom: '<path d="M36 30 H84 L86 78 Q73 64 60 64 Q47 64 34 78 Z"/><path class="g-line" d="M36 44 H84"/><path class="g-stitch" d="M42 70 Q60 58 78 70"/>',
  accessory: '<path d="M28 52 Q32 24 60 24 Q88 24 92 52 L104 52 Q108 52 108 58 Q108 64 100 64 H20 Q12 64 12 58 Q12 52 16 52 Z"/><path class="g-stitch" d="M34 44 Q60 34 86 44"/><circle cx="60" cy="24" r="4" class="g-dot"/>',
};
export function garmentArt(item, cls = '') {
  const cat = item?.categoryId || item?.category || item?.role || 'top';
  const sub = String(item?.subcategory || '');
  const key = /undershirt|فانلة/.test(sub) ? 'inner_top'
    : /boxer|بوكسر|brief/.test(sub) ? 'inner_bottom'
    : GARMENT_PATHS[cat] ? cat
    : /shoe|sneaker|كوتشي|حذاء/.test(sub) ? 'shoes'
    : /jacket|coat|جاكت/.test(sub) ? 'outer'
    : /pajama|tracksuit|بيجام|ترنج/.test(sub) ? 'one'
    : /boxer|undershirt|داخلي/.test(sub) ? 'inner' : 'top';
  const color = /^#[0-9a-f]{3,8}$/i.test(item?.colorHex || '') ? item.colorHex : '#8A8F98';
  return `<span class="garment-art ${esc(cls)}" style="--garment:${esc(color)}" aria-hidden="true">
    <svg viewBox="0 0 120 110" fill="none" focusable="false"><g class="g-body">${GARMENT_PATHS[key]}</g></svg>
    <span class="garment-dot" style="background:${esc(color)}"></span></span>`;
}

/** Garment-label tile. The caller hydrates img[data-photo] with an object
    URL (or removes it, leaving the color swatch with the item initial). */
export function itemTile(item, { photoIds = null, defs = null } = {}) {
  const name = item?.name ?? 'قطعة';
  const color = item?.colorHex ?? item?.color ?? '';
  const photoId = item?.photoId ?? item?.photoIds?.[0] ?? '';
  const hasPhoto = photoId && (!photoIds || photoIds.has?.(photoId) || photoIds.includes?.(photoId));
  const badge = statusBadge(item, defs);
  const swatchInk = color && contrastRatio(color, '#FFFFFF') >= contrastRatio(color, '#25224D') ? '#FFFFFF' : '#25224D';
  const neglected = Number(item?.neglectedDays) > 0
    ? `<span class="badge badge-warn">${icon('warning-circle')}منسية <span class="num">${esc(item.neglectedDays)}</span> يوم</span>` : '';
  return `<button type="button" class="tile" data-item-id="${esc(item?.id ?? '')}" aria-label="${esc(name)}">
    <span class="tile-photo">
      ${garmentArt(item)}
      ${hasPhoto ? `<img data-photo="${esc(photoId)}" alt="${esc(name)}${item?.colorName ? '، ' + esc(item.colorName) : ''}" loading="lazy">` : ''}
    </span>
    <span class="tile-name">${color ? `<span class="color-dot" style="background:${esc(color)}" aria-hidden="true"></span>` : ''}<span class="tile-name-text">${esc(name)}</span></span>
    ${badge || neglected ? `<span class="row" style="gap:10px;flex-wrap:wrap">${badge}${neglected}</span>` : ''}
  </button>`;
}
