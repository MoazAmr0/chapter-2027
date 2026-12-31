/**
 * =========================================================================
 *  ملف إعدادات التصميم والمظهر — src/config/theme.ts
 *  يتحكم في الألوان، الخطوط، أحجام النصوص، التأثيرات الشتوية
 *  (تساقط الثلوج + الجزيئات الذهبية)، ولمعة زر بداية الرحلة.
 * =========================================================================
 */

export const THEME_CONFIG = {
  // === لوحة الألوان الملكية الاحتفالية ===
  colors: {
    // الخلفية الداكنة الأساسية (أوبسيديان)
    obsidian: '#0B0B0D',
    // لون الأسطح الثانوية واللوحات (فحمي فاخر)
    charcoal: '#171719',
    // اللون الذهبي الشامبين الأساسي للحدود والزخارف والأزرار
    champagneGold: '#C6A66B',
    // درجة شامبين مضيئة لحالات التحويم والعناوين البارزة
    champagneLight: '#DFC79A',
    // لون النصوص الأساسية (عاجي دافئ)
    warmIvory: '#F1E9DA',
    // لون برونزي عتيق للتفاصيل الثانوية
    antiqueBronze: '#806747',
    // لون خشب الجوز الداكن للكتاب والأبواب
    darkWalnut: '#30231B',
    // خلفية مشغل الموسيقى الداكنة الشفافة
    playerSurface: 'rgba(11, 11, 13, 0.78)',
    // حدود مشغل الموسيقى والأزرار
    borderGold: 'rgba(198, 166, 107, 0.52)',
  },

  // === إعدادات الخطوط العربية ===
  typography: {
    displayFont: '"Amiri", Georgia, serif',
    bodyFont: '"Tajawal", system-ui, sans-serif',
    sizes: {
      heroTitle: 'clamp(1.75rem, 4.6vw, 3.15rem)',
      sectionTitle: 'clamp(1.5rem, 3.6vw, 2.6rem)',
      finalYear: 'clamp(3.2rem, 8vw, 5rem)',
      bodyText: 'clamp(1rem, 2.1vw, 1.25rem)',
      buttonText: 'clamp(0.85rem, 1.5vw, 0.95rem)',
      captionText: '0.75rem',
    },
  },

  // === إعدادات التأثيرات الشتوية والذهبية (HTML5 Canvas خفيف) ===
  atmosphere: {
    // تفعيل تساقط الثلوج الخفيف والهادئ
    snowEnabled: true,
    // عدد ندفات الثلج على الموبايل (قليل جداً حتى لا تحجب القصر)
    snowCountMobile: 18,
    // عدد ندفات الثلج على الكمبيوتر والتابلت
    snowCountDesktop: 32,
    // شفافية الثلوج (منخفضة وناعمة)
    snowMaxOpacity: 0.42,
    // تفعيل الجزيئات الذهبية الدافئة (Warm Bokeh / Golden Dust)
    goldenDustEnabled: true,
    // عدد الجزيئات الذهبية على الموبايل
    goldenDustMobile: 24,
    // عدد الجزيئات الذهبية على الكمبيوتر والتابلت
    goldenDustDesktop: 44,
    // شدة تفاعل الجزيئات مع إيقاع الموسيقى (0 = ثابت، 1 = ناعم)
    musicReactivityStrength: 0.55,
  },

  // === إعدادات لمعة زر «ابدئي الرحلة» ===
  buttonShimmer: {
    // تفعيل اللمعة الذهبية الهادئة على إطار الزر
    enabled: true,
    // المدة الزمنية بين كل لمعة وأخرى (بالثواني)
    intervalSec: 5.5,
  },

  // === المسافات والشفافية والحدود ===
  spacing: {
    safeHorizontal: '1rem',
    cardPaddingMobile: '1.5rem',
    cardPaddingDesktop: '2.25rem',
  },

  opacity: {
    scrimBase: 0.34,
    panelBackdropBlur: '10px',
    buttonBackground: 0.74,
  },

  borders: {
    buttonRadius: '9999px',
    cardRadius: '1rem',
    hairlineWidth: '1px',
  },

  lighting: {
    warmGlowStrength: 0.24,
    candleBreatheOpacity: 0.85,
  },

  playerTheme: {
    background: 'rgba(11, 11, 13, 0.78)',
    border: 'rgba(198, 166, 107, 0.5)',
    progressTrack: 'rgba(241, 233, 218, 0.2)',
    progressFill: 'linear-gradient(90deg, #806747, #C6A66B, #F1E9DA)',
  },

  layout: {
    minTouchTargetPx: 44,
    mobileBreakpointPx: 768,
    tabletBreakpointPx: 1024,
  },
};

export const {
  colors,
  typography,
  atmosphere,
  buttonShimmer,
  spacing,
  opacity,
  borders,
  lighting,
  playerTheme,
  layout,
} = THEME_CONFIG;
