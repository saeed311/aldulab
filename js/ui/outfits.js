// SCR-12/13/14 — الأطقم المحفوظة، منشئ الطقم بالتمرير، تفاصيل طقم.
// FLOW-07 بناء يدوي، FLOW-14 قالب من طقم. كل سحب له بديل زر (48dp).
import * as common from './common.js';
import * as animMod from './anim.js';
const esc = common.esc || ((v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const itemTile = common.itemTile || (() => '');
const statusBadge = common.statusBadge || (() => '');
const worldLabel = common.worldLabel || (() => '');
const debounce = common.debounce || null;
const anim = animMod.anim || (() => '');
import * as repo from '../data/repo.js';
import * as suggestMod from '../domain/suggest.js';
import * as rulesMod from '../domain/rules.js';
import { mannequinHtml, partsFromSlots, hasVisibleParts } from './mannequin.js';

const ROLE_LABEL = {
  outer: 'طبقة خارجية', top: 'علوي', one: 'قطعة واحدة', bottom: 'سفلي',
  shoes: 'حذاء', accessory: 'إكسسوار', inner_top: 'داخلي علوي',
  inner_bottom: 'داخلي سفلي', socks: 'شراب',
};
const ROLE_ORDER = ['top', 'one', 'bottom', 'shoes', 'inner_top', 'inner_bottom', 'socks', 'accessory', 'outer'];
/* v16: الصحة إنسانية — علوي + سفلي أو قطعة واحدة. الحذاء والجاكيت
   والإكسسوار اختياريون (بلوفر + جاكيت مفتوح + بنطلون = طقم كامل). */
const REQUIRED = {
  outing: ['top', 'bottom'], out: ['top', 'bottom'],
  home: ['top', 'bottom'], inner: ['inner_top', 'inner_bottom'], under: ['inner_top', 'inner_bottom'],
  sport: ['top', 'bottom'],
};
const OPTIONAL = {
  outing: ['outer', 'shoes', 'accessory'], home: ['outer', 'shoes', 'accessory'],
  sport: ['outer', 'shoes'], inner: ['socks'],
};
const STATUS_AR = { clean: 'نظيفة', needs_wash: 'يحتاج غسيل', washing: 'في الغسيل', repair: 'في الإصلاح', lent: 'مُعارة', stored: 'مخزنة', archived: 'مؤرشفة' };

// حالة الشاشة تعيش خارج render حتى لا يضيع البناء عند store.refresh()
const S = {
  view: 'list', worldFilter: 'all', sort: 'least', detailId: null, menuId: null,
  builder: null, // {world, sel:{role:itemId}, locked:Set, name, editingId, animShown, msg}
};

const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const arr = (v) => (Array.isArray(v) ? v : []);
const itemWorld = (i) => i.world ?? i.worldId;
const itemCat = (i) => i.category ?? i.categoryId;
const itemStatus = (i) => i.status ?? i.statusId ?? 'clean';

function defs(store) { return store.settings?.definitions || {}; }
function defName(store, section, id) {
  const e = arr(defs(store)[section]).find((x) => x.id === id);
  return e?.name || e?.labelAr || null;
}
function wLabel(store, w) {
  /* v18: اسم العالم بيلف على القاموس كله (defs + الاسم الظاهري البسيط) —
     عشان «داخلي» ميبقاش اسم مكان واسم نوع في نفس الوقت. */
  const plain = { inner: 'تحت الهدوم', out: 'برّه', outing: 'برّه', home: 'في البيت', under: 'تحت الهدوم', sport: 'رياضة' };
  if (plain[w]) return plain[w];
  return defName(store, 'worlds', w) || safe(() => worldLabel(w), null) || w || '—';
}
function roleLabel(store, role) {
  const cat = arr(defs(store).categories).find((c) => (c.role || c.roleId) === role);
  return cat?.name || ROLE_LABEL[role] || role;
}
function safe(fn, fallback) { try { const v = fn(); return v == null || v === '' ? fallback : v; } catch { return fallback; } }
function itemRole(store, item) {
  if (item.role) return item.role;
  const cat = arr(defs(store).categories).find((c) => c.id === itemCat(item));
  return cat?.role || cat?.roleId || itemCat(item);
}
function allowedIn(item, world) {
  const allowed = arr(item.allowedWorlds).length ? item.allowedWorlds : [itemWorld(item)];
  return allowed.includes(world);
}
function isAvailable(store, item) {
  const st = arr(defs(store).statuses).find((s) => s.id === itemStatus(item));
  if (st && typeof st.available === 'boolean') return st.available && itemStatus(item) !== 'archived';
  return itemStatus(item) === 'clean';
}
function tile(item, cls = '') {
  // Art only: itemTile() is a <button>; nesting it inside another button
  // makes the browser split them and collapses the strip (overhaul P0).
  if (item.photoId) return `<span class="piece-tray ${cls}"><img class="piece-photo" data-photo="${esc(item.photoId)}" alt=""></span>`;
  return `<span class="piece-tray ${cls}">${common.garmentArt(item)}</span>`;
}
function badge(store, item) {
  const html = safe(() => statusBadge(item), null);
  if (typeof html === 'string' && html) return html;
  const st = itemStatus(item);
  if (st === 'clean') return '';
  return `<span class="badge">${esc(defName(store, 'statuses', st) || STATUS_AR[st] || st)}</span>`;
}
function outfitItemIds(o) {
  if (arr(o.slots).length) return o.slots.map((s) => s.itemId).filter(Boolean);
  return arr(o.itemIds);
}
function outfitSlots(store, o) {
  if (arr(o.slots).length) return o.slots;
  return outfitItemIds(o).map((id) => {
    const it = store.items.find((i) => i.id === id);
    return { role: it ? itemRole(store, it) : 'top', itemId: id };
  });
}
function keyOf(ids) {
  const k = safe(() => suggestMod.outfitKey?.(ids), null) || safe(() => suggestMod.outfitKey?.(ids.map((id) => ({ id }))), null);
  return typeof k === 'string' && k ? k : [...ids].sort().join('|');
}
function wearStats(store, outfit) {
  const ids = outfitItemIds(outfit);
  const key = keyOf(ids);
  const rows = arr(store.wearLog).filter((w) => w.outfitId === outfit.id || keyOf(arr(w.itemIds)) === key);
  const last = rows.map((w) => w.date).sort().pop() || null;
  return { count: rows.length, last };
}
function fmtDate(ds) {
  if (!ds) return 'لم يُلبس بعد';
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const [y, m, d] = ds.split('-').map(Number);
  return `${d} ${months[m - 1] || ''} ${y}`;
}
function worldsOf(store) {
  const list = arr(defs(store).worlds).filter((w) => !w.archived);
  if (list.length) return list.map((w) => ({ id: w.id, name: w.name || wLabel(store, w.id) }));
  return [...new Set(store.items.map(itemWorld).filter(Boolean))].map((id) => ({ id, name: wLabel(store, id) }));
}
/* v15: «المطلوب» جاي من structuresFor (نفس محرك الاقتراح) بدل جدول عوالم
   ثابت. قبل كده أي عالم ينشئه المستخدم كان بلا أدوار مطلوبة خالص، فمنشئ
   الأطقم ما كانش يقدر يبني فيه طقم كامل. */
function requiredRoles(store, world) {
  const fromRules = rulesMod.structuresFor(world, 'mild', defs(store))
    .flatMap((s) => s.required);
  if (fromRules.length) return [...new Set(fromRules)];
  return REQUIRED[world] || [];
}
/* v16: «إلزامي» في المنشئ معناها core — علوي+سفلي أو قطعة واحدة. الحذاء
   والجاكيت والإكسسوار اختياريون (الاقتراح لسه بيحاول يكمّلهم). */
function coreRoles(store, world) {
  const fromRules = rulesMod.structuresFor(world, 'mild', defs(store))
    .flatMap((s) => (Array.isArray(s.core) && s.core.length ? s.core : s.required));
  if (fromRules.length) return [...new Set(fromRules)];
  return REQUIRED[world] || [];
}
function optionalRoles(store, world) {
  const structures = rulesMod.structuresFor(world, 'mild', defs(store));
  const core = new Set(coreRoles(store, world));
  const all = structures.flatMap((s) => [...s.required, ...s.optional]);
  const list = (all.length ? all : (OPTIONAL[world] || [])).filter((r) => !core.has(r));
  return [...new Set(list)];
}
function isRequiredRole(store, world, role) {
  return coreRoles(store, world).includes(role);
}

function rolesForWorld(store, world) {
  const fromItems = [...new Set(store.items.filter((i) => allowedIn(i, world) && itemStatus(i) !== 'archived').map((i) => itemRole(store, i)))];
  const required = requiredRoles(store, world);
  const base = required.length ? [...ROLE_ORDER] : fromItems;
  const roles = base.filter((r) => fromItems.includes(r) || required.includes(r));
  // قطعة واحدة تلغي علوي/سفلي في العرض المطلوب لكن الصف يبقى متاحًا للاختيار اليدوي
  return roles.sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
}
function candidates(store, world, role) {
  return store.items
    .filter((i) => itemStatus(i) !== 'archived' && allowedIn(i, world) && itemRole(store, i) === role)
    .sort((a, b) => (isAvailable(store, b) ? 1 : 0) - (isAvailable(store, a) ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'ar'));
}

export function render(root, store, nav, params = {}) {
  if (params.mode === 'builder' || params.builder || params.lockedItemId || params.locked || params.templateId || params.duplicateOutfitId) {
    startBuilder(store, params);
    S.view = 'builder';
  } else if (params.outfitId || (params.id && store.outfits.some((o) => o.id === params.id))) { S.view = 'detail'; S.detailId = params.outfitId || params.id; }
  else if (params.mode === 'list') S.view = 'list';
  /* v15: الضغط على تبويب «الأطقم» وأنت في التفاصيل/المنشئ كان بيعيد نفس
     الحالة، فمكانش بيرجعك للقائمة. طلب القائمة صراحةً بيرجّعها. */
  else S.view = 'list';

  if (S.view === 'builder' && S.builder) return renderBuilder(root, store, nav);
  if (S.view === 'detail') return renderDetail(root, store, nav);
  return renderList(root, store, nav);
}

/* ---------------- SCR-12 قائمة الأطقم ---------------- */
function renderList(root, store, nav) {
  const worlds = worldsOf(store);
  let outfits = arr(store.outfits).filter((o) => S.worldFilter === 'all' || (o.world ?? o.worldId) === S.worldFilter);
  const stats = new Map(outfits.map((o) => [o.id, wearStats(store, o)]));
  outfits = [...outfits].sort((a, b) => {
    if (S.sort === 'most') return stats.get(b.id).count - stats.get(a.id).count;
    if (S.sort === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
    if (S.sort === 'name') return String(a.name).localeCompare(String(b.name), 'ar');
    return stats.get(a.id).count - stats.get(b.id).count || String(stats.get(a.id).last || '').localeCompare(String(stats.get(b.id).last || ''));
  });

  root.innerHTML = `
    <section >
    <div class="segmented" role="group" aria-label="تصفية بالعالم">
      <button type="button" class="segmented-option" data-world="all" aria-pressed="${S.worldFilter === 'all'}">الكل</button>
      ${worlds.map((w) => `<button type="button" class="segmented-option" data-world="${esc(w.id)}" aria-pressed="${S.worldFilter === w.id}">${esc(w.name)}</button>`).join('')}
    </div>
    <div class="section-head row">
      <p class="muted grow"><span class="num">${store.outfits.length}</span> طقم محفوظ</p>
      <label ><span class="sr-only">الفرز</span>
        <select class="input toolbar-select" data-sort aria-label="فرز الأطقم">
          ${[['least', 'الأقل لبسًا'], ['most', 'الأكثر لبسًا'], ['newest', 'الأحدث'], ['name', 'بالاسم']].map(([v, l]) =>
            `<option value="${v}"${S.sort === v ? ' selected' : ''}>${l}</option>`).join('')}
        </select></label>
    </div>
    ${!store.outfits.length ? `
      <div class="empty-state">
        <div class="anim-wrap">${safe(() => anim('ANIM-09'), '')}</div>
        <p class="section-title">لسه ما حفظتش أطقم</p>
        <p class="muted">${store.items.length ? 'دوس زر الإضافة تحت وركّب أول طقم من قطعك، واحفظه هنا عشان ترجعله بسرعة.' : 'ضيف قطع الأول، وبعدين ركّب منها أطقمك.'}</p>
        ${store.items.length ? '' : '<button type="button" class="btn btn-primary" data-act="add">ضيف قطعة</button>'}
      </div>` : !outfits.length ? `
      <div class="empty-state"><p class="section-title">ما فيش أطقم في العالم ده</p>
      <p class="muted">جرّب عالم تاني أو ركّب طقم جديد من زر الإضافة تحت.</p></div>` : `
    <div class="stagger">
      ${outfits.map((o) => outfitCard(store, o, stats.get(o.id))).join('')}
    </div>`}
    </section>`;
  store.fillPhotos?.(root);
  wireList(root, store, nav);
}

function outfitCard(store, o, st) {
  const slots = outfitSlots(store, o).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const items = slots.map((s) => store.items.find((i) => i.id === s.itemId)).filter(Boolean);
  const parts = partsFromSlots(store, slots);
  const missing = slots.length - items.length;
  const unavailable = items.filter((i) => !isAvailable(store, i));
  const menuOpen = S.menuId === o.id;
  return `
  <article class="card ticket outfit-card" data-outfit="${esc(o.id)}">
    <div class="section-head row">
      <button type="button" class="ticket-head row-main" data-act="open" data-id="${esc(o.id)}" aria-label="تفاصيل طقم ${esc(o.name)}">
        <span class="row-title">${esc(o.name)}</span><br><span class="row-sub">${esc(wLabel(store, o.world ?? o.worldId))} · اتلبس <span class="num">${st.count}</span> ${st.count === 1 ? 'مرة' : 'مرات'} · آخر لبس: ${esc(fmtDate(st.last))}</span>
      </button>
      <span class="overflow-wrap">
        <button type="button" class="btn btn-tertiary btn-ghost icon-btn" data-act="menu" data-id="${esc(o.id)}"
          aria-haspopup="menu" aria-expanded="${menuOpen}" aria-label="خيارات طقم ${esc(o.name)}">${safe(() => icon('dots-three-vertical'), '⋮')}</button>
        ${menuOpen ? `<span class="overflow-menu card group-card" role="menu">
          <button type="button" class="overflow-item list-row sheet-choice" role="menuitem" data-act="duplicate" data-id="${esc(o.id)}">${safe(() => icon('copy'), '')} انسخ وعدّل</button>
          <button type="button" class="overflow-item list-row sheet-choice" role="menuitem" data-act="template" data-id="${esc(o.id)}">${safe(() => icon('stack'), '')} احفظه كقالب</button>
          <span class="overflow-sep" aria-hidden="true"></span>
          <button type="button" class="overflow-item overflow-danger list-row sheet-choice" role="menuitem" data-act="delete" data-id="${esc(o.id)}">${safe(() => icon('trash'), '')} احذف الطقم</button>
        </span>` : ''}
      </span>
    </div>
    ${unavailable.length || missing ? `<div class="row">
      ${unavailable.length ? `<span class="badge">${unavailable.some((i) => itemStatus(i) === 'washing') ? 'قطعة منه في الغسيل' : 'قطعة منه غير متاحة'}</span>` : ''}
      ${missing ? `<span class="badge">ناقص <span class="num">${missing}</span> قطعة اتحذفت</span>` : ''}
    </div>` : ''}
    <div class="outfit-card-figure">
      ${hasVisibleParts(parts) ? mannequinHtml(parts, { size: 'sm', label: `الطقم على مانيكان: ${o.name}` }) : ''}
      <div class="ticket-pieces" style="--piece-count:${Math.min(Math.max(items.length, 1), 5)}">
        ${items.map((i) => `<span class="ticket-piece">${tile(i)}<span class="small piece-name">${esc(i.name)}</span></span>`).join('')}
      </div>
    </div>
    <div class="outfit-actions">
      <button type="button" class="btn btn-primary grow" data-act="wear" data-id="${esc(o.id)}">لبسته النهاردة</button>
    </div>
  </article>`;
}

function wireList(root, store, nav) {
  root.querySelectorAll('[data-world]').forEach((b) => b.addEventListener('click', () => { S.worldFilter = b.dataset.world; renderList(root, store, nav); }));
  root.querySelector('[data-sort]')?.addEventListener('change', (e) => { S.sort = e.target.value; renderList(root, store, nav); });
  root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
    const o = store.outfits.find((x) => x.id === b.dataset.id);
    if (b.dataset.act === 'new') { startBuilder(store, {}); S.view = 'builder'; renderBuilder(root, store, nav); }
    if (b.dataset.act === 'add') nav.go('wardrobe');
    if (b.dataset.act === 'menu') { S.menuId = S.menuId === b.dataset.id ? null : b.dataset.id; renderList(root, store, nav); return; }
    S.menuId = null;
    if (!o) return;
    if (b.dataset.act === 'open') { S.view = 'detail'; S.detailId = o.id; renderDetail(root, store, nav); }
    if (b.dataset.act === 'wear') await wearOutfit(root, store, nav, o);
    if (b.dataset.act === 'duplicate') { startBuilder(store, { duplicateOutfitId: o.id }); S.view = 'builder'; renderBuilder(root, store, nav); }
    if (b.dataset.act === 'template') await saveAsTemplate(store, o.name, o.world ?? o.worldId, outfitSlots(store, o));
    if (b.dataset.act === 'delete') await deleteOutfit(root, store, nav, o);
  }));
}

/* ---------------- SCR-14 تفاصيل طقم ---------------- */
function renderDetail(root, store, nav) {
  const o = store.outfits.find((x) => x.id === S.detailId);
  if (!o) { S.view = 'list'; return renderList(root, store, nav); }
  const slots = outfitSlots(store, o).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const st = wearStats(store, o);
  const history = arr(store.wearLog)
    .filter((w) => w.outfitId === o.id || keyOf(arr(w.itemIds)) === keyOf(outfitItemIds(o)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  root.innerHTML = `
    <section >
    <button type="button" class="btn btn-tertiary btn-ghost" data-act="back">${safe(() => icon('caret-right'), '')} رجوع للأطقم</button>
    <h1 class="display-title">${esc(o.name)}</h1>
    <p class="muted">${esc(wLabel(store, o.world ?? o.worldId))} · اتلبس <span class="num">${st.count}</span> ${st.count === 1 ? 'مرة' : 'مرات'} · آخر لبس: ${esc(fmtDate(st.last))}</p>
    <div class="card ticket">
      <div class="outfit-stage">
        <div class="outfit-stage-figure">${mannequinHtml(partsFromSlots(store, slots), { size: 'lg', label: `الطقم على مانيكان: ${o.name}` })}</div>
        <div class="outfit-stage-body stack-list">
          ${slots.map((s) => {
            const i = store.items.find((x) => x.id === s.itemId);
            return `<div class="list-row">
              <span class="grow"><strong>${esc(roleLabel(store, s.role))}</strong><br>
              <span class="muted small">${i ? esc(i.name) : 'قطعة اتحذفت من الدولاب'}</span></span>
              ${i ? badge(store, i) : '<span class="badge">ناقص</span>'}
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
    <div class="row-actions">
      <button type="button" class="btn btn-primary grow" data-act="wear">لبسته النهاردة</button>
      <button type="button" class="btn btn-secondary btn-outline" data-act="edit">${safe(() => icon('pencil-simple'), '')} عدّل الطقم</button>
      <button type="button" class="btn btn-secondary btn-outline" data-act="duplicate">اعمل نسخة</button>
      <button type="button" class="btn btn-secondary btn-outline" data-act="template">احفظه كقالب</button>
    </div>
    <div class="section-head"><h2 class="section-title">تاريخ اللبس</h2></div>
    ${history.length ? `<div class="card">${history.map((w) => `<div class="list-row row">
        <span class="grow">${esc(fmtDate(w.date))}</span><span class="muted small">${esc(wLabel(store, w.world ?? w.worldId))}</span></div>`).join('')}</div>`
      : '<p class="muted">لسه ما اتسجلش لبس للطقم ده.</p>'}
    <div class="delete-action">
      <button type="button" class="btn btn-tertiary btn-danger" data-act="delete">${safe(() => icon('trash'), '')} احذف الطقم</button>
    </div>
    </section>`;
  store.fillPhotos?.(root);
  root.querySelector('[data-act="back"]').addEventListener('click', () => { S.view = 'list'; renderList(root, store, nav); });
  root.querySelector('[data-act="wear"]').addEventListener('click', () => wearOutfit(root, store, nav, o));
  root.querySelector('[data-act="duplicate"]').addEventListener('click', () => { startBuilder(store, { duplicateOutfitId: o.id }); S.view = 'builder'; renderBuilder(root, store, nav); });
  /* v18: «عدّل» تعديل حقيقي في نفس الطقم (كان مفيش غير «انسخ وعدّل» اللي
     بيعمل طقم تاني — وده اللي خلى «مش عارف أعدّل» تنطبق على الأطقم كمان). */
  root.querySelector('[data-act="edit"]').addEventListener('click', () => { startBuilder(store, { editOutfitId: o.id }); S.view = 'builder'; renderBuilder(root, store, nav); });
  root.querySelector('[data-act="template"]').addEventListener('click', () => saveAsTemplate(store, o.name, o.world ?? o.worldId, outfitSlots(store, o)));
  root.querySelector('[data-act="delete"]').addEventListener('click', () => deleteOutfit(root, store, nav, o));
}

async function wearOutfit(root, store, nav, outfit) {
  /* v15: نفس حماية شاشة اليوم — دوسة مزدوجة كانت بتسجل اللبسة مرتين،
     ولو الطقم متسجل النهاردة بالفعل بنسأل قبل التكرار. */
  if (wearOutfit.busy) return;
  wearOutfit.busy = true;
  try {
    const ids = outfitItemIds(outfit).filter((id) => store.items.some((i) => i.id === id));
    if (!ids.length) { store.toast('الطقم ده ما بقاش فيه قطع موجودة'); return; }
    const date = todayStr();
    const already = arr(store.wearLog).some((w) => w.date === date && w.outfitId === outfit.id);
    if (already && !(await store.confirm({
      title: 'الطقم ده متسجل النهاردة',
      body: 'تسجله لبسة تانية النهاردة؟', confirmLabel: 'سجّله تاني',
    }))) return;
    const entry = { id: uid(), date, world: outfit.world ?? outfit.worldId, itemIds: ids, outfitId: outfit.id, source: 'manual', createdAt: Date.now() };
    try {
      const saved = await repo.addWear?.(entry);
      const rec = saved && typeof saved === 'object' ? saved : entry;
      store.wearLog = [...arr(store.wearLog), rec];
      store.toast(`اتسجل لبس «${outfit.name}» النهاردة`, {
        actionLabel: 'تراجع',
        onAction: async () => {
          await repo.deleteWear?.(rec.id);
          store.wearLog = store.wearLog.filter((w) => w.id !== rec.id);
          await store.refresh?.(); render(root, store, nav, {});
        },
      });
      await store.refresh?.(); render(root, store, nav, {});
    } catch { store.toast('ما اتسجلش اللبس، جرّب تاني'); }
  } finally {
    wearOutfit.busy = false;
  }
}

async function deleteOutfit(root, store, nav, outfit) {
  const ok = await store.confirm({
    title: `احذف طقم «${outfit.name}»؟`,
    body: 'الحذف بيمس الطقم المحفوظ بس، قطعك وسجل لبسها مش هيتمسحوا.',
    confirmLabel: 'احذف الطقم', danger: true,
  });
  if (!ok) return;
  try {
    await repo.deleteOutfit?.(outfit.id);
    store.outfits = store.outfits.filter((o) => o.id !== outfit.id);
    S.view = 'list';
    store.toast(`اتحذف طقم «${outfit.name}»`, {
      actionLabel: 'تراجع',
      onAction: async () => {
        await repo.saveOutfit?.(outfit);
        store.outfits = [...store.outfits, outfit];
        await store.refresh?.(); renderList(root, store, nav);
      },
    });
    await store.refresh?.(); renderList(root, store, nav);
  } catch { store.toast('ما اتحذفش الطقم، جرّب تاني'); }
}

async function saveAsTemplate(store, name, world, slots) {
  const settings = store.settings || (store.settings = {});
  const definitions = structuredClone(settings.definitions || {});
  definitions.templates = arr(definitions.templates);
  const tpl = {
    id: uid(), name: `قالب ${name}`, kind: 'outfit', world, slots,
    itemIds: slots.map((s) => s.itemId),
    payload: { world, slots, itemIds: slots.map((s) => s.itemId) },
    sortOrder: definitions.templates.length,
    archived: false, createdAt: Date.now(),
  };
  definitions.templates.push(tpl);
  settings.definitions = definitions;
  try {
    await repo.saveSetting?.('definitions', definitions);
    store.toast(`اتحفظ «${tpl.name}» في القوالب، تلاقيه في خصّص الدولاب`);
    await store.refresh?.();
  } catch { store.toast('ما اتحفظش القالب، جرّب تاني'); }
}

/* ---------------- SCR-13 منشئ الطقم ---------------- */
function startBuilder(store, params) {
  const worlds = worldsOf(store);
  let world = params.world || worlds[0]?.id || 'outing';
  const sel = {}; const locked = new Set();
  let name = ''; let editingId = null;

  const lockedId = params.lockedItemId || params.locked; const lockedItem = lockedId ? store.items.find((i) => i.id === lockedId) : null;
  if (lockedItem) {
    world = itemWorld(lockedItem);
    const role = itemRole(store, lockedItem);
    sel[role] = lockedItem.id; locked.add(role);
  }
  const dup = params.duplicateOutfitId ? store.outfits.find((o) => o.id === params.duplicateOutfitId) : null;
  /* v18: تعديل في نفس الطقم (editOutfitId) — نسخة من slots واسم ونفس الـid،
     فالحفظ بيكتب فوقه بدل ما يعمل طقم تاني. */
  const edit = params.editOutfitId ? store.outfits.find((o) => o.id === params.editOutfitId) : null;
  if (edit) {
    world = edit.world ?? edit.worldId ?? world;
    outfitSlots(store, edit).forEach((s) => { sel[s.role] = s.itemId; });
    name = edit.name || '';
    editingId = edit.id;
  }
  if (dup) {
    world = dup.world ?? dup.worldId;
    outfitSlots(store, dup).forEach((s) => { sel[s.role] = s.itemId; });
    name = `${dup.name} (نسخة)`;
  }
  const tpl = params.templateId ? arr(defs(store).templates).find((t) => t.id === params.templateId) : null;
  if (tpl) {
    const payload = tpl.payload || {};
    world = payload.world ?? tpl.world ?? tpl.worldId ?? world;
    const tplSlots = arr(payload.slots).length ? payload.slots : arr(tpl.slots);
    tplSlots.forEach((s) => { sel[s.role] = s.itemId; });
    if (!tplSlots.length) arr(payload.itemIds || tpl.itemIds).forEach((id) => {
      const it = store.items.find((i) => i.id === id);
      if (it) sel[itemRole(store, it)] = id;
    });
    name = tpl.name?.replace(/^قالب\s*/, '') || '';
  }
  S.builder = { world, sel, locked, name, editingId, animShown: false, msg: '' };
  /* v18: المنشئ بيبدأ فاضي — الاقتراح بيتطلب بزر. استثناء: «كمّل طقم
     حوالين القطعة» طلب صريح، فبنكمّل حوالين القطعة المثبتة. */
  if (lockedItem && !Object.keys(sel).some((r) => r !== itemRole(store, lockedItem))) {
    seedFromSuggestion(store, [lockedItem.id]);
  }
}

function suggestionList(store, { lockedIds = [], excludeKeys = [], weights } = {}) {
  const settings = weights ? { ...store.settings, weights } : store.settings;
  const out = safe(() => suggestMod.suggestOutfits?.({
    items: store.items, wearLog: store.wearLog, rules: store.rules, settings,
    context: { world: S.builder?.world, lockedItemIds: lockedIds, excludeOutfitKeys: excludeKeys, today: todayStr() },
  }), null);
  const list = Array.isArray(out) ? out : arr(out?.suggestions || out?.outfits);
  return list.map(normalizeSuggestion).filter(Boolean);
}
function normalizeSuggestion(s) {
  if (!s) return null;
  const slots = arr(s.slots).length ? s.slots
    : arr(s.items).map((i) => ({ role: i.role || i.category, itemId: i.id }))
      .concat(arr(s.itemIds).map((id) => ({ role: null, itemId: id })));
  return {
    slots, itemIds: slots.map((x) => x.itemId).filter(Boolean),
    score: typeof s.score === 'number' ? s.score : (typeof s.total === 'number' ? s.total : null),
    reason: s.reason || s.reasonAr || arr(s.reasons).join('، ') || '',
    parts: s.parts || s.components || s.breakdown || null,
    missing: arr(s.missing || s.missingRoles),
    key: s.key || s.outfitKey || null,
  };
}
function seedFromSuggestion(store, lockedIds) {
  const top = suggestionList(store, { lockedIds })[0];
  if (!top) return;
  top.slots.forEach((s) => {
    const it = store.items.find((i) => i.id === s.itemId);
    if (!it) return;
    const role = s.role || itemRole(store, it);
    if (!S.builder.locked.has(role)) S.builder.sel[role] = it.id;
  });
}

function builderProblems(store) {
  const b = S.builder;
  const items = Object.entries(b.sel)
    .map(([role, id]) => ({ role, item: store.items.find((i) => i.id === id) }))
    .filter((x) => x.item);
  const problems = [];
  // تحقق المجال إن توفر
  const vc = safe(() => rulesMod.validateComposition?.(b.world, items.map((x) => x.item), 'mild', defs(store)), null);
  const vcList = Array.isArray(vc) ? vc : arr(vc?.problems || vc?.errors);
  vcList.forEach((p) => problems.push(typeof p === 'string' ? p : (p.message || p.text || p.reason || 'مشكلة في تركيبة الطقم')));
  /* v16: الاكتمال بيتقاس بالـcore (علوي+سفلي أو قطعة واحدة)، والحذاء/الجاكيت
     اختياريون. قبل كده كان المطلوب اتحاد أدوار كل قوالب العالم، فطقم
     «بلوفر + جاكيت + بنطلون» كان بيتحسب ناقص كوتشي. */
  const roleSel = Object.keys(b.sel).filter((r) => b.sel[r]);
  const structures = rulesMod.structuresFor(b.world, 'mild', defs(store));
  const coreOf = (s) => (Array.isArray(s.core) && s.core.length ? s.core : s.required);
  const fits = structures.some((s) => coreOf(s).every((r) => roleSel.includes(r)));
  if (!fits && roleSel.length) {
    let best = null;
    for (const s of structures) {
      const missing = coreOf(s).filter((r) => !roleSel.includes(r));
      if (!best || missing.length < best.missing.length) best = { missing };
    }
    if (best?.missing.length && !problems.some((p) => p.startsWith('ناقص'))) {
      problems.push(`ناقص ${best.missing.map((r) => roleLabel(store, r)).join('، ')}`);
    }
  }
  items.forEach(({ item }) => {
    if (!allowedIn(item, b.world)) problems.push(`«${item.name}» مش مسموح لها تدخل عالم ${wLabel(store, b.world)}`);
    else if (!isAvailable(store, item)) problems.push(`«${item.name}» ${defName(store, 'statuses', itemStatus(item)) || STATUS_AR[itemStatus(item)] || 'غير متاحة'} دلوقتي`);
  });
  return [...new Set(problems)];
}
function structureFits(store, world, roleSel) {
  const coreOf = (s) => (Array.isArray(s.core) && s.core.length ? s.core : s.required);
  return rulesMod.structuresFor(world, 'mild', defs(store)).some((s) =>
    coreOf(s).every((r) => roleSel.includes(r)));
}
function isComplete(store) {
  const b = S.builder;
  const roleSel = Object.keys(b.sel).filter((r) => b.sel[r]);
  return roleSel.length > 0 && structureFits(store, b.world, roleSel);
}

function renderBuilder(root, store, nav) {
  const b = S.builder;
  const worlds = worldsOf(store);
  const roles = rolesForWorld(store, b.world);
  const problems = builderProblems(store);
  const complete = isComplete(store) && !problems.length;
  const showAnim = complete && !b.animShown;
  if (showAnim) b.animShown = true;
  const lockedIds = [...b.locked].map((r) => b.sel[r]).filter(Boolean);
  const sugg = suggestionList(store, { lockedIds });
  const currentIds = Object.values(b.sel).filter(Boolean);
  const match = sugg.find((s) => keyOf(s.itemIds) === keyOf(currentIds)) || null;
  const score = match ? match.score : null;
  const suggestedName = b.name || suggestName(store);
  // Compact preview of the current selection, in task order, so the whole
  // outfit is visible before scrolling the slot rows.
  const preview = roles.map((role) => {
    const item = store.items.find((i) => i.id === b.sel[role]);
    return `<span class="ticket-piece${item ? '' : ' preview-empty'}">
      ${item ? tile(item) : '<span class="piece-tray preview-placeholder" aria-hidden="true"></span>'}
      <span class="piece-role">${esc(roleLabel(store, role))}</span>
      <span class="small piece-name">${item ? esc(item.name) : 'لسه فاضي'}</span>
    </span>`;
  }).join('');
  /* v16: مانيكان المنشئ — الطقم كامل على شخصية واحدة بترتيب الطبقات، قبل
     ما تحفظ. ده اللي بيوريك الجاكيت المفتوح فوق البلوفر والبنطلون تحته. */
  const previewParts = roles
    .map((role) => ({ role, item: store.items.find((i) => i.id === b.sel[role]) }))
    .filter((p) => p.item);
  const opt = optionalRoles(store, b.world).filter((r) => roles.includes(r));

  root.innerHTML = `
    <section >
    <button type="button" class="btn btn-tertiary btn-ghost" data-act="back">${safe(() => icon('caret-right'), '')} رجوع للأطقم</button>
    <h1 class="display-title">${b.editingId ? 'عدّل الطقم' : 'ركّب طقمك'}</h1>
    <p class="muted">اختار قطعة من كل صف تحت — أو دوس «اقترح طقم» وتسيب البرنامج يختار.</p>
    <div class="segmented" role="group" aria-label="اختيار العالم">
      ${worlds.map((w) => `<button type="button" class="segmented-option" data-bworld="${esc(w.id)}" aria-pressed="${b.world === w.id}">${esc(wLabel(store, w.id) || w.name)}</button>`).join('')}
    </div>
    ${store.items.length ? `<div class="card ticket" aria-label="معاينة الطقم الحالي">
      <div class="outfit-stage">
        <div class="outfit-stage-figure">${mannequinHtml(previewParts, { size: 'lg', label: `معاينة ${b.world ? wLabel(store, b.world) : ''} على مانيكان` })}</div>
        <div class="outfit-stage-body">
          ${opt.length ? `<p class="muted small">اختياري: ${opt.map((r) => esc(roleLabel(store, r))).join('، ')} — سيبها فاضية لو مش هتلبسها.</p>` : ''}
          ${problems.length ? `<p class="hint">لسه ${problems.length} ${problems.length === 1 ? 'ملاحظة' : 'ملاحظات'} قبل الحفظ.</p>` : '<p class="muted small">الطقم كامل وجاهز للحفظ.</p>'}
        </div>
      </div>
      <div class="ticket-pieces wrap" style="--piece-count:${Math.min(Math.max(roles.length, 1), 7)}">${preview}</div>
    </div>` : ''}
    ${showAnim ? `<div class="anim-wrap" aria-hidden="true">${safe(() => anim('ANIM-09'), '')}</div>
      <p class="muted" role="status">الطقم اكتمل، كل الأدوار موجودة.</p>` : ''}
    ${b.msg ? `<p class="error-text" role="alert">${esc(b.msg)}</p>` : ''}
    ${!store.items.length ? `<div class="empty-state"><div class="anim-wrap">${safe(() => anim('ANIM-09'), '')}</div>
      <p class="section-title">لسه ما فيش قطع تركّب منها</p>
      <button type="button" class="btn btn-primary" data-act="add">ضيف قطعة</button></div>` : ''}
    ${roles.map((role) => roleRow(store, role)).join('')}
    <section class="card" aria-live="polite">
      <div class="section-head row">
        <h2 class="section-title grow">تقييم الطقم</h2>
        <strong class="num score-value">${score == null ? '—' : Math.round(score)}</strong>
      </div>
      ${match?.reason ? `<p>${esc(match.reason)}</p>` : '<p class="muted">تركيبتك اليدوية دي مش من اقتراحات المحرك الحالية، فما فيش درجة صادقة لها. دوس «ولّد حول المقفل» عشان تشوف أقرب اقتراح بدرجته وسببه.</p>'}
      ${match?.parts ? `<div>${partsHtml(match.parts)}</div>` : ''}
      ${problems.length ? `<div class="section-head"><h3 class="field-label">حاجات ناقصة أو متعارضة</h3></div>
        <ul class="problem-list">${problems.map((p) => `<li class="error-text">${esc(p)}</li>`).join('')}</ul>
        <p class="hint">تقدر تحفظ الطقم ناقص وهيتوسم إنه ناقص لحد ما تكمّله.</p>`
        : '<p class="muted">التركيبة سليمة وكل الأدوار المطلوبة موجودة.</p>'}
    </section>
    <div class="field field">
      <label class="field-label" for="outfit-name">اسم الطقم</label>
      <input class="input" id="outfit-name" value="${esc(suggestedName)}" maxlength="60">
    </div>
    <div class="row-actions">
      <button type="button" class="btn btn-secondary btn-outline" data-act="wear">لبسته النهاردة</button>
      <button type="button" class="btn btn-primary btn-outline" data-act="suggest">${safe(() => icon('shuffle'), '')} اقترح طقم</button>
      <button type="button" class="btn btn-secondary btn-outline" data-act="shuffle">${safe(() => icon('shuffle'), '')} ولّد حول المثبّت</button>
      <button type="button" class="btn btn-tertiary btn-ghost" data-act="template">احفظه كقالب</button>
    </div>
    <div class="action-bar">
      <div class="action-bar-row row">
        <button type="button" class="btn btn-primary grow" data-act="save" ${Object.values(b.sel).filter(Boolean).length ? '' : 'disabled'}>احفظ الطقم</button>
      </div>
    </div>
    </section>`;
  store.fillPhotos?.(root);
  wireBuilder(root, store, nav, roles);
}

function partsHtml(parts) {
  const labels = { neglect: 'إنقاذ المنسي', antiRepeat: 'منع التكرار', repeat: 'منع التكرار', color: 'تناسق الألوان', colors: 'تناسق الألوان', context: 'ملاءمة السياق', preferences: 'تفضيلاتي' };
  const entries = Array.isArray(parts) ? parts.map((p) => [p.key || p.name, p.value ?? p.score]) : Object.entries(parts);
  return entries.filter(([, v]) => typeof v === 'number')
    .map(([k, v]) => `<div class="list-row">
      <span class="grow">${esc(labels[k] || k)}</span><strong class="num">${Math.round(v)}</strong></div>`).join('');
}
function suggestName(store) {
  const b = S.builder;
  const main = ['top', 'one', 'outer'].map((r) => store.items.find((i) => i.id === b.sel[r])).find(Boolean);
  return main ? `طقم ${main.name}` : `طقم ${wLabel(store, b.world)}`;
}

function roleRow(store, role) {
  const b = S.builder;
  const cands = candidates(store, b.world, role);
  const locked = b.locked.has(role);
  const required = isRequiredRole(store, b.world, role);
  const head = (controls = '') => `
    <div class="builder-row-head">
      <h2 class="section-title grow">${esc(roleLabel(store, role))}</h2>
      <span class="badge${required ? ' badge-accent' : ''}">${required ? 'مطلوب' : 'اختياري'}</span>
      ${!required && b.sel[role] ? `<button type="button" class="btn btn-tertiary btn-ghost" data-clear="${esc(role)}">${safe(() => icon('x'), '')} من غيرها</button>` : ''}
      ${controls}
    </div>`;
  if (!cands.length) {
    return `<section class="card builder-row" aria-label="${esc(roleLabel(store, role))}">
      ${head()}
      <p class="muted">ما فيش قطع ${esc(roleLabel(store, role))} نظيفة في عالم ${esc(wLabel(store, b.world))} دلوقتي، والدور ده هيبقى ناقص في الطقم.</p>
    </section>`;
  }
  return `<section class="card builder-row" aria-label="${esc(roleLabel(store, role))}">
    ${head(`<span class="builder-nav">
        <button type="button" class="btn btn-secondary btn-outline icon-btn" data-step="-1" data-role="${esc(role)}" aria-label="القطعة السابقة في ${esc(roleLabel(store, role))}">${safe(() => icon('caret-right'), 'السابق')}</button>
        <button type="button" class="btn btn-secondary btn-outline icon-btn" data-step="1" data-role="${esc(role)}" aria-label="القطعة التالية في ${esc(roleLabel(store, role))}">${safe(() => icon('caret-left'), 'التالي')}</button>
        <button type="button" class="btn ${locked ? 'btn-primary is-locked' : 'btn-secondary btn-outline'}" data-lock="${esc(role)}" aria-pressed="${locked}">
          ${safe(() => icon(locked ? 'lock-simple' : 'lock-simple-open'), '')} ${locked ? 'مقفل' : 'اقفل'}</button>
      </span>`)}
    <div class="piece-row strip-fade" data-row="${esc(role)}" tabindex="0" aria-label="قطع ${esc(roleLabel(store, role))}، مرّر أو اختار">
      ${cands.map((i) => {
        const selected = b.sel[role] === i.id;
        return `<button type="button" class="piece" data-pick="${esc(i.id)}" data-role="${esc(role)}" aria-pressed="${selected}"
          aria-label="${esc(i.name)}${selected ? '، مختارة' : ''}">
          ${selected ? `<span class="choice-check" aria-hidden="true">${safe(() => icon('check'), '')}</span>` : ''}
          ${tile(i)}
          <span class="small piece-name">${esc(i.name)}</span>
          ${badge(store, i)}
        </button>`;
      }).join('')}
    </div>
  </section>`;
}

function wireBuilder(root, store, nav, roles) {
  const b = S.builder;
  const rerender = () => renderBuilder(root, store, nav);
  root.querySelector('[data-act="back"]').addEventListener('click', () => { S.view = 'list'; renderList(root, store, nav); });
  root.querySelector('[data-act="add"]')?.addEventListener('click', () => nav.go('wardrobe'));
  root.querySelectorAll('[data-bworld]').forEach((btn) => btn.addEventListener('click', () => {
    if (btn.dataset.bworld === b.world) return;
    const keep = {};
    Object.entries(b.sel).forEach(([role, id]) => {
      const it = store.items.find((i) => i.id === id);
      if (it && allowedIn(it, btn.dataset.bworld)) keep[role] = id;
    });
    b.world = btn.dataset.bworld; b.sel = keep; b.animShown = false; b.msg = '';
    rolesForWorld(store, b.world).forEach((role) => {
      if (!b.sel[role] && requiredRoles(store, b.world).includes(role)) {
        const c = candidates(store, b.world, role).find((i) => isAvailable(store, i));
        if (c) b.sel[role] = c.id;
      }
    });
    rerender();
  }));
  root.querySelectorAll('[data-pick]').forEach((btn) => btn.addEventListener('click', () => {
    const role = btn.dataset.role;
    // v16: لمسة تانية على القطعة المختارة بتحلّيها — «مش شرط اختار كل حاجة».
    if (b.sel[role] === btn.dataset.pick) delete b.sel[role];
    else b.sel[role] = btn.dataset.pick;
    b.msg = ''; rerender();
  }));
  root.querySelectorAll('[data-clear]').forEach((btn) => btn.addEventListener('click', () => {
    delete b.sel[btn.dataset.clear]; b.msg = ''; rerender();
  }));
  root.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
    const role = btn.dataset.role;
    const cands = candidates(store, b.world, role);
    if (!cands.length) return;
    const idx = Math.max(0, cands.findIndex((i) => i.id === b.sel[role]));
    const next = cands[(idx + Number(btn.dataset.step) + cands.length) % cands.length];
    b.sel[role] = next.id; b.msg = ''; rerender();
  }));
  root.querySelectorAll('[data-lock]').forEach((btn) => btn.addEventListener('click', () => {
    const role = btn.dataset.lock;
    if (!b.sel[role]) { b.msg = `اختار قطعة ${roleLabel(store, role)} الأول وبعدين اقفلها`; rerender(); return; }
    b.locked.has(role) ? b.locked.delete(role) : b.locked.add(role);
    rerender();
  }));
  // التمرير الأفقي يختار القطعة الأقرب للمنتصف (والأزرار بديل كامل)
  roles.forEach((role) => {
    const row = root.querySelector(`[data-row="${globalThis.CSS?.escape ? CSS.escape(role) : role}"]`);
    if (!row) return;
    const selected = row.querySelector('[aria-pressed="true"]');
    if (selected) row.scrollLeft = selected.offsetLeft - row.clientWidth / 2 + selected.clientWidth / 2;
    const onScroll = (debounce || ((fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }))(() => {
      const center = row.scrollLeft + row.clientWidth / 2;
      let best = null; let bestDist = Infinity;
      row.querySelectorAll('[data-pick]').forEach((el) => {
        const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - center);
        if (d < bestDist) { bestDist = d; best = el; }
      });
      if (best && b.sel[role] !== best.dataset.pick) { b.sel[role] = best.dataset.pick; b.msg = ''; rerender(); }
    }, 180);
    row.addEventListener('scroll', onScroll, { passive: true });
  });

  const nameInput = root.querySelector('#outfit-name');
  nameInput?.addEventListener('input', () => { b.name = nameInput.value; });

  root.querySelector('[data-act="shuffle"]').addEventListener('click', () => {
    const lockedIds = [...b.locked].map((r) => b.sel[r]).filter(Boolean);
    const currentKey = keyOf(Object.values(b.sel).filter(Boolean));
    const list = suggestionList(store, { lockedIds, excludeKeys: [currentKey] });
    const next = list.find((s) => keyOf(s.itemIds) !== currentKey) || list[0];
    if (!next) { b.msg = 'ما فيش تركيبة تانية حوالين المقفل دلوقتي، جرّب تفك قفل أو تضيف قطع'; rerender(); return; }
    next.slots.forEach((s) => {
      const it = store.items.find((i) => i.id === s.itemId);
      if (!it) return;
      const role = s.role || itemRole(store, it);
      if (!b.locked.has(role)) b.sel[role] = it.id;
    });
    b.animShown = false; b.msg = '';
    rerender();
  });

  root.querySelector('[data-act="save"]').addEventListener('click', async () => {
    const ids = Object.values(b.sel).filter(Boolean);
    if (!ids.length) { b.msg = 'اختار قطعة واحدة على الأقل قبل الحفظ'; rerender(); return; }
    const editing = b.editingId ? store.outfits.find((o) => o.id === b.editingId) : null;
    if (editing) {
      /* تعديل في نفس الطقم: بنكتب فوقه (نفس الـid والـcreatedAt). */
      const updated = {
        ...editing,
        name: (b.name || editing.name || suggestName(store)).trim(),
        world: b.world,
        slots: Object.entries(b.sel).filter(([, id]) => id).map(([role, itemId]) => ({ role, itemId })),
        itemIds: ids, incomplete: !isComplete(store), updatedAt: Date.now(),
      };
      try {
        const saved = await repo.saveOutfit(updated);
        store.outfits = arr(store.outfits).map((o) => (o.id === editing.id ? (saved || updated) : o));
        store.toast(`اتعدّل «${updated.name}»`);
        S.view = 'detail'; S.detailId = editing.id;
        await store.refresh?.(); renderDetail(root, store, nav);
      } catch { b.msg = 'ما اتحفظش التعديل، جرّب تاني'; rerender(); }
      return;
    }
    const existing = store.outfits.find((o) => keyOf(outfitItemIds(o)) === keyOf(ids));
    if (existing) {
      store.toast(`التركيبة دي محفوظة أصلًا باسم «${existing.name}»، فتحتهولك بدل ما نكرره`);
      S.view = 'detail'; S.detailId = existing.id; renderDetail(root, store, nav);
      return;
    }
    const outfit = {
      id: uid(), name: (b.name || suggestName(store)).trim() || suggestName(store),
      world: b.world, season: 'all',
      slots: Object.entries(b.sel).filter(([, id]) => id).map(([role, itemId]) => ({ role, itemId })),
      itemIds: ids, incomplete: !isComplete(store), createdAt: Date.now(), updatedAt: Date.now(),
    };
    try {
      const saved = await repo.saveOutfit?.(outfit);
      store.outfits = [...arr(store.outfits), saved && typeof saved === 'object' ? saved : outfit];
      store.toast(outfit.incomplete ? `اتحفظ «${outfit.name}» وهو ناقص، كمّله وقت ما تحب` : `اتحفظ طقم «${outfit.name}»`);
      S.view = 'list';
      await store.refresh?.(); renderList(root, store, nav);
    } catch { b.msg = 'ما اتحفظش الطقم، جرّب تاني'; rerender(); }
  });

  /* v18: زرار «اقترح طقم» — بديل التعبئة التلقائية اللي كانت بتتخبى. */
  root.querySelector('[data-act="suggest"]')?.addEventListener('click', () => {
    if (Object.values(b.sel).filter(Boolean).length
      && !window.confirm('هيختار طقم جديد بدل اللي اختارته — نكمل؟')) return;
    b.sel = {}; b.locked.clear(); b.animShown = false; b.msg = '';
    seedFromSuggestion(store, []);
    if (!b.name) b.name = suggestName(store);
    rerender();
  });

  root.querySelector('[data-act="wear"]').addEventListener('click', async () => {
    const ids = Object.values(b.sel).filter(Boolean);
    if (!ids.length) { b.msg = 'اختار قطعة واحدة على الأقل قبل تسجيل اللبس'; rerender(); return; }
    const saved = store.outfits.find((o) => keyOf(outfitItemIds(o)) === keyOf(ids));
    await wearOutfit(root, store, nav, saved || { id: null, name: b.name || suggestName(store), world: b.world, itemIds: ids, slots: [] });
  });

  root.querySelector('[data-act="template"]').addEventListener('click', async () => {
    const slots = Object.entries(b.sel).filter(([, id]) => id).map(([role, itemId]) => ({ role, itemId }));
    if (!slots.length) { b.msg = 'اختار قطعة واحدة على الأقل قبل حفظ القالب'; rerender(); return; }
    await saveAsTemplate(store, b.name || suggestName(store), b.world, slots);
  });
}
