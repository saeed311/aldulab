// ui/item.js — SCR-07 تفاصيل القطعة + SCR-08 تحرير القطعة (+ SCR-20 حذف/أرشفة)
// v11 order: art tray (≤240px) → name/meta → sticky action-bar (لبسته primary,
// ابنِ طقمًا secondary) → equal fact grid → one action row أيقونة/صورة/لون →
// يليق مع strip with edge fade → status segmented → edit → history →
// duplicate/archive, delete as separated tertiary danger. No amber mega-button,
// no duplicated action. No inline styles except dynamic --dot var.
// All behaviors preserved: photo camera/gallery/remove, icon picker, color
// (picker + edit form + tap-photo sampling), status incl. washing-until,
// duplicate, archive vs delete with impact, build-around, wear/backdate/history.

import * as repo from '../data/repo.js';
import * as photosMod from '../data/photos.js';
import * as common from './common.js';
import * as animMod from './anim.js';
import { openIconPicker } from './icon-picker.js';
import { openPatternPicker } from './pattern-picker.js';
import { defaultGarmentIcon, garmentIconLabel, resolveGarmentIcon } from '../domain/garment-icons.js';
import { patternOf, patternFields, patternLabel } from '../domain/patterns.js';
import { listOf } from './defs.js';
import { canonicalStatus } from '../domain/status.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const statusBadge = common.statusBadge || ((s) => `<span class="badge">${esc(s)}</span>`);

const wid = (i) => i.worldId || i.world;
const cid = (i) => i.categoryId || i.category;
const sid = (i) => canonicalStatus(i.statusId || i.status);

const WORLDS_FALLBACK = [
  { id: 'outing', label: 'خروج' }, { id: 'home', label: 'بيت' },
  { id: 'inner', label: 'داخلي' }, { id: 'sport', label: 'ترنجات ورياضي' },
];
const CATS_FALLBACK = [
  { id: 'top', label: 'علوي' }, { id: 'bottom', label: 'سفلي' }, { id: 'one', label: 'قطعة واحدة' },
  { id: 'outer', label: 'طبقة خارجية' }, { id: 'shoes', label: 'حذاء' },
  { id: 'inner', label: 'داخلي' }, { id: 'accessory', label: 'إكسسوار' },
];
const SEASONS = [{ id: 'summer', label: 'صيفي' }, { id: 'winter', label: 'شتوي' }, { id: 'all', label: 'طوال السنة' }];
const STATUS_ACTIONS = [
  { id: 'clean', label: 'نظيفة، جاهزة للبس' },
  { id: 'needs_wash', label: 'يحتاج غسيل' },
  { id: 'washing', label: 'في الغسيل' },
  { id: 'repair', label: 'عند الخياط أو الإصلاح' },
  { id: 'lent', label: 'مُعارة' },
  { id: 'stored', label: 'مخزّن للموسم' },
];

/* v15: القوائم من ui/defs.js. الحالات تفضل ثابتة هنا لأن شاشة القطعة
   بتعرض كل الحالات المتاحة للانتقال (مش الحالات النشطة بس). */
const defList = (store, kind, fallback) => {
  const list = listOf(store, kind);
  if (!list.length) return fallback;
  return list.map((x) => ({ id: x.id, label: x.label, icon: x.icon, raw: x.raw }));
};
function customFields(store, categoryId) {
  const d = store.settings.definitions || store.definitions || {};
  let fields = [];
  if (Array.isArray(d)) fields = d.filter((x) => x.kind === 'attribute' || x.kind === 'customField');
  else fields = d.customFields || d.attributes || d.attribute || [];
  return (fields || []).filter((f) => f && !f.archived
    && (!f.categoryId && !f.payload?.categoryId || (f.categoryId || f.payload?.categoryId) === categoryId))
    .map((f) => ({
      id: f.id, label: f.labelAr || f.label || f.name || f.id,
      type: f.type || f.payload?.type || 'text',
      options: f.options || f.payload?.options || [],
      required: !!(f.required || f.payload?.required),
    }));
}

// Western (Latin) numerals everywhere.
const fmtDate = (iso) => iso
  ? new Date(iso + 'T12:00:00').toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })
  : '—';

export async function render(root, store, nav, params = {}) {
  const item = store.items.find((i) => i.id === params.id);
  if (!item) {
    root.innerHTML = `<div class="empty-state"><p>القطعة دي مش موجودة، يمكن اتحذفت.</p>
      <button type="button" class="btn btn-primary" id="back">ارجع للدولاب</button></div>`;
    root.querySelector('#back').addEventListener('click', () => nav.go('wardrobe'));
    return;
  }
  const worlds = defList(store, 'world', WORLDS_FALLBACK);
  const cats = defList(store, 'category', CATS_FALLBACK);
  const worldLabel = (id) => worlds.find((w) => w.id === id)?.label || id;
  const catLabel = (id) => cats.find((c) => c.id === id)?.label || id;

  const history = store.wearLog.filter((w) => (w.itemIds || []).includes(item.id))
    .sort((a, b) => b.date.localeCompare(a.date));
  const wears = history.length;
  const last = history[0]?.date || null;
  const days = last ? Math.round((Date.parse(store.today) - Date.parse(last)) / 864e5) : null;
  const period = (store.settings.neglectDays || {})[wid(item)] || 21;
  const neglected = days != null ? days >= period
    : (Date.now() - (item.createdAt || Date.now())) / 864e5 >= 7;
  const costPerWear = item.price != null && wears > 0 ? item.price / wears : null;
  const avgGap = wears >= 2
    ? Math.round((Date.parse(history[0].date) - Date.parse(history[history.length - 1].date)) / 864e5 / (wears - 1))
    : null;
  const inOutfits = store.outfits.filter((o) =>
    (o.slots || o.items || []).some((s) => (typeof s === 'string' ? s : s.itemId || s.id) === item.id));
  const archived = sid(item) === 'archived';

  // «يليق مع»: owned clean complements from other roles in an allowed world.
  const complements = store.items.filter((i) => i.id !== item.id && sid(i) === 'clean'
    && cid(i) !== cid(item)
    && ((i.allowedWorldIds || i.allowedWorlds || [wid(i)]).includes(wid(item))))
    .slice(0, 5);

  const fact = (label, value) => `<div class="fact-card">
    <div class="fact-value num">${esc(value)}</div>
    <div class="fact-label">${esc(label)}</div></div>`;

  root.innerHTML = `
    <section class="item-screen">
      <div class="item-tray">
        ${item.photoId
          ? `<img data-photo="${esc(item.photoId)}" alt="${esc(item.name)}" id="item-photo" class="item-photo">`
          : common.garmentArt(item, 'garment-art-lg')}
      </div>
      <h2 class="item-name">${esc(item.name)}</h2>
      <p class="item-meta muted">
        ${esc(worldLabel(wid(item)))} · ${esc(catLabel(cid(item)))}${item.subcategory ? ' · ' + esc(/[\u0600-\u06FF]/.test(item.subcategory) ? item.subcategory : garmentIconLabel(item.subcategory)) : ''}
        · <span class="color-dot" style="--dot:${esc(item.colorHex || '#ccc')}" aria-hidden="true"></span>
        ${esc(item.colorName || '')}
        ${sid(item) !== 'clean' ? ' · ' + statusBadge(sid(item), store) : ''}
        ${neglected && !archived ? ' · <span class="badge">منسية</span>' : ''}
      </p>
      ${item.statusUntil && sid(item) === 'washing'
        ? `<p class="hint num">في الغسيل وترجع نظيفة ${new Date(item.statusUntil).toLocaleString('ar-EG-u-nu-latn', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.</p>` : ''}
      ${item.photoId ? '<p class="hint">المس على الصورة عند اللون الصح وهناخد لونه منها على طول.</p>' : ''}

      ${archived
        ? `<div class="action-bar">
             <button type="button" class="btn btn-primary" data-act="unarchive">رجّعها للدولاب</button>
           </div>`
        : `<div class="action-bar">
             <button type="button" class="btn btn-primary" data-act="wear">لبسته النهاردة</button>
             <button type="button" class="btn btn-secondary" data-act="build">ركّب طقم حوالين القطعة</button>
           </div>`}

      <div class="fact-grid">
        ${fact('مرات اللبس', wears === 0 ? 'لم تُلبس أبدًا' : wears)}
        ${fact('آخر لبس', last ? (days === 0 ? 'النهاردة' : days === 1 ? 'إمبارح' : `من ${days} يوم`) : '—')}
        ${costPerWear != null ? fact('تكلفة اللبسة', `${Math.round(costPerWear)} ج`) : ''}
        ${avgGap != null ? fact('متوسط التدوير', `كل ${avgGap} يوم`) : ''}
      </div>

      <div class="section-head"><h3 class="section-title">شكل القطعة</h3></div>
      <p class="muted small visual-note">${item.photoId
        ? 'المعروضة دلوقتي صورتك للقطعة. تقدر تغيّرها أو تشيلها وترجع للأيقونة.'
        : item.iconId
          ? `الأيقونة المختارة منك: «${esc(garmentIconLabel(item.iconId))}» بلون القطعة${patternOf(item) ? ` ونقشتها «${esc(patternLabel(patternOf(item).type))}»` : ''}.`
          : `الأيقونة الافتراضية حسب نوعها: «${esc(garmentIconLabel(defaultGarmentIcon(cid(item), item.subcategory)))}»${patternOf(item) ? ` بنقشة «${esc(patternLabel(patternOf(item).type))}»` : ''}. اختار غيرها أو ارفع صورتك.`}</p>
      <div class="visual-actions" role="group" aria-label="الأيقونة والصورة واللون">
        <button type="button" class="btn btn-secondary" data-act="pick-icon">${icon('palette')} أيقونة</button>
        <button type="button" class="btn btn-secondary" data-act="pick-pattern">${icon('grid-four')} ${patternOf(item) ? esc(patternLabel(patternOf(item).type)) : 'نقشة'}</button>
        <button type="button" class="btn btn-secondary" data-act="photo-menu" aria-expanded="false" aria-controls="photo-actions">${icon('camera')} صورة</button>
        <button type="button" class="btn btn-secondary" data-act="color">${icon('drop')} لون</button>
      </div>
      <div class="photo-actions" id="photo-actions" hidden>
        <label class="btn btn-tertiary file-btn">
          ${icon('camera')} ${item.photoId ? 'غيّر الصورة بالكاميرا' : 'صوّر القطعة'}
          <input type="file" accept="image/*" capture="environment" id="photo-camera" class="sr-only">
        </label>
        <label class="btn btn-tertiary file-btn">
          ${icon('image-square')} ارفع صورة من عندك
          <input type="file" accept="image/*" id="photo-gallery" class="sr-only">
        </label>
        ${item.photoId
          ? '<button type="button" class="btn btn-tertiary" data-act="remove-photo">شيل الصورة وارجع للأيقونة</button>'
          : item.iconId
            ? '<button type="button" class="btn btn-tertiary" data-act="default-icon">الافتراضي حسب النوع</button>'
            : '<span class="hint">الأيقونة بتظهر في اليوم والدولاب والأطقم والإحصائيات.</span>'}
      </div>

      <div class="section-head"><h3 class="section-title">يليق مع</h3></div>
      ${complements.length
        ? `<div class="strip strip-fade">${complements.map((c) => `
            <button type="button" class="strip-item" data-act="open" data-id="${esc(c.id)}" aria-label="${esc(c.name)}">
              <span class="strip-thumb">${c.photoId
                ? `<img data-photo="${esc(c.photoId)}" alt="">`
                : common.garmentArt(c)}</span>
              <span class="strip-name">${esc(c.name)}</span>
            </button>`).join('')}</div>`
        : `<p class="muted">لسه ما فيش قطع تليق معاها في دولابك.</p>
           <button type="button" class="btn btn-secondary" data-act="add">ضيف قطعة</button>`}

      <div class="section-head"><h3 class="section-title">الحالة</h3></div>
      <div class="segmented segmented-wrap" role="group" aria-label="حالة القطعة">
        ${STATUS_ACTIONS.map((s) => `<button type="button" class="segmented-option" data-act="status" data-id="${s.id}"
          aria-pressed="${sid(item) === s.id}">${s.label}</button>`).join('')}
      </div>
      <div id="anim-slot"></div>

      <div class="section-head">
        <h3 class="section-title">عدّل القطعة</h3>
        <button type="button" class="btn btn-secondary" data-act="toggle-edit" aria-expanded="false">${icon('pencil-simple')} عدّل</button>
      </div>
      <form id="edit-form" class="edit-form" hidden novalidate></form>

      <div class="section-head"><h3 class="section-title">سجل اللبس</h3></div>
      ${history.length
        ? `<div class="stack-list">${history.map((w) => `<div class="list-row history-row">
            <span class="row-body num">${esc(fmtDate(w.date))} · ${esc(worldLabel(w.worldId || w.world))}</span>
            <button type="button" class="btn btn-tertiary btn-danger" data-act="del-wear" data-id="${esc(w.id)}">احذف السجل</button>
          </div>`).join('')}</div>`
        : '<p class="muted">لسه ما سجلتش لبس للقطعة دي.</p>'}
      <div class="field">
        <label for="backdate">سجّل لبس بتاريخ فات</label>
        <div class="field-row">
          <input class="input num" id="backdate" type="date" max="${store.today}">
          <button type="button" class="btn btn-secondary" data-act="backdate">سجّل</button>
        </div>
      </div>

      <div class="stack-actions">
        <details class="edit-details">
          <summary class="details-summary">إجراءات تانية: نسخة مطابقة وأرشفة</summary>
          <div class="stack-actions">
            <button type="button" class="btn btn-secondary btn-block" data-act="duplicate">اعمل نسخة مطابقة منها</button>
            ${archived ? '' : '<button type="button" class="btn btn-secondary btn-block" data-act="archive">أرشفها (تختفي من الاقتراحات ويبقى سجلها)</button>'}
          </div>
        </details>
        <button type="button" class="btn btn-tertiary btn-danger btn-block delete-action" data-act="delete">${icon('trash')} احذف نهائيًا</button>
      </div>
    </section>`;
  store.fillPhotos(root);

  const rerender = async () => { await store.refresh(); render(root, store, nav, params); };

  async function setStatus(status, statusUntil = null) {
    const before = { ...item };
    await repo.saveItem({ ...item, status, statusId: status, statusUntil, updatedAt: Date.now() });
    if (status === 'washing') {
      root.querySelector('#anim-slot').innerHTML = `<div class="anim-wrap anim-center">${anim('ANIM-08')}</div>`;
      /* v17: 900ms كانت بتحبس الشاشة بعد ما الورقة تقفل — حركة الـANIM-08
         الكاملة بتتقري من غير ما تمنع تحديث الحالة والتوست. */
      await new Promise((r) => setTimeout(r, 320));
    }
    await rerender();
    store.toast('اتغيّرت حالة القطعة', {
      actionLabel: 'تراجع',
      onAction: async () => { await repo.saveItem(before); await rerender(); },
    });
  }

  function washingSheet() {
    const sheet = store.openSheet(`
      <div class="anim-wrap anim-center">${anim('ANIM-08')}</div>
      <h2 class="section-title sheet-title">حط «${esc(item.name)}» في الغسيل</h2>
      <p class="muted">اختار هترجع نظيفة إمتى، أو سيبها وارجعها بنفسك لما تخلص.</p>
      <div class="sheet-actions stack">
        <button type="button" class="btn btn-secondary" data-h="2">بعد ساعتين</button>
        <button type="button" class="btn btn-secondary" data-h="4">بعد 4 ساعات</button>
        <button type="button" class="btn btn-secondary" data-h="tomorrow">بكرة الصبح</button>
        <button type="button" class="btn btn-tertiary" data-h="">من غير ميعاد، هرجّعها بنفسي</button>
      </div>`);
    sheet.el.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', async () => {
      sheet.close();
      let until = null;
      if (b.dataset.h === 'tomorrow') { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); until = d.getTime(); }
      else if (b.dataset.h) until = Date.now() + Number(b.dataset.h) * 36e5;
      await setStatus('washing', until);
    }));
  }

  // ----- edit form (SCR-08) -----
  let dirty = false;
  function buildEditForm() {
    const form = root.querySelector('#edit-form');
    const fields = customFields(store, cid(item));
    const allowed = item.allowedWorldIds || item.allowedWorlds || [wid(item)];
    const sel = (name, options, cur) => `<select class="input select" name="${name}">
      ${options.map((o) => `<option value="${esc(o.id)}" ${String(cur) === String(o.id) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    form.innerHTML = `
      <div class="field"><label for="f-name">الاسم</label>
        <input class="input" id="f-name" name="name" value="${esc(item.name)}" maxlength="80">
        <p class="error-text" data-err="name" hidden></p></div>
      <div class="field-row field-row-wrap">
        <div class="field"><label>العالم</label>${sel('world', worlds, wid(item))}</div>
        <div class="field"><label>الفئة</label>${sel('category', cats, cid(item))}</div>
      </div>
      <div class="field"><label for="f-sub">الفئة الفرعية</label>
        <input class="input" id="f-sub" name="subcategory" value="${esc(item.subcategory || '')}" list="sub-options" placeholder="هايكول، شروال، سويت شيرت...">
        <datalist id="sub-options">${[...new Set((store.settings.definitions?.categories || [])
          .flatMap((c) => (c.subs || []).filter((x) => !x.archived).map((x) => x.name)))]
          .map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
      <div class="field"><label for="f-color">اللون الأساسي</label>
        <div class="field-row color-row">
          <input type="color" class="color-input" id="f-color" name="colorHex" value="${esc(item.colorHex || '#888888')}">
          <input class="input" name="colorName" value="${esc(item.colorName || '')}" placeholder="اسم اللون بالعربي">
        </div>
        ${item.photoId ? '<p class="hint">أو المس على الصورة فوق عند اللون الصح وهناخد لونه منها على طول.</p>' : ''}
      </div>
      <details class="edit-details">
        <summary class="details-summary">تفاصيل أكتر: موسم ورسمية ووسوم وسعر</summary>
        <div class="field"><label>العوالم المسموحة (توسيع صريح بس)</label>
          <div class="chip-grid">
            ${worlds.map((w) => `<button type="button" class="chip" data-allowed="${esc(w.id)}" aria-pressed="${allowed.includes(w.id)}">${esc(w.label)}</button>`).join('')}
          </div>
          ${wid(item) === 'inner' ? '<p class="hint">الداخلي ما بيطلعش بره عالمه أبدًا كطبقة ظاهرة.</p>' : ''}
        </div>
        <div class="field-row field-row-wrap">
          <div class="field"><label>الموسم</label>${sel('season', SEASONS, item.seasonId || item.season || 'all')}</div>
          <div class="field"><label>الرسمية (1 لـ5)</label>${sel('formality', [1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) })), item.formality || 2)}</div>
        </div>
        <div class="field"><label for="f-tags">وسوم (افصل بفاصلة)</label>
          <input class="input" id="f-tags" name="tags" value="${esc((item.tags || []).join('، '))}" placeholder="مناسبات، جامعة، شغل"></div>
        <div class="field-row field-row-wrap">
          <div class="field"><label for="f-brand">البراند</label>
            <input class="input" id="f-brand" name="brand" value="${esc(item.brand || '')}"></div>
          <div class="field"><label for="f-price">السعر بالجنيه</label>
            <input class="input num" id="f-price" name="price" type="number" inputmode="decimal" min="0" value="${item.price ?? ''}">
            <p class="error-text" data-err="price" hidden></p></div>
        </div>
        <div class="field"><label for="f-purchased">تاريخ الشراء</label>
          <input class="input num" id="f-purchased" name="purchasedAt" type="date" max="${store.today}" value="${esc(item.purchasedAt || '')}">
          <p class="error-text" data-err="purchasedAt" hidden></p></div>
        <div class="field"><label for="f-notes">ملاحظات</label>
          <textarea class="input" id="f-notes" name="notes" rows="2">${esc(item.notes || '')}</textarea></div>
        ${fields.map((f) => {
          const v = (item.customValues || {})[f.id] ?? '';
          const input = f.type === 'choice'
            ? `<select class="input select" name="cf:${esc(f.id)}">
                 <option value="">—</option>${f.options.map((o) => `<option ${String(v) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
            : f.type === 'boolean'
              ? `<select class="input select" name="cf:${esc(f.id)}">
                   <option value="">—</option><option value="yes" ${v === 'yes' || v === true ? 'selected' : ''}>أيوه</option>
                   <option value="no" ${v === 'no' || v === false ? 'selected' : ''}>لأ</option></select>`
              : `<input class="input" name="cf:${esc(f.id)}" type="${f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}"
                   ${f.type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
          return `<div class="field"><label>${esc(f.label)}${f.required && !v ? ' <span class="badge">ناقص</span>' : ''}</label>${input}</div>`;
        }).join('')}
      </details>
      <button type="submit" class="btn btn-primary btn-block">احفظ التعديل</button>`;

    form.addEventListener('input', () => { dirty = true; });
    // تغيير اللون يعيد تلوين الأيقونة فورًا بنفس اللون المختار.
    form.querySelector('#f-color')?.addEventListener('input', (e) => {
      const vars = common.garmentColorVars(e.target.value);
      root.querySelectorAll('.garment-art').forEach((art) => {
        for (const [k, v] of Object.entries(vars)) art.style.setProperty(k, v);
        const dot = art.querySelector('.garment-dot');
        if (dot) dot.style.background = vars['--garment'];
      });
      const metaDot = root.querySelector('.item-meta .color-dot');
      if (metaDot) metaDot.style.setProperty('--dot', vars['--garment']);
    });
    form.querySelectorAll('[data-allowed]').forEach((b) => b.addEventListener('click', () => {
      if (wid(item) === 'inner' && b.dataset.allowed !== 'inner') {
        store.toast('الداخلي ما بيطلعش بره عالمه أبدًا'); return;
      }
      // Selected state is pure CSS via [aria-pressed="true"] — no inline paint.
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      dirty = true;
    }));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const err = (name, msg) => {
        const el = form.querySelector(`[data-err="${name}"]`);
        if (el) { el.textContent = msg; el.hidden = !msg; }
        return !msg;
      };
      const name = String(fd.get('name') || '').trim();
      if (!err('name', name ? '' : 'اكتب اسم للقطعة')) return;
      const priceRaw = fd.get('price');
      const price = priceRaw === '' || priceRaw == null ? null : Number(priceRaw);
      if (!err('price', price == null || price >= 0 ? '' : 'السعر ما ينفعش يبقى بالسالب')) return;
      const purchasedAt = fd.get('purchasedAt') || null;
      if (!err('purchasedAt', !purchasedAt || purchasedAt <= store.today ? '' : 'تاريخ الشراء ما ينفعش يبقى في المستقبل')) return;

      const world = fd.get('world');
      if (world !== wid(item) && inOutfits.length) {
        const ok = await store.confirm({
          title: 'تغيير العالم هيأثر على أطقم محفوظة',
          body: `القطعة دي في ${inOutfits.length} طقم محفوظ. تغيير عالمها ممكن يخلي الأطقم دي ناقصة.`,
          confirmLabel: 'غيّر برضه',
        });
        if (!ok) return;
      }
      let allowedWorlds = [...form.querySelectorAll('[data-allowed][aria-pressed="true"]')].map((b) => b.dataset.allowed);
      if (!allowedWorlds.includes(world)) allowedWorlds = [world, ...allowedWorlds];
      if (world === 'inner') allowedWorlds = ['inner'];
      const customValues = { ...(item.customValues || {}) };
      for (const [k, v] of fd.entries()) if (k.startsWith('cf:')) customValues[k.slice(3)] = v;

      const before = { ...item };
      await repo.saveItem({
        ...item, name, world, worldId: world, allowedWorlds, allowedWorldIds: allowedWorlds,
        category: fd.get('category'), categoryId: fd.get('category'),
        subcategory: String(fd.get('subcategory') || '').trim(),
        colorHex: fd.get('colorHex'), colorName: String(fd.get('colorName') || '').trim(),
        season: fd.get('season'), seasonId: fd.get('season'),
        formality: Number(fd.get('formality')),
        tags: String(fd.get('tags') || '').split(/[،,]/).map((t) => t.trim()).filter(Boolean),
        brand: String(fd.get('brand') || '').trim(), price, purchasedAt,
        notes: String(fd.get('notes') || ''), customValues, updatedAt: Date.now(),
      });
      dirty = false;
      await rerender();
      store.toast('اتحفظ التعديل', {
        actionLabel: 'تراجع',
        onAction: async () => { await repo.saveItem(before); await rerender(); },
      });
    });
  }

  // ----- picture / icon customization -----
  async function applyVisual(patch, toastMsg) {
    const before = { ...item };
    await repo.saveItem({ ...item, ...patch, updatedAt: Date.now() });
    await rerender();
    store.toast(toastMsg, {
      actionLabel: 'تراجع',
      onAction: async () => { await repo.saveItem(before); await rerender(); },
    });
  }
  async function replacePhoto(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { store.toast('الصورة دي كبيرة قوي، اختار نسخة أصغر'); return; }
    try {
      const res = await photosMod.processPhoto(file);
      const saved = await repo.savePhoto({
        blob: res.blob, thumbBlob: res.thumbBlob, width: res.width, height: res.height,
      });
      await applyVisual({ photoId: saved.id }, 'اتغيّرت صورة القطعة');
    } catch { store.toast('الصورة دي ما اتفتحتش، جرّب صورة تانية'); }
  }
  root.querySelector('#photo-camera')?.addEventListener('change', (e) => replacePhoto(e.target.files[0]));
  root.querySelector('#photo-gallery')?.addEventListener('change', (e) => replacePhoto(e.target.files[0]));

  // Tap photo to correct color (on-device sampling).
  root.querySelector('#item-photo')?.addEventListener('click', async (e) => {
    if (!photosMod.colorAtPoint) return;
    const img = e.currentTarget;
    const r = img.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    try {
      const res = await photosMod.colorAtPoint(item.photoId, x, y);
      const hex = res?.hex || res?.colorHex || res;
      const colorName = res?.name || res?.colorName || item.colorName;
      if (typeof hex !== 'string' || !hex.startsWith('#')) return;
      const before = { ...item };
      await repo.saveItem({ ...item, colorHex: hex, colorName, updatedAt: Date.now() });
      await rerender();
      store.toast(`اتصحح اللون لـ${colorName || hex}`, {
        actionLabel: 'تراجع',
        onAction: async () => { await repo.saveItem(before); await rerender(); },
      });
    } catch { store.toast('ما قدرناش ناخد اللون من النقطة دي، جرّب نقطة تانية'); }
  });

  function openEditForm(focusSelector) {
    const form = root.querySelector('#edit-form');
    if (!form.innerHTML) buildEditForm();
    form.hidden = false;
    root.querySelector('[data-act="toggle-edit"]')?.setAttribute('aria-expanded', 'true');
    const target = focusSelector ? form.querySelector(focusSelector) : form;
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (focusSelector) target?.focus({ preventScroll: true });
  }

  // onclick لا addEventListener: إعادة الرسم والتنقل لا تكدّس معالجات قديمة
  // ب closures لقطعة سابقة (كانت تفتح منتقي الأيقونات مرات متكررة).
  root.onclick = async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const { act, id } = btn.dataset;
    if (act === 'pick-icon') {
      openIconPicker(store, {
        colorHex: item.colorHex,
        currentIconId: item.iconId || null,
        defaultIconId: defaultGarmentIcon(cid(item), item.subcategory),
        onPick: (iconId, colorHex, colorName) => applyVisual(
          // اختيار أيقونة يعرضها فورًا مكان الصورة بلونها المختار؛
          // التراجع بيرجع الأيقونة والصورة واللون.
          { iconId, photoId: iconId ? null : item.photoId, colorHex, colorName },
          iconId ? `بقت أيقونتها «${garmentIconLabel(iconId)}» بلون ${colorName}` : 'رجعت الأيقونة الافتراضية حسب النوع',
        ),
      });
    } else if (act === 'pick-pattern') {
      openPatternPicker(store, {
        iconId: resolveGarmentIcon(item),
        colorHex: item.colorHex,
        pattern: patternOf(item),
        onPick: (pattern) => applyVisual(
          { ...patternFields(pattern), photoId: pattern ? null : item.photoId },
          pattern ? `بقت نقشتها «${patternLabel(pattern.type)}» بلونها الخاص` : 'رجعت سادة من غير نقشة',
        ),
      });
    } else if (act === 'photo-menu') {
      const panel = root.querySelector('#photo-actions');
      const open = panel.hidden;
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    } else if (act === 'color') {
      openEditForm('#f-color');
    } else if (act === 'remove-photo') {
      applyVisual({ photoId: null }, 'اتشالت الصورة ورجعت الأيقونة');
    } else if (act === 'default-icon') {
      applyVisual({ iconId: null }, 'رجعت الأيقونة الافتراضية حسب النوع');
    } else if (act === 'open') nav.go('item', { id });
    else if (act === 'add') nav.go('add', { mode: 'camera' });
    /* v18: المنشئ فعليًا بالقطعة مثبتة (كان بيرجع لشاشة الاقتراح). */
    else if (act === 'build') nav.go('outfits', { mode: 'builder', lockedItemId: item.id });
    else if (act === 'wear') {
      const rec = await repo.addWear({ date: store.today, world: wid(item), worldId: wid(item), itemIds: [item.id], outfitId: null, source: 'manual' });
      await rerender();
      store.toast('اتسجل لبس النهاردة', {
        actionLabel: 'تراجع',
        onAction: async () => { if (rec?.id) await repo.deleteWear(rec.id); await rerender(); },
      });
    } else if (act === 'status') {
      if (id === 'washing') washingSheet();
      else if (id !== sid(item)) setStatus(id, null);
    } else if (act === 'unarchive') setStatus('clean', null);
    else if (act === 'archive') setStatus('archived', null);
    else if (act === 'toggle-edit') {
      const form = root.querySelector('#edit-form');
      const open = form.hidden;
      if (open && !form.innerHTML) buildEditForm();
      if (!open && dirty) {
        const leave = await store.confirm({ title: 'تخرج من غير حفظ؟', confirmLabel: 'اخرج', cancelLabel: 'كمّل تعديل' });
        if (!leave) return;
        dirty = false; form.innerHTML = '';
      }
      form.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (act === 'duplicate') {
      const copy = repo.newItem
        ? repo.newItem({ ...item, id: undefined, name: `${item.name} (نسخة)`, status: 'clean', statusId: 'clean', statusUntil: null })
        : { ...item, id: crypto.randomUUID(), name: `${item.name} (نسخة)`, status: 'clean', statusId: 'clean', statusUntil: null, createdAt: Date.now(), updatedAt: Date.now() };
      await repo.saveItem(copy);
      await store.refresh();
      store.toast('اتعملت نسخة مطابقة بحالة نظيفة وسجل فاضي', {
        actionLabel: 'افتحها',
        onAction: () => nav.go('item', { id: copy.id }),
      });
    } else if (act === 'delete') {
      const impact = [];
      if (inOutfits.length) impact.push(`هتخرج من ${inOutfits.length} طقم محفوظ`);
      if (wears) impact.push(`ويتمسح ${wears} سجل لبس`);
      const sheet = store.openSheet(`
        <h2 class="section-title sheet-title">تحذف «${esc(item.name)}» نهائيًا؟</h2>
        <p>${impact.length ? esc(impact.join(' ')) + '.' : 'ما فيش أطقم ولا سجل لبس هيتأثروا.'}
           الحذف النهائي ما فيهوش تراجع.</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-primary" data-d="archive">أرشفها بدل الحذف</button>
          <button type="button" class="btn btn-danger-solid" data-d="delete">احذف نهائيًا</button>
          <button type="button" class="btn btn-tertiary" data-d="cancel">إلغاء</button>
        </div>`);
      sheet.el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', async () => {
        sheet.close();
        if (b.dataset.d === 'archive') setStatus('archived', null);
        else if (b.dataset.d === 'delete') {
          await repo.deleteItem(item.id);
          await store.refresh();
          store.toast('اتحذفت القطعة نهائيًا');
          nav.go('wardrobe');
        }
      }));
    } else if (act === 'del-wear') {
      const rec = store.wearLog.find((w) => w.id === id);
      await repo.deleteWear(id);
      await rerender();
      store.toast('اتحذف سجل اللبس', {
        actionLabel: 'تراجع',
        onAction: async () => { if (rec) await repo.addWear(rec); await rerender(); },
      });
    } else if (act === 'backdate') {
      const date = root.querySelector('#backdate').value;
      if (!date) { store.toast('اختار التاريخ الأول'); return; }
      if (date > store.today) { store.toast('التاريخ ما ينفعش يبقى في المستقبل'); return; }
      const rec = await repo.addWear({ date, world: wid(item), worldId: wid(item), itemIds: [item.id], outfitId: null, source: 'backdated' });
      await rerender();
      store.toast('اتسجل اللبس بالتاريخ اللي اخترته', {
        actionLabel: 'تراجع',
        onAction: async () => { if (rec?.id) await repo.deleteWear(rec.id); await rerender(); },
      });
    }
  };

  /* v18: فتح التعديل من زرار القلم في الهيدر (زر التعديل الحقيقي كان تحت
     الشاشة بـ1.4 شاشة — ده أصل «مش عارف أعدّل حاجة»). */
  if (params.edit) openEditForm('#f-name');
}
