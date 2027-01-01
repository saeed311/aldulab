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
    <path d="M45 15 Q60 26 75 15 L84 19 L99 58 L95 65 L82 67 L78 47 L80 91 L40 91 L42 47 L38 67 L25 65 L21 58 L36 19 Z"/>
    <path d="M47 18 Q60 28 73 18 L71 24 Q60 33 49 24 Z"/>
    <path class="g-hi" d="M85 21 L98 54 L93 57 L81 28 Z"/>
    <path class="g-shade" d="M42 48 L48 52 L38.5 66 L35.4 64.8 Z"/>
    <path class="g-stitch" d="M43 86 H77 M24 60 L36 62 M84 62 L96 60"/>`),
  I('tshirt_long', 'تيشيرت بكم', 'tops', 'تيشرت كم طويل', `
    <path d="M45 15 Q60 26 75 15 L84 19 L99 77 L96 84 L83 86 L78 48 L80 91 L40 91 L42 48 L37 86 L24 84 L21 77 L36 19 Z"/>
    <path d="M47 18 Q60 28 73 18 L71 24 Q60 33 49 24 Z"/>
    <path class="g-hi" d="M85 21 L97 73 L92 75 L81 27 Z"/>
    <path class="g-shade" d="M42 48 L49 52 L37.3 84 L34.3 83 Z"/>
    <path class="g-stitch" d="M43 86 H77"/>
    <path class="g-line" d="M24 80 L36 84 M84 84 L96 80"/>`),
  I('shirt_long', 'قميص بأكمام', 'tops', 'قمصان قميص كم طويل رسمي', `
    <path d="M46 16 Q60 29 74 16 L83 20 L99 77 L96 84 L83 86 L78 49 L80 93 L40 93 L42 49 L37 86 L24 84 L21 77 L37 20 Z"/>
    <path d="M57 17 L71 17 L68 27 L59.5 27 Z"/>
    <path d="M47 15 L57 17 L59.5 27 L49.5 31 L43.5 19 Z"/>
    <path d="M73 15 L63 17 L60.5 27 L70.5 31 L76.5 19 Z"/>
    <path class="g-hi" d="M84 22 L97 73 L92 75 L81 28 Z"/>
    <path class="g-shade" d="M42 49 L49 53 L37.3 84 L34.3 83 Z"/>
    <circle class="g-dot" cx="60" cy="34" r="2.2"/><circle class="g-dot" cx="60" cy="48" r="2.2"/><circle class="g-dot" cx="60" cy="62" r="2.2"/><circle class="g-dot" cx="60" cy="76" r="2.2"/>
    <path class="g-line" d="M60 27 V93"/>
    <path class="g-line" d="M45 46.5 V57 L54 56 V45 Z"/>
    <path class="g-line" d="M24 80 L36 84 M84 84 L96 80"/>
    <path class="g-stitch" d="M46.5 47.5 H53 M43 89 H57 M63 89 H77"/>`),
  I('shirt_short', 'قميص نص كم', 'tops', 'قمصان قميص صيفي نص كم', `
    <path d="M46 16 Q60 29 74 16 L84 20 L100 57 L96 64 L83 66 L78 48 L80 93 L40 93 L42 48 L37 66 L24 64 L20 57 L36 20 Z"/>
    <path d="M57 17 L71 17 L68 27 L59.5 27 Z"/>
    <path d="M47 15 L57 17 L59.5 27 L49.5 31 L43.5 19 Z"/>
    <path d="M73 15 L63 17 L60.5 27 L70.5 31 L76.5 19 Z"/>
    <path class="g-hi" d="M85 22 L99 53 L94 56 L82 29 Z"/>
    <path class="g-shade" d="M42 48 L48 52 L37.5 65.5 L34.4 64.3 Z"/>
    <circle class="g-dot" cx="60" cy="34" r="2.2"/><circle class="g-dot" cx="60" cy="48" r="2.2"/><circle class="g-dot" cx="60" cy="62" r="2.2"/><circle class="g-dot" cx="60" cy="76" r="2.2"/>
    <path class="g-line" d="M60 27 V93"/>
    <path class="g-line" d="M45 46.5 V57 L54 56 V45 Z"/>
    <path class="g-stitch" d="M46.5 47.5 H53 M24 59 L36 61 M84 61 L96 59 M43 89 H57 M63 89 H77"/>`),
  I('polo', 'بولو', 'tops', 'بولو ياقة', `
    <path d="M45 16 Q60 27 75 16 L84 20 L99 57 L95 64 L82 66 L78 47 L80 91 L40 91 L42 47 L38 66 L25 64 L21 57 L36 20 Z"/>
    <path d="M44 19 L49 16.5 Q56 21.5 58.5 28.5 L46.5 32 Z"/>
    <path d="M76 19 L71 16.5 Q64 21.5 61.5 28.5 L73.5 32 Z"/>
    <path d="M57.5 28 H62.5 V45 H57.5 Z"/>
    <path class="g-hi" d="M85 22 L98 53 L93 56 L81 28 Z"/>
    <path class="g-shade" d="M42 48 L48 52 L38.3 64.8 L35.2 63.5 Z"/>
    <circle class="g-dot" cx="60" cy="33" r="2"/><circle class="g-dot" cx="60" cy="39.5" r="2"/>
    <path class="g-line" d="M24 58 L36 62 M84 62 L96 58"/>
    <path class="g-stitch" d="M43 86 H77"/>`),
  I('blouse', 'بلوزة', 'tops', 'بلوزة حريمي', `
    <path d="M46 16 Q60 26 74 16 L82 19 L93 55 L103 72 L91 79 L82 58 L76 46 L73 64 L80 92 Q60 98 40 92 L47 64 L44 46 L38 58 L29 79 L17 72 L27 55 L38 19 Z"/>
    <path d="M47 18 Q60 27 73 18 L71 23 Q60 31 49 23 Z"/>
    <path d="M59 29.5 L52 26 Q51 29.5 52.5 32.5 L59 30.5 Z"/>
    <path d="M61 29.5 L68 26 Q69 29.5 67.5 32.5 L61 30.5 Z"/>
    <path class="g-hi" d="M84 22 L92 52 L97 67 L92 69 L87 54 L80 26 Z"/>
    <path class="g-shade" d="M44 47 L49 50 L37.5 60 L34.5 58.5 Z"/>
    <circle class="g-dot" cx="60" cy="30" r="1.8"/>
    <path class="g-line" d="M60 34 V86"/>
    <circle class="g-dot" cx="60" cy="46" r="1.8"/><circle class="g-dot" cx="60" cy="58" r="1.8"/><circle class="g-dot" cx="60" cy="70" r="1.8"/>
    <path class="g-stitch" d="M28 74 L38 78 M92 78 L102 74 M47 87 Q60 90.5 73 87"/>`),
  I('pullover', 'بلوفر', 'tops', 'بلوفرات صوف تريكو شتوي', `
    <path d="M46 14 Q60 26 74 14 L83 18 L100 68 L96 76 L82 79 L78 52 L80 95 L40 95 L42 52 L38 79 L24 76 L20 68 L37 18 Z"/>
    <path d="M48 17 Q60 27 72 17 L70 23 Q60 32 50 23 Z"/>
    <path d="M40 87 L80 87 L80 95 L40 95 Z"/>
    <path class="g-hi" d="M84 21 L96 57 L91 59 L80 28 Z"/>
    <path class="g-shade" d="M43 51 L47 53 L37 77 L34 76 Z"/>
    <path class="g-stitch" d="M50 24 L44 48 M70 24 L76 48"/>
    <path class="g-line" d="M24 72 L37 76 M83 76 L96 72"/>
    <path class="g-line" d="M50 60 V82 M60 60 V82 M70 60 V82"/>`),
  I('turtleneck', 'هايكول', 'tops', 'هايكولات رقبة عالية صوف', `
    <path d="M45 26 L36 21 L19 67 L22 75 L36 79 L42 51 L40 96 L80 96 L78 51 L84 79 L98 75 L101 67 L84 21 L75 26 Q60 32 45 26 Z"/>
    <path d="M47 7 L73 7 L75 27 Q60 33 45 27 Z"/>
    <path d="M40 88 L80 88 L80 96 L40 96 Z"/>
    <path class="g-hi" d="M85 24 L97 60 L92 62 L81 30 Z"/>
    <path class="g-shade" d="M43 50 L47 53 L38 76 L35 75 Z"/>
    <path class="g-stitch" d="M48 27 Q60 32 72 27"/>
    <path class="g-line" d="M52 10 V24 M60 10 V26 M68 10 V24"/>
    <path class="g-line" d="M23 71 L36 75 M84 75 L97 71"/>`),
  I('sweatshirt', 'سويت شيرت', 'tops', 'سويت شيرت شتوي قطن', `
    <path d="M46 14 Q60 25 74 14 L84 18 L87 24 L96 80 L93 87 L80 89 L78 52 L80 92 L40 92 L42 52 L40 89 L27 87 L24 80 L33 24 L36 18 Z"/>
    <path d="M48 17 Q60 26 72 17 L70 23 Q60 31 50 23 Z"/>
    <path d="M40 84 L80 84 L80 92 L40 92 Z"/>
    <path d="M91 78 L79 84 L80 87.5 L92.5 81 Z"/>
    <path d="M29 78 L41 84 L40 87.5 L27.5 81 Z"/>
    <path class="g-hi" d="M88 26 L95 72 L90 74 L83 31 Z"/>
    <path class="g-shade" d="M43 51 L47 53 L39 84 L36 83 Z"/>
    <path class="g-line" d="M85 20 Q81 36 78 51 M35 20 Q39 36 42 51"/>
    <path class="g-stitch" d="M44 87.5 H76"/>`),
  I('hoodie', 'هودي', 'tops', 'هودي كابيشون سويت شيرت', `
    <path d="M45 24 Q60 34 75 24 L84 28 L100 74 L96 81 L83 84 L78 54 L80 94 L40 94 L42 54 L38 84 L24 81 L20 74 L36 28 Z"/>
    <path d="M38 34 Q34 9 60 8 Q86 9 82 34 Q72 25 60 25 Q48 25 38 34 Z"/>
    <path d="M40 86 L80 86 L80 94 L40 94 Z"/>
    <path class="g-hi" d="M86 31 L99 70 L94 72 L81 36 Z"/>
    <path class="g-shade" d="M43 53 L47 55 L38 78 L35 77 Z"/>
    <path class="g-stitch" d="M43 30 Q60 21 77 30"/>
    <path class="g-line" d="M45 65 H75 L79 89 H41 Z"/>
    <path class="g-line" d="M56 29 L55 43.5 M64 29 L65 43.5"/>
    <path class="g-line" d="M24 77 L38 81 M83 81 L97 77"/>
    <circle class="g-dot" cx="55" cy="45.3" r="2"/><circle class="g-dot" cx="65" cy="45.3" r="2"/>`),
  I('vest', 'صديري', 'tops', 'صديري فيست بدون كم تريكو', `
    <path d="M50 13 L60 23 L70 13 L78 17 Q74.5 33 73 46 L74 78 H46 L47 46 Q45.5 33 42 17 Z"/><path d="M46.5 70.5 H73.5 L74 78 H46 Z"/><path class="g-hi" d="M76 19 Q73.5 33 71.8 46 L72.5 70 L68.8 70 L68.2 46 Q70 33 72.5 20 Z"/><path class="g-shade" d="M43 19 Q45.5 33 47.2 46 L46.4 70 L44 70 L44.9 46 Q43.5 33 41.8 20 Z"/><path class="g-stitch" d="M47.5 72 H72.5"/><path class="g-line" d="M60 24 V70"/><circle class="g-dot" cx="60" cy="38" r="1.9"/><circle class="g-dot" cx="60" cy="50" r="1.9"/><circle class="g-dot" cx="60" cy="62" r="1.9"/>`),

  // ---------- طبقة خارجية ----------
  I('jacket', 'جاكت', 'outer', 'جواكت جاكت سوستة', `
    <path d="M45 14 H75 L84 21 L102 66 L88 72 L80 48 L80 70 Q60 74 40 70 L40 48 L31 72 L17 66 L36 21 Z"/><path d="M45 14 Q60 21 75 14 L73.5 24 Q60 31 46.5 24 Z"/><path class="g-line" d="M60 29 V71"/><rect class="g-line" x="56.8" y="33" width="6.4" height="4.2" rx="1.6"/><rect class="g-ink" x="58.8" y="39" width="2.4" height="6.5" rx="1.2"/><path class="g-line" d="M45 50 L52 60 M75 50 L68 60"/><path class="g-hi" d="M83 22 L100 64 L95 66 L79 27 Z"/><path class="g-shade" d="M42 50 L48 54 L37 68 L34 67 Z"/><path class="g-stitch" d="M42.5 67 H57.5 M62.5 67 H77.5"/>`),
  I('denim_jacket', 'جاكت جينز', 'outer', 'جاكت جينز دنيم', `
    <path d="M45 12 H75 L84 19 L102 66 L89 71 L80 48 L80 97 H40 L40 48 L31 71 L18 66 L36 19 Z"/>
    <path d="M45 12 H52 L60 30 L68 12 H75 L66 17 L60 27 L54 17 Z"/>
    <path d="M40 89 H80 V97 H40 Z"/>
    <rect class="g-line" x="42" y="44" width="12" height="11" rx="2"/>
    <rect class="g-line" x="66" y="44" width="12" height="11" rx="2"/>
    <circle class="g-dot" cx="48" cy="50" r="1.9"/>
    <circle class="g-dot" cx="72" cy="50" r="1.9"/>
    <path class="g-line" d="M60 32 V89 M40 66 L48 71 M80 66 L72 71"/>
    <path class="g-stitch" d="M42 34 Q60 40 78 34 M41 88.5 H79"/>
    <circle class="g-dot" cx="60" cy="53" r="2"/>
    <circle class="g-dot" cx="60" cy="67" r="2"/>
    <circle class="g-dot" cx="60" cy="81" r="2"/>
    <path class="g-hi" d="M83 21 L100 64 L95 66 L79 27 Z"/>
    <path class="g-shade" d="M43 50 L49 54 L38 68 L35 67 Z"/>`),
  I('leather_jacket', 'جاكت جلد', 'outer', 'جاكت جلد موتوسيكل', `
    <path d="M45 13 H75 L84 20 L102 66 L89 71 L80 48 L80 97 H40 L40 48 L31 71 L18 66 L36 20 Z"/>
    <path d="M45 13 L58 22 L54 32 L42 20 Z"/>
    <path d="M75 13 L62 22 L66 32 L78 20 Z"/>
    <path d="M40 89 H80 V97 H40 Z"/>
    <path class="g-shade" d="M43 50 L49 54 L38 68 L35 67 Z"/>
    <path class="g-line" d="M54 33 L76 88 M60 40 L73 41 M69 64 L76 70"/>
    <circle class="g-dot" cx="45" cy="27" r="1.8"/>
    <circle class="g-dot" cx="75" cy="27" r="1.8"/>
    <path class="g-hi" d="M83 21 L100 64 L95 66 L79 27 Z"/>
    <rect class="g-ink" x="73.4" y="84.5" width="3.4" height="7" rx="1.6" transform="rotate(-70 75 88)"/>
    <path class="g-line" d="M49 91 V94 M60 91 V94 M71 91 V94"/>`),
  I('coat', 'بالطو', 'outer', 'بالطو معطف طويل شتوي', `
    <path d="M45 13 H75 L84 20 L102 66 L89 72 L80 48 L80 101 H40 L40 48 L31 72 L18 66 L36 20 Z"/>
    <path d="M45 13 L57 20 L53 30 L41 21 Z"/>
    <path d="M75 13 L63 20 L67 30 L79 21 Z"/>
    <path d="M40 93 H80 V101 H40 Z"/>
    <path class="g-line" d="M60 24 V62 M38 70 H82"/>
    <rect class="g-line" x="53" y="66" width="14" height="8" rx="2"/>
    <circle class="g-dot" cx="52" cy="42" r="2"/>
    <circle class="g-dot" cx="52" cy="54" r="2"/>
    <circle class="g-dot" cx="68" cy="42" r="2"/>
    <circle class="g-dot" cx="68" cy="54" r="2"/>
    <path class="g-hi" d="M83 21 L100 64 L95 67 L79 27 Z"/>
    <path class="g-shade" d="M42 50 L48 54 L37 68 L34 67 Z"/>
    <path class="g-stitch" d="M42.5 97 H77.5"/>`),
  I('blazer', 'بليزر', 'outer', 'بليزر بدلة رسمي', `
    <path d="M45 13 H75 L84 20 L102 66 L89 71 L80 48 L80 96 H40 L40 48 L31 71 L18 66 L36 20 Z"/>
    <path d="M45 13 Q50 15 54 22 L57 30 L63 30 L66 22 Q70 15 75 13 L73 21 L64 34 L60 40 L56 34 L47 21 Z"/>
    <path d="M40 89 H80 V96 H40 Z"/>
    <path class="g-line" d="M60 40 V96"/>
    <circle class="g-dot" cx="60" cy="63" r="2.3"/>
    <rect class="g-line" x="42" y="67" width="11" height="3" rx="1"/>
    <rect class="g-line" x="67" y="67" width="11" height="3" rx="1"/>
    <path class="g-stitch" d="M43.5 66.4 H52 M68 66.4 H76.5"/>
    <path class="g-line" d="M60 72 V96"/>
    <path class="g-hi" d="M83 21 L100 64 L95 66 L79 27 Z"/>
    <path class="g-shade" d="M42 50 L48 54 L37 68 L34 67 Z"/>`),
  I('cardigan', 'كارديجان', 'outer', 'كارديجان تريكو مفتوح من قدام', `
    <path d="M45 14 L30 20 L20 64 L32 69 L41 45 L41 96 H55 L53 36 L48 30 Z"/>
    <path d="M75 14 L90 20 L100 64 L88 69 L79 45 L79 96 H65 L67 36 L72 30 Z"/>
    <path d="M45 14 C50 15 54 18 56 24 L52 27 C46 22 41 21 38 22 Z"/>
    <path d="M75 14 C70 15 66 18 64 24 L68 27 C74 22 79 21 82 22 Z"/>
    <path d="M41 89 H55 V96 H41 Z"/>
    <path d="M65 89 H79 V96 H65 Z"/>
    <path class="g-line" d="M32 63 L40 67.5 M88 63 L80 67.5"/>
    <path class="g-hi" d="M79 21 L99 62 L94 64 L77 27 Z"/>
    <path class="g-shade" d="M42 50 L47 54 L36 66 L33 65 Z"/>
    <circle class="g-dot" cx="67" cy="44" r="1.9"/>
    <circle class="g-dot" cx="68" cy="56" r="1.9"/>
    <circle class="g-dot" cx="69" cy="68" r="1.9"/>
    <circle class="g-dot" cx="70" cy="80" r="1.9"/>
    <path class="g-stitch" d="M44 44 L50 50 M44 60 L50 66 M76 44 L70 50 M76 60 L70 66"/>`),
  I('jacket_open', 'جاكت مفتوح', 'outer', 'جاكت مفتوح من قدام شيميز فوق بلوفر', `
    <path d="M47 15 L36 21 L19 58 L17 70 L31 75 L41 48 L41 96 L54 96 L54 34 Z"/>
    <path d="M73 15 L84 21 L101 58 L103 70 L89 75 L79 48 L79 96 L66 96 L66 34 Z"/>
    <path d="M47 15 Q54 19 57 27 L63 27 Q63 21 69 15 L72 17 L64 33 L56 33 L47 19 Z"/>
    <path class="g-shade" d="M47 15 L54 33 L49 35 L42 19 Z"/>
    <path class="g-hi" d="M73 15 L66 33 L71 35 L78 19 Z"/>
    <path d="M41 90 H54 V96 H41 Z"/>
    <path d="M66 90 H79 V96 H66 Z"/>
    <path class="g-stitch" d="M52 38 V92"/>
    <circle class="g-dot" cx="52" cy="35.5" r="2.2"/>
    <path class="g-line" d="M38 22 L42 44"/>
    <path class="g-line" d="M44 64 H53 M67 64 H76"/>`),
  I('puffer', 'جاكت منفوخ', 'outer', 'جاكت منفوخ بافر شتوي تقيل', `
    <path d="M44 12 H76 V25 H44 Z"/>
    <path d="M43 22 L30 28 L20 62 Q19 67 24 69 L34 71 L40 46 L40 94 Q40 100 46 100 H74 Q80 100 80 94 L80 46 L86 71 L96 69 Q101 67 100 62 L90 28 L77 22 Z"/>
    <path class="g-line" d="M43 32 Q60 38 77 32 M40 38 Q60 44 80 38 M40 52 Q60 58 80 52 M40 66 Q60 72 80 66 M40 80 Q60 86 80 80"/>
    <path class="g-line" d="M24 46 Q28 48 33 47 M96 46 Q92 48 87 47 M22 58 Q26 60 31 59 M98 58 Q94 60 89 59"/>
    <path class="g-line" d="M60 25 V94"/>
    <rect class="g-ink" x="58.4" y="28" width="3.2" height="8" rx="1.6"/>
    <path class="g-stitch" d="M45 18.5 H75"/>
    <path class="g-hi" d="M84 30 L93 56 L89 58 L80 34 Z"/>
    <path class="g-shade" d="M46 52 L52 56 L42 76 L38 74 Z"/>`),

  // ---------- سفلي ----------
  I('jeans', 'بنطلون جينز', 'bottoms', 'بناطيل جينز دنيم', `
    <path d="M35 13 H85 L88 23 L89 46 L87 98 H65 L60 51 L55 98 H33 L31 46 L32 23 Z"/>
    <path d="M33 13 H87 L87 23 H33 Z"/>
    <path class="g-hi" d="M77 55 L79.5 55 L84 95 L81 95 Z"/>
    <path class="g-shade" d="M53 55 L55.5 55 L58 95 L55 95 Z"/>
    <path class="g-line" d="M45 13 V23 M75 13 V23"/>
    <circle class="g-dot" cx="60" cy="17.8" r="2.4"/>
    <path class="g-line" d="M58.5 23 Q60 31 60 42"/>
    <path class="g-line" d="M36.5 25 Q45 31 52 43 M83.5 25 Q75 31 68 43"/>
    <path class="g-line" d="M62 25.5 H71 V32 H62.5"/>
    <circle class="g-dot" cx="52" cy="43" r="1.9"/>
    <circle class="g-dot" cx="68" cy="43" r="1.9"/>
    <path class="g-stitch" d="M34 50 L36 94 M86 50 L84.5 94 M35.5 92 H54.5 M65.5 92 H84.5"/>`),
  I('trousers', 'بنطلون قماش', 'bottoms', 'بناطيل قماش كلاسيك', `
    <path d="M36 13 H84 L86 98 H65 L60 50 L55 98 H34 Z"/>
    <path d="M35.7 13 H84.3 V22 H35.7 Z"/>
    <path class="g-hi" d="M74 52 L76.5 52 L81 94 L78 94 Z"/>
    <path class="g-shade" d="M54.5 52 L57 52 L59 94 L56 94 Z"/>
    <path class="g-line" d="M50 24 V94 M70 24 V94"/>
    <path class="g-line" d="M37.5 24 L47 36 M82.5 24 L73 36"/>
    <path class="g-stitch" d="M35.5 21 H84.5"/>`),
  I('sport_pants', 'بنطلون رياضي', 'bottoms', 'بنطلون رياضي ترنج تمرين', `
    <path d="M35 14 H85 L87 94 L80 99 H63 L60 56 L57 99 H40 L33 94 Z"/>
    <path d="M34.9 14 H85.1 V28 H34.9 Z"/>
    <path class="g-hi" d="M74 54 L76.5 54 L80.5 90 L77.5 90 Z"/>
    <path class="g-shade" d="M54.5 54 L57 54 L59.5 92 L56.5 92 Z"/>
    <path class="g-line" d="M35.5 30 L34 92 M84.5 30 L86 92"/>
    <path class="g-line" d="M34 87 H52 M68 87 H85"/>
    <path class="g-line" d="M56 29.5 Q54 34.5 55.5 38 M64 29.5 Q66 34.5 64.5 38"/>
    <circle class="g-dot" cx="55.3" cy="39.3" r="1.9"/>
    <circle class="g-dot" cx="64.7" cy="39.3" r="1.9"/>
    <path class="g-stitch" d="M35.5 20 H84.5"/>`),
  I('sirwal', 'شروال', 'bottoms', 'شراويل شروال واسع عريض', `
    <path d="M46 12 L35 15 Q27 33 25 57 Q26 79 31 98 H49 L50.5 88 Q53 71 60 66.5 Q67 71 69.5 88 L71 98 H89 Q94 79 95 57 Q93 33 85 15 L74 12 Z"/><path d="M46 12 L35 15 L35 22 L46 19 Z"/><path d="M74 12 L85 15 L85 22 L74 19 Z"/><path class="g-hi" d="M82.5 19 Q88 35 89.8 57 Q92 80 87.5 96 L83.5 96 Q87.5 80 86 57 Q85 34 78 21 Z"/><path class="g-shade" d="M36 18 Q28 36 27 57 Q26.5 78 30.5 96 L33.5 96 Q29.5 78 30 57 Q30.5 36 40 20 Z"/><path class="g-stitch" d="M29.5 91 H47.5 M72.5 91 H90.5 M46 15.5 L37.5 18 M74 15.5 L82.5 18"/>`),
  I('shorts', 'شورت', 'bottoms', 'شورت قصير صيفي', `
    <path d="M36 18 H84 L88 70 L63 70 L60 47 L57 70 H32 Z"/>
    <path d="M35.9 18 H84.1 V27 H35.9 Z"/>
    <path d="M33 63 H56 V71 H32 Z"/>
    <path d="M64 63 H87 V71 H88 Z"/>
    <path class="g-hi" d="M75 50 L77.5 50 L79 60 L76.5 60 Z"/>
    <path class="g-shade" d="M54.5 50 L57 50 L57.8 60 L55.6 60 Z"/>
    <path class="g-line" d="M37.5 29 L47 41 M82.5 29 L73 41"/>
    <path class="g-stitch" d="M34 60.5 H55.5 M64.5 60.5 H86"/>`),
  I('skirt', 'تنورة', 'bottoms', 'تنورة جيبة', `
    <path d="M45 21 H75 L93 90 Q60 98 27 90 Z"/>
    <path d="M45 15 H75 V22 H45 Z"/>
    <path class="g-hi" d="M69 26 L73 26 L82.5 88 L77 88 Z"/>
    <path class="g-shade" d="M47 26 L51 26 L43 88 L38.5 88 Z"/>
    <path class="g-line" d="M60 22 V34"/>
    <rect class="g-ink" x="58.6" y="33" width="2.8" height="3" rx="1"/>
    <circle class="g-dot" cx="60" cy="18.5" r="2.2"/>
    <path class="g-line" d="M46.5 24 L36 88 M73.5 24 L84 88"/>
    <path class="g-stitch" d="M29.5 85 Q60 92.5 90.5 85"/>`),
  I('leggings', 'ليجن', 'bottoms', 'ليجن بنطلون ضيق رياضي', `
    <path d="M44 30 H76 L78 42 L76 100 H64 L61.5 64 Q60.7 62 60 61.7 Q59.3 62 58.5 64 L56 100 H44 L42 42 Z"/><path d="M44 30 H76 L76.8 36 H43.2 Z"/><path class="g-hi" d="M68.5 65 L72 63 L70 97 L66.5 97 Z"/><path class="g-shade" d="M44 64 L46.5 66 L45.2 97 L42.4 97 Z"/><path class="g-stitch" d="M47 32.8 H73"/>`),

  // ---------- قطعة واحدة ----------
  I('tracksuit', 'ترنج كامل', 'one', 'ترنجات ترنج رياضي كامل', `
    <path d="M46 14 L34 20 L24 56 L38 60 L42 38 L42 62 L78 62 L78 38 L82 60 L96 56 L86 20 L74 14 L66 21 L60 16 L54 21 Z"/>
    <path d="M46 14 L54 21 L60 16 L66 21 L74 14 L73 20 L66 26 L60 22 L54 26 L47 20 Z"/>
    <path d="M42 62 H78 L81 100 H66 L60 79 L54 100 H39 Z"/>
    <path class="g-hi" d="M84 22 L94 53 L89 55 L80 28 Z"/>
    <path class="g-shade" d="M42 40 L47 42 L36 59 L33 58 Z"/>
    <path class="g-line" d="M60 28 V62 M42 67 H78"/>
    <path class="g-line" d="M26 52 L37 55 M94 52 L83 55"/>
    <path class="g-ink" d="M58.6 30 H61.4 V37 H58.6 Z"/>
    <path class="g-stitch" d="M44 96 H53 M67 96 H76"/>`),
  I('pajama', 'بيجامة', 'one', 'بيجامة نوم بيت كاملة', `
    <path d="M45 13 L32 19 L24 58 L40 61 L43 34 L43 64 H77 L77 34 L80 61 L96 58 L88 19 L75 13 L65 22 L60 16 L55 22 Z"/>
    <path d="M55 22 L60 31 L65 22 L67 26 L60 40 L53 26 Z"/>
    <path d="M42 64 H78 L82 100 H66 L60 79 L53 100 H38 Z"/>
    <path class="g-hi" d="M85 22 L94 55 L89 57 L80 28 Z"/>
    <path class="g-shade" d="M43 38 L47 39 L42 58 L38 57 Z"/>
    <path class="g-line" d="M55 22 L60 31 L65 22 M60 40 V64"/>
    <path class="g-line" d="M26 53 L39 56 M94 53 L81 56"/>
    <path class="g-line" d="M52 69 Q60 73 68 69 M55 70 L53 75 M65 70 L67 75"/>
    <circle class="g-dot" cx="60" cy="45" r="2"/><circle class="g-dot" cx="60" cy="52" r="2"/><circle class="g-dot" cx="60" cy="59" r="2"/>
    <path class="g-stitch" d="M41 96 H52 M68 96 H79"/>`),
  I('galabeya', 'جلابية', 'one', 'جلابية خروج بيت عباية رجالي', `
    <path d="M48 13 Q60 19 72 13 L85 22 L103 54 L89 61 L81 44 L86 100 H34 L39 44 L31 61 L17 54 L35 22 Z"/>
    <path d="M54 15 Q60 25 66 15 L67 17 Q60 28 53 17 Z"/>
    <path class="g-hi" d="M85 25 L98 51 L92 56 L80 30 Z"/>
    <path class="g-shade" d="M40 46 L45 47 L33 58 L28 56 Z"/>
    <path class="g-line" d="M60 28 V52"/>
    <circle class="g-dot" cx="60" cy="35" r="2.2"/><circle class="g-dot" cx="60" cy="45" r="2.2"/>
    <path class="g-stitch" d="M37 94 Q60 99 83 94"/>`),
  I('abaya', 'عباية', 'one', 'عباية واسعة', `
    <path d="M48 13 Q60 18 72 13 L82 19 L94 58 L81 63 L80 40 L84 100 H36 L40 40 L39 63 L26 58 L38 19 Z"/>
    <path d="M53 14 Q60 20 67 14 L69 17 Q60 24 51 17 Z"/>
    <path class="g-line" d="M56 17 Q54 55 51 100 M64 17 Q66 55 69 100"/>
    <circle class="g-dot" cx="60" cy="26" r="2.2"/>
    <path class="g-hi" d="M82 24 L90 55 L85 58 L76 30 Z"/>
    <path class="g-shade" d="M41 43 L45 44 L39 59 L35 57 Z"/>
    <path class="g-stitch" d="M39 94 Q60 98 81 94"/>`),
  I('dress', 'فستان', 'one', 'فستان', `
    <path d="M44 14 Q60 23 76 14 L87 19 L92 50 L81 54 L77 32 L77 57 L90 97 Q60 103 30 97 L43 57 L43 32 L39 54 L28 50 L33 19 Z"/>
    <path d="M48 16 Q60 24 72 16 L72 19 Q60 26 48 19 Z"/>
    <path d="M43 56 H77 V63 H43 Z"/>
    <path class="g-line" d="M60 27 V56 M60 63 V95"/>
    <path class="g-line" d="M58 57 H63 V62 H58 Z"/>
    <path class="g-hi" d="M84 22 L90 47 L85 49 L79 27 Z"/>
    <path class="g-shade" d="M43 36 L47 37 L41 52 L37 51 Z"/>
    <circle class="g-dot" cx="60" cy="33" r="2"/><circle class="g-dot" cx="60" cy="44" r="2"/><circle class="g-dot" cx="60" cy="74" r="2"/>
    <path class="g-stitch" d="M35 93 Q60 99 85 93"/>`),
  I('suit', 'بدلة', 'one', 'بدلة رسمي بليزر وبنطلون', `
    <path d="M46 13 Q60 17 74 13 L86 20 L92 54 L80 58 L79 36 L81 68 H39 L42 36 L40 58 L28 54 L34 20 Z"/>
    <path d="M48 13 Q60 17 72 13 L72 16 Q60 21 48 16 Z"/>
    <path d="M53 16 L60 30 L49 44 L44 27 Z"/>
    <path d="M67 16 L60 30 L71 44 L76 27 Z"/>
    <path d="M40 68 H80 L82 100 H67 L60 80 L53 100 H38 Z"/>
    <path class="g-line" d="M53 16 L60 30 L49 44 M67 16 L60 30 L71 44 M60 30 V66"/>
    <path class="g-line" d="M42 49 H54 M66 49 H78"/>
    <path class="g-line" d="M47 72 L46 97 M73 72 L74 97"/>
    <path class="g-hi" d="M84 22 L91 50 L86 53 L79 27 Z"/>
    <path class="g-shade" d="M42 40 L46 41 L42 55 L38 54 Z"/>
    <circle class="g-dot" cx="60" cy="42" r="2.2"/>
    <path class="g-stitch" d="M40 96 H52 M68 96 H80"/>`),
  I('robe', 'روب', 'one', 'روب حمام بيت', `
    <path d="M47 13 Q60 18 73 13 L86 20 L92 62 L79 66 L78 40 L82 99 H38 L42 40 L41 66 L28 62 L34 20 Z"/>
    <path d="M47 13 Q60 20 73 13 L78 20 Q78 27 71 29 L60 34 L49 29 Q42 27 42 20 Z"/>
    <path d="M40 56 H80 V63 H40 Z"/>
    <path class="g-line" d="M49 29 Q54 32 60 34 Q66 32 71 29 M50 30 L62 55 M70 30 L58 55"/>
    <path class="g-hi" d="M84 22 L90 58 L85 60 L78 27 Z"/>
    <path class="g-shade" d="M42 42 L47 44 L36 62 L33 61 Z"/>
    <circle class="g-dot" cx="60" cy="59.5" r="2.8"/>
    <path class="g-line" d="M57 63 L54 77 M63 63 L66 77"/>
    <path class="g-stitch" d="M41 94 Q60 99 79 94"/>`),

  // ---------- أحذية ----------
  I('sneakers', 'كوتشي', 'shoes', 'كوتشي حذاء رياضي سنيكرز', `
    <path d="M14 72 Q12 57 27 51 Q42 45 54 38 L62 32 Q68 27 75 30 L86 31 Q96 35 101 44 Q105 52 105 62 L105 72 Z"/>
    <path class="g-sole" d="M10 72 H105 Q112 72 112 79 Q112 88 103 88 H21 Q9 88 9 80 Q9 73 14 72 Z"/>
    <path class="g-shade" d="M24 88 V83 H29 V88 Z M40 88 V83 H45 V88 Z M56 88 V83 H61 V88 Z M72 88 V83 H77 V88 Z M88 88 V83 H93 V88 Z"/>
    <path class="g-hi" d="M20 61 Q27 54 39 50 L43 56 Q30 59 24 66 Z"/>
    <path class="g-shade" d="M87 34 Q96 40 99 50 L101 72 L94 72 Q92 50 84 37 Z"/>
    <path class="g-stitch" d="M16 77 H106"/>
    <rect class="g-ink" x="86" y="20" width="5" height="12" rx="2" transform="rotate(8 88 26)"/>
    <path class="g-lace" d="M53 42 L65 47 M59 36 L71 41 M65 31 L76 36"/>
    <circle class="g-dot" cx="56" cy="38" r="2"/><circle class="g-dot" cx="62" cy="33" r="2"/><circle class="g-dot" cx="67" cy="29" r="2"/>
    <path class="g-line" d="M14 72 Q21 63 33 59"/>`),
  I('running_shoes', 'كوتشي جري', 'shoes', 'كوتشي جري رياضي خفيف', `
    <path d="M13 66 Q14 52 30 47 Q48 42 60 32 L68 26 Q74 22 80 28 Q92 39 102 49 Q109 56 109 66 Z"/>
    <path class="g-sole" d="M11 66 H108 Q112 66 112 72 Q112 80 105 81 Q60 88 17 81 Q9 80 9 73 Q9 67 13 66 Z"/>
    <path class="g-ink" d="M58 73 H99 L97 77 H60 Z"/>
    <path class="g-hi" d="M20 57 Q30 51 44 48 L47 53 Q33 56 26 62 Z"/>
    <path class="g-shade" d="M90 37 Q98 45 100 56 L101 66 L95 66 Q93 48 86 39 Z"/>
    <path class="g-lace" d="M56 38 L68 46 M64 32 L76 40"/>
    <circle class="g-dot" cx="58" cy="37" r="2"/><circle class="g-dot" cx="66" cy="31" r="2"/>
    <path class="g-stitch" d="M18 69 Q60 75 104 69"/>
    <path class="g-line" d="M13 66 Q22 57 36 53 M74 26 Q80 30 85 35"/>`),
  I('classic_shoes', 'حذاء كلاسيك', 'shoes', 'حذاء جلد كلاسيك رسمي', `
    <path d="M14 68 L15 56 Q16 49 25 48 L37 48 Q48 48 57 41 L64 36 Q69 32 75 36 Q87 43 96 51 Q105 58 108 64 L109 68 Z"/>
    <path class="g-sole" d="M12 68 H109 Q112 68 112 72 L112 80 Q112 88 104 88 L84 88 Q80 88 79 83 L79 79 L42 79 Q35 79 34 82 Q32 85 26 85 L19 85 Q12 85 12 78 Z"/>
    <path class="g-hi" d="M20 60 Q26 54 34 52 L37 56 Q29 58 24 64 Z"/>
    <path class="g-shade" d="M99 54 Q105 60 107 66 L102 67 Q100 58 95 54 Z"/>
    <path class="g-stitch" d="M33 53 Q41 62 39 68"/>
    <path class="g-stitch" d="M18 73 H106"/>
    <path class="g-lace" d="M58 41 L68 46 M65 36 L75 41"/>
    <circle class="g-dot" cx="60" cy="40" r="1.8"/><circle class="g-dot" cx="67" cy="35" r="1.8"/>
    <path class="g-line" d="M64 38 Q70 34 76 38 M79 80 V87"/>`),
  I('boots', 'بوت', 'shoes', 'بوت حذاء طويل شتوي', `
    <path d="M56 11 H86 Q89 11 88 15 L87 63 Q87 73 84 81 H18 Q11 81 13 74 Q16 66 28 62 Q40 58 51 54 Q55 50 55 42 L55 15 Q55 11 56 11 Z"/>
    <path class="g-sole" d="M11 81 H84 Q90 81 90 86 L90 93 Q90 97 84 97 L22 97 Q13 97 13 91 L13 88 Q11 85 11 81 Z"/>
    <path class="g-shade" d="M25 97 V91 H30 V97 Z M41 97 V91 H46 V97 Z M57 97 V91 H62 V97 Z M73 97 V91 H78 V97 Z"/>
    <path class="g-hi" d="M60 19 L66 21 L67 39 Q62 43 57 45 L58 40 Z"/>
    <path class="g-shade" d="M82 15 L88 18 L87 61 Q86 66 82 69 L79 64 Q81 40 80 18 Z"/>
    <path class="g-lace" d="M58 22 L67 25 M57 30 L66 33 M57 39 L65 41"/>
    <circle class="g-dot" cx="58" cy="22" r="1.6"/><circle class="g-dot" cx="57" cy="30" r="1.6"/><circle class="g-dot" cx="57" cy="39" r="1.6"/>
    <rect class="g-ink" x="85" y="6" width="6" height="9" rx="2"/>
    <path class="g-line" d="M56 17 Q71 21 88 17"/>
    <path class="g-stitch" d="M17 85 H86"/>`),
  I('sandals', 'صندل', 'shoes', 'صندل صيفي', `
    <path class="g-sole" d="M14 77 Q60 72 108 77 Q112 78 111 83 Q110 89 103 89 Q58 93 19 87 Q12 84 14 77 Z"/>
    <path d="M33 77 Q38 53 56 48 L62 57 Q48 62 44 77 Z"/>
    <path d="M63 76 Q70 54 88 50 L92 59 Q80 62 74 77 Z"/>
    <rect class="g-ink" x="83" y="47" width="10" height="6" rx="1.5" transform="rotate(-14 88 50)"/>
    <path class="g-hi" d="M40 64 Q46 56 56 53 L58 57 Q49 60 45 67 Z"/>
    <path class="g-shade" d="M70 73 Q72 62 78 58 L81 61 Q76 66 74 74 Z"/>
    <path class="g-stitch" d="M19 82 Q60 87 107 81"/>`),
  I('slippers', 'شبشب', 'shoes', 'شبشب بيت سليبر', `
    <path class="g-sole" d="M13 75 Q60 68 108 73 Q112 74 111 82 Q110 88 103 88 Q59 93 17 87 Q10 82 13 75 Z"/>
    <path d="M26 77 Q27 50 55 44 Q84 41 97 65 L86 69 Q79 56 58 56 Q41 57 39 78 Z"/>
    <path class="g-hi" d="M45 60 Q55 52 68 51 L70 55 Q57 56 49 64 Z"/>
    <path class="g-shade" d="M85 49 Q93 54 96 62 L90 65 Q87 56 81 52 Z"/>
    <path class="g-stitch" d="M34 68 Q57 58 89 64"/>
    <path class="g-stitch" d="M18 82 Q60 89 106 81"/>`),

  // ---------- داخلي ----------
  I('undershirt', 'فانلة داخلية', 'inner', 'فانلة داخلية قطن', `
    <path d="M46 14 L52 14 Q53 25 60 27 Q67 25 68 14 L74 14 Q80 30 79 45 L78 97 L42 97 L41 45 Q40 30 46 14 Z"/>
    <path d="M52 15 Q53 26 60 29 Q67 26 68 15 L66 19 Q60 31 54 19 Z"/>
    <path d="M42 89 L78 89 L78 97 L42 97 Z"/>
    <path class="g-hi" d="M73 48 L76.5 48 L75.5 88 L72 88 Z"/>
    <path class="g-shade" d="M42.5 50 L45.5 54 L44 84 L41.5 84 Z"/>
    <path class="g-stitch" d="M45 92.5 H75"/>`),
  I('boxer', 'بوكسر', 'inner', 'بوكسر داخلي', `
    <path d="M35 16 H85 L88 66 Q88 78 80 82 L64 82 L60 50 L56 82 L40 82 Q32 78 32 66 Z"/>
    <path d="M35 16 H85 L85 27 H35 Z"/>
    <path class="g-line" d="M58 27 Q55 36 57 45"/>
    <path class="g-line" d="M54 78 Q46 80 39 78 M66 78 Q74 80 81 78"/>
    <path class="g-hi" d="M81 32 L85 40 L83 74 L79 74 Z"/>
    <path class="g-shade" d="M35 38 L38 44 L36.5 74 L34 73 Z"/>
    <path class="g-stitch" d="M41 21.5 V25.5 M48 21.5 V25.5 M60 21.5 V25.5 M72 21.5 V25.5 M79 21.5 V25.5"/>`),
  I('brief', 'سليب', 'inner', 'سليب داخلي', `
    <path d="M35 22 H85 L84 48 Q83 67 71 80 Q65 85 60 85 Q55 85 49 80 Q37 67 36 48 Z"/>
    <path d="M35 22 H85 L85 30 H35 Z"/>
    <path class="g-line" d="M38 50 Q45 65 56 74 M82 50 Q75 65 64 74"/>
    <path class="g-line" d="M60 48 V68"/>
    <path class="g-hi" d="M77 31 L80 31 L79.5 48 Q78 63 71 73 L67 70 Q74 61 76 48 Z"/>
    <path class="g-shade" d="M38 33 L41 33 L43 48 Q44.5 62 50 70 L47 73 Q39 63 38 48 Z"/>
    <path class="g-stitch" d="M49 26 H71"/>`),
  I('socks', 'شراب', 'inner', 'شراب جوارب قصير طويل', `
    <path d="M68 12 H88 L88 44 Q88 52 96 57 L103 61 Q109 66 104 72 Q99 77 90 74 L74 67 Q67 64 67 55 Z"/>
    <path d="M37 18 H57 L57 58 Q57 66 65 71 L76 77 Q84 82 80 90 Q76 97 65 94 L45 86 Q36 83 36 71 Z"/>
    <path d="M68 12 H88 L88 20 H68 Z"/>
    <path d="M37 18 H57 L57 27 H37 Z"/>
    <path class="g-line" d="M74 12 V20 M81 12 V20 M86 12 V20 M42 18 V27 M48 18 V27 M54 18 V27"/>
    <path class="g-line" d="M58 58 Q50 62 46 71 M88 44 Q80 48 76 56"/>
    <path class="g-hi" d="M39 30 L43 30 L43 60 L40 63 Z"/>
    <path class="g-shade" d="M70 24 L73 24 L73 54 L70 53 Z"/>
    <path class="g-stitch" d="M62 88 Q70 92 77 89 M80 70 Q86 74 92 71"/>`),
  I('inner_set', 'طقم داخلي', 'inner', 'طقم داخلي فانلة وبوكسر', `
    <path d="M46 13 H74 L84 24 L77 35 L71 31 L71 52 H49 L49 31 L43 35 L36 24 Z"/>
    <path d="M52 13 Q60 23 68 13 L66 17 Q60 26 54 17 Z"/>
    <path d="M49 46 H71 V52 H49 Z"/>
    <path d="M42 62 H78 L81 80 Q81 90 74 92 L63 92 L60 76 L57 92 L46 92 Q39 90 39 80 Z"/>
    <path d="M42 62 H78 V69 H42 Z"/>
    <path class="g-line" d="M49 31 L45 33 M71 31 L75 33 M59 69 V76"/>
    <path class="g-hi" d="M77 17 L82 24 L78 29 L75 23 Z"/>
    <path class="g-shade" d="M42 71 L44.5 74 L42.5 88 L40 88 Z"/>
    <path class="g-stitch" d="M46 65.5 H52 M58 65.5 H64 M70 65.5 H74"/>`),
  I('thermal_set', 'طقم حراري', 'inner', 'طقم حراري شتوي داخلي تريكو حراري', `
    <path d="M46 11 H74 L85 19 L91 44 L82 47 L76 34 L76 52 H44 L44 34 L38 47 L29 44 L35 19 Z"/>
    <path d="M53 11 Q60 20 67 11 L65 15 Q60 23 55 15 Z"/>
    <path d="M44 56 H76 L80 100 H66 L60 74 L54 100 H40 Z"/>
    <path d="M44 56 H76 V63 H44 Z"/>
    <path class="g-line" d="M47 26 H73 M47 33 H73 M47 40 H73"/>
    <path class="g-line" d="M46 72 H56 M65 73 H75 M44 84 H55 M66 86 H76"/>
    <path class="g-hi" d="M77 21 L82 25 L87 40 L83 42 Z"/>
    <path class="g-shade" d="M45 24 L48 28 L46 46 L44 46 Z"/>
    <path class="g-stitch" d="M46 49 H74 M42 97 H52 M68 97 H78"/>`),

  // ---------- إكسسوارات ----------
  I('cap', 'كاب', 'accessory', 'كاب قبعة', `
    <path d="M36 60 Q34 30 62 28 Q92 30 92 60 Z"/>
    <path d="M36 60 Q22 60 13 63 Q10 66 14 69 L37 71 Q45 72 94 70 L92 60 Z"/>
    <path class="g-hi" d="M80 35 Q87 45 87 59 L83 59 Q83 46 77 37 Z"/>
    <path class="g-shade" d="M38 60 Q37 44 43 33 L47 35 Q41 46 42 60 Z"/>
    <path class="g-line" d="M62 29 Q61 44 62 60 M47 33 Q41 45 41 60 M78 33 Q83 45 83 60"/>
    <circle class="g-dot" cx="62" cy="28" r="2.6"/>
    <path class="g-stitch" d="M14 66 Q50 72 92 66"/>`),
  I('beanie', 'آيس كاب', 'accessory', 'طاقية ايس كاب صوف شتوي', `
    <circle cx="60" cy="14" r="7.5"/>
    <path d="M30 60 Q28 26 60 22 Q92 26 90 60 Z"/>
    <path d="M28 60 H92 Q96 60 96 66 V74 Q96 80 90 80 H30 Q24 80 24 74 V66 Q24 60 28 60 Z"/>
    <path class="g-hi" d="M78 31 Q86 38 86 58 L80 58 Q80 43 73 34 Z"/>
    <path class="g-shade" d="M35 58 Q34 46 38 34 L42 36 Q38 46 39 58 Z"/>
    <path class="g-line" d="M38 62 V78 M48 62 V78 M60 62 V78 M72 62 V78 M82 62 V78"/>
    <path class="g-stitch" d="M44 36 Q60 28 76 36"/>`),
  I('scarf', 'شال / كوفية', 'accessory', 'شال كوفية رقبة شتوي', `
    <path d="M40 24 Q60 13 80 24 Q84 32 82 40 Q60 30 38 40 Q36 32 40 24 Z"/>
    <path d="M50 38 L39 82 L55 87 L61 44 Z"/>
    <path d="M70 38 L75 74 L89 68 L77 42 Z"/>
    <path class="g-hi" d="M76 46 L81 65 L85 63 L79 43 Z"/>
    <path class="g-shade" d="M47.5 47 L41.5 73 L45 72 L50.5 47 Z"/>
    <path class="g-line" d="M43 31 Q60 22 77 31"/>
    <path class="g-line" d="M41 84 V93 M46 86 V95 M51 88 V96 M79 72 V80 M83 70 V78 M87 69 V77"/>
    <path class="g-stitch" d="M42 37 Q60 28 78 37"/>`),
  I('gloves', 'جوانتي', 'accessory', 'جوانتي قفازات شتوي', `
    <path d="M42 84 L42 45 Q42 39 46.5 39 Q51 39 51 45 L51.5 48 Q52 33 56.5 33 Q61 33 61 39 L61.5 48 Q62 29 66.5 29 Q71 29 71 35 L71.5 48 Q72 33 76.5 33 Q81 33 81 39 L82 56 Q87 50 91 55 Q95 60 90 66 L84 72 L82 84 Z"/>
    <path d="M38 84 H80 Q84 84 84 88 V94 Q84 98 80 98 H40 Q36 98 36 94 V88 Q36 84 38 84 Z"/>
    <path class="g-hi" d="M85 55 Q89 58 87 63 L83 65 L82 57 Z"/>
    <path class="g-shade" d="M42 50 L42 72 L45 74 L45 52 Z"/>
    <path class="g-line" d="M44 88 V96 M52 88 V96 M60 88 V96 M68 88 V96 M76 88 V96"/>
    <path class="g-stitch" d="M40 86 H80"/>`),
  I('belt', 'حزام', 'accessory', 'حزام جلد', `
    <path d="M26 46 H92 V66 H26 Z"/>
    <path d="M96 45 Q107 45 107 56 Q107 67 96 67 Q85 67 85 56 Q85 45 96 45 Z"/>
    <path d="M17 42 H29 Q33 42 33 46 V66 Q33 70 29 70 H17 Q13 70 13 66 V46 Q13 42 17 42 Z M19 48 V64 H27 V48 Z"/>
    <path class="g-hi" d="M60 48 H84 V51 H60 Z"/>
    <path class="g-shade" d="M36 61.5 H56 V64 H36 Z"/>
    <path class="g-line" d="M16 56 H27"/>
    <path class="g-line" d="M88 48 Q104 48 104 56 Q104 66 93 66 Q89 66 89 61 Q89 56 95 56"/>
    <circle class="g-dot" cx="42" cy="56" r="2.2"/><circle class="g-dot" cx="52" cy="56" r="2.2"/>
    <path class="g-stitch" d="M62 52 H80 M62 60 H80"/>`),
  I('tie', 'كرافتة', 'accessory', 'كرافتة ربطة عنق', `
    <path d="M52 30 H68 L74 66 L60 96 L46 66 Z"/>
    <path d="M46 12 H74 L68 30 H52 Z"/>
    <path class="g-hi" d="M53 34 L56.5 34 L51 66 L47.5 66 Z"/>
    <path class="g-shade" d="M66 34 L68.5 34 L73 66 L70.5 66 Z"/>
    <path class="g-line" d="M52 30 H68"/>
    <path class="g-line" d="M49 14 L55 29 M71 14 L65 29"/>`),
  I('watch', 'ساعة', 'accessory', 'ساعة يد', `
    <path d="M53 13 Q53 11 55 11 H65 Q67 11 67 13 L71 46 H49 Z"/>
    <path d="M49 64 H71 L67 92 Q67 94 65 94 H55 Q53 94 53 92 Z"/>
    <path class="g-shade" d="M67.5 14 L70.5 14 L71.5 19 L68.5 19 Z M68.5 68 L71 66.5 L67.8 91 L65 93 Z"/>
    <circle cx="60" cy="55" r="16"/>
    <path class="g-hi" d="M47.5 50 Q48.5 44.5 54 42.5 L55 46 Q50.5 47.5 49.5 51.5 Z"/>
    <path class="g-line" d="M60 55 V45 M60 55 L67 59.5"/>
    <circle class="g-dot" cx="60" cy="55" r="2.2"/>
    <rect class="g-ink" x="77" y="51" width="6.5" height="8" rx="1.5"/>
    <rect class="g-line" x="53.5" y="17" width="13" height="10" rx="2"/>`),
  I('glasses', 'نظارة', 'accessory', 'نظارة نظر', `
    <path d="M22 38 H48 Q54 38 54 44 V60 Q54 70 44 70 H26 Q16 70 16 60 V44 Q16 38 22 38 Z"/>
    <path d="M98 38 H72 Q66 38 66 44 V60 Q66 70 76 70 H94 Q104 70 104 60 V44 Q104 38 98 38 Z"/>
    <path d="M54 41 Q60 35 66 41 V46 Q60 41 54 46 Z"/>
    <path d="M16 41 L9 35 V40 L16 48 Z"/>
    <path d="M104 41 L111 35 V40 L104 48 Z"/>
    <path class="g-hi" d="M25 43 H45 Q49 43 49 47 V59 Q49 65 43 65 H27 Q21 65 21 59 V47 Q21 43 25 43 Z"/>
    <path class="g-hi" d="M95 43 H75 Q71 43 71 47 V59 Q71 65 77 65 H93 Q99 65 99 59 V47 Q99 43 95 43 Z"/>`),
  I('sunglasses', 'نظارة شمس', 'accessory', 'نظارة شمسية', `
    <path d="M22 38 H48 Q54 38 54 44 V60 Q54 70 44 70 H26 Q16 70 16 60 V44 Q16 38 22 38 Z"/>
    <path d="M98 38 H72 Q66 38 66 44 V60 Q66 70 76 70 H94 Q104 70 104 60 V44 Q104 38 98 38 Z"/>
    <path d="M54 41 Q60 35 66 41 V46 Q60 41 54 46 Z"/>
    <path d="M16 41 L9 35 V40 L16 48 Z"/>
    <path d="M104 41 L111 35 V40 L104 48 Z"/>
    <path class="g-ink" d="M25 43 H45 Q49 43 49 47 V59 Q49 65 43 65 H27 Q21 65 21 59 V47 Q21 43 25 43 Z"/>
    <path class="g-ink" d="M95 43 H75 Q71 43 71 47 V59 Q71 65 77 65 H93 Q99 65 99 59 V47 Q99 43 95 43 Z"/>
    <path class="g-hi" d="M26 63 L38 45 L42.5 45 L31 63 Z"/>`),
  I('backpack', 'شنطة ظهر', 'accessory', 'شنطة ظهر مدرسة سفر', `
    <path d="M36 34 Q36 18 60 18 Q84 18 84 34 L86 88 Q86 100 74 100 H46 Q34 100 34 88 Z"/>
    <path class="g-line" d="M52 19 Q52 9 60 9 Q68 9 68 19"/>
    <path class="g-line" d="M36 44 Q60 50 84 44"/>
    <rect class="g-ink" x="77" y="44" width="4.5" height="9" rx="1.5" transform="rotate(14 79 48)"/>
    <path class="g-line" d="M44 64 H76 Q82 64 82 70 V88 Q82 95 75 95 H45 Q38 95 38 88 V70 Q38 64 44 64 Z"/>
    <path class="g-hi" d="M41 46 L45 46 L44 90 L40 86 Z"/>
    <path class="g-shade" d="M79 50 L82.5 52 L83.5 86 L80 88 Z"/>
    <path class="g-stitch" d="M41 30 Q48 24 55 23 M79 30 Q72 24 65 23"/>`),
  I('handbag', 'شنطة يد', 'accessory', 'شنطة يد حريمي', `
    <path class="g-line" d="M46 43 Q46 16 60 16 Q74 16 74 43"/>
    <path d="M30 44 H90 L95 90 Q95 99 86 99 H34 Q25 99 25 90 Z"/>
    <path d="M29 43 H91 L91 57 Q60 64 29 57 Z"/>
    <path class="g-hi" d="M34 62 L38 62 L37.5 92 L33.5 90 Z"/>
    <path class="g-shade" d="M86 65 L89 67 L92 92 L89 92 Z"/>
    <circle class="g-dot" cx="60" cy="60" r="3"/>
    <path class="g-stitch" d="M32 66 Q60 72 88 66"/>`),
  I('wallet', 'محفظة', 'accessory', 'محفظة فلوس', `
    <path d="M70 24 H96 Q100 24 100 28 V34 H70 Z"/>
    <path d="M22 34 H98 Q104 34 104 40 V80 Q104 87 97 87 H23 Q16 87 16 80 V40 Q16 34 22 34 Z"/>
    <path class="g-line" d="M40 34 V58 Q40 65 47 65 H73 Q80 65 80 58 V34"/>
    <path class="g-hi" d="M20 40 L24 40 L24.5 62 L20 68 Z"/>
    <path class="g-shade" d="M99 44 L102 46 L102 78 L99 80 Z"/>
    <path class="g-stitch" d="M20 81 H100"/>`),
  I('perfume', 'عطر', 'accessory', 'عطر برفان', `
    <path d="M41 43 Q37 43 37 47 V89 Q37 96 44 96 H76 Q83 96 83 89 V47 Q83 43 79 43 Z"/>
    <rect x="53" y="31" width="14" height="13" rx="1.5"/>
    <rect x="51" y="8" width="18" height="23" rx="2.5"/>
    <rect class="g-ink" x="67" y="34" width="7" height="4.5" rx="1"/>
    <path class="g-hi" d="M39 50 L42.5 47.5 L42.5 89 L39 91 Z"/>
    <path class="g-shade" d="M80.5 50 L83 52 L83 88 L80 90 Z"/>
    <rect class="g-line" x="44" y="60" width="32" height="22" rx="2"/>
    <path class="g-line" d="M51 71 H64"/>`),

  // ---------- إضافات v15: أنواع مصرية/نسائية كانت ناقصة ----------
  I('tarha', 'طرحة', 'accessory', 'طرحة حجاب ايشارب نسائي', `
    <path fill-rule="evenodd" d="M60 9 Q79 9 81 26 Q83 38 83 50 Q91 54 95 61 Q96.5 66.5 92 70 Q76 76 60 76 Q44 76 28 70 Q23.5 66.5 25 61 Q29 54 37 50 Q37 38 39 26 Q41 9 60 9 Z M51 33 Q51 27.5 57 27.5 Q69 27.5 69 35 Q69 51 65 57 Q62 60.5 57.5 60 Q51.5 56 51 47 Z"/>
    <path class="g-hi" d="M27 57 Q24.5 62 24.5 66.5 L27.5 69 Q27.5 63.5 29.5 58.5 Z"/>
    <path class="g-shade" d="M94 62 Q95.5 66 92 70 L90 67.5 Q92.5 64 91.5 61 Z"/>
    <path class="g-line" d="M35 52 Q29 58 29 65 M85 52 Q91 58 91 65"/>
    <path class="g-line" d="M54 64 Q60 67 67 65"/>`),
  I('jumpsuit', 'جمبسوت', 'one', 'جمبسوت اوفرول قطعة واحدة', `
    <path d="M45 13 Q60 19 75 13 L83 18 L90 40 L79 44 L74 30 L71 54 L69 100 H62 L60 74 L58 100 H51 L49 54 L46 30 L41 44 L30 40 L37 18 Z"/>
    <path d="M48 15 Q60 21 72 15 L72 18 Q60 24 48 18 Z"/>
    <path class="g-line" d="M52 19 L60 32 L68 19"/>
    <path class="g-line" d="M49 54 Q60 57 71 54"/>
    <path class="g-hi" d="M67 56 L70.5 56 L68.5 97 L65 97 Z"/>
    <path class="g-shade" d="M56 57 L59 57 L58.5 96 L55.5 96 Z"/>
    <circle class="g-dot" cx="60" cy="38" r="2"/><circle class="g-dot" cx="60" cy="47" r="2"/>
    <path class="g-stitch" d="M51 51 Q60 54 69 51"/>`),
  I('sports_bra', 'حمالة رياضية', 'inner', 'حمالة صدر رياضية براليت', `
    <path d="M53 16 Q56 25 60 29.5 Q64 25 67 16 L72.5 17 Q71 30 75.5 52 L76.5 63 Q60 68.5 43.5 63 L44.5 52 Q49 30 47.5 17 Z"/><path d="M44 58 Q60 62.5 76 58 L76.5 63 Q60 68.5 43.5 63 Z"/><path class="g-hi" d="M73 22 Q74 40 76.5 52 L74.5 62 L72 62 L73.5 51 Q71.5 38 71 24 Z"/><path class="g-shade" d="M46.5 22 Q44.5 38 45.5 51 L44 62 L42.5 62 L43.5 50 Q42.5 36 44 24 Z"/><path class="g-stitch" d="M46 59.5 Q60 63.8 74 59.5"/>`),
  I('bucket_hat', 'كاب دلو', 'accessory', 'كاب دلو بكت هات قبعة صيف', `
    <path d="M42 12 H78 L82 48 Q60 56 38 48 Z"/>
    <path d="M38 48 Q60 56 82 48 Q104 51 102 59 Q60 74 18 59 Q16 51 38 48 Z"/>
    <path class="g-hi" d="M77 13 L82 48 L76 48 L72 13 Z"/>
    <path class="g-shade" d="M43 13 L38.8 46.5 L43.8 47 L47.5 13 Z"/>
    <path class="g-line" d="M41 27 H79"/>
    <circle class="g-dot" cx="51" cy="29" r="1.7"/><circle class="g-dot" cx="69" cy="29" r="1.7"/>
    <path class="g-stitch" d="M22 58 Q60 71 98 58"/>`),
  I('apron', 'مريلة', 'accessory', 'مريلة مطبخ رسم مريول', `
    <path d="M52 20 Q60 16 68 20 L74 52 H46 Z"/>
    <path d="M46 52 H74 L86 94 Q60 99 34 94 Z"/>
    <path class="g-hi" d="M72 55 L81.5 90 L75.5 91.5 L67 55 Z"/>
    <path class="g-shade" d="M45.5 55 L37.5 92 L42 91 L50 55 Z"/>
    <path class="g-line" d="M52 20 Q52 9 60 9 Q68 9 68 20"/>
    <path class="g-line" d="M46 54 L35 57 M74 54 L85 57"/>
    <rect class="g-line" x="49" y="66" width="24" height="15" rx="3"/>
    <path class="g-stitch" d="M37 91 Q60 96 83 91"/>
    <circle class="g-dot" cx="52" cy="20" r="2"/><circle class="g-dot" cx="68" cy="20" r="2"/>`),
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
  jacket: 'jacket', home_jacket: 'jacket', sport_jacket: 'jacket', jacket_open: 'jacket_open', open_jacket: 'jacket_open',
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
  cap: 'cap', bucket_hat: 'bucket_hat', beanie: 'beanie', scarf: 'scarf', tarha: 'tarha',
  gloves: 'gloves', belt: 'belt',
  tie: 'tie', watch: 'watch', glasses: 'glasses', sunglasses: 'sunglasses',
  backpack: 'backpack', handbag: 'handbag', wallet: 'wallet', perfume: 'perfume',
  jumpsuit: 'jumpsuit', sports_bra: 'sports_bra', apron: 'apron',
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
  ['بالطو', 'coat'], ['معطف', 'coat'], ['جاكت مفتوح', 'jacket_open'], ['جاكت', 'jacket'],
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
  ['ايس كاب', 'beanie'], ['طاقيه', 'beanie'], ['كاب دلو', 'bucket_hat'], ['كاب', 'cap'],
  ['طرحه', 'tarha'], ['حجاب', 'tarha'], ['ايشارب', 'tarha'],
  ['جمبسوت', 'jumpsuit'], ['اوفرول', 'jumpsuit'],
  ['حماله رياضيه', 'sports_bra'], ['حماله', 'sports_bra'], ['براليت', 'sports_bra'],
  ['مريله', 'apron'], ['مريول', 'apron'],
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
