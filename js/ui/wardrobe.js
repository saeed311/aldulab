// ui/wardrobe.js — SCR-05 شاشة الدولاب (+ أجزاء من SCR-06/21)
// Search with Arabic normalization, world/category chips with counts, ANIM empty per
// category, sort, status filter, grid tiles, bulk select (season/status/world/formality,
// duplicate, archive, undo), tap -> item, long-press quick actions.

import * as repo from '../data/repo.js';
import * as common from './common.js';
import * as animMod from './anim.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const debounce = common.debounce || ((fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; });
const statusBadge = common.statusBadge || ((s) => `<span class="badge">${esc(s)}</span>`);

const wid = (i) => i.worldId || i.world;
const cid = (i) => i.categoryId || i.category;
const sid = (i) => i.statusId || i.status;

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
const STATUSES = [
  { id: 'clean', label: 'نظيفة' }, { id: 'needs_wash', label: 'يحتاج غسيل' },
  { id: 'washing', label: 'في الغسيل' }, { id: 'repair', label: 'إصلاح' },
  { id: 'lent', label: 'مُعارة' }, { id: 'stored', label: 'مخزّنة' }, { id: 'archived', label: 'مؤرشفة' },
];
const SEASONS = [{ id: 'summer', label: 'صيفي' }, { id: 'winter', label: 'شتوي' }, { id: 'all', label: 'طوال السنة' }];
const SORTS = [
  { id: 'least', label: 'الأقل لبسًا' }, { id: 'never', label: 'لم يُلبس أبدًا' },
  { id: 'neglected', label: 'الأطول إهمالًا' }, { id: 'newest', label: 'الأحدث إضافة' }, { id: 'name', label: 'الاسم' },
];
// ANIM per empty category/world (plan §4 table)
const EMPTY_ANIM = { top: 'ANIM-02', outer: 'ANIM-03', shoes: 'ANIM-04', sport: 'ANIM-05', home: 'ANIM-06', inner: 'ANIM-07' };

function defList(store, kind, fallback) {
  const d = store.settings.definitions || store.definitions || {};
  const arr = Array.isArray(d) ? d.filter((x) => x.kind === kind) : (d[kind] || d[kind + 's'] || []);
  const norm = (arr || []).filter((x) => x && !x.archived)
    .map((x) => ({ id: x.id, label: x.labelAr || x.label || x.name || x.id }));
  return norm.length ? norm : fallback;
}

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
  const chip = (act, id, label, cur, count) => `<button type="button" class="chip" data-act="${act}" data-id="${esc(id)}"
    aria-pressed="${cur === id}">${esc(label)}${count != null ? ` <span class="num">(${count})</span>` : ''}</button>`;

  function tileHtml(item) {
    const sel = state.selected.has(item.id);
    const st = sid(item);
    if (!state.bulk && common.itemTile) return common.itemTile(item, store);
    return `<div class="tile" data-tile="${esc(item.id)}" role="button" tabindex="0"
      aria-pressed="${sel}" aria-label="${esc(item.name)}" style="cursor:pointer">
      <span class="tile-photo">${item.photoId
        ? `<img data-photo="${esc(item.photoId)}" alt="${esc(item.name)}" loading="lazy">`
        : common.garmentArt(item)}</span>
      <span class="tile-name"><span class="color-dot" style="background:${esc(item.colorHex || '#ccc')}" aria-hidden="true"></span><span class="tile-name-text">${esc(item.name)}</span></span>
      <span class="muted small">${wearCount(item.id) === 0 ? 'لم تُلبس أبدًا' : `اتلبست ${wearCount(item.id)} مرة`}</span>
      ${st !== 'clean' ? statusBadge(st, store) : ''}
      <span aria-hidden="true" style="position:absolute;top:6px;inset-inline-start:6px;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:${sel ? 'var(--primary)' : 'var(--surface)'};color:${sel ? 'var(--on-primary)' : 'var(--ink)'};border:2px solid var(--primary);z-index:2">${sel ? '✓' : ''}</span>
    </div>`;
  }

  function draw(keepScroll = false) {
    const y = window.scrollY;
    const list = filtered();
    const worldChips = [
      chip('world', 'all', 'الكل', state.world, countFor((i) => sid(i) !== 'archived')),
      ...worlds.map((w) => chip('world', w.id, w.label, state.world, countFor((i) => wid(i) === w.id && sid(i) !== 'archived'))),
      chip('world', 'shoes', 'الكوتشيز', state.world, countFor((i) => cid(i) === 'shoes' && sid(i) !== 'archived')),
      chip('world', 'outer', 'الجواكت', state.world, countFor((i) => cid(i) === 'outer' && sid(i) !== 'archived')),
    ].join('');
    const catChips = [chip('cat', 'all', 'كل الفئات', state.category),
      ...cats.map((c) => chip('cat', c.id, c.label, state.category,
        countFor((i) => cid(i) === c.id && (state.world === 'all' || wid(i) === state.world))))].join('');
    const statusChips = [chip('status', 'all', 'كل الحالات', state.status),
      ...STATUSES.map((s) => chip('status', s.id, s.label, state.status, countFor((i) => sid(i) === s.id)))].join('');

    let grid;
    if (!list.length) {
      const animId = EMPTY_ANIM[state.category] || EMPTY_ANIM[state.world] || 'ANIM-10';
      grid = state.q
        ? `<div class="empty-state"><p>ما لقيناش حاجة بـ«${esc(state.q)}».</p>
             <button type="button" class="btn btn-outline" data-act="clear-q" style="min-height:48px">امسح البحث</button></div>`
        : `<div class="empty-state"><div class="anim-wrap">${anim(animId)}</div>
             <p>${state.world === 'all' ? 'الدولاب لسه فاضي.' : 'ما فيش قطع هنا لسه.'}</p>
             <button type="button" class="btn btn-primary" data-act="add" style="min-height:52px">ضيف قطعة</button></div>`;
    } else {
      grid = `<div class="grid-items stagger" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${list.map(tileHtml).join('')}</div>`;
    }

    const washBar = (state.status === 'needs_wash' || state.status === 'washing') ? `
      <div class="row" style="gap:12px;margin:12px 0">
        ${state.status === 'needs_wash'
          ? `<button type="button" class="btn btn-primary grow" data-act="wash-start" style="min-height:52px" ${state.selected.size ? '' : 'disabled'}>ابدأ الغسيل (${state.selected.size})</button>`
          : `<button type="button" class="btn btn-primary grow" data-act="wash-done" style="min-height:52px" ${state.selected.size ? '' : 'disabled'}>خلص الغسيل (${state.selected.size})</button>`}
        ${state.selected.size === 0 ? '<span class="hint">اختار قطعة الأول</span>' : ''}
      </div>` : '';

    const bulkBar = state.bulk ? `
      <div class="card" style="position:sticky;bottom:calc(var(--nav-h) + 14px + env(safe-area-inset-bottom));z-index:10">
        <div class="row" style="align-items:center;gap:12px;flex-wrap:wrap">
          <strong class="grow">محدد ${state.selected.size} قطعة</strong>
          <button type="button" class="btn btn-outline" data-act="bulk-edit" style="min-height:48px" ${state.selected.size ? '' : 'disabled'}>عدّل المحدد</button>
          <button type="button" class="btn btn-outline" data-act="bulk-dup" style="min-height:48px" ${state.selected.size ? '' : 'disabled'}>كرّر</button>
          <button type="button" class="btn btn-outline" data-act="bulk-archive" style="min-height:48px" ${state.selected.size ? '' : 'disabled'}>أرشفة</button>
          <button type="button" class="btn btn-outline" data-act="bulk-off" style="min-height:48px">إلغاء التحديد</button>
        </div>
      </div>` : '';

    const worldLabel = state.world === 'all' ? null
      : state.world === 'shoes' ? 'الكوتشيز' : state.world === 'outer' ? 'الجواكت'
      : worlds.find((w) => w.id === state.world)?.label;
    const catLabel = state.category === 'all' ? null : cats.find((c) => c.id === state.category)?.label;
    const statusLabel = state.status === 'all' ? null : STATUSES.find((x) => x.id === state.status)?.label;
    const active = [['world', worldLabel], ['cat', catLabel], ['status', statusLabel]].filter(([, l]) => l);
    root.innerHTML = `
      <div class="search-field" style="margin-top:4px">
        <label class="sr-only" for="w-search">دوّر بالاسم أو اللون أو البراند</label>
        ${icon('magnifying-glass')}
        <input class="input" id="w-search" type="search" inputmode="search" autocomplete="off"
          placeholder="دوّر بالاسم أو اللون أو البراند" value="${esc(state.q)}">
      </div>
      <div class="filter-bar">
        <button type="button" class="btn btn-outline filter-btn" data-act="filters" aria-haspopup="dialog">
          ${icon('funnel')} فلاتر${active.length ? ` <span class="filter-count num">${active.length}</span>` : ''}
        </button>
        <label class="sr-only" for="w-sort">الفرز</label>
        <select class="select" id="w-sort" aria-label="الفرز">
          ${SORTS.map((x) => `<option value="${x.id}" ${state.sort === x.id ? 'selected' : ''}>${x.label}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-outline" data-act="bulk-on" ${state.bulk ? 'hidden' : ''}>تحديد</button>
      </div>
      ${active.length ? `<div class="active-filters" aria-label="الفلاتر الشغالة">
        ${active.map(([act, label]) => `<button type="button" class="chip" data-act="clear-${act}" aria-label="شيل فلتر ${esc(label)}">${esc(label)} ✕</button>`).join('')}
        <span class="muted small" style="align-self:center">${list.length} قطعة</span></div>`
        : `<p class="wardrobe-count" style="margin-block-end:8px">${list.length} قطعة، الأقل لبسًا الأول</p>`}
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
    const group = (title, chips) => `<div class="filter-group"><h3>${title}</h3><div class="chip-row">${chips}</div></div>`;
    const sheet = store.openSheet(`
      <h2 class="section-title" style="margin-top:0">فلاتر الدولاب</h2>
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
        ...STATUSES.map((x) => chip('status', x.id, x.label, state.status, countFor((i) => sid(i) === x.id)))].join(''))}
      <div class="row" style="gap:12px">
        <button type="button" class="btn btn-primary grow" data-apply>اعرض <span class="num">${filtered().length}</span> قطعة</button>
        <button type="button" class="btn btn-outline" data-clear>مسح الكل</button>
      </div>`);
    sheet.el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const { act, id } = b.dataset;
      if (act === 'world') state.world = id;
      else if (act === 'cat') state.category = id;
      else if (act === 'status') { state.status = id; if (id === 'needs_wash' || id === 'washing') state.bulk = true; }
      sheet.close(); draw(); filterSheet();
    }));
    sheet.el.querySelector('[data-apply]').addEventListener('click', () => sheet.close());
    sheet.el.querySelector('[data-clear]').addEventListener('click', () => {
      state.world = 'all'; state.category = 'all'; state.status = 'all';
      sheet.close(); draw();
    });
  }

  function bulkEditSheet() {
    const sheet = store.openSheet(`
      <h2 class="section-title" style="margin-top:0">عدّل ${state.selected.size} قطعة</h2>
      <div class="field"><label for="b-season">الموسم</label>
        <select class="input" id="b-season" style="min-height:52px;width:100%">
          <option value="">من غير تغيير</option>${SEASONS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
        </select></div>
      <div class="field"><label for="b-status">الحالة</label>
        <select class="input" id="b-status" style="min-height:52px;width:100%">
          <option value="">من غير تغيير</option>${STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
        </select></div>
      <div class="field"><label for="b-world">العالم</label>
        <select class="input" id="b-world" style="min-height:52px;width:100%">
          <option value="">من غير تغيير</option>${worlds.map((w) => `<option value="${esc(w.id)}">${esc(w.label)}</option>`).join('')}
        </select></div>
      <div class="field"><label for="b-formality">الرسمية (1 لـ5)</label>
        <select class="input" id="b-formality" style="min-height:52px;width:100%">
          <option value="">من غير تغيير</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}</option>`).join('')}
        </select></div>
      <button type="button" class="btn btn-primary" data-apply style="min-height:52px;width:100%;margin-top:12px">طبّق على المحدد</button>`);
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
      <h2 class="section-title" style="margin-top:0">${esc(item.name)}</h2>
      <div style="display:grid;gap:12px">
        <button type="button" class="btn btn-primary" data-q="wear" style="min-height:52px">لبسته النهاردة</button>
        <button type="button" class="btn btn-outline" data-q="needs_wash" style="min-height:52px">يحتاج غسيل</button>
        <button type="button" class="btn btn-outline" data-q="washing" style="min-height:52px">في الغسيل</button>
        <button type="button" class="btn btn-outline" data-q="build" style="min-height:52px">ابنِ طقمًا حولها</button>
        <button type="button" class="btn btn-outline" data-q="open" style="min-height:52px">افتح التفاصيل</button>
        <button type="button" class="btn btn-outline" data-q="archive" style="min-height:52px">أرشفة</button>
      </div>`);
    sheet.el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', async () => {
      const q = b.dataset.q; sheet.close();
      if (q === 'open') nav.go('item', { id: item.id });
      else if (q === 'build') nav.go('today', { locked: item.id });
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
    if (act === 'filters') filterSheet();
    else if (act === 'clear-world') { state.world = 'all'; draw(); }
    else if (act === 'clear-cat') { state.category = 'all'; draw(); }
    else if (act === 'clear-status') { state.status = 'all'; draw(); }
    else if (act === 'world') { state.world = id; draw(); }
    else if (act === 'cat') { state.category = id; draw(); }
    else if (act === 'status') { state.status = id; if (id === 'needs_wash' || id === 'washing') state.bulk = true; draw(true); }
    else if (act === 'clear-q') { state.q = ''; draw(); }
    else if (act === 'add') nav.go('add', { mode: 'camera' });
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
          <div class="anim-wrap" style="text-align:center">${anim('ANIM-08')}</div>
          <h2 class="section-title">ابدأ الغسيل لـ${n} قطعة</h2>
          <div class="field"><label for="wash-hours">يرجع نظيف بعد كام ساعة؟ (اختياري)</label>
            <input class="input" id="wash-hours" type="number" inputmode="numeric" min="1" max="72" placeholder="سيبه فاضي لو هترجّعه بنفسك" style="min-height:52px;width:100%"></div>
          <button type="button" class="btn btn-primary" data-go style="min-height:52px;width:100%;margin-top:12px">ابدأ الغسيل</button>`);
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

  draw();
}
