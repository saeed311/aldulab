// ui/pattern-picker.js — ورقة نقشة القطعة (v16): نوع النقشة + لون خطوطها +
// عرضها، بمعاينة حية على أيقونة القطعة نفسها. onPick({type, hex, scale}).
// النقشة جزء من شكل القطعة، فبتتحفظ على القطعة وتظهر في كل مكان بدل الصورة.

import * as common from './common.js';
import { PATTERN_TYPES, defaultPatternHex } from '../domain/patterns.js';
import { COLOR_DICTIONARY, nearestColorName } from '../domain/colors.js';

const esc = common.esc;

export function openPatternPicker(store, { iconId, colorHex = '#8A8F98', pattern = null, onPick } = {}) {
  let current = {
    type: pattern?.type || 'none',
    hex: pattern?.hex || defaultPatternHex(colorHex),
    scale: pattern?.scale || 1,
  };
  const palette = (store.settings?.definitions?.colors || COLOR_DICTIONARY)
    .filter((c) => c && !c.archived && c.hex && c.name);

  const sheet = store.openSheet(`
    <div>
      <h2 class="sheet-title">نقشة القطعة</h2>
      <p class="muted">البلوفر المخطط؟ اختار نوع الخطوط ولونها، وهتظهر على أيقونة القطعة في كل شاشة.</p>
      <div class="pattern-preview-row row">
        <span class="pattern-preview" id="pattern-preview">${common.garmentIconArt(iconId, colorHex, 'garment-art-lg', current)}</span>
      </div>
      <div class="field">
        <div class="section-head"><h3 class="field-label">نوع النقشة</h3></div>
        <div class="chip-grid" role="group" aria-label="نوع النقشة">
          ${PATTERN_TYPES.map((p) => `<button type="button" class="chip" data-ptype="${esc(p.id)}"
            aria-pressed="${current.type === p.id}">${esc(p.label)}</button>`).join('')}
        </div>
      </div>
      <div class="field" id="pattern-color-field">
        <div class="section-head row">
          <h3 class="field-label grow">لون النقشة</h3>
          <span class="badge" id="pattern-color-name"></span>
        </div>
        <div class="swatch-row" role="group" aria-label="لون النقشة">
          ${palette.map((c) => `<button type="button" class="swatch" data-pcolor="${esc(c.hex)}"
            data-pcolor-name="${esc(c.name)}" style="background:${esc(c.hex)}"
            aria-label="لون ${esc(c.name)}" aria-pressed="false">
            <span class="swatch-check" aria-hidden="true">${common.icon('check')}</span></button>`).join('')}
          <label class="swatch swatch-custom" data-swatch-custom style="background:${esc(current.hex)}" title="لون مخصص">
            <input type="color" id="pattern-color-custom" class="sr-only" value="${esc(current.hex)}" aria-label="لون نقشة مخصص">
            <span class="swatch-check" aria-hidden="true">${common.icon('palette')}</span>
          </label>
        </div>
      </div>
      <div class="field" id="pattern-scale-field">
        <div class="section-head"><h3 class="field-label">عرض النقشة</h3></div>
        <div class="segmented" role="group" aria-label="عرض النقشة">
          <button type="button" class="segmented-option" data-pscale="1" aria-pressed="${current.scale === 1}">رفيعة</button>
          <button type="button" class="segmented-option" data-pscale="1.6" aria-pressed="${current.scale === 1.6}">عريضة</button>
        </div>
      </div>
      <div class="sheet-actions">
        <button type="button" class="btn btn-tertiary btn-ghost" data-pick-cancel>إلغاء</button>
        <button type="button" class="btn btn-primary grow" data-pick-done>اعتمد النقشة</button>
      </div>
    </div>`);

  const previewHost = sheet.el.querySelector('#pattern-preview');
  const colorField = sheet.el.querySelector('#pattern-color-field');
  const scaleField = sheet.el.querySelector('#pattern-scale-field');
  const colorName = sheet.el.querySelector('#pattern-color-name');
  const custom = sheet.el.querySelector('#pattern-color-custom');
  const customSw = sheet.el.querySelector('[data-swatch-custom]');

  function sync() {
    previewHost.innerHTML = common.garmentIconArt(iconId, colorHex, 'garment-art-lg', current);
    colorName.textContent = current.type === 'none' ? '' : (nearestColorName(current.hex, palette) || '');
    colorField.hidden = current.type === 'none';
    scaleField.hidden = current.type === 'none';
    custom.value = current.hex;
    if (customSw) customSw.style.background = current.hex;
    sheet.el.querySelectorAll('[data-ptype]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ptype === current.type)));
    sheet.el.querySelectorAll('[data-pscale]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pscale) === current.scale)));
    sheet.el.querySelectorAll('[data-pcolor]').forEach((sw) => sw.setAttribute('aria-pressed', String(sw.dataset.pcolor.toUpperCase() === current.hex.toUpperCase())));
  }
  sync();

  sheet.el.addEventListener('click', (e) => {
    const type = e.target.closest('[data-ptype]');
    if (type) { current.type = type.dataset.ptype; sync(); return; }
    const sw = e.target.closest('[data-pcolor]');
    if (sw) { current.hex = sw.dataset.pcolor; sync(); return; }
    const scale = e.target.closest('[data-pscale]');
    if (scale) { current.scale = Number(scale.dataset.pscale); sync(); return; }
    if (e.target.closest('[data-pick-cancel]')) { sheet.close(); return; }
    if (e.target.closest('[data-pick-done]')) {
      sheet.close();
      onPick?.(current.type === 'none' ? null : { ...current });
    }
  });
  custom.addEventListener('input', (e) => { current.hex = e.target.value; sync(); });
  return sheet;
}
