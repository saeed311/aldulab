// SCR-17..26 — الإعدادات، النسخ الاحتياطي، القواعد الشخصية، مركز التخصيص، أوزان الاقتراح.
// FLOW-09 نسخ/استعادة، FLOW-10 قواعد، FLOW-13 تحرير/ترتيب/تكرار، FLOW-14 قوالب، FLOW-15 استعادة قسم.
// المرونة القصوى (§7.11، §9.9): كل تعريف قابل للإضافة والتعديل والأرشفة والحذف الآمن والترتيب.
// v11 Part D: عنوان الشاشة في الهيدر وحده، مجموعات في بطاقات سطحية بعناوين،
// صف واحد بمحور عمودي واحد (أيقونة عادية بلا مربع بيج + نص + شيفرون في النهاية)،
// أكسنتات أتيليه منتقاة، مفتاح «أصوات خفيفة» (settings.sound، افتراضي مقفول).
// صفر style= إلا متغيرات ديناميكية (--swatch).
import * as common from './common.js';
import * as animMod from './anim.js';
import * as repo from '../data/repo.js';
import * as backupMod from '../data/backup.js';
import * as suggestMod from '../domain/suggest.js';
import * as defsMod from '../domain/definitions.js';
import { APP_VERSION_LABEL } from '../version.js';

const esc = common.esc || ((v) => String(v ?? '').replace(/[&<>\"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const icon = common.icon || (() => '');
const anim = animMod.anim || (() => '');
const arr = (v) => (Array.isArray(v) ? v : []);
const safe = (fn, fb) => { try { const v = fn(); return v == null || v === '' ? fb : v; } catch { return fb; } };
const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const ROLE_LABEL = { top: 'علوي', bottom: 'سفلي', one: 'قطعة واحدة', outer: 'طبقة خارجية', shoes: 'حذاء', inner_top: 'داخلي علوي', inner_bottom: 'داخلي سفلي', socks: 'شراب', accessory: 'إكسسوار' };
const ICON_CHOICES = ['t-shirt', 'pants', 'sneaker', 'coat-hanger', 'watch', 'briefcase', 'house', 'shield-check', 'wind', 'tag', 'palette', 'sun', 'moon', 'heart', 'check-circle', 'drop', 'arrows-clockwise', 'scissors', 'swap', 'archive', 'stack', 'chart-bar', 'bell', 'sliders-horizontal', 'gear-six', 'sunglasses', 'baseball-cap', 'backpack', 'sparkle', 'ruler', 'needle'];

/* v18: أسماء الأقسام بلغة المستخدم (المفاتيح زي ما هي للبيانات) */
const SECTIONS = [
  ['worlds', 'أماكن اللبس'], ['categories', 'أنواع الهدوم'], ['colors', 'الألوان'],
  ['seasons', 'المواسم'], ['occasions', 'المناسبات'], ['statuses', 'القطعة فين دلوقتي؟'],
  ['formalityLabels', 'رسمية قد إيه'], ['customFields', 'خانات زيادة'], ['templates', 'قوالب الأطقم'],
];
const SECTION_LABEL = Object.fromEntries(SECTIONS);

// حالة الشاشة خارج render حتى لا تضيع عند store.refresh()
const S = {
  section: 'hub', // hub|appearance|rotation|backup|rules|flex|weights|about
  flexSection: null, editing: null, // {section, id|null, draft}
  ruleDraft: null, weightsDraft: null, importPreview: null, msg: '',
};

function getDefs(store) {
  const raw = store.settings?.definitions;
  const normalized = safe(() => defsMod.normalizeDefinitions?.(raw), null);
  if (normalized) return normalized;
  return raw && typeof raw === 'object' ? raw : (safe(() => defsMod.defaultDefinitions?.(), null) || {});
}
function defList(store, section) {
  const d = getDefs(store);
  if (section === 'formalityLabels') {
    return Object.entries(d.formalityLabels || {}).map(([id, name], i) => ({ id, name, sortOrder: i, archived: false }));
  }
  return [...arr(d[section])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}
function defName(store, section, id) {
  return safe(() => defsMod.defLabel?.(getDefs(store), section, id, null), null)
    || defList(store, section).find((e) => e.id === id || e.name === id)?.name || id || '—';
}
function fmtWhen(ts) {
  if (!ts) return 'لسه ما عملتش نسخة';
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

async function persist(store, key, value) {
  store.settings = store.settings || {};
  store.settings[key] = value;
  await repo.saveSetting?.(key, value);
  await store.refresh?.();
}
async function persistDefs(store, definitions) {
  await persist(store, 'definitions', definitions);
}
async function persistMany(store, entries) {
  store.settings = store.settings || {};
  for (const [k, v] of Object.entries(entries)) store.settings[k] = v;
  if (repo.saveSettings) await repo.saveSettings(entries);
  else for (const [k, v] of Object.entries(entries)) await repo.saveSetting?.(k, v);
  await store.refresh?.();
}

export function render(root, store, nav, params = {}) {
  const alias = { backup: 'backup', rules: 'rules', flexibility: 'flex', flex: 'flex', customize: 'flex', weights: 'weights', appearance: 'appearance', theme: 'appearance', rotation: 'rotation', about: 'about', hub: 'hub' };
  if (params.section && alias[params.section]) S.section = alias[params.section];
  if (params.flexSection && SECTION_LABEL[params.flexSection]) { S.section = 'flex'; S.flexSection = params.flexSection; }
  lastRoot = root; lastStore = store; lastNav = nav;
  draw(root, store, nav);
}

// v18: الفتح من الجير أو التاب = القائمة دايماً (كان بيفتح آخر قسم زاره ويفضل
// عالق هناك)، وزرار الرجوع في الهيدر بيرجع خطوة لبرّه (قسم → قائمة → اليوم).
let lastRoot = null; let lastStore = null; let lastNav = null;
export function atHub() { return S.section === 'hub'; }
export function goHub() {
  S.section = 'hub'; S.msg = ''; S.editing = null; S.flexSection = null;
  if (lastRoot) draw(lastRoot, lastStore, lastNav);
}

function draw(root, store, nav) {
  const views = {
    hub: drawHub, appearance: drawAppearance, rotation: drawRotation, backup: drawBackup,
    rules: drawRules, flex: drawFlex, weights: drawWeights, about: drawAbout,
  };
  (views[S.section] || drawHub)(root, store, nav);
  store.fillPhotos?.(root);
  // v18: زرار رجوع الهيدر يفضل ظاهر في الأقسام الفرعية ويرجع للقائمة،
  // مش يخرج من الإعدادات كلها ويسيب المستخدم تايه.
  document.body.classList.toggle('settings-sub', S.section !== 'hub');
  const hdrBack = document.getElementById('hdr-back');
  if (hdrBack && document.body.contains(root) && !document.body.classList.contains('onboarding')) {
    hdrBack.hidden = S.section === 'hub';
  }
}
function backBtn() {
  return `<button type="button" class="btn btn-ghost back-btn" data-nav="hub">${safe(() => icon('caret-right'), '')} رجوع للإعدادات</button>`;
}
// Sub-screen head: back + section name. The shell header already carries
// «الإعدادات», so the body never repeats a display title (v11 double-title fix).
function subHead(title) {
  return `<div class="section-head sub-head">${backBtn()}<h2 class="section-title">${esc(title)}</h2></div>`;
}
function groupHead(title) {
  return `<h2 class="group-title">${esc(title)}</h2>`;
}
function wireNav(root, store, nav) {
  root.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => {
    S.section = b.dataset.nav; S.msg = ''; S.editing = null;
    if (S.section !== 'flex') S.flexSection = null;
    draw(root, store, nav);
  }));
}
function msgHtml() { return S.msg ? `<p class="error-text" role="alert">${esc(S.msg)}</p>` : ''; }

/* ---------------- SCR-17 مركز الإعدادات ---------------- */
function drawHub(root, store, nav) {
  const defs = getDefs(store);
  const defCount = SECTIONS.reduce((n, [k]) => n + defList(store, k).length, 0);
  const themeLabel = { light: 'فاتح', dark: 'داكن', system: 'حسب النظام' }[store.settings.theme] || 'فاتح';
  /* v18: قائمة بلغة المهام — كل صف يقول نتيجته بلغة المستخدم مش اسم
     النظام الداخلي. الأقسام نفسها ما اتغيرتش. */
  const groups = [
    ['الاقتراح على ذوقك', [
      ['weights', 'chart-bar', 'إيه الأهم في الاقتراح؟', 'المنسي والتكرار والألوان والمناسبة وذوقك'],
      ['rules', 'shield-check', 'قواعدي أنا', `زي «ممنوع أسود مع بني» — ${arr(store.rules).length} قاعدة شغالة`],
    ]],
    ['دولابك', [
      ['flex', 'sliders-horizontal', 'التصنيفات والأسماء', 'أماكن اللبس وأنواع الهدوم والألوان والقوالب'],
      ['rotation', 'arrows-clockwise', 'الغسيل والتذكير', 'بعد قد إيه نعتبر القطعة منسية، والتذكير الصباحي'],
    ]],
    ['بياناتك', [
      ['backup', 'archive', 'احفظ نسخة من بياناتك', `آخر نسخة: ${fmtWhen(store.settings.lastBackupAt)}`],
      ['about', 'info', 'عن التطبيق', 'بيعمل إيه ومش بيعمل إيه — والإصدار'],
    ]],
    ['الشكل والصوت', [
      ['appearance', 'palette', 'شكل التطبيق وصوته', `فاتح/داكن/حسب الموبايل · لون اللمسات · أصوات ${store.settings.sound ? 'شغالة' : 'مقفولة'}`],
    ]],
  ];
  root.innerHTML = `
    ${msgHtml()}
    ${groups.map(([group, rows]) => `
    <section class="settings-group">
      ${groupHead(group)}
      <div class="group-card">
      ${rows.map(([key, ic, label, sub]) => `
        <button type="button" class="list-row" data-nav="${key}" aria-label="${esc(label)}: ${esc(sub)}">
          ${safe(() => icon(ic), '')}
          <span class="row-main">
            <span class="row-title">${esc(label)}</span><br>
            <span class="row-sub">${esc(sub)}</span>
          </span>
          <span class="row-chevron" aria-hidden="true">${safe(() => icon('caret-left'), '')}</span>
        </button>`).join('')}
      </div>
    </section>`).join('')}
    <p class="hint">كل اللي هنا بيتعدل ويرجع، وملابسك وسجل لبسها مش بيتمسحوا بتغيير أي إعداد.</p>
    <p class="hint" data-app-version>الدولاب · ${APP_VERSION_LABEL}</p>`;
  wireNav(root, store, nav);
}

/* ---------------- المظهر والثيم والأكسنت ---------------- */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a, b) {
  const viaCommon = safe(() => common.contrastRatio?.(a, b), null);
  if (typeof viaCommon === 'number' && viaCommon > 0) return viaCommon;
  const la = luminance(a); const lb = luminance(b);
  if (la == null || lb == null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// Curated atelier accents (v11) live in common.js (saffron default,
// indigo/burgundy/forest/charcoal); fall back to the same palette offline.
const ACCENT_PRESETS = (arr(common.ACCENT_PRESETS).length
  ? common.ACCENT_PRESETS.map((a) => [String(a.hex).toLowerCase(), a.label])
  : [['#925400', 'زعفراني'], ['#322c78', 'نيلي'], ['#7a2230', 'عنابي'],
     ['#1e5b3a', 'أخضر غابة'], ['#33302e', 'فحمي']]);
const SAFFRON = String(common.DEFAULT_ACCENT || ACCENT_PRESETS[0][0]).toLowerCase();
const LEGACY_ACCENTS = ['#0a6b5e', '#0e7c6b']; // pre-v11 teal defaults read as saffron

function drawAppearance(root, store, nav) {
  const theme = store.settings.theme || 'light';
  const stored = String(store.settings.accent || '').toLowerCase();
  const accent = !stored || LEGACY_ACCENTS.includes(stored) ? SAFFRON : stored;
  const sound = store.settings.sound === true;
  root.innerHTML = `
    ${subHead('المظهر والصوت')}
    ${msgHtml()}
    <section class="settings-group">
      ${groupHead('الثيم')}
      <div class="card">
        <div class="segmented segmented-3" role="group" aria-label="الثيم">
          ${[['light', 'فاتح', 'sun'], ['dark', 'داكن', 'moon'], ['system', 'حسب النظام', 'device-mobile']].map(([v, l, ic]) =>
            `<button data-theme="${v}" aria-pressed="${theme === v}">${safe(() => icon(ic), '')}<span>${l}</span></button>`).join('')}
        </div>
      </div>
    </section>
    <section class="settings-group">
      ${groupHead('لون التمييز')}
      <div class="card">
        <p class="muted">لون الخيط واللمسات المختارة، مش لون الأزرار الأساسية. أي لون تباينه مع النص الأبيض أقل من 4.5:1 هيترفض عشان الكلام يفضل مقروء.</p>
        <div class="swatch-row accent-row" role="group" aria-label="ألوان تمييز جاهزة">
          ${ACCENT_PRESETS.map(([hex, name]) => `
            <button type="button" class="swatch accent-swatch" data-accent="${hex}" aria-pressed="${accent === hex}"
              aria-label="لون تمييز ${esc(name)}" title="${esc(name)}"
              style="--swatch:${hex}">${accent === hex ? `<span class="swatch-check" aria-hidden="true">${safe(() => icon('check'), '')}</span>` : ''}</button>`).join('')}
        </div>
        <div class="field">
          <label for="accent-custom">أو اختار لونك بنفسك</label>
          <div class="row">
            <input class="input input-color" type="color" id="accent-custom" value="${esc(/^#[0-9a-f]{6}$/.test(accent) ? accent : SAFFRON)}">
            <span class="num">${esc(accent)}</span>
            <span class="muted small">التباين مع النص الأبيض: ${contrast(accent, '#ffffff')?.toFixed(2) ?? '—'}:1</span>
          </div>
        </div>
      </div>
    </section>
    <section class="settings-group">
      ${groupHead('الصوت')}
      <div class="group-card">
        <div class="list-row">
          ${safe(() => icon('bell'), '')}
          <span class="row-main">
            <span class="row-title">أصوات خفيفة</span><br>
            <span class="row-sub">نقرة هادية عند التنقل والنجاح، مقفولة افتراضيًا</span>
          </span>
          <button type="button" class="switch" data-act="sound-toggle" role="switch" aria-checked="${sound}"
            aria-label="أصوات خفيفة"></button>
        </div>
      </div>
    </section>`;
  wireNav(root, store, nav);
  root.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await persist(store, 'theme', b.dataset.theme);
      store.applyTheme?.();
      S.msg = ''; draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش الثيم، جرّب تاني'; draw(root, store, nav); }
  }));
  const applyAccent = async (hex) => {
    const ratio = contrast(hex, '#ffffff');
    if (ratio == null || ratio < 4.5) {
      S.msg = `اللون ده اترفض: التباين بين لون التمييز ${hex} والنص الأبيض عليه ${ratio ? ratio.toFixed(2) : '—'}:1، أقل من 4.5:1 اللازمة لقراءة مريحة. اختار لون أغمق.`;
      draw(root, store, nav);
      return;
    }
    try {
      await persist(store, 'accent', hex);
      // v11: user accent moves the --accent family ONLY, never --primary.
      document.documentElement.style.setProperty('--accent', hex);
      store.applyTheme?.();
      S.msg = ''; store.toast('اتغيّر لون التمييز');
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش لون التمييز، جرّب تاني'; draw(root, store, nav); }
  };
  root.querySelectorAll('[data-accent]').forEach((b) => b.addEventListener('click', () => applyAccent(b.dataset.accent)));
  root.querySelector('#accent-custom').addEventListener('change', (e) => applyAccent(e.target.value));
  root.querySelector('[data-act="sound-toggle"]').addEventListener('click', async () => {
    try {
      // Sound plumbing (ZzFX) reads settings.sound; default off when unset.
      await persist(store, 'sound', !sound);
      S.msg = ''; store.toast(!sound ? 'الأصوات الخفيفة اشتغلت' : 'الأصوات الخفيفة اتقفلت');
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش إعداد الصوت، جرّب تاني'; draw(root, store, nav); }
  });
}

/* ---------------- التدوير والتذكير ---------------- */
function drawRotation(root, store, nav) {
  const worlds = defList(store, 'worlds').filter((w) => !w.archived);
  const neglect = store.settings.neglectDays || {};
  const strength = store.settings.repeatStrength || 'normal';
  const reminder = store.settings.morningReminder || '';
  const enabled = arr(store.settings.enabledWorlds).length ? store.settings.enabledWorlds : worlds.map((w) => w.id);
  root.innerHTML = `
    ${subHead('التدوير والتذكير')}
    ${msgHtml()}
    <section class="settings-group">
      ${groupHead('فترة الإهمال لكل عالم')}
      <div class="card">
        <p class="muted">بعد كام يوم من غير لبس القطعة تتحسب منسية وتتقدم في الاقتراح. من 3 إلى 90 يوم.</p>
        ${worlds.map((w) => `
        <div class="list-row">
          <label class="row-main row-title" for="neglect-${esc(w.id)}">${esc(w.name)}</label>
          <input class="input input-num num" type="number" inputmode="numeric" min="3" max="90" id="neglect-${esc(w.id)}"
            data-neglect="${esc(w.id)}" value="${esc(neglect[w.id] ?? w.neglectDays ?? 14)}">
          <span class="muted">يوم</span>
        </div>`).join('')}
        <div class="row row-actions">
          <button type="button" class="btn btn-primary" data-act="save-neglect">احفظ فترات الإهمال</button>
        </div>
      </div>
    </section>
    <section class="settings-group">
      ${groupHead('قوة منع التكرار')}
      <div class="card">
        <div class="segmented segmented-3" role="group" aria-label="قوة منع التكرار">
          ${[['light', 'خفيفة'], ['normal', 'عادية'], ['strict', 'صارمة']].map(([v, l]) =>
            `<button data-strength="${v}" aria-pressed="${strength === v}">${l}</button>`).join('')}
        </div>
        <p class="hint">الصارمة بتبعد أكتر عن اللي اتلبس قريب، والخفيفة بتسيب مساحة أكبر لقطعك المفضلة.</p>
      </div>
    </section>
    <section class="settings-group">
      ${groupHead('عوالم شاشة اليوم')}
      <div class="card">
        ${worlds.map((w) => `
        <div class="list-row">
          <span class="row-main row-title">${esc(w.name)}</span>
          <button type="button" class="switch" data-enabled="${esc(w.id)}" role="switch" aria-checked="${enabled.includes(w.id)}"
            aria-label="إظهار عالم ${esc(w.name)} في شاشة اليوم"></button>
        </div>`).join('')}
      </div>
    </section>
    <section class="settings-group">
      ${groupHead('التذكير الصباحي')}
      <div class="card">
        <div class="list-row">
          <span class="row-main row-title">فكّرني بطقم النهاردة</span>
          <button type="button" class="switch" data-act="reminder-toggle" role="switch" aria-checked="${!!reminder}"
            aria-label="تفعيل التذكير الصباحي"></button>
        </div>
    ${reminder ? `<div class="field">
      <label for="reminder-time">وقت التذكير</label>
      <input class="input" type="time" id="reminder-time" value="${esc(reminder)}">
    </div>` : ''}
        <p class="hint">التذكير بيشتغل أحسن لما التطبيق متثبت على الشاشة الرئيسية ومديله إذن إشعارات، ومن غير خادم ما نقدرش نضمن وصوله في معاده بالدقيقة. نصه عام دايمًا: «طقم النهاردة جاهز»، من غير أسماء قطع.</p>
      </div>
    </section>`;
  wireNav(root, store, nav);

  root.querySelector('[data-act="save-neglect"]').addEventListener('click', async () => {
    const next = { ...neglect };
    let bad = null;
    root.querySelectorAll('[data-neglect]').forEach((input) => {
      const v = Math.round(Number(input.value));
      if (!Number.isFinite(v) || v < 3 || v > 90) bad = input;
      else next[input.dataset.neglect] = v;
    });
    if (bad) { S.msg = 'فترة الإهمال لازم تكون من 3 إلى 90 يوم لكل عالم'; draw(root, store, nav); return; }
    try {
      const definitions = getDefs(store);
      definitions.worlds = arr(definitions.worlds).map((w) => (next[w.id] != null ? { ...w, neglectDays: next[w.id] } : w));
      await persistMany(store, { neglectDays: next, definitions });
      S.msg = ''; store.toast('اتحفظت فترات الإهمال');
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظتش فترات الإهمال، جرّب تاني'; draw(root, store, nav); }
  });
  root.querySelectorAll('[data-strength]').forEach((b) => b.addEventListener('click', async () => {
    try { await persist(store, 'repeatStrength', b.dataset.strength); S.msg = ''; draw(root, store, nav); }
    catch { S.msg = 'ما اتحفظتش قوة منع التكرار'; draw(root, store, nav); }
  }));
  root.querySelectorAll('[data-enabled]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.enabled;
    const next = enabled.includes(id) ? enabled.filter((x) => x !== id) : [...enabled, id];
    if (!next.length) { S.msg = 'لازم عالم واحد على الأقل يفضل ظاهر في شاشة اليوم'; draw(root, store, nav); return; }
    try { await persist(store, 'enabledWorlds', next); S.msg = ''; draw(root, store, nav); }
    catch { S.msg = 'ما اتحفظش اختيار العوالم'; draw(root, store, nav); }
  }));
  root.querySelector('[data-act="reminder-toggle"]').addEventListener('click', async () => {
    try {
      if (reminder) await persist(store, 'morningReminder', null);
      else {
        await persist(store, 'morningReminder', '07:30');
        if ('Notification' in window && Notification.permission === 'default') {
          try { await Notification.requestPermission(); } catch { /* الشريط الداخلي يكفي */ }
        }
      }
      S.msg = ''; draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش التذكير الصباحي'; draw(root, store, nav); }
  });
  root.querySelector('#reminder-time')?.addEventListener('change', async (e) => {
    if (!e.target.value) return;
    try { await persist(store, 'morningReminder', e.target.value); store.toast(`التذكير الصباحي بقى ${e.target.value}`); }
    catch { S.msg = 'ما اتحفظش وقت التذكير'; draw(root, store, nav); }
  });
}

/* ---------------- SCR-18 النسخ الاحتياطي ---------------- */
function drawBackup(root, store, nav) {
  const reminderDays = store.settings.backupReminderDays ?? 30;
  const preview = S.importPreview;
  root.innerHTML = `
    ${subHead('النسخ الاحتياطي')}
    ${msgHtml()}
    <section class="card backup-card">
      <p class="flush"><strong>آخر نسخة:</strong> ${esc(fmtWhen(store.settings.lastBackupAt))}</p>
      <p class="muted">النسخة ملف واحد فيه قطعك وصورها وأطقمك وسجل لبسها وإعداداتك وتخصيصك، ببصمة تحقق تكشف تلف الملف. البصمة مش تشفير، فاحفظ الملف في مكان أمين.</p>
      <p class="error-text">مسح بيانات المتصفح بيمسح الدولاب كله لو ما عندكش نسخة ملف بره المتصفح.</p>
      <div class="row row-wrap">
        <button type="button" class="btn btn-primary" data-act="export">${safe(() => icon('download-simple'), '')} صدّر نسخة</button>
        <label class="btn btn-outline btn-file" for="import-file">
          ${safe(() => icon('upload-simple'), '')} استورد نسخة</label>
        <input type="file" id="import-file" accept="application/json,.json" class="sr-only">
      </div>
      <div class="field">
        <label for="backup-reminder">فكّرني بالنسخ كل</label>
        <select class="input" id="backup-reminder">
          ${[[0, 'ما تفكرنيش'], [7, '7 أيام'], [14, '14 يوم'], [30, '30 يوم'], [60, '60 يوم']].map(([v, l]) =>
            `<option value="${v}" ${Number(reminderDays) === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <p class="muted small" id="storage-line">حالة التخزين على الجهاز بتتحسب…</p>
    </section>
    ${preview ? `<section class="card backup-card" aria-live="polite">
      <h2 class="section-title">معاينة الاستيراد</h2>
      <p>الملف ده فيه <strong class="num">${preview.counts.items}</strong> قطعة،
        <strong class="num">${preview.counts.photos}</strong> صورة،
        <strong class="num">${preview.counts.outfits}</strong> طقم،
        <strong class="num">${preview.counts.wearLog}</strong> سجل لبس،
        <strong class="num">${preview.counts.rules}</strong> قاعدة.
        تاريخ النسخة: ${esc(preview.exportedAt ? fmtWhen(Date.parse(preview.exportedAt)) : 'غير مكتوب في الملف')}.</p>
      ${arr(preview.warnings).map((w) => `<p class="hint">${esc(w)}</p>`).join('')}
      <p class="error-text">الاستبدال كامل: بياناتك الحالية هتتشال وييجي مكانها اللي في الملف، من غير دمج. لسه ما اتكتبش أي حاجة.</p>
      <div class="row row-wrap">
        <button type="button" class="btn btn-danger-solid" data-act="import-confirm">استبدل الكل</button>
        <button type="button" class="btn btn-outline" data-act="import-cancel">إلغاء</button>
      </div>
    </section>` : ''}`;
  wireNav(root, store, nav);
  fillStorageLine(root);

  root.querySelector('#backup-reminder').addEventListener('change', async (e) => {
    try { await persist(store, 'backupReminderDays', Number(e.target.value)); store.toast('اتحفظ تذكير النسخ الاحتياطي'); }
    catch { S.msg = 'ما اتحفظش تذكير النسخ'; draw(root, store, nav); }
  });

  root.querySelector('[data-act="export"]').addEventListener('click', async () => {
    try {
      const raw = await repo.exportRaw?.();
      if (!raw) throw new Error('no-raw');
      const built = backupMod.buildBackupAsync
        ? await backupMod.buildBackupAsync(raw)
        : backupMod.buildBackup?.(raw);
      const payload = typeof built === 'string' ? built : (built?.json ?? JSON.stringify(built?.backup ?? raw));
      const blob = new Blob([payload], { type: 'application/json' });
      const name = built?.filename || `aldulab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new File([blob], name, { type: 'application/json' });
      /* v18: لو المشاركة رفضت (صلاحية/متاحش) بننزّل الملف عادي — قبل كده
         كان بيقف برسالة «امسح مساحة» والسبيب مش من المساحة أصلًا. */
      const download = () => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      };
      let shared = false;
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'نسخة الدولاب الاحتياطية' }); shared = true; }
        catch (err) { if (err?.name === 'AbortError') return; download(); }
      } else {
        download();
      }
      await persist(store, 'lastBackupAt', Date.now());
      S.msg = '';
      store.toast(shared
        ? `اتحفظت نسخة «${name}» — خزّنها في درايف أو ابعتها لنفسك`
        : `اتحفظ ملف ${name} في تنزيلات الجهاز`);
      draw(root, store, nav);
    } catch (err) {
      if (err?.name === 'AbortError') return; // المستخدم ألغى المشاركة
      S.msg = 'ما اتصدّرتتش النسخة — جرّب تاني';
      draw(root, store, nav);
    }
  });

  root.querySelector('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      /* v15 CRITICAL FIX: parseBackup must be allowed to FAIL. The old code
         wrapped it in safe(), which swallowed the checksum/schema errors and
         then fell back to the raw JSON — so a corrupted or tampered backup was
         imported with no verification at all. Only a missing parser may fall
         back to the raw object. */
      let parsed = null;
      if (backupMod.parseBackup) {
        let payload = text;
        try { payload = JSON.parse(text); } catch { payload = text; }
        parsed = backupMod.parseBackup(payload); // throws its own Arabic reason
        if (parsed && typeof parsed.then === 'function') parsed = await parsed;
      } else {
        parsed = JSON.parse(text);
      }
      const data = parsed.data || parsed;
      const counts = {
        items: arr(data.items).length, photos: arr(data.photos).length,
        outfits: arr(data.outfits).length, wearLog: arr(data.wearLog).length,
        rules: arr(data.rules).length,
      };
      if (!Array.isArray(data.items) || !Array.isArray(data.outfits)) {
        throw new Error('الملف ناقص أقسام أساسية، مش هنمس بياناتك الحالية');
      }
      S.importPreview = {
        data,
        counts: parsed.report?.counts || counts,
        exportedAt: parsed.report?.exportedAt || parsed.exportedAt || null,
        warnings: arr(parsed.report?.warnings),
      };
      S.msg = '';
    } catch (err) {
      S.importPreview = null;
      S.msg = `اترفض الاستيراد قبل أي كتابة: ${err?.message || 'الملف تالف أو من إصدار أحدث، حدّث التطبيق الأول'}. بياناتك الحالية ما اتمستش.`;
    }
    draw(root, store, nav);
  });

  root.querySelector('[data-act="import-cancel"]')?.addEventListener('click', () => {
    S.importPreview = null; draw(root, store, nav);
  });
  root.querySelector('[data-act="import-confirm"]')?.addEventListener('click', async () => {
    const previewData = S.importPreview;
    if (!previewData) return;
    const ok = await store.confirm({
      title: 'استبدل كل بياناتك بالنسخة دي؟',
      body: `هييجي مكان الحالي ${previewData.counts.items} قطعة و${previewData.counts.outfits} طقم و${previewData.counts.wearLog} سجل لبس. مافيش دمج ومافيش رجوع بعد الاستبدال إلا بنسخة تانية.`,
      confirmLabel: 'استبدل الكل', danger: true,
    });
    if (!ok) return;
    try {
      await repo.replaceAll?.(previewData.data);
      S.importPreview = null;
      await store.refresh?.();
      await persist(store, 'lastBackupAt', Date.now());
      S.msg = '';
      store.toast(`تم الاستيراد: ${previewData.counts.items} قطعة و${previewData.counts.outfits} طقم و${previewData.counts.wearLog} سجل لبس`);
      draw(root, store, nav);
    } catch {
      S.msg = 'فشل الاستبدال وبقيت بياناتك القديمة زي ما هي، جرّب تاني';
      draw(root, store, nav);
    }
  });
}

async function fillStorageLine(root) {
  const el = root.querySelector('#storage-line');
  if (!el || !navigator.storage?.estimate) { if (el) el.textContent = 'حالة التخزين مش متاحة من المتصفح ده.'; return; }
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    const mb = (n) => n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GB` : `${(n / 1048576).toFixed(1)} MB`;
    if (el.isConnected) {
      el.textContent = `المستخدم ${mb(usage)} من ${mb(quota)} متاحة للمتصفح. التخزين الدائم ${persisted ? 'مفعّل' : 'مش مفعّل، فالنسخة الاحتياطية أهم'}.`;
    }
  } catch { if (el.isConnected) el.textContent = 'حالة التخزين مش متاحة من المتصفح ده.'; }
}

/* ---------------- SCR-19/25 القواعد الشخصية ---------------- */
const RULE_TYPES = [
  ['forbidden', 'لا تجمع أبدًا'], ['must', 'اجمع دائمًا'],
  ['prefer', 'فضّل'], ['avoid', 'تجنّب'], ['favorite', 'مفضلة دايمًا'],
];
function ruleKind(rule) {
  const t = rule.type || '';
  if (t.startsWith('forbidden') || t === 'never_together' || t === 'never') return 'forbidden';
  if (['must_together', 'always_together', 'must', 'together'].includes(t)) return 'must';
  if (t === 'favorite_item' || t === 'favorite') return 'favorite';
  if (t === 'prefer') return 'prefer';
  if (t === 'avoid') return 'avoid';
  return t || 'forbidden';
}
function ruleSides(rule) {
  const p = rule.payload || {};
  const side = (s, fallbackKind, fallbackValue) => s && typeof s === 'object'
    ? { kind: s.kind || fallbackKind, value: s.value ?? s.id ?? s.name ?? fallbackValue }
    : { kind: fallbackKind, value: fallbackValue };
  if (p.a || p.b) return [side(p.a, 'item', null), side(p.b, 'item', null)].filter((s) => s.value != null);
  if (p.colorA || p.colorB) return [{ kind: 'color', value: p.colorA }, { kind: 'color', value: p.colorB }].filter((s) => s.value);
  if (p.itemIdA || p.itemIdB) return [{ kind: 'item', value: p.itemIdA }, { kind: 'item', value: p.itemIdB }].filter((s) => s.value);
  if (p.itemId) return [{ kind: 'item', value: p.itemId }];
  if (p.categoryA || p.categoryB) return [{ kind: 'category', value: p.categoryA }, { kind: 'category', value: p.categoryB }].filter((s) => s.value);
  return [];
}
function sideLabel(store, side) {
  if (!side) return '—';
  if (side.kind === 'item') return store.items.find((i) => i.id === side.value)?.name || 'قطعة اتحذفت';
  if (side.kind === 'color') return defName(store, 'colors', side.value);
  if (side.kind === 'category') return defName(store, 'categories', side.value);
  return String(side.value);
}
function ruleSentence(store, rule) {
  const sides = ruleSides(rule);
  const [a, b] = sides.map((s) => sideLabel(store, s));
  const kind = ruleKind(rule);
  if (kind === 'favorite') return `«${a}» مفضلة دايمًا وتتقدم في الاقتراح`;
  if (kind === 'forbidden') return `لا تجمع «${a}» مع «${b}» أبدًا`;
  if (kind === 'must') return `اجمع «${a}» مع «${b}» دايمًا`;
  if (kind === 'prefer') return b ? `فضّل «${a}» مع «${b}»` : `فضّل «${a}»`;
  if (kind === 'avoid') return b ? `تجنّب «${a}» مع «${b}»` : `تجنّب «${a}»`;
  return `قاعدة: ${a}${b ? ` و${b}` : ''}`;
}
function pairKey(rule) {
  return ruleSides(rule).map((s) => `${s.kind}:${s.value}`).sort().join('|');
}
function sideOptions(store, kind) {
  if (kind === 'color') return defList(store, 'colors').filter((c) => !c.archived).map((c) => ({ value: c.name, label: c.name }));
  if (kind === 'category') return defList(store, 'categories').filter((c) => !c.archived).map((c) => ({ value: c.id, label: c.name }));
  return store.items.filter((i) => (i.status ?? i.statusId) !== 'archived').map((i) => ({ value: i.id, label: i.name }));
}

function drawRules(root, store, nav) {
  arr(store.rules).forEach((r) => {
    if (r.enabled === undefined && r.payload?.enabled !== undefined) r.enabled = r.payload.enabled;
    if (r.priority === undefined && r.payload?.priority !== undefined) r.priority = r.payload.priority;
  });
  if (!S.ruleDraft) {
    S.ruleDraft = { id: null, kind: 'forbidden', aKind: 'color', aValue: '', bKind: 'color', bValue: '', priority: 3, strength: 2, enabled: true, worlds: [] };
  }
  const d = S.ruleDraft;
  const rules = [...arr(store.rules)].sort((a, b) => (a.priority ?? 3) - (b.priority ?? 3) || (a.createdAt || 0) - (b.createdAt || 0));
  const worlds = defList(store, 'worlds').filter((w) => !w.archived);
  const sideField = (prefix, kind, value) => `
    <div class="row row-wrap">
      <select class="input" data-rule="${prefix}Kind" aria-label="نوع الطرف" ${d.kind !== 'forbidden' ? 'disabled' : ''}>
        ${[['color', 'لون'], ['item', 'قطعة']].map(([v, l]) =>
          `<option value="${v}" ${kind === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      <select class="input grow" data-rule="${prefix}Value" aria-label="اختيار الطرف">
        <option value="">اختار…</option>
        ${sideOptions(store, kind).map((o) => `<option value="${esc(o.value)}" ${String(value) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>
    </div>`;

  root.innerHTML = `
    ${subHead('قواعدي')}
    ${msgHtml()}
    <p class="muted">قواعدك بتشتغل فورًا على الاقتراح وسببها بيظهر في تفكيك الدرجة. القاعدة الصلبة بتستبعد التركيبة، واللينة بتزود أو تنقص درجتها.</p>
    <section class="card editor-card">
      <h2 class="section-title section-title-flush">${d.id ? 'عدّل القاعدة' : 'قاعدة جديدة'}</h2>
      <div class="chip-row" role="radiogroup" aria-label="نوع القاعدة">
        ${RULE_TYPES.map(([v, l]) => `<button type="button" class="chip" data-ruletype="${v}" aria-pressed="${d.kind === v}">${l}</button>`).join('')}
      </div>
      <div class="field"><label>الطرف الأول</label>${sideField('a', d.aKind, d.aValue)}</div>
      ${d.kind !== 'favorite' ? `<div class="field"><label>الطرف الثاني</label>${sideField('b', d.bKind, d.bValue)}</div>` : ''}
      <div class="field">
        <label for="rule-priority">الأولوية من 1 (الأعلى) إلى 5</label>
        <select class="input" id="rule-priority">
          ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${d.priority === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
        <p class="hint">لو قاعدتين لينتين اتعارضوا على نفس الهدف، الأعلى أولوية بتكسب والتانية تتوسم «مغطاة بقاعدة أعلى».</p>
      </div>
      ${(d.kind === 'prefer' || d.kind === 'avoid') ? `<div class="field">
        <label for="rule-strength">القوة</label>
        <select class="input" id="rule-strength">
          ${[[1, 'خفيفة'], [2, 'متوسطة'], [3, 'قوية']].map(([v, l]) => `<option value="${v}" ${d.strength === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select></div>` : ''}
      <div class="field">
        <label>تشتغل في عوالم معينة بس؟ سيبها فاضية يعني كل العوالم</label>
        <div class="chip-row">
          ${worlds.map((w) => `<button type="button" class="chip" data-ruleworld="${esc(w.id)}" aria-pressed="${d.worlds.includes(w.id)}">${esc(w.name)}</button>`).join('')}
        </div>
      </div>
      <div class="list-row">
        <span class="row-main row-title">مفعّلة</span>
        <button type="button" class="switch" data-act="rule-enabled" role="switch" aria-checked="${d.enabled}" aria-label="القاعدة مفعّلة"></button>
      </div>
      <div class="row row-wrap row-actions">
        <button type="button" class="btn btn-primary" data-act="rule-save">${d.id ? 'احفظ التعديل' : 'ضيف القاعدة'}</button>
        ${d.id ? '<button type="button" class="btn btn-outline" data-act="rule-cancel">إلغاء التعديل</button>' : ''}
      </div>
    </section>
    ${groupHead(`قواعدك (${rules.length})`)}
    ${rules.length ? rules.map((r) => {
      const enabled = r.enabled !== false;
      const scopeWorlds = arr(r.payload?.scope?.worlds || r.scope?.worlds);
      return `<div class="card rule-card${enabled ? '' : ' is-disabled'}">
        <p class="flush"><strong>${esc(ruleSentence(store, r))}</strong></p>
        <p class="muted small">أولوية ${esc(r.priority ?? 3)}${scopeWorlds.length ? ` · في ${scopeWorlds.map((w) => esc(defName(store, 'worlds', w))).join('، ')} بس` : ' · في كل العوالم'}${enabled ? '' : ' · موقوفة'}</p>
        <div class="row row-wrap">
          <button type="button" class="switch" data-rule-toggle="${esc(r.id)}" role="switch" aria-checked="${enabled}" aria-label="تفعيل القاعدة"></button>
          <button type="button" class="icon-btn" data-rule-up="${esc(r.id)}" aria-label="ارفع أولوية القاعدة">${safe(() => icon('caret-up'), 'أعلى')}</button>
          <button type="button" class="icon-btn" data-rule-down="${esc(r.id)}" aria-label="انزل بأولوية القاعدة">${safe(() => icon('caret-down'), 'أقل')}</button>
          <button type="button" class="btn btn-outline" data-rule-edit="${esc(r.id)}">عدّل</button>
          <button type="button" class="btn btn-danger" data-rule-delete="${esc(r.id)}">احذف</button>
        </div>
      </div>`;
    }).join('') : '<p class="muted">لسه ما عندكش قواعد. مثال: «لا تجمع الأسود مع البني» أو قطعة مفضلة تتقدم دايمًا.</p>'}`;
  wireNav(root, store, nav);

  const readDraft = () => {
    root.querySelectorAll('[data-rule]').forEach((el) => { d[el.dataset.rule] = el.value; });
    d.priority = Number(root.querySelector('#rule-priority').value);
    const st = root.querySelector('#rule-strength');
    if (st) d.strength = Number(st.value);
  };
  root.querySelectorAll('[data-ruletype]').forEach((b) => b.addEventListener('click', () => {
    readDraft(); d.kind = b.dataset.ruletype;
    if (d.kind !== 'forbidden') { d.aKind = 'item'; d.bKind = 'item'; d.aValue = ''; d.bValue = ''; }
    S.msg = ''; draw(root, store, nav);
  }));
  root.querySelectorAll('[data-rule]').forEach((el) => el.addEventListener('change', () => {
    readDraft();
    if (el.dataset.rule.endsWith('Kind')) {
      d.aKind = el.value; d.bKind = el.value; d.aValue = ''; d.bValue = '';
      draw(root, store, nav);
    }
  }));
  root.querySelectorAll('[data-ruleworld]').forEach((b) => b.addEventListener('click', () => {
    readDraft();
    const id = b.dataset.ruleworld;
    d.worlds = d.worlds.includes(id) ? d.worlds.filter((x) => x !== id) : [...d.worlds, id];
    draw(root, store, nav);
  }));
  root.querySelector('[data-act="rule-enabled"]').addEventListener('click', () => { readDraft(); d.enabled = !d.enabled; draw(root, store, nav); });
  root.querySelector('[data-act="rule-cancel"]')?.addEventListener('click', () => { S.ruleDraft = null; S.msg = ''; draw(root, store, nav); });

  root.querySelector('[data-act="rule-save"]').addEventListener('click', async () => {
    readDraft();
    const needsTwo = d.kind !== 'favorite';
    if (!d.aValue || (needsTwo && !d.bValue)) { S.msg = 'اختار الطرفين الأول'; draw(root, store, nav); return; }
    if (needsTwo && d.aKind === d.bKind && String(d.aValue) === String(d.bValue)) {
      S.msg = 'الطرفين نفس الحاجة، اختار طرف تاني مختلف'; draw(root, store, nav); return;
    }
    const a = { kind: d.aKind, value: d.aValue };
    const b = needsTwo ? { kind: d.bKind, value: d.bValue } : null;
    const type = d.kind === 'forbidden'
      ? (a.kind === 'color' && b.kind === 'color' ? 'forbidden_colors' : 'forbidden_items')
      : d.kind === 'must' ? 'must_together'
        : d.kind === 'favorite' ? 'favorite_item' : d.kind;
    const payload = {
      a, ...(b ? { b } : {}), strength: d.strength, scope: { worlds: d.worlds },
      enabled: d.enabled, priority: d.priority,
      itemIds: [a, b].filter((s) => s?.kind === 'item').map((s) => s.value),
    };
    if (type === 'forbidden_colors') { payload.colorA = a.value; payload.colorB = b.value; }
    if (type === 'forbidden_items' || type === 'must_together') {
      if (a.kind === 'item') payload.itemIdA = a.value;
      if (b?.kind === 'item') payload.itemIdB = b.value;
    }
    if (type === 'favorite_item') payload.itemId = a.value;
    const rule = {
      id: d.id || uid(), type, payload, enabled: d.enabled,
      priority: d.priority, strength: d.strength,
      createdAt: d.createdAt || Date.now(), updatedAt: Date.now(),
    };
    // كشف التعارض الصلب: «لا تجمع» ضد «اجمع دائمًا» على نفس الزوج (ALG-46)
    const key = pairKey(rule);
    const conflict = arr(store.rules).find((r) => r.id !== rule.id && pairKey(r) === key
      && ((ruleKind(r) === 'forbidden' && d.kind === 'must') || (ruleKind(r) === 'must' && d.kind === 'forbidden')));
    if (conflict) {
      S.msg = `القاعدة دي بتتعارض مع قاعدة موجودة: «${ruleSentence(store, conflict)}». عدّل أو احذف الأولى الأول، التعارض الصلب ما بيتحلش بالأولوية.`;
      draw(root, store, nav); return;
    }
    const duplicate = arr(store.rules).find((r) => r.id !== rule.id && pairKey(r) === key && ruleKind(r) === d.kind);
    if (duplicate) {
      S.msg = `القاعدة دي موجودة أصلًا: «${ruleSentence(store, duplicate)}»`;
      draw(root, store, nav); return;
    }
    try {
      const saved = await repo.saveRule?.(rule);
      const rec = saved && typeof saved === 'object' ? saved : rule;
      const local = { ...rule, ...rec, enabled: rule.enabled, priority: rule.priority, strength: rule.strength };
      store.rules = d.id ? store.rules.map((r) => (r.id === local.id ? local : r)) : [...arr(store.rules), local];
      S.ruleDraft = null; S.msg = '';
      store.toast(`اتحفظت القاعدة: ${ruleSentence(store, local)}`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظتش القاعدة، جرّب تاني'; draw(root, store, nav); }
  });

  const saveRuleRecord = async (rule, toastMsg) => {
    const synced = {
      ...rule,
      payload: { ...(rule.payload || {}), enabled: rule.enabled !== false, priority: rule.priority ?? 3 },
    };
    try {
      await repo.saveRule?.(synced);
      store.rules = store.rules.map((r) => (r.id === synced.id ? synced : r));
      if (toastMsg) store.toast(toastMsg);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش التعديل، جرّب تاني'; draw(root, store, nav); }
  };
  root.querySelectorAll('[data-rule-toggle]').forEach((b) => b.addEventListener('click', () => {
    const r = store.rules.find((x) => x.id === b.dataset.ruleToggle);
    if (r) saveRuleRecord({ ...r, enabled: r.enabled === false, updatedAt: Date.now() },
      r.enabled === false ? 'اتفعّلت القاعدة' : 'اتوقفت القاعدة، الاقتراحات هترجع تتغير فورًا');
  }));
  const movePriority = (id, delta) => {
    const r = store.rules.find((x) => x.id === id);
    if (!r) return;
    const next = Math.max(1, Math.min(5, (r.priority ?? 3) + delta));
    if (next !== (r.priority ?? 3)) saveRuleRecord({ ...r, priority: next, updatedAt: Date.now() });
  };
  root.querySelectorAll('[data-rule-up]').forEach((b) => b.addEventListener('click', () => movePriority(b.dataset.ruleUp, -1)));
  root.querySelectorAll('[data-rule-down]').forEach((b) => b.addEventListener('click', () => movePriority(b.dataset.ruleDown, 1)));
  root.querySelectorAll('[data-rule-edit]').forEach((b) => b.addEventListener('click', () => {
    const r = store.rules.find((x) => x.id === b.dataset.ruleEdit);
    if (!r) return;
    const [a, bb] = ruleSides(r);
    S.ruleDraft = {
      id: r.id, kind: ruleKind(r), createdAt: r.createdAt,
      aKind: a?.kind || 'color', aValue: a?.value ?? '',
      bKind: bb?.kind || 'color', bValue: bb?.value ?? '',
      priority: r.priority ?? 3, strength: r.strength ?? r.payload?.strength ?? 2,
      enabled: r.enabled !== false, worlds: arr(r.payload?.scope?.worlds || r.scope?.worlds),
    };
    S.msg = ''; draw(root, store, nav);
    window.scrollTo(0, 0);
  }));
  root.querySelectorAll('[data-rule-delete]').forEach((b) => b.addEventListener('click', async () => {
    const r = store.rules.find((x) => x.id === b.dataset.ruleDelete);
    if (!r) return;
    const ok = await store.confirm({
      title: 'احذف القاعدة دي؟',
      body: `«${ruleSentence(store, r)}» هتتشال والاقتراحات هترجع تتغير فورًا.`,
      confirmLabel: 'احذف القاعدة', danger: true,
    });
    if (!ok) return;
    try {
      await repo.deleteRule?.(r.id);
      store.rules = store.rules.filter((x) => x.id !== r.id);
      store.toast('اتحذفت القاعدة', {
        actionLabel: 'تراجع',
        onAction: async () => {
          await repo.saveRule?.(r);
          store.rules = [...store.rules, r];
          await store.refresh?.(); draw(root, store, nav);
        },
      });
      await store.refresh?.(); draw(root, store, nav);
    } catch { S.msg = 'ما اتحذفتش القاعدة، جرّب تاني'; draw(root, store, nav); }
  }));
}

/* ---------------- SCR-22 مركز التخصيص وSCR-23/24 محرر التعريفات ---------------- */
function impactOf(store, section, entry) {
  const idForImpact = section === 'colors' ? entry.name : entry.id;
  const res = safe(() => defsMod.impactCount?.(section, idForImpact, store.items, store.outfits, store.rules), null);
  if (res && typeof res.total === 'number') return res;
  return { items: 0, outfits: 0, rules: 0, total: 0 };
}
function entrySub(store, section, e) {
  switch (section) {
    case 'worlds': return `فترة إهمال ${e.neglectDays ?? 14} يوم`;
    case 'categories': return `دور التركيب: ${ROLE_LABEL[e.role] || e.role} · ${arr(e.subs).length} فئة فرعية`;
    case 'colors': return `${e.hex || ''} · ${{ warm: 'دافئ', cool: 'بارد', neutral: 'محايد' }[e.temperature] || 'محايد'}${e.neutral ? ' · يمشي مع الكل' : ''}`;
    case 'seasons': return `انتماء الجو: ${{ hot: 'حر', mild: 'معتدل', cold: 'برد', all: 'طوال السنة' }[e.weather] || e.weather}`;
    case 'occasions': return `رسمية مستهدفة ${e.formality} · ${arr(e.worlds).length ? arr(e.worlds).map((w) => defName(store, 'worlds', w)).join('، ') : 'كل العوالم'}`;
    case 'statuses': return e.available ? 'متاحة للاقتراح' : 'مستبعدة من الاقتراح';
    case 'formalityLabels': return `درجة ${e.id}`;
    case 'customFields': return `${{ text: 'نص', number: 'رقم', choice: 'اختيار', date: 'تاريخ', boolean: 'مفتاح' }[e.type] || e.type}${e.categoryId ? ` · ${defName(store, 'categories', e.categoryId)}` : ' · كل الفئات'}${e.required ? ' · إلزامي عند الإضافة' : ''}${e.showInFilters ? ' · يظهر في الفلاتر' : ''}`;
    case 'templates': return e.kind === 'category' ? 'قالب فئة' : `قالب طقم${e.payload?.world || e.world ? ` · ${defName(store, 'worlds', e.payload?.world || e.world)}` : ''}`;
    default: return '';
  }
}

function drawFlex(root, store, nav) {
  if (!S.flexSection) {
    root.innerHTML = `
      ${subHead('خصّص الدولاب')}
      ${msgHtml()}
      <p class="muted">كل تصنيف هنا بتاعك: ضيف وعدّل وسمّي وأرشف ورتّب. إعادة التسمية بتنعكس في كل مكان فورًا، وحذف المستخدم بيعدّ أثره الأول وينقل قطعه لبديل تختاره، فما فيش قطعة بتضيع.</p>
      <div class="card">
        ${SECTIONS.map(([key, label]) => `
          <div class="list-row">
            <button type="button" class="row-main settings-row-main" data-flex="${key}" aria-label="افتح قسم ${esc(label)}">
              <span class="row-main">
                <span class="row-title">${esc(label)}</span><br>
                <span class="row-sub muted small num">${defList(store, key).length} عنصر</span>
              </span>
              <span class="row-chevron" aria-hidden="true">${safe(() => icon('caret-left'), '')}</span>
            </button>
            <button type="button" class="btn btn-outline btn-sm" data-restore="${key}">استعادة الافتراضي</button>
          </div>`).join('')}
          <div class="list-row">
            <button type="button" class="row-main settings-row-main" data-nav="rules">
              <span class="row-main">
                <span class="row-title">قواعدي</span><br>
                <span class="row-sub muted small num">${arr(store.rules).length} قاعدة</span>
              </span>
              <span class="row-chevron" aria-hidden="true">${safe(() => icon('caret-left'), '')}</span>
            </button>
          </div>
          <div class="list-row">
            <button type="button" class="row-main settings-row-main" data-nav="weights">
              <span class="row-main">
                <span class="row-title">أوزان الاقتراح</span><br>
                <span class="row-sub muted small">معاينة حية قبل الحفظ</span>
              </span>
              <span class="row-chevron" aria-hidden="true">${safe(() => icon('caret-left'), '')}</span>
            </button>
          </div>
      </div>`;
    wireNav(root, store, nav);
    root.querySelectorAll('[data-flex]').forEach((b) => b.addEventListener('click', () => {
      S.flexSection = b.dataset.flex; S.editing = null; S.msg = ''; draw(root, store, nav);
    }));
    root.querySelectorAll('[data-restore]').forEach((b) => b.addEventListener('click', () => restoreSectionFlow(root, store, nav, b.dataset.restore)));
    return;
  }
  drawFlexSection(root, store, nav);
}

async function restoreSectionFlow(root, store, nav, section) {
  const label = SECTION_LABEL[section];
  const ok = await store.confirm({
    title: `استعيد قسم «${label}» لافتراضيه؟`,
    body: 'هرجع القسم ده لافتراضيه، ملابسك وسجلك مش هيتمسحوا، وبقية الأقسام زي ما هي. تقدر تتراجع بعدها.',
    confirmLabel: 'استعيد',
  });
  if (!ok) return;
  const before = getDefs(store);
  try {
    const next = safe(() => defsMod.restoreSection?.(before, section), null)
      || { ...before, [section]: clone(safe(() => defsMod.defaultDefinitions?.(), {})[section]) };
    await persistDefs(store, next);
    S.msg = '';
    store.toast(`رجع قسم «${label}» لافتراضيه`, {
      actionLabel: 'تراجع',
      onAction: async () => { await persistDefs(store, before); draw(root, store, nav); },
    });
    draw(root, store, nav);
  } catch { S.msg = 'ما اتستعادش القسم، جرّب تاني'; draw(root, store, nav); }
}

function drawFlexSection(root, store, nav) {
  const section = S.flexSection;
  const label = SECTION_LABEL[section];
  const entries = defList(store, section);
  root.innerHTML = `
    <div class="section-head sub-head">
      <button type="button" class="btn btn-ghost back-btn" data-act="flex-back">${safe(() => icon('caret-right'), '')} رجوع لمركز التخصيص</button>
      <h2 class="section-title">${esc(label)}</h2>
    </div>
    ${msgHtml()}
    ${section === 'formalityLabels' ? '<p class="hint">ترتيب الدرجات برقمها، وتقدر تضيف درجة جديدة فوق الخمسة لو محتاجها.</p>' : ''}
    ${S.editing && S.editing.section === section ? editorHtml(store, section) : `
    <div class="row row-wrap">
      <button type="button" class="btn btn-primary" data-act="add">${safe(() => icon('plus'), '')} ضيف</button>
      <button type="button" class="btn btn-outline" data-act="restore">استعادة الافتراضي للقسم ده</button>
    </div>
    ${section === 'templates' && store.outfits.length ? `<div class="field">
      <label for="tpl-from-outfit">اعمل قالب من طقم محفوظ</label>
      <div class="row row-wrap">
        <select class="input grow" id="tpl-from-outfit">
          <option value="">اختار طقم…</option>
          ${store.outfits.map((o) => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-outline" data-act="tpl-save">احفظه كقالب</button>
      </div></div>` : ''}
    <div class="stack">
      ${entries.length ? entries.map((e, idx) => entryRow(store, section, e, idx, entries.length)).join('')
        : `<div class="empty-state"><p class="section-title">لسه ما فيش عناصر في ${esc(label)}</p>
           <p class="muted">دوس «ضيف» واعمل أول عنصر على ذوقك.</p></div>`}
    </div>`}`;
  wireFlexSection(root, store, nav, section);
}

function entryRow(store, section, e, idx, total) {
  const impact = impactOf(store, section, e);
  const swatch = section === 'colors' && /^#[0-9a-f]{6}$/i.test(e.hex || '')
    ? `<span class="entry-swatch" aria-hidden="true" style="--swatch:${e.hex}"></span>`
    : safe(() => icon(e.icon || 'tag'), '');
  return `<div class="card entry-card${e.archived ? ' is-archived' : ''}">
    <div class="list-row entry-head">
      ${swatch}
      <span class="row-main">
        <span class="row-title">${esc(e.name)}${e.archived ? ' <span class="badge">مؤرشف</span>' : ''}</span><br>
        <span class="row-sub">${esc(entrySub(store, section, e))}${impact.total ? ` · مستخدم في ${impact.total} موضع` : ''}</span>
      </span>
    </div>
    <div class="row row-wrap row-actions">
      ${section !== 'formalityLabels' ? `
      <button type="button" class="icon-btn" data-move="-1" data-id="${esc(e.id)}" ${idx === 0 ? 'disabled' : ''} aria-label="حرّك ${esc(e.name)} لفوق">${safe(() => icon('caret-up'), 'فوق')}</button>
      <button type="button" class="icon-btn" data-move="1" data-id="${esc(e.id)}" ${idx === total - 1 ? 'disabled' : ''} aria-label="حرّك ${esc(e.name)} لتحت">${safe(() => icon('caret-down'), 'تحت')}</button>` : ''}
      ${section === 'templates' && e.kind !== 'category' ? `<button type="button" class="btn btn-primary" data-apply="${esc(e.id)}">طبّق القالب</button>` : ''}
      <button type="button" class="btn btn-outline" data-edit="${esc(e.id)}">عدّل</button>
      ${section !== 'formalityLabels' ? `<button type="button" class="btn btn-outline" data-duplicate="${esc(e.id)}">كرّر</button>` : ''}
      ${section !== 'formalityLabels' ? `<button type="button" class="btn btn-outline" data-archive="${esc(e.id)}">${e.archived ? 'رجّعه من الأرشيف' : (section === 'customFields' ? 'عطّله' : 'أرشف')}</button>` : ''}
      <button type="button" class="btn btn-danger" data-delete="${esc(e.id)}">احذف</button>
    </div>
  </div>`;
}

function blankDraft(store, section) {
  const base = { id: uid(), name: '', sortOrder: defList(store, section).length, archived: false, icon: 'tag' };
  if (section === 'worlds') return { ...base, icon: 'briefcase', neglectDays: 14 };
  if (section === 'categories') return { ...base, icon: 't-shirt', role: 'top', subs: [] };
  if (section === 'colors') return { ...base, hex: '#808080', family: '', temperature: 'neutral', neutral: false };
  if (section === 'seasons') return { ...base, weather: 'all' };
  if (section === 'occasions') return { ...base, formality: 2, worlds: [] };
  if (section === 'statuses') return { ...base, icon: 'circle', available: false, autoReturnHours: null };
  if (section === 'formalityLabels') {
    const levels = defList(store, section).map((e) => Number(e.id)).filter(Number.isFinite);
    return { id: String((levels.length ? Math.max(...levels) : 5) + 1), name: '', sortOrder: levels.length, archived: false };
  }
  if (section === 'customFields') return { ...base, type: 'text', options: [], categoryId: '', showInFilters: false, required: false };
  if (section === 'templates') return { ...base, kind: 'outfit', payload: {} };
  return base;
}

function editorHtml(store, section) {
  const d = S.editing.draft;
  const isNew = S.editing.isNew;
  const worlds = defList(store, 'worlds').filter((w) => !w.archived);
  const field = (label, inner, hint = '') => `<div class="field"><label>${label}</label>${inner}${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
  const text = (key, value, attrs = '') => `<input class="input" data-draft="${key}" value="${esc(value ?? '')}" ${attrs}>`;
  const num = (key, value, min, max, step = 1) => `<input class="input num" type="number" inputmode="numeric" data-draft="${key}" value="${esc(value ?? '')}" min="${min}" max="${max}" step="${step}">`;
  const select = (key, value, options) => `<select class="input" data-draft="${key}">
    ${options.map(([v, l]) => `<option value="${esc(v)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const toggle = (key, value, label) => `<div class="list-row">
    <span class="row-main row-title">${label}</span>
    <button type="button" class="switch" data-draft-toggle="${key}" role="switch" aria-checked="${!!value}" aria-label="${esc(label)}"></button></div>`;

  let extra = '';
  if (section === 'worlds') {
    extra = field('فترة الإهمال بالأيام', num('neglectDays', d.neglectDays, 1, 365), 'بعدها قطعة العالم ده تتحسب منسية.');
  } else if (section === 'categories') {
    extra = field('دور التركيب', select('role', d.role, Object.entries(ROLE_LABEL)),
      'الدور ثابت في المحرك، تغيير الاسم ما بيكسرش تركيب الأطقم.')
      + `<h3 class="section-subtitle">الفئات الفرعية</h3>
      <div class="stack">
      ${arr(d.subs).map((s, i) => `<div class="row row-wrap">
          <input class="input grow" data-sub-name="${i}" value="${esc(s.name)}" aria-label="اسم فئة فرعية">
          <select class="input" data-sub-role="${i}" aria-label="دور الفئة الفرعية">
            <option value="">نفس دور الفئة</option>
            ${Object.entries(ROLE_LABEL).map(([v, l]) => `<option value="${v}" ${s.role === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
          <button type="button" class="icon-btn" data-sub-move="-1" data-sub="${i}" aria-label="حرّك لفوق">${safe(() => icon('caret-up'), 'فوق')}</button>
          <button type="button" class="icon-btn" data-sub-move="1" data-sub="${i}" aria-label="حرّك لتحت">${safe(() => icon('caret-down'), 'تحت')}</button>
          <button type="button" class="btn btn-outline" data-sub-archive="${i}" aria-pressed="${!!s.archived}">${s.archived ? 'رجّعها' : 'أرشفها'}</button>
          <button type="button" class="btn btn-danger" data-sub-delete="${i}">احذفها</button>
        </div>`).join('')}
      </div>
      <div class="row row-wrap row-actions">
        <input class="input grow" id="new-sub" placeholder="اسم فئة فرعية جديدة" aria-label="اسم فئة فرعية جديدة">
        <button type="button" class="btn btn-outline" data-act="sub-add">ضيف فرعية</button>
      </div>`;
  } else if (section === 'colors') {
    extra = field('درجة اللون', `<div class="row">
        <input class="input input-color" type="color" data-draft="hex" value="${esc(/^#[0-9a-f]{6}$/i.test(d.hex || '') ? d.hex : '#808080')}">
        <span class="num">${esc(d.hex || '')}</span></div>`)
      + field('عائلة اللون', text('family', d.family))
      + field('حرارة اللون', select('temperature', d.temperature, [['warm', 'دافئ'], ['cool', 'بارد'], ['neutral', 'محايد']]))
      + toggle('neutral', d.neutral, 'محايد يمشي مع أي لون');
  } else if (section === 'seasons') {
    extra = field('انتماء الجو', select('weather', d.weather, [['hot', 'حر'], ['mild', 'معتدل'], ['cold', 'برد'], ['all', 'طوال السنة']]),
      'المحرك بيقارن الانتماء بالجو، فموسم «سفر الصيف» بانتماء حر بيستبعد في البرد زي الصيفي.');
  } else if (section === 'occasions') {
    extra = field('الرسمية المستهدفة من 1 إلى 5', num('formality', d.formality, 1, 5, 0.5))
      + field('العوالم المسموحة، فاضية يعني الكل', `<div class="chip-row">
        ${worlds.map((w) => `<button type="button" class="chip" data-draft-world="${esc(w.id)}" aria-pressed="${arr(d.worlds).includes(w.id)}">${esc(w.name)}</button>`).join('')}
        </div>`);
  } else if (section === 'statuses') {
    extra = toggle('available', d.available, 'متاحة للاقتراح')
      + (d.id === 'clean' ? '<p class="hint">حالة «نظيف» متاحة دايمًا، ده قفل سلامة عشان الدولاب ما يفضاش بخطأ.</p>' : '')
      + (d.id === 'archived' ? '<p class="hint">المؤرشفة مستبعدة من الاقتراح دايمًا.</p>' : '')
      + field('عودة تلقائية بعد كام ساعة؟ فاضي يعني مافيش', num('autoReturnHours', d.autoReturnHours, 1, 720));
  } else if (section === 'customFields') {
    extra = field('نوع الحقل', select('type', d.type, [['text', 'نص'], ['number', 'رقم'], ['choice', 'اختيار'], ['date', 'تاريخ'], ['boolean', 'مفتاح تشغيل']]))
      + (d.type === 'choice' ? field('خيارات الاختيار، كل خيار في سطر',
        `<textarea class="input" data-draft-options rows="4">${esc(arr(d.options).join('\n'))}</textarea>`) : '')
      + field('يظهر على فئة', select('categoryId', d.categoryId || '', [['', 'كل الفئات'],
        ...defList(store, 'categories').filter((c) => !c.archived).map((c) => [c.id, c.name])]))
      + toggle('showInFilters', d.showInFilters, 'يظهر في الفلاتر')
      + toggle('required', d.required, 'إلزامي عند الإضافة')
      + '<p class="hint">حقل إلزامي جديد ما بيبطلش قطع قديمة بلا قيمة، بتتوسم «ناقص» عند تحريرها بس. تعطيل الحقل بيخفيه وما بيمسحش قيمه.</p>';
  } else if (section === 'templates') {
    extra = field('نوع القالب', select('kind', d.kind || 'outfit', [['outfit', 'قالب طقم'], ['category', 'قالب فئة']]))
      + '<p class="hint">قالب الطقم بيطبق من هنا على منشئ الأطقم بقطعه المحفوظة.</p>';
  } else if (section === 'formalityLabels') {
    extra = `<p class="hint">دي درجة ${esc(d.id)}، اسمها بيظهر في إضافة القطع وفلترتها.</p>`;
  }

  return `<section class="card editor-card">
    <h2 class="section-title section-title-flush">${isNew ? 'عنصر جديد' : 'عدّل العنصر'} في ${esc(SECTION_LABEL[section])}</h2>
    ${field('الاسم', text('name', d.name, 'maxlength="40"'))}
    ${section !== 'formalityLabels' && section !== 'colors' ? field('الأيقونة', `
      <div class="row row-wrap icon-choices" role="radiogroup" aria-label="اختيار أيقونة">
        ${ICON_CHOICES.map((ic) => `<button type="button" class="icon-btn icon-choice-btn${d.icon === ic ? ' is-selected' : ''}" data-draft-icon="${ic}"
          role="radio" aria-checked="${d.icon === ic}" aria-label="أيقونة ${esc(ic)}">${safe(() => icon(ic), ic)}</button>`).join('')}
      </div>`) : ''}
    ${extra}
    <div class="row row-wrap row-actions">
      <button type="button" class="btn btn-primary" data-act="editor-save">احفظ</button>
      <button type="button" class="btn btn-outline" data-act="editor-cancel">إلغاء</button>
    </div>
  </section>`;
}

function wireFlexSection(root, store, nav, section) {
  root.querySelector('[data-act="flex-back"]').addEventListener('click', () => {
    S.flexSection = null; S.editing = null; S.msg = ''; draw(root, store, nav);
  });
  if (S.editing && S.editing.section === section) { wireEditor(root, store, nav, section); return; }

  root.querySelector('[data-act="add"]').addEventListener('click', () => {
    S.editing = { section, isNew: true, draft: blankDraft(store, section) };
    S.msg = ''; draw(root, store, nav);
  });
  root.querySelector('[data-act="restore"]').addEventListener('click', () => restoreSectionFlow(root, store, nav, section));
  root.querySelector('[data-act="tpl-save"]')?.addEventListener('click', async () => {
    const outfitId = root.querySelector('#tpl-from-outfit').value;
    const outfit = store.outfits.find((o) => o.id === outfitId);
    if (!outfit) { S.msg = 'اختار طقم الأول'; draw(root, store, nav); return; }
    const definitions = getDefs(store);
    const slots = arr(outfit.slots).length ? outfit.slots
      : arr(outfit.itemIds).map((id) => ({ role: store.items.find((i) => i.id === id)?.role || 'top', itemId: id }));
    definitions.templates = [...arr(definitions.templates), {
      id: uid(), name: `قالب ${outfit.name}`, kind: 'outfit',
      payload: { world: outfit.world ?? outfit.worldId, slots, itemIds: slots.map((s) => s.itemId) },
      sortOrder: arr(definitions.templates).length, archived: false,
    }];
    try {
      await persistDefs(store, definitions);
      S.msg = ''; store.toast(`اتحفظ قالب «${outfit.name}»`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش القالب، جرّب تاني'; draw(root, store, nav); }
  });

  root.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', async () => {
    const definitions = getDefs(store);
    const list = arr(definitions[section]);
    definitions[section] = safe(() => defsMod.reorder?.(list, b.dataset.id, Number(b.dataset.move)), null) || list;
    try { await persistDefs(store, definitions); S.msg = ''; draw(root, store, nav); }
    catch { S.msg = 'ما اتحفظش الترتيب الجديد'; draw(root, store, nav); }
  }));
  root.querySelectorAll('[data-apply]').forEach((b) => b.addEventListener('click', () => {
    nav.go('outfits', { mode: 'builder', templateId: b.dataset.apply });
  }));
  root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const entry = defList(store, section).find((e) => e.id === b.dataset.edit);
    if (!entry) return;
    S.editing = { section, isNew: false, draft: clone(entry) };
    S.msg = ''; draw(root, store, nav);
  }));
  root.querySelectorAll('[data-duplicate]').forEach((b) => b.addEventListener('click', async () => {
    const entry = defList(store, section).find((e) => e.id === b.dataset.duplicate);
    if (!entry) return;
    const definitions = getDefs(store);
    const names = new Set(arr(definitions[section]).map((e) => e.name));
    let name = `${entry.name} (نسخة)`;
    let n = 2;
    while (names.has(name)) { name = `${entry.name} (نسخة ${n})`; n += 1; }
    const copy = { ...clone(entry), id: uid(), name, sortOrder: arr(definitions[section]).length, archived: false };
    if (Array.isArray(copy.subs)) copy.subs = copy.subs.map((s) => ({ ...s, id: uid() }));
    definitions[section] = [...arr(definitions[section]), copy];
    try {
      await persistDefs(store, definitions);
      S.msg = ''; store.toast(`اتكرر «${entry.name}» باسم «${name}» من غير قطعه`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتكررش العنصر، جرّب تاني'; draw(root, store, nav); }
  }));
  root.querySelectorAll('[data-archive]').forEach((b) => b.addEventListener('click', async () => {
    const entry = defList(store, section).find((e) => e.id === b.dataset.archive);
    if (!entry) return;
    if (!entry.archived) {
      if (section === 'worlds' && defList(store, 'worlds').filter((w) => !w.archived).length <= 1) {
        S.msg = 'لازم عالم واحد على الأقل يفضل غير مؤرشف'; draw(root, store, nav); return;
      }
      if (section === 'statuses' && entry.id === 'clean') {
        S.msg = 'حالة «نظيف» ما بتتأرشفش، هي اللي بتخلي القطع متاحة للاقتراح'; draw(root, store, nav); return;
      }
      if (section === 'statuses' && entry.available
        && defList(store, 'statuses').filter((s) => s.available && !s.archived).length <= 1) {
        S.msg = 'لازم حالة متاحة واحدة على الأقل تفضل شغالة'; draw(root, store, nav); return;
      }
    }
    const definitions = getDefs(store);
    definitions[section] = arr(definitions[section]).map((e) => (e.id === entry.id ? { ...e, archived: !e.archived } : e));
    try {
      await persistDefs(store, definitions);
      S.msg = '';
      store.toast(entry.archived ? `رجع «${entry.name}» من الأرشيف` : `اتأرشف «${entry.name}» واختفى من الاختيارات الجديدة، وقطعه زي ما هي`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش الأرشفة، جرّب تاني'; draw(root, store, nav); }
  }));
  root.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => {
    const entry = defList(store, section).find((e) => e.id === b.dataset.delete);
    if (entry) deleteDefinitionFlow(root, store, nav, section, entry);
  }));
}

function wireEditor(root, store, nav, section) {
  const d = S.editing.draft;
  const readDraft = () => {
    root.querySelectorAll('[data-draft]').forEach((el) => {
      const key = el.dataset.draft;
      d[key] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
    });
    const opts = root.querySelector('[data-draft-options]');
    if (opts) d.options = opts.value.split('\n').map((s) => s.trim()).filter(Boolean);
    if (section === 'categories') {
      arr(d.subs).forEach((s, i) => {
        const nameEl = root.querySelector(`[data-sub-name="${i}"]`);
        const roleEl = root.querySelector(`[data-sub-role="${i}"]`);
        if (nameEl) s.name = nameEl.value;
        if (roleEl) { if (roleEl.value) s.role = roleEl.value; else delete s.role; }
      });
    }
  };
  root.querySelectorAll('[data-draft-icon]').forEach((b) => b.addEventListener('click', () => {
    readDraft(); d.icon = b.dataset.draftIcon; draw(root, store, nav);
  }));
  root.querySelectorAll('[data-draft-toggle]').forEach((b) => b.addEventListener('click', () => {
    readDraft(); const key = b.dataset.draftToggle; d[key] = !d[key]; draw(root, store, nav);
  }));
  root.querySelectorAll('[data-draft-world]').forEach((b) => b.addEventListener('click', () => {
    readDraft();
    const id = b.dataset.draftWorld;
    d.worlds = arr(d.worlds).includes(id) ? d.worlds.filter((x) => x !== id) : [...arr(d.worlds), id];
    draw(root, store, nav);
  }));
  root.querySelector('[data-draft="type"]')?.addEventListener('change', () => { readDraft(); draw(root, store, nav); });
  root.querySelector('[data-act="sub-add"]')?.addEventListener('click', () => {
    readDraft();
    const input = root.querySelector('#new-sub');
    const name = input.value.trim();
    if (!name) { S.msg = 'اكتب اسم الفئة الفرعية الأول'; draw(root, store, nav); return; }
    d.subs = [...arr(d.subs), { id: uid(), name, sortOrder: arr(d.subs).length, archived: false }];
    S.msg = ''; draw(root, store, nav);
  });
  root.querySelectorAll('[data-sub-move]').forEach((b) => b.addEventListener('click', () => {
    readDraft();
    const i = Number(b.dataset.sub); const j = i + Number(b.dataset.subMove);
    if (j < 0 || j >= d.subs.length) return;
    [d.subs[i], d.subs[j]] = [d.subs[j], d.subs[i]];
    d.subs.forEach((s, k) => { s.sortOrder = k; });
    draw(root, store, nav);
  }));
  root.querySelectorAll('[data-sub-archive]').forEach((b) => b.addEventListener('click', () => {
    readDraft();
    const s = d.subs[Number(b.dataset.subArchive)];
    if (s) s.archived = !s.archived;
    draw(root, store, nav);
  }));
  root.querySelectorAll('[data-sub-delete]').forEach((b) => b.addEventListener('click', () => {
    readDraft();
    const index = Number(b.dataset.subDelete);
    const sub = d.subs[index];
    if (!sub) return;
    /* v15: حذف النوع من المسودة كان بيسيب القطع بنوع مش موجود في التعريفات
       من غير أي إنذار. القطع بتخزّن اسم النوع نفسه، فبنمنع الحذف لو مستخدم
       ونوجه للأرشفة (اللي بتحفظ النوع على القطع القائمة). */
    const used = store.items.filter((it) => it.subcategory === sub.name || it.subcategory === sub.id).length;
    if (used) {
      S.msg = `«${sub.name}» مستخدم في ${used} قطعة. أرشفه بدل الحذف عشان القطع ما تفقدش نوعها، أو انقل القطع لنوع تاني الأول.`;
      draw(root, store, nav);
      return;
    }
    d.subs.splice(index, 1);
    d.subs.forEach((s, k) => { s.sortOrder = k; });
    draw(root, store, nav);
  }));
  root.querySelector('[data-act="editor-cancel"]').addEventListener('click', () => {
    S.editing = null; S.msg = ''; draw(root, store, nav);
  });
  root.querySelector('[data-act="editor-save"]').addEventListener('click', async () => {
    readDraft();
    d.name = String(d.name || '').trim();
    const definitions = getDefs(store);
    const normalize = (t) => safe(() => defsMod.normalizeArabic?.(t), null)
      || String(t || '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[إأآ]/g, 'ا').trim().toLowerCase();
    const siblings = section === 'formalityLabels'
      ? defList(store, section).filter((e) => e.id !== d.id)
      : arr(definitions[section]).filter((e) => e.id !== d.id);
    if (siblings.some((e) => normalize(e.name) === normalize(d.name))) {
      S.msg = 'الاسم ده موجود، اختار اسم تاني'; draw(root, store, nav); return;
    }
    const validation = safe(() => defsMod.validateDefinition?.(section, d, definitions), null);
    if (validation) { S.msg = validation; draw(root, store, nav); return; }
    if (section === 'statuses' && d.id === 'clean') d.available = true;
    if (section === 'statuses' && d.id === 'archived') d.available = false;
    if (section === 'formalityLabels') {
      definitions.formalityLabels = { ...(definitions.formalityLabels || {}), [d.id]: d.name };
    } else if (S.editing.isNew) {
      definitions[section] = [...arr(definitions[section]), d];
    } else {
      definitions[section] = arr(definitions[section]).map((e) => (e.id === d.id ? { ...e, ...d } : e));
    }
    try {
      await persistDefs(store, definitions);
      const wasNew = S.editing.isNew;
      S.editing = null; S.msg = '';
      store.toast(wasNew ? `اتضاف «${d.name}» في ${SECTION_LABEL[section]}` : `اتحفظ تعديل «${d.name}» وانعكس في كل مكان`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظش العنصر، جرّب تاني'; draw(root, store, nav); }
  });
}

async function deleteDefinitionFlow(root, store, nav, section, entry) {
  const impact = impactOf(store, section, entry);
  const alternatives = defList(store, section).filter((e) => e.id !== entry.id && !e.archived);
  if (section === 'worlds' && defList(store, 'worlds').filter((w) => !w.archived).length <= 1 && !entry.archived) {
    S.msg = 'ده آخر عالم شغال، ضيف عالم تاني أو رجّع مؤرشف قبل ما تحذفه'; draw(root, store, nav); return;
  }
  if (section === 'statuses' && entry.id === 'clean') {
    S.msg = 'حالة «نظيف» ما بتتحذفش، هي أساس إتاحة القطع للاقتراح'; draw(root, store, nav); return;
  }
  if (!impact.total) {
    const ok = await store.confirm({
      title: `احذف «${entry.name}» نهائيًا؟`,
      body: `ما فيش قطع ولا أطقم ولا قواعد بتستخدمه في قسم ${SECTION_LABEL[section]}، فالحذف مش هيأثر على حاجة.`,
      confirmLabel: 'احذف نهائيًا', danger: true,
    });
    if (!ok) return;
    await applyDefinitionDelete(root, store, nav, section, entry, null);
    return;
  }
  const sheet = store.openSheet(`
    <h2 class="section-title section-title-flush">فيه ${impact.total} موضع بيستخدم «${esc(entry.name)}»</h2>
    <p>قطع: <strong class="num">${impact.items}</strong> · أطقم: <strong class="num">${impact.outfits}</strong> · قواعد: <strong class="num">${impact.rules}</strong>.
    انقلها لفين قبل الحذف؟ ولا قطعة هتضيع وسجل اللبس التاريخي مش هيتمس.</p>
    ${section === 'customFields'
      ? '<p class="hint">حذف الحقل هيمسح قيمه من القطع. «عطّله بدل الحذف» بيخفيه ويحفظ قيمه.</p>'
      : `<div class="field"><label for="move-to">انقل لبديل</label>
        <select class="input" id="move-to">
          ${alternatives.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
        </select></div>`}
    <div class="stack">
      ${section !== 'customFields' && alternatives.length ? '<button type="button" class="btn btn-danger-solid" data-act="move-delete">انقل واحذف نهائيًا</button>' : ''}
      ${section === 'customFields' ? '<button type="button" class="btn btn-danger-solid" data-act="move-delete">احذف الحقل وقيمه</button>' : ''}
      ${section !== 'formalityLabels' ? `<button type="button" class="btn btn-primary" data-act="archive-instead">${section === 'customFields' ? 'عطّله بدل الحذف' : 'أرشفه بدل الحذف'}</button>` : ''}
      <button type="button" class="btn btn-outline" data-act="cancel">إلغاء</button>
    </div>`);
  sheet.el.querySelector('[data-act="cancel"]').addEventListener('click', () => sheet.close());
  sheet.el.querySelector('[data-act="archive-instead"]')?.addEventListener('click', async () => {
    sheet.close();
    const definitions = getDefs(store);
    definitions[section] = arr(definitions[section]).map((e) => (e.id === entry.id ? { ...e, archived: true } : e));
    try {
      await persistDefs(store, definitions);
      store.toast(`اتأرشف «${entry.name}» واختفى من الاختيارات الجديدة`);
      draw(root, store, nav);
    } catch { S.msg = 'ما اتأرشفش العنصر، جرّب تاني'; draw(root, store, nav); }
  });
  sheet.el.querySelector('[data-act="move-delete"]')?.addEventListener('click', async () => {
    const targetId = sheet.el.querySelector('#move-to')?.value || null;
    const target = alternatives.find((e) => e.id === targetId) || null;
    sheet.close();
    await applyDefinitionDelete(root, store, nav, section, entry, target);
  });
}

async function applyDefinitionDelete(root, store, nav, section, entry, target) {
  const beforeDefs = getDefs(store);
  const beforeItems = clone(store.items);
  const beforeOutfits = clone(store.outfits);
  const beforeRules = clone(store.rules);
  const now = Date.now();
  const changedItems = [];
  const changedOutfits = [];
  const changedRules = [];

  store.items.forEach((item) => {
    const next = { ...item };
    let changed = false;
    /* v15: كل حقل له مرآة (worldId/categoryId/statusId/seasonId/allowedWorldIds)
       كانت بتفضل على القيمة القديمة بعد النقل، فالقطعة توصلها «عالم» جديد
       و«worldId» قديم — وده اللي بيخلي الفلاتر والاقتراح يختلفوا على نفس القطعة. */
    const mirror = (key, idKey, value) => {
      if (item[key] === entry.id) { next[key] = value; changed = true; }
      if (idKey && item[idKey] === entry.id) { next[idKey] = value; changed = true; }
    };
    if (section === 'worlds' && target) {
      mirror('world', 'worldId', target.id);
      if (arr(item.allowedWorlds).includes(entry.id)) {
        next.allowedWorlds = [...new Set(item.allowedWorlds.map((w) => (w === entry.id ? target.id : w)))];
        changed = true;
      }
      if (arr(item.allowedWorldIds).includes(entry.id)) {
        next.allowedWorldIds = [...new Set(item.allowedWorldIds.map((w) => (w === entry.id ? target.id : w)))];
        changed = true;
      }
    }
    if (section === 'categories' && target) {
      mirror('category', 'categoryId', target.id);
      if (item.category === entry.id || item.categoryId === entry.id) {
        next.role = target.role || item.role; changed = true;
      }
    }
    if (section === 'colors' && target) {
      if (item.colorName === entry.name) { next.colorName = target.name; next.colorHex = target.hex; changed = true; }
      if (arr(item.secondaryColors).some((c) => c.name === entry.name)) {
        next.secondaryColors = item.secondaryColors.map((c) => (c.name === entry.name ? { ...c, name: target.name, hex: target.hex } : c));
        changed = true;
      }
    }
    if (section === 'seasons' && target) mirror('season', 'seasonId', target.id);
    if (section === 'statuses' && target) mirror('status', 'statusId', target.id);
    if (section === 'formalityLabels' && target && String(Math.round(item.formality || 0)) === String(entry.id)) {
      next.formality = Number(target.id); changed = true;
    }
    if (section === 'customFields' && item.customValues && item.customValues[entry.id] !== undefined) {
      next.customValues = { ...item.customValues };
      delete next.customValues[entry.id];
      changed = true;
    }
    if (changed) changedItems.push({ ...next, updatedAt: now });
  });
  store.outfits.forEach((outfit) => {
    if (section === 'worlds' && target && outfit.world === entry.id) changedOutfits.push({ ...outfit, world: target.id, updatedAt: now });
    if (section === 'occasions' && target && outfit.occasion === entry.id) changedOutfits.push({ ...outfit, occasion: target.id, updatedAt: now });
  });
  store.rules.forEach((rule) => {
    const payload = clone(rule.payload || {});
    let changed = false;
    if (section === 'colors' && target) {
      ['colorA', 'colorB'].forEach((k) => { if (payload[k] === entry.name) { payload[k] = target.name; changed = true; } });
      ['a', 'b'].forEach((k) => {
        if (payload[k]?.kind === 'color' && payload[k].value === entry.name) { payload[k] = { ...payload[k], value: target.name }; changed = true; }
      });
    }
    if (section === 'occasions' && target && arr(payload.scope?.occasions).includes(entry.id)) {
      payload.scope = { ...payload.scope, occasions: payload.scope.occasions.map((o) => (o === entry.id ? target.id : o)) };
      changed = true;
    }
    if (changed) changedRules.push({ ...rule, payload, updatedAt: now });
  });

  const definitions = getDefs(store);
  if (section === 'formalityLabels') {
    definitions.formalityLabels = { ...(definitions.formalityLabels || {}) };
    delete definitions.formalityLabels[entry.id];
  } else {
    definitions[section] = arr(definitions[section]).filter((e) => e.id !== entry.id);
  }

  try {
    for (const item of changedItems) await repo.saveItem?.(item);
    for (const outfit of changedOutfits) await repo.saveOutfit?.(outfit);
    for (const rule of changedRules) await repo.saveRule?.(rule);
    await persistDefs(store, definitions);
    S.msg = '';
    store.toast(target
      ? `اتحذف «${entry.name}» واتنقل اللي بيستخدمه إلى «${target.name}»`
      : `اتحذف «${entry.name}» نهائيًا`, {
      actionLabel: 'تراجع',
      onAction: async () => {
        for (const item of beforeItems.filter((i) => changedItems.some((c) => c.id === i.id))) await repo.saveItem?.(item);
        for (const outfit of beforeOutfits.filter((o) => changedOutfits.some((c) => c.id === o.id))) await repo.saveOutfit?.(outfit);
        for (const rule of beforeRules.filter((r) => changedRules.some((c) => c.id === r.id))) await repo.saveRule?.(rule);
        await persistDefs(store, beforeDefs);
        draw(root, store, nav);
      },
    });
    draw(root, store, nav);
  } catch {
    S.msg = 'ما اكتملش الحذف، راجع العنصر وقطعه قبل ما تجرب تاني';
    await store.refresh?.();
    draw(root, store, nav);
  }
}

/* ---------------- SCR-26 أوزان الاقتراح ---------------- */
const WEIGHT_META = [
  ['neglect', 'إنقاذ المنسي', 'يرفع القطع اللي ما اتلبستش من زمان'],
  ['antiRepeat', 'منع التكرار', 'يبعد عن القطع والأطقم اللي اتلبست قريب'],
  ['color', 'تناسق الألوان', 'يفضّل الألوان اللي تمشي مع بعضها'],
  ['context', 'ملاءمة السياق', 'الجو والمناسبة والرسمية'],
  ['preferences', 'تفضيلاتي', 'قواعدك الشخصية والقطع المفضلة'],
];
const DEFAULT_WEIGHTS = { neglect: 30, antiRepeat: 25, color: 25, context: 10, preferences: 10 };

function normalizeW(w) {
  const res = safe(() => defsMod.normalizeWeights?.(w), null);
  if (res?.effective) return res;
  const raw = {};
  WEIGHT_META.forEach(([k]) => { raw[k] = Math.max(0, Math.min(70, Number(w?.[k]) || 0)); });
  const sum = Object.values(raw).reduce((s, v) => s + v, 0) || 100;
  const effective = {};
  WEIGHT_META.forEach(([k]) => { effective[k] = (raw[k] / sum) * 100; });
  return { raw, effective, clamped: [] };
}
function previewSuggestions(store, weights) {
  const worlds = defList(store, 'worlds').filter((w) => !w.archived);
  const enabled = arr(store.settings.enabledWorlds).length ? store.settings.enabledWorlds : worlds.map((w) => w.id);
  const world = enabled.find((id) => worlds.some((w) => w.id === id)) || worlds[0]?.id || 'outing';
  const out = safe(() => suggestMod.suggestOutfits?.({
    items: store.items, wearLog: store.wearLog, rules: store.rules,
    settings: { ...store.settings, weights },
    context: { world, today: store.today, lockedItemIds: [], excludeOutfitKeys: [] },
  }), null);
  const list = Array.isArray(out) ? out : arr(out?.suggestions || out?.outfits);
  return list.slice(0, 3).map((s) => {
    const ids = arr(s.itemIds).length ? s.itemIds
      : arr(s.slots).map((x) => x.itemId).concat(arr(s.items).map((i) => i.id));
    return {
      ids: ids.filter(Boolean),
      key: s.key || s.outfitKey || [...ids].sort().join('|'),
      score: typeof s.score === 'number' ? s.score : (typeof s.total === 'number' ? s.total : null),
      reason: s.reason || s.reasonAr || arr(s.reasons).join('، ') || '',
    };
  }).filter((s) => s.ids.length);
}
function previewHtml(store, draft) {
  if (!store.items.length) return '<p class="muted">ضيف قطع الأول، والمعاينة الحية هتوريك ترتيب أطقم النهاردة مع كل تحريك.</p>';
  const saved = previewSuggestions(store, store.settings.weights || DEFAULT_WEIGHTS);
  const preview = previewSuggestions(store, draft);
  if (!preview.length) return '<p class="muted">ما فيش طقم كامل يتعرض في المعاينة دلوقتي، جرّب عالم تاني من شاشة اليوم أو كمّل قطع ناقصة.</p>';
  const savedRank = new Map(saved.map((s, i) => [s.key, i]));
  return preview.map((s, i) => {
    const names = s.ids.map((id) => store.items.find((x) => x.id === id)?.name).filter(Boolean);
    const before = savedRank.get(s.key);
    const arrow = before == null ? 'جديد في الترتيب'
      : before > i ? `صعد من المركز ${before + 1}` : before < i ? `نزل من المركز ${before + 1}` : 'نفس المركز';
    return `<div class="card preview-card">
      <div class="row row-between">
        <strong class="grow"><span class="num">${i + 1}</span>. ${esc(names.join(' + '))}</strong>
        <span class="badge">${esc(arrow)}</span>
      </div>
      <p class="muted small">${s.score != null ? `الدرجة <span class="num">${Math.round(s.score)}</span> · ` : ''}${esc(s.reason || 'ترتيب بحسب الأوزان المسودة')}</p>
    </div>`;
  }).join('');
}

function drawWeights(root, store, nav) {
  if (!S.weightsDraft) S.weightsDraft = { ...DEFAULT_WEIGHTS, ...(store.settings.weights || {}) };
  const draft = S.weightsDraft;
  const { effective } = normalizeW(draft);
  root.innerHTML = `
    ${subHead('أوزان الاقتراح')}
    ${msgHtml()}
    <p class="muted">حرّك المنزلقات وشوف ترتيب أطقم النهاردة بيتغير قدامك قبل ما تثبّت. النسبة الفعلية بتتطبّع دايمًا لمجموع 100%.</p>
    ${WEIGHT_META.map(([key, label, hint]) => `
      <div class="slider-row field weight-field">
        <div class="row row-between">
          <label for="weight-${key}"><strong>${esc(label)}</strong></label>
          <span><span class="num" data-weight-raw="${key}">${draft[key]}</span>
          <span class="muted small">· فعلي <span class="num" data-weight-eff="${key}">${effective[key].toFixed(1)}%</span></span></span>
        </div>
        <input type="range" id="weight-${key}" data-weight="${key}" min="0" max="70" step="5" value="${draft[key]}"
          aria-label="${esc(label)}، الوزن الخام ${draft[key]} والفعلي ${effective[key].toFixed(1)} بالمئة" class="weight-range">
        <p class="hint">${esc(hint)}</p>
      </div>`).join('')}
    ${groupHead('معاينة حية: أطقم النهاردة بالأوزان دي')}
    <div id="weights-preview" class="stack" aria-live="polite">${previewHtml(store, draft)}</div>
    <div class="row row-wrap row-actions">
      <button type="button" class="btn btn-primary" data-act="weights-save">احفظ الأوزان</button>
      <button type="button" class="btn btn-outline" data-act="weights-cancel">إلغاء</button>
      <button type="button" class="btn btn-outline" data-act="weights-restore">استعادة الافتراضي</button>
    </div>`;
  wireNav(root, store, nav);

  const debouncedPreview = (common.debounce || ((fn, ms) => {
    let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }))(() => {
    const box = root.querySelector('#weights-preview');
    if (box?.isConnected) box.innerHTML = previewHtml(store, S.weightsDraft);
    store.fillPhotos?.(root);
  }, 150);

  root.querySelectorAll('[data-weight]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.dataset.weight;
      let value = Number(slider.value);
      const others = WEIGHT_META.filter(([k]) => k !== key).reduce((s, [k]) => s + (Number(draft[k]) || 0), 0);
      if (value === 0 && others === 0) {
        value = 5;
        slider.value = '5';
        S.msg = 'لازم وزن واحد على الأقل يبقى شغال';
        const msgEl = root.querySelector('.error-text');
        if (!msgEl) { draft[key] = value; draw(root, store, nav); return; }
        msgEl.textContent = S.msg;
      }
      draft[key] = value;
      const eff = normalizeW(draft).effective;
      WEIGHT_META.forEach(([k]) => {
        const rawEl = root.querySelector(`[data-weight-raw="${k}"]`);
        const effEl = root.querySelector(`[data-weight-eff="${k}"]`);
        if (rawEl) rawEl.textContent = draft[k];
        if (effEl) effEl.textContent = `${eff[k].toFixed(1)}%`;
      });
      debouncedPreview();
    });
  });

  root.querySelector('[data-act="weights-save"]').addEventListener('click', async () => {
    const sum = WEIGHT_META.reduce((s, [k]) => s + (Number(draft[k]) || 0), 0);
    if (sum <= 0) { S.msg = 'لازم وزن واحد على الأقل'; draw(root, store, nav); return; }
    try {
      await persist(store, 'weights', { ...draft });
      S.weightsDraft = null; S.msg = '';
      store.toast('اتثبّتت أوزان الاقتراح');
      draw(root, store, nav);
    } catch { S.msg = 'ما اتحفظتش الأوزان، جرّب تاني'; draw(root, store, nav); }
  });
  root.querySelector('[data-act="weights-cancel"]').addEventListener('click', () => {
    S.weightsDraft = null; S.msg = '';
    store.toast('رجعنا للأوزان المحفوظة زي ما كانت');
    draw(root, store, nav);
  });
  root.querySelector('[data-act="weights-restore"]').addEventListener('click', () => {
    S.weightsDraft = { ...DEFAULT_WEIGHTS };
    S.msg = '';
    draw(root, store, nav);
  });
}

/* ---------------- عن التطبيق ---------------- */
function drawAbout(root, store, nav) {
  root.innerHTML = `
    <div class="section-head sub-head">
      ${backBtn()}
      <span class="anim-wrap about-anim" aria-hidden="true">${safe(() => anim('ANIM-01', 'static'), '') || safe(() => anim('ANIM-01'), '')}</span>
      <h2 class="section-title">عن التطبيق</h2>
    </div>
    ${msgHtml()}
    <section class="card">
      <p><strong>الدولاب</strong> منظم ملابس وتدوير أطقم شخصي، بيشتغل على موبايلك بس ومن غير حساب.</p>
      <p>الدولاب ما بيتعرفش على نوع القطعة من الصورة وما بيشيلش الخلفية، وكل صورة وبيان على موبايلك بس. إحنا بنقترح اللون والاسم بس، نوع القطعة وعالمها اختيارك بلمستين.</p>
      <p class="muted">الاقتراحات قواعد معلنة تقدر تعدل أوزانها وقواعدها وتعريفاتها من هنا، وسبب كل اقتراح مكتوب جنبه. التذكير الصباحي من غير خادم ما نقدرش نضمن وصوله في معاده بالدقيقة.</p>
    </section>
    <section class="card">
      <h2 class="section-title">بياناتك</h2>
      <p class="muted">عندك ${store.items.length} قطعة و${store.outfits.length} طقم و${store.wearLog.length} سجل لبس على الجهاز ده.
      مسح بيانات المتصفح بيمسح الدولاب إن لم توجد نسخة ملف، فصدّر نسخة من قسم النسخ الاحتياطي كل فترة.</p>
      <button type="button" class="btn btn-outline" data-nav="backup">روح للنسخ الاحتياطي</button>
    </section>
    <section class="card">
      <h2 class="section-title">التراخيص</h2>
      <p class="muted">الخطوط IBM Plex Sans Arabic وLemonada وRakkas بترخيص SIL Open Font License،
      والأيقونات من عائلة Phosphor بترخيص MIT. ملفات التراخيص محفوظة مع خطوط التطبيق.</p>
      <p class="muted small" data-app-version>${APP_VERSION_LABEL} · يعمل دون اتصال بعد أول تحميل · التحديثات توصلك تلقائيًا</p>
    </section>`;
  wireNav(root, store, nav);
}
