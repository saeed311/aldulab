// ui/today.js — SCR-03 شاشة اليوم + SCR-04 ورقة تبديل قطعة
// World chips, weather, occasion, suggestion card (ANIM-12), garment-label pieces,
// score+reasons, wear/undo/needs-wash, another outfit, lock/swap, forgotten entry,
// missing-role honest card, empty ANIM-10, 👍/👎 feedback in settings.feedback.

import * as repo from '../data/repo.js';
import * as suggestMod from '../domain/suggest.js';
import * as common from './common.js';
import * as animMod from './anim.js';

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const suggestOutfits = suggestMod.suggestOutfits || (() => ({ outfits: [], missing: [] }));
const outfitKeyOf = suggestMod.outfitKey || ((ids) => [...ids].sort().join('|'));

const wid = (i) => i.worldId || i.world;
const sid = (i) => i.statusId || i.status;

function definitions(store) {
  const d = store.settings.definitions || store.definitions || {};
  const list = (kind, fallback) => {
    const arr = Array.isArray(d) ? d.filter((x) => x.kind === kind && !x.archived)
      : (d[kind] || d[kind + 's'] || []);
    const norm = (arr || []).filter((x) => x && !x.archived)
      .map((x) => ({ id: x.id, label: x.labelAr || x.label || x.name || x.id, icon: x.icon }));
    return norm.length ? norm : fallback;
  };
  return {
    worlds: list('world', [
      { id: 'outing', label: 'خروج' }, { id: 'home', label: 'بيت' },
      { id: 'inner', label: 'داخلي' }, { id: 'sport', label: 'ترنجات ورياضي' },
    ]),
    occasions: list('occasion', [
      { id: 'normal', label: 'عادي' }, { id: 'university_work', label: 'جامعة وشغل' }, { id: 'occasion', label: 'مناسبة' },
    ]),
  };
}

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
  if (Array.isArray(res)) return { outfits: res, missing: [], message: null };
  return {
    outfits: res?.outfits || res?.suggestions || [],
    missing: res?.missing || res?.missingRoles || [],
    message: res?.message || res?.error || null,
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

  const dateLabel = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

  function forgotten() {
    const periods = store.settings.neglectDays || { outing: 21, home: 14, inner: 10, sport: 14 };
    return store.items
      .filter((i) => sid(i) === 'clean' && !(i.neglectDismissedUntil && i.neglectDismissedUntil > store.today))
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

  function inkFor(hex) { const h = String(hex || '#888').replace('#',''); if (h.length < 6) return '#fff';
    const [r,g,b] = [0,2,4].map((i) => parseInt(h.slice(i,i+2),16)/255);
    const lum = 0.2126*r + 0.7152*g + 0.0722*b; return lum > 0.62 ? '#25224D' : '#fff'; }
  function pieceHtml({ item, role }) {
    const locked = state.locked.has(item.id);
    return `<div class="piece" data-item="${esc(item.id)}" style="text-align:center;min-width:96px;flex:1">
      <button type="button" class="tile" data-act="piece" data-id="${esc(item.id)}"
        aria-label="${esc(item.name)}${locked ? '، مقفولة' : ''}. لمس للقفل أو فك القفل"
        style="width:100%;min-height:48px;padding:0;background:none;border:0;font:inherit;color:inherit;cursor:pointer">
        <span class="tile-photo" style="display:block">${item.photoId
          ? `<img data-photo="${esc(item.photoId)}" alt="${esc(item.name)}">`
          : common.garmentArt(item)}</span>
      </button>
      <div class="small" style="margin-top:6px">${esc(ROLE_LABEL[role] || role || '')}</div>
      <div class="today-piece-name">${esc(item.name)} ${locked ? `<span aria-label="مقفولة">${icon('lock-simple')}</span>` : ''}</div>
      <div class="row" style="justify-content:center;gap:8px;margin-top:auto;padding-top:8px;flex-wrap:nowrap">
        <button type="button" class="btn btn-outline small" data-act="lock" data-id="${esc(item.id)}" style="min-height:48px;flex:1;min-width:0;padding-inline:4px">${locked ? 'فك القفل' : 'اقفلها'}</button>
        <button type="button" class="btn btn-outline small" data-act="swap" data-id="${esc(item.id)}" data-role="${esc(role || '')}" style="min-height:48px;flex:1;min-width:0;padding-inline:4px" ${locked ? 'disabled' : ''}>بدّل</button>
      </div>
    </div>`;
  }

  function draw(reveal = false) {
    const worldItems = store.items.filter((i) => wid(i) === state.world && sid(i) !== 'archived');
    const chips = (list, cur, act) => `<div class="chip-row" role="group">
      ${list.map((x) => `<button type="button" class="chip" data-act="${act}" data-id="${esc(x.id)}"
        aria-pressed="${x.id === cur}">${esc(x.label)}</button>`).join('')}</div>`;

    let body = '';
    if (store.items.length === 0) {
      body = `<div class="empty-state"><div class="anim-wrap">${anim('ANIM-10')}</div>
        <p>لسه ما فيش قطع هنا.</p>
        <button type="button" class="btn btn-primary" data-act="add" style="min-height:52px">صوّر أول قطعة</button></div>`;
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
        body += `<div class="card" role="alert"><p>القطعة المقفولة «${esc(lockedBad[0].name)}» مش نظيفة دلوقتي، فك القفل أو اختار غيرها.</p>
          <button type="button" class="btn btn-outline" data-act="unlock-all" style="min-height:48px">فك كل الأقفال</button></div>`;
      } else if (result.message && !main) {
        body += `<div class="card"><p>${esc(result.message)}</p>
          <button type="button" class="btn btn-primary" data-act="retry" style="min-height:48px">جرّب تاني</button></div>`;
      } else if (!main) {
        body += `<div class="empty-state"><div class="anim-wrap">${anim('ANIM-10')}</div>
          <p>${worldItems.length ? 'ما فيش طقم كامل يطلع من القطع النظيفة في العالم ده دلوقتي.' : 'ما فيش قطع في العالم ده لسه.'}</p>
          <button type="button" class="btn btn-primary" data-act="add" style="min-height:52px">ضيف قطعة</button></div>`;
      } else {
        const pieces = piecesOf(main, store);
        const key = main.key || outfitKeyOf(pieces.map((p) => p.item.id));
        const reasons = Array.isArray(main.reasons) ? main.reasons : (main.reason ? [main.reason] : []);
        const score = typeof main.score === 'number' ? main.score : null;
        const worn = state.wornKey === key;
        const fb = (store.settings.feedback || {})[key];
        body += `
        <article class="card label-card ${reveal ? 'swap-in' : ''}" aria-label="طقم النهاردة المقترح">
          ${reveal ? `<div class="anim-wrap">${anim('ANIM-12')}</div>` : ''}
          <div class="stitch" aria-hidden="true"></div>
          <div class="piece-row" style="display:flex;gap:12px;flex-wrap:wrap">${pieces.map(pieceHtml).join('')}</div>
          ${score != null ? `<p class="num" style="margin-top:12px">درجة الاقتراح: <strong>${score.toFixed(1)}</strong> من 100</p>` : ''}
          ${reasons.map((r) => `<p class="muted">${esc(r)}</p>`).join('')}
          ${main.incomplete || result.missing.length ? '' : ''}
          <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:12px">
            <button type="button" class="btn btn-primary grow" data-act="wear" data-key="${esc(key)}" style="min-height:52px" ${worn ? 'disabled' : ''}>
              ${worn ? 'اتلبس النهاردة ✓' : 'لبسته النهاردة'}</button>
            <button type="button" class="btn btn-outline grow" data-act="another" data-key="${esc(key)}" style="min-height:52px">${icon('shuffle')} طقم تاني</button>
          </div>
          <div class="row" style="gap:12px;align-items:center;margin-top:8px">
            <span class="small muted">الطقم ده عجبك؟</span>
            <button type="button" class="btn btn-outline" data-act="fb" data-v="عجبني" data-key="${esc(key)}" aria-pressed="${fb === 'عجبني'}" aria-label="عجبني" style="min-width:48px;min-height:48px;${fb === 'عجبني' ? 'outline:2px solid var(--primary,#0a6b5e)' : ''}">عجبني</button>
            <button type="button" class="btn btn-outline" data-act="fb" data-v="ما عجبنيش" data-key="${esc(key)}" aria-pressed="${fb === 'ما عجبنيش'}" aria-label="ما عجبنيش" style="min-width:48px;min-height:48px;${fb === 'ما عجبنيش' ? 'outline:2px solid var(--primary,#0a6b5e)' : ''}">ما عجبنيش</button>
          </div>
        </article>`;
        if (alts.length) {
          body += `<h3 class="section-title">بدائل تانية</h3>` + alts.slice(0, 2).map((alt) => {
            const ap = piecesOf(alt, store);
            const ak = alt.key || outfitKeyOf(ap.map((p) => p.item.id));
            const ar = Array.isArray(alt.reasons) ? alt.reasons[0] : alt.reason;
            return `<div class="card row" style="align-items:center;gap:12px">
              <div class="grow"><div>${ap.map((p) => esc(p.item.name)).join(' + ')}</div>
              ${ar ? `<div class="muted small">${esc(ar)}</div>` : ''}
              ${typeof alt.score === 'number' ? `<div class="num small">الدرجة ${alt.score.toFixed(1)}</div>` : ''}</div>
              <button type="button" class="btn btn-outline" data-act="pick-alt" data-key="${esc(ak)}" style="min-height:48px">اختار ده</button>
            </div>`;
          }).join('');
        }
        root._alts = alts;
        root._main = { outfit: main, pieces, key };
      }

      // Missing-role honest card (never invent a substitute).
      for (const m of result.missing || []) {
        const role = m.role || m;
        const label = ROLE_LABEL[role] || m.label || role;
        body += `<div class="card" role="note" style="border-style:dashed">
          <p><strong>ناقص ${esc(label)}</strong>${m.reason ? `: ${esc(m.reason)}` : ' عشان الطقم يكمل.'}</p>
          <div class="row" style="gap:12px;flex-wrap:wrap">
            <button type="button" class="btn btn-outline" data-act="show-role" data-role="${esc(role)}" style="min-height:48px">اعرض القطع</button>
            <button type="button" class="btn btn-outline" data-act="add" style="min-height:48px">ضيف قطعة</button>
          </div></div>`;
      }
    }

    const forg = forgotten();
    const forgHtml = forg.length ? `<h3 class="section-title">منسيات تستاهل فرصة</h3>` + forg.map(({ item, days, never, ageDays, ratio }) => `
      <div class="card row" style="align-items:center;gap:12px">
        ${item.photoId ? `<img data-photo="${esc(item.photoId)}" alt="" style="width:56px;height:72px;object-fit:cover;border-radius:12px">`
          : `<span style="width:56px;flex:none">${common.garmentArt(item)}</span>`}
        <div class="grow"><div>${esc(item.name)} ${ratio >= 2 ? '<span class="badge">منسية من زمان</span>' : ''}</div>
          <div class="muted small">${never ? `لسه ما اتلبستش من يوم ما ضفتها من ${ageDays} يوم` : `ما اتلبستش من ${days} يوم`}</div></div>
        <button type="button" class="btn btn-primary" data-act="build-around" data-id="${esc(item.id)}" style="min-height:48px">ابنِ طقمًا حولها</button>
        <button type="button" class="btn btn-outline" data-act="dismiss-forgotten" data-id="${esc(item.id)}" aria-label="أجّل تنبيه ${esc(item.name)} أسبوع" style="min-width:48px;min-height:48px">بعدين</button>
      </div>`).join('') : '';

    root.innerHTML = `
      <p class="muted small" style="margin:4px 0 8px">${esc(dateLabel)}</p>
      ${chips(worlds, state.world, 'world')}
      <div class="row" style="gap:12px;align-items:center;margin-top:2px">
        <span class="small muted" style="flex:0 0 56px;font-weight:700">الجو</span>
        <div class="grow" style="min-width:0">${chips(WEATHERS, state.weather, 'weather')}</div>
      </div>
      <div class="row" style="gap:12px;align-items:center">
        <span class="small muted" style="flex:0 0 56px;font-weight:700">المناسبة</span>
        <div class="grow" style="min-width:0">${chips(defs.occasions, state.occasion, 'occasion')}</div>
      </div>
      <div style="height:12px"></div>
      ${body}
      ${forgHtml}`;
    store.fillPhotos(root);
  }

  async function wearMain() {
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
    host.innerHTML = `<div class="anim-wrap" style="text-align:center">${anim('ANIM-11')}</div>`;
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
    // Needs-wash prompt (ignorable).
    const sheet = store.openSheet(`
      <h2 class="section-title" style="margin-top:0">يبقى نظيف ولا يحتاج غسيل؟</h2>
      <p class="muted">اختار القطع اللي هتحتاج غسيل بعد لبس النهاردة، أو اقفل الورقة وسيبها نظيفة.</p>
      <div style="display:grid;gap:12px">
        ${cur.pieces.map((p) => `<button type="button" class="btn btn-outline" data-wash="${esc(p.item.id)}" aria-pressed="false" style="min-height:52px;text-align:start">${esc(p.item.name)} — نظيفة</button>`).join('')}
      </div>
      <button type="button" class="btn btn-primary" data-done style="min-height:52px;width:100%;margin-top:12px">تمام</button>`);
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
      <h2 class="section-title" style="margin-top:0">بدّل ${esc(ROLE_LABEL[role] || current?.name || 'القطعة')}</h2>
      <div class="list-row row" style="align-items:center;gap:12px;min-height:56px">
        <span class="grow">${esc(current?.name || '')}</span><span class="badge">الحالية</span>
      </div>
      ${alts.length ? alts.map(({ i, s }) => `
        <div class="list-row row" style="align-items:center;gap:12px;min-height:56px">
          ${i.photoId ? `<img data-photo="${esc(i.photoId)}" alt="" style="width:44px;height:56px;object-fit:cover;border-radius:8px">`
            : `<span style="width:44px;height:56px;border-radius:8px;background:${esc(i.colorHex || '#ccc')};flex:none"></span>`}
          <div class="grow"><div>${esc(i.name)}</div>
            <div class="muted small">${s.count === 0 ? 'لسه ما اتلبستش' : s.days === 0 ? 'اتلبست النهاردة' : `أقل لبسًا من ${s.days} يوم`}</div></div>
          <button type="button" class="btn btn-outline" data-pick="${esc(i.id)}" style="min-height:48px">بدّل بيها</button>
          <button type="button" class="btn btn-outline" data-pick-lock="${esc(i.id)}" style="min-height:48px">اقفل دي</button>
        </div>`).join('')
      : `<p>ما فيش بديل نظيف للدور ده.</p>
         <button type="button" class="btn btn-outline" data-show-washing style="min-height:48px">اعرض اللي في الغسيل</button>`}`);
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
    else if (act === 'add') nav.go('add', { mode: 'camera' });
    else if (act === 'retry') draw(true);
    else if (act === 'unlock-all') { state.locked.clear(); draw(true); }
    else if (act === 'lock' || act === 'piece') {
      state.locked.has(id) ? state.locked.delete(id) : state.locked.add(id);
      draw();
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
    else if (act === 'fb') {
      const feedback = { ...(store.settings.feedback || {}) };
      feedback[key] = feedback[key] === btn.dataset.v ? undefined : btn.dataset.v;
      if (!feedback[key]) delete feedback[key];
      await repo.saveSetting('feedback', feedback);
      store.settings.feedback = feedback;
      draw();
      store.toast(btn.dataset.v === 'عجبني' ? 'اتسجل إن الطقم عجبك' : 'اتسجل إن الطقم ما عجبكش');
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
