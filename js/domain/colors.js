// الألوان: قاموس عربي ثابت، تحويلات Lab/HSL، تناسق الطقم، median-cut.
// منطق نقي بلا DOM. المرجع: خطة §6.3-6.7 و§7.5 (ALG-09..ALG-16, ALG-28..ALG-32).

// temperature: 'warm' | 'cool' | 'neutral'. family تُستخدم في حدّ الألوان المميزة.
export const COLOR_DICTIONARY = [
  { name: 'أسود', hex: '#1A1A1A', family: 'أسود', temperature: 'neutral', neutral: true },
  { name: 'أبيض', hex: '#F7F7F2', family: 'أبيض', temperature: 'neutral', neutral: true },
  { name: 'أوف وايت', hex: '#EFE6D8', family: 'أبيض', temperature: 'warm', neutral: true },
  { name: 'رمادي فاتح', hex: '#B8BCC0', family: 'رمادي', temperature: 'cool', neutral: true },
  { name: 'فحمي', hex: '#4A4F55', family: 'رمادي', temperature: 'cool', neutral: true },
  { name: 'كحلي', hex: '#1F2A44', family: 'كحلي', temperature: 'cool', neutral: true },
  { name: 'أزرق جينز', hex: '#3B5B7E', family: 'أزرق', temperature: 'cool', neutral: true },
  { name: 'بيج', hex: '#D6C2A3', family: 'بيج', temperature: 'warm', neutral: true },
  { name: 'جملي', hex: '#C19A6B', family: 'بني', temperature: 'warm', neutral: true },
  { name: 'كاكي', hex: '#8A7D5A', family: 'بيج', temperature: 'warm', neutral: true },
  { name: 'بني', hex: '#6B4632', family: 'بني', temperature: 'warm', neutral: true },
  { name: 'بني غامق', hex: '#3E2A20', family: 'بني', temperature: 'warm', neutral: true },
  { name: 'ذهبي', hex: '#B08D3E', family: 'ذهبي', temperature: 'warm', neutral: true },
  { name: 'فضي', hex: '#C0C4C8', family: 'رمادي', temperature: 'cool', neutral: true },
  { name: 'أزرق', hex: '#2456A6', family: 'أزرق', temperature: 'cool', neutral: false },
  { name: 'سماوي', hex: '#7FB3D9', family: 'أزرق', temperature: 'cool', neutral: false },
  { name: 'تركوازي', hex: '#1E8A8A', family: 'تركوازي', temperature: 'cool', neutral: false },
  { name: 'أخضر', hex: '#2E7D4F', family: 'أخضر', temperature: 'cool', neutral: false },
  { name: 'زيتي', hex: '#6B7043', family: 'أخضر', temperature: 'warm', neutral: false },
  { name: 'نعناعي', hex: '#A8C3A0', family: 'أخضر', temperature: 'cool', neutral: false },
  { name: 'أحمر', hex: '#B3272D', family: 'أحمر', temperature: 'warm', neutral: false },
  { name: 'نبيتي', hex: '#6E1423', family: 'أحمر', temperature: 'warm', neutral: false },
  { name: 'مرجاني', hex: '#E2725B', family: 'أحمر', temperature: 'warm', neutral: false },
  { name: 'وردي', hex: '#E58AA5', family: 'وردي', temperature: 'warm', neutral: false },
  { name: 'برتقالي', hex: '#E07B2A', family: 'برتقالي', temperature: 'warm', neutral: false },
  { name: 'أصفر', hex: '#E3B505', family: 'أصفر', temperature: 'warm', neutral: false },
  { name: 'خردلي', hex: '#C9A227', family: 'أصفر', temperature: 'warm', neutral: false },
  { name: 'موف', hex: '#6C4A8A', family: 'بنفسجي', temperature: 'cool', neutral: false },
  { name: 'ليلكي', hex: '#B9A7D9', family: 'بنفسجي', temperature: 'cool', neutral: false },
];

export function isValidHex(hex) {
  return typeof hex === 'string' && /^#?[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function normalizeHex(hex) {
  if (!isValidHex(hex)) return null;
  const h = hex.trim().replace(/^#/, '').toUpperCase();
  return `#${h}`;
}

export function hexToRgb(hex) {
  const n = normalizeHex(hex);
  if (!n) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

// sRGB -> XYZ (D65) -> CIE Lab. ALG-11.
export function rgbToLab({ r, g, b }) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const R = lin(r); const G = lin(g); const B = lin(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1.0;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

const labCache = new Map();
export function hexToLab(hex) {
  const key = normalizeHex(hex) || '#808080';
  if (!labCache.has(key)) labCache.set(key, rgbToLab(hexToRgb(key)));
  return labCache.get(key);
}

export function labDistance(hexA, hexB) {
  const A = hexToLab(hexA); const B = hexToLab(hexB);
  return Math.hypot(A.L - B.L, A.a - B.a, A.b - B.b);
}

export function rgbToHsl({ r, g, b }) {
  const R = r / 255; const G = g / 255; const B = b / 255;
  const max = Math.max(R, G, B); const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) * 60;
  else if (max === G) h = ((B - R) / d + 2) * 60;
  else h = ((R - G) / d + 4) * 60;
  return { h, s, l };
}

const hslCache = new Map();
export function hexToHsl(hex) {
  const key = normalizeHex(hex) || '#808080';
  if (!hslCache.has(key)) hslCache.set(key, rgbToHsl(hexToRgb(key)));
  return hslCache.get(key);
}

// أقرب اسم لون بمسافة CIE76 في Lab. customColors: تعريفات ألوان المستخدم
// [{name,hex,neutral,temperature,archived?}] وتشارك فورًا في التسمية (ALG-47).
export function nearestColorName(hex, customColors) {
  const entry = nearestColorEntry(hex, customColors);
  return entry ? entry.name : 'رمادي فاتح';
}

export function nearestColorEntry(hex, customColors) {
  const target = hexToLab(hex);
  const pool = [];
  if (Array.isArray(customColors)) {
    for (const c of customColors) {
      if (c && !c.archived && c.name && isValidHex(c.hex)) pool.push(c);
    }
  }
  for (const c of COLOR_DICTIONARY) pool.push(c);
  let best = null; let bestD = Infinity;
  for (const c of pool) {
    const lab = hexToLab(c.hex);
    const d = Math.hypot(target.L - lab.L, target.a - lab.a, target.b - lab.b);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

// بيانات لون بالاسم (أو بالمعرف داخل تعريفات المستخدم). اسم مجهول لا يُخترع له
// حياد: يُعامل كمميز بعائلته = اسمه حتى لا يختفي من حساب الألوان بصمت.
const metaCache = new Map();
const metaCacheByDefs = new WeakMap();
export function colorMeta(name, defs) {
  if (name) {
    let cache = metaCache;
    if (defs && typeof defs === 'object') {
      if (!metaCacheByDefs.has(defs)) metaCacheByDefs.set(defs, new Map());
      cache = metaCacheByDefs.get(defs);
    }
    if (cache.has(name)) return cache.get(name);
    const meta = colorMetaUncached(name, defs);
    cache.set(name, meta);
    return meta;
  }
  return colorMetaUncached(name, defs);
}

function colorMetaUncached(name, defs) {
  if (!name) return { name: '', hex: null, neutral: true, temperature: 'neutral', family: '' };
  const custom = defs && Array.isArray(defs.colors) ? defs.colors : null;
  if (custom) {
    const hit = custom.find((c) => c && (c.name === name || c.id === name));
    if (hit) {
      return {
        name: hit.name,
        hex: normalizeHex(hit.hex),
        neutral: !!hit.neutral,
        temperature: hit.temperature || 'neutral',
        family: hit.family || hit.name,
      };
    }
  }
  const hit = COLOR_DICTIONARY.find((c) => c.name === name);
  if (hit) return { ...hit };
  return { name, hex: null, neutral: false, temperature: 'neutral', family: name };
}

// --- median-cut المرجح (ALG-09) ---
// pixels: [{r,g,b,w?}] أو [[r,g,b],...]. يعيد حتى 3 عناقيد {hex, ratio}
// مرتبة تنازليًا، والنسب من الوزن الكلي بلا إعادة معايرة.
export function medianCutColors(pixels, maxBoxes = 8) {
  const pts = [];
  let totalW = 0;
  for (const p of pixels || []) {
    let r; let g; let b; let w = 1;
    if (Array.isArray(p)) { [r, g, b] = p; w = p[3] ?? 1; }
    else if (p && typeof p === 'object') { r = p.r; g = p.g; b = p.b; w = p.w ?? p.weight ?? 1; }
    if (![r, g, b].every((v) => Number.isFinite(v))) continue;
    w = Number.isFinite(w) && w > 0 ? w : 1;
    pts.push({ r, g, b, w });
    totalW += w;
  }
  if (!pts.length || totalW <= 0) return [];

  const rangeOf = (box) => {
    let best = { channel: 'r', range: -1 };
    for (const ch of ['r', 'g', 'b']) {
      let mn = Infinity; let mx = -Infinity;
      for (const p of box) { if (p[ch] < mn) mn = p[ch]; if (p[ch] > mx) mx = p[ch]; }
      if (mx - mn > best.range) best = { channel: ch, range: mx - mn };
    }
    return best;
  };
  const weightOf = (box) => box.reduce((s, p) => s + p.w, 0);

  let boxes = [pts];
  while (boxes.length < maxBoxes) {
    let pick = -1; let pickScore = -1; let pickChannel = 'r';
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const { channel, range } = rangeOf(box);
      if (range <= 0) return;
      const score = range * weightOf(box);
      if (score > pickScore) { pickScore = score; pick = i; pickChannel = channel; }
    });
    if (pick < 0) break;
    const box = [...boxes[pick]].sort((a, b2) => a[pickChannel] - b2[pickChannel]);
    const half = weightOf(box) / 2;
    let acc = 0; let cut = 1;
    for (let i = 0; i < box.length; i += 1) {
      acc += box[i].w;
      if (acc >= half) { cut = Math.min(Math.max(i + 1, 1), box.length - 1); break; }
    }
    boxes.splice(pick, 1, box.slice(0, cut), box.slice(cut));
  }

  let clusters = boxes.map((box) => {
    const w = weightOf(box);
    const avg = (ch) => box.reduce((s, p) => s + p[ch] * p.w, 0) / w;
    return { r: avg('r'), g: avg('g'), b: avg('b'), ratio: w / totalW };
  });

  // دمج العناقيد المتقاربة Lab < 12 بجمع النسب ومتوسط مرجح.
  let merged = true;
  while (merged && clusters.length > 1) {
    merged = false;
    outer: for (let i = 0; i < clusters.length; i += 1) {
      for (let j = i + 1; j < clusters.length; j += 1) {
        const A = rgbToLab(clusters[i]); const B = rgbToLab(clusters[j]);
        if (Math.hypot(A.L - B.L, A.a - B.a, A.b - B.b) < 12) {
          const a = clusters[i]; const b = clusters[j];
          const ratio = a.ratio + b.ratio;
          clusters[i] = {
            r: (a.r * a.ratio + b.r * b.ratio) / ratio,
            g: (a.g * a.ratio + b.g * b.ratio) / ratio,
            b: (a.b * a.ratio + b.b * b.ratio) / ratio,
            ratio,
          };
          clusters.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  return clusters
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3)
    .map((c) => ({ hex: rgbToHex(c), ratio: c.ratio }));
}

// --- تناسق ألوان الطقم (ALG-28..ALG-32)، السقف 25 نقطة ---
export const ROLE_AREA_WEIGHT = {
  one: 0.60, top: 0.35, bottom: 0.35, outer: 0.25,
  shoes: 0.10, socks: 0.10, inner_top: 0.50, inner_bottom: 0.50, accessory: 0.10,
};

function roleOf(item) {
  return item.role || item.category || 'top';
}

// علاقة زوج ألوان 0..1 (ALG-30). neutralShare حصة المحايد في الطقم كله.
export function pairHarmony(itemA, itemB, neutralShare = 0, defs) {
  const metaA = colorMeta(itemA.colorName, defs);
  const metaB = colorMeta(itemB.colorName, defs);
  const hslA = hexToHsl(itemA.colorHex || metaA.hex || '#808080');
  const hslB = hexToHsl(itemB.colorHex || metaB.hex || '#808080');
  if (metaA.neutral || metaB.neutral || hslA.s < 0.15 || hslB.s < 0.15) return 1.0;
  let delta = Math.abs(hslA.h - hslB.h) % 360;
  if (delta > 180) delta = 360 - delta;
  if (delta <= 30) return 0.95;
  if (delta <= 70) return 0.80;
  if (delta >= 110 && delta <= 130) return 0.65;
  if (delta >= 150) return neutralShare >= 0.30 ? 0.85 : 0.60;
  return 0.45;
}

// يعيد {score01, points (من 25), reasons[], parts{...}}.
export function outfitColorScore(items, defs) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return { score01: 0, points: 0, reasons: [], parts: {} };

  const rawWeights = list.map((it) => ROLE_AREA_WEIGHT[roleOf(it)] ?? 0.20);
  const totalW = rawWeights.reduce((s, w) => s + w, 0) || 1;
  const shares = rawWeights.map((w) => w / totalW);
  const metas = list.map((it) => colorMeta(it.colorName, defs));

  const familyShare = new Map();
  let neutralShare = 0;
  let distinctShare = 0;
  list.forEach((it, i) => {
    const fam = metas[i].family || metas[i].name;
    familyShare.set(fam, (familyShare.get(fam) || 0) + shares[i]);
    if (metas[i].neutral) neutralShare += shares[i];
    else distinctShare += shares[i];
  });
  const distinctFamilies = new Set();
  list.forEach((it, i) => { if (!metas[i].neutral) distinctFamilies.add(metas[i].family); });

  // حد الألوان المميزة: 6
  let distinctPart;
  if (distinctFamilies.size <= 1) distinctPart = 6;
  else if (distinctFamilies.size === 2) distinctPart = distinctShare <= 0.45 ? 5 : 3.5;
  else if (distinctFamilies.size === 3) distinctPart = 1.5;
  else distinctPart = 0;

  // حرارة: 4
  let tempPart;
  const distinctIdx = list.map((it, i) => i).filter((i) => !metas[i].neutral);
  if (distinctIdx.length <= 1) tempPart = 4;
  else {
    const temps = new Set(distinctIdx.map((i) => metas[i].temperature).filter((t) => t !== 'neutral'));
    if (temps.size <= 1) tempPart = 4;
    else {
      const byTemp = {};
      for (const i of distinctIdx) byTemp[metas[i].temperature] = (byTemp[metas[i].temperature] || 0) + shares[i];
      const dominant = Math.max(...Object.values(byTemp));
      if (distinctShare > 0 && dominant / distinctShare >= 0.80) tempPart = 4;
      else if (neutralShare >= 0.40) tempPart = 3;
      else tempPart = 1;
    }
  }

  // أزواج: 6
  let pairPart;
  if (list.length === 1) pairPart = 5;
  else {
    let num = 0; let den = 0;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const w = Math.sqrt(shares[i] * shares[j]);
        num += w * pairHarmony(list[i], list[j], neutralShare, defs);
        den += w;
      }
    }
    pairPart = den > 0 ? 6 * (num / den) : 5;
  }

  // نسب 60-30-10: 4
  const famSorted = [...familyShare.values()].sort((a, b) => b - a);
  const s1 = famSorted[0] || 0; const s2 = famSorted[1] || 0; const s3 = famSorted[2] || 0;
  const ratioPart = 4 * Math.max(0, 1 - (Math.abs(s1 - 0.60) + Math.abs(s2 - 0.30) + Math.abs(s3 - 0.10)) / 1.2);

  // تباين القيمة: 2
  const lightness = list.map((it, i) => hexToHsl(it.colorHex || metas[i].hex || '#808080').l);
  const range = Math.max(...lightness) - Math.min(...lightness);
  const contrastPart = 0.4 + 1.6 * Math.min(range / 0.35, 1);

  // نقشة ولون ثانوي: 3 (ALG-32)
  const primaryFamilies = new Set(metas.map((m) => m.family));
  const primaryNames = new Set(metas.map((m) => m.name));
  let hasSecondary = false;
  let hasEcho = false;
  list.forEach((it, i) => {
    for (const sec of it.secondaryColors || []) {
      hasSecondary = true;
      const secMeta = colorMeta(sec.name, defs);
      const echoesOther = list.some((other, j) => j !== i
        && (metas[j].family === secMeta.family || primaryNames.has(sec.name) && metas[j].name === sec.name));
      if (echoesOther) hasEcho = true;
    }
  });
  let patternPart = 2.4 + (!hasSecondary || hasEcho ? 0.6 : 0);
  const patterned = list.filter((it) => (it.pattern || 0) > 0);
  const bold = patterned.filter((it) => it.pattern === 2).length;
  const light = patterned.filter((it) => it.pattern === 1);
  if (bold >= 2) patternPart -= 2.0;
  else if (bold === 1 && light.length >= 1) patternPart -= 0.8;
  else if (light.length >= 2) {
    const types = new Set(light.map((it) => it.patternType || ''));
    patternPart -= types.size <= 1 ? 0.8 : 0.4;
  }
  if (patterned.length >= 3) patternPart -= 1.0;
  patternPart = Math.max(0, Math.min(3, patternPart));

  const points = distinctPart + tempPart + pairPart + ratioPart + contrastPart + patternPart;
  const reasons = [];
  if (distinctFamilies.size === 1) {
    const only = list[distinctIdx[0]];
    reasons.push(`ال${only.colorName} هو اللون المميز الوحيد في الطقم`);
  } else if (distinctFamilies.size === 0) {
    reasons.push('كلها ألوان محايدة تمشي مع بعض');
  } else if (distinctFamilies.size >= 3) {
    reasons.push('ألوان مميزة كتير بتزاحم بعض');
  }
  if (range < 0.08 && list.length > 1) reasons.push('الطقم مسطح، مفيش كسر فاتح وغامق');
  if (hasEcho) reasons.push('لون ثانوي بيردد لون قطعة تانية في الطقم');
  if (bold >= 2) reasons.push('نقشتان جريئتان بيتصادموا');

  return {
    score01: Math.max(0, Math.min(1, points / 25)),
    points,
    reasons,
    parts: {
      distinct: distinctPart, temperature: tempPart, pairs: pairPart,
      ratio: ratioPart, contrast: contrastPart, pattern: patternPart,
      neutralShare, distinctShare, distinctFamilies: distinctFamilies.size,
    },
  };
}

// --- اقتراح الاسم (ALG-16) ---
const FEMININE_SUBS = ['جلابية', 'بيجامة', 'فانلة', 'ساعة', 'شنطة', 'نظارة'];
const FEMININE_ADJECTIVE = {
  'أسود': 'سوداء', 'أبيض': 'بيضاء', 'أزرق': 'زرقاء', 'أخضر': 'خضراء',
  'أحمر': 'حمراء', 'أصفر': 'صفراء',
  'أوف وايت': 'أوف وايت', 'بيج': 'بيج', 'كاكي': 'كاكي', 'موف': 'موف',
  'أزرق جينز': 'أزرق جينز', 'رمادي فاتح': 'رمادية فاتحة', 'بني غامق': 'بنية غامقة',
};
const PATTERN_WORD = {
  striped: 'مخطط', checked: 'كاروهات', dotted: 'منقط', print: 'برسمة', camo: 'مموه',
  'مخطط': 'مخطط', 'كاروهات': 'كاروهات', 'منقط': 'منقط', 'رسمة كبيرة': 'برسمة كبيرة', 'مموه': 'مموه',
};

export function colorAdjective(colorName, feminine = false) {
  if (!colorName) return '';
  if (!feminine) return colorName;
  if (FEMININE_ADJECTIVE[colorName]) return FEMININE_ADJECTIVE[colorName];
  if (colorName.endsWith('ي')) return `${colorName}ة`;
  return colorName;
}

// subcategory قد تكون اسمًا عربيًا أو معرف فرعية؛ المعرف يُحل من defs إن مرّرت.
export function suggestName({ subcategory, colorName, categoryName, patternType, secondaryColorName, defs, existingNames } = {}) {
  let subName = subcategory || '';
  if (defs && Array.isArray(defs.categories)) {
    for (const cat of defs.categories) {
      const sub = (cat.subs || []).find((s) => s.id === subcategory || s.name === subcategory);
      if (sub) { subName = sub.name; break; }
    }
  }
  const base = subName || categoryName || 'قطعة';
  const feminine = FEMININE_SUBS.some((f) => base.includes(f));
  const parts = [base];
  if (colorName) parts.push(colorAdjective(colorName, feminine));
  if (patternType && PATTERN_WORD[patternType]) {
    parts.push(feminine && PATTERN_WORD[patternType] === 'مخطط' ? 'مخططة' : PATTERN_WORD[patternType]);
    if (secondaryColorName) parts.push(colorAdjective(secondaryColorName, feminine));
  }
  let name = parts.join(' ').trim();
  if (Array.isArray(existingNames) && existingNames.includes(name)) {
    let n = 2;
    while (existingNames.includes(`${name} ${n}`)) n += 1;
    name = `${name} ${n}`;
  }
  return name;
}
