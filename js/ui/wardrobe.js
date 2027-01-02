// ui/wardrobe.js — SCR-05 شاشة الدولاب (+ أجزاء من SCR-06/21)
// v11: search full width → equal toolbar (filters w/ count, sort, select) →
// count → aligned 3-col tiles (neutral tray, name clamp, meta bottom-aligned,
// color dot inside meta). FAB lives in shell. No inline styles except the
// dynamic garment-color var (--dot). Search Arabic normalization, sort,
// status filter, bulk select (season/status/world/formality, duplicate,
// archive, undo), tap -> item, long-press quick actions — all preserved.

import * as repo from '../data/repo.js';
import * as common from './common.js';
import * as animMod from './anim.js';
import { groupByRole, completenessFor } from '../domain/organize.js';
import { listOf, labelOf } from './defs.js';
import { canonicalStatus, statusMeta } from '../domain/status.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const debounce = common.debounce || ((fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; });
const statusBadge = common.statusBadge || ((s) => `<span class="badge">${esc(s)}</span>`);

const wid = (i) => i.worldId || i.world;
const cid = (i) => i.categoryId || i.category;
const sid = (i) => canonicalStatus(i.statusId || i.status);

export const normalizeAr = (s) => String(s ?? '')
  .replace(/[ً-ٰٟ]/g, '')        // tashkeel
  .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/ـ/g, '').toLowerCase().trim();

const WORLDS_FALLBACK = [
  { id: 'outing', label: 'خروج' }, { id: 'home', label: 'بيت' },
  { id: 'inner', label: 'داخلي' }, { id: 'sport', label: 'ترنجات ورياضي' },
];
const CATS_FALLBACK = [
  { id: 'top', label: 'علوي' }, { id: 'bottom', label: 'سفلي' }, { id: 'one', label: 'قطعة واحدة' },
  { id: 'outer', label: 'جواكت' }, { id: 'shoes', label: 'كوتشيز وأحذية' },
  { id: 'inner', label: 'داخلي' }, { id: 'accessory', label: 'إكسسوار' },
];
const SEASONS = [{ id: 'summer', label: 'صيفي' }, { id: 'winter', label: 'شتوي' }, { id: 'all', label: 'طوال السنة' }];
const SORTS = [
  { id: 'least', label: 'الأقل لبسًا' }, { id: 'never', label: 'لم يُلبس أبدًا' },
  { id: 'neglected', label: 'الأطول إهمالًا' }, { id: 'newest', label: 'الأحدث إضافة' }, { id: 'name', label: 'الاسم' },
];
// ANIM per empty category/world (plan §4 table)
const EMPTY_ANIM = { top: 'ANIM-02', outer: 'ANIM-03', shoes: 'ANIM-04', sport: 'ANIM-05', home: 'ANIM-06', inner: 'ANIM-07' };

/* v15: كل القوائم من ui/defs.js — نفس المصدر اللي بتقرأ منه كل الشاشات. */
const defList = (store, kind, fallback) => {
  const list = listOf(store, kind);
  return list.length ? list.map((x) => ({ id: x.id, label: x.label })) : fallback;
};
const statusesForStore = (store) => listOf(store, 'statuses').map((x) => ({
  id: canonicalStatus(x.id), label: x.label, icon: x.icon, available: x.available,
}));

export async function render(root, store, nav, params = {}) {
  const worlds = defList(store, 'world', WORLDS_FALLBACK);
  const cats = defList(store, 'category', CATS_FALLBACK);
  const state = {
    q: params.q || '',
    world: params.world || 'all',       // 'all' | worldId | 'shoes' | 'outer' (quick collections)
    category: params.category || params.role || 'all',
    status: params.status || 'all',
    sort: 'least',
    bulk: false,
    selected: new Set(),
    // v14: عرض مجمّع حسب الدور (علوي/سفلي/…) أو شبكة واحدة، والأقسام
    // المطوية — تفضيل محفوظ في الإعدادات ويرجع زي ما سابه.
    viewMode: store.settings.wardrobeView?.mode === 'grid' ? 'grid' : 'grouped',
    collapsed: new Set(store.settings.wardrobeView?.collapsed || []),
  };
  const persistView = () => {
    store.settings.wardrobeView = { mode: state.viewMode, collapsed: [...state.collapsed] };
    repo.saveSetting?.('wardrobeView', store.settings.wardrobeView).catch(() => {});
  };

  const wearCount = (id) => store.wearLog.reduce((n, w) => n + ((w.itemIds || []).includes(id) ? 1 : 0), 0);
  const lastWear = (id) => store.wearLog.filter((w) => (w.itemIds || []).includes(id)).map((w) => w.date).sort().pop() || null;
  const daysSince = (id) => { const l = lastWear(id); return l ? Math.round((Date.parse(store.today) - Date.parse(l)) / 864e5) : null; };

  function filtered() {
    const q = normalizeAr(state.q);
    let list = store.items.filter((i) => {
      if (state.world === 'shoes' && cid(i) !== 'shoes') return false;
      if (state.world === 'outer' && cid(i) !== 'outer') return false;
      if (!['all', 'shoes', 'outer'].includes(state.world) && wid(i) !== state.world) return false;
      if (state.category !== 'all' && cid(i) !== state.category && (i.role || '') !== state.category) return false;
      if (state.status !== 'all' && sid(i) !== state.status) return false;
      if (state.status === 'all' && sid(i) === 'archived' && !q) return false;
      if (q) {
        const hay = [i.name, i.brand, i.colorName, i.subcategory, ...(i.tags || []),
          ...Object.values(i.customValues || {})].map(normalizeAr).join(' ');
        if (!q.split(/\s+/).every((tok) => hay.includes(tok))) return false;
      }
      return true;
    });
    const by = {
      least: (a, b) => wearCount(a.id) - wearCount(b.id) || (daysSince(b.id) ?? 9999) - (daysSince(a.id) ?? 9999),
      never: (a, b) => (wearCount(a.id) === 0 ? 0 : 1) - (wearCount(b.id) === 0 ? 0 : 1) || (a.createdAt || 0) - (b.createdAt || 0),
      neglected: (a, b) => (daysSince(b.id) ?? 9999) - (daysSince(a.id) ?? 9999),
      newest: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      name: (a, b) => String(a.name).localeCompare(String(b.name), 'ar'),
    };
    return list.sort(by[state.sort] || by.least);
  }

  const countFor = (pred) => store.items.filter(pred).length;
  // Filter-sheet options: equal-grid chips (counts in tabular Western numerals).
  const chip = (act, id, label, cur, count) => `<button type="button" class="chip" data-act="${act}" data-id="${esc(id)}"
    aria-pressed="${cur === id}">${esc(label)}${count != null ? ` <span class="num">(${count})</span>` : ''}</button>`;

  function tileHtml(item, index) {
    const sel = state.selected.has(item.id);
    const st = sid(item);
    const wears = wearCount(item.id);
    return `<button type="button" class="tile${state.bulk ? ' tile-selectable' : ''}${sel ? ' is-selected' : ''}"
      data-tile="${esc(item.id)}" data-item-id="${esc(item.id)}" style="--i:${index}"
      ${state.bulk ? `aria-pressed="${sel}"` : ''}
      aria-label="${esc(item.name)}${state.bulk ? (sel ? '، محددة' : '، غير محددة') : ''}">
      <span class="tile-photo">${item.photoId
        ? `<img data-photo="${esc(item.photoId)}" alt="" loading="lazy">`
        : common.garmentArt(item)}</span>
      <span class="tile-name"><span class="tile-name-text">${esc(item.name)}</span></span>
      <span class="tile-meta">
        <span class="color-dot" style="--dot:${esc(item.colorHex || '#ccc')}" aria-hidden="true"></span>
        <span class="tile-meta-text num">${wears === 0 ? 'لم تُلبس أبدًا' : `اتلبست ${wears} مرة`}</span>
        ${st !== 'clean' ? statusBadge(st, store) : ''}
      </span>
      ${state.bulk ? `<span class="tile-check${sel ? ' is-selected' : ''}" aria-hidden="true">${sel ? icon('check') : ''}</span>` : ''}
    </button>`;
  }

  function draw(keepScroll = false, animate = false) {
    const y = window.scrollY;
    const list = filtered();
    /* v17: الـstagger لشاشة أول مرة بس — كل بحث/فلتر ياخد fade خفيف
       بدل ما يعيد تثبيت الصفحة 6 مرات ورا بعض. */
    const gcls = animate ? 'grid-stagger' : 'fade-swap';

    let grid;
    if (!list.length) {
      const animId = EMPTY_ANIM[state.category] || EMPTY_ANIM[state.world] || 'ANIM-10';
      grid = state.q
        ? `<div class="empty-state"><p>ما لقيناش حاجة بـ«${esc(state.q)}».</p>
             <button type="button" class="btn btn-secondary" data-act="clear-q">امسح البحث</button></div>`
        : `<div class="empty-state"><div class="anim-wrap">${anim(animId)}</div>
             <p>${state.world === 'all' ? 'الدولاب لسه فاضي.' : 'ما فيش قطع هنا لسه.'}</p>
             <button type="button" class="btn btn-primary" data-act="add">ضيف قطعة</button></div>`;
    } else if (state.viewMode === 'grouped') {
      const sections = groupByRole(list, {
        defs: store.settings.definitions, wearLog: store.wearLog,
        today: store.today, settings: store.settings,
      });
      grid = sections.map((s) => {
        const closed = state.collapsed.has(s.role);
        return `<section class="role-section" aria-label="${esc(s.label)}">
          <button type="button" class="role-section-head" data-act="toggle-section" data-id="${esc(s.role)}"
            aria-expanded="${!closed}">
            <span class="role-section-title">${esc(s.label)}</span>
            <span class="badge num">${s.count} قطعة</span>
            ${s.neglectedCount ? `<span class="badge badge-warn num">${s.neglectedCount} منسية</span>` : ''}
            <span class="role-section-chevron${closed ? ' is-closed' : ''}" aria-hidden="true">${icon('caret-down')}</span>
          </button>
          ${closed ? '' : `<div class="grid-items ${gcls}">${s.items.map(tileHtml).join('')}</div>`}
        </section>`;
      }).join('');
    } else {
      grid = `<div class="grid-items ${gcls}">${list.map(tileHtml).join('')}</div>`;
    }

    // اكتمال النهاردة: نظيف متاح لكل دور مطلوب في العالم المعروض
    // (الخروج افتراضيًا لما العرض «الكل») — بصراحة لو دور ناقص.
    const compWorld = worlds.some((w) => w.id === state.world) ? state.world : 'outing';
    const comp = store.items.length
      ? completenessFor(store.items, compWorld, { defs: store.settings.definitions }) : null;
    /* v18: الشريط ده كان شبه فلاتر (شرائح) وهو مش بيتدوس — بقى سطر معلومة
       عادي؛ والتحذير الأحمر بيظهر بس لما الطقم ينفع يتكوّن أصلًا. */
    const compStrip = comp ? `<p class="completeness-line" role="status"
        aria-label="النظيف المتاح النهاردة في عالم ${esc(comp.worldLabel)}">
        <span class="completeness-title">نظيف النهاردة · ${esc(comp.worldLabel)}:</span>
        ${comp.roles.map((r) => `<span class="completeness-role${r.level === 'missing' && store.items.length >= 3 ? ' is-missing' : r.level === 'low' ? ' is-low' : ''}">${esc(r.label)} <span class="num">${r.clean}</span></span>`).join(' ')}
        ${comp.canDress ? '' : '<span class="completeness-warn">— كمّل دور ناقص عشان نكوّن طقم</span>'}
      </p>` : '';

    const washBar = (state.status === 'needs_wash' || state.status === 'washing') ? `
      <div class="wash-bar">
        ${state.status === 'needs_wash'
          ? `<button type="button" class="btn btn-primary" data-act="wash-start" ${state.selected.size ? '' : 'disabled'}>ابدأ الغسيل (<span class="num">${state.selected.size}</span>)</button>`
          : `<button type="button" class="btn btn-primary" data-act="wash-done" ${state.selected.size ? '' : 'disabled'}>خلص الغسيل (<span class="num">${state.selected.size}</span>)</button>`}
        ${state.selected.size === 0 ? '<span class="hint">اختار قطعة الأول</span>' : ''}
      </div>` : '';

    const bulkBar = state.bulk ? `
      <div class="action-bar bulk-bar" role="region" aria-label="إجراءات التحديد">
        <strong class="bulk-count num">محدد ${state.selected.size} قطعة</strong>
        <button type="button" class="btn btn-secondary" data-act="bulk-edit" ${state.selected.size ? '' : 'disabled'}>عدّل المحدد</button>
        <button type="button" class="btn btn-secondary" data-act="bulk-dup" ${state.selected.size ? '' : 'disabled'}>كرّر</button>
        <button type="button" class="btn btn-tertiary" data-act="bulk-archive" ${state.selected.size ? '' : 'disabled'}>أرشفة</button>
      </div>` : '';

    const worldLabel = state.world === 'all' ? null
      : state.world === 'shoes' ? 'الكوتشيز' : state.world === 'outer' ? 'الجواكت'
      : ({ inner: 'تحت الهدوم', outing: 'برّه', home: 'في البيت', sport: 'رياضة' }[state.world]
        || worlds.find((w) => w.id === state.world)?.label);
    const catLabel = state.category === 'all' ? null : cats.find((c) => c.id === state.category)?.label;
    const statusLabel = state.status === 'all' ? null
      : statusesForStore(store).find((x) => x.id === state.status)?.label || statusMeta(state.status).label;
    const active = [['world', worldLabel], ['cat', catLabel], ['status', statusLabel]].filter(([, l]) => l);
    root.innerHTML = `
      ${store.items.length ? `
        <div class="search-field">
          <label class="sr-only" for="w-search">دوّر بالاسم أو اللون أو البراند</label>
          ${icon('magnifying-glass')}
          <input class="input" id="w-search" type="search" inputmode="search" autocomplete="off"
            placeholder="دوّر بالاسم أو اللون أو البراند" value="${esc(state.q)}">
        </div>
        <div class="toolbar" role="group" aria-label="أدوات الدولاب">
          <button type="button" class="btn btn-secondary toolbar-btn" data-act="filters" aria-haspopup="dialog">
            ${icon('funnel')} فلاتر${active.length ? ` <span class="filter-count num">${active.length}</span>` : ''}
          </button>
          <label class="toolbar-label" for="w-sort">الترتيب</label>
          <select class="select toolbar-select" id="w-sort" aria-label="الترتيب">
            ${SORTS.map((x) => `<option value="${x.id}" ${state.sort === x.id ? 'selected' : ''}>${x.label}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-secondary toolbar-btn" data-act="${state.bulk ? 'bulk-off' : 'bulk-on'}"
            aria-pressed="${state.bulk}">${state.bulk ? 'إلغاء التحديد' : 'تحديد'}</button>
        </div>
        <div class="segmented segmented-2 wardrobe-view-toggle" role="group" aria-label="طريقة عرض الدولاب">
          <button type="button" data-act="view-grouped" aria-pressed="${state.viewMode === 'grouped'}">مجمّع حسب النوع</button>
          <button type="button" data-act="view-grid" aria-pressed="${state.viewMode === 'grid'}">شبكة واحدة</button>
        </div>
      ` : ''}
      <p class="wardrobe-count num">${list.length} قطعة${state.sort === 'least' ? '، الأقل لبسًا الأول' : ''}</p>
      ${compStrip}
      ${active.length ? `<div class="active-filters" aria-label="الفلاتر الشغالة">
        ${active.map(([act, label]) => `<button type="button" class="chip" data-act="clear-${act}" aria-label="شيل فلتر ${esc(label)}">${esc(label)} ${icon('x')}</button>`).join('')}
      </div>` : ''}
      ${washBar}
      ${grid}
      ${bulkBar}`;
    store.fillPhotos(root);
    if (keepScroll) window.scrollTo(0, y);

    const search = root.querySelector('#w-search');
    search.addEventListener('input', debounce(() => { state.q = search.value; draw(true); refocusSearch(); }, 180));
    root.querySelector('#w-sort').addEventListener('change', (e) => { state.sort = e.target.value; draw(true); });
    if (params.focus === 'search') { search.focus(); params.focus = null; }
  }
  function refocusSearch() {
    const s = root.querySelector('#w-search');
    if (s && document.activeElement !== s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  }

  async function applyBulk(patch, label) {
    const before = [...state.selected].map((id) => store.items.find((i) => i.id === id)).filter(Boolean);
    const after = before.map((i) => ({ ...i, ...patch(i), updatedAt: Date.now() }));
    if (repo.saveItemsBatch) await repo.saveItemsBatch(after);
    else for (const i of after) await repo.saveItem(i);
    await store.refresh(); draw(true);
    store.toast(label, {
      actionLabel: 'تراجع',
      onAction: async () => {
        if (repo.saveItemsBatch) await repo.saveItemsBatch(before);
        else for (const i of before) await repo.saveItem(i);
        await store.refresh(); draw(true);
      },
    });
  }

  function filterSheet() {
    const group = (title, chips) => `<div class="filter-group"><h3 class="filter-group-title">${title}</h3><div class="chip-grid">${chips}</div></div>`;
    const sheet = store.openSheet(`
      <h2 class="section-title sheet-title">فلاتر الدولاب</h2>
      ${group('العالم', [
        chip('world', 'all', 'الكل', state.world, countFor((i) => sid(i) !== 'archived')),
        ...worlds.map((w) => chip('world', w.id, w.label, state.world, countFor((i) => wid(i) === w.id && sid(i) !== 'archived'))),
        chip('world', 'shoes', 'الكوتشيز', state.world, countFor((i) => cid(i) === 'shoes' && sid(i) !== 'archived')),
        chip('world', 'outer', 'الجواكت', state.world, countFor((i) => cid(i) === 'outer' && sid(i) !== 'archived')),
      ].join(''))}
      ${group('الفئة', [chip('cat', 'all', 'كل الفئات', state.category),
        ...cats.map((c) => chip('cat', c.id, c.label, state.category,
          countFor((i) => cid(i) === c.id && (state.world === 'all' || wid(i) === state.world))))].join(''))}
      ${group('الحالة', [chip('status', 'all', 'كل الحالات', state.status),
        ...statusesForStore(store).filter((x) => x.id !== 'clean').map((x) => chip('status', x.id, x.label, state.status, countFor((i) => sid(i) === x.id))),
        chip('status', 'clean', 'نظيفة', state.status, countFor((i) => sid(i) === 'clean'))].join(''))}
      <div class="sheet-footer">
        <button type="button" class="btn btn-primary" data-apply>اعرض <span class="num">${filtered().length}</span> قطعة</button>
        <button type="button" class="btn btn-tertiary" data-clear>مسح الكل</button>
      </div>`);
    /* v12: update in place. Closing+reopening the sheet on every chip
       swallowed the next tap during the exit/enter animation. */
    sheet.el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const { act, id } = b.dataset;
      if (act === 'world') state.world = id;
      else if (act === 'cat') state.category = id;
      else if (act === 'status') { state.status = id; if (id === 'needs_wash' || id === 'washing') state.bulk = true; }
      sheet.el.querySelectorAll(`[data-act="${act}"]`).forEach((x) =>
        x.setAttribute('aria-pressed', String(x.dataset.id === id)));
      const apply = sheet.el.querySelector('[data-apply] .num');
      if (apply) apply.textContent = filtered().length;
      draw(true);
    }));
    sheet.el.querySelector('[data-apply]').addEventListener('click', () => sheet.close());
    sheet.el.querySelector('[data-clear]').addEventListener('click', () => {
      state.world = 'all'; state.category = 'all'; state.status = 'all';
      sheet.close(); draw();
    });
  }

  function bulkEditSheet() {
    const field = (id, label, options) => `<div class="field"><label for="${id}">${label}</label>
        <select class="input select" id="${id}">
          <option value="">من غير تغيير</option>${options}</select></div>`;
    const sheet = store.openSheet(`
      <h2 class="section-title sheet-title">عدّل <span class="num">${state.selected.size}</span> قطعة</h2>
      ${field('b-season', 'الموسم', SEASONS.map((s) => `<option value="${s.id}">${s.label}</option>`).join(''))}
      ${field('b-status', 'الحالة', STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join(''))}
      ${field('b-world', 'العالم', worlds.map((w) => `<option value="${esc(w.id)}">${esc(w.label)}</option>`).join(''))}
      ${field('b-formality', 'الرسمية (1 لـ5)', [1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}</option>`).join(''))}
      <button type="button" class="btn btn-primary btn-block" data-apply>طبّق على المحدد</button>`);
    sheet.el.querySelector('[data-apply]').addEventListener('click', async () => {
      const season = sheet.el.querySelector('#b-season').value;
      const status = sheet.el.querySelector('#b-status').value;
      const world = sheet.el.querySelector('#b-world').value;
      const formality = sheet.el.querySelector('#b-formality').value;
      sheet.close();
      if (!season && !status && !world && !formality) return;
      await applyBulk((i) => ({
        ...(season ? { season, seasonId: season } : {}),
        ...(status ? { status, statusId: status, statusUntil: status === 'washing' ? i.statusUntil : null } : {}),
        ...(world ? { world, worldId: world, allowedWorlds: [world], allowedWorldIds: [world] } : {}),
        ...(formality ? { formality: Number(formality) } : {}),
      }), `اتعدّلت ${state.selected.size} قطعة`);
    });
  }

  function quickActions(item) {
    const sheet = store.openSheet(`
      <h2 class="section-title sheet-title">${esc(item.name)}</h2>
      <div class="sheet-actions stack">
        <button type="button" class="btn btn-primary" data-q="open">${icon('arrow-left')} افتح التفاصيل</button>
        <button type="button" class="btn btn-secondary" data-q="edit">${icon('pencil-simple')} عدّل القطعة</button>
        <button type="button" class="btn btn-secondary" data-q="wear">لبسته النهاردة</button>
        <button type="button" class="btn btn-secondary" data-q="build">كمّل طقم حوالين القطعة</button>
        <button type="button" class="btn btn-secondary" data-q="needs_wash">يحتاج غسيل</button>
        <button type="button" class="btn btn-secondary" data-q="washing">في الغسيل</button>
        <button type="button" class="btn btn-tertiary btn-danger" data-q="archive">أرشفة (تختفي من الاقتراحات)</button>
      </div>`);
    sheet.el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', async () => {
      const q = b.dataset.q; sheet.close();
      if (q === 'open') nav.go('item', { id: item.id });
      else if (q === 'edit') nav.go('item', { id: item.id, edit: true });
      /* v18: «ابنِ طقمًا حولها» كانت بترجعك لشاشة الاقتراح (مش البناء) —
         دلوقتي بتفتح المنشئ فعليًا بالقطعة مثبتة. */
      else if (q === 'build') nav.go('outfits', { mode: 'builder', lockedItemId: item.id });
      else if (q === 'wear') {
        const rec = await repo.addWear({ date: store.today, world: wid(item), worldId: wid(item), itemIds: [item.id], outfitId: null, source: 'manual' });
        await store.refresh(); draw(true);
        store.toast('اتسجل لبس النهاردة', { actionLabel: 'تراجع', onAction: async () => { if (rec?.id) await repo.deleteWear(rec.id); await store.refresh(); draw(true); } });
      } else {
        const before = { ...item };
        await repo.saveItem({ ...item, status: q, statusId: q, statusUntil: null, updatedAt: Date.now() });
        await store.refresh(); draw(true);
        store.toast(q === 'archive' ? 'اتأرشفت القطعة' : 'اتغيّرت حالة القطعة', {
          actionLabel: 'تراجع',
          onAction: async () => { await repo.saveItem(before); await store.refresh(); draw(true); },
        });
      }
    }));
  }

  // Long-press (with button alternative inside item screen) + click handling.
  let pressTimer = null;
  root.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('[data-tile], [data-item-id]');
    if (!tile || state.bulk) return;
    pressTimer = setTimeout(() => {
      const item = store.items.find((i) => i.id === (tile.dataset.tile || tile.dataset.itemId));
      if (item) { root.dataset.suppressClick = '1'; quickActions(item); }
    }, 550);
  });
  ['pointerup', 'pointercancel', 'pointermove'].forEach((ev) =>
    root.addEventListener(ev, () => clearTimeout(pressTimer)));

  root.addEventListener('click', async (e) => {
    if (root.dataset.suppressClick) { delete root.dataset.suppressClick; return; }
    const btn = e.target.closest('[data-act]');
    if (!btn) {
      const tile = e.target.closest('[data-tile], [data-item-id]');
      if (tile) {
        const id = tile.dataset.tile || tile.dataset.itemId;
        if (state.bulk) { state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id); draw(true); }
        else nav.go('item', { id });
      }
      return;
    }
    const { act, id } = btn.dataset;
    if (act === 'view-grouped' || act === 'view-grid') {
      state.viewMode = act === 'view-grid' ? 'grid' : 'grouped';
      persistView(); draw(true);
    } else if (act === 'toggle-section') {
      state.collapsed.has(id) ? state.collapsed.delete(id) : state.collapsed.add(id);
      persistView(); draw(true);
    } else if (act === 'filters') filterSheet();
    else if (act === 'clear-world') { state.world = 'all'; draw(); }
    else if (act === 'clear-cat') { state.category = 'all'; draw(); }
    else if (act === 'clear-status') { state.status = 'all'; draw(); }
    else if (act === 'world') { state.world = id; draw(); }
    else if (act === 'cat') { state.category = id; draw(); }
    else if (act === 'status') { state.status = id; if (id === 'needs_wash' || id === 'washing') state.bulk = true; draw(true); }
    else if (act === 'clear-q') { state.q = ''; draw(); }
    else if (act === 'add') nav.go('add', ['all','shoes','outer'].includes(state.world) ? {} : { world: state.world });
    else if (act === 'bulk-on') { state.bulk = true; draw(true); }
    else if (act === 'bulk-off') { state.bulk = false; state.selected.clear(); draw(true); }
    else if (act === 'open') {
      if (state.bulk) {
        state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id);
        draw(true);
      } else nav.go('item', { id });
    } else if (act === 'bulk-edit') bulkEditSheet();
    else if (act === 'bulk-archive') {
      const n = state.selected.size;
      /* v18: الأرشفة الجماعية كانت بتتنفذ فورًا — تأكيد زي الأرشفة الفردية. */
      if (!(await store.confirm({
        title: `أرشفة ${n} ${n === 1 ? 'قطعة' : 'قطع'}؟`,
        body: 'هتختفي من الاقتراحات والدولاب، وترجعها أي وقت من الإعدادات.',
        confirmLabel: 'أرشفها', danger: true,
      }))) return;
      await applyBulk(() => ({ status: 'archived', statusId: 'archived' }), `اتأرشفت ${n} قطعة`);
      state.selected.clear(); draw(true);
    } else if (act === 'bulk-dup') {
      const src = [...state.selected].map((x) => store.items.find((i) => i.id === x)).filter(Boolean);
      const copies = src.map((i) => repo.newItem
        ? repo.newItem({ ...i, id: undefined, name: `${i.name} (نسخة)`, status: 'clean', statusId: 'clean', statusUntil: null })
        : { ...i, id: crypto.randomUUID(), name: `${i.name} (نسخة)`, status: 'clean', statusId: 'clean', statusUntil: null, createdAt: Date.now(), updatedAt: Date.now() });
      if (repo.saveItemsBatch) await repo.saveItemsBatch(copies);
      else for (const c of copies) await repo.saveItem(c);
      await store.refresh(); draw(true);
      store.toast(`اتعملت ${copies.length} نسخة`, {
        actionLabel: 'تراجع',
        onAction: async () => { for (const c of copies) await repo.deleteItem(c.id); await store.refresh(); draw(true); },
      });
    } else if (act === 'wash-start' || act === 'wash-done') {
      const starting = act === 'wash-start';
      const n = state.selected.size;
      if (starting) {
        const sheet = store.openSheet(`
          <div class="anim-wrap anim-center">${anim('ANIM-08')}</div>
          <h2 class="section-title sheet-title">ابدأ الغسيل لـ<span class="num">${n}</span> قطعة</h2>
          <div class="field"><label for="wash-hours">يرجع نظيف بعد كام ساعة؟ (اختياري)</label>
            <input class="input" id="wash-hours" type="number" inputmode="numeric" min="1" max="72" placeholder="سيبه فاضي لو هترجّعه بنفسك"></div>
          <button type="button" class="btn btn-primary btn-block" data-go>ابدأ الغسيل</button>`);
        sheet.el.querySelector('[data-go]').addEventListener('click', async () => {
          const h = Number(sheet.el.querySelector('#wash-hours').value);
          sheet.close();
          await applyBulk(() => ({ status: 'washing', statusId: 'washing', statusUntil: h > 0 ? Date.now() + h * 36e5 : null }),
            `بدأ غسيل ${n} قطعة`);
          state.selected.clear(); draw(true);
        });
      } else {
        await applyBulk(() => ({ status: 'clean', statusId: 'clean', statusUntil: null }), `خلص غسيل ${n} قطعة وبقت نظيفة`);
        state.selected.clear(); draw(true);
      }
    }
  });

  draw(false, true);
}
