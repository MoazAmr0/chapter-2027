/**
 * =========================================================================
 *  الجدول الزمني للمزامنة الموسيقية — src/config/musicTimeline.ts
 *
 *  تم تحليل الملف الصوتي الفعلي المرفق: public/audio/main-theme.mp3
 *  نتائج التحليل الآلي (ffprobe / ffmpeg RMS):
 *  - المدة الحقيقية الكاملة: 40.72 ثانية (00:40)
 *  - الصيغة: MP3 ستيريو · 44.1 كيلوهرتز · 128 كيلوبت/ثانية
 *
 *  تنبيه مهم: التوقيتات أدناه مستخرجة من تحليل شدة الصوت الفعلي للملف،
 *  ويُفضّل مراجعتها يدوياً إن أردت ضبط لحظة بصرية مع كلمة محددة.
 *  يمكنك تعديل أي توقيت أو إيقاف أي نقطة عبر تغيير `enabled: false`.
 * =========================================================================
 */

export type TimelineEventType =
  | 'opening'
  | 'accent'
  | 'climax'
  | 'crescendo'
  | 'calm-interlude'
  | 'resolution';

export interface MusicCue {
  /** معرّف فريد للحدث */
  id: string;
  /** وصف عربي واضح يوضح الغرض من الحدث */
  label: string;
  /** تفعيل أو تعطيل الحدث */
  enabled: boolean;
  /** التوقيت بالثواني داخل ملف main-theme.mp3 */
  timestamp: number;
  /** نوع اللحظة الموسيقية */
  event: TimelineEventType;
  /** مدة التأثير البصري بالثواني (مستقلة عن طول النصوص) */
  durationSec: number;
  /** معامل شدة الإضاءة الدافئة (1.0 = طبيعي) */
  lightingIntensity: number;
  /** مقدار التقريب السينمائي البسيط للكاميرا (0.0 إلى 0.08) */
  cameraZoomDelta: number;
  /** معامل كثافة وحركة الجزيئات الذهبية (1.0 = طبيعي) */
  bokehMultiplier: number;
  /** توهج ذهبي ناعم عابر فوق المشهد (0.0 إلى 0.32) */
  warmBloom: number;
}

export const MUSIC_ANALYSIS_META = {
  /** مسار الملف الذي تم تحليله */
  filePath: 'public/audio/main-theme.mp3',
  /** المدة الفعلية المقاسة بالثواني */
  measuredDurationSec: 40.72,
  /** هل يحتاج الجدول مراجعة بشرية للتوافق الدقيق مع الكلمات؟ */
  needsHumanReviewForLyrics: true,
  /** وصف عام للمسار الموسيقي */
  summary:
    'بداية عاطفية هادئة (0–6ث)، تصاعد أول قوي (7ث)، ذروة عظمى (13ث) وتصاعد ثانٍ (16ث و23ث)، ثم سكون دافئ (28–34ث)، وخاتمة هادئة متزنة (35–40.7ث).',
};

export const MUSIC_TIMELINE_CUES: MusicCue[] = [
  {
    id: 'opening-intro',
    label: 'البداية — كشف القصر وإضاءة البوابة تدريجياً',
    enabled: true,
    timestamp: 0.0,
    event: 'opening',
    durationSec: 4.0,
    lightingIntensity: 1.08,
    cameraZoomDelta: 0.02,
    bokehMultiplier: 1.05,
    warmBloom: 0.08,
  },
  {
    id: 'first-accent',
    label: 'التصاعد الأول (89%) — توهج الثريا والبوابة',
    enabled: true,
    timestamp: 7.0,
    event: 'accent',
    durationSec: 2.6,
    lightingIntensity: 1.24,
    cameraZoomDelta: 0.025,
    bokehMultiplier: 1.22,
    warmBloom: 0.14,
  },
  {
    id: 'main-climax',
    label: 'الذروة الموسيقية الكبرى (100%) — أقوى إضاءة دافئة للقصر',
    enabled: true,
    timestamp: 13.0,
    event: 'climax',
    durationSec: 3.2,
    lightingIntensity: 1.38,
    cameraZoomDelta: 0.045,
    bokehMultiplier: 1.42,
    warmBloom: 0.24,
  },
  {
    id: 'secondary-accent',
    label: 'توهج ثانٍ (91%) — نبضة معمارية ناعمة',
    enabled: true,
    timestamp: 16.0,
    event: 'accent',
    durationSec: 2.4,
    lightingIntensity: 1.22,
    cameraZoomDelta: 0.02,
    bokehMultiplier: 1.2,
    warmBloom: 0.12,
  },
  {
    id: 'crescendo-wave',
    label: 'تصاعد عاطفي (95%) — ازدهار الضوء الذهبي',
    enabled: true,
    timestamp: 23.0,
    event: 'crescendo',
    durationSec: 3.0,
    lightingIntensity: 1.3,
    cameraZoomDelta: 0.03,
    bokehMultiplier: 1.32,
    warmBloom: 0.18,
  },
  {
    id: 'quiet-interlude',
    label: 'الوقفة الهادئة (8–15%) — سكون دافئ وتباطؤ لطيف',
    enabled: true,
    timestamp: 28.0,
    event: 'calm-interlude',
    durationSec: 5.5,
    lightingIntensity: 0.9,
    cameraZoomDelta: 0,
    bokehMultiplier: 0.78,
    warmBloom: 0,
  },
  {
    id: 'closing-resolution',
    label: 'العودة والخاتمة (37–50%) — استقرار ذهبي دافئ حتى النهاية',
    enabled: true,
    timestamp: 35.0,
    event: 'resolution',
    durationSec: 5.2,
    lightingIntensity: 1.14,
    cameraZoomDelta: 0.015,
    bokehMultiplier: 1.08,
    warmBloom: 0.1,
  },
];
