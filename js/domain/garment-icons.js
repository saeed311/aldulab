// مكتبة أيقونات الملابس: رسوم SVG شفافة أصلية، كل أيقونة معروفة من
// صورتها الظلية وتفاصيلها المميزة، وتتلون بلون القطعة نفسه (CSS --garment).
// منطق نقي بلا DOM: سجل + حل الأيقونة الافتراضية من الفئة الفرعية + بحث.

export const GARMENT_GROUPS = [
  { id: 'tops', label: 'علوي' },
  { id: 'outer', label: 'طبقة خارجية وجواكت' },
  { id: 'bottoms', label: 'سفلي وبناطيل' },
  { id: 'one', label: 'قطعة واحدة' },
  { id: 'shoes', label: 'أحذية' },
  { id: 'inner', label: 'داخلي' },
  { id: 'accessory', label: 'إكسسوارات' },
];

// كل رسم داخل viewBox 120x110. الفئات البصرية من components.css:
// افتراضي = جسم بلون القطعة وحد حبري، g-line تفاصيل، g-stitch غرز خياط،
// g-shade ظل، g-hi لمعة، g-sole نعل، g-dot زر/نقطة، g-ink حبر صلب.
const I = (id, label, group, keywords, svg) => ({ id, label, group, keywords, svg });

export const GARMENT_ICONS = [
  // ---------- علوي ----------
  I('tshirt', 'تيشيرت', 'tops', 'تيشرت نص كم صيفي', `
    <path d="M42 22 L23 35 L32 53 L41 46 L41 92 L79 92 L79 46 L88 53 L97 35 L78 22 Q60 35 42 22 Z"/>
    <path class="g-line" d="M47 24 Q60 34 73 24"/>
    <path class="g-stitch" d="M41 84 H79 M29 46 L37 39 M91 46 L83 39"/>`),
  I('tshirt_long', 'تيشيرت بكم', 'tops', 'تيشرت كم طويل', `
    <path d="M44 22 L30 30 L24 82 L37 86 L41 56 L41 92 L79 92 L79 56 L83 86 L96 82 L90 30 L76 22 Q60 35 44 22 Z"/>
    <path class="g-line" d="M48 24 Q60 33 72 24 M25 75 L38 79 M95 75 L82 79"/>
    <path class="g-stitch" d="M41 84 H79"/>`),
  I('shirt_long', 'قميص بأكمام', 'tops', 'قمصان قميص كم طويل رسمي', `
    <path d="M45 20 L31 28 L25 84 L37 88 L41 58 L41 94 L79 94 L79 58 L83 88 L95 84 L89 28 L75 20 L66 30 L60 24 L54 30 Z"/>
    <path class="g-line" d="M54 20 L60 34 L66 20 M60 34 V94 M26 77 L38 81 M94 77 L82 81"/>
    <rect class="g-line" x="45" y="46" width="11" height="13" rx="2"/>
    <circle class="g-dot" cx="60" cy="44" r="2.2"/><circle class="g-dot" cx="60" cy="57" r="2.2"/>
    <circle class="g-dot" cx="60" cy="70" r="2.2"/><circle class="g-dot" cx="60" cy="83" r="2.2"/>`),
  I('shirt_short', 'قميص نص كم', 'tops', 'قمصان قميص صيفي نص كم', `
    <path d="M45 20 L26 32 L34 50 L41 44 L41 94 L79 94 L79 44 L86 50 L94 32 L75 20 L66 30 L60 24 L54 30 Z"/>
    <path class="g-line" d="M54 20 L60 34 L66 20 M60 34 V94"/>
    <rect class="g-line" x="45" y="46" width="11" height="13" rx="2"/>
    <circle class="g-dot" cx="60" cy="44" r="2.2"/><circle class="g-dot" cx="60" cy="57" r="2.2"/>
    <circle class="g-dot" cx="60" cy="70" r="2.2"/><circle class="g-dot" cx="60" cy="83" r="2.2"/>
    <path class="g-stitch" d="M30 43 L38 37 M90 43 L82 37"/>`),
  I('polo', 'بولو', 'tops', 'بولو ياقة', `
    <path d="M44 20 L25 33 L33 51 L41 45 L41 92 L79 92 L79 45 L87 51 L95 33 L76 20 Q60 30 44 20 Z"/>
    <path class="g-line" d="M48 21 L60 34 L72 21 M52 19 L60 28 L68 19 M60 34 V48 M41 84 H79"/>
    <circle class="g-dot" cx="60" cy="40" r="2.2"/><circle class="g-dot" cx="60" cy="48" r="2.2"/>
    <path class="g-stitch" d="M29 44 L37 38 M91 44 L83 38"/>`),
  I('blouse', 'بلوزة', 'tops', 'بلوزة حريمي', `
    <path d="M47 18 Q60 30 73 18 L87 27 Q97 38 88 49 L79 43 Q81 58 77 68 L83 90 Q60 98 37 90 L43 68 Q39 58 41 43 L32 49 Q23 38 33 27 Z"/>
    <path class="g-line" d="M51 21 Q60 29 69 21 M60 32 V88 M43 68 Q60 74 77 68"/>
    <circle class="g-dot" cx="60" cy="40" r="2"/><circle class="g-dot" cx="60" cy="52" r="2"/>
    <circle class="g-dot" cx="60" cy="64" r="2"/>
    <path class="g-stitch" d="M40 84 Q60 91 80 84"/>`),
  I('pullover', 'بلوفر', 'tops', 'بلوفرات صوف تريكو شتوي', `
    <path d="M44 22 L30 30 L24 82 L37 86 L41 56 L41 92 L79 92 L79 56 L83 86 L96 82 L90 30 L76 22 Q60 33 44 22 Z"/>
    <path class="g-line" d="M47 23 Q60 31 73 23 M41 82 H79 M25 74 L38 78 M95 74 L82 78"/>
    <path class="g-line" d="M47 82 V92 M53 82 V92 M60 82 V92 M67 82 V92 M73 82 V92"/>
    <path class="g-stitch" d="M46 44 L60 54 L74 44 M46 58 L60 68 L74 58"/>`),
  I('turtleneck', 'هايكول', 'tops', 'هايكولات رقبة عالية صوف', `
    <path d="M47 10 H73 L75 28 Q60 34 45 28 Z"/>
    <path d="M44 28 L30 34 L24 82 L37 86 L41 58 L41 92 L79 92 L79 58 L83 86 L96 82 L90 34 L76 28 Q60 36 44 28 Z"/>
    <path class="g-line" d="M53 12 V27 M60 12 V29 M67 12 V27 M41 82 H79 M25 74 L38 78 M95 74 L82 78"/>
    <path class="g-line" d="M47 82 V92 M54 82 V92 M60 82 V92 M66 82 V92 M73 82 V92"/>`),
  I('sweatshirt', 'سويت شيرت', 'tops', 'سويت شيرت شتوي قطن', `
    <path d="M44 22 L30 30 L24 82 L37 86 L41 56 L41 92 L79 92 L79 56 L83 86 L96 82 L90 30 L76 22 Q60 33 44 22 Z"/>
    <path class="g-line" d="M47 23 Q60 31 73 23 M44 26 L41 44 M76 26 L79 44 M41 81 H79 M25 73 L38 77 M95 73 L82 77"/>
    <path class="g-stitch" d="M50 35 Q60 42 70 35"/>
    <path class="g-line" d="M48 81 V92 M55 81 V92 M60 81 V92 M65 81 V92 M72 81 V92"/>`),
  I('hoodie', 'هودي', 'tops', 'هودي كابيشون سويت شيرت', `
    <path d="M37 36 Q33 10 60 9 Q87 10 83 36 Q73 25 60 25 Q47 25 37 36 Z"/>
    <path class="g-shade" d="M45 30 Q47 17 60 16 Q73 17 75 30 Q67 24 60 24 Q53 24 45 30 Z"/>
    <path d="M42 32 L29 40 L23 82 L36 86 L41 60 L41 94 L79 94 L79 60 L84 86 L97 82 L91 40 L78 32 Q60 42 42 32 Z"/>
    <path class="g-line" d="M54 36 L52 48 M66 36 L68 48 M41 85 H79 M24 74 L37 78 M96 74 L83 78"/>
    <path class="g-line" d="M47 72 H73 L77 90 H43 Z"/>
    <circle class="g-dot" cx="52" cy="50" r="2.2"/><circle class="g-dot" cx="68" cy="50" r="2.2"/>`),
  I('vest', 'صديري', 'tops', 'صديري فيست بدون كم', `
    <path d="M41 16 L52 16 L60 36 L68 16 L79 16 Q85 30 78 45 L80 94 L40 94 L42 45 Q35 30 41 16 Z"/>
    <path class="g-line" d="M60 36 V94 M40 86 H80"/>
    <circle class="g-dot" cx="60" cy="48" r="2.2"/><circle class="g-dot" cx="60" cy="61" r="2.2"/>
    <circle class="g-dot" cx="60" cy="74" r="2.2"/>
    <path class="g-stitch" d="M45 68 H53 M67 68 H75 M44 22 Q40 32 44 43 M76 22 Q80 32 76 43"/>`),

  // ---------- طبقة خارجية ----------
  I('jacket', 'جاكت', 'outer', 'جواكت جاكت سوستة', `
    <path d="M47 13 H73 L75 27 H45 Z"/>
    <path d="M44 26 L30 33 L24 84 L37 88 L41 58 L41 94 L79 94 L79 58 L83 88 L96 84 L90 33 L76 26 Z"/>
    <path class="g-line" d="M60 27 V94 M41 85 H79 M25 76 L38 80 M95 76 L82 80"/>
    <path class="g-stitch" d="M57 30 V92 M63 30 V92 M45 70 L54 76 M75 70 L66 76"/>
    <rect class="g-dot" x="57" y="34" width="6" height="9" rx="2"/>`),
  I('denim_jacket', 'جاكت جينز', 'outer', 'جاكت جينز دنيم', `
    <path d="M44 20 L30 28 L24 84 L37 88 L41 58 L41 94 L79 94 L79 58 L83 88 L96 84 L90 28 L76 20 L66 30 L60 24 L54 30 Z"/>
    <path class="g-shade" d="M54 20 L60 32 L50 36 L45 25 Z M66 20 L60 32 L70 36 L75 25 Z"/>
    <path class="g-line" d="M60 32 V94 M41 85 H79"/>
    <rect class="g-line" x="44" y="42" width="12" height="12" rx="2"/>
    <rect class="g-line" x="64" y="42" width="12" height="12" rx="2"/>
    <path class="g-stitch" d="M44 38 H56 M64 38 H76 M47 60 V85 M73 60 V85 M26 76 L38 80 M94 76 L82 80"/>
    <circle class="g-dot" cx="60" cy="42" r="2.2"/><circle class="g-dot" cx="60" cy="56" r="2.2"/>
    <circle class="g-dot" cx="60" cy="70" r="2.2"/>`),
  I('leather_jacket', 'جاكت جلد', 'outer', 'جاكت جلد موتوسيكل', `
    <path d="M44 22 L30 30 L24 84 L37 88 L41 58 L41 94 L79 94 L79 58 L83 88 L96 84 L90 30 L76 22 L64 34 L52 26 Z"/>
    <path class="g-shade" d="M52 22 L64 34 L54 46 L44 30 Z M76 22 L64 34 L74 40 L80 28 Z"/>
    <path class="g-line" d="M54 46 L70 94 M41 85 H79 M25 76 L38 80 M95 76 L82 80"/>
    <path class="g-stitch" d="M45 64 L56 70 M75 58 L64 64"/>
    <rect class="g-dot" x="52" y="42" width="6" height="9" rx="2" transform="rotate(18 55 46)"/>
    <rect class="g-line" x="52" y="85" width="16" height="9" rx="2"/>`),
  I('coat', 'بالطو', 'outer', 'بالطو معطف طويل شتوي', `
    <path d="M44 18 L31 26 L25 82 L37 86 L40 56 L38 100 L82 100 L80 56 L83 86 L95 82 L89 26 L76 18 L66 32 L60 26 L54 32 Z"/>
    <path class="g-shade" d="M54 18 L60 34 L49 40 L45 24 Z M66 18 L60 34 L71 40 L75 24 Z"/>
    <path class="g-line" d="M60 34 V100 M39 72 H81"/>
    <rect class="g-line" x="53" y="68" width="14" height="9" rx="2"/>
    <circle class="g-dot" cx="52" cy="48" r="2.2"/><circle class="g-dot" cx="68" cy="48" r="2.2"/>
    <circle class="g-dot" cx="52" cy="60" r="2.2"/><circle class="g-dot" cx="68" cy="60" r="2.2"/>`),
  I('blazer', 'بليزر', 'outer', 'بليزر بدلة رسمي', `
    <path d="M44 18 L30 27 L24 84 L37 88 L41 56 L40 96 Q60 101 80 96 L79 56 L83 88 L96 84 L90 27 L76 18 L65 40 L60 30 L55 40 Z"/>
    <path class="g-hi" d="M55 22 L60 40 L65 22 Q60 27 55 22 Z"/>
    <path class="g-shade" d="M54 18 L60 42 L48 48 L44 26 Z M66 18 L60 42 L72 48 L76 26 Z"/>
    <path class="g-line" d="M60 42 L58 96 M45 74 H55 M65 74 H75"/>
    <circle class="g-dot" cx="60" cy="58" r="2.4"/>
    <path class="g-stitch" d="M47 34 L53 33"/>`),
  I('cardigan', 'كارديجان', 'outer', 'كارديجان تريكو مفتوح', `
    <path d="M44 20 L30 28 L24 82 L37 86 L41 56 L41 94 L79 94 L79 56 L83 86 L96 82 L90 28 L76 20 L64 52 L60 44 L56 52 Z"/>
    <path class="g-line" d="M56 52 L54 94 M64 52 L66 94 M41 84 H79 M25 74 L38 78 M95 74 L82 78"/>
    <path class="g-line" d="M47 84 V94 M54 84 V94 M66 84 V94 M73 84 V94"/>
    <circle class="g-dot" cx="56" cy="62" r="2"/><circle class="g-dot" cx="55" cy="74" r="2"/>
    <circle class="g-dot" cx="55" cy="86" r="2"/>
    <path class="g-stitch" d="M44 68 H51 M69 68 H76"/>`),
  I('puffer', 'جاكت منفوخ', 'outer', 'جاكت منفوخ بافر شتوي تقيل', `
    <path d="M46 12 H74 L76 26 H44 Z"/>
    <path d="M42 25 L27 34 Q22 58 25 84 L38 88 L41 60 L40 94 L80 94 L79 60 L82 88 L95 84 Q98 58 93 34 L78 25 Z"/>
    <path class="g-line" d="M60 26 V94 M41 42 Q60 48 79 42 M40 60 Q60 66 80 60 M40 78 Q60 84 80 78"/>
    <path class="g-line" d="M28 48 Q33 51 39 50 M92 48 Q87 51 81 50 M27 66 Q33 69 40 68 M93 66 Q87 69 80 68"/>
    <rect class="g-dot" x="57" y="32" width="6" height="9" rx="2"/>`),

  // ---------- سفلي ----------
  I('jeans', 'بنطلون جينز', 'bottoms', 'بناطيل جينز دنيم', `
    <path d="M40 14 H80 L84 96 H67 L60 46 L53 96 H36 Z"/>
    <path class="g-line" d="M40 27 H80 M60 27 V42 M42 27 Q46 38 54 40 M78 27 Q74 38 66 40"/>
    <path class="g-stitch" d="M43 88 H52 M68 88 H77 M45 34 Q48 41 54 43 M75 34 Q72 41 66 43"/>
    <circle class="g-dot" cx="60" cy="20" r="2.4"/>`),
  I('trousers', 'بنطلون قماش', 'bottoms', 'بناطيل قماش كلاسيك', `
    <path d="M41 14 H79 L82 96 H66 L60 44 L54 96 H38 Z"/>
    <path class="g-line" d="M41 26 H79 M47 26 L48 40 M73 26 L72 40 M46 48 L45 92 M74 48 L75 92"/>
    <path class="g-line" d="M42 27 L50 36 M78 27 L70 36"/>
    <circle class="g-dot" cx="60" cy="20" r="2.2"/>`),
  I('sport_pants', 'بنطلون رياضي', 'bottoms', 'بنطلون رياضي ترنج تمرين', `
    <path d="M40 14 H80 L83 96 H66 L60 46 L54 96 H37 Z"/>
    <path class="g-line" d="M40 26 H80 M37 86 H53 M67 86 H83"/>
    <path class="g-line" d="M47 15 V26 M53 15 V26 M60 15 V26 M67 15 V26 M73 15 V26"/>
    <path class="g-stitch" d="M43 30 L41 86 M77 30 L79 86"/>
    <path class="g-line" d="M56 28 Q53 33 55 36 M64 28 Q67 33 65 36"/>
    <circle class="g-dot" cx="55" cy="38" r="2"/><circle class="g-dot" cx="65" cy="38" r="2"/>`),
  I('sirwal', 'شروال', 'bottoms', 'شراويل شروال واسع', `
    <path d="M38 14 H82 L93 74 Q90 92 72 91 L63 50 L57 50 L48 91 Q30 92 27 74 Z"/>
    <path class="g-line" d="M38 27 H82 M48 82 Q58 87 49 91 M72 82 Q62 87 71 91"/>
    <path class="g-line" d="M46 30 Q42 54 38 74 M74 30 Q78 54 82 74 M54 32 Q52 44 54 50 M66 32 Q68 44 66 50"/>
    <path class="g-line" d="M55 29 Q50 37 53 42 M65 29 Q70 37 67 42"/>
    <circle class="g-dot" cx="53" cy="44" r="2"/><circle class="g-dot" cx="67" cy="44" r="2"/>`),
  I('shorts', 'شورت', 'bottoms', 'شورت قصير صيفي', `
    <path d="M38 18 H82 L87 68 L64 68 L60 44 L56 68 L33 68 Z"/>
    <path class="g-line" d="M38 30 H82 M60 30 V42 M40 30 Q44 40 52 42 M80 30 Q76 40 68 42"/>
    <path class="g-stitch" d="M35 60 H55 M65 60 H85"/>
    <circle class="g-dot" cx="60" cy="24" r="2.2"/>`),
  I('skirt', 'تنورة', 'bottoms', 'تنورة جيبة', `
    <path d="M43 16 H77 L93 88 Q60 99 27 88 Z"/>
    <path class="g-line" d="M43 28 H77 M50 28 L42 90 M60 28 V93 M70 28 L78 90"/>
    <path class="g-stitch" d="M31 81 Q60 91 89 81"/>
    <circle class="g-dot" cx="60" cy="22" r="2.2"/>`),
  I('leggings', 'ليجن', 'bottoms', 'ليجن بنطلون ضيق رياضي', `
    <path d="M42 14 H78 L77 96 H65 L60 42 L55 96 H43 Z"/>
    <path class="g-line" d="M42 25 H78 M43 88 H55 M65 88 H77"/>
    <path class="g-stitch" d="M47 30 L46 88 M73 30 L74 88"/>`),

  // ---------- قطعة واحدة ----------
  I('tracksuit', 'ترنج كامل', 'one', 'ترنجات ترنج رياضي كامل', `
    <path d="M45 12 L33 19 L28 52 L39 55 L42 38 L42 58 L78 58 L78 38 L81 55 L92 52 L87 19 L75 12 L66 20 L60 15 L54 20 Z"/>
    <path d="M43 62 H77 L80 100 H66 L60 78 L54 100 H40 Z"/>
    <path class="g-line" d="M60 20 V58 M42 51 H78 M43 70 H77"/>
    <path class="g-stitch" d="M35 24 L32 50 M85 24 L88 50 M46 74 L45 96 M74 74 L75 96"/>
    <rect class="g-dot" x="57" y="24" width="6" height="8" rx="2"/>`),
  I('pajama', 'بيجامة', 'one', 'بيجامة نوم بيت كاملة', `
    <path d="M45 12 L32 19 L27 50 L38 53 L42 36 L42 56 L78 56 L78 36 L82 53 L93 50 L88 19 L75 12 L66 20 L60 15 L54 20 Z"/>
    <path d="M43 60 H77 L79 100 H65 L60 76 L55 100 H41 Z"/>
    <path class="g-line" d="M54 12 L60 24 L66 12 M60 24 V56 M43 68 H77"/>
    <rect class="g-line" x="46" y="34" width="10" height="11" rx="2"/>
    <circle class="g-dot" cx="60" cy="32" r="2"/><circle class="g-dot" cx="60" cy="43" r="2"/>
    <path class="g-stitch" d="M42 50 H78 M42 94 H54 M66 94 H78"/>`),
  I('galabeya', 'جلابية', 'one', 'جلابية خروج بيت عباية رجالي', `
    <path d="M46 14 L30 24 L22 66 L36 70 L40 46 L38 100 L82 100 L80 46 L84 70 L98 66 L90 24 L74 14 L65 26 L60 20 L55 26 Z"/>
    <path class="g-line" d="M55 14 L60 28 L65 14 M60 28 V58 M40 92 H80"/>
    <circle class="g-dot" cx="60" cy="36" r="2"/><circle class="g-dot" cx="60" cy="46" r="2"/>
    <path class="g-stitch" d="M45 66 Q52 72 45 80 M75 66 Q68 72 75 80"/>`),
  I('abaya', 'عباية', 'one', 'عباية واسعة', `
    <path d="M48 12 Q60 20 72 12 L88 30 L96 74 L82 78 L80 52 L86 100 Q60 107 34 100 L40 52 L38 78 L24 74 L32 30 Z"/>
    <path class="g-line" d="M52 16 Q60 22 68 16 M60 24 V102 M40 58 Q60 64 80 58"/>
    <path class="g-stitch" d="M38 94 Q60 100 82 94 M34 40 Q38 58 40 76 M86 40 Q82 58 80 76"/>
    <circle class="g-dot" cx="60" cy="61" r="2.4"/>`),
  I('dress', 'فستان', 'one', 'فستان', `
    <path d="M47 14 Q60 24 73 14 L84 24 L76 34 L72 30 L74 48 L90 90 Q60 100 30 90 L46 48 L48 30 L44 34 L36 24 Z"/>
    <path class="g-line" d="M52 17 Q60 23 68 17 M46 48 H74"/>
    <path class="g-line" d="M54 50 L46 92 M60 50 V95 M66 50 L74 92"/>
    <path class="g-stitch" d="M34 83 Q60 92 86 83"/>
    <circle class="g-dot" cx="60" cy="48" r="2.6"/>`),
  I('suit', 'بدلة', 'one', 'بدلة رسمي بليزر وبنطلون', `
    <path d="M44 12 L31 19 L26 52 L37 55 L41 36 L40 60 Q60 64 80 60 L79 36 L83 55 L94 52 L89 19 L76 12 L65 32 L60 22 L55 32 Z"/>
    <path d="M43 64 H77 L79 100 H65 L60 78 L55 100 H41 Z"/>
    <path class="g-hi" d="M55 15 L60 32 L65 15 Q60 20 55 15 Z"/>
    <path class="g-shade" d="M54 12 L60 34 L49 38 L45 20 Z M66 12 L60 34 L71 38 L75 20 Z"/>
    <path class="g-line" d="M60 34 L59 60 M43 71 H77 M47 76 L46 96 M73 76 L74 96"/>
    <path class="g-ink" d="M57 18 H63 L61 34 L60 40 L59 34 Z"/>
    <circle class="g-dot" cx="60" cy="46" r="2.2"/>`),
  I('robe', 'روب', 'one', 'روب حمام بيت', `
    <path d="M46 14 L29 25 L21 68 L35 72 L39 46 L37 100 L83 100 L81 46 L85 72 L99 68 L91 25 L74 14 L62 38 L58 38 Z"/>
    <path class="g-line" d="M46 14 L66 56 M74 14 L54 56 M38 64 H82"/>
    <path class="g-line" d="M60 64 Q50 74 52 84 M60 64 Q70 74 68 84"/>
    <circle class="g-dot" cx="60" cy="64" r="3"/>
    <path class="g-stitch" d="M39 92 H81"/>`),

  // ---------- أحذية ----------
  I('sneakers', 'كوتشي', 'shoes', 'كوتشي حذاء رياضي سنيكرز', `
    <path d="M16 74 L17 44 Q17 37 25 37 L34 37 Q44 37 52 30 L62 20 Q70 13 79 21 Q94 36 106 50 Q115 60 114 74 Z"/>
    <path class="g-sole" d="M13 74 H117 L114 88 Q63 93 16 88 Z"/>
    <path class="g-lace" d="M58 32 L71 43 M67 25 L80 37 M77 27 L90 40 M94 44 Q103 57 102 74 M28 40 Q24 56 26 74"/>
    <path class="g-stitch" d="M20 81 H110 M17 66 Q44 60 70 66"/>`),
  I('running_shoes', 'كوتشي جري', 'shoes', 'كوتشي جري رياضي خفيف', `
    <path d="M14 68 Q18 48 34 43 Q52 38 64 27 Q72 20 81 28 Q95 43 107 53 Q115 60 114 68 Z"/>
    <path class="g-sole" d="M11 68 H117 L110 90 Q58 97 14 85 Z"/>
    <path class="g-lace" d="M62 34 L74 44 M71 28 L83 39 M26 54 Q54 46 94 56"/>
    <path class="g-stitch" d="M24 62 Q58 52 106 62 M17 78 Q62 86 111 77"/>`),
  I('classic_shoes', 'حذاء كلاسيك', 'shoes', 'حذاء جلد كلاسيك رسمي', `
    <path d="M15 72 L16 50 Q16 43 25 43 L38 43 Q52 43 63 33 Q72 25 83 33 Q97 46 108 56 Q115 63 114 72 Z"/>
    <path class="g-sole" d="M13 72 H116 L115 81 H44 L42 90 H17 L16 81 H13 Z"/>
    <path class="g-lace" d="M56 41 L68 50 M65 35 L77 45 M74 36 L85 46 M92 44 Q100 56 99 72 M24 54 Q38 49 50 54"/>
    <ellipse class="g-hi" cx="90" cy="56" rx="8" ry="3" transform="rotate(24 90 56)"/>
    <path class="g-stitch" d="M20 77 H110"/>`),
  I('boots', 'بوت', 'shoes', 'بوت حذاء طويل شتوي', `
    <path d="M33 12 H63 L65 58 Q86 66 101 74 Q110 79 108 88 L33 88 Z"/>
    <path class="g-sole" d="M30 88 H110 L108 98 H52 L50 104 H32 Z"/>
    <path class="g-line" d="M33 24 H63 M65 58 Q56 66 52 78 M40 30 V80"/>
    <path class="g-stitch" d="M37 16 V84 M59 16 V62 M36 93 H104"/>
    <path class="g-line" d="M38 12 Q38 5 44 5 Q50 5 50 12 M52 12 Q52 5 58 5 Q63 5 63 12"/>`),
  I('sandals', 'صندل', 'shoes', 'صندل صيفي', `
    <path class="g-sole" d="M14 76 Q60 68 108 74 Q116 76 114 86 Q62 93 17 87 Q11 81 14 76 Z"/>
    <path d="M32 76 Q38 50 58 45 L64 56 Q50 60 45 77 Z"/>
    <path d="M62 75 Q70 50 90 47 L94 59 Q80 62 74 76 Z"/>
    <path class="g-line" d="M42 62 Q60 53 80 57"/>
    <circle class="g-dot" cx="61" cy="55" r="3"/>
    <path class="g-stitch" d="M20 82 Q62 88 108 81"/>`),
  I('slippers', 'شبشب', 'shoes', 'شبشب بيت سليبر', `
    <path class="g-sole" d="M13 74 Q60 66 109 72 Q117 74 115 85 Q62 92 16 86 Q10 80 13 74 Z"/>
    <path d="M28 74 Q30 48 58 44 Q88 42 96 70 L82 73 Q76 58 60 58 Q42 58 40 75 Z"/>
    <path class="g-stitch" d="M36 62 Q60 52 88 62 M19 81 Q62 87 109 80"/>`),

  // ---------- داخلي ----------
  I('undershirt', 'فانلة داخلية', 'inner', 'فانلة داخلية قطن', `
    <path d="M40 16 L50 16 Q52 30 60 30 Q68 30 70 16 L80 16 L86 38 L79 42 L79 94 L41 94 L41 42 L34 38 Z"/>
    <path class="g-line" d="M46 17 Q48 36 60 37 Q72 36 74 17 M41 85 H79"/>
    <path class="g-stitch" d="M47 76 H73"/>`),
  I('boxer', 'بوكسر', 'inner', 'بوكسر داخلي', `
    <path d="M36 24 H84 L87 82 L64 82 L60 56 L56 82 L33 82 Z"/>
    <path class="g-line" d="M36 38 H84 M60 38 V52"/>
    <path class="g-line" d="M44 25 V38 M52 25 V38 M60 25 V38 M68 25 V38 M76 25 V38"/>
    <path class="g-stitch" d="M36 74 H55 M65 74 H84"/>`),
  I('brief', 'سليب', 'inner', 'سليب داخلي', `
    <path d="M34 24 H86 L84 50 Q78 80 60 80 Q42 80 36 50 Z"/>
    <path class="g-shade" d="M34 24 H86 L85 38 H35 Z"/>
    <path class="g-line" d="M34 38 H86 M43 25 V38 M51 25 V38 M60 25 V38 M69 25 V38 M77 25 V38"/>
    <path class="g-stitch" d="M40 46 Q46 70 60 72 Q74 70 80 46"/>`),
  I('socks', 'شراب', 'inner', 'شراب جوارب قصير طويل', `
    <path d="M38 14 H58 L58 58 Q58 68 68 74 L82 82 Q90 88 84 96 Q78 102 66 98 L44 88 Q36 84 37 72 L38 14 Z"/>
    <path d="M66 10 H86 L86 46 Q86 54 94 59 L102 64 Q108 69 103 75 Q98 80 88 77 L72 70 Q65 67 65 57 L66 10 Z"/>
    <path class="g-line" d="M38 26 H58 M66 21 H86 M58 58 Q50 62 46 72"/>
    <path class="g-line" d="M43 15 V26 M49 15 V26 M54 15 V26 M71 11 V21 M77 11 V21 M82 11 V21"/>
    <path class="g-stitch" d="M66 90 Q76 95 84 92"/>`),
  I('inner_set', 'طقم داخلي', 'inner', 'طقم داخلي فانلة وبوكسر', `
    <path d="M42 10 L50 10 Q52 20 60 20 Q68 20 70 10 L78 10 L83 28 L77 31 L77 52 L43 52 L43 31 L37 28 Z"/>
    <path d="M40 60 H80 L82 94 L64 94 L60 76 L56 94 L38 94 Z"/>
    <path class="g-line" d="M47 11 Q49 26 60 27 Q71 26 73 11 M40 71 H80 M60 71 V82"/>
    <path class="g-stitch" d="M48 44 H72 M42 87 H55 M65 87 H78"/>`),
  I('thermal_set', 'طقم حراري', 'inner', 'طقم حراري شتوي داخلي', `
    <path d="M45 10 L34 16 L30 48 L40 51 L42 34 L42 54 L78 54 L78 34 L80 51 L90 48 L86 16 L75 10 Q60 19 45 10 Z"/>
    <path d="M43 58 H77 L79 100 H65 L60 76 L55 100 H41 Z"/>
    <path class="g-line" d="M50 12 Q60 18 70 12 M42 47 H78 M43 65 H77 M41 93 H55 M65 93 H79"/>
    <path class="g-stitch" d="M48 30 V44 M60 32 V44 M72 30 V44"/>`),

  // ---------- إكسسوارات ----------
  I('cap', 'كاب', 'accessory', 'كاب قبعة', `
    <path d="M28 62 Q30 28 60 26 Q90 28 92 62 Z"/>
    <path d="M20 62 H104 Q112 62 111 70 Q110 77 100 77 H24 Q13 77 13 69 Q13 62 20 62 Z"/>
    <path class="g-line" d="M60 27 V62 M42 31 Q38 46 38 62 M78 31 Q82 46 82 62"/>
    <circle class="g-dot" cx="60" cy="25" r="4"/>
    <path class="g-stitch" d="M24 70 H104"/>`),
  I('beanie', 'آيس كاب', 'accessory', 'طاقية ايس كاب صوف شتوي', `
    <circle cx="60" cy="16" r="9"/>
    <path d="M30 66 Q28 30 60 24 Q92 30 90 66 Z"/>
    <rect x="26" y="64" width="68" height="18" rx="7"/>
    <path class="g-line" d="M38 66 V80 M48 66 V80 M60 66 V80 M72 66 V80 M82 66 V80"/>
    <path class="g-stitch" d="M42 38 Q60 30 78 38 M38 50 Q60 42 82 50"/>`),
  I('scarf', 'شال / كوفية', 'accessory', 'شال كوفية رقبة شتوي', `
    <path d="M34 30 Q60 14 86 30 Q90 48 74 54 Q60 59 46 54 Q30 48 34 30 Z"/>
    <path d="M46 52 L40 96 L58 96 L58 56 Z"/>
    <path d="M66 54 L70 88 L86 84 L78 50 Z"/>
    <path class="g-line" d="M42 34 Q60 24 78 34 M43 84 H57 M69 76 L84 72"/>
    <path class="g-line" d="M43 96 V103 M49 96 V103 M55 96 V103 M72 87 V94 M78 86 V93 M84 84 V91"/>
    <path class="g-stitch" d="M45 66 H57 M68 62 L80 58"/>`),
  I('gloves', 'جوانتي', 'accessory', 'جوانتي قفازات شتوي', `
    <path d="M34 88 L32 44 Q32 36 39 37 Q44 38 44 44 L44 30 Q44 22 51 23 Q57 24 57 31 L57 26 Q57 18 64 19 Q70 20 70 27 L71 40 Q78 34 83 40 Q87 45 81 53 L72 64 L72 88 Z"/>
    <rect x="30" y="86" width="46" height="14" rx="5"/>
    <path class="g-line" d="M40 88 V98 M50 88 V98 M60 88 V98 M68 88 V98 M50 34 V52 M63 32 V52"/>
    <path class="g-stitch" d="M38 68 Q52 62 66 68"/>`),
  I('belt', 'حزام', 'accessory', 'حزام جلد', `
    <path d="M12 46 H92 L108 56 L92 66 H12 Q8 56 12 46 Z"/>
    <rect class="g-sole" x="16" y="41" width="28" height="30" rx="6"/><rect class="g-line" x="22" y="47" width="16" height="18" rx="4"/>
    <path class="g-line" d="M31 56 H44"/>
    <circle class="g-ink" cx="66" cy="56" r="2.6"/><circle class="g-ink" cx="78" cy="56" r="2.6"/>
    <circle class="g-ink" cx="90" cy="56" r="2.6"/>
    <path class="g-stitch" d="M50 50 H96 M50 62 H96"/>`),
  I('tie', 'كرافتة', 'accessory', 'كرافتة ربطة عنق', `
    <path d="M50 14 H70 L66 32 H54 Z"/>
    <path d="M54 32 H66 L72 82 L60 98 L48 82 Z"/>
    <path class="g-line" d="M50 14 L60 24 L70 14 M54 32 H66"/>
    <path class="g-stitch" d="M52 52 L68 44 M51 68 L70 59 M53 84 L68 76"/>`),
  I('watch', 'ساعة', 'accessory', 'ساعة يد', `
    <path d="M48 8 H72 L70 34 H50 Z"/>
    <path d="M50 76 H70 L72 102 H48 Z"/>
    <circle cx="60" cy="55" r="24"/>
    <circle class="g-hi" cx="60" cy="55" r="18"/>
    <path class="g-ink" d="M60 55 L60 43 M60 55 L69 60" stroke-width="3.4" fill="none"/>
    <circle class="g-dot" cx="60" cy="55" r="3"/>
    <rect class="g-dot" x="84" y="50" width="7" height="10" rx="2"/>
    <path class="g-line" d="M54 14 H66 M54 96 H66"/>`),
  I('glasses', 'نظارة', 'accessory', 'نظارة نظر', `
    <rect class="g-hi" x="16" y="40" width="36" height="30" rx="10"/>
    <rect class="g-hi" x="68" y="40" width="36" height="30" rx="10"/>
    <path class="g-line" d="M52 48 Q60 42 68 48 M16 46 L7 40 M104 46 L113 40"/>
    <path class="g-hi" d="M24 64 L38 46 L45 46 L31 64 Z M76 64 L90 46 L97 46 L83 64 Z"/>`),
  I('sunglasses', 'نظارة شمس', 'accessory', 'نظارة شمسية', `
    <path class="g-ink" d="M15 40 H53 L49 66 Q47 76 34 76 Q20 76 17 64 Z"/>
    <path class="g-ink" d="M67 40 H105 L103 64 Q100 76 86 76 Q73 76 71 66 Z"/>
    <path class="g-line" d="M53 46 Q60 41 67 46 M15 44 L6 38 M105 44 L114 38"/>
    <path class="g-hi" d="M23 66 L37 46 L44 46 L30 66 Z M75 66 L89 46 L96 46 L82 66 Z"/>`),
  I('backpack', 'شنطة ظهر', 'accessory', 'شنطة ظهر مدرسة سفر', `
    <path d="M38 34 Q38 18 60 18 Q82 18 82 34 L84 88 Q84 98 74 98 H46 Q36 98 36 88 Z"/>
    <path class="g-line" d="M50 18 Q50 8 60 8 Q70 8 70 18 M38 44 Q60 52 82 44"/>
    <rect class="g-line" x="47" y="62" width="26" height="24" rx="6"/>
    <path class="g-stitch" d="M43 36 Q41 64 43 90 M77 36 Q79 64 77 90 M47 70 H73"/>
    <rect class="g-dot" x="57" y="46" width="6" height="8" rx="2"/>`),
  I('handbag', 'شنطة يد', 'accessory', 'شنطة يد حريمي', `
    <path d="M44 44 Q44 20 60 20 Q76 20 76 44"/>
    <path d="M30 44 H90 L96 92 Q96 99 88 99 H32 Q24 99 24 92 Z"/>
    <path class="g-line" d="M30 58 H91 M44 44 V58 M76 44 V58"/>
    <circle class="g-dot" cx="60" cy="58" r="4"/>
    <path class="g-stitch" d="M30 88 H90"/>`),
  I('wallet', 'محفظة', 'accessory', 'محفظة فلوس', `
    <rect x="20" y="32" width="80" height="52" rx="10"/>
    <path class="g-line" d="M20 46 H100 M74 58 H100 Q104 58 104 65 Q104 72 100 72 H74 Q68 72 68 65 Q68 58 74 58 Z"/>
    <circle class="g-dot" cx="80" cy="65" r="3"/>
    <path class="g-stitch" d="M27 39 H93 M27 77 H93"/>`),
  I('perfume', 'عطر', 'accessory', 'عطر برفان', `
    <rect x="46" y="10" width="28" height="18" rx="4"/>
    <path d="M54 28 H66 L68 38 H52 Z"/>
    <rect x="36" y="38" width="48" height="58" rx="9"/>
    <rect class="g-hi" x="47" y="54" width="26" height="24" rx="4"/>
    <path class="g-line" d="M52 66 H68 M56 72 H64"/>
    <ellipse class="g-hi" cx="45" cy="56" rx="4" ry="14"/>`),
];

export const GARMENT_ICON_BY_ID = Object.fromEntries(GARMENT_ICONS.map((i) => [i.id, i]));

// الفئة الفرعية (معرف أو اسم عربي) -> أيقونة افتراضية.
export const SUBCATEGORY_ICON = {
  tshirt: 'tshirt', home_tshirt: 'tshirt', sport_tshirt: 'tshirt',
  tshirt_long: 'tshirt_long', shirt: 'shirt_long', home_shirt: 'shirt_long',
  shirt_short: 'shirt_short', polo: 'polo', blouse: 'blouse',
  pullover: 'pullover', home_pullover: 'pullover', turtleneck: 'turtleneck',
  sweatshirt: 'sweatshirt', home_sweatshirt: 'sweatshirt', sport_sweatshirt: 'sweatshirt',
  hoodie: 'hoodie', sport_hoodie: 'hoodie', vest: 'vest',
  jacket: 'jacket', home_jacket: 'jacket', sport_jacket: 'jacket',
  denim_jacket: 'denim_jacket', leather_jacket: 'leather_jacket',
  coat: 'coat', blazer: 'blazer', cardigan: 'cardigan', home_cardigan: 'cardigan',
  puffer: 'puffer',
  jeans: 'jeans', trousers: 'trousers', pajama_pants: 'trousers', home_pants: 'trousers',
  sport_pants: 'sport_pants', sirwal: 'sirwal', shorts: 'shorts',
  home_shorts: 'shorts', sport_shorts: 'shorts', skirt: 'skirt', leggings: 'leggings',
  tracksuit: 'tracksuit', pajama: 'pajama', galabeya: 'galabeya',
  home_galabeya: 'galabeya', abaya: 'abaya', dress: 'dress', suit: 'suit', robe: 'robe',
  sneakers: 'sneakers', sport_shoes: 'sneakers', running_shoes: 'running_shoes',
  leather_shoes: 'classic_shoes', classic_shoes: 'classic_shoes', boots: 'boots',
  sandals: 'sandals', slippers: 'slippers', home_slippers: 'slippers',
  undershirt: 'undershirt', boxer: 'boxer', slip: 'brief',
  socks: 'socks', socks_short: 'socks', socks_long: 'socks', socks_sport: 'socks',
  inner_set: 'inner_set', thermal_top: 'thermal_set', thermal_bottom: 'thermal_set',
  thermal_set: 'thermal_set',
  cap: 'cap', beanie: 'beanie', scarf: 'scarf', gloves: 'gloves', belt: 'belt',
  tie: 'tie', watch: 'watch', glasses: 'glasses', sunglasses: 'sunglasses',
  backpack: 'backpack', handbag: 'handbag', wallet: 'wallet', perfume: 'perfume',
};

const CATEGORY_ICON = {
  top: 'tshirt', bottom: 'trousers', one: 'galabeya', outer: 'jacket',
  shoes: 'sneakers', inner: 'undershirt', accessory: 'cap',
  inner_top: 'undershirt', inner_bottom: 'boxer', socks: 'socks',
};

export function normalizeArabicText(text) {
  return String(text || '')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[إأآ]/g, 'ا')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

// كلمات عربية حرة كتبها المستخدم بنفسه؛ الأخص قبل الأعم.
const KEYWORD_ICON = [
  ['هايكول', 'turtleneck'], ['سويت شيرت', 'sweatshirt'], ['هودي', 'hoodie'],
  ['بلوفر', 'pullover'], ['قميص نص', 'shirt_short'], ['قميص', 'shirt_long'],
  ['بولو', 'polo'], ['بلوز', 'blouse'], ['تيشيرت بكم', 'tshirt_long'],
  ['تيشرت بكم', 'tshirt_long'], ['تيشيرت', 'tshirt'], ['تيشرت', 'tshirt'],
  ['صديري', 'vest'], ['جاكت جينز', 'denim_jacket'], ['جاكت جلد', 'leather_jacket'],
  ['جاكت منفوخ', 'puffer'], ['بليزر', 'blazer'], ['كارديجان', 'cardigan'],
  ['بالطو', 'coat'], ['معطف', 'coat'], ['جاكت', 'jacket'],
  ['شروال', 'sirwal'], ['بنطلون جينز', 'jeans'], ['جينز', 'jeans'],
  ['بنطلون رياضي', 'sport_pants'], ['بنطلون بيجام', 'trousers'],
  ['بنطلون قماش', 'trousers'], ['بنطلون', 'trousers'], ['ليجن', 'leggings'],
  ['شورت', 'shorts'], ['تنوره', 'skirt'], ['جيبه', 'skirt'],
  ['ترنج', 'tracksuit'], ['بيجام', 'pajama'], ['عبايه', 'abaya'],
  ['جلابيه', 'galabeya'], ['فستان', 'dress'], ['بدله', 'suit'], ['روب', 'robe'],
  ['كوتشي جري', 'running_shoes'], ['كوتشي', 'sneakers'],
  ['حذاء كلاسيك', 'classic_shoes'], ['حذاء جلد', 'classic_shoes'], ['حذاء', 'classic_shoes'],
  ['بوت', 'boots'], ['صندل', 'sandals'], ['شبشب', 'slippers'],
  ['شراب', 'socks'], ['بوكسر', 'boxer'], ['سليب', 'brief'],
  ['طقم حراري', 'thermal_set'], ['طقم داخلي', 'inner_set'], ['فانله', 'undershirt'],
  ['ايس كاب', 'beanie'], ['طاقيه', 'beanie'], ['كاب', 'cap'],
  ['شال', 'scarf'], ['كوفيه', 'scarf'], ['جوانتي', 'gloves'], ['قفاز', 'gloves'],
  ['حزام', 'belt'], ['كرافته', 'tie'], ['ساعه', 'watch'],
  ['نظاره شمس', 'sunglasses'], ['نظاره', 'glasses'],
  ['شنطه ظهر', 'backpack'], ['شنطه يد', 'handbag'], ['شنطه', 'handbag'],
  ['محفظه', 'wallet'], ['عطر', 'perfume'], ['برفان', 'perfume'],
];

/** الأيقونة الافتراضية حسب الفئة/الفرعية (من غير اختيار المستخدم). */
export function defaultGarmentIcon(category, subcategory) {
  const sub = String(subcategory || '').trim();
  if (SUBCATEGORY_ICON[sub]) return SUBCATEGORY_ICON[sub];
  const norm = normalizeArabicText(sub);
  if (norm) {
    for (const [kw, id] of KEYWORD_ICON) {
      if (norm.includes(normalizeArabicText(kw))) return id;
    }
  }
  return CATEGORY_ICON[category] || 'tshirt';
}

/** أيقونة قطعة: اختيار المستخدم الصريح يغلب، وإلا الافتراضي حسب النوع. */
export function resolveGarmentIcon(item) {
  if (item?.iconId && GARMENT_ICON_BY_ID[item.iconId]) return item.iconId;
  return defaultGarmentIcon(
    item?.categoryId || item?.category || item?.role,
    item?.subcategory,
  );
}

export function garmentIconLabel(iconId) {
  return GARMENT_ICON_BY_ID[iconId]?.label || '';
}

/** بحث في المكتبة بالاسم أو الكلمات المفتاحية، بتطبيع عربي. */
export function searchGarmentIcons(query) {
  const q = normalizeArabicText(query);
  if (!q) return GARMENT_ICONS;
  return GARMENT_ICONS.filter((i) =>
    normalizeArabicText(`${i.label} ${i.keywords}`).includes(q));
}
