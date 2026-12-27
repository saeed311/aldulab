/* «الدولاب» shared UI helpers. Pure string builders, no DOM access.
   Icons: Phosphor regular (MIT, phosphoricons.com), one family, inline
   sprite symbols #i-<name> declared in index.html / assets/icons.svg. */
import { anim } from './anim.js';
import {
  GARMENT_ICON_BY_ID, resolveGarmentIcon, defaultGarmentIcon,
} from '../domain/garment-icons.js';

export { resolveGarmentIcon, defaultGarmentIcon };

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
    ${actionLabel ? `<button type="button" class="btn btn-primary" ${actionId ? `id="${esc(actionId)}"` : ''} data-action="${esc(actionId || 'empty-action')}">${esc(actionLabel)}</button>` : ''}
  </div>`;
}


/* Transparent garment illustration from the 57-icon library
   (domain/garment-icons.js), tinted with the item's own color. The user's
   explicit iconId wins; otherwise the subcategory default. No background
   rect: the drawing floats on a soft tint of the garment color. */
// لون القطعة كما اختاره المستخدم بالضبط هو جسم الأيقونة؛ الظل واللمعة
// مشتقان منه (أغمق/أفتح)، ولون التفاصيل يتبدل بحسب إضاءة اللون حتى تفضل
// الخطوط مقروءة على الأبيض والأسود والأصفر والكحلي في الثيمين.
function parseHex(hex) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const toHex = (rgb) => '#' + rgb.map((v) =>
  Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (rgb, target, f) => rgb.map((v, i) => v + (target[i] - v) * f);

export function garmentColorVars(colorHex) {
  const rgb = parseHex(colorHex) || [138, 143, 152];
  const exact = toHex(rgb);
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  return {
    '--garment': exact,
    '--garment-dark': toHex(mix(rgb, [0, 0, 0], 0.38)),
    '--garment-light': toHex(mix(rgb, [255, 255, 255], 0.42)),
    '--garment-detail': lum > 0.55 ? '#25224D' : '#FFFFFF',
  };
}
export const garmentVarsStyle = (colorHex) => Object.entries(garmentColorVars(colorHex))
  .map(([k, v]) => `${k}:${v}`).join(';');

export function garmentIconArt(iconId, colorHex, cls = '') {
  const icon = GARMENT_ICON_BY_ID[iconId] || GARMENT_ICON_BY_ID.tshirt;
  /* v11: art sits on the neutral tray; the color dot lives in the tile
     meta row, never overlapping the art. */
  return `<span class="garment-art ${esc(cls)}" style="${garmentVarsStyle(colorHex)}" aria-hidden="true">
    <svg viewBox="0 0 120 110" fill="none" focusable="false"><g class="g-body">${icon.svg}</g></svg></span>`;
}

/* Curated atelier accent presets (v11). Stored hex = text-safe on the
   light sand bg; main.js applyTheme derives the dark/bright/soft family
   and touches --accent vars ONLY (never --primary). Saffron is default. */
export const ACCENT_PRESETS = [
  { id: 'saffron', label: 'زعفراني', hex: '#925400' },
  { id: 'indigo', label: 'نيلي', hex: '#322C78' },
  { id: 'burgundy', label: 'عنابي', hex: '#7A2230' },
  { id: 'forest', label: 'أخضر غابة', hex: '#1E5B3A' },
  { id: 'charcoal', label: 'فحمي', hex: '#33302E' },
];
export const DEFAULT_ACCENT = ACCENT_PRESETS[0].hex;

/** Outfit score is always an integer (never 80.9). */
export const scoreText = (n) => String(Math.round(Number(n) || 0));

/** Equal-width segmented control (single-select). options: [{id,label,icon?}] */
export function segmented(options, current, { act = '', label = '' } = {}) {
  return `<div class="segmented" role="group" aria-label="${esc(label)}">
    ${options.map((o) => `<button type="button" class="segmented-option"
      ${act ? `data-act="${esc(act)}"` : ''} data-id="${esc(o.id)}"
      aria-pressed="${o.id === current}">${o.icon ? icon(o.icon) : ''}${esc(o.label)}</button>`).join('')}
  </div>`;
}

export function garmentArt(item, cls = '') {
  return garmentIconArt(resolveGarmentIcon(item), item?.colorHex, cls);
}

/** Garment-label tile. The caller hydrates img[data-photo] with an object
    URL (or removes it, leaving the color swatch with the item initial). */
export function itemTile(item, { photoIds = null, defs = null } = {}) {
  const name = item?.name ?? 'قطعة';
  const color = item?.colorHex ?? item?.color ?? '';
  const photoId = item?.photoId ?? item?.photoIds?.[0] ?? '';
  const hasPhoto = photoId && (!photoIds || photoIds.has?.(photoId) || photoIds.includes?.(photoId));
  const badge = statusBadge(item, defs);
  const neglected = Number(item?.neglectedDays) > 0
    ? `<span class="badge badge-warn">${icon('warning-circle')}منسية <span class="num">${esc(item.neglectedDays)}</span> يوم</span>` : '';
  return `<button type="button" class="tile" data-item-id="${esc(item?.id ?? '')}" aria-label="${esc(name)}">
    <span class="tile-tray">
      ${garmentArt(item)}
      ${hasPhoto ? `<img data-photo="${esc(photoId)}" alt="${esc(name)}${item?.colorName ? '، ' + esc(item.colorName) : ''}" loading="lazy">` : ''}
    </span>
    <span class="tile-name"><span class="tile-name-text">${esc(name)}</span></span>
    <span class="tile-meta">
      ${color ? `<span class="color-dot" style="--dot:${esc(color)}" aria-hidden="true"></span>` : ''}
      ${item?.colorName ? `<span class="tile-meta-text">${esc(item.colorName)}</span>` : ''}
      ${badge}${neglected}
    </span>
  </button>`;
}
