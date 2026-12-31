/**
 * =========================================================================
 *  إعدادات الموسيقى ودورة حياتها — src/config/audio.ts
 *  - الموسيقى الأساسية: public/audio/main-theme.mp3 (تعمل مع loop عبر المشاهد 1–5)
 *  - موسيقى الفصل الأخير: public/audio/final-theme.mp3 (تعمل مع loop عند فتح الفصل الأخير)
 *  - لا توجد تسجيلات صوتية شخصية أو ميكروفون.
 *  - لا تعمل الموسيقى عند تحميل الصفحة؛ تبدأ الأساسية فقط عند الضغط على «ابدئي الرحلة».
 * =========================================================================
 */

export const musicSource = './audio/main-theme.mp3';
export const finalMusicSource = './audio/final-theme.mp3';

export const AUDIO_CONFIG = {
  // مسار الموسيقى الأساسية (المشاهد 1–5)
  musicSource,
  // مسار موسيقى الفصل الأخير (المشهد 6 عند فتح الكتاب)
  finalMusicSource,
  // مستوى الصوت الافتراضي النهائي بعد انتهاء التلاشي الصاعد (0.0 إلى 1.0)
  defaultVolume: 0.85,
  // مستوى البداية المنخفض عند بدء التشغيل
  fadeInStartVolume: 0.04,
  // مدة ارتفاع الصوت التدريجي (Fade-in) بالمللي ثانية
  fadeInMs: 2200,
  // مدة خفض صوت الموسيقى السابقة عند الانتقال (Fade-out) بالمللي ثانية
  fadeOutMs: 950,
  // هل تبدأ التجربة مكتومة الصوت؟
  muteDefault: false,
  // التكرار التلقائي لكل من الموسيقى الأساسية وموسيقى الفصل الأخير
  loop: true,
  // إعدادات دورة حياة الصفحة
  lifecycle: {
    // إيقاف الموسيقى مؤقتاً فوراً عند إخفاء التبويب أو الخروج من التطبيق
    pauseOnHide: true,
    // عدم استئناف الموسيقى تلقائياً عند العودة (تستأنفها المستخدمة يدوياً)
    autoResumeOnShow: false,
  },
  // إعدادات واجهة مشغل الموسيقى
  playerSettings: {
    showProgressBar: true,
    showVolumeWhenSupported: true,
    showFullscreenWhenSupported: true,
  },
};
