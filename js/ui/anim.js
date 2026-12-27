/* «الدولاب» ANIM-01..12: transparent inline SVG illustrations.
   No background rect, no raster, no text. Flat token fills only, so each
   drawing floats on --bg or --surface in both themes. Motion lives in
   css/components.css (.anim-NN .part-*), transform/opacity only, once or
   a short settle; prefers-reduced-motion leaves the finished static pose.
   viewBox 240x180 (4:3) for every asset. */

const S = 'stroke-linecap="round" stroke-linejoin="round"';
const shirt = (fill, stroke, x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M92 62 L64 82 L80 100 L88 94 L88 146 L152 146 L152 94 L160 100 L176 82 L148 62 Q120 76 92 62 Z" fill="${fill}" stroke="${stroke}" stroke-width="3" ${S}/><path d="M96 118 H144" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/></g>`;
const pants = (fill, stroke, x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M92 40 H148 L154 148 H128 L120 84 L112 148 H86 Z" fill="${fill}" stroke="${stroke}" stroke-width="3" ${S}/><path d="M92 58 H148" stroke="${stroke}" stroke-width="2.5" ${S}/></g>`;
const shoe = (x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M34 122 L36 92 Q72 86 96 66 Q114 52 132 68 Q162 92 198 100 Q212 104 210 118 L209 124 Z" fill="var(--accent-soft)" stroke="var(--ink)" stroke-width="3" ${S}/><path d="M32 124 H212 L210 138 Q120 144 34 138 Z" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="3" ${S}/><path d="M40 131 H204" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/><path d="M104 76 L122 88 M116 68 L134 80 M130 66 L146 78" stroke="var(--teal)" stroke-width="3.5" ${S}/></g>`;
const hanger = (cx = 120, top = 26, w = 46) =>
  `<path d="M${cx} ${top + 22} v-8 a9 9 0 1 1 9-9" fill="none" stroke="var(--border-strong)" stroke-width="3.5" ${S}/><path d="M${cx} ${top + 22} L${cx - w} ${top + 48} M${cx} ${top + 22} L${cx + w} ${top + 48}" stroke="var(--border-strong)" stroke-width="3.5" ${S}/>`;

const ART = {
  /* ANIM-01 wardrobe doors open on ordered clothes (onboarding promise) */
  'ANIM-01': `
    <ellipse cx="120" cy="168" rx="76" ry="7" fill="var(--ink)" opacity=".12"/>
    <rect x="48" y="16" width="144" height="148" rx="10" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="3.5"/>
    <rect x="57" y="25" width="126" height="130" rx="7" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 5"/>
    <path d="M60 48 H180" stroke="var(--border-strong)" stroke-width="4" ${S}/>
    <g class="part-clothes">
      ${shirt('var(--teal-soft)', 'var(--teal)', 24, 24, 0.46)}
      ${shirt('var(--accent-soft)', 'var(--accent)', 57, 24, 0.46)}
      ${shirt('var(--primary-soft)', 'var(--primary)', 90, 24, 0.46)}
    </g>
    <path d="M60 126 H180" stroke="var(--border-strong)" stroke-width="3" ${S}/>
    <rect x="68" y="134" width="44" height="14" rx="4" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="2.5"/>
    <path d="M74 141 H106" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/>
    <rect x="128" y="134" width="44" height="14" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <path d="M134 141 H166" stroke="var(--teal)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/>
    <g class="part-door-l"><rect x="48" y="16" width="72" height="148" rx="10" fill="var(--primary)" stroke="var(--ink)" stroke-width="3.5"/><rect x="58" y="27" width="52" height="126" rx="7" fill="none" stroke="var(--accent-bright)" stroke-width="2" stroke-dasharray="6 5"/><circle cx="108" cy="92" r="5.5" fill="var(--accent-bright)" stroke="var(--ink)" stroke-width="2"/></g>
    <g class="part-door-r"><rect x="120" y="16" width="72" height="148" rx="10" fill="var(--primary)" stroke="var(--ink)" stroke-width="3.5"/><rect x="130" y="27" width="52" height="126" rx="7" fill="none" stroke="var(--accent-bright)" stroke-width="2" stroke-dasharray="6 5"/><circle cx="132" cy="92" r="5.5" fill="var(--accent-bright)" stroke="var(--ink)" stroke-width="2"/></g>`,
  /* ANIM-02 hanger + shirt settling (empty wardrobe, add explainer) */
  'ANIM-02': `<g class="part-swing">${hanger(120, 22)}${shirt('var(--teal-soft)', 'var(--teal)', 0, 8)}</g>`,
  /* ANIM-03 jacket zipper slides (jackets chip, missing outer layer) */
  'ANIM-03': `
    <path d="M92 44 L62 62 L76 140 L92 134 L92 158 L148 158 L148 134 L164 140 L178 62 L148 44 L132 62 H108 Z" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3.5" ${S}/>
    <path d="M108 44 L120 66 L132 44" fill="none" stroke="var(--primary)" stroke-width="3" ${S}/>
    <path d="M120 66 V158" stroke="var(--border-strong)" stroke-width="3" stroke-dasharray="4 4" ${S}/>
    <path d="M96 132 H112 M128 132 H144" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/>
    <g class="part-zip"><rect x="113" y="70" width="14" height="18" rx="4" fill="var(--accent-bright)" stroke="var(--ink)" stroke-width="2.5"/><circle cx="120" cy="94" r="5" fill="none" stroke="var(--ink)" stroke-width="2.5"/></g>`,
  /* ANIM-04 sneaker steps and settles (shoes group, empty shoes) */
  'ANIM-04': `<g class="part-step">${shoe(14, 8)}</g><path d="M44 160 H206" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="6 6" ${S}/>`,
  /* ANIM-05 tracksuit top and bottom align (sport world) */
  'ANIM-05': `
    <g class="part-top"><path d="M94 26 Q120 12 146 26 L168 44 L154 62 L148 56 L148 92 L92 92 L92 56 L86 62 L72 44 Z" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="3.5" ${S}/><path d="M104 30 Q120 42 136 30" fill="none" stroke="var(--teal)" stroke-width="3" ${S}/><path d="M92 82 H148" stroke="var(--accent)" stroke-width="3" stroke-dasharray="5 5" ${S}/></g>
    <g class="part-bottom">${pants('var(--primary-soft)', 'var(--primary)', 34, 58, 0.72)}</g>`,
  /* ANIM-06 homewear top and slippers rise in (home world) */
  'ANIM-06': `
    <g class="part-rise">${shirt('var(--accent-soft)', 'var(--accent)', 10, -18, 0.92)}<circle cx="120" cy="86" r="3.5" fill="var(--accent)"/><circle cx="120" cy="102" r="3.5" fill="var(--accent)"/></g>
    <g class="part-rise-2">
      <path d="M62 152 Q62 134 88 134 L108 134 Q118 134 118 144 L118 152 Z" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="3" ${S}/>
      <path d="M128 152 Q128 134 154 134 L174 134 Q184 134 184 144 L184 152 Z" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="3" ${S}/>
      <path d="M62 152 H118 M128 152 H184" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/>
    </g>`,
  /* ANIM-07 folded innerwear drawer, no body (under world) */
  'ANIM-07': `
    <rect x="46" y="66" width="148" height="92" rx="10" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="3.5"/>
    <g class="part-fold"><rect x="60" y="44" width="52" height="34" rx="8" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="3"/><path d="M66 61 H106" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/></g>
    <g class="part-fold-2"><rect x="94" y="34" width="52" height="34" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/><path d="M100 51 H140" stroke="var(--teal)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/></g>
    <g class="part-fold-3"><rect x="128" y="44" width="52" height="34" rx="8" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3"/><path d="M134 61 H174" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 5" ${S}/></g>
    <path d="M96 112 H144" stroke="var(--border-strong)" stroke-width="4" ${S}/>
    <path d="M58 138 H182" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="6 6" ${S}/>`,
  /* ANIM-08 washing machine drum turns twice and rests (in wash) */
  'ANIM-08': `
    <rect x="64" y="20" width="112" height="144" rx="14" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="3.5"/>
    <circle cx="86" cy="40" r="7" fill="none" stroke="var(--border-strong)" stroke-width="3"/>
    <circle cx="112" cy="40" r="3.5" fill="var(--teal)"/><circle cx="128" cy="40" r="3.5" fill="var(--accent-bright)"/>
    <path d="M142 40 H164" stroke="var(--border-strong)" stroke-width="3" ${S}/>
    <circle cx="120" cy="104" r="40" fill="var(--teal-soft)" stroke="var(--teal)" stroke-width="3.5"/>
    <g class="part-drum">
      <path d="M92 118 Q104 92 128 96 Q148 100 146 120 Q124 132 92 118 Z" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3" ${S}/>
      <path d="M98 128 Q120 116 142 128" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="5 5" ${S}/>
    </g>
    <circle class="part-bubble" cx="102" cy="86" r="6" fill="none" stroke="var(--teal)" stroke-width="2.5"/>
    <circle class="part-bubble" cx="134" cy="80" r="4.5" fill="none" stroke="var(--teal)" stroke-width="2.5"/>
    <circle class="part-bubble" cx="146" cy="96" r="3.5" fill="none" stroke="var(--teal)" stroke-width="2.5"/>`,
  /* ANIM-09 outfit pieces assemble in wearing order (builder complete) */
  'ANIM-09': `
    <g class="part-in-r">${shirt('var(--teal-soft)', 'var(--teal)', -6, -34, 0.78)}</g>
    <g class="part-in-l">${pants('var(--primary-soft)', 'var(--primary)', 6, 26, 0.62)}</g>
    <g class="part-in-b">${shoe(58, 92, 0.55)}</g>`,
  /* ANIM-10 empty wardrobe, one piece waiting (first empty, world empty) */
  'ANIM-10': `
    <rect x="56" y="22" width="128" height="140" rx="10" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="3.5"/>
    <path d="M66 52 H174" stroke="var(--border-strong)" stroke-width="3.5" ${S}/>
    ${hanger(96, 44, 30)}${shirt('var(--accent-soft)', 'var(--accent)', 30, 44, 0.55)}
    <path d="M66 134 H174" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="6 6" ${S}/>
    <g class="part-door-r"><rect x="120" y="22" width="64" height="140" rx="10" fill="var(--primary)" stroke="var(--ink)" stroke-width="3.5"/><circle cx="132" cy="94" r="5" fill="var(--accent-bright)"/></g>`,
  /* ANIM-11 success check settles over a worn piece (wore it today) */
  'ANIM-11': `
    ${shirt('var(--teal-soft)', 'var(--teal)', -16, 6, 0.94)}
    <g class="part-badge"><circle cx="168" cy="52" r="27" fill="var(--accent-bright)" stroke="var(--ink)" stroke-width="3"/><circle cx="168" cy="52" r="20" fill="none" stroke="var(--on-accent)" stroke-width="2" stroke-dasharray="4 4"/></g>
    <path class="part-check" d="M154 53 L164 63 L184 41" fill="none" stroke="var(--on-accent)" stroke-width="5.5" ${S}/>`,
  /* ANIM-12 suggestion label card reveals, pieces align (today reveal) */
  'ANIM-12': `
    <g class="part-card">
      <path d="M120 8 V30" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="4 4" ${S}/>
      <rect x="44" y="30" width="152" height="128" rx="14" fill="var(--surface-2)" stroke="var(--border-strong)" stroke-width="3"/>
      <rect x="54" y="40" width="132" height="108" rx="10" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 5"/>
      <circle cx="120" cy="30" r="8" fill="var(--bg)" stroke="var(--border-strong)" stroke-width="2.5"/>
    </g>
    <g class="part-in-r">${shirt('var(--teal-soft)', 'var(--teal)', 18, 26, 0.58)}</g>
    <g class="part-in-l">${pants('var(--primary-soft)', 'var(--primary)', 90, 45, 0.52)}</g>`,
};

export const ANIM_IDS = Object.keys(ART);

/** anim('ANIM-01') | anim(1) | anim('01') -> transparent inline SVG string. */
export function anim(id, cls = '') {
  const n = String(id).replace(/\D/g, '').padStart(2, '0');
  const key = `ANIM-${n}`;
  const body = ART[key];
  if (!body) return '';
  return `<svg class="anim-svg anim-${n}${cls ? ' ' + cls : ''}" viewBox="0 0 240 180" fill="none" aria-hidden="true" focusable="false">${body}</svg>`;
}
