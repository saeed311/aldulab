// SCR-15 الإحصائيات وSCR-16 تقويم اللبس — FLOW-05 تسجيل بأثر رجعي، FLOW-08 إنقاذ منسية.
// v11 Part D: عنوان الشاشة في الهيدر وحده (لا تكرار في الجسم)، مقياس بطل واحد،
// شبكة ثانوية متساوية الارتفاع، صفوف محاذاة (صورة+اسم+بيانات+فعل)،
// أشرطة تتحرك بـ transform: scaleX من متغير --v (عقد CSS). صفر style= إلا متغيرات ديناميكية.
import * as common from './common.js';
import * as animMod from './anim.js';
import * as repo from '../data/repo.js';
import { gapAnalysis, findDuplicates } from '../domain/organize.js';

const esc = common.esc || ((v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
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
/* v17: الرأس بياخد الأسماء كاملة — قص أول 3 حروف كان بيدي «ال / الاث / الجم» */
const WEEKDAYS_SHORT = ['سبت', 'أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع'];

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
function thumb(item) {
  // Art only: itemTile() is a <button>; nesting it inside another button
  // makes the browser split them and collapses the strip (overhaul P0).
  const hex = /^#[0-9a-f]{6}$/i.test(item.colorHex || '') ? item.colorHex : '#8a8f98';
  if (item.photoId) {
    return `<span class="tile-tray item-thumb"><img class="item-thumb-photo" data-photo="${esc(item.photoId)}" alt="" style="--tile-bg:${hex}"></span>`;
  }
  return `<span class="tile-tray item-thumb piece-art">${common.garmentArt(item)}</span>`;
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

function sectionHead(title, count = null) {
  return `<div class="section-head"><h2 class="section-title">${esc(title)}</h2>${
    count == null ? '' : `<span class="badge num">${count}</span>`}</div>`;
}

// v14 «ناقصك إيه؟»: نظيف متاح لكل دور مطلوب في كل عالم، بصراحة.
function gapsHtml(store) {
  const gaps = gapAnalysis(store.items, { defs: defs(store) });
  if (!gaps.length) return '';
  const levelText = (r) => r.level === 'missing'
    ? (r.total ? `ما فيش ${r.label} نظيف دلوقتي (${r.total} موجودة بس مش نظيفة)` : `ما عندكش ${r.label} أصلًا`)
    : r.level === 'low' ? `${r.label} نظيف واحد بس — لو اتوسخ هتقف` : '';
  return `${sectionHead('ناقصك إيه؟')}
  <div class="card">
    ${gaps.map((g) => `<div class="gap-world">
      <div class="gap-world-head"><strong>${esc(g.worldLabel)}</strong>
        ${g.canDress
          ? '<span class="badge">يتبني طقم كامل النهاردة</span>'
          : '<span class="badge badge-warn">مش هيتبني طقم كامل دلوقتي</span>'}</div>
      <div class="gap-roles">${g.roles.map((r) => `<span class="completeness-role${r.level === 'missing' ? ' is-missing' : r.level === 'low' ? ' is-low' : ''}">${esc(r.label)} نظيف <span class="num">${r.clean}</span> من <span class="num">${r.total}</span></span>`).join('')}</div>
      ${g.gaps.map((r) => `<p class="muted small">${esc(levelText(r))}</p>`).join('')}
    </div>`).join('')}
  </div>`;
}

// v14 مكررات محتملة: تلميح لطيف، ممكن تكون نسخ مقصودة للتدوير.
function duplicatesHtml(store) {
  const dups = findDuplicates(store.items, { defs: defs(store) });
  if (!dups.length) return '';
  return `${sectionHead('قطع شبه بعضها', dups.length)}
  <p class="muted small">نفس النوع واللون واسم قريب — لو مقصودة للتدوير سيبها، ولو زيادة فكّر تأرشف واحدة.</p>
  ${dups.map((d) => `<div class="group-card row-list">
    ${d.items.map((i) => itemRow(store, { item: i }, `${d.roleLabel} · ${d.colorName || 'نفس اللون'}`)).join('')}
  </div>`).join('')}`;
}

function draw(root, store, nav) {
  if (!store.items.length) {
    root.innerHTML = `
      <div class="empty-state">
        <div class="anim-wrap">${safe(() => anim('ANIM-10'), '')}</div>
        <p class="section-title">لسه ما فيش قطع هنا</p>
        <p class="muted">ضيف أول قطعة، وأول تسجيل لبس هيبدأ الإحصائيات.</p>
        <button type="button" class="btn btn-primary" data-act="add">ضيف قطعة</button>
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
  const rate30 = active.length ? Math.round((worn30 / active.length) * 100) : 0;
  const longestGap = active.reduce((m, s) => Math.max(m, s.daysSince || 0), 0);
  /* v18: أول نظرة = رقمين سهلين — «مش بتتلبس» و«لبست الشهر ده». */
  const monthKey = store.today.slice(0, 7);
  const monthWears = arr(store.wearLog).filter((w) => String(w.date || '').startsWith(monthKey)).length;
  const most = [...active].sort((a, b) => b.count - a.count).slice(0, 5);
  const least = [...active].filter((s) => s.count > 0).sort((a, b) => a.count - b.count || (b.daysSince || 0) - (a.daysSince || 0)).slice(0, 5);
  const cpw = active.filter((s) => s.costPerWear != null).sort((a, b) => a.costPerWear - b.costPerWear).slice(0, 5);
  const streak = wearStreak(store);
  const possible = possibleOutfits(store) ?? 0;

  root.innerHTML = `
    ${!store.wearLog.length ? `<section class="card stats-nudge">
      <p class="stats-nudge-text">لسه ما سجلتش لبس، أول تسجيل هيبدأ الإحصائيات</p>
      <button type="button" class="btn btn-primary" data-act="today">روح لليوم</button>
    </section>` : ''}

    <div class="stat-grid stat-grid-top">
      ${statCard(never.length, 'قطعة', 'مش بتتلبس خالص', 'موجودة في الدولاب ومظهرتش في أي سجل لبس — شوفها تحت')}
      ${statCard(monthWears, 'مرة', 'لبست الشهر ده', 'كل مرات اللبس اللي سجلتها من أول الشهر — وده اللي بيحرّك التقويم')}
    </div>
    <details class="edit-details more">
    <summary>أرقام وتفاصيل أكتر</summary>
    <section class="card stat-hero stats-hero" aria-label="نسبة التدوير في آخر 30 يوم">
      <div class="stat-hero-main">
        <strong class="stat-hero-num num">${rate30}<span class="stat-hero-unit">%</span></strong>
        <div class="stat-hero-copy">
          <p class="stat-hero-label">من دولابك اتلبس في آخر 30 يوم</p>
          <p class="muted small"><span class="num">${worn30}</span> من <span class="num">${active.length}</span> قطعة نشطة ظهرت في سجل آخر 30 يوم</p>
        </div>
      </div>
      <button type="button" class="icon-btn stat-hero-info" data-def="نسبة القطع النشطة اللي ظهرت في سجل اللبس خلال آخر 30 يوم. دوس أي رقم تحت لشرحه."
        aria-label="شرح نسبة التدوير">${safe(() => icon('info'), 'شرح')}</button>
    </section>

    <div class="stat-grid">
      ${statCard(never.length, 'قطعة', 'لم تُلبس أبدًا', 'قطع نشطة ما ظهرتش في أي سجل لبس لحد دلوقتي')}
      ${statCard(longestGap, 'يوم', 'أطول فجوة', 'أكبر عدد أيام من آخر لبس، أو من يوم الإضافة لو لم تُلبس أبدًا')}
      ${statCard(store.wearLog.length, 'تسجيل', 'تسجيلات اللبس', 'كل سجلات اللبس المحفوظة، وهي مصدر كل الأرقام هنا')}
      ${statCard(streak, streak === 1 ? 'يوم' : 'أيام', 'سلسلة التسجيل', 'أيام متتالية سجلت فيها لبس لحد النهاردة أو امبارح')}
      ${statCard(possible, 'طقم', 'أطقم ممكنة تقريبًا', 'تقدير بضرب خيارات الأدوار النظيفة في كل عالم، مش عدّ لكل تركيبة لونية', 'stat-card-wide')}
    </div>

    ${sectionHead('منسيات تستاهل فرصة', neglected.length)}
    ${neglected.length ? neglectedByWorld(store, neglected)
      : '<div class="card"><p class="muted">ما فيش قطع عدّت فترة إهمال عالمها، التدوير ماشي كويس.</p></div>'}

    ${never.length ? `${sectionHead('لم تُلبس أبدًا', never.length)}
      <div class="group-card row-list">${never.slice(0, 10).map((s) => itemRow(store, s, s.daysSince != null ? `عندك من ${s.daysSince} يوم` : 'جديدة')).join('')}</div>` : ''}

    ${sectionHead('الأكثر لبسًا')}
    ${most.some((s) => s.count)
      ? `<div class="group-card row-list">${most.filter((s) => s.count).map((s) => itemRow(store, s, `اتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'} · آخر مرة ${fmtDate(s.last)}`)).join('')}</div>`
      : '<div class="card"><p class="muted">لسه ما فيش لبس مسجل.</p></div>'}
    ${least.length ? `${sectionHead('الأقل لبسًا')}
      <div class="group-card row-list">${least.map((s) => itemRow(store, s, `اتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'} · من ${s.daysSince} يوم`)).join('')}</div>` : ''}

    ${sectionHead('أحسن تكلفة لبسة')}
    ${cpw.length
      ? `<div class="group-card row-list">${cpw.map((s) => itemRow(store, s, `${s.costPerWear.toFixed(0)} جنيه للبسة · سعرها ${s.item.price} واتلبست ${s.count} ${s.count === 1 ? 'مرة' : 'مرات'}`)).join('')}</div>`
      : '<div class="card"><p class="muted">ضيف سعر قطعة وسجل لبسها، وهنا هتشوف تكلفة اللبسة الواحدة.</p></div>'}

    ${gapsHtml(store)}
    ${duplicatesHtml(store)}
    ${repeatWarnings(store)}
    ${distribution(store, active, 'توزيع الفئات', (s) => cLabel(store, cid(s.item)))}
    ${distribution(store, active, 'توزيع العوالم', (s) => wLabel(store, wid(s.item)))}
    ${distribution(store, active, 'توزيع الألوان', (s) => s.item.colorName || defName(store, 'colors', s.item.colorId) || 'بلا اسم لون')}
    </details>
    ${calendarHtml(store)}
  `;
  store.fillPhotos?.(root);
  wire(root, store, nav);
  // Bars animate from scaleX(0): set the var after first paint so the
  // transition actually runs instead of landing already full.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll('.bar-fill[data-bar]').forEach((el) => {
      el.style.setProperty('--v', el.dataset.bar);
    });
  }));
}

// Secondary metric: numeral + unit on one baseline, label, definition pinned
// to the card bottom so a row of cards shares one bottom edge.
function statCard(value, unit, label, definition, extraClass = '') {
  return `<button type="button" class="stat-card ${extraClass}" data-def="${esc(definition)}"
    aria-label="${esc(label)}: ${value} ${esc(unit)}. ${esc(definition)}">
    <span class="stat-card-value"><strong class="stat-num num">${value}</strong> <span class="stat-unit">${esc(unit)}</span></span>
    <br><span class="stat-label">${esc(label)}</span><br>
    <span class="stat-def muted small">${esc(definition)}</span>
  </button>`;
}

// One aligned row everywhere: thumb at inline-start, name+meta right beside
// it (never stranded across an empty half), badge, then the action.
function itemRow(store, s, sub, action = '') {
  return `<div class="list-row item-row">
    ${thumb(s.item)}
    <button type="button" class="row-main item-row-main" data-open="${esc(s.item.id)}" aria-label="افتح ${esc(s.item.name)}">
      <span class="row-title item-row-name">${esc(s.item.name)}</span><br>
      <span class="row-sub item-row-meta">${esc(wLabel(store, wid(s.item)))} · ${esc(sub)}</span>
    </button>
    ${badge(store, s.item)}
    ${action}
  </div>`;
}

function neglectedByWorld(store, neglected) {
  const worlds = [...new Set(neglected.map((s) => wid(s.item)))];
  return worlds.map((w) => `
    <h3 class="section-subtitle">${esc(wLabel(store, w))} · فترة الإهمال <span class="num">${neglectDaysFor(store, w)}</span> يوم</h3>
    <div class="group-card row-list">
    ${neglected.filter((s) => wid(s.item) === w).map((s) => {
      const st = sid(s.item);
      const sub = s.never
        ? `لم تُلبس أبدًا · عندك من ${s.daysSince} يوم`
        : `ما اتلبستش من ${s.daysSince} يوم · آخر مرة ${fmtDate(s.last)}`;
      const action = st === 'clean'
        ? `<button type="button" class="btn btn-primary btn-sm item-row-action" data-build="${esc(s.item.id)}">ركّب طقم حولها</button>`
        : st === 'stored'
          ? `<button type="button" class="btn btn-outline btn-sm item-row-action" data-restore="${esc(s.item.id)}">رجّعها من التخزين</button>`
          : `<button type="button" class="btn btn-outline btn-sm item-row-action" data-fix="${esc(s.item.id)}">عالج حالتها</button>`;
      return itemRow(store, s, sub + (s.ratio >= 2 ? ' · منسية من زمان' : ''), action);
    }).join('')}
    </div>`).join('');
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
  return `${sectionHead('تنبيه تكرار أطقم', repeated.length)}
    <div class="stack">
    ${repeated.map((rows) => {
      const names = arr(rows[0].itemIds).map((id) => store.items.find((i) => i.id === id)?.name).filter(Boolean);
      const outfit = store.outfits.find((o) => o.id === rows[0].outfitId);
      return `<div class="card repeat-card">
        <strong>${esc(outfit?.name || names.join(' + ') || 'طقم متكرر')}</strong>
        <p class="muted">اتلبس <span class="num">${rows.length}</span> مرات في آخر <span class="num">14</span> يوم: ${rows.map((r) => fmtDate(r.date)).join('، ')}. جرّب تبدّل قطعة منه المرة الجاية.</p>
      </div>`;
    }).join('')}
    </div>`;
}

function distribution(store, active, title, labelOf) {
  if (!active.length) return '';
  const counts = new Map();
  active.forEach((s) => { const l = labelOf(s); counts.set(l, (counts.get(l) || 0) + 1); });
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = rows[0][1];
  return `${sectionHead(title)}
    <div class="card dist-list">
    ${rows.map(([label, n]) => {
      const share = Math.round((n / active.length) * 100);
      const fill = Math.max(0, Math.min(1, n / max)).toFixed(3);
      return `<div class="bar-row">
        <span class="bar-label">${esc(label)} <span class="muted num">${n}</span></span>
        <span class="bar bar-track" role="img" aria-label="${esc(label)}: ${n} قطعة، ${share} بالمئة">
          <span class="bar-fill" data-bar="${fill}" style="--v:0"></span>
        </span>
        <strong class="bar-value num">${share}%</strong>
      </div>`;
    }).join('')}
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
  for (let i = 0; i < firstDow; i += 1) cells.push('<span class="cal-blank" aria-hidden="true"></span>');
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const rows = byDate.get(ds) || [];
    const isToday = ds === store.today;
    const selected = ds === S.selectedDay;
    const cls = ['cal-day', rows.length ? 'has-wear' : '', isToday ? 'today' : '', selected ? 'is-selected' : '']
      .filter(Boolean).join(' ');
    cells.push(`<button type="button" class="${cls}" data-day="${ds}" aria-pressed="${selected}"
      aria-label="${d} ${MONTHS[month]}${rows.length ? `، ${rows.length} تسجيل لبس` : '، بلا تسجيل'}${isToday ? '، النهاردة' : ''}">
      <span class="cal-day-num num">${d}</span>
    </button>`);
  }
  return `${sectionHead('تقويم اللبس')}
    <div class="card calendar-card">
      <div class="calendar-head">
        <button type="button" class="icon-btn" data-cal="-1" aria-label="الشهر اللي فات">${safe(() => icon('caret-right'), 'السابق')}</button>
        <h3 class="section-title calendar-month">${MONTHS[month]} <span class="num">${year}</span></h3>
        <button type="button" class="icon-btn" data-cal="1" aria-label="الشهر اللي جاي" ${S.monthOffset >= 0 ? 'disabled' : ''}>${safe(() => icon('caret-left'), 'التالي')}</button>
      </div>
      <div class="calendar-weekdays" aria-hidden="true">
        ${WEEKDAYS_SHORT.map((d) => `<span>${d}</span>`).join('')}
      </div>
      <div class="calendar-grid">${cells.join('')}</div>
    </div>
    ${S.selectedDay ? dayDetail(store, S.selectedDay) : '<p class="hint">المس أي يوم عشان تشوف سجلاته أو تسجل لبس بأثر رجعي.</p>'}`;
}

function dayDetail(store, ds) {
  const rows = arr(store.wearLog).filter((w) => w.date === ds);
  return `<section class="card day-detail" aria-live="polite">
    <div class="section-head"><h3 class="section-title">${esc(fmtDate(ds))}${ds === store.today ? ' · النهاردة' : ''}</h3></div>
    ${rows.length ? `<div class="group-card row-list">${rows.map((w) => {
      const names = arr(w.itemIds).map((id) => store.items.find((i) => i.id === id)?.name || 'قطعة اتحذفت');
      const outfit = store.outfits.find((o) => o.id === w.outfitId);
      return `<div class="list-row item-row">
        <span class="row-main">
          <span class="row-title item-row-name">${esc(outfit?.name || wLabel(store, w.world ?? w.worldId))}</span><br>
          <span class="row-sub item-row-meta">${esc(names.join(' + '))}</span>
        </span>
        <button type="button" class="btn btn-danger item-row-action" data-delwear="${esc(w.id)}">احذف السجل</button>
      </div>`;
    }).join('')}</div>` : '<p class="muted">ما فيش لبس مسجل في اليوم ده.</p>'}
    ${store.outfits.length ? `<div class="field retro-field">
      <label for="retro-outfit">سجّل طقم محفوظ في اليوم ده</label>
      <div class="row retro-row">
        <select class="input grow" id="retro-outfit">
          <option value="">اختار طقم</option>
          ${store.outfits.map((o) => `<option value="${esc(o.id)}" ${S.retroOutfitId === o.id ? 'selected' : ''}>${esc(o.name)} · ${esc(wLabel(store, o.world ?? o.worldId))}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-primary" data-act="retro">سجّله</button>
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
    /* v18: «ابنِ حولها» كانت بترجعك لشاشة الاقتراح — دلوقتي بتفتح المنشئ. */
    nav.go('outfits', { mode: 'builder', lockedItemId: b.dataset.build });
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
