// ui/icon-picker.js — ورقة اختيار أيقونة القطعة من مكتبة الملابس الكاملة.
// بحث عربي، مجموعات حسب النوع، معاينة بلون القطعة كما اختاره المستخدم
// بالضبط، وتعديل اللون داخل الورقة نفسها (لوحة ألوان + لون مخصص) بمعاينة
// حية. onPick(iconId|null, colorHex, colorName): null = الافتراضي حسب النوع.

import * as common from './common.js';
import {
  GARMENT_GROUPS, GARMENT_ICON_BY_ID, searchGarmentIcons, garmentIconLabel,
} from '../domain/garment-icons.js';
import { COLOR_DICTIONARY, nearestColorName } from '../domain/colors.js';

const esc = common.esc;

export function openIconPicker(store, { colorHex = '#8A8F98', currentIconId = null, defaultIconId = null, onPick } = {}) {
  let chosenColor = common.garmentColorVars(colorHex)['--garment'];
  const palette = (store.settings?.definitions?.colors || COLOR_DICTIONARY)
    .filter((c) => c && !c.archived && c.hex && c.name);

  const sheet = store.openSheet(`
    <h2 class="section-title" style="margin-top:0">اختار أيقونة القطعة</h2>
    <p class="muted small" style="margin-top:0">الأيقونة بتتلون بنفس لون القطعة اللي اخترته وبتظهر في كل مكان بدل الصورة.
      الافتراضي حسب نوعها دلوقتي: «${esc(garmentIconLabel(defaultIconId))}».</p>
    <div class="row" style="align-items:center;gap:12px">
      <h3 class="section-title grow" style="margin:0">لون القطعة</h3>
      <span class="badge" id="picker-color-name"></span>
      <label class="small muted">لون مخصص
        <input type="color" id="picker-color-custom" value="${esc(chosenColor)}"
          style="width:56px;height:48px;padding:0;border:0;background:none;vertical-align:middle">
      </label>
    </div>
    <div class="color-swatches" role="group" aria-label="لوحة ألوان القطعة">
      ${palette.map((c) => `<button type="button" class="color-swatch" data-color="${esc(c.hex)}"
        data-color-name="${esc(c.name)}" style="background:${esc(c.hex)}"
        aria-label="لون ${esc(c.name)}" aria-pressed="false"></button>`).join('')}
    </div>
    <div class="field">
      <label for="icon-search">دوّر على نوع اللبس</label>
      <input class="input" id="icon-search" type="search" placeholder="قميص، هايكول، شروال، كوتشي..."
        style="min-height:52px;width:100%" autocomplete="off">
    </div>
    <button type="button" class="btn btn-outline" data-pick="" style="min-height:52px;width:100%">
      ${common.icon('arrow-counter-clockwise')} الافتراضي حسب النوع${currentIconId ? '' : ' (المفعّل دلوقتي)'}
    </button>
    <div id="icon-groups"></div>
    <p class="hint" id="icon-empty" hidden>ما لقيناش أيقونة بالاسم ده، جرّب كلمة تانية.</p>`);

  const host = sheet.el.querySelector('#icon-groups');
  const empty = sheet.el.querySelector('#icon-empty');
  const nameBadge = sheet.el.querySelector('#picker-color-name');
  const customInput = sheet.el.querySelector('#picker-color-custom');

  // معاينة حية: كل الأيقونات في الورقة تأخذ اللون المختار فورًا.
  function applyColor(hex) {
    chosenColor = common.garmentColorVars(hex)['--garment'];
    const vars = common.garmentColorVars(chosenColor);
    sheet.el.querySelectorAll('.garment-art').forEach((art) => {
      for (const [k, v] of Object.entries(vars)) art.style.setProperty(k, v);
      const dot = art.querySelector('.garment-dot');
      if (dot) dot.style.background = chosenColor;
    });
    nameBadge.textContent = nearestColorName(chosenColor, palette);
    if (customInput.value.toUpperCase() !== chosenColor) customInput.value = chosenColor;
    sheet.el.querySelectorAll('.color-swatch').forEach((sw) => {
      sw.setAttribute('aria-pressed',
        String(sw.dataset.color.toUpperCase() === chosenColor));
    });
  }

  function draw(query = '') {
    const found = searchGarmentIcons(query);
    empty.hidden = found.length > 0;
    host.innerHTML = GARMENT_GROUPS.map((group) => {
      const icons = found.filter((i) => i.group === group.id);
      if (!icons.length) return '';
      return `<h3 class="section-title">${esc(group.label)}</h3>
        <div class="icon-picker-grid">${icons.map((icon) => `
          <button type="button" class="icon-choice" data-pick="${esc(icon.id)}"
            aria-pressed="${currentIconId === icon.id}"
            aria-label="أيقونة ${esc(icon.label)}${currentIconId === icon.id ? '، المختارة دلوقتي' : ''}">
            ${common.garmentIconArt(icon.id, chosenColor)}
            <span class="icon-choice-label">${esc(icon.label)}</span>
          </button>`).join('')}</div>`;
    }).join('');
    applyColor(chosenColor);
  }
  draw();

  sheet.el.querySelector('#icon-search').addEventListener('input', (e) => draw(e.target.value));
  customInput.addEventListener('input', (e) => applyColor(e.target.value));
  sheet.el.addEventListener('click', (e) => {
    const swatch = e.target.closest('[data-color]');
    if (swatch) { applyColor(swatch.dataset.color); return; }
    const btn = e.target.closest('[data-pick]');
    if (!btn) return;
    const picked = btn.dataset.pick || null;
    if (picked && !GARMENT_ICON_BY_ID[picked]) return;
    sheet.close();
    onPick?.(picked, chosenColor, nearestColorName(chosenColor, palette));
  });
  return sheet;
}
