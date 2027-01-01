/* «الدولاب» shared UI helpers. Pure string builders, no DOM access.
   Icons: Phosphor regular (MIT, phosphoricons.com), one family, inline
   sprite symbols #i-<name> declared in index.html / assets/icons.svg. */
import { anim } from './anim.js';
import {
  GARMENT_ICON_BY_ID, resolveGarmentIcon, defaultGarmentIcon,
} from '../domain/garment-icons.js';
import { canonicalStatus, statusMeta } from '../domain/status.js';
import { labelOf } from './defs.js';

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

/* Status badge (icon + Arabic label). Accepts a status id, an item, a defs
   object, or the whole store — v15: everything funnels through
   domain/status.js so 'needs_wash' can never leak as a raw key again.
   Clean items get no badge unless forced. */
export function statusBadge(source, defsOrStore, { force = false } = {}) {
  const status = canonicalStatus(
    typeof source === 'string' ? source : (source?.statusId || source?.status),
  );
  if (!status || (status === 'clean' && !force)) return '';
  const defs = defsOrStore?.settings?.definitions || defsOrStore?.definitions || defsOrStore || {};
  const meta = statusMeta(status);
  const label = labelOf({ settings: { definitions: defs } }, 'statuses', status) || meta.label;
  return `<span class="badge ${meta.badge}">${icon(meta.icon)}${esc(label)}</span>`;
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


/* Transparent garment illustration from the 62-icon library
   (domain/garment-icons.js), tinted with the item's own color and — since
   v16 — its own pattern (stripes/checks/… in the user's second color).
   The user's explicit iconId wins; otherwise the subcategory default. No
   background rect: the drawing floats on a soft tint of the garment color. */
// لون القطعة كما اختاره المستخدم بالضبط هو جسم الأيقونة؛ الظل واللمعة
// مشتقان منه (أغمق/أفتح)، ولون التفاصيل يتبدل بحسب إضاءة اللون حتى تفضل
// الخطوط مقروءة على الأبيض والأسود والأصفر والكحلي في الثيمين.
import { patternOf, patternDefs, isPatternId } from '../domain/patterns.js';
function parseHex(hex) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const toHex = (rgb) => '#' + rgb.map((v) =>
  Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (rgb, target, f) => rgb.map((v, i) => v + (target[i] - v) * f);

export function garmentColorVars(colorHex, patternHex) {
  const rgb = parseHex(colorHex) || [138, 143, 152];
  const exact = toHex(rgb);
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  const vars = {
    '--garment': exact,
    '--garment-dark': toHex(mix(rgb, [0, 0, 0], 0.38)),
    '--garment-light': toHex(mix(rgb, [255, 255, 255], 0.42)),
    '--garment-detail': lum > 0.55 ? '#25224D' : '#FFFFFF',
  };
  const pat = parseHex(patternHex);
  if (pat) vars['--garment-pattern'] = toHex(pat);
  return vars;
}
export const garmentVarsStyle = (colorHex, patternHex) => Object.entries(garmentColorVars(colorHex, patternHex))
  .map(([k, v]) => `${k}:${v}`).join(';');

let patternSeq = 0;

/* Garment art with the optional v16 pattern. pattern = {type, hex, scale}
   (domain/patterns.js) — null means plain. The pattern fill is a <pattern>
   def whose id is unique per rendered instance. */
export function garmentIconArt(iconId, colorHex, cls = '', pattern = null) {
  const icon = GARMENT_ICON_BY_ID[iconId] || GARMENT_ICON_BY_ID.tshirt;
  const pat = pattern && isPatternId(pattern.type) ? pattern : null;
  const pid = pat ? `gp${++patternSeq}` : '';
  const defs = pat ? patternDefs(pid, pat.type, pat.scale) : '';
  const patStyle = pat ? `;--garment-pattern-fill:url(#${pid})` : '';
  return `<span class="garment-art ${esc(cls)}${pat ? ' has-pattern' : ''}" style="${garmentVarsStyle(colorHex, pat?.hex)}${patStyle}" aria-hidden="true">
    <svg viewBox="0 0 120 110" fill="none" focusable="false">${defs}<g class="g-body">${icon.svg}</g></svg></span>`;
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
  return garmentIconArt(resolveGarmentIcon(item), item?.colorHex, cls, patternOf(item));
}

/** Garment-label tile. The caller hydrates img[data-photo] with an object
    URL (or removes it, leaving the color swatch with the item initial). */
export function itemTile(item, { photoIds = null, defs = null } = {}) {
  const name = item?.name ?? 'قطعة';
  const color = item?.colorHex ?? item?.color ?? '';
  const photoId = item?.photoId ?? item?.photoIds?.[0] ?? '';
  const hasPhoto = photoId && (!photoIds || photoIds.has?.(photoId) || photoIds.includes?.(photoId));
  const badge = statusBadge(item, defs);
  const status = canonicalStatus(item?.statusId || item?.status);
  const statusText = status && status !== 'clean'
    ? `، ${labelOf({ settings: { definitions: defs || {} } }, 'statuses', status) || statusMeta(status).label}` : '';
  const neglected = Number(item?.neglectedDays) > 0
    ? `<span class="badge badge-warn">${icon('warning-circle')}منسية <span class="num">${esc(item.neglectedDays)}</span> يوم</span>` : '';
  return `<button type="button" class="tile" data-item-id="${esc(item?.id ?? '')}" aria-label="${esc(name)}${item?.colorName ? '، ' + esc(item.colorName) : ''}${esc(statusText)}">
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
