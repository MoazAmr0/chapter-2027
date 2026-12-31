import type { SceneId, SceneMeta } from '../types/palace';

/**
 * =========================================================================
 *  ملف إعدادات المشاهد والتوقيت — src/config/scenes.ts
 *  يتحكم في ترتيب المشاهد، صور القصر الاحتفالية، سرعة الانتقالات،
 *  مدة حركة الكاميرا، وتأخير ظهور النصوص بشكل مستقل تماماً عن عدد الأحرف.
 * =========================================================================
 */

// === قائمة المشاهد الستة بخلفياتها الملكية الاحتفالية المحلية ===
export const SCENE_ORDER: SceneMeta[] = [
  {
    // المشهد 1: الدعوة — واجهة القصر ليلاً مع أكاليل الصنوبر وأضواء شامبين دافئة
    id: 'invitation',
    index: 0,
    image: '/src/assets/images/palace_exterior_festive_1798686492170.jpg',
    lightingMood: 'night-gold',
  },
  {
    // المشهد 2: البهو الكبير — شجرتا عيد ميلاد ذهبيتان وأكاليل فوق الأبواب الثلاثة والشرفات
    id: 'grand-hall',
    index: 1,
    image: '/src/assets/images/grand_hall_festive_1798686493204.jpg',
    lightingMood: 'grand-amber',
  },
  {
    // المشهد 3: الماضي — المكتبة الملكية بلمسات شتوية دافئة وأضواء ناعمة حول النافذة والشموع
    id: 'past',
    index: 2,
    image: '/src/assets/images/royal_library_festive_1798686493709.jpg',
    lightingMood: 'library-warm',
  },
  {
    // المشهد 4: الحاضر — الحديقة الزجاجية تحت القمر مع شجرة شتوية متألقة وفوانيس شموع
    id: 'present',
    index: 3,
    image: '/src/assets/images/glass_conservatory_festive_1798686495421.jpg',
    lightingMood: 'moon-silver',
  },
  {
    // المشهد 5: المستقبل — قاعة الاحتفال الكبرى بشجرتين فاخرتين وأمام الساعة الملكية
    id: 'future',
    index: 4,
    image: '/src/assets/images/royal_ballroom_festive_1798686495386.jpg',
    lightingMood: 'ballroom-gold',
  },
  {
    // المشهد 6: النهاية — الدرج الرخامي بالشموع وأكاليل الإضاءة الذهبية والضوء النازل
    id: 'final-reveal',
    index: 5,
    image: '/src/assets/images/final_chamber_festive_1798686495379.jpg',
    lightingMood: 'sanctuary-gold',
  },
];

// === سرعات الانتقال بين المشاهد (بالثواني أو أجزاء الثانية) ===
export const transitionDuration = {
  // مدة تلاشى المشهد عند الانتقال من فصل إلى آخر
  sceneFadeSec: 0.75,
  // مدة ظهور صورة القصر الخلفية الجديدة
  backdropFadeSec: 1.15,
  // مدة فتح البوابة الملكية في المشهد الأول (مللي ثانية)
  gateOpenMs: 1550,
  // مدة فتح باب البهو قبل الانتقال (مللي ثانية)
  hallDoorOpenMs: 1050,
  // مدة التوهّج الذهبي قبل دخول المشهد الأخير (مللي ثانية)
  futureToFinalMs: 950,
  // مدة فتح الكتاب الملكي في المشهد النهائي (مللي ثانية)
  bookOpenMs: 1850,
};

// === توقيت ظهور النصوص (ثابت ومستقل عن طول النص) ===
export const textTiming = {
  invitationRevealDelaySec: 0.85,
  invitationTitleDelaySec: 1.1,
  invitationSubtitleDelaySec: 1.75,
  invitationButtonDelaySec: 2.05,
  milestoneBaseDelaySec: 0.45,
  milestoneStepSec: 0.28,
  titleDurationSec: 0.9,
  messageDurationSec: 0.65,
};

// === إعدادات حركة الكاميرا ===
export const cameraTiming = {
  settledDollyDurationSec: 5.0,
  pushDollyDurationSec: 1.85,
  parallaxStrengthDesktopPx: 14,
  parallaxStrengthVerticalPx: 10,
};

// === شدة التعتيم الخلفي لضمان وضوح القراءة فوق كل مشهد ===
export const lightingLevels: Record<SceneId, number> = {
  invitation: 0.3,
  'grand-hall': 0.28,
  past: 0.32,
  present: 0.3,
  future: 0.32,
  'final-reveal': 0.38,
};

// === إعدادات المؤثرات البصرية الخفيفة (Three.js) ===
export const effects = {
  particleCountMobile: 58,
  particleCountDesktop: 112,
  maxDprMobile: 1.35,
  maxDprDesktop: 1.75,
  // شدة تأثير طاقة الموسيقى الخفيف على الإضاءة وحركة الغبار (0 = متوقف، 1 = ناعم)
  musicReactivityStrength: 0.62,
};

// === تجميع إعدادات الانتقالات ===
export const transitionSettings = {
  transitionDuration,
  textTiming,
  cameraTiming,
  lightingLevels,
  effects,
};
