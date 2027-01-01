// معالجة الصورة: فك ترميز باتجاه EXIF، تصغير 1600/400، WebP، حذف EXIF بنيوي
// بإعادة الرسم، واستخراج ألوان median-cut (§6، ALG-04..ALG-14).
// لا تُحفظ الصورة الأصلية ولا اسم ملفها؛ المحفوظ نسخة مصغرة من صورة المستخدم.

import {
  medianCutColors, nearestColorName, rgbToHex, rgbToHsl, suggestName,
} from '../domain/colors.js';
import { detectPatternFromProfiles, suggestPatternHex } from '../domain/patterns.js';

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_MAIN_EDGE = 1600;
export const MAX_THUMB_EDGE = 400;
export const MAX_ANALYSIS_EDGE = 256;

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      try { return await createImageBitmap(file); } catch { /* جرّب img */ }
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    return img;
  } finally {
    // لا نلغي الرابط قبل الرسم؛ الإلغاء بعد انتهاء الاستخدام في المستدعي.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function sourceSize(source) {
  return {
    width: source.width || source.naturalWidth || 0,
    height: source.height || source.naturalHeight || 0,
  };
}

function scaledSize(width, height, maxEdge) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function drawToCanvas(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encodeCanvas(canvas, webpQuality, jpegQuality) {
  const webp = await canvasToBlob(canvas, 'image/webp', webpQuality);
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await canvasToBlob(canvas, 'image/jpeg', jpegQuality);
  if (!jpeg) throw new Error('الصورة دي ما اتحفظتش، جرّب صورة تانية');
  return jpeg;
}

// عينة بكسلات مرجحة بمركز الإطار (ALG-07/08) من Canvas تحليل 256px.
export function samplePixels(canvas) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, width, height).data;
  const total = width * height;
  const stride = Math.max(1, Math.floor(Math.sqrt(total / 20000)));
  const pixels = [];
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const i = (y * width + x) * 4;
      const r = data[i]; const g = data[i + 1]; const b = data[i + 2]; const a = data[i + 3];
      if (a < 128) continue;
      const relX = width > 1 ? x / (width - 1) : 0.5;
      const relY = height > 1 ? y / (height - 1) : 0.5;
      const inCenter = relX >= 0.20 && relX <= 0.80 && relY >= 0.15 && relY <= 0.85;
      if (!inCenter) {
        const { l } = rgbToHsl({ r, g, b });
        if (l > 0.95 || l < 0.03) continue; // غالبًا خلفية أو ظل
      }
      const dx = relX - 0.5;
      const dy = relY - 0.5;
      const w = 0.35 + 0.65 * Math.exp(-((dx * dx) / (2 * 0.32 ** 2) + (dy * dy) / (2 * 0.32 ** 2)));
      pixels.push({ r, g, b, w });
    }
  }
  return pixels;
}

export function extractColorsFromCanvas(canvas, customColors) {
  const clusters = medianCutColors(samplePixels(canvas));
  return clusters.map((c) => ({
    hex: c.hex, name: nearestColorName(c.hex, customColors), ratio: c.ratio,
  }));
}

// بروفايلات سطوع للكشف عن نقشة القطعة من نفس كنفاس التحليل (256px):
// صفوف أفقية + أعمدة رأسية من منطقة الوسط (20%..80% أفقيًا، 25%..75% رأسيًا).
// نقي الإخراج: {rows, cols} كل واحد مصفوفة بروفايلات من {r,g,b}.
export function extractProfiles(canvas) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, width, height).data;
  const x0 = Math.max(0, Math.floor(width * 0.2));
  const x1 = Math.min(width, Math.ceil(width * 0.8));
  const y0 = Math.max(0, Math.floor(height * 0.25));
  const y1 = Math.min(height, Math.ceil(height * 0.75));
  const stepX = Math.max(1, Math.floor((x1 - x0) / 64));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 64));
  const read = (x, y) => {
    const i = (y * width + x) * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  };
  const rows = [];
  const rowStep = Math.max(1, Math.floor((y1 - y0) / 16));
  for (let y = y0; y < y1; y += rowStep) {
    const profile = [];
    for (let x = x0; x < x1; x += stepX) {
      const p = read(x, y);
      if (p.a >= 128) profile.push(p);
    }
    if (profile.length >= 8) rows.push(profile);
  }
  const cols = [];
  const colStep = Math.max(1, Math.floor((x1 - x0) / 16));
  for (let x = x0; x < x1; x += colStep) {
    const profile = [];
    for (let y = y0; y < y1; y += stepY) {
      const p = read(x, y);
      if (p.a >= 128) profile.push(p);
    }
    if (profile.length >= 8) cols.push(profile);
  }
  return { rows, cols };
}

// معالجة ملف صورة كاملة. opts: {subcategory, categoryName, defs, existingNames}
// لاقتراح اسم أدق؛ بدونها الاسم من اللون وحده ويُعاد توليده في شاشة المراجعة.
export async function processPhoto(file, opts = {}) {
  if (!file) throw new Error('مفيش صورة مختارة');
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error('الصورة دي كبيرة قوي، صوّرها تاني أو اختار نسخة أصغر');
  }
  let source;
  try {
    source = await decodeImage(file);
  } catch {
    throw new Error('الصورة دي ما اتفتحتش، جرّب صورة تانية');
  }
  try {
    const { width: srcW, height: srcH } = sourceSize(source);
    if (!srcW || !srcH) throw new Error('الصورة دي ما اتفتحتش، جرّب صورة تانية');

    // تنصيف متكرر للصور الضخمة قبل الرسم الأخير (ALG-05).
    let current = source;
    let curW = srcW; let curH = srcH;
    while (Math.max(curW, curH) > 3200) {
      const next = scaledSize(curW, curH, Math.ceil(Math.max(curW, curH) / 2));
      current = drawToCanvas(current, next.width, next.height);
      curW = next.width; curH = next.height;
    }

    const mainSize = scaledSize(curW, curH, MAX_MAIN_EDGE);
    const mainCanvas = drawToCanvas(current, mainSize.width, mainSize.height);
    const blob = await encodeCanvas(mainCanvas, 0.82, 0.85);

    const thumbSize = scaledSize(curW, curH, MAX_THUMB_EDGE);
    const thumbCanvas = drawToCanvas(current, thumbSize.width, thumbSize.height);
    const thumbBlob = await encodeCanvas(thumbCanvas, 0.78, 0.80);

    const analysisSize = scaledSize(curW, curH, MAX_ANALYSIS_EDGE);
    const analysisCanvas = drawToCanvas(current, analysisSize.width, analysisSize.height);
    const customColors = opts.defs?.colors;
    const colors = extractColorsFromCanvas(analysisCanvas, customColors);
    // v16: نقشة القطعة من نفس الصورة (خطوط/كاروهات/…) + لون النقشة المقترح
    // (تاني لون مختلف). كل ده على الجهاز؛ الصورة نفسها ممكن تتفقّد بعدها.
    const detected = (() => {
      try {
        return detectPatternFromProfiles(extractProfiles(analysisCanvas));
      } catch { return { id: 'none', confidence: 0 }; }
    })();
    const primary0 = colors[0];
    const pattern = {
      type: detected.id === 'none' ? 'none' : detected.id,
      confidence: detected.confidence,
      hex: suggestPatternHex(colors, primary0?.hex),
    };

    const primary = colors[0];
    const suggestedName = primary
      ? suggestName({
        subcategory: opts.subcategory,
        categoryName: opts.categoryName,
        colorName: primary.name,
        defs: opts.defs,
        existingNames: opts.existingNames,
      })
      : '';

    return {
      blob,
      thumbBlob,
      width: mainSize.width,
      height: mainSize.height,
      type: blob.type,
      colors,
      pattern,
      suggestedName,
      // ثقة ضعيفة: لونان متقاربان يستحقان اختيار المستخدم (ALG-10).
      ambiguous: colors.length >= 2
        && (colors[0].ratio < 0.35 || colors[0].ratio - colors[1].ratio < 0.08),
    };
  } finally {
    if (source && typeof source.close === 'function') source.close();
  }
}

export const processPhotoFile = processPhoto;

// قطارة لون بلمسة (ALG-13): وسيط كل قناة داخل قرص حول النقطة.
// x/y نسبية 0..1 من أبعاد الصورة المعروضة؛ file قد يكون File أو Blob أو Canvas.
export async function colorAtPoint(file, x, y, customColors) {
  let canvas;
  let source = null;
  if (file && typeof file.getContext === 'function') {
    canvas = file;
  } else {
    source = await decodeImage(file);
    const { width, height } = sourceSize(source);
    const size = scaledSize(width, height, 1024);
    canvas = drawToCanvas(source, size.width, size.height);
  }
  try {
    const { width, height } = canvas;
    const cx = Math.max(0, Math.min(width - 1, Math.round((x <= 1 ? x * width : x))));
    const cy = Math.max(0, Math.min(height - 1, Math.round((y <= 1 ? y * height : y))));
    const radius = Math.max(6, 0.02 * Math.min(width, height));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, Math.floor(cx - radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const x1 = Math.min(width - 1, Math.ceil(cx + radius));
    const y1 = Math.min(height - 1, Math.ceil(cy + radius));
    const data = ctx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data;
    const channels = [[], [], []];
    for (let py = y0; py <= y1; py += 1) {
      for (let px = x0; px <= x1; px += 1) {
        if (Math.hypot(px - cx, py - cy) > radius) continue;
        const i = ((py - y0) * (x1 - x0 + 1) + (px - x0)) * 4;
        if (data[i + 3] < 128) continue;
        channels[0].push(data[i]);
        channels[1].push(data[i + 1]);
        channels[2].push(data[i + 2]);
      }
    }
    const median = (arr) => {
      if (!arr.length) return 128;
      const sorted = [...arr].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    };
    const rgb = { r: median(channels[0]), g: median(channels[1]), b: median(channels[2]) };
    const hex = rgbToHex(rgb);
    return { hex, name: nearestColorName(hex, customColors), ...rgb };
  } finally {
    if (source && typeof source.close === 'function') source.close();
  }
}
