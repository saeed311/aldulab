// ui/item.js — SCR-07 تفاصيل القطعة + SCR-08 تحرير القطعة (+ SCR-20 حذف/أرشفة)
// Photo, rotation stats, full edit form (definitions-driven), customFields values,
// color picker + tap-photo-to-correct, status incl. washing with until + ANIM-08,
// duplicate identical copy, archive vs delete with impact counts, build-around,
// wear history, undo where the plan says.

import * as repo from '../data/repo.js';
import * as photosMod from '../data/photos.js';
import * as common from './common.js';
import * as animMod from './anim.js';
import { openIconPicker } from './icon-picker.js';
import { defaultGarmentIcon, garmentIconLabel } from '../domain/garment-icons.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const statusBadge = common.statusBadge || ((s) => `<span class="badge">${esc(s)}</span>`);

const wid = (i) => i.worldId || i.world;
const cid = (i) => i.categoryId || i.category;
const sid = (i) => i.statusId || i.status;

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

function defList(store, kind, fallback) {
  const d = store.settings.definitions || store.definitions || {};
  const arr = Array.isArray(d) ? d.filter((x) => x.kind === kind) : (d[kind] || d[kind + 's'] || []);
  const norm = (arr || []).filter((x) => x && !x.archived).map((x) => ({
    id: x.id, label: x.labelAr || x.label || x.name || x.id,
    payload: x.payload || x, raw: x,
  }));
  return norm.length ? norm : fallback;
}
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

const fmtDate = (iso) => iso
  ? new Date(iso + 'T12:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
  : '—';

export async function render(root, store, nav, params = {}) {
  const item = store.items.find((i) => i.id === params.id);
  if (!item) {
    root.innerHTML = `<div class="empty-state"><p>القطعة دي مش موجودة، يمكن اتحذفت.</p>
      <button type="button" class="btn btn-primary" id="back" style="min-height:52px">ارجع للدولاب</button></div>`;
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

  const stat = (label, value) => `<div class="card" style="flex:1;min-width:100px;text-align:center">
    <div class="num" style="font-size:22px;font-weight:700">${esc(value)}</div>
    <div class="muted small">${esc(label)}</div></div>`;

  root.innerHTML = `
    <section>
      ${item.photoId
        ? `<img data-photo="${esc(item.photoId)}" alt="${esc(item.name)}" id="item-photo"
             style="width:100%;max-height:52dvh;object-fit:cover;border-radius:16px;display:block">`
        : common.garmentArt(item, 'garment-art-lg')}
      <h2 class="display-title" style="margin:14px 0 4px">${esc(item.name)}</h2>
      <p class="muted" style="margin:0">
        ${esc(worldLabel(wid(item)))} · ${esc(catLabel(cid(item)))}${item.subcategory ? ' · ' + esc(/[\u0600-\u06FF]/.test(item.subcategory) ? item.subcategory : garmentIconLabel(item.subcategory)) : ''}
        · <span style="display:inline-block;width:16px;height:16px;border-radius:4px;vertical-align:-3px;background:${esc(item.colorHex || '#ccc')};border:1px solid var(--border,#ddd)"></span>
        ${esc(item.colorName || '')}
        ${sid(item) !== 'clean' ? ' · ' + statusBadge(sid(item), store) : ''}
        ${neglected && !archived ? ' · <span class="badge">منسية</span>' : ''}
      </p>
      ${item.statusUntil && sid(item) === 'washing'
        ? `<p class="hint">في الغسيل وترجع نظيفة ${new Date(item.statusUntil).toLocaleString('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.</p>` : ''}

      <button type="button" class="btn btn-accent" data-act="pick-icon"
        style="min-height:52px;width:100%;margin-top:14px">${icon('palette')} غيّر أيقونة القطعة أو لونها</button>
      <div class="card" id="visual-card" style="margin-top:16px;scroll-margin-top:96px">
        <h3 class="section-title" style="margin-top:0">الصورة والأيقونة</h3>
        <p class="muted small" style="margin-top:0">${item.photoId
          ? 'المعروضة دلوقتي صورتك للقطعة. تقدر تغيّرها أو تشيلها وترجع للأيقونة.'
          : item.iconId
            ? `الأيقونة المختارة منك: «${esc(garmentIconLabel(item.iconId))}» بلون القطعة.`
            : `الأيقونة الافتراضية حسب نوعها: «${esc(garmentIconLabel(defaultGarmentIcon(cid(item), item.subcategory)))}». اختار غيرها أو ارفع صورتك.`}</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label class="btn btn-outline" style="min-height:52px;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;text-align:center">
            ${icon('camera')} ${item.photoId ? 'غيّر الصورة' : 'صوّر القطعة'}
            <input type="file" accept="image/*" capture="environment" id="photo-camera" hidden>
          </label>
          <label class="btn btn-outline" style="min-height:52px;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;text-align:center">
            ${icon('image-square')} ارفع صورة من عندك
            <input type="file" accept="image/*" id="photo-gallery" hidden>
          </label>
          <button type="button" class="btn btn-outline" data-act="pick-icon" style="min-height:52px">${icon('palette')} اختار أيقونة</button>
          ${item.photoId
            ? '<button type="button" class="btn btn-outline" data-act="remove-photo" style="min-height:52px">شيل الصورة وارجع للأيقونة</button>'
            : item.iconId
              ? '<button type="button" class="btn btn-outline" data-act="default-icon" style="min-height:52px">الافتراضي حسب النوع</button>'
              : '<span class="hint" style="display:flex;align-items:center">الأيقونة بتظهر في اليوم والدولاب والأطقم والإحصائيات.</span>'}
        </div>
      </div>

      <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:14px">
        ${stat('مرات اللبس', wears === 0 ? 'لم تُلبس أبدًا' : wears)}
        ${stat('آخر لبس', last ? (days === 0 ? 'النهاردة' : days === 1 ? 'إمبارح' : `من ${days} يوم`) : '—')}
        ${stat('تكلفة اللبسة', costPerWear != null ? `${costPerWear.toFixed(0)} ج` : '—')}
        ${stat('متوسط التدوير', avgGap != null ? `كل ${avgGap} يوم` : '—')}
      </div>

      ${archived
        ? `<button type="button" class="btn btn-primary" data-act="unarchive" style="min-height:52px;width:100%;margin-top:14px">رجّعها للدولاب</button>`
        : `<div class="row" style="gap:12px;margin-top:14px;flex-wrap:wrap">
             <button type="button" class="btn btn-primary grow" data-act="wear" style="min-height:52px">لبسته النهاردة</button>
             <button type="button" class="btn btn-outline grow" data-act="build" style="min-height:52px">ابنِ طقمًا حولها</button>
           </div>`}

      <h3 class="section-title">يليق مع</h3>
      ${complements.length
        ? `<div class="row" style="gap:12px;overflow-x:auto;padding-bottom:4px">${complements.map((c) => `
            <button type="button" data-act="open" data-id="${esc(c.id)}" aria-label="${esc(c.name)}"
              style="flex:none;width:96px;padding:0;background:none;border:0;font:inherit;color:inherit;cursor:pointer;text-align:start;min-height:48px">
              ${c.photoId ? `<img data-photo="${esc(c.photoId)}" alt="" style="width:96px;height:128px;object-fit:cover;border-radius:12px;display:block">`
                : `<span style="display:block;width:96px">${common.garmentArt(c)}</span>`}
              <span class="small" style="display:block;margin-top:4px">${esc(c.name)}</span>
            </button>`).join('')}</div>`
        : `<p class="muted">لسه ما فيش قطع تليق معاها في دولابك.</p>
           <button type="button" class="btn btn-outline" data-act="add" style="min-height:48px">ضيف قطعة</button>`}

      <h3 class="section-title">الحالة</h3>
      <div class="chip-row" style="display:flex;gap:12px;flex-wrap:wrap">
        ${STATUS_ACTIONS.map((s) => `<button type="button" class="chip" data-act="status" data-id="${s.id}"
          aria-pressed="${sid(item) === s.id}" style="min-height:48px;${sid(item) === s.id ? 'background:var(--primary,#0a6b5e);color:var(--on-primary,#fff)' : ''}">${s.label}</button>`).join('')}
      </div>
      <div id="anim-slot"></div>

      <div class="row" style="align-items:center;margin-top:20px">
        <h3 class="section-title grow" style="margin:0">عدّل القطعة</h3>
        <button type="button" class="btn btn-outline" data-act="toggle-edit" aria-expanded="false" style="min-height:48px">${icon('pencil-simple')} عدّل</button>
      </div>
      <form id="edit-form" hidden novalidate style="margin-top:12px"></form>

      <h3 class="section-title">سجل اللبس</h3>
      ${history.length
        ? history.map((w) => `<div class="list-row row" style="align-items:center;gap:12px;min-height:56px">
            <span class="grow">${esc(fmtDate(w.date))} · ${esc(worldLabel(w.worldId || w.world))}</span>
            <button type="button" class="btn btn-outline small" data-act="del-wear" data-id="${esc(w.id)}" style="min-height:48px">احذف السجل</button>
          </div>`).join('')
        : '<p class="muted">لسه ما سجلتش لبس للقطعة دي.</p>'}
      <div class="field" style="margin-top:12px">
        <label for="backdate">سجّل لبس بتاريخ فات</label>
        <div class="row" style="gap:12px">
          <input class="input grow" id="backdate" type="date" max="${store.today}" style="min-height:52px">
          <button type="button" class="btn btn-outline" data-act="backdate" style="min-height:52px">سجّل</button>
        </div>
      </div>

      <div style="margin-top:28px;display:grid;gap:12px">
        <button type="button" class="btn btn-outline" data-act="duplicate" style="min-height:52px">اعمل نسخة مطابقة منها</button>
        ${archived ? '' : '<button type="button" class="btn btn-outline" data-act="archive" style="min-height:52px">أرشفها (تختفي من الاقتراحات ويبقى سجلها)</button>'}
        <button type="button" class="btn btn-outline" data-act="delete" style="min-height:52px;color:var(--danger,#b3261e)">احذف نهائيًا</button>
      </div>
    </section>`;
  store.fillPhotos(root);

  const rerender = async () => { await store.refresh(); render(root, store, nav, params); };

  async function setStatus(status, statusUntil = null) {
    const before = { ...item };
    await repo.saveItem({ ...item, status, statusId: status, statusUntil, updatedAt: Date.now() });
    if (status === 'washing') {
      root.querySelector('#anim-slot').innerHTML = `<div class="anim-wrap" style="text-align:center">${anim('ANIM-08')}</div>`;
      await new Promise((r) => setTimeout(r, 900));
    }
    await rerender();
    store.toast('اتغيّرت حالة القطعة', {
      actionLabel: 'تراجع',
      onAction: async () => { await repo.saveItem(before); await rerender(); },
    });
  }

  function washingSheet() {
    const sheet = store.openSheet(`
      <div class="anim-wrap" style="text-align:center">${anim('ANIM-08')}</div>
      <h2 class="section-title">حط «${esc(item.name)}» في الغسيل</h2>
      <p class="muted">اختار هترجع نظيفة إمتى، أو سيبها وارجعها بنفسك لما تخلص.</p>
      <div style="display:grid;gap:12px">
        <button type="button" class="btn btn-outline" data-h="2" style="min-height:52px">بعد ساعتين</button>
        <button type="button" class="btn btn-outline" data-h="4" style="min-height:52px">بعد 4 ساعات</button>
        <button type="button" class="btn btn-outline" data-h="tomorrow" style="min-height:52px">بكرة الصبح</button>
        <button type="button" class="btn btn-outline" data-h="" style="min-height:52px">من غير ميعاد، هرجّعها بنفسي</button>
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
    const sel = (name, options, cur) => `<select class="input" name="${name}" style="min-height:52px;width:100%">
      ${options.map((o) => `<option value="${esc(o.id)}" ${String(cur) === String(o.id) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    form.innerHTML = `
      <div class="field"><label for="f-name">الاسم</label>
        <input class="input" id="f-name" name="name" value="${esc(item.name)}" maxlength="80" style="min-height:52px;width:100%">
        <p class="error-text" data-err="name" hidden></p></div>
      <div class="row" style="gap:12px;flex-wrap:wrap">
        <div class="field grow"><label>العالم</label>${sel('world', worlds, wid(item))}</div>
        <div class="field grow"><label>الفئة</label>${sel('category', cats, cid(item))}</div>
      </div>
      <div class="field"><label for="f-sub">الفئة الفرعية</label>
        <input class="input" id="f-sub" name="subcategory" value="${esc(item.subcategory || '')}" list="sub-options" placeholder="هايكول، شروال، سويت شيرت..." style="min-height:52px;width:100%">
        <datalist id="sub-options">${[...new Set((store.settings.definitions?.categories || [])
          .flatMap((c) => (c.subs || []).filter((x) => !x.archived).map((x) => x.name)))]
          .map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
      <div class="field"><label for="f-color">اللون الأساسي</label>
        <div class="row" style="gap:12px;align-items:center">
          <input type="color" id="f-color" name="colorHex" value="${esc(item.colorHex || '#888888')}" style="width:64px;height:52px;padding:0;border:0;background:none">
          <input class="input grow" name="colorName" value="${esc(item.colorName || '')}" placeholder="اسم اللون بالعربي" style="min-height:52px">
        </div>
        ${item.photoId ? '<p class="hint">أو المس على الصورة فوق عند اللون الصح وهناخد لونه منها على طول.</p>' : ''}
      </div>
      <details>
        <summary style="min-height:48px;display:flex;align-items:center;cursor:pointer">تفاصيل أكتر: موسم ورسمية ووسوم وسعر</summary>
        <div class="field"><label>العوالم المسموحة (توسيع صريح بس)</label>
          <div class="chip-row" style="display:flex;gap:12px;flex-wrap:wrap">
            ${worlds.map((w) => `<button type="button" class="chip" data-allowed="${esc(w.id)}" aria-pressed="${allowed.includes(w.id)}"
              style="min-height:48px;${allowed.includes(w.id) ? 'background:var(--primary,#0a6b5e);color:var(--on-primary,#fff)' : ''}">${esc(w.label)}</button>`).join('')}
          </div>
          ${wid(item) === 'inner' ? '<p class="hint">الداخلي ما بيطلعش بره عالمه أبدًا كطبقة ظاهرة.</p>' : ''}
        </div>
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <div class="field grow"><label>الموسم</label>${sel('season', SEASONS, item.seasonId || item.season || 'all')}</div>
          <div class="field grow"><label>الرسمية (1 لـ5)</label>${sel('formality', [1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) })), item.formality || 2)}</div>
        </div>
        <div class="field"><label for="f-tags">وسوم (افصل بفاصلة)</label>
          <input class="input" id="f-tags" name="tags" value="${esc((item.tags || []).join('، '))}" placeholder="مناسبات، جامعة، شغل" style="min-height:52px;width:100%"></div>
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <div class="field grow"><label for="f-brand">البراند</label>
            <input class="input" id="f-brand" name="brand" value="${esc(item.brand || '')}" style="min-height:52px;width:100%"></div>
          <div class="field grow"><label for="f-price">السعر بالجنيه</label>
            <input class="input" id="f-price" name="price" type="number" inputmode="decimal" min="0" value="${item.price ?? ''}" style="min-height:52px;width:100%">
            <p class="error-text" data-err="price" hidden></p></div>
        </div>
        <div class="field"><label for="f-purchased">تاريخ الشراء</label>
          <input class="input" id="f-purchased" name="purchasedAt" type="date" max="${store.today}" value="${esc(item.purchasedAt || '')}" style="min-height:52px;width:100%">
          <p class="error-text" data-err="purchasedAt" hidden></p></div>
        <div class="field"><label for="f-notes">ملاحظات</label>
          <textarea class="input" id="f-notes" name="notes" rows="2" style="width:100%">${esc(item.notes || '')}</textarea></div>
        ${fields.map((f) => {
          const v = (item.customValues || {})[f.id] ?? '';
          const input = f.type === 'choice'
            ? `<select class="input" name="cf:${esc(f.id)}" style="min-height:52px;width:100%">
                 <option value="">—</option>${f.options.map((o) => `<option ${String(v) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
            : f.type === 'boolean'
              ? `<select class="input" name="cf:${esc(f.id)}" style="min-height:52px;width:100%">
                   <option value="">—</option><option value="yes" ${v === 'yes' || v === true ? 'selected' : ''}>أيوه</option>
                   <option value="no" ${v === 'no' || v === false ? 'selected' : ''}>لأ</option></select>`
              : `<input class="input" name="cf:${esc(f.id)}" type="${f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}"
                   ${f.type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}" style="min-height:52px;width:100%">`;
          return `<div class="field"><label>${esc(f.label)}${f.required && !v ? ' <span class="badge">ناقص</span>' : ''}</label>${input}</div>`;
        }).join('')}
      </details>
      <button type="submit" class="btn btn-primary" style="min-height:52px;width:100%;margin-top:12px">احفظ التعديل</button>`;

    form.addEventListener('input', () => { dirty = true; });
    // تغيير اللون يعيد تلوين الأيقونة فورًا بنفس اللون المختار.
    form.querySelector('#f-color')?.addEventListener('input', (e) => {
      const vars = common.garmentColorVars(e.target.value);
      root.querySelectorAll('.garment-art').forEach((art) => {
        for (const [k, v] of Object.entries(vars)) art.style.setProperty(k, v);
        const dot = art.querySelector('.garment-dot');
        if (dot) dot.style.background = vars['--garment'];
      });
    });
    form.querySelectorAll('[data-allowed]').forEach((b) => b.addEventListener('click', () => {
      if (wid(item) === 'inner' && b.dataset.allowed !== 'inner') {
        store.toast('الداخلي ما بيطلعش بره عالمه أبدًا'); return;
      }
      const on = b.getAttribute('aria-pressed') === 'true';
      b.setAttribute('aria-pressed', String(!on));
      b.style.background = !on ? 'var(--primary,#0a6b5e)' : '';
      b.style.color = !on ? 'var(--on-primary,#fff)' : '';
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
    } else if (act === 'remove-photo') {
      applyVisual({ photoId: null }, 'اتشالت الصورة ورجعت الأيقونة');
    } else if (act === 'default-icon') {
      applyVisual({ iconId: null }, 'رجعت الأيقونة الافتراضية حسب النوع');
    } else if (act === 'open') nav.go('item', { id });
    else if (act === 'add') nav.go('add', { mode: 'camera' });
    else if (act === 'build') nav.go('today', { locked: item.id });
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
        <h2 class="section-title" style="margin-top:0">تحذف «${esc(item.name)}» نهائيًا؟</h2>
        <p>${impact.length ? esc(impact.join(' ')) + '.' : 'ما فيش أطقم ولا سجل لبس هيتأثروا.'}
           الحذف النهائي ما فيهوش تراجع.</p>
        <div style="display:grid;gap:12px;margin-top:12px">
          <button type="button" class="btn btn-primary" data-d="archive" style="min-height:52px">أرشفها بدل الحذف</button>
          <button type="button" class="btn" data-d="delete" style="min-height:52px;background:var(--danger,#b3261e);color:#fff">احذف نهائيًا</button>
          <button type="button" class="btn btn-outline" data-d="cancel" style="min-height:52px">إلغاء</button>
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
}
