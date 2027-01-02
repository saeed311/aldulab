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
import { openPatternPicker } from './pattern-picker.js';
import { defaultGarmentIcon, garmentIconLabel } from '../domain/garment-icons.js';
import { patternLabel, patternOf, patternFields, defaultPatternHex } from '../domain/patterns.js';
import { listOf, subsOf } from './defs.js';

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
/* v18: تبيان أوضح — «داخلي» كانت بتظهر مرتين (مكان ونوع) في نفس الشاشة،
   و«العالم/الفئة» مصطلح داخلي. الأسماء هنا للعرض بس (التعريفات زي ما هي). */
const WORLD_LABEL_FIX = { inner: 'تحت الهدوم', outing: 'برّه', home: 'في البيت', sport: 'رياضة' };
const CAT_LABEL_FIX = { inner: 'ملابس داخلية', outer: 'جاكت/بالطو', one: 'قطعة كاملة', top: 'علوي', bottom: 'سفلي', shoes: 'حذاء', accessory: 'إكسسوار' };
const labelWorld = (x) => WORLD_LABEL_FIX[x.id] || x.label;
const labelCat = (x) => CAT_LABEL_FIX[x.id] || x.label;
const MAX_BATCH = 30;
const MAX_FILE_MB = 25;

/* v15: القوائم من ui/defs.js — نفس مصدر اليوم والدولاب. */
const defList = (store, kind, fallback) => {
  const list = listOf(store, kind);
  return list.length ? list.map((x) => ({ id: x.id, label: x.label, raw: x.raw })) : fallback;
};

export async function render(root, store, nav, params = {}) {
  const worlds = defList(store, 'world', WORLDS_FALLBACK).map((x) => ({ ...x, label: labelWorld(x) }));
  const cats = defList(store, 'category', CATS_FALLBACK).map((x) => ({ ...x, label: labelCat(x) }));
  // الأنواع من تعريفات المستخدم نفسها (تشمل الجديد: هايكول، شروال...)،
  // والاحتياطي المدمج لو التعريفات ناقصة.
  const subsFor = (catId) => {
    const fromDefs = subsOf(store, catId).map((x) => x.label);
    return fromDefs?.length ? fromDefs : (SUBS[catId] || []);
  };
  const firstTime = store.items.length === 0 && !store.settings.addGuideSeen;

  // drafts: [{photo:{blob,thumbBlob,width,height}|null, previewUrl, colorHex, colorName,
  //           secondaryColors, name, world, category, subcategory, season, formality, copies, error}]
  let drafts = [];
  let idx = 0;

  function pickerHtml() {
    // v11: no body title (shell header owns it) — stage preview, then the
    // three ways in as equal list rows, then compact tips that add new
    // information instead of repeating the rows.
    const choice = (inner, ic, title, desc, extra = '') => `
        <label class="choice-row row" ${extra}>
          ${icon(ic)}
          <span class="row-main"><span class="row-title">${title}</span><br><span class="row-sub">${desc}</span></span>
          <span class="row-chevron" aria-hidden="true">${icon('caret-left')}</span>
          ${inner}
        </label>`;
    return `
    <section >
      <div class="add-stage">
        <div class="anim-wrap">${anim('ANIM-02')}</div>
        <p class="muted">قطعة واحدة تملأ الصورة على خلفية سادة، كده اللون يطلع أقرب للحقيقي.</p>
      </div>
      <div class="add-choices" role="group" aria-label="طرق إضافة قطعة">
        ${choice('<input type="file" accept="image/*" capture="environment" id="in-camera" class="sr-only">',
          'camera', 'صوّر قطعة', 'بالكاميرا دلوقتي، واللون والاسم هيتقترحوا من الصورة')}
        ${choice(`<input type="file" accept="image/*" multiple id="in-gallery" class="sr-only">`,
          'image-square', 'من المعرض', `حتى <span class="num">${MAX_BATCH}</span> صورة مرة واحدة، وتراجعهم دفعة واحدة`)}
        <button type="button" class="choice-row row" id="btn-manual">
          ${icon('pencil-simple')}
          <span class="row-main"><span class="row-title">إضافة يدوية</span><br><span class="row-sub">من غير صورة، بأيقونة تتلون بلون القطعة</span></span>
          <span class="row-chevron" aria-hidden="true">${icon('caret-left')}</span>
        </button>
      </div>
      <ul class="stack-list">
        <li class="tip-row">${icon('sun')}<span>إضاءة نهار وخلفية سادة عشان اللون يطلع مظبوط.</span></li>
        <li class="tip-row">${icon('shield-check')}<span>الصورة بتتصغّر ويتاخد لونها على موبايلك بس، من غير حساب ومن غير ما تطلع بره الجهاز.</span></li>
      </ul>
      <div id="add-status" aria-live="polite"></div>
      <div class="action-bar">
        <div class="action-bar-row row">
          <button type="button" class="btn btn-tertiary btn-ghost" data-act="cancel-picker">إلغاء</button>
        </div>
      </div>
    </section>`;
  }

  function suggestName(d) {
    const sub = d.subcategory || cats.find((c) => c.id === d.category)?.label || 'قطعة';
    return d.colorName ? `${sub} ${d.colorName}` : sub;
  }

  // القطعة كما هتتحفظ: أيقونتها بلونها ونقشتها (v16) — الصورة مرجع بس.
  function draftItem(d) {
    return {
      category: d.category, subcategory: d.subcategory, colorHex: d.colorHex,
      iconId: d.iconId, secondaryColors: d.secondaryColors,
      patternType: d.pattern?.type || null, patternHex: d.pattern?.hex || null,
      patternScale: d.pattern?.scale || 1,
    };
  }

  function reviewHtml() {
    const d = drafts[idx];
    const batch = drafts.length > 1;
    // Single-select groups: segmented = equal-width grid (world/season/
    // formality); chip-grid = equal cells for the longer category lists.
    const segmented = (act, list, cur, label) => `<div class="segmented" role="group" aria-label="${esc(label)}">
      ${list.map((x) => `<button type="button" class="segmented-option" data-act="${act}" data-id="${esc(x.id)}"
        aria-pressed="${cur === x.id}"${x.aria ? ` aria-label="${esc(x.aria)}"` : ''}>${esc(x.label)}</button>`).join('')}</div>`;
    const chipGrid = (act, list, cur, label) => `<div class="chip-grid" role="group" aria-label="${esc(label)}">
      ${list.map((x) => `<button type="button" class="chip" data-act="${act}" data-id="${esc(x.id)}"
        aria-pressed="${cur === x.id}">${esc(x.label)}</button>`).join('')}</div>`;
    const field = (label, control, hint = '') => `
      <div class="field">
        ${label ? `<div class="section-head"><h3 class="field-label">${label}</h3></div>` : ''}
        ${control}${hint ? `<p class="hint">${hint}</p>` : ''}
      </div>`;
    const ready = d.world && d.category && d.name.trim();
    const allReady = drafts.every((x) => x.error || (x.world && x.category && x.name.trim()));
    const saveReady = batch ? allReady : ready;
    const saveReason = saveReady ? '' : 'اختار نوع القطعة، واكتب اسمها.';

    return `
    <section >
      <div class="section-head row">
        <h2 class="section-title grow">${batch ? 'اتأكد من كل قطعة' : 'اتأكد من القطعة'}</h2>
        ${batch ? `<span class="badge num">${idx + 1} من ${drafts.length}</span>` : ''}
      </div>

      ${d.error ? `<div class="card" role="alert"><p>${esc(d.error)}</p>
          <button type="button" class="btn btn-secondary btn-outline" data-act="drop">شيل الصورة دي وكمل بالباقي</button></div>`
      : `
      <div class="add-stage">
        ${d.previewUrl && d.mode !== 'icon'
          ? `<img src="${esc(d.previewUrl)}" alt="صورة القطعة، المس عند اللون الصح لتصحيحه" id="draft-photo">`
          : common.garmentArt(draftItem(d), 'garment-art-lg')}
      </div>
      ${d.previewUrl ? `<div class="segmented" role="group" aria-label="إيه اللي يتحفظ ويتعرض">
        <button type="button" class="segmented-option" data-act="mode-icon" aria-pressed="${d.mode === 'icon'}">أيقونة بلونها</button>
        <button type="button" class="segmented-option" data-act="mode-photo" aria-pressed="${d.mode !== 'icon'}">صورتي</button>
      </div>` : ''}
      <p class="hint">${d.previewUrl && d.mode !== 'icon'
        ? 'المس على الصورة عند اللون الصح لتصحيحه. أو سيبها كمرجع — اللي بيتحفظ بيتعرض هو الأيقونة.'
        : d.previewUrl
          ? 'الأيقونة دي هي اللي هتتحفظ وتتعرض في كل الشاشات — بلون قطعتك ونقشتها، والصورة مش هتتحفظ.'
          : d.iconId
            ? `الأيقونة المختارة: «${esc(garmentIconLabel(d.iconId))}» بلون القطعة${d.pattern ? ` ونقشتها «${esc(patternLabel(d.pattern.type))}»` : ''}.`
            : `الأيقونة الافتراضية حسب النوع: «${esc(garmentIconLabel(defaultGarmentIcon(d.category, d.subcategory)))}»${d.pattern ? ` بنقشة «${esc(patternLabel(d.pattern.type))}»` : ''}.`}</p>

      <p class="add-step-title">1) إيه نوع القطعة؟</p>
      ${field('', chipGrid('cat', cats, d.category, 'إيه نوع القطعة'))}
      ${d.category && subsFor(d.category).length
        ? field('نوعها بالتحديد (تختار أو تسيبها على العموم)',
          `<div class="chip-grid" role="group" aria-label="نوعها بالتحديد">
            <button type="button" class="chip" data-act="sub" data-id="" aria-pressed="${!d.subcategory}">على العموم</button>
            ${subsFor(d.category).map((x) => `<button type="button" class="chip" data-act="sub" data-id="${esc(x)}" aria-pressed="${d.subcategory === x}">${esc(x)}</button>`).join('')}
          </div>`)
        : ''}

      <div class="field">
        <label class="field-label" for="d-name">2) اسمها إيه؟</label>
        <input class="input" id="d-name" value="${esc(d.name)}" maxlength="80"
          placeholder="مثال: تيشيرت أبيض">
      </div>

      ${field('3) لونها وشكلها', `
        <div class="color-row row">
          <label class="swatch swatch-custom" data-swatch-custom
            style="background:${esc(d.colorHex || '#888888')}" title="غيّر اللون">
            <input type="color" id="d-color" class="sr-only" value="${esc(d.colorHex || '#888888')}"
              aria-label="غيّر لون القطعة">
            <span class="swatch-check" aria-hidden="true">${icon('palette')}</span>
          </label>
          <span class="row-main"><span class="row-title" id="d-color-name">${esc(d.colorName || (d.previewUrl ? 'لون من الصورة' : 'اختار اللون'))}</span>
          <span class="row-sub">${d.previewUrl ? 'لون مقترح من صورة القطعة — المس الدايرة لتغييره' : 'المس الدايرة واختار لون القطعة'}</span></span>
        </div>
        ${(d.secondaryColors || []).length ? `<div class="swatch-row" aria-label="ألوان تانية ظهرت في الصورة">
          <span class="muted small">ألوان تانية في الصورة:</span>
          ${d.secondaryColors.map((c) => `<span class="swatch swatch-sm" style="background:${esc(c.hex)}"
            role="img" aria-label="${esc(c.name || 'لون إضافي')}"></span>
            <span class="small">${esc(c.name || '')}</span>`).join('')}
        </div>` : ''}
        <div class="row-actions">
          <button type="button" class="btn btn-secondary btn-outline" data-act="pick-icon">${icon('palette')} اختار أيقونة${d.iconId ? `: ${esc(garmentIconLabel(d.iconId))}` : ''}</button>
          <button type="button" class="btn btn-secondary btn-outline" data-act="pick-pattern">${icon('grid-four')} ${d.pattern ? `النقشة: ${esc(patternLabel(d.pattern.type))}` : 'نقشة (مخطط؟ كاروهات؟)'}</button>
          <label class="btn btn-secondary btn-outline file-btn">
            ${icon('image-square')} ${d.previewUrl ? 'غيّر الصورة' : 'ارفع صورة من عندك'}
            <input type="file" accept="image/*" id="draft-photo-input" class="sr-only">
          </label>
          ${d.previewUrl ? '<button type="button" class="btn btn-tertiary btn-ghost" data-act="remove-photo">شيل الصورة وارجع للأيقونة</button>' : ''}
          ${d.iconId ? '<button type="button" class="btn btn-tertiary btn-ghost" data-act="default-icon">الافتراضي حسب النوع</button>' : ''}
        </div>
        ${d.pattern ? `<p class="hint">النقشة «${esc(patternLabel(d.pattern.type))}» ${d.patternTouched ? 'اخترتها' : 'اتكشفت من صورتك'} — بتتحفظ كأيقونة بلون القطعة ولون النقشة، من غير ما تتحفظ الصورة.</p>` : ''}`)}

      <details class="edit-details more">
        <summary>تفاصيل أكتر (اختيارية): بتلبسها فين؟ الموسم؟ قد إيه رسمية؟</summary>
        ${field('بتلبسها فين؟', segmented('world', worlds, d.world, 'بتلبسها فين؟'))}
        ${field('الموسم', segmented('season', SEASONS, d.season, 'الموسم'))}
        ${field('قد إيه رسمية؟', segmented('formality',
          [1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n), aria: `رسمية ${n} من 5` })),
          String(d.formality), 'الرسمية من 1 إلى 5'),
          'من <span class="num">1</span> (عادي خالص) إلى <span class="num">5</span> (رسمي خالص).')}

        <div class="field field">
          <label class="field-label" for="d-copies">عندك منها كذا واحدة زيها؟</label>
          <div class="stepper row">
            <button type="button" class="btn btn-secondary btn-outline stepper-btn" data-act="copies-" aria-label="قلل النسخ">−</button>
            <input class="input num stepper-input" id="d-copies" type="number" inputmode="numeric" min="1" max="30" value="${d.copies}">
            <button type="button" class="btn btn-secondary btn-outline stepper-btn" data-act="copies+" aria-label="زوّد النسخ">+</button>
          </div>
          <p class="hint">كل واحدة ليها حالتها وسجلها لوحدها.</p>
        </div>
      </details>`}

      ${batch ? `<div class="review-batch">
          <button type="button" class="btn btn-secondary btn-outline" data-act="prev" ${idx === 0 ? 'disabled' : ''}>السابق</button>
          <button type="button" class="btn btn-secondary btn-outline" data-act="next" ${idx >= drafts.length - 1 ? 'disabled' : ''}>التالي</button>
          <button type="button" class="btn btn-secondary btn-outline" data-act="apply-rest" ${ready ? '' : 'disabled'}>طبّق العالم والفئة على الباقي</button>
        </div>` : ''}

      <div class="action-bar">
        ${saveReason ? `<p class="action-bar-note" id="save-reason" aria-live="polite">${saveReason}</p>` : '<p class="action-bar-note" id="save-reason" aria-live="polite" hidden></p>'}
        <div class="action-bar-row row">
          <button type="button" class="btn btn-tertiary btn-ghost" data-act="cancel">إلغاء</button>
          <button type="button" class="btn btn-primary grow" data-act="save" ${saveReady ? '' : 'disabled'}
            ${saveReady ? '' : 'aria-describedby="save-reason"'}>
            ${batch ? `احفظ الكل (<span class="num">${drafts.filter((x) => !x.error).length}</span>)` : 'احفظ القطعة'}</button>
        </div>
      </div>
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
        /* v16: اللون المهيمن من عيّنة الصورة (res.colors[0]) — قبل كده كان
           بيتجاهل ويقع على #888888 الرمادي، فالقطعة تدخل الدولاب رمادية
           رغم إن الاسم والأيقونة بيتلوّنوا من الصورة في الأغلب. */
        const c0 = res?.colors?.[0];
        const detected = res?.pattern && res.pattern.type && res.pattern.type !== 'none'
          ? { type: res.pattern.type, hex: res.pattern.hex || defaultPatternHex(res?.colorHex), scale: 1 }
          : null;
        drafts.push({
          photo: { blob, thumbBlob: res?.thumbBlob || res?.photo?.thumbBlob || blob, width: res?.width, height: res?.height },
          previewUrl: URL.createObjectURL(res?.thumbBlob || blob),
          colorHex: res?.colorHex || c0?.hex || res?.color?.hex || '#888888',
          colorName: res?.colorName || c0?.name || res?.color?.name || '',
          secondaryColors: res?.secondaryColors || res?.colors?.slice(1, 3) || [],
          name: res?.suggestedName || res?.nameSuggestion || '',
          world: params.world || 'outing', category: null, subcategory: '',
          season: 'all', formality: 2, copies: 1, nameTouched: false, iconId: null,
          // v16: النقشة المكتشفة من الصورة — بتتحفظ كأيقونة بألوانها، مش صورة.
          pattern: detected, patternTouched: false,
          // وضع العرض في المراجعة: صورتك (لتصحيح اللون بلمسة) أو الأيقونة.
          mode: detected ? 'icon' : 'photo',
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
        /* v16: «أيقونة بلونها» معناها الصورة مش بتتحفظ خالص — اللون والنقشة
           هما اللي اتحفظوا على القطعة. «صورتي» بتحفظها كمرجع زي الأول. */
        if (d.photo && d.mode !== 'icon') {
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
            photoId, iconId: d.iconId || null, customValues: {},
            // v16: النقشة بتتحفظ على القطعة — والأيقونة هي اللي بتتعرض، مش الصورة.
            ...patternFields(d.pattern),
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
        secondaryColors: [], name: '', world: params.world || 'outing', category: null, subcategory: '',
        season: 'all', formality: 2, copies: 1, nameTouched: false, iconId: null,
        pattern: null, patternTouched: false, mode: 'photo',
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
        const sw = root.querySelector('[data-swatch-custom]'); if (sw) sw.style.background = d.colorHex;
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
      const reason = root.querySelector('#save-reason');
      if (reason) {
        reason.hidden = ok;
        reason.textContent = ok ? '' : 'اختار نوع القطعة، واكتب اسمها.';
      }
      if (ok) btn.removeAttribute('aria-describedby');
      else btn.setAttribute('aria-describedby', 'save-reason');
    }
  }

  // onclick لا addEventListener: التنقل بين الشاشات لا يكدّس معالجات قديمة.
  root.onclick = async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const d = drafts[idx];
    const { act, id } = btn.dataset;
    if (act === 'cancel-picker') { nav.back('today'); return; }
    if (act === 'cancel') {
      /* v12: إلغاء means cancel — ONE tap, immediately. The old confirm
         sheet («أيوه، إلغاء» / «كمّل مراجعة») made cancel feel broken. */
      drafts.forEach((x) => x.previewUrl && URL.revokeObjectURL(x.previewUrl));
      drafts = []; nav.back('today');
      store.toast('اتلغت الإضافة، ما اتحفظش حاجة');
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
          // لون النقشة الافتراضي بيتبع لون القطعة الجديد لو المستخدم ما لمسهوش.
          if (d.pattern && !d.patternTouched) d.pattern.hex = defaultPatternHex(d.colorHex);
          if (iconId && d.previewUrl) {
            URL.revokeObjectURL(d.previewUrl);
            d.photo = null; d.previewUrl = null;
          }
          draw();
        },
      });
    } else if (act === 'pick-pattern') {
      openPatternPicker(store, {
        iconId: d.iconId || defaultGarmentIcon(d.category, d.subcategory),
        colorHex: d.colorHex,
        pattern: d.pattern,
        onPick: (pattern) => {
          d.pattern = pattern;
          d.patternTouched = true;
          // «سادة» مش معناها شيل الأيقونة — معناها النقشة اتشالت بس.
          if (pattern && d.previewUrl) {
            URL.revokeObjectURL(d.previewUrl);
            d.photo = null; d.previewUrl = null;
          }
          draw();
        },
      });
    } else if (act === 'mode-icon') { d.mode = 'icon'; draw(); }
    else if (act === 'mode-photo') { d.mode = 'photo'; draw(); }
    else if (act === 'remove-photo') {
      if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
      d.photo = null; d.previewUrl = null; draw();
    } else if (act === 'default-icon') { d.iconId = null; draw(); }
    else if (act === 'drop') { drafts.splice(idx, 1); idx = Math.max(0, Math.min(idx, drafts.length - 1)); draw(); }
    else if (act === 'world') { d.world = id; if (!d.nameTouched && d.category) d.name = suggestName(d); draw(); }
    else if (act === 'cat') {
      d.category = id;
      /* v18: الاسم المقترح بيظهر في خانته فورًا بدل ما يفضل فاضي والناس
         تحسب الحفظ عطلان؛ النوع الفرعي مقترح بس لحد ما تختاره. */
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
  /* v18: mode=camera بقى اختياري — لو الكاميرا مش موجودة المستخدم يفضل في شاشة
     الاختيار بدل ما يقف قصاده منتقي ملفات، ومفيش أي سبوريس سحب كاميرا. */
  if (params.mode === 'camera') root.querySelector('#in-camera')?.click();
  else if (params.mode === 'gallery') root.querySelector('#in-gallery')?.click();
  else if (params.mode === 'manual') root.querySelector('#btn-manual')?.click();
}
