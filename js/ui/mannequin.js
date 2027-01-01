// mannequin.js — مانيكان «الدولاب» (v16): شخصية SVG بتلبس القطع بترتيب طبقات
// حقيقي — الجاكيت فوق البلوفر ومفتوح فيبان اللي تحته، البنطلون فوق الجزم،
// والإكسسوار (طرحة/كاب/شال) فوق الكل. كل جارمة بتاخد لون قطتعها ونقشتها.
// باني سلاسل نقي (بلا DOM) عشان يتختبر ويتعرض في أي شاشة.

import { esc, garmentColorVars } from './common.js';
import { patternOf, patternDefs } from '../domain/patterns.js';

let seq = 0;

function partStyle(item, role, idBase) {
  const hex = item?.colorHex || '#8A8F98';
  const vars = garmentColorVars(hex);
  const pat = patternOf(item);
  let defs = '';
  let fill = 'var(--garment)';
  if (pat && pat.type !== 'none') {
    const pid = `${idBase}-${role}`;
    defs = patternDefs(pid, pat.type, pat.scale);
    fill = `url(#${pid})`;
    vars['--garment-pattern'] = pat.hex;
  }
  const style = Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
  return { defs, style, fill };
}

// قطع المانيكان من slots ({role,itemId}) + store.items
export function partsFromSlots(store, slots) {
  return (slots || [])
    .map((s) => ({ role: s.role || s.roleId || '', item: (store.items || []).find((i) => i.id === s.itemId) }))
    .filter((p) => p.item);
}

// الأشكال مرسومة مرة واحدة لكل جارمة، وبتتعبأ بلون/نقشة القطعة.
// المقاسات: كتف 84..156 عند y≈94، وسط لحد 212، حوض 198، رجل لحد 372.
const SHAPES = {
  // علوي: جسم + كمين ضيقين بزاوية طبيعية + فتحة رقبة صغيرة
  top: (fill) => `<g fill="${fill}">
      <path d="M84 96 Q120 74 156 96 L156 212 Q120 220 84 212 Z"/>
      <rect x="62" y="94" width="22" height="72" rx="11" transform="rotate(8 84 94)"/>
      <rect x="156" y="94" width="22" height="72" rx="11" transform="rotate(-8 156 94)"/>
      <ellipse cx="120" cy="93" rx="14" ry="7" class="mq-cut"/>
    </g>`,
  // سفلي: حوض + رجلين بفتحة بينهم
  bottom: (fill) => `<g fill="${fill}">
      <path d="M86 198 L154 198 L152 246 L150 372 L128 372 L126 246 L114 246 L112 372 L90 372 L88 246 Z"/>
    </g>`,
  // قطعة واحدة: جسم متسع لحد الركبة
  one: (fill) => `<g fill="${fill}">
      <path d="M84 94 Q120 72 156 94 L168 300 Q120 312 72 300 Z"/>
      <rect x="62" y="92" width="22" height="68" rx="11" transform="rotate(8 84 92)"/>
      <rect x="156" y="92" width="22" height="68" rx="11" transform="rotate(-8 156 92)"/>
      <ellipse cx="120" cy="91" rx="14" ry="7" class="mq-cut"/>
    </g>`,
  // طبقة خارجية مفتوحة: نصين طويلين فوق العلوي + كمين + ياقة،
  // والوسط مفتوح فيبان اللي تحتها (بلوفر/قميص).
  outer: (fill) => `<g fill="${fill}">
      <rect x="62" y="94" width="22" height="76" rx="11" transform="rotate(8 84 94)"/>
      <rect x="156" y="94" width="22" height="76" rx="11" transform="rotate(-8 156 94)"/>
      <path d="M84 90 L104 96 L102 246 L80 246 L82 122 Z"/>
      <path d="M156 90 L136 96 L138 246 L160 246 L158 122 Z"/>
      <path d="M84 90 L96 94 L94 128 L84 118 Z" class="mq-shade"/>
      <path d="M156 90 L144 94 L146 128 L156 118 Z" class="mq-shade"/>
    </g>`,
  shoes: (fill) => `<g fill="${fill}">
      <rect x="86" y="352" width="30" height="36" rx="10"/>
      <rect x="124" y="352" width="30" height="36" rx="10"/>
      <rect x="84" y="380" width="34" height="9" rx="4" class="mq-shade"/>
      <rect x="122" y="380" width="34" height="9" rx="4" class="mq-shade"/>
    </g>`,
};

function accessoryShape(item) {
  const sub = String(item?.subcategory || '');
  const like = (words) => words.some((w) => sub.includes(w));
  if (like(['طرحة', 'حجاب', 'ايشارب', 'tarha'])) {
    return `<g fill="var(--garment)">
      <path d="M88 26 Q120 -4 152 26 Q154 60 150 84 L136 84 Q142 52 120 40 Q98 52 104 84 L90 84 Q86 56 Z"/>
      <path d="M104 84 L98 132 L112 128 L114 88 Z"/>
      <path d="M136 84 L142 132 L128 128 L126 88 Z"/>
    </g>`;
  }
  if (like(['كاب', 'طاقية', 'آيس', 'beanie', 'cap'])) {
    return `<g fill="var(--garment)">
      <path d="M94 26 Q96 6 120 6 Q144 6 146 26 L146 34 L94 34 Z"/>
      <path d="M146 30 L160 34 L158 40 L146 38 Z" class="mq-shade"/>
    </g>`;
  }
  if (like(['شال', 'كوفية', 'scarf'])) {
    return `<g fill="var(--garment)">
      <rect x="98" y="70" width="44" height="14" rx="7"/>
      <path d="M104 80 L98 132 L112 128 L114 84 Z"/>
    </g>`;
  }
  return '';
}

/**
 * mannequinHtml — يرجع <div class="mannequin…"><svg …>.
 * parts: [{role, item}] — أي أدوار مش موجودة بتظهر كجسم مانيكان عادي.
 * opts: {size: 'sm'|'md'|'lg', label}
 */
export function mannequinHtml(parts = [], { size = 'md', label = '' } = {}) {
  const base = `mq${++seq}`;
  const byRole = {};
  for (const p of parts) if (p && p.item) byRole[p.role || ''] = p;

  const garment = (role, shapesKey = role) => {
    const p = byRole[role];
    if (!p || !SHAPES[shapesKey]) return '';
    const { defs, style, fill } = partStyle(p.item, role, base);
    // الـdefs جوه نفس <g> الملوّن عشان <pattern> يورث --garment/--garment-pattern
    // من القطعة دي تحديدًا. لو حطيناها على مستوى الـSVG كانت النقشة بتطلع شفافة.
    return `<g style="${style}">${defs}${SHAPES[shapesKey](fill)}</g>`;
  };
  const acc = byRole.accessory;
  let accHtml = '';
  if (acc) {
    const { defs, style } = partStyle(acc.item, 'accessory', base);
    const shape = accessoryShape(acc.item);
    if (shape) accHtml = `<g style="${style}">${defs}${shape}</g>`;
  }

  // ترتيب الرسم: جسم → جزم → سفلي → علوي/قطعة واحدة → خارجي → إكسسوار
  const layers = [];
  const one = byRole.one;
  if (one) {
    layers.push(garment('one', 'one'));
  } else {
    layers.push(garment('shoes', 'shoes'));
    layers.push(garment('bottom', 'bottom'));
    layers.push(garment('top', 'top'));
    layers.push(garment('outer', 'outer'));
  }
  if (one) layers.push(garment('outer', 'outer')); // جاكيت فوق الفستان
  layers.push(accHtml);

  // v17: الطبقات بتلبس نفسها بالترتيب (نفس ترتيب الرسم) — بس على المانيكان
  // الكبير في اليوم/الباني/التفاصيل، مش على صور الكروت في القوايم.
  let order = 0;
  const dressed = layers.filter(Boolean)
    .map((l) => `<g class="mq-layer" style="--mq-i:${order++}">${l}</g>`)
    .join('\n    ');

  return `<div class="mannequin mannequin-${esc(size)}${size !== 'sm' ? ' mq-dress' : ''}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>
  <svg viewBox="0 0 240 420" fill="none" focusable="false">
    <ellipse cx="120" cy="404" rx="64" ry="8" class="mq-floor"/>
    <g class="mq-skin">
      <ellipse cx="120" cy="48" rx="24" ry="28"/>
      <rect x="110" y="70" width="20" height="20" rx="5"/>
      <path d="M84 90 L156 90 L150 210 L90 210 Z"/>
      <rect x="64" y="94" width="15" height="152" rx="7"/>
      <rect x="161" y="94" width="15" height="152" rx="7"/>
      <circle cx="71.5" cy="252" r="8"/>
      <circle cx="168.5" cy="252" r="8"/>
      <rect x="92" y="200" width="24" height="170" rx="10"/>
      <rect x="124" y="200" width="24" height="170" rx="10"/>
    </g>
    ${dressed}
  </svg></div>`;
}

export function mannequinFromSlots(store, slots, opts = {}) {
  return mannequinHtml(partsFromSlots(store, slots), opts);
}

// هل فيه قطع كفاية تستاهل مانيكان؟ (الأدوار اللي بترسم فقط)
const VISIBLE = new Set(['top', 'one', 'bottom', 'outer', 'shoes', 'accessory']);
export function hasVisibleParts(parts) {
  return (parts || []).some((p) => p?.item && VISIBLE.has(p.role));
}
