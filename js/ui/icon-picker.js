// ui/icon-picker.js — ورقة اختيار أيقونة القطعة من مكتبة الملابس الكاملة (57).
// v11 order: search first → default row → equal fixed-height icon grid →
// uniform round color row (sticky at sheet bottom so it stays reachable
// under 57 icons). Every icon previews live in the chosen garment color;
// selected = 2px ring + check badge (CSS on [aria-pressed="true"]).
// onPick(iconId|null, colorHex, colorName): null = الافتراضي حسب النوع.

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
  const previewId = currentIconId || defaultIconId;

  const sheet = store.openSheet(`
    <div >
      <h2 class="sheet-title">اختار أيقونة القطعة</h2>
      <div class="field field">
        <label class="field-label" for="icon-search">دوّر على نوع اللبس</label>
        <input class="input" id="icon-search" type="search" placeholder="قميص، هايكول، شروال، كوتشي..."
          autocomplete="off">
      </div>
      <button type="button" class="list-row sheet-choice" data-pick=""
        aria-pressed="${!currentIconId}">
        ${common.icon('arrow-counter-clockwise')}
        <span class="grow">الافتراضي حسب النوع: «${esc(garmentIconLabel(defaultIconId))}»${currentIconId ? '' : ' (المفعّل دلوقتي)'}</span>
      </button>
      <div id="icon-groups"></div>
      <p class="hint" id="icon-empty" hidden>ما لقيناش أيقونة بالاسم ده، جرّب كلمة تانية.</p>
      <div class="picker-color-bar">
        <div class="section-head row">
          <h3 class="field-label grow">لون القطعة</h3>
          <span class="picker-preview" id="picker-preview" aria-hidden="true">${common.garmentIconArt(previewId, chosenColor)}</span>
          <span class="badge" id="picker-color-name"></span>
        </div>
        <div class="swatch-row" role="group" aria-label="لوحة ألوان القطعة">
          ${palette.map((c) => `<button type="button" class="swatch" data-color="${esc(c.hex)}"
            data-color-name="${esc(c.name)}" style="background:${esc(c.hex)}"
            aria-label="لون ${esc(c.name)}" aria-pressed="false">
            <span class="swatch-check" aria-hidden="true">${common.icon('check')}</span></button>`).join('')}
          <label class="swatch swatch-custom" data-swatch-custom
            style="background:${esc(chosenColor)}" title="لون مخصص">
            <input type="color" id="picker-color-custom" class="sr-only" value="${esc(chosenColor)}"
              aria-label="لون مخصص">
            <span class="swatch-check" aria-hidden="true">${common.icon('palette')}</span>
          </label>
        </div>
        <p class="hint">الأيقونة بتتلون بنفس لون القطعة اللي اخترته وبتظهر في كل مكان بدل الصورة.</p>
      </div>
    </div>`);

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
    const customSw = sheet.el.querySelector('[data-swatch-custom]'); if (customSw) customSw.style.background = chosenColor;
    sheet.el.querySelectorAll('.swatch[data-color]').forEach((sw) => {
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
      return `<div class="section-head"><h3 class="field-label">${esc(group.label)}</h3></div>
        <div class="icon-picker-grid">${icons.map((icon) => `
          <button type="button" class="icon-choice" data-pick="${esc(icon.id)}"
            aria-pressed="${currentIconId === icon.id}"
            aria-label="أيقونة ${esc(icon.label)}${currentIconId === icon.id ? '، المختارة دلوقتي' : ''}">
            ${currentIconId === icon.id ? `<span class="choice-check" aria-hidden="true">${common.icon('check')}</span>` : ''}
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
