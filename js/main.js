// main.js — app shell + store for «الدولاب» (wardrobe PWA, Arabic RTL, on-device only)
// Architecture: store={items,outfits,wearLog,rules,settings,photoIds,refresh,toast,
//   confirm,openSheet,photoUrl,fillPhotos,applyTheme}; nav={go,back};
// screens today/wardrobe/outfits/stats/settings/item/add, each render(root,store,nav,params).

import * as repo from './data/repo.js';
import { createRouter, TAB_SCREENS } from './router.js';
import * as common from './ui/common.js';
import * as animMod from './ui/anim.js';
import * as todayScreen from './ui/today.js';
import * as wardrobeScreen from './ui/wardrobe.js';
import * as itemScreen from './ui/item.js';
import * as addScreen from './ui/add.js';

// Screens owned by other workers — loaded lazily so a missing file never kills the shell.
const lazy = (path) => async () => {
  try { return await import(path); }
  catch { return { render(root) { root.innerHTML = '<div class="empty-state"><p>الشاشة دي لسه بتتبني.</p></div>'; } }; }
};
const SCREENS = {
  today: () => Promise.resolve(todayScreen),
  wardrobe: () => Promise.resolve(wardrobeScreen),
  item: () => Promise.resolve(itemScreen),
  add: () => Promise.resolve(addScreen),
  outfits: lazy('./ui/outfits.js'),
  stats: lazy('./ui/stats.js'),
  settings: lazy('./ui/settings.js'),
};

const esc = common.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- shell DOM ----------
const appEl = document.getElementById('app') || document.body;
appEl.innerHTML = `
  <header class="app-header" style="display:flex;align-items:center;gap:12px;padding:10px 16px;position:sticky;top:0;z-index:20">
    <button type="button" class="btn btn-outline" id="hdr-back" aria-label="رجوع" hidden style="min-width:48px;min-height:48px">${icon('caret-right') || '›'}</button>
    <h1 class="display-title grow" id="hdr-title" style="margin:0">اليوم</h1>
    <button type="button" class="btn btn-outline" id="hdr-search" aria-label="بحث في الدولاب" style="min-width:48px;min-height:48px">${icon('magnifying-glass') || 'بحث'}</button>
    <button type="button" class="btn btn-outline" id="hdr-settings" aria-label="الإعدادات" style="min-width:48px;min-height:48px">${icon('gear-six') || 'الإعدادات'}</button>
  </header>
  <div id="morning-banner"></div>
  <main id="screen-root" style="padding:0 16px calc(var(--nav-h) + 40px + env(safe-area-inset-bottom));max-width:720px;margin:0 auto"></main>
  <button type="button" id="fab" class="btn btn-primary" aria-label="ضيف قطعة"
    style="position:fixed;inset-inline-start:16px;bottom:calc(var(--nav-h) + 18px + env(safe-area-inset-bottom));width:60px;height:60px;border-radius:50%;z-index:30;font-size:28px;line-height:1">+</button>
  <nav class="bottom-nav" aria-label="التنقل الرئيسي">
    ${[['today', 'اليوم', 'sun'], ['wardrobe', 'الدولاب', 'coat-hanger'], ['outfits', 'الأطقم', 'stack'], ['stats', 'الإحصائيات', 'chart-bar']]
      .map(([s, label, ic]) => `<button type="button" class="nav-tab grow" data-screen="${s}" aria-label="${label}"
        style="min-height:var(--nav-h);background:none;border:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;font:inherit;color:inherit">
        <span class="icon" aria-hidden="true">${icon(ic)}</span><span class="small">${label}</span></button>`).join('')}
  </nav>
  <div id="sheet-host"></div>
  <div id="toast-host" aria-live="polite" style="position:fixed;inset-inline:16px;z-index:60;display:flex;flex-direction:column;gap:12px;pointer-events:none"></div>`;

const root = appEl.querySelector('#screen-root');
const titleEl = appEl.querySelector('#hdr-title');
const backBtn = appEl.querySelector('#hdr-back');

// ---------- store ----------
const photoCache = new Map(); // photoId -> objectURL | null
const store = {
  items: [], outfits: [], wearLog: [], rules: [], settings: {}, photoIds: [],
  today: todayKey(),

  async refresh() {
    const data = await repo.loadAll();
    store.items = data.items || [];
    store.outfits = data.outfits || [];
    store.wearLog = data.wearLog || data.wear || [];
    store.rules = data.rules || [];
    store.settings = data.settings || {};
    store.photoIds = data.photoIds || store.items.map((i) => i.photoId).filter(Boolean);
    store.today = todayKey();
    store.applyTheme();
    return store;
  },

  applyTheme() {
    const t = store.settings.theme || 'light';
    const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    if (store.settings.accent) {
      document.documentElement.style.setProperty('--accent', store.settings.accent);
      document.documentElement.style.setProperty('--primary', store.settings.accent);
      // Text on the accent must pass AA in BOTH themes: pick ink or white
      // by real contrast (dark on-primary on teal was 3.34:1 — overhaul P0).
      const lum = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0;
        const v = parseInt(m[1], 16); const f = (c) => { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
        return .2126 * f(v >> 16 & 255) + .7152 * f(v >> 8 & 255) + .0722 * f(v & 255); };
      const L = lum(store.settings.accent);
      const onAccent = (1.05 / (L + .05)) >= ((L + .05) / .07) ? '#FFFFFF' : '#1B1836';
      document.documentElement.style.setProperty('--on-primary', onAccent);
    }
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
  },

  async photoUrl(id) {
    if (!id) return null;
    if (photoCache.has(id)) return photoCache.get(id);
    let url = null;
    try {
      const rec = await repo.getPhoto(id);
      const blob = rec?.thumbBlob || rec?.blob || (rec instanceof Blob ? rec : null);
      if (blob) url = URL.createObjectURL(blob);
    } catch { url = null; }
    photoCache.set(id, url);
    return url;
  },

  // Fill every <img data-photo="id"> under rootEl from the cache/repo.
  fillPhotos(rootEl = root) {
    rootEl.querySelectorAll('img[data-photo]').forEach(async (img) => {
      const url = await store.photoUrl(img.dataset.photo);
      if (url && img.isConnected) img.src = url;
      else if (img.isConnected) img.removeAttribute('src');
    });
  },

  toast(msg, { actionLabel, onAction, ms = 4200 } = {}) {
    const host = appEl.querySelector('#toast-host');
    host.replaceChildren(); // one toast at a time, never a stack over content
    const el = document.createElement('div');
    el.className = 'card row toast-card';
    el.style.cssText = 'pointer-events:auto;align-items:center;gap:12px;padding:8px 16px;box-shadow:var(--shadow-lg)';
    el.innerHTML = `<span class="grow">${esc(msg)}</span>` +
      (actionLabel ? `<button type="button" class="btn btn-outline" data-toast-act style="min-height:48px">${esc(actionLabel)}</button>` : '') +
      `<button type="button" class="btn btn-outline" data-toast-x aria-label="اقفل التنبيه" style="min-width:48px;min-height:48px;padding-inline:8px">✕</button>`;
    host.appendChild(el);
    document.body.classList.add('toast-up'); // FAB steps aside under the toast
    let timer;
    const kill = () => {
      clearTimeout(timer); el.remove();
      if (!host.children.length) document.body.classList.remove('toast-up');
    };
    timer = setTimeout(kill, ms); // auto-dismiss always
    el.querySelector('[data-toast-x]').addEventListener('click', kill);
    el.querySelector('[data-toast-act]')?.addEventListener('click', async () => {
      kill();
      try { await onAction?.(); } catch { /* undo failures surface via refresh */ }
    });
    return kill;
  },

  confirm({ title, body = '', confirmLabel = 'تمام', cancelLabel = 'إلغاء', danger = false } = {}) {
    return new Promise((resolve) => {
      const sheet = store.openSheet(`
        <h2 class="section-title" style="margin-top:0">${esc(title)}</h2>
        ${body ? `<p>${body}</p>` : ''}
        <div class="row" style="gap:12px;margin-top:16px">
          <button type="button" class="btn ${danger ? '' : 'btn-primary'} grow" data-act="yes" style="min-height:48px;${danger ? 'background:var(--danger,#b3261e);color:#fff' : ''}">${esc(confirmLabel)}</button>
          <button type="button" class="btn btn-outline grow" data-act="no" style="min-height:48px">${esc(cancelLabel)}</button>
        </div>`);
      let done = false;
      const finish = (v) => { if (!done) { done = true; sheet.close(); resolve(v); } };
      sheet.el.querySelector('[data-act="yes"]').addEventListener('click', () => finish(true));
      sheet.el.querySelector('[data-act="no"]').addEventListener('click', () => finish(false));
      sheet.onClose = () => finish(false);
    });
  },

  openSheet(html) {
    const host = appEl.querySelector('#sheet-host');
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end';
    wrap.innerHTML = `
      <div class="sheet-backdrop" style="position:absolute;inset:0;background:rgba(0,0,0,.45)"></div>
      <section class="sheet card" role="dialog" aria-modal="true"
        style="position:relative;width:100%;max-height:88dvh;overflow:auto;border-radius:24px 24px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom))">
        <div aria-hidden="true" style="width:44px;height:5px;border-radius:99px;background:var(--border,#ccc);margin:0 auto 14px"></div>
        ${html}
      </section>`;
    host.appendChild(wrap);
    document.body.classList.add('sheet-open');
    const sheet = {
      el: wrap.querySelector('.sheet'),
      onClose: null,
      close() {
        if (!wrap.isConnected) return;
        wrap.remove();
        openSheets.splice(openSheets.indexOf(sheet), 1);
        if (!openSheets.length) document.body.classList.remove('sheet-open');
        sheet.onClose?.();
      },
    };
    wrap.querySelector('.sheet-backdrop').addEventListener('click', () => sheet.close());
    openSheets.push(sheet);
    store.fillPhotos(sheet.el);
    sheet.el.querySelector('button,input,select,textarea')?.focus({ preventScroll: true });
    return sheet;
  },
};
const openSheets = [];

// ---------- routing ----------
const TITLES = { today: 'اليوم', wardrobe: 'الدولاب', outfits: 'الأطقم', stats: 'الإحصائيات', settings: 'الإعدادات', item: 'تفاصيل القطعة', add: 'ضيف قطعة' };
let renderToken = 0;

async function renderRoute(screen, params) {
  const token = ++renderToken;
  titleEl.textContent = 'الدولاب';
  while (openSheets.length) openSheets[openSheets.length - 1].close();
  backBtn.hidden = TAB_SCREENS.includes(screen);
  appEl.querySelectorAll('.nav-tab').forEach((b) => {
    const active = b.dataset.screen === screen;
    b.setAttribute('aria-current', active ? 'page' : 'false');
    b.style.color = active ? 'var(--primary,#0a6b5e)' : '';
    b.style.fontWeight = active ? '700' : '';
  });
  window.scrollTo(0, 0);
  document.body.classList.toggle('fab-off', !['wardrobe', 'outfits'].includes(screen));

  // SCR-01 onboarding: first open, nothing saved yet.
  if (!store.settings.onboarded && store.items.length === 0 && screen !== 'add' && screen !== 'settings') {
    renderOnboarding();
    return;
  }
  renderMorningBanner(screen);

  const mod = await SCREENS[screen]();
  if (token !== renderToken) return;
  root.innerHTML = '';
  try {
    await mod.render(root, store, nav, params || {});
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="empty-state"><p>حصلت مشكلة في عرض الشاشة.</p>
      <button type="button" class="btn btn-primary" id="retry" style="min-height:48px">جرّب تاني</button></div>`;
    root.querySelector('#retry').addEventListener('click', () => renderRoute(screen, params));
  }
  store.fillPhotos(root);
}

const { nav, start } = createRouter({
  onRoute: renderRoute,
  onSheetBack: () => {
    const top = openSheets[openSheets.length - 1];
    if (top) { top.close(); return true; }
    return false;
  },
});
store.nav = nav;

// ---------- onboarding SCR-01 ----------
function renderOnboarding() {
  titleEl.textContent = 'الدولاب';
  root.innerHTML = `
    <section class="onboarding">
      <div class="anim-wrap">${anim('ANIM-01')}</div>
      <h2 class="display-title">دولابك منظم، وكل قطعة تتلبس</h2>
      <p class="muted">طقم بيتكرر وقطع بتتنسي؟ هنا كل قطعة ليها دورها.</p>
      <button type="button" class="btn btn-primary" id="ob-photo" style="min-height:52px;width:100%;margin-top:16px">صوّر أول قطعة</button>
      <p class="hint">صورك على موبايلك بس، من غير حساب.</p>
      <div class="row" style="justify-content:center;gap:12px;margin-top:8px">
        <button type="button" class="btn btn-outline" id="ob-backup" style="min-height:48px">عندي نسخة احتياطية</button>
        <button type="button" class="btn btn-outline" id="ob-skip" style="min-height:48px">تخطي</button>
      </div>
    </section>`;
  root.querySelector('#ob-photo').addEventListener('click', () => nav.go('add', { mode: 'camera' }));
  root.querySelector('#ob-backup').addEventListener('click', () => nav.go('settings', { section: 'backup' }));
  root.querySelector('#ob-skip').addEventListener('click', async () => {
    await repo.saveSetting('onboarded', true);
    await store.refresh();
    nav.go('today');
    renderRoute('today', {});
  });
}

// ---------- morning reminder: honest in-app banner only (no fake notifications) ----------
function renderMorningBanner(screen) {
  const host = appEl.querySelector('#morning-banner');
  host.innerHTML = '';
  const t = store.settings.morningReminder;
  if (!t || screen !== 'today' || store.items.length === 0) return;
  const wornToday = store.wearLog.some((w) => w.date === store.today);
  const dismissed = store.settings.morningDismissedDate === store.today;
  const [hh, mm] = String(t).split(':').map(Number);
  const now = new Date();
  const due = Number.isFinite(hh) && (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= (mm || 0)));
  if (wornToday || dismissed || !due) return;
  host.innerHTML = `<div class="card row" style="margin:8px 16px;align-items:center;gap:12px;padding:12px 16px">
      <span class="grow">طقم النهاردة جاهز، شوف اقتراح النهاردة قبل ما تلبس.</span>
      <button type="button" class="btn btn-outline" id="mb-x" aria-label="اقفل التذكير" style="min-width:48px;min-height:48px">✕</button>
    </div>`;
  host.querySelector('#mb-x').addEventListener('click', async () => {
    host.innerHTML = '';
    await repo.saveSetting('morningDismissedDate', store.today);
    store.settings.morningDismissedDate = store.today;
  });
}

// ---------- laundry auto-return (FLOW-06 / ALG-50) ----------
async function laundryReturnCheck() {
  const now = Date.now();
  const back = store.items.filter((i) =>
    (i.statusId || i.status) === 'washing' && i.statusUntil && i.statusUntil <= now);
  if (!back.length) return;
  for (const item of back) {
    await repo.saveItem({ ...item, status: 'clean', statusId: 'clean', statusUntil: null, updatedAt: now });
  }
  await store.refresh();
  store.toast(back.length === 1
    ? `رجع من الغسيل: ${back[0].name}`
    : `رجع من الغسيل: ${back.length} قطع (${back.map((i) => i.name).join('، ')})`);
  renderRoute(nav.current.screen, nav.current.params);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') laundryReturnCheck();
});

// ---------- header / nav / FAB wiring ----------
backBtn.addEventListener('click', () => nav.back());
appEl.querySelector('#hdr-search').addEventListener('click', () => nav.go('wardrobe', { focus: 'search' }));
appEl.querySelector('#hdr-settings').addEventListener('click', () => nav.go('settings'));
appEl.querySelectorAll('.nav-tab').forEach((b) =>
  b.addEventListener('click', () => nav.go(b.dataset.screen)));

appEl.querySelector('#fab').addEventListener('click', () => {
  const sheet = store.openSheet(`
    <h2 class="section-title" style="margin-top:0">ضيف قطعة</h2>
    <div style="display:grid;gap:12px">
      <button type="button" class="btn btn-primary" data-mode="camera" style="min-height:56px">${icon('camera')} صوّر قطعة</button>
      <button type="button" class="btn btn-outline" data-mode="gallery" style="min-height:56px">${icon('image-square')} من المعرض</button>
      <button type="button" class="btn btn-outline" data-mode="manual" style="min-height:56px">إضافة يدوية من غير صورة</button>
    </div>
    <p class="hint">الصور بتتعالج على موبايلك بس، وما بتطلعش بره الجهاز.</p>`);
  sheet.el.querySelectorAll('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => { sheet.close(); nav.go('add', { mode: b.dataset.mode }); }));
});

// FAB yields while scrolling down (never sits on text/actions), returns on
// scroll up or near the top. Content keeps 120px+ bottom padding regardless.
{
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    document.body.classList.toggle('fab-hidden', y > 140 && y > lastY + 4);
    if (y < lastY - 4 || y <= 140) document.body.classList.remove('fab-hidden');
    lastY = y;
  }, { passive: true });
}

// ---------- boot ----------
(async () => {
  try {
    await store.refresh();
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="empty-state"><p>ما قدرناش نفتح بيانات الدولاب على الجهاز.</p>
      <p class="muted small">جرّب تقفل التطبيق وتفتحه تاني. لو عندك نسخة احتياطية تقدر تستوردها من الإعدادات.</p>
      <button type="button" class="btn btn-primary" id="boot-retry" style="min-height:48px">جرّب تاني</button></div>`;
    root.querySelector('#boot-retry').addEventListener('click', () => location.reload());
    return;
  }
  await laundryReturnCheck();
  start();
})();

export { store, nav };

// PWA: offline shell (secure contexts only; file:// simply skips)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
