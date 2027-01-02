// ui/today.js — SCR-03 شاشة اليوم + SCR-04 ورقة تبديل قطعة
// v11: date → world segmented (equal) → weather/occasion compact segmented →
// outfit ticket (equal columns, aligned art baselines, per-piece lock/swap icon
// buttons) → integer score + reason → sticky action-bar (لبسته النهاردة primary,
// طقم تاني secondary) → feedback → alternatives with thumbnails → forgotten.
// No inline styles except dynamic CSS vars (--piece-count, --i, --swatch).

import * as repo from '../data/repo.js';
import * as suggestMod from '../domain/suggest.js';
import * as common from './common.js';
import * as animMod from './anim.js';
import { mannequinHtml } from './mannequin.js';
import { listOf } from './defs.js';
import { canonicalStatus, isAvailableStatus } from '../domain/status.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const suggestOutfits = suggestMod.suggestOutfits || (() => ({ outfits: [], missing: [] }));
const outfitKeyOf = suggestMod.outfitKey || ((ids) => [...ids].sort().join('|'));

const wid = (i) => i.worldId || i.world;
const sid = (i) => canonicalStatus(i.statusId || i.status);

/* v15: العوالم والمناسبات من ui/defs.js — نفس القوائم اللي شايفها الدولاب. */
function definitions(store) {
  return {
    worlds: listOf(store, 'worlds').map((w) => ({ id: w.id, label: plainWorld(w), icon: w.icon })),
    occasions: listOf(store, 'occasions').map((o) => ({ id: o.id, label: o.label })),
  };
}

const WORLD_PLAIN = { inner: 'تحت الهدوم', outing: 'برّه', home: 'في البيت', sport: 'رياضة' };
const plainWorld = (x) => WORLD_PLAIN[x.id] || x.label;
const WEATHERS = [{ id: 'hot', label: 'حر' }, { id: 'mild', label: 'معتدل' }, { id: 'cold', label: 'برد' }];
const ROLE_LABEL = { top: 'علوي', bottom: 'سفلي', one: 'قطعة واحدة', outer: 'جاكت', shoes: 'حذاء', inner_top: 'داخلي علوي', inner_bottom: 'داخلي سفلي', socks: 'شراب', accessory: 'إكسسوار' };
const ROLE_ORDER = ['outer', 'top', 'one', 'bottom', 'inner_top', 'inner_bottom', 'shoes', 'socks', 'accessory'];
const roleOf = (i) => i.role || i.roleId || i.categoryId || i.category;

function wearStats(store, itemId) {
  const dates = store.wearLog.filter((w) => (w.itemIds || []).includes(itemId)).map((w) => w.date).sort();
  const last = dates[dates.length - 1] || null;
  const days = last ? Math.round((Date.parse(store.today) - Date.parse(last)) / 864e5) : null;
  return { count: dates.length, last, days };
}

function normalizeResult(res) {
  if (Array.isArray(res)) return { outfits: res, missing: [], message: null, lockedUnavailable: [], emptyReason: null };
  return {
    outfits: res?.outfits || res?.suggestions || [],
    missing: res?.missing || res?.missingRoles || [],
    message: res?.message || res?.error || null,
    /* v15: the engine explains WHY it gave up (locked piece unavailable,
       every combination rejected by the user's rules). Dropping these two
       turned a precise reason into a vague «ما فيش طقم كامل». */
    lockedUnavailable: res?.lockedUnavailable || [],
    emptyReason: res?.emptyReason || null,
  };
}
function piecesOf(outfit, store) {
  const raw = outfit.items || outfit.pieces || outfit.slots || [];
  return raw.map((p) => {
    const id = typeof p === 'string' ? p : (p.itemId || p.id);
    const item = store.items.find((i) => i.id === id) || (typeof p === 'object' ? p : null);
    return item ? { item, role: (typeof p === 'object' && p.role) || roleOf(item) } : null;
  }).filter(Boolean).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
}

export async function render(root, store, nav, params = {}) {
  const defs = definitions(store);
  const enabled = store.settings.enabledWorlds;
  const worlds = enabled?.length ? defs.worlds.filter((w) => enabled.includes(w.id)) : defs.worlds;
  const state = {
    world: params.world || worlds[0]?.id || 'outing',
    weather: params.weather || 'mild',
    occasion: params.occasion || defs.occasions[0]?.id || 'normal',
    locked: new Set(params.locked ? [params.locked] : []),
    excluded: new Set(),
    wornKey: null,
  };
  if (params.locked) {
    const it = store.items.find((i) => i.id === params.locked);
    if (it) state.world = wid(it);
  }

  // Western (Latin) numerals everywhere, tabular via .num in CSS.
  const dateLabel = new Date().toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

  function forgotten() {
    const periods = store.settings.neglectDays || { outing: 21, home: 14, inner: 10, sport: 14 };
    return store.items
      .filter((i) => isAvailableStatus(sid(i), store.settings.definitions)
        && !(i.neglectDismissedUntil && i.neglectDismissedUntil > store.today))
      .map((i) => {
        const s = wearStats(store, i.id);
        const period = periods[wid(i)] || 21;
        const ageDays = Math.floor((Date.now() - (i.createdAt || Date.now())) / 864e5);
        const ratio = s.days != null ? s.days / period : (ageDays >= 7 ? ageDays / period : 0);
        return { item: i, ratio, days: s.days, never: s.count === 0, ageDays };
      })
      .filter((x) => x.ratio >= 1)
      .sort((a, b) => b.ratio - a.ratio || (b.days || 0) - (a.days || 0))
      .slice(0, 3);
  }

  // Equal-width segmented control (spec: no ragged chips for single-select).
  const segmented = (list, cur, act, label) => `
    <div class="segmented" role="group" aria-label="${esc(label)}">
      ${list.map((x) => `<button type="button" class="segmented-option" data-act="${act}" data-id="${esc(x.id)}"
        aria-pressed="${x.id === cur}">${esc(x.label)}</button>`).join('')}
    </div>`;
  const segmentedRow = (label, list, cur, act) => `
    <div class="segmented-row">
      <span class="segmented-label" aria-hidden="true">${esc(label)}</span>
      ${segmented(list, cur, act, label)}
    </div>`;

  function pieceHtml({ item, role }, index) {
    const locked = state.locked.has(item.id);
    return `<div class="ticket-piece reveal-item${locked ? ' is-locked' : ''}" data-item="${esc(item.id)}" style="--i:${index}">
      <button type="button" class="piece-tray" data-act="piece" data-id="${esc(item.id)}"
        aria-label="افتح تفاصيل ${esc(item.name)}">
        ${item.photoId
          ? `<img class="piece-photo" data-photo="${esc(item.photoId)}" alt="${esc(item.name)}">`
          : common.garmentArt(item)}
      </button>
      <div class="piece-role">${esc(ROLE_LABEL[role] || role || '')}</div>
      <div class="piece-name">${esc(item.name)}</div>
      <div class="piece-actions">
        <button type="button" class="btn btn-tertiary icon-btn" data-act="lock" data-id="${esc(item.id)}"
          aria-pressed="${locked}" aria-label="${locked ? 'فك تثبيت' : 'ثبّت'} ${esc(item.name)}"
          title="${locked ? 'فك التثبيت' : 'ثبّتها'}">${icon(locked ? 'lock-simple' : 'lock-simple-open')}<span class="sr-only">${locked ? 'فك التثبيت' : 'ثبّتها'}</span></button>
        <button type="button" class="btn btn-tertiary icon-btn" data-act="swap" data-id="${esc(item.id)}" data-role="${esc(role || '')}"
          aria-label="بدّل ${esc(item.name)}" title="بدّل" ${locked ? 'disabled' : ''}>${icon('swap')}<span class="sr-only">بدّل</span></button>
      </div>
    </div>`;
  }

  function thumbHtml(item, cls = 'thumb') {
    return item.photoId
      ? `<span class="${cls}"><img data-photo="${esc(item.photoId)}" alt=""></span>`
      : `<span class="${cls}">${common.garmentArt(item)}</span>`;
  }

  function draw(reveal = false) {
    const worldItems = store.items.filter((i) => wid(i) === state.world && sid(i) !== 'archived');

    let body = '';
    if (store.items.length === 0) {
      /* v18: أول شاشة — خطوتين بلغتهم، وزرين واضحين بدل «صوّر أول قطعة» بس. */
      body = `<div class="empty-state"><div class="anim-wrap">${anim('ANIM-10')}</div>
        <p class="section-title">يلا نبدأ — خطوتين بس</p>
        <p class="muted">1) ضيف هدومك (بصورة أو من غيرها) — 2) هنقترح عليك طقم النهاردة.</p>
        <button type="button" class="btn btn-primary btn-block" data-act="add">${icon('plus')} ضيف أول قطعة</button>
        <button type="button" class="btn btn-secondary btn-block" data-act="add-manual">اكتبها من غير صورة</button></div>`;
    } else if (worldItems.filter((i) => sid(i) !== 'archived').length < 2) {
      /* v18: بعد أول قطعة كانت الشاشة بتقلب «ويكي فشل»: درجة + تلات كروت
         ناقص حمرا. دلوقتي كارت مدرّب واحد بيقول الخطوة الجاية. */
      const have = worldItems[0];
      body = `<div class="card coach-card">
        <p class="section-title">شيء كويس! ${have ? `«${esc(have.name)}» اتسجلت في دولابك.` : ''}</p>
        <p class="muted">عشان نقدر نكوّن طقم، محتاجين قطعة تانية معاها (مثلاً بنطلون، أو قطعة كاملة واحدة زي فستان أو جلابية).</p>
        <button type="button" class="btn btn-primary btn-block" data-act="add">${icon('plus')} ضيف القطعة التانية</button>
      </div>`;
    } else {
      let result;
      try {
        result = normalizeResult(suggestOutfits({
          items: store.items, wearLog: store.wearLog, rules: store.rules, settings: store.settings,
          context: { world: state.world, weather: state.weather, occasion: state.occasion,
            lockedItemIds: [...state.locked], excludeOutfitKeys: [...state.excluded], today: store.today,
            savedOutfits: store.outfits },
        }));
      } catch (err) {
        console.error(err);
        result = { outfits: [], missing: [], message: 'الاقتراح ما اتحسبش، جرّب تاني.' };
      }
      const [main, ...alts] = result.outfits;
      const lockedBad = [...state.locked].map((id) => store.items.find((i) => i.id === id))
        .filter((i) => i && sid(i) !== 'clean');

      if (lockedBad.length) {
        body += `<div class="card notice-card" role="alert"><p>القطعة المقفولة «${esc(lockedBad[0].name)}» مش نظيفة دلوقتي، فك القفل أو اختار غيرها.</p>
          <button type="button" class="btn btn-secondary" data-act="unlock-all">فك كل الأقفال</button></div>`;
      } else if (result.message && !main) {
        body += `<div class="card notice-card"><p>${esc(result.message)}</p>
          <button type="button" class="btn btn-primary" data-act="retry">جرّب تاني</button></div>`;
      } else if (!main) {
        const why = result.lockedUnavailable?.[0]?.reason || result.emptyReason;
        body += `<div class="empty-state"><div class="anim-wrap">${anim('ANIM-10')}</div>
          <p>${worldItems.length ? (why ? esc(why) : 'ما فيش طقم كامل يطلع من القطع النظيفة في العالم ده دلوقتي.') : 'ما فيش قطع في العالم ده لسه.'}</p>
          <button type="button" class="btn btn-primary" data-act="add">ضيف قطعة</button></div>`;
      } else {
        const pieces = piecesOf(main, store);
        const key = main.key || outfitKeyOf(pieces.map((p) => p.item.id));
        const reasons = Array.isArray(main.reasons) ? main.reasons : (main.reason ? [main.reason] : []);
        const score = typeof main.score === 'number' ? Math.round(main.score) : null;
        const worn = state.wornKey === key;
        const fb = (store.settings.feedback || {})[key];
        /* v16: الطقم على مانيكان زي شخص لابسه — الجاكيت المفتوح فوق اللي
           تحته — بدل صف أيقونات مفكوكة. سبب واحد قصير بدل جملتين فوق الرسم،
           والتفصيل الكامل في «ليه كده؟» عند الطلب. */
        body += `
        <article class="card ticket outfit-ticket${reveal ? ' outfit-reveal swap-in' : ''}" data-motion="outfit-reveal" aria-label="طقم النهاردة المقترح">
          ${reveal ? `<div class="anim-wrap">${anim('ANIM-12')}</div>` : ''}
          <div class="outfit-top">
            <div class="outfit-hero">${mannequinHtml(pieces, { size: 'lg', label: 'طقم النهاردة على مانيكان' })}</div>
            <div class="outfit-scoreband">
              <p class="outfit-lead">الطقم ده مناسب النهاردة</p>
              ${score != null ? `<div class="score"><span class="score-value num">${score}</span><span class="score-max num">/ 100</span><span class="score-label">مناسب قد إيه</span></div>` : '<span></span>'}
              ${reasons[0] ? `<p class="outfit-reason">${esc(reasons[0])}</p>` : ''}
              <button type="button" class="btn btn-tertiary btn-ghost why-btn" data-act="why">ليه الطقم ده؟</button>
            </div>
          </div>
          <div class="ticket-pieces wrap" style="--piece-count:${Math.max(pieces.length, 1)}">${pieces.map(pieceHtml).join('')}</div>
        </article>
        <div class="action-bar">
          <button type="button" class="btn btn-primary" data-act="wear" data-key="${esc(key)}" ${worn ? 'disabled' : ''}>
            ${worn ? `${icon('check')} متسجل النهاردة` : 'لبسته النهاردة'}</button>
          <button type="button" class="btn btn-secondary" data-act="save-suggestion" data-key="${esc(key)}">احفظ الطقم</button>
          <button type="button" class="btn btn-secondary btn-outline icon-btn" data-act="another" data-key="${esc(key)}" aria-label="اقترح طقم تاني">${icon('arrows-clockwise')}<span class="sr-only">اقترح طقم تاني</span></button>
        </div>
        <div class="feedback-row">
          <span class="feedback-label">الطقم ده عجبك؟</span>
          <button type="button" class="btn btn-tertiary feedback-btn" data-act="fb" data-v="عجبني" data-key="${esc(key)}" aria-pressed="${fb === 'عجبني'}">${icon('heart')} عاجبني</button>
          <button type="button" class="btn btn-tertiary feedback-btn" data-act="fb" data-v="ما عجبنيش" data-key="${esc(key)}" aria-pressed="${fb === 'ما عجبنيش'}">${icon('x')} مش عاجبني</button>
        </div>
        ${worn ? `<div class="row-actions"><button type="button" class="btn btn-tertiary btn-ghost" data-act="mark-wash">${icon('t-shirt')} في حاجة اتوسخت من اللي لبسته؟</button></div>` : ''}`;
        if (alts.length) {
          body += `<div class="section-head"><h3 class="section-title">بدائل تانية</h3></div>
          <div class="alt-list">` + alts.slice(0, 2).map((alt) => {
            const ap = piecesOf(alt, store);
            const ak = alt.key || outfitKeyOf(ap.map((p) => p.item.id));
            const ar = Array.isArray(alt.reasons) ? alt.reasons[0] : alt.reason;
            return `<div class="card alt-card">
              <div class="alt-thumbs" aria-hidden="true">${ap.map((p) => thumbHtml(p.item, 'thumb thumb-sm')).join('')}</div>
              <div class="alt-body">
                <div class="alt-names">${ap.map((p) => esc(p.item.name)).join(' + ')}</div>
                ${ar ? `<div class="muted small">${esc(ar)}</div>` : ''}
                ${typeof alt.score === 'number' ? `<div class="num small alt-score">الدرجة ${Math.round(alt.score)}</div>` : ''}
              </div>
              <button type="button" class="btn btn-secondary" data-act="pick-alt" data-key="${esc(ak)}">اختار ده</button>
            </div>`;
          }).join('') + `</div>`;
        }
        root._alts = alts;
        root._main = { outfit: main, pieces, key };
      }

      // Missing-role honest card (never invent a substitute).
      for (const m of result.missing || []) {
        const role = m.role || m;
        const label = ROLE_LABEL[role] || m.label || role;
        body += `<div class="card missing-card" role="note">
          <p><strong>ناقص ${esc(label)}</strong>${m.reason ? `: ${esc(m.reason)}` : ' عشان الطقم يكمل.'}</p>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary" data-act="show-role" data-role="${esc(role)}">اعرض القطع</button>
            <button type="button" class="btn btn-tertiary" data-act="add">ضيف قطعة</button>
          </div></div>`;
      }
    }

    const forg = forgotten();
    const forgHtml = forg.length ? `<div class="section-head"><h3 class="section-title">منسيات تستاهل فرصة</h3></div>
      <div class="stack-list">` + forg.map(({ item, days, never, ageDays, ratio }) => `
      <div class="card row-card forgotten-card">
        ${thumbHtml(item, 'thumb thumb-md')}
        <div class="row-body">
          <div class="row-title">${esc(item.name)} ${ratio >= 2 ? '<span class="badge">منسية من زمان</span>' : ''}</div>
          <div class="muted small num">${never ? `لسه ما اتلبستش من يوم ما ضفتها من ${ageDays} يوم` : `ما اتلبستش من ${days} يوم`}</div>
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary" data-act="build-around" data-id="${esc(item.id)}">ابنِ طقمًا حولها</button>
          <button type="button" class="btn btn-tertiary" data-act="dismiss-forgotten" data-id="${esc(item.id)}" aria-label="أجّل تنبيه ${esc(item.name)} أسبوع">بعدين</button>
        </div>
      </div>`).join('') + `</div>` : '';

    root.innerHTML = `
      <p class="today-date num">${esc(dateLabel)}</p>
      ${segmentedRow('بتلبس فين؟', worlds, state.world, 'world')}
      ${segmentedRow('الجو', WEATHERS, state.weather, 'weather')}
      ${segmentedRow('المناسبة', defs.occasions, state.occasion, 'occasion')}
      ${body}
      ${forgHtml}`;
    store.fillPhotos(root);
  }

  async function wearMain() {
    /* v15: double-tap guard. Two fast taps used to run addWear twice before
       the first redraw, logging the same outfit twice with no confirm. */
    if (wearMain.busy) return;
    wearMain.busy = true;
    try {
      const cur = root._main;
      if (!cur) return;
      const ids = cur.pieces.map((p) => p.item.id);
      const dup = store.wearLog.some((w) => w.date === store.today && (w.worldId || w.world) === state.world
        && outfitKeyOf(w.itemIds || []) === outfitKeyOf(ids));
      if (dup && !(await store.confirm({
        title: 'سجلت الطقم ده النهاردة قبل كده',
        body: 'تسجله مرة تانية؟', confirmLabel: 'سجّله تاني',
      }))) return;
    const rec = await repo.addWear({
      date: store.today, world: state.world, worldId: state.world,
      itemIds: ids, outfitId: cur.outfit.outfitId || null, source: 'suggestion',
    });
    state.wornKey = cur.key;
    await store.refresh();
    draw();
    const host = document.createElement('div');
    host.className = 'anim-wrap anim-center';
    host.innerHTML = anim('ANIM-11');
    root.prepend(host);
    setTimeout(() => host.remove(), 1600);
    store.toast('اتسجل لبس النهاردة', {
      actionLabel: 'تراجع',
      onAction: async () => {
        if (rec?.id) await repo.deleteWear(rec.id);
        state.wornKey = null;
        await store.refresh(); draw();
      },
    });
    /* v18: سؤال الغسيل مابقاش بيقطع التسجيل — «تمام» كان معناه «كله نظيف»
       من غير ما حد يقول. بقى زر اختياري تحت الطقم بعد التسجيل. */
    } finally {
      wearMain.busy = false;
    }
  }

  async function markWashSheet() {
    const cur = root._main;
    if (!cur) return;
    const sheet = store.openSheet(`
      <h2 class="section-title sheet-title">يبقى نظيف ولا يحتاج غسيل؟</h2>
      <p class="muted">اختار القطع اللي هتحتاج غسيل بعد لبس النهاردة، أو اقفل الورقة وسيبها نظيفة.</p>
      <div class="sheet-actions stack">
        ${cur.pieces.map((p) => `<button type="button" class="btn btn-secondary sheet-choice" data-wash="${esc(p.item.id)}" aria-pressed="false">${esc(p.item.name)} — نظيفة</button>`).join('')}
      </div>
      <button type="button" class="btn btn-primary btn-block" data-done>تمام</button>`);
    const chosen = new Set();
    sheet.el.querySelectorAll('[data-wash]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.wash;
      const item = store.items.find((i) => i.id === id);
      if (chosen.has(id)) { chosen.delete(id); b.setAttribute('aria-pressed', 'false'); b.textContent = `${item.name} — نظيفة`; }
      else { chosen.add(id); b.setAttribute('aria-pressed', 'true'); b.textContent = `${item.name} — يحتاج غسيل`; }
    }));
    sheet.el.querySelector('[data-done]').addEventListener('click', async () => {
      sheet.close();
      for (const id of chosen) {
        const item = store.items.find((i) => i.id === id);
        if (item) await repo.saveItem({ ...item, status: 'needs_wash', statusId: 'needs_wash', updatedAt: Date.now() });
      }
      if (chosen.size) { await store.refresh(); draw(); store.toast('اتعلّمت القطع إنها تحتاج غسيل'); }
    });
  }

  function swapSheet(itemId, role) {
    const cur = root._main;
    const current = store.items.find((i) => i.id === itemId);
    const others = cur.pieces.filter((p) => p.item.id !== itemId).map((p) => p.item.id);
    // Alternatives: same role, clean, allowed in world; ranked by neglect (honest, on-device).
    const alts = store.items.filter((i) => i.id !== itemId && roleOf(i) === role && sid(i) === 'clean'
      && ((i.allowedWorldIds || i.allowedWorlds || [wid(i)]).includes(state.world)))
      .map((i) => ({ i, s: wearStats(store, i.id) }))
      .sort((a, b) => (b.s.days ?? 999) - (a.s.days ?? 999));
    const sheet = store.openSheet(`
      <h2 class="section-title sheet-title">بدّل ${esc(ROLE_LABEL[role] || current?.name || 'القطعة')}</h2>
      <div class="list-row swap-row is-current">
        ${current ? thumbHtml(current, 'thumb thumb-sm') : ''}
        <span class="row-body">${esc(current?.name || '')}</span><span class="badge">الحالية</span>
      </div>
      ${alts.length ? alts.map(({ i, s }) => `
        <div class="list-row swap-row">
          ${thumbHtml(i, 'thumb thumb-sm')}
          <div class="row-body"><div>${esc(i.name)}</div>
            <div class="muted small num">${s.count === 0 ? 'لسه ما اتلبستش' : s.days === 0 ? 'اتلبست النهاردة' : `أقل لبسًا من ${s.days} يوم`}</div></div>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary" data-pick="${esc(i.id)}">بدّل بيها</button>
            <button type="button" class="btn btn-tertiary" data-pick-lock="${esc(i.id)}">اقفل دي</button>
          </div>
        </div>`).join('')
      : `<p>ما فيش بديل نظيف للدور ده.</p>
         <button type="button" class="btn btn-secondary" data-show-washing>اعرض اللي في الغسيل</button>`}`);
    store.fillPhotos(sheet.el);
    const pick = (id, lock) => {
      sheet.close();
      // Chosen piece is held (locked) so regeneration keeps it; other locks survive.
      state.locked = new Set([...others.filter((x) => state.locked.has(x)), id]);
      draw(true);
    };
    sheet.el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.pick, false)));
    sheet.el.querySelectorAll('[data-pick-lock]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.pickLock, true)));
    sheet.el.querySelector('[data-show-washing]')?.addEventListener('click', () => {
      sheet.close(); nav.go('wardrobe', { status: 'washing', world: state.world });
    });
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const { act, id, key } = btn.dataset;
    if (act === 'world') { state.world = id; state.locked.clear(); state.excluded.clear(); draw(true); }
    else if (act === 'weather') { state.weather = id; draw(true); }
    else if (act === 'occasion') { state.occasion = id; draw(true); }
    else if (act === 'add') nav.go('add', { world: state.world });
    else if (act === 'add-manual') nav.go('add', { world: state.world, mode: 'manual' });
    else if (act === 'retry') draw(true);
    else if (act === 'unlock-all') { state.locked.clear(); draw(true); }
    else if (act === 'piece') {
      /* v18: صورة القطعة بتفتح تفاصيلها — زي أي مكان تاني في التطبيق؛
         التثبيت بقى على زر القفل بس مع توست يشرحه. */
      nav.go('item', { id });
    } else if (act === 'lock') {
      const wasLocked = state.locked.has(id);
      wasLocked ? state.locked.delete(id) : state.locked.add(id);
      draw();
      store.toast(wasLocked
        ? 'فكينا التثبيت — الاقتراحات هتغيّر القطعة دي'
        : 'ثبّتنا القطعة — الاقتراح الجديد هيفضلها');
    } else if (act === 'swap') swapSheet(id, btn.dataset.role);
    else if (act === 'another') {
      state.excluded.add(key);
      const before = root._main?.key;
      draw(true);
      if (root._main && root._main.key === before) {
        state.excluded.clear(); draw(true);
        store.toast('خلصنا البدائل، رجعنا من الأول');
      }
    } else if (act === 'pick-alt') {
      // Promote alternative by excluding current main.
      if (root._main) state.excluded.add(root._main.key);
      draw(true);
    } else if (act === 'wear') wearMain();
    else if (act === 'why') {
      /* v16: «ليه كده؟» — كل الأسباب وتفصيل الدرجة في ورقة عند الطلب بدل
         ما ياخدوا مساحة فوق الطقم. */
      const cur = root._main;
      if (!cur) return;
      const reasons = Array.isArray(cur.outfit.reasons) ? cur.outfit.reasons : [];
      const partsLabels = { neglect: 'إنقاذ المنسي', antiRepeat: 'منع التكرار', repeat: 'منع التكرار', color: 'تناسق الألوان', colors: 'تناسق الألوان', context: 'ملاءمة السياق', preferences: 'تفضيلاتك' };
      const parts = cur.outfit.components && typeof cur.outfit.components === 'object'
        ? Object.entries(cur.outfit.components).filter(([, v]) => typeof v === 'number') : [];
      const sheet = store.openSheet(`
        <h2 class="section-title sheet-title">ليه الطقم ده؟</h2>
        ${reasons.length ? `<ul class="stack-list">${reasons.map((r) => `<li class="tip-row">${icon('sparkle')}<span>${esc(r)}</span></li>`).join('')}</ul>`
          : '<p class="muted">الاقتراح اتبنى على القطع النظيفة الأقل لبسًا، من غير أسباب إضافية.</p>'}
        ${parts.length ? `<div class="section-head"><h3 class="field-label">تفصيل الدرجة</h3></div>
          <div class="card">${parts.map(([k, v]) => `<div class="list-row"><span class="grow">${esc(partsLabels[k] || k)}</span><strong class="num">${Math.round(v)}</strong></div>`).join('')}</div>` : ''}
        <p class="hint">الدرجة بتتحسب من أوزانك في الإعدادات، وبتتغير كل يوم حسب اللي اتلبس.</p>
        <div class="sheet-actions"><button type="button" class="btn btn-secondary btn-block" data-why-close>تمام</button></div>`);
      sheet.el.querySelector('[data-why-close]').addEventListener('click', () => sheet.close());
    } else if (act === 'fb') {
      const feedback = { ...(store.settings.feedback || {}) };
      feedback[key] = feedback[key] === btn.dataset.v ? undefined : btn.dataset.v;
      if (!feedback[key]) delete feedback[key];
      await repo.saveSetting('feedback', feedback);
      store.settings.feedback = feedback;
      draw();
      store.toast(btn.dataset.v === 'عجبني'
        ? 'تمام — هحاول أقترح أطقم زيها أكتر'
        : 'ماشي — هقلل الطقم ده في الاقتراح');
    } else if (act === 'mark-wash') markWashSheet();
    else if (act === 'save-suggestion') {
      /* v18: الاقتراح ماكانش ليه «احفظ» خالص — تقدر تحفظه كطقم باسمه. */
      const cur = root._main;
      if (!cur) return;
      const pieces = cur.pieces || [];
      const ids = pieces.map((p) => p.item.id);
      const already = store.outfits.find((o) =>
        outfitKeyOf(o.itemIds || (o.slots || []).map((s) => s.itemId) || []) === outfitKeyOf(ids));
      if (already) {
        store.toast(`الطقم ده محفوظ أصلًا باسم «${already.name}»`);
        return;
      }
      const outfit = {
        id: (crypto.randomUUID ? crypto.randomUUID() : `o-${Date.now()}`),
        name: 'طقم النهاردة',
        world: state.world,
        slots: pieces.map((p) => ({ role: p.role, itemId: p.item.id })),
        itemIds: ids, incomplete: false,
        createdAt: Date.now(), updatedAt: Date.now(),
      };
      try {
        await repo.saveOutfit(outfit);
        await store.refresh();
        store.toast('اتحفظ الطقم — تلاقيه في «الأطقم»');
      } catch { store.toast('ما اتحفظش الطقم، جرّب تاني'); }
    } else if (act === 'build-around') {
      const item = store.items.find((i) => i.id === id);
      if (item) { state.world = wid(item); state.locked = new Set([id]); state.excluded.clear(); draw(true); window.scrollTo(0, 0); }
    } else if (act === 'dismiss-forgotten') {
      const item = store.items.find((i) => i.id === id);
      if (item) {
        const until = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
        await repo.saveItem({ ...item, neglectDismissedUntil: until, updatedAt: Date.now() });
        await store.refresh(); draw();
      }
    } else if (act === 'show-role') {
      nav.go('wardrobe', { world: state.world, role: btn.dataset.role });
    }
  });

  draw(!!params.locked);
}
