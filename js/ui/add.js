// ui/add.js — SCR-09 ورقة الإضافة / SCR-10 مراجعة قطعة / SCR-11 مراجعة دفعة (حتى 30)
// Camera capture input + gallery multi, processPhoto -> color/name suggestion review
// cards (editable name, category tap chips, world, season, formality), batch review
// apply-to-all, save batch transaction, ANIM-02 framing guide, manual add without
// photo. Honest copy: extraction is on-device color sampling, no AI claim.

import * as repo from '../data/repo.js';
import * as photosMod from '../data/photos.js';
import * as common from './common.js';
import * as animMod from './anim.js';
import { openIconPicker } from './icon-picker.js';
import { defaultGarmentIcon, garmentIconLabel } from '../domain/garment-icons.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const processPhoto = photosMod.processPhoto;

const WORLDS_FALLBACK = [
  { id: 'outing', label: 'خروج' }, { id: 'home', label: 'بيت' },
  { id: 'inner', label: 'داخلي' }, { id: 'sport', label: 'ترنجات ورياضي' },
];
const CATS_FALLBACK = [
  { id: 'top', label: 'علوي' }, { id: 'bottom', label: 'سفلي' }, { id: 'one', label: 'قطعة واحدة' },
  { id: 'outer', label: 'طبقة خارجية' }, { id: 'shoes', label: 'حذاء' },
  { id: 'inner', label: 'داخلي' }, { id: 'accessory', label: 'إكسسوار' },
];
const SUBS = {
  top: ['تيشيرت', 'تيشيرت بكم', 'قميص بأكمام', 'قميص نص كم', 'بولو', 'بلوزة', 'بلوفر', 'هايكول', 'سويت شيرت', 'هودي', 'صديري'],
  bottom: ['بنطلون جينز', 'بنطلون قماش', 'شروال', 'شورت', 'تنورة', 'ليجن', 'بنطلون رياضي'],
  one: ['جلابية خروج', 'عباية', 'فستان', 'بدلة', 'بيجامة كاملة', 'روب', 'ترنج كامل'],
  outer: ['جاكت', 'جاكت جينز', 'جاكت جلد', 'جاكت منفوخ', 'بالطو', 'بليزر', 'كارديجان'],
  shoes: ['كوتشي', 'كوتشي جري', 'حذاء كلاسيك', 'بوت', 'صندل', 'شبشب'],
  inner: ['فانلة داخلية', 'بوكسر', 'سليب', 'طقم داخلي', 'طقم حراري', 'شراب'],
  accessory: ['كاب', 'آيس كاب', 'شال / كوفية', 'جوانتي', 'حزام', 'كرافتة', 'ساعة', 'نظارة', 'نظارة شمس', 'شنطة ظهر', 'شنطة يد', 'محفظة', 'عطر'],
};
const SEASONS = [{ id: 'summer', label: 'صيفي' }, { id: 'winter', label: 'شتوي' }, { id: 'all', label: 'طوال السنة' }];
const MAX_BATCH = 30;
const MAX_FILE_MB = 25;

function defList(store, kind, fallback) {
  const d = store.settings.definitions || store.definitions || {};
  const arr = Array.isArray(d) ? d.filter((x) => x.kind === kind) : (d[kind] || d[kind + 's'] || []);
  const norm = (arr || []).filter((x) => x && !x.archived)
    .map((x) => ({ id: x.id, label: x.labelAr || x.label || x.name || x.id, raw: x }));
  return norm.length ? norm : fallback;
}

export async function render(root, store, nav, params = {}) {
  const worlds = defList(store, 'world', WORLDS_FALLBACK);
  const cats = defList(store, 'category', CATS_FALLBACK);
  // الأنواع من تعريفات المستخدم نفسها (تشمل الجديد: هايكول، شروال...)،
  // والاحتياطي المدمج لو التعريفات ناقصة.
  const subsFor = (catId) => {
    const fromDefs = cats.find((c) => c.id === catId)?.raw?.subs
      ?.filter((x) => x && !x.archived).map((x) => x.name);
    return fromDefs?.length ? fromDefs : (SUBS[catId] || []);
  };
  const firstTime = store.items.length === 0 && !store.settings.addGuideSeen;

  // drafts: [{photo:{blob,thumbBlob,width,height}|null, previewUrl, colorHex, colorName,
  //           secondaryColors, name, world, category, subcategory, season, formality, copies, error}]
  let drafts = [];
  let idx = 0;

  function pickerHtml() {
    return `
    <section>
      <h2 class="display-title" style="margin-top:8px">ضيف قطعة</h2>
      ${firstTime ? `<div class="card" style="text-align:center">
          <div class="anim-wrap">${anim('ANIM-02')}</div>
          <p>خلفية سادة وإضاءة نهار وقطعة واحدة تملأ الصورة، كده اللون يطلع أقرب للحقيقي.</p>
        </div>` : ''}
      <div style="display:grid;gap:12px;margin-top:12px">
        <label class="btn btn-primary" style="min-height:60px;display:flex;align-items:center;justify-content:center;gap:12px;cursor:pointer">
          ${icon('camera')} صوّر قطعة
          <input type="file" accept="image/*" capture="environment" id="in-camera" hidden>
        </label>
        <label class="btn btn-outline" style="min-height:60px;display:flex;align-items:center;justify-content:center;gap:12px;cursor:pointer">
          ${icon('image-square')} من المعرض (حتى ${MAX_BATCH} صورة مرة واحدة)
          <input type="file" accept="image/*" multiple id="in-gallery" hidden>
        </label>
        <button type="button" class="btn btn-outline" id="btn-manual" style="min-height:60px">إضافة يدوية من غير صورة</button>
      </div>
      <p class="hint" style="margin-top:12px">الصورة بتتصغّر ويتاخد لونها على موبايلك بس، من غير ما تطلع بره الجهاز ومن غير حساب. اللون والاسم اقتراح من عيّنة الصورة، وانت اللي بتأكد العالم والفئة بلمسة.</p>
      <div class="card" style="margin-top:16px">
        <h3 class="section-title" style="margin-top:0">عشان اللون يطلع مظبوط</h3>
        <div class="tip-row">${icon('sun')} إضاءة نهار وخلفية سادة، والقطعة تملأ الصورة.</div>
        <div class="tip-row">${icon('palette')} اللون والاسم اقتراح من الصورة، وتقدر تعدّلهم وتختار أيقونة بلونك قبل الحفظ.</div>
        <div class="tip-row">${icon('image-square')} من المعرض تقدر تضيف حتى ${MAX_BATCH} صورة مرة واحدة وتراجعهم دفعة واحدة.</div>
      </div>
      <div id="add-status" aria-live="polite"></div>
    </section>`;
  }

  function suggestName(d) {
    const sub = d.subcategory || cats.find((c) => c.id === d.category)?.label || 'قطعة';
    return d.colorName ? `${sub} ${d.colorName}` : sub;
  }

  function reviewHtml() {
    const d = drafts[idx];
    const batch = drafts.length > 1;
    const chipRow = (act, list, cur) => `<div class="chip-row" style="display:flex;gap:12px;flex-wrap:wrap">
      ${list.map((x) => `<button type="button" class="chip" data-act="${act}" data-id="${esc(x.id)}" aria-pressed="${cur === x.id}"
        style="min-height:48px;${cur === x.id ? 'background:var(--primary,#0a6b5e);color:var(--on-primary,#fff)' : ''}">${esc(x.label)}</button>`).join('')}</div>`;
    const ready = d.world && d.category && d.name.trim();
    const allReady = drafts.every((x) => x.error || (x.world && x.category && x.name.trim()));

    return `
    <section>
      <div class="row" style="align-items:center;gap:12px;margin-top:8px">
        <h2 class="display-title grow" style="margin:0">${batch ? 'مراجعة الدفعة' : 'مراجعة القطعة'}</h2>
        ${batch ? `<span class="badge num">${idx + 1} من ${drafts.length}</span>` : ''}
      </div>
      <div class="tape-ruler" aria-hidden="true" style="height:6px;margin:10px 0;background:repeating-linear-gradient(90deg,var(--border,#ddd) 0 2px,transparent 2px 14px)"></div>

      ${d.error ? `<div class="card" role="alert"><p>${esc(d.error)}</p>
          <button type="button" class="btn btn-outline" data-act="drop" style="min-height:48px">شيل الصورة دي وكمل بالباقي</button></div>`
      : `
      <div class="card label-card">
        ${d.previewUrl
          ? `<img src="${esc(d.previewUrl)}" alt="صورة القطعة" id="draft-photo" style="width:100%;max-height:40dvh;object-fit:cover;border-radius:12px;display:block">`
          : common.garmentArt({ category: d.category, subcategory: d.subcategory, colorHex: d.colorHex, iconId: d.iconId }, 'garment-art-lg')}
        <div class="row" style="align-items:center;gap:12px;margin-top:12px;flex-wrap:wrap">
          <span style="width:40px;height:40px;border-radius:10px;background:${esc(d.colorHex || '#ccc')};border:1px solid var(--border,#ddd);flex:none"></span>
          <div class="grow">
            <div>${esc(d.colorName || 'لون من الصورة')}</div>
            <div class="muted small">لون مقترح من عيّنة الصورة على جهازك${d.previewUrl ? '، المس على الصورة عند اللون الصح لتصحيحه' : ''}</div>
          </div>
          <label class="small muted">غيّر اللون
            <input type="color" id="d-color" value="${esc(d.colorHex || '#888888')}" style="width:56px;height:48px;padding:0;border:0;background:none;vertical-align:middle">
          </label>
        </div>
        ${(d.secondaryColors || []).length ? `<p class="small muted">ألوان تانية ظهرت في الصورة: ${d.secondaryColors.map((c) =>
          `<span style="display:inline-block;width:14px;height:14px;border-radius:4px;vertical-align:-2px;background:${esc(c.hex)};border:1px solid var(--border,#ddd)"></span> ${esc(c.name || '')}`).join(' · ')}</p>` : ''}
      </div>

      <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:12px">
        <button type="button" class="btn btn-outline grow" data-act="pick-icon" style="min-height:52px">${icon('palette')} اختار أيقونة${d.iconId ? `: ${esc(garmentIconLabel(d.iconId))}` : ''}</button>
        <label class="btn btn-outline grow" style="min-height:52px;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;text-align:center">
          ${icon('image-square')} ${d.previewUrl ? 'غيّر الصورة' : 'ارفع صورة من عندك'}
          <input type="file" accept="image/*" id="draft-photo-input" hidden>
        </label>
        ${d.previewUrl ? '<button type="button" class="btn btn-outline grow" data-act="remove-photo" style="min-height:52px">شيل الصورة وارجع للأيقونة</button>' : ''}
        ${d.iconId ? '<button type="button" class="btn btn-outline grow" data-act="default-icon" style="min-height:52px">الافتراضي حسب النوع</button>' : ''}
      </div>
      <p class="hint">${d.previewUrl
        ? 'الصورة هي المعروضة؛ اختيار أيقونة هيشيل الصورة من العرض.'
        : d.iconId
          ? `الأيقونة المختارة: «${esc(garmentIconLabel(d.iconId))}» بلون القطعة.`
          : `الأيقونة الافتراضية حسب النوع: «${esc(garmentIconLabel(defaultGarmentIcon(d.category, d.subcategory)))}».`}</p>

      <h3 class="section-title">العالم</h3>
      ${chipRow('world', worlds, d.world)}
      <h3 class="section-title">الفئة</h3>
      ${chipRow('cat', cats, d.category)}
      ${d.category && subsFor(d.category).length ? `<div style="height:8px"></div>
        ${chipRow('sub', subsFor(d.category).map((s) => ({ id: s, label: s })), d.subcategory)}` : ''}

      <div class="field" style="margin-top:16px">
        <label for="d-name">الاسم</label>
        <input class="input" id="d-name" value="${esc(d.name)}" maxlength="80" style="min-height:52px;width:100%"
          placeholder="${d.world && d.category ? '' : 'اختار العالم والفئة الأول'}">
      </div>

      <div class="row" style="gap:16px;flex-wrap:wrap;align-items:start">
        <div><div class="small muted" style="margin-bottom:4px">الموسم</div>${chipRow('season', SEASONS, d.season)}</div>
        <div><div class="small muted" style="margin-bottom:4px">الرسمية</div>
          ${chipRow('formality', [1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n) })), String(d.formality))}</div>
      </div>

      <div class="field" style="margin-top:16px">
        <label for="d-copies">عندي منها كذا نسخة</label>
        <div class="row" style="align-items:center;gap:12px">
          <button type="button" class="btn btn-outline" data-act="copies-" aria-label="قلل النسخ" style="min-width:52px;min-height:52px">−</button>
          <input class="input num" id="d-copies" type="number" inputmode="numeric" min="1" max="30" value="${d.copies}" style="min-height:52px;width:90px;text-align:center">
          <button type="button" class="btn btn-outline" data-act="copies+" aria-label="زوّد النسخ" style="min-width:52px;min-height:52px">+</button>
          <span class="hint">كل نسخة ليها حالتها وسجلها لوحدها</span>
        </div>
      </div>`}

      ${batch ? `<div class="row" style="gap:12px;margin-top:16px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline grow" data-act="prev" style="min-height:52px" ${idx === 0 ? 'disabled' : ''}>السابق</button>
          <button type="button" class="btn btn-outline grow" data-act="next" style="min-height:52px" ${idx >= drafts.length - 1 ? 'disabled' : ''}>التالي</button>
          <button type="button" class="btn btn-outline grow" data-act="apply-rest" style="min-height:52px" ${ready ? '' : 'disabled'}>طبّق العالم والفئة على الباقي</button>
        </div>` : ''}

      <button type="button" class="btn btn-primary" data-act="save" style="min-height:56px;width:100%;margin-top:16px"
        ${batch ? (allReady ? '' : 'disabled') : (ready ? '' : 'disabled')}>
        ${batch ? `احفظ الكل (${drafts.filter((x) => !x.error).length})` : 'احفظ القطعة'}</button>
      ${!(batch ? allReady : ready) ? '<p class="hint">اختار العالم والفئة الأول، واكتب اسم للقطعة.</p>' : ''}
      <button type="button" class="btn btn-outline" data-act="cancel" style="min-height:52px;width:100%;margin-top:8px">إلغاء</button>
    </section>`;
  }

  function draw() {
    root.innerHTML = drafts.length ? reviewHtml() : pickerHtml();
    wire();
  }

  async function handleFiles(files) {
    const list = [...files];
    if (!list.length) return;
    if (list.length > MAX_BATCH) {
      store.toast(`اختار ${MAX_BATCH} صورة بالكتير في المرة الواحدة`);
      return;
    }
    const status = root.querySelector('#add-status');
    drafts = [];
    for (let n = 0; n < list.length; n++) {
      const file = list[n];
      if (status) status.innerHTML = `<p class="muted">بنجهّز الصورة ${n + 1} من ${list.length} على جهازك...</p>`;
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        drafts.push({ error: 'الصورة دي كبيرة قوي، صوّرها تاني أو اختار نسخة أصغر.' });
        continue;
      }
      try {
        const res = await processPhoto(file);
        const blob = res?.blob || res?.photo?.blob || file;
        drafts.push({
          photo: { blob, thumbBlob: res?.thumbBlob || res?.photo?.thumbBlob || blob, width: res?.width, height: res?.height },
          previewUrl: URL.createObjectURL(res?.thumbBlob || blob),
          colorHex: res?.colorHex || res?.color?.hex || res?.dominant?.hex || '#888888',
          colorName: res?.colorName || res?.color?.name || res?.dominant?.name || '',
          secondaryColors: res?.secondaryColors || res?.colors?.slice(1, 3) || [],
          name: res?.suggestedName || res?.nameSuggestion || '',
          world: null, category: null, subcategory: '',
          season: 'all', formality: 2, copies: 1, nameTouched: false, iconId: null,
        });
      } catch {
        drafts.push({ error: 'الصورة دي ما اتفتحتش، جرّب صورة تانية.' });
      }
    }
    idx = 0;
    if (firstTime) { repo.saveSetting('addGuideSeen', true).catch(() => {}); }
    draw();
  }

  async function saveAll() {
    const valid = drafts.filter((d) => !d.error);
    const bad = drafts.findIndex((d) => !d.error && !(d.world && d.category && d.name.trim()));
    if (bad >= 0) { idx = bad; draw(); store.toast('البطاقة دي ناقصها عالم أو فئة أو اسم'); return; }
    try {
      const items = [];
      for (const d of valid) {
        let photoId = null;
        if (d.photo) {
          const saved = await repo.savePhoto(d.photo);
          photoId = saved?.id || saved || null;
        }
        const copies = Math.min(30, Math.max(1, Number(d.copies) || 1));
        for (let c = 1; c <= copies; c++) {
          const base = {
            name: copies > 1 ? `${d.name.trim()} (${c})` : d.name.trim(),
            world: d.world, worldId: d.world, allowedWorlds: [d.world], allowedWorldIds: [d.world],
            category: d.category, categoryId: d.category, subcategory: d.subcategory || '',
            colorHex: d.colorHex, colorName: d.colorName || '',
            secondaryColors: d.secondaryColors || [],
            season: d.season, seasonId: d.season, formality: Number(d.formality) || 2,
            status: 'clean', statusId: 'clean', statusUntil: null,
            tags: [], brand: '', notes: '', price: null, purchasedAt: null,
            photoId, iconId: d.iconId || null, customValues: {}, pattern: 0,
          };
          items.push(repo.newItem ? repo.newItem(base)
            : { ...base, id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now() });
        }
      }
      // One batch transaction: all or nothing.
      if (repo.saveItemsBatch) await repo.saveItemsBatch(items);
      else for (const i of items) await repo.saveItem(i);
      if (!store.settings.onboarded) await repo.saveSetting('onboarded', true);
      drafts.forEach((d) => d.previewUrl && URL.revokeObjectURL(d.previewUrl));
      drafts = [];
      await store.refresh();
      store.toast(items.length === 1 ? 'اتحفظت القطعة ودخلت التدوير' : `اتحفظت ${items.length} قطعة ودخلت التدوير`);
      nav.go('wardrobe');
    } catch (err) {
      console.error(err);
      store.toast('الحفظ ما تمش، يمكن مساحة الجهاز مليانة. جرّب تاني أو صدّر نسخة احتياطية من الإعدادات.');
    }
  }

  function wire() {
    root.querySelector('#in-camera')?.addEventListener('change', (e) => handleFiles(e.target.files));
    root.querySelector('#in-gallery')?.addEventListener('change', (e) => handleFiles(e.target.files));
    root.querySelector('#btn-manual')?.addEventListener('click', () => {
      drafts = [{
        photo: null, previewUrl: null, colorHex: '#888888', colorName: '',
        secondaryColors: [], name: '', world: null, category: null, subcategory: '',
        season: 'all', formality: 2, copies: 1, nameTouched: false, iconId: null,
      }];
      idx = 0; draw();
    });

    const d = drafts[idx];
    if (!d || d.error) { /* error card buttons handled by delegation below */ }
    else {
      root.querySelector('#d-name')?.addEventListener('input', (e) => { d.name = e.target.value; d.nameTouched = true; refreshSave(); });
      root.querySelector('#d-color')?.addEventListener('input', (e) => {
        // الأيقونة تتلون فورًا بنفس اللون اللي اختاره، من غير إعادة رسم
        // تقفل منتقي ألوان النظام.
        d.colorHex = e.target.value;
        const vars = common.garmentColorVars(d.colorHex);
        root.querySelectorAll('.garment-art').forEach((art) => {
          for (const [k, v] of Object.entries(vars)) art.style.setProperty(k, v);
          const dot = art.querySelector('.garment-dot');
          if (dot) dot.style.background = vars['--garment'];
        });
      });
      root.querySelector('#d-copies')?.addEventListener('change', (e) => {
        d.copies = Math.min(30, Math.max(1, Number(e.target.value) || 1)); e.target.value = d.copies;
      });
      root.querySelector('#draft-photo-input')?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > MAX_FILE_MB * 1024 * 1024) { store.toast('الصورة دي كبيرة قوي، اختار نسخة أصغر'); return; }
        try {
          const res = await processPhoto(file);
          const blob = res?.blob || file;
          if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
          d.photo = { blob, thumbBlob: res?.thumbBlob || blob, width: res?.width, height: res?.height };
          d.previewUrl = URL.createObjectURL(res?.thumbBlob || blob);
          const hex = res?.colorHex || res?.colors?.[0]?.hex;
          if (hex) { d.colorHex = hex; d.colorName = res?.colorName || res?.colors?.[0]?.name || d.colorName; }
          if (!d.nameTouched && d.category) d.name = suggestName(d);
          draw();
          store.toast('اتغيّرت صورة القطعة');
        } catch { store.toast('الصورة دي ما اتفتحتش، جرّب صورة تانية'); }
      });
      root.querySelector('#draft-photo')?.addEventListener('click', async (e) => {
        if (!photosMod.colorAtPoint || !d.photo) return;
        const img = e.currentTarget, r = img.getBoundingClientRect();
        try {
          const res = await photosMod.colorAtPoint(d.photo.blob, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
          const hex = res?.hex || res?.colorHex || res;
          if (typeof hex === 'string' && hex.startsWith('#')) {
            d.colorHex = hex; d.colorName = res?.name || res?.colorName || d.colorName;
            if (!d.nameTouched) d.name = suggestName(d);
            draw();
          }
        } catch { store.toast('ما قدرناش ناخد اللون من النقطة دي، جرّب نقطة تانية'); }
      });
    }
    function refreshSave() {
      const btn = root.querySelector('[data-act="save"]');
      if (!btn) return;
      const ok = drafts.every((x) => x.error || (x.world && x.category && x.name.trim()));
      btn.disabled = !ok;
    }
  }

  // onclick لا addEventListener: التنقل بين الشاشات لا يكدّس معالجات قديمة.
  root.onclick = async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const d = drafts[idx];
    const { act, id } = btn.dataset;
    if (act === 'cancel') {
      if (drafts.length > 1 || (d && (d.world || d.category))) {
        const ok = await store.confirm({
          title: 'تلغي الإضافة؟', body: 'المراجعة اللي عملتها هتضيع ومش هيتحفظ حاجة.',
          confirmLabel: 'أيوه، إلغاء', cancelLabel: 'كمّل مراجعة',
        });
        if (!ok) return;
      }
      drafts.forEach((x) => x.previewUrl && URL.revokeObjectURL(x.previewUrl));
      drafts = []; nav.back('today');
      return;
    }
    if (!d) return;
    if (act === 'pick-icon') {
      openIconPicker(store, {
        colorHex: d.colorHex,
        currentIconId: d.iconId || null,
        defaultIconId: defaultGarmentIcon(d.category, d.subcategory),
        onPick: (iconId, colorHex, colorName) => {
          d.iconId = iconId;
          if (colorHex) { d.colorHex = colorHex; d.colorName = colorName || d.colorName; }
          if (iconId && d.previewUrl) {
            URL.revokeObjectURL(d.previewUrl);
            d.photo = null; d.previewUrl = null;
          }
          draw();
        },
      });
    } else if (act === 'remove-photo') {
      if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
      d.photo = null; d.previewUrl = null; draw();
    } else if (act === 'default-icon') { d.iconId = null; draw(); }
    else if (act === 'drop') { drafts.splice(idx, 1); idx = Math.max(0, Math.min(idx, drafts.length - 1)); draw(); }
    else if (act === 'world') { d.world = id; if (!d.nameTouched && d.category) d.name = suggestName(d); draw(); }
    else if (act === 'cat') {
      d.category = id;
      if (!subsFor(id).includes(d.subcategory)) d.subcategory = subsFor(id)[0] || '';
      if (!d.nameTouched) d.name = suggestName(d);
      draw();
    } else if (act === 'sub') { d.subcategory = id; if (!d.nameTouched) d.name = suggestName(d); draw(); }
    else if (act === 'season') { d.season = id; draw(); }
    else if (act === 'formality') { d.formality = Number(id); draw(); }
    else if (act === 'copies+') { d.copies = Math.min(30, d.copies + 1); draw(); }
    else if (act === 'copies-') { d.copies = Math.max(1, d.copies - 1); draw(); }
    else if (act === 'prev') { idx = Math.max(0, idx - 1); draw(); }
    else if (act === 'next') { idx = Math.min(drafts.length - 1, idx + 1); draw(); }
    else if (act === 'apply-rest') {
      for (let n = idx + 1; n < drafts.length; n++) {
        const x = drafts[n];
        if (x.error) continue;
        x.world = d.world; x.category = d.category; x.subcategory = d.subcategory;
        x.season = d.season; x.formality = d.formality;
        if (!x.nameTouched) x.name = suggestName(x);
      }
      store.toast('اتطبق العالم والفئة على باقي الصور، راجع الأسماء والألوان');
      draw();
    } else if (act === 'save') saveAll();
  };

  draw();
  // FAB sheet / onboarding deep-link: open the right input straight away.
  if (params.mode === 'camera') root.querySelector('#in-camera')?.click();
  else if (params.mode === 'gallery') root.querySelector('#in-gallery')?.click();
  else if (params.mode === 'manual') root.querySelector('#btn-manual')?.click();
}
