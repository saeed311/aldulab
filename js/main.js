// main.js — app shell + store for «الدولاب» v11 (Arabic RTL, on-device only)
// The shell markup lives ONCE in index.html; this file only wires it.
// Architecture: store={items,outfits,wearLog,rules,settings,photoIds,today,
//   refresh,applyTheme,setSound,soundOn,toast,confirm,openSheet,photoUrl,
//   fillPhotos,nav}; nav={go,back,replace,current};
// screens today/wardrobe/outfits/stats/settings/item/add,
// each render(root,store,nav,params). Header owns the screen title;
// screens must not repeat it. See css/components.css class catalog.

import * as repo from './data/repo.js';
import { createRouter, TAB_SCREENS } from './router.js';
import * as common from './ui/common.js';
import * as animMod from './ui/anim.js';
import * as motion from './ui/motion.js';
import { initGarmentTilt } from './ui/garment-3d.js';
import * as sound from './ui/sound.js';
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

const esc = common.esc;
const icon = common.icon;
const anim = animMod.anim;

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- shell DOM (static in index.html) ----------
let root = document.getElementById('screen-root');
const titleEl = document.getElementById('hdr-title');
const backBtn = document.getElementById('hdr-back');
const utilityBtn = document.getElementById('hdr-utility');
const fabBtn = document.getElementById('fab');
const indicator = document.getElementById('nav-indicator');
const navTabs = [...document.querySelectorAll('.nav-tab')];

// ---------- accent derivation (accent family ONLY, never --primary) ----------
const THEME_BG = { light: '#EDE3CF', dark: '#100E1A' };
const THEME_SURFACE = { light: '#FFFDF8', dark: '#262141' };
function parseHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [v >> 16 & 255, v >> 8 & 255, v & 255];
}
const toHex = (rgb) => '#' + rgb.map((v) =>
  Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0))
    : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  const seg = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return seg.map((v) => (v + m) * 255);
}
function deriveAccent(hex, dark) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const [h, s, l] = rgbToHsl(rgb);
  const bg = dark ? THEME_BG.dark : THEME_BG.light;
  // Text-safe accent: step lightness until >= 4.5:1 on the theme bg.
  let textL = l;
  for (let i = 0; i < 40; i++) {
    if (common.contrastRatio(toHex(hslToRgb([h, s, textL])), bg) >= 4.5) break;
    textL += dark ? .02 : -.02;
    if (textL < 0 || textL > 1) { textL = Math.min(1, Math.max(0, textL)); break; }
  }
  const accent = toHex(hslToRgb([h, s, textL]));
  const bright = toHex(hslToRgb([h, Math.max(s, .45), .52]));
  const onAccent = common.contrastRatio(bright, '#2A1D00')
    >= common.contrastRatio(bright, '#FFFFFF') ? '#2A1D00' : '#FFFFFF';
  const surf = parseHex(dark ? THEME_SURFACE.dark : THEME_SURFACE.light);
  const softRgb = rgb.map((v, i) => v * .16 + surf[i] * .84);
  const soft = toHex(softRgb);
  /* v15: the accent text is not only drawn on the page background — badges
     put it on --accent-soft. Step lightness again until the text is >= 4.5:1
     against BOTH, otherwise a custom accent rendered 3.4:1 badges in dark. */
  let accentFinal = accent;
  let lFinal = textL;
  for (let i = 0; i < 40; i++) {
    if (common.contrastRatio(accentFinal, soft) >= 4.5) break;
    lFinal += dark ? .02 : -.02;
    if (lFinal < 0 || lFinal > 1) break;
    accentFinal = toHex(hslToRgb([h, s, lFinal]));
  }
  return { accent: accentFinal, bright, onAccent, soft };
}

// ---------- store ----------
const photoCache = new Map(); // photoId -> objectURL | null
const openSheets = [];
let sheetSeq = 0;
const store = {
  items: [], outfits: [], wearLog: [], rules: [], settings: {}, photoIds: [],
  today: todayKey(),
  accentPresets: common.ACCENT_PRESETS,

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

  /* Theme + accent. The user accent changes the --accent family ONLY;
     --primary/--on-primary always come from tokens (legacy inline
     overrides from older settings code are cleared here). The saffron
     default uses exact token values (no inline vars). */
  applyTheme() {
    const t = store.settings.theme || 'light';
    const dark = t === 'dark'
      || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    const doc = document.documentElement;
    doc.dataset.theme = dark ? 'dark' : 'light';
    doc.lang = 'ar';
    doc.dir = 'rtl';
    doc.style.removeProperty('--primary');
    doc.style.removeProperty('--on-primary');
    const accent = String(store.settings.accent || '').toLowerCase();
    const derived = accent && accent !== common.DEFAULT_ACCENT.toLowerCase()
      ? deriveAccent(accent, dark) : null;
    if (derived) {
      doc.style.setProperty('--accent', derived.accent);
      doc.style.setProperty('--accent-bright', derived.bright);
      doc.style.setProperty('--on-accent', derived.onAccent);
      doc.style.setProperty('--accent-soft', derived.soft);
    } else {
      for (const v of ['--accent', '--accent-bright', '--on-accent', '--accent-soft']) {
        doc.style.removeProperty(v);
      }
    }
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.content = dark ? THEME_BG.dark : THEME_BG.light;
    });
    sound.setSoundEnabled(store.settings.sound === true);
  },

  /* Sound toggle plumbing: settings screen calls store.setSound(bool)
     (or saves 'sound' then applyTheme). Default off, opt-in only. */
  get soundOn() { return store.settings.sound === true; },
  async setSound(on) {
    store.settings.sound = on === true;
    await repo.saveSetting('sound', store.settings.sound);
    sound.setSoundEnabled(store.settings.sound);
    if (store.settings.sound) sound.tick(); // audible confirmation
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

  toast(msg, { actionLabel, onAction, ms = 4200, success = false } = {}) {
    const host = document.getElementById('toast-host');
    /* v17: توست جديد ميحذفش القديم في نفس الفريم — القديم بيطلع بحركة
       الخروج زي كل طبقة تانية، والجديد بيستقر مكانه. */
    [...host.children].forEach((prev) =>
      motion.exitOverlay(prev, 'closing', motion.DUR.toastOut));
    const el = document.createElement('div');
    el.className = 'toast toast-card';
    el.innerHTML = `<span class="toast-msg">${esc(msg)}</span>` +
      (actionLabel ? `<button type="button" class="toast-action" data-toast-act>${esc(actionLabel)}</button>` : '') +
      `<button type="button" class="toast-close" data-toast-x aria-label="اقفل التنبيه">${icon('x', 'icon-20')}</button>`;
    host.appendChild(el);
    document.body.classList.add('toast-up'); // FAB steps aside under the toast
    if (success) sound.success();
    let timer;
    let killed = false;
    const kill = () => {
      if (killed) return;
      killed = true;
      clearTimeout(timer);
      motion.exitOverlay(el, 'closing', motion.DUR.toastOut).then(() => {
        if (!host.children.length) document.body.classList.remove('toast-up');
      });
    };
    /* v15 a11y: an undo toast must not vanish while the user is aiming at
       it. Hover/focus pause the countdown; an action toast gets a longer
       base window so keyboard and screen-reader users can reach «تراجع». */
    const base = actionLabel ? Math.max(ms, 8000) : ms;
    const arm = () => { if (!killed) { clearTimeout(timer); timer = setTimeout(kill, base); } };
    arm();
    const hold = () => clearTimeout(timer);
    el.addEventListener('pointerenter', hold);
    el.addEventListener('pointerleave', arm);
    el.addEventListener('focusin', hold);
    el.addEventListener('focusout', arm);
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
        <h2 class="sheet-title">${esc(title)}</h2>
        ${body ? `<p>${body}</p>` : ''}
        <div class="sheet-actions">
          <button type="button" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" data-act="yes">${esc(confirmLabel)}</button>
          <button type="button" class="btn btn-secondary" data-act="no">${esc(cancelLabel)}</button>
        </div>`);
      let done = false;
      const finish = (v) => { if (!done) { done = true; sheet.close(); resolve(v); } };
      sheet.el.querySelector('[data-act="yes"]').addEventListener('click', () => finish(true));
      sheet.el.querySelector('[data-act="no"]').addEventListener('click', () => finish(false));
      sheet.onClose = () => finish(false);
    });
  },

  openSheet(html) {
    const host = document.getElementById('sheet-host');
    const opener = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap opening';
    // Backdrop must not swallow/close on a fast tap aimed at a sheet
    // row still sliding in (340ms sheet-in animation).
    setTimeout(() => wrap.classList.remove('opening'), 360);
    const sheetId = `sheet-${++sheetSeq}`;
    wrap.innerHTML = `
      <div class="sheet-backdrop"></div>
      <section class="sheet" role="dialog" aria-modal="true" id="${sheetId}" tabindex="-1">
        <div class="sheet-handle" aria-hidden="true"></div>
        <button type="button" class="icon-btn sheet-x" data-sheet-x aria-label="اقفل">
          <svg class="icon" aria-hidden="true" focusable="false"><use href="#i-x"/></svg>
        </button>
        ${html}
      </section>`;
    host.appendChild(wrap);
    const sheetEl = wrap.querySelector('.sheet');
    /* v15 a11y: every sheet names itself from its own heading, and the
       background is inert so Tab can never reach the nav/FAB behind it. */
    const heading = sheetEl.querySelector('h1, h2, h3, .sheet-title');
    if (heading) {
      heading.id = heading.id || `${sheetId}-title`;
      sheetEl.setAttribute('aria-labelledby', heading.id);
    } else {
      sheetEl.setAttribute('aria-label', 'نافذة');
    }
    const shell = document.getElementById('app');
    if (shell) shell.setAttribute('inert', '');
    document.body.classList.add('sheet-open');
    let closing = false;
    const sheet = {
      el: sheetEl,
      onClose: null,
      close() {
        if (closing || !wrap.isConnected) return Promise.resolve();
        closing = true;
        const i = openSheets.indexOf(sheet);
        if (i >= 0) openSheets.splice(i, 1);
        if (!openSheets.length) {
          document.body.classList.remove('sheet-open');
          if (shell) shell.removeAttribute('inert');
        }
        sheet.onClose?.();
        opener?.focus?.({ preventScroll: true });
        return motion.exitOverlay(wrap, 'closing', motion.DUR.sheetOut);
      },
    };
    wrap.querySelector('.sheet-backdrop').addEventListener('click', () => sheet.close());
    /* v18: زر إغلاق ظاهر في كل ورقة — قبل كده كان الضغط على الخلفية أو
       رجوع النظام بس، وواحد مش عارف يطلع من ورقة الأيقونات. */
    wrap.querySelector('[data-sheet-x]')?.addEventListener('click', () => sheet.close());
    /* Focus trap: Tab/Shift+Tab cycle inside the top sheet only. */
    wrap.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = [...sheetEl.querySelectorAll(
        'button:not([disabled]), [href], input:not([type="hidden"]):not([disabled]),'
        + ' select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((el) => !/^(svg|use|path)$/i.test(el.tagName))
        .filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) { e.preventDefault(); sheetEl.focus({ preventScroll: true }); return; }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !sheetEl.contains(active))) {
        e.preventDefault(); last.focus({ preventScroll: true });
      } else if (!e.shiftKey && (active === last || !sheetEl.contains(active))) {
        e.preventDefault(); first.focus({ preventScroll: true });
      }
    });
    openSheets.push(sheet);
    store.fillPhotos(sheet.el);
    sheet.el.querySelector('button,input,select,textarea')?.focus({ preventScroll: true });
    return sheet;
  },
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openSheets.length) {
    openSheets[openSheets.length - 1].close();
  }
});

// ---------- routing + shell state ----------
const TITLES = {
  today: 'اليوم', wardrobe: 'الدولاب', outfits: 'الأطقم', stats: 'الإحصائيات',
  settings: 'الإعدادات', item: 'تفاصيل القطعة', add: 'ضيف قطعة',
};
/* ONE utility max: settings gear on today, search on wardrobe, edit pencil
   on an item (v18: التعديل في الهيدر بدل ما يكون تحت الشاشة)، none else. */
const UTILITY = {
  today: { icon: 'gear-six', label: 'الإعدادات' },
  wardrobe: { icon: 'magnifying-glass', label: 'دوّر في الدولاب' },
  item: { icon: 'pencil-simple', label: 'عدّل القطعة' },
};
let renderToken = 0;
let prevScreen = null;
let currentSettingsMod = null; // v18: موديول الإعدادات لزرار الرجوع خطوة-خطوة
let lastTab = 'today';
let currentScreen = 'today';

function positionIndicator(animate = true) {
  const tab = navTabs.find((b) => b.dataset.screen === lastTab) || navTabs[0];
  if (!tab || !indicator) return;
  const inner = tab.parentElement;
  if (!tab.offsetWidth || !inner) return; // hidden (onboarding) — nothing to place
  if (!animate) indicator.style.transition = 'none';
  indicator.style.transform = 'none'; // measure without the previous transform
  const wide = matchMedia('(min-width: 768px)').matches;
  if (wide) {
    /* Tablet rail: the 3px thread sits against the rail edge, level with
       the active item (it used to pin to the top of the whole rail). */
    const x = tab.offsetLeft - 0; // rail items start at the rail's inline edge
    const y = tab.offsetTop + (tab.offsetHeight - 44) / 2;
    indicator.style.transform = `translate(${x}px, ${y}px)`;
  } else {
    const x = tab.offsetLeft + (tab.offsetWidth - 44) / 2;
    indicator.style.transform = `translateX(${x}px)`;
  }
  if (!animate) requestAnimationFrame(() => { indicator.style.transition = ''; });
}

function applyShell(screen, onboarding) {
  currentScreen = screen;
  document.body.classList.toggle('onboarding', onboarding);
  titleEl.textContent = onboarding ? 'الدولاب' : (TITLES[screen] || 'الدولاب');
  backBtn.hidden = onboarding || TAB_SCREENS.includes(screen);
  const util = onboarding ? null : UTILITY[screen];
  utilityBtn.hidden = !util;
  if (util) {
    utilityBtn.setAttribute('aria-label', util.label);
    utilityBtn.querySelector('use').setAttribute('href', `#i-${util.icon}`);
  }
  if (TAB_SCREENS.includes(screen)) lastTab = screen;
  navTabs.forEach((b) => b.setAttribute('aria-current',
    b.dataset.screen === lastTab ? 'page' : 'false'));
  positionIndicator();
  const fabScreens = ['wardrobe', 'outfits'];
  const fabOff = onboarding || !fabScreens.includes(screen);
  document.body.classList.toggle('fab-off', fabOff);
  /* v18: زر مخفي بصريًا لازم يخرج من الـTab order كمان */
  fabBtn.tabIndex = fabOff ? -1 : 0;
  fabBtn.setAttribute('aria-label',
    screen === 'outfits' ? 'اعمل طقم جديد' : 'ضيف قطعة');
}

async function renderRoute(screen, params) {
  const token = ++renderToken;
  while (openSheets.length) openSheets[openSheets.length - 1].close();
  const onboarding = !store.settings.onboarded && store.items.length === 0
    && screen !== 'add' && screen !== 'settings';
  const kind = motion.routeKind(prevScreen, screen, TAB_SCREENS);
  const cameFrom = prevScreen;
  prevScreen = screen;

  const update = async () => {
    /* ROOT-CAUSE FIX (v12): #screen-root is persistent, and screens attach
       delegated listeners to it (today/wardrobe addEventListener, add/item
       root.onclick). Without disposal every revisit stacked another handler:
       one «لبسته» tap recorded 4 wears and opened 4 sheets, so «إلغاء»
       needed a tap per stacked layer, and stale handlers fired on other
       screens. A fresh root node per route discards ALL prior listeners. */
    const fresh = root.cloneNode(false);
    root.replaceWith(fresh);
    root = fresh;
    applyShell(screen, onboarding);
    window.scrollTo(0, 0);
    /* v15 a11y: give the new screen the focus so screen readers and
       keyboard users land at the top of the content instead of on <body>. */
    root.focus({ preventScroll: true });
    if (onboarding) { renderOnboarding(); return; }
    renderMorningBanner(screen);
    const mod = await SCREENS[screen]();
    if (token !== renderToken) return;
    root.innerHTML = '';
    try {
      await mod.render(root, store, nav, params || {});
      /* v18: فتح الإعدادات من الجير/التاب بيبدأ من القائمة دايمًا — قبل كده
         كان بيفتح آخر قسم زاره المستخدم ويفضل عالق فيه بلا طريق رجوع واضح. */
      if (screen === 'settings') {
        currentSettingsMod = mod;
        if (cameFrom !== 'settings' && !params?.section && !params?.flexSection
          && mod.goHub && !mod.atHub?.()) mod.goHub();
      }
    } catch (err) {
      console.error(err);
      root.innerHTML = `<div class="empty-state"><p>حصلت مشكلة في عرض الشاشة.</p>
        <button type="button" class="btn btn-primary" id="retry">جرّب تاني</button></div>`;
      root.querySelector('#retry').addEventListener('click', () => renderRoute(screen, params));
    }
    store.fillPhotos(root);
  };
  await motion.routeTransition(kind, update, () => root);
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

// ---------- onboarding SCR-01 (no nav/header utilities) ----------
function renderOnboarding() {
  document.getElementById('morning-banner').innerHTML = '';
  root.innerHTML = `
    <section class="onboarding">
      <div class="anim-wrap anim-lg">${anim('ANIM-01')}</div>
      <h2 class="display-hero">دولابك منظم، وكل قطعة تتلبس</h2>
      <p>3 خطوات وبس:</p>
      <ol class="ob-steps">
        <li><strong>1) ضيف هدومك</strong> — بصورة، أو اكتبها من غير صورة.</li>
        <li><strong>2) هنقترح عليك طقم النهاردة</strong> — من اللي عندك ونضيف.</li>
        <li><strong>3) سجّل لبسك</strong> — وتعرف إيه اللي مضيّع في الدولاب.</li>
      </ol>
      <div class="ob-actions">
        <button type="button" class="btn btn-primary btn-block" id="ob-photo">${icon('plus')} ضيف أول قطعة</button>
        <button type="button" class="btn btn-secondary btn-block" id="ob-manual">اكتبها من غير صورة</button>
        <p class="hint">صورك على موبايلك بس، من غير حساب.</p>
        <div class="ob-secondary">
          <button type="button" class="btn btn-tertiary" id="ob-backup">عندي نسخة احتياطية</button>
          <button type="button" class="btn btn-tertiary" id="ob-skip">اتفرّج الأول</button>
        </div>
      </div>
    </section>`;
  /* v18: الترحيب بيفتح اختيار الإضافة (كاميرا/معرض/يدوي) — مش بيقذف على الكاميرا. */
  root.querySelector('#ob-photo').addEventListener('click', () => nav.go('add', {}));
  root.querySelector('#ob-manual').addEventListener('click', () => nav.go('add', { mode: 'manual' }));
  root.querySelector('#ob-backup').addEventListener('click', () => nav.go('settings', { section: 'backup' }));
  root.querySelector('#ob-skip').addEventListener('click', async () => {
    await repo.saveSetting('onboarded', true);
    await store.refresh();
    nav.go('today');
    renderRoute('today', {});
  });
}

// ---------- morning reminder: honest in-app banner only ----------
function renderMorningBanner(screen) {
  const host = document.getElementById('morning-banner');
  host.innerHTML = '';
  const t = store.settings.morningReminder;
  if (!t || screen !== 'today' || store.items.length === 0) return;
  const wornToday = store.wearLog.some((w) => w.date === store.today);
  const dismissed = store.settings.morningDismissedDate === store.today;
  const [hh, mm] = String(t).split(':').map(Number);
  const now = new Date();
  const due = Number.isFinite(hh)
    && (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= (mm || 0)));
  if (wornToday || dismissed || !due) return;
  host.innerHTML = `<div class="banner-card">
      <span class="grow">طقم النهاردة جاهز، شوف اقتراح النهاردة قبل ما تلبس.</span>
      <button type="button" class="icon-btn" id="mb-x" aria-label="اقفل التذكير">${icon('x', 'icon-20')}</button>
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
  if (document.visibilityState !== 'visible') return;
  /* v15: an app left open past midnight kept yesterday's date, so «لبسته
     النهاردة» logged yesterday. Roll the day over before anything else. */
  if (store.today !== todayKey()) {
    store.refresh().then(() => {
      renderRoute(nav.current.screen, nav.current.params);
    }).catch(() => {});
    return;
  }
  laundryReturnCheck();
});

// ---------- header / nav / FAB wiring ----------
backBtn.addEventListener('click', () => {
  sound.tick();
  /* v18: في الإعدادات الرجوع بيرجع خطوة (قسم → قائمة)، زي أي تطبيق؛
     الخروج من القائمة نفسها لسه بيخرج لليوم. */
  if (currentScreen === 'settings' && currentSettingsMod?.atHub && !currentSettingsMod.atHub()) {
    currentSettingsMod.goHub();
    return;
  }
  nav.back();
});
utilityBtn.addEventListener('click', () => {
  sound.tick();
  if (currentScreen === 'today') { nav.go('settings'); return; }
  if (currentScreen === 'item' && nav.current?.params?.id) {
    nav.go('item', { id: nav.current.params.id, edit: true });
    return;
  }
  if (currentScreen === 'wardrobe') {
    const search = root.querySelector('#w-search, input[type="search"]');
    if (search) { search.scrollIntoView({ block: 'start' }); search.focus(); }
    else nav.go('wardrobe', { focus: 'search' });
  }
});
navTabs.forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.screen !== currentScreen) sound.tick();
  nav.go(b.dataset.screen);
}));
addEventListener('resize', () => positionIndicator(false));
document.fonts?.ready.then(() => positionIndicator(false));

fabBtn.addEventListener('click', () => {
  sound.tick();
  if (currentScreen === 'outfits') { nav.go('outfits', { mode: 'builder' }); return; }
  const sheet = store.openSheet(`
    <h2 class="sheet-title">ضيف قطعة</h2>
    <div class="add-choices">
      <button type="button" class="choice-row" data-mode="camera">${icon('camera')}
        <span class="row-main"><span class="row-title">صوّر قطعة</span>
        <span class="row-sub">بالكاميرا على طول</span></span></button>
      <button type="button" class="choice-row" data-mode="gallery">${icon('image-square')}
        <span class="row-main"><span class="row-title">من المعرض</span>
        <span class="row-sub">صورة موجودة على موبايلك</span></span></button>
      <button type="button" class="choice-row" data-mode="manual">${icon('pencil-simple')}
        <span class="row-main"><span class="row-title">إضافة يدوية</span>
        <span class="row-sub">من غير صورة، أيقونة بلون القطعة</span></span></button>
    </div>
    <p class="hint">الصور بتتعالج على موبايلك بس، وما بتطلعش بره الجهاز.</p>`);
  sheet.el.querySelectorAll('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => { sheet.close(); nav.go('add', { mode: b.dataset.mode }); }));
});

// FAB yields while scrolling down, returns on scroll up or near the top.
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
      <button type="button" class="btn btn-primary" id="boot-retry">جرّب تاني</button></div>`;
    root.querySelector('#boot-retry').addEventListener('click', () => location.reload());
    return;
  }
  /* v15: ask the browser to keep IndexedDB out of its eviction sweep.
     Without persist(), Android can clear a "site data" bucket under pressure
     and take the whole wardrobe with it. Best-effort, never blocks boot. */
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch { /* unsupported — the app still works, just without the guarantee */ }
  await laundryReturnCheck();
  /* v15: sweep photo blobs no item references any more (old avatar-style
     leftovers from changing/removing a photo). Best-effort, 24h grace. */
  repo.gcPhotos?.().catch(() => {});
  start();
  /* v17: shallow 3D tilt for garment art on precise pointers only —
     CSS-var driven, rAF-throttled, off under reduced motion. */
  initGarmentTilt();
})();

export { store, nav };

// ---------- PWA update delivery (v13) ----------
// Before v13 the worker never skipWaiting()ed, nothing ever called
// registration.update(), and fetch was cache-first — so the installed
// app kept serving the old broken build indefinitely («نفس الاخطاء»).
// Now: check for updates on load/focus/visibility, apply a waiting or
// newly installed worker immediately, reload once when control changes,
// and show a dismissible Arabic banner while it happens. The new worker
// also skipWaiting()s itself, so this is belt and braces.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // First-ever install also fires this (via clients.claim) — only
    // reload when an OLD worker was replaced, and only once.
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  const showUpdateBanner = (apply) => {
    if (document.querySelector('.update-banner')) return;
    const bar = document.createElement('div');
    bar.className = 'update-banner';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `
      <span class="update-banner-msg">في تحديث جديد للدولاب</span>
      <button type="button" class="update-banner-btn">حدّث دلوقتي</button>
      <button type="button" class="update-banner-close" aria-label="إخفاء">×</button>`;
    bar.querySelector('.update-banner-btn').addEventListener('click', () => {
      bar.querySelector('.update-banner-msg').textContent = 'بنحدّث… ثواني';
      apply();
    });
    bar.querySelector('.update-banner-close').addEventListener('click', () =>
      motion.exitOverlay(bar, 'closing', motion.DUR.toastOut));
    document.body.appendChild(bar);
  };

  const wireRegistration = (reg) => {
    const applyWaiting = () => reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
    if (reg.waiting && navigator.serviceWorker.controller) {
      showUpdateBanner(applyWaiting);
      applyWaiting(); // auto-apply; banner explains the reload
    }
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdateBanner(applyWaiting);
          applyWaiting();
        }
      });
    });
    const check = () => reg.update().catch(() => {});
    check();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    window.addEventListener('focus', check);
    setInterval(check, 60 * 60 * 1000); // hourly while open
  };

  window.addEventListener('load', () => {
    // updateViaCache:'none' — update checks always hit the network for
    // sw.js, never the HTTP cache (GitHub Pages max-age=600).
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(wireRegistration)
      .catch(() => {});
  });
}
