// SCR-15 الإحصائيات وSCR-16 تقويم اللبس — FLOW-05 تسجيل بأثر رجعي، FLOW-08 إنقاذ منسية.
// كل رقم من سجل اللبس وحده، ولا رسم زخرفي على الأرقام؛ ANIM-10 فقط لو الدولاب فارغ أصلًا.
import * as common from './common.js';
import * as animMod from './anim.js';
import * as repo from '../data/repo.js';

const esc = common.esc || ((v) => String(v ?? '').replace(/[&<>\"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const itemTile = common.itemTile || (() => '');
const statusBadge = common.statusBadge || (() => '');
const anim = animMod.anim || (() => '');

const arr = (v) => (Array.isArray(v) ? v : []);
const safe = (fn, fb) => { try { const v = fn(); return v == null || v === '' ? fb : v; } catch { return fb; } };
const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
const wid = (i) => i.world ?? i.worldId;
const cid = (i) => i.category ?? i.categoryId;
const sid = (i) => i.status ?? i.statusId ?? 'clean';
const STATUS_AR = { clean: 'نظيفة', needs_wash: 'يحتاج غسيل', washing: 'في الغسيل', repair: 'في الإصلاح', lent: 'مُعارة', stored: 'مخزنة', archived: 'مؤرشفة' };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const S = { monthOffset: 0, selectedDay: null, retroOutfitId: '' };

function defs(store) { return store.settings?.definitions || {}; }
function defName(store, section, id) {
  const e = arr(defs(store)[section]).find((x) => x.id === id);
  return e?.name || e?.labelAr || null;
}
function wLabel(store, w) {
  return defName(store, 'worlds', w) || safe(() => common.worldLabel?.(w), null)
    || { outing: 'خروج', out: 'خروج', home: 'بيت', inner: 'داخلي', under: 'داخلي', sport: 'ترنجات ورياضي' }[w] || w || '—';
}
function cLabel(store, c) {
  return defName(store, 'categories', c) || safe(() => common.categoryLabel?.(c), null)
    || { top: 'علوي', bottom: 'سفلي', one: 'قطعة واحدة', outer: 'طبقة خارجية', shoes: 'حذاء', inner: 'داخلي', accessory: 'إكسسوار' }[c] || c || '—';
}
function neglectDaysFor(store, world) {
  const fromSettings = store.settings?.neglectDays?.[world];
  const fromDef = arr(defs(store).worlds).find((w) => w.id === world)?.neglectDays;
  return Number(fromSettings ?? fromDef) || { outing: 21, out: 21, home: 14, inner: 10, under: 10, sport: 14 }[world] || 21;
}
function dayDiff(a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 864e5); }
function fmtDate(ds) {
  if (!ds) return '—';
  const [y, m, d] = ds.split('-').map(Number);
  return `${d} ${MONTHS[m - 1] || ''} ${y}`;
}
function tile(item) {
  // Art only: itemTile() is a <button>; nesting it inside another button
  // makes the browser split them and collapses the strip (overhaul P0).
  const hex = /^#[0-9a-f]{6}$/i.test(item.colorHex || '') ? item.colorHex : '#8a8f98';
  if (item.photoId) return `<img class="piece" data-photo="${esc(item.photoId)}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px;background:${hex}">`;
  return `<span class="piece-art">${common.garmentArt(item)}</span>`;
}
function badge(store, item) {
  const html = safe(() => statusBadge(item), null);
  if (typeof html === 'string' && html) return html;
  const st = sid(item);
  return st === 'clean' ? '' : `<span class="badge">${esc(defName(store, 'statuses', st) || STATUS_AR[st] || st)}</span>`;
}

function itemStats(store) {
  const today = store.today;
  return store.items.map((item) => {
    const dates = arr(store.wearLog).filter((w) => arr(w.itemIds).includes(item.id)).map((w) => w.date).sort();
    const last = dates[dates.length - 1] || null;
    const addedDays = item.createdAt ? Math.max(0, Math.floor((Date.parse(today) - item.createdAt) / 864e5)) : null;
    const daysSince = last ? dayDiff(today, last) : addedDays;
    const threshold = neglectDaysFor(store, wid(item));
    const never = dates.length === 0;
    const neglected = sid(item) !== 'archived' && daysSince != null
      && (never ? daysSince >= 7 : daysSince >= threshold);
    return {
      item, count: dates.length, last, daysSince, never, threshold, neglected,
      ratio: daysSince != null && threshold ? daysSince / threshold : 0,
      costPerWear: item.price != null && dates.length ? item.price / dates.length : null,
      worn30: dates.some((d) => dayDiff(today, d) < 30 && dayDiff(today, d) >= 0),
    };
  });
}

export function render(root, store, nav, params = {}) {
  if (params.day) S.selectedDay = params.day;
  draw(root, store, nav);
}

function draw(root, store, nav) {
  if (!store.items.length) {
    root.innerHTML = `
      <h1 class="display-title">الإحصائيات</h1>
      <div class="empty-state">
        <div class="anim-wrap">${safe(() => anim('ANIM-10'), '')}</div>
        <p class="section-title">لسه ما فيش قطع هنا</p>
        <p class="muted">ضيف أول قطعة، وأول تسجيل لبس هيبدأ الإحصائيات.</p>
        <button class="btn btn-primary" data-act="add" style="min-height:48px">صوّر أول قطعة</button>
      </div>`;
    root.querySelector('[data-act="add"]').addEventListener('click', () => nav.go('add', { mode: 'camera' }));
    return;
  }

  const stats = itemStats(store);
  const active = stats.filter((s) => sid(s.item) !== 'archived');
  const never = active.filter((s) => s.never);
  const neglected = active.filter((s) => s.neglected)
    .sort((a, b) => b.ratio - a.ratio || (b.daysSince || 0) - (a.daysSince || 0));
  const worn30 = active.filter((s) => s.worn30).length;
  const rate30 = active.length ? Math.round((worn30 / active.length) * 100) : null;
  const longestGap = active.reduce((m, s) => Math.max(m, s.daysSince || 0), 0);
  const most = [...active].sort((a, b) => b.count - a.count).slice(0, 5);
  const least = [...active].filter((s) => s.count > 0).sort((a, b) => a.count - b.count || (b.daysSince || 0) - (a.daysSince || 0)).slice(0, 5);
  const cpw = active.filter((s) => s.costPerWear != null).sort((a, b) => a.costPerWear - b.costPerWear).slice(0, 5);
  const streak = wearStreak(store);
  const possible = possibleOutfits(store);

  root.innerHTML = `
    <h1 class="display-title">الإحصائيات</h1>
    ${!store.wearLog.length ? `<section class="card label-card">
      <p class="section-title">لسه ما سجلتش لبس، أول تسجيل هيبدأ الإحصائيات</p>
      <button class="btn btn-primary" data-act="today" style="min-height:48px">روح لليوم</button>
    </section>` : ''}
    <div class="stat-grid">
      ${statCard(rate30 == null ? '—' : `${rate30}%`, 'اتلبست في آخر 30 يوم', `${worn30} من ${active.length} قطعة نشطة ظهرت في سجل آخر 30 يوم`)}
      ${statCard(String(never.length), 'لم تُلبس أبدًا', 'قطع نشطة ما ظهرتش في أي سجل لبس لحد دلوقتي')}
      ${statCard(active.length ? `${longestGap} يوم` : '—', 'أطول فجوة', 'أكبر عدد أيام من آخر لبس، أو من يوم الإضافة لو لم تُلبس أبدًا')}
      ${statCard(String(store.wearLog.length), 'تسجيل لبس', 'كل سجلات اللبس المحفوظة، وهي مصدر كل الأرقام هنا')}
      ${statCard(streak ? `${streak} ${streak === 1 ? 'يوم' : 'أيام'}` : '—', 'سلسلة التسجيل', 'أيام متتالية سجلت فيها لبس لحد النهاردة أو امبارح')}
      ${statCard(possible == null ? '—' : String(possible), 'أطقم ممكنة تقريبًا', 'تقدير بضرب خيارات الأدوار النظيفة في كل عالم، مش عدّ لكل تركيبة لونية')}
    </div>

    <h2 class="section-title">منسيات تستاهل فرصة (${neglected.length})</h2>
    ${neglected.length ? neglectedByWorld(store, neglected) : '<p class="muted">ما فيش قطع عدّت فترة إهمال عالمها، التدوير ماشي كويس.</p>'}

    ${never.length ? `<h2 class="section-title">لم تُلبس أبدًا (${never.length})</h2>
      ${never.slice(0, 10).map((s) => itemRow(store, s, s.daysSince != null ? `عندك من ${s.daysSince} يوم` : 'جديدة')).join('')}` : ''}

    <h2 class="section-title">الأكثر لبسًا</h2>
    ${most.some((s) => s.count) ? most.filter((s) => s.count).map((s) => itemRow(store, s, `اتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'} · آخر مرة ${fmtDate(s.last)}`)).join('') : '<p class="muted">لسه ما فيش لبس مسجل.</p>'}
    ${least.length ? `<h2 class="section-title">الأقل لبسًا</h2>
      ${least.map((s) => itemRow(store, s, `اتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'} · من ${s.daysSince} يوم`)).join('')}` : ''}

    <h2 class="section-title">أحسن تكلفة لبسة</h2>
    ${cpw.length ? cpw.map((s) => itemRow(store, s, `${s.costPerWear.toFixed(0)} جنيه للبسة · سعرها ${s.item.price} واتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'}`)).join('')
      : '<p class="muted">ضيف سعر قطعة وسجل لبسها، وهنا هتشوف تكلفة اللبسة الواحدة. من غير سعر أو لبس الرقم شرطة مش صفر.</p>'}

    ${repeatWarnings(store)}
    ${distribution(store, active, 'category', 'توزيع الفئات', (s) => cLabel(store, cid(s.item)))}
    ${distribution(store, active, 'world', 'توزيع العوالم', (s) => wLabel(store, wid(s.item)))}
    ${distribution(store, active, 'color', 'توزيع الألوان', (s) => s.item.colorName || defName(store, 'colors', s.item.colorId) || 'بلا اسم لون')}
    ${calendarHtml(store)}
  `;
  store.fillPhotos?.(root);
  wire(root, store, nav);
}

function statCard(value, label, definition) {
  return `<button class="stat-card" data-def="${esc(definition)}" aria-label="${esc(label)}: ${esc(value)}. ${esc(definition)}"
    style="min-height:48px;text-align:start;color:inherit;cursor:pointer">
    <strong class="num" style="display:block;font-size:1.5rem">${esc(value)}</strong>
    <span>${esc(label)}</span>
    <span class="muted small" style="display:block">${esc(definition)}</span>
  </button>`;
}

function itemRow(store, s, sub, action = '') {
  return `<div class="list-row row" style="align-items:center;gap:12px;min-height:48px">
    <button class="row grow" style="min-width:0" data-open="${esc(s.item.id)}" style="align-items:center;gap:12px;min-height:48px;background:none;border:0;color:inherit;cursor:pointer;text-align:start"
      aria-label="افتح ${esc(s.item.name)}">
      <span style="flex:0 0 48px">${tile(s.item)}</span>
      <span class="grow"><strong>${esc(s.item.name)}</strong><br>
      <span class="muted small">${esc(wLabel(store, wid(s.item)))} · ${esc(sub)}</span></span>
      ${badge(store, s.item)}
    </button>
    ${action}
  </div>`;
}

function neglectedByWorld(store, neglected) {
  const worlds = [...new Set(neglected.map((s) => wid(s.item)))];
  return worlds.map((w) => `
    <h3 class="section-title">${esc(wLabel(store, w))} · فترة الإهمال ${neglectDaysFor(store, w)} يوم</h3>
    ${neglected.filter((s) => wid(s.item) === w).map((s) => {
      const st = sid(s.item);
      const sub = s.never
        ? `لم تُلبس أبدًا · عندك من ${s.daysSince} يوم`
        : `ما اتلبستش من ${s.daysSince} يوم · آخر مرة ${fmtDate(s.last)}`;
      const action = st === 'clean'
        ? `<button class="btn btn-primary" data-build="${esc(s.item.id)}" style="min-height:48px;flex:0 0 auto">ابنِ حولها</button>`
        : st === 'stored'
          ? `<button class="btn btn-outline" data-restore="${esc(s.item.id)}" style="min-height:48px;flex:0 0 auto">رجّعها من التخزين</button>`
          : `<button class="btn btn-outline" data-fix="${esc(s.item.id)}" style="min-height:48px;flex:0 0 auto">عالج حالتها</button>`;
      return itemRow(store, s, sub + (s.ratio >= 2 ? ' · منسية من زمان' : ''), action);
    }).join('')}`).join('');
}

function wearStreak(store) {
  const days = new Set(arr(store.wearLog).map((w) => w.date));
  let cursor = store.today;
  if (!days.has(cursor)) {
    const d = new Date(`${cursor}T12:00:00`); d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
    if (!days.has(cursor)) return 0;
  }
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    const d = new Date(`${cursor}T12:00:00`); d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return n;
}

function possibleOutfits(store) {
  const worlds = [...new Set(store.items.map(wid).filter(Boolean))];
  let total = 0; let any = false;
  worlds.forEach((w) => {
    const clean = store.items.filter((i) => sid(i) === 'clean'
      && (arr(i.allowedWorlds).length ? i.allowedWorlds : [wid(i)]).includes(w));
    const byRole = {};
    clean.forEach((i) => { const r = i.role || cid(i); byRole[r] = (byRole[r] || 0) + 1; });
    const cap = (n) => Math.min(n || 0, 20);
    const combos = cap(byRole.top) * cap(byRole.bottom) * Math.max(1, cap(byRole.shoes))
      + cap(byRole.one) * Math.max(1, cap(byRole.shoes))
      + cap(byRole.inner_top) * cap(byRole.inner_bottom);
    if (combos > 0) { any = true; total += combos; }
  });
  return any ? total : null;
}

function repeatWarnings(store) {
  const today = store.today;
  const recent = arr(store.wearLog).filter((w) => dayDiff(today, w.date) >= 0 && dayDiff(today, w.date) < 14);
  const byKey = new Map();
  recent.forEach((w) => {
    const key = [...arr(w.itemIds)].sort().join('|');
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(w);
  });
  const repeated = [...byKey.values()].filter((rows) => rows.length >= 2)
    .sort((a, b) => b.length - a.length).slice(0, 5);
  if (!repeated.length) return '';
  return `<h2 class="section-title">تنبيه تكرار أطقم</h2>
    ${repeated.map((rows) => {
      const names = arr(rows[0].itemIds).map((id) => store.items.find((i) => i.id === id)?.name).filter(Boolean);
      const outfit = store.outfits.find((o) => o.id === rows[0].outfitId);
      return `<div class="card label-card">
        <strong>${esc(outfit?.name || names.join(' + ') || 'طقم متكرر')}</strong>
        <p class="muted">اتلبس ${rows.length} مرات في آخر 14 يوم: ${rows.map((r) => fmtDate(r.date)).join('، ')}. جرّب تبدّل قطعة منه المرة الجاية.</p>
      </div>`;
    }).join('')}`;
}

function distribution(store, active, _kind, title, labelOf) {
  if (!active.length) return '';
  const counts = new Map();
  active.forEach((s) => { const l = labelOf(s); counts.set(l, (counts.get(l) || 0) + 1); });
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = rows[0][1];
  return `<h2 class="section-title">${esc(title)}</h2>
    <div style="display:grid;gap:12px">
    ${rows.map(([label, n]) => `<div>
      <div class="row" style="justify-content:space-between;min-height:48px;align-items:center">
        <span>${esc(label)}</span><strong class="num">${n} قطعة · ${Math.round((n / active.length) * 100)}%</strong>
      </div>
      <div aria-hidden="true" style="height:8px;border-radius:99px;background:var(--border,#e3e6ea);overflow:hidden">
        <div style="height:100%;width:${Math.round((n / max) * 100)}%;background:var(--primary,#0a6b5e);border-radius:99px"></div>
      </div>
    </div>`).join('')}
    </div>`;
}

/* ---------------- SCR-16 تقويم اللبس ---------------- */
function calendarHtml(store) {
  const base = new Date(`${store.today}T12:00:00`);
  base.setDate(1);
  base.setMonth(base.getMonth() + S.monthOffset);
  const year = base.getFullYear(); const month = base.getMonth();
  const firstDow = (new Date(year, month, 1).getDay() + 1) % 7; // السبت أول الأسبوع
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const byDate = new Map();
  arr(store.wearLog).forEach((w) => {
    if (!byDate.has(w.date)) byDate.set(w.date, []);
    byDate.get(w.date).push(w);
  });
  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push('<span aria-hidden="true"></span>');
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const rows = byDate.get(ds) || [];
    const isToday = ds === store.today;
    const selected = ds === S.selectedDay;
    cells.push(`<button class="cal-day" data-day="${ds}" aria-pressed="${selected}"
      aria-label="${d} ${MONTHS[month]}${rows.length ? `، ${rows.length} تسجيل لبس` : '، بلا تسجيل'}${isToday ? '، النهاردة' : ''}"
      style="min-height:48px;min-width:48px;color:inherit;cursor:pointer;border-radius:12px;
      border:${selected ? '3px solid var(--primary,#0a6b5e)' : '1px solid var(--border,#e3e6ea)'};
      background:${isToday ? 'var(--surface-muted,rgba(10,107,94,.08))' : 'transparent'}">
      <span class="num" style="display:block;font-weight:${isToday ? '700' : '400'}">${d}</span>
      ${rows.length ? `<span class="small" aria-hidden="true">${'●'.repeat(Math.min(rows.length, 3))}</span>` : ''}
    </button>`);
  }
  return `<h2 class="section-title">تقويم اللبس</h2>
    <div class="row" style="justify-content:space-between;align-items:center">
      <button class="btn btn-outline" data-cal="-1" aria-label="الشهر اللي فات" style="min-width:48px;min-height:48px">${safe(() => icon('caret-right'), 'السابق')}</button>
      <strong>${MONTHS[month]} ${year}</strong>
      <button class="btn btn-outline" data-cal="1" aria-label="الشهر اللي جاي" style="min-width:48px;min-height:48px" ${S.monthOffset >= 0 ? 'disabled' : ''}>${safe(() => icon('caret-left'), 'التالي')}</button>
    </div>
    <div class="calendar-grid" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-top:8px">
      ${WEEKDAYS.map((d) => `<span class="muted small" style="text-align:center">${d.slice(0, 3)}</span>`).join('')}
      ${cells.join('')}
    </div>
    ${S.selectedDay ? dayDetail(store, S.selectedDay) : '<p class="muted">المس أي يوم عشان تشوف سجلاته أو تسجل لبس بأثر رجعي.</p>'}`;
}

function dayDetail(store, ds) {
  const rows = arr(store.wearLog).filter((w) => w.date === ds);
  return `<section class="card label-card" aria-live="polite">
    <h3 class="section-title">${esc(fmtDate(ds))}${ds === store.today ? ' · النهاردة' : ''}</h3>
    ${rows.length ? rows.map((w) => {
      const names = arr(w.itemIds).map((id) => store.items.find((i) => i.id === id)?.name || 'قطعة اتحذفت');
      const outfit = store.outfits.find((o) => o.id === w.outfitId);
      return `<div class="list-row row" style="align-items:center;gap:12px;min-height:48px">
        <span class="grow"><strong>${esc(outfit?.name || wLabel(store, w.world ?? w.worldId))}</strong><br>
        <span class="muted small">${esc(names.join(' + '))}</span></span>
        <button class="btn btn-danger" data-delwear="${esc(w.id)}" style="min-height:48px">احذف السجل</button>
      </div>`;
    }).join('') : '<p class="muted">ما فيش لبس مسجل في اليوم ده.</p>'}
    ${store.outfits.length ? `<div class="field">
      <label for="retro-outfit">سجّل طقم محفوظ في اليوم ده</label>
      <div class="row" style="gap:12px;flex-wrap:wrap">
        <select class="input grow" id="retro-outfit" style="min-height:48px">
          <option value="">اختار طقم</option>
          ${store.outfits.map((o) => `<option value="${esc(o.id)}" ${S.retroOutfitId === o.id ? 'selected' : ''}>${esc(o.name)} · ${esc(wLabel(store, o.world ?? o.worldId))}</option>`).join('')}
        </select>
        <button class="btn btn-primary" data-act="retro" style="min-height:48px">سجّله</button>
      </div>
      <p class="hint">التسجيل بأثر رجعي بيحدّث كل الإحصائيات فورًا.</p>
    </div>` : '<p class="hint">احفظ طقم الأول عشان تقدر تسجله في أي يوم من هنا.</p>'}
  </section>`;
}

function wire(root, store, nav) {
  root.querySelector('[data-act="today"]')?.addEventListener('click', () => nav.go('today'));
  root.querySelectorAll('[data-def]').forEach((b) => b.addEventListener('click', () => store.toast(b.dataset.def)));
  root.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => nav.go('item', { id: b.dataset.open })));
  root.querySelectorAll('[data-build]').forEach((b) => b.addEventListener('click', () => {
    const item = store.items.find((i) => i.id === b.dataset.build);
    nav.go('today', { locked: b.dataset.build, lockedItemId: b.dataset.build, world: item ? wid(item) : undefined });
  }));
  root.querySelectorAll('[data-restore]').forEach((b) => b.addEventListener('click', async () => {
    const item = store.items.find((i) => i.id === b.dataset.restore);
    if (!item) return;
    const ok = await store.confirm({
      title: `رجّع «${item.name}» من التخزين؟`,
      body: 'هتبقى نظيفة ومتاحة للاقتراح، وبعدها نبني طقم حواليها.',
      confirmLabel: 'رجّعها وابنِ حولها',
    });
    if (!ok) return;
    try {
      await repo.saveItem?.({ ...item, status: 'clean', statusId: 'clean', statusUntil: null, updatedAt: Date.now() });
      await store.refresh?.();
      nav.go('today', { locked: item.id, lockedItemId: item.id, world: wid(item) });
    } catch { store.toast('ما رجعتش القطعة من التخزين، جرّب تاني'); }
  }));
  root.querySelectorAll('[data-fix]').forEach((b) => b.addEventListener('click', () => nav.go('item', { id: b.dataset.fix })));
  root.querySelectorAll('[data-cal]').forEach((b) => b.addEventListener('click', () => {
    S.monthOffset = Math.min(0, S.monthOffset + Number(b.dataset.cal));
    draw(root, store, nav);
  }));
  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
    S.selectedDay = b.dataset.day;
    draw(root, store, nav);
  }));
  root.querySelector('#retro-outfit')?.addEventListener('change', (e) => { S.retroOutfitId = e.target.value; });
  root.querySelector('[data-act="retro"]')?.addEventListener('click', async () => {
    const outfit = store.outfits.find((o) => o.id === S.retroOutfitId);
    if (!outfit || !S.selectedDay) { store.toast('اختار طقم الأول'); return; }
    const ids = (arr(outfit.slots).length ? outfit.slots.map((s) => s.itemId) : arr(outfit.itemIds))
      .filter((id) => store.items.some((i) => i.id === id));
    if (!ids.length) { store.toast('الطقم ده ما بقاش فيه قطع موجودة'); return; }
    const dup = arr(store.wearLog).some((w) => w.date === S.selectedDay
      && [...arr(w.itemIds)].sort().join('|') === [...ids].sort().join('|'));
    if (dup && !(await store.confirm({
      title: 'التركيبة دي مسجلة في اليوم ده أصلًا',
      body: 'تسجلها مرة تانية؟ ده هيزود عدد مرات لبس قطعها.',
      confirmLabel: 'سجّلها تاني',
    }))) return;
    const entry = {
      id: uid(), date: S.selectedDay, world: outfit.world ?? outfit.worldId,
      itemIds: ids, outfitId: outfit.id,
      source: S.selectedDay === store.today ? 'manual' : 'backdated', createdAt: Date.now(),
    };
    try {
      const saved = await repo.addWear?.(entry);
      const rec = saved && typeof saved === 'object' ? saved : entry;
      store.wearLog = [...arr(store.wearLog), rec];
      store.toast(`اتسجل «${outfit.name}» في ${fmtDate(S.selectedDay)}`, {
        actionLabel: 'تراجع',
        onAction: async () => {
          await repo.deleteWear?.(rec.id);
          store.wearLog = store.wearLog.filter((w) => w.id !== rec.id);
          await store.refresh?.(); draw(root, store, nav);
        },
      });
      await store.refresh?.(); draw(root, store, nav);
    } catch { store.toast('ما اتسجلش اللبس، جرّب تاني'); }
  });
  root.querySelectorAll('[data-delwear]').forEach((b) => b.addEventListener('click', async () => {
    const rec = store.wearLog.find((w) => w.id === b.dataset.delwear);
    if (!rec) return;
    const ok = await store.confirm({
      title: `احذف سجل لبس ${fmtDate(rec.date)}؟`,
      body: 'الإحصائيات هتتحسب من جديد فورًا بعد الحذف.',
      confirmLabel: 'احذف السجل', danger: true,
    });
    if (!ok) return;
    try {
      await repo.deleteWear?.(rec.id);
      store.wearLog = store.wearLog.filter((w) => w.id !== rec.id);
      store.toast('اتحذف سجل اللبس', {
        actionLabel: 'تراجع',
        onAction: async () => {
          await repo.addWear?.(rec);
          store.wearLog = [...store.wearLog, rec];
          await store.refresh?.(); draw(root, store, nav);
        },
      });
      await store.refresh?.(); draw(root, store, nav);
    } catch { store.toast('ما اتحذفش السجل، جرّب تاني'); }
  }));
}
