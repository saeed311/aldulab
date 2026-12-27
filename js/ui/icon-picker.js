// ui/icon-picker.js — ورقة اختيار أيقونة القطعة من مكتبة الملابس الكاملة.
// بحث عربي، مجموعات حسب النوع، معاينة بلون القطعة، ورجوع للافتراضي.
// onPick(iconId) للاختيار الصريح، onPick(null) للافتراضي حسب النوع.

import * as common from './common.js';
import {
  GARMENT_GROUPS, GARMENT_ICON_BY_ID, searchGarmentIcons, garmentIconLabel,
} from '../domain/garment-icons.js';

const esc = common.esc;

export function openIconPicker(store, { colorHex = '#8A8F98', currentIconId = null, defaultIconId = null, onPick } = {}) {
  const sheet = store.openSheet(`
    <h2 class="section-title" style="margin-top:0">اختار أيقونة القطعة</h2>
    <p class="muted small" style="margin-top:0">الأيقونة بتتلون بلون القطعة وبتظهر في كل مكان بدل الصورة.
      الافتراضي حسب نوعها دلوقتي: «${esc(garmentIconLabel(defaultIconId))}».</p>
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
            ${common.garmentIconArt(icon.id, colorHex)}
            <span class="icon-choice-label">${esc(icon.label)}</span>
          </button>`).join('')}</div>`;
    }).join('');
  }
  draw();

  sheet.el.querySelector('#icon-search').addEventListener('input', (e) => draw(e.target.value));
  sheet.el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick]');
    if (!btn) return;
    const picked = btn.dataset.pick || null;
    if (picked && !GARMENT_ICON_BY_ID[picked]) return;
    sheet.close();
    onPick?.(picked);
  });
  return sheet;
}
