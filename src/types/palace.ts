export type SceneId =
  | 'invitation'
  | 'grand-hall'
  | 'past'
  | 'present'
  | 'future'
  | 'final-reveal';

export type LightingMood =
  | 'night-gold'
  | 'grand-amber'
  | 'library-warm'
  | 'moon-silver'
  | 'ballroom-gold'
  | 'sanctuary-gold';

export interface SceneMeta {
  id: SceneId;
  index: number;
  image: string;
  lightingMood: LightingMood;
}

export interface PalaceContent {
  // === بيانات عامة ===
  recipientName: string;
  senderName: string;
  relationshipDate: string;
  relationshipDateDisplay: string;

  // === الهوية الرئيسية ===
  brandTitle: string;
  brandSubtitle: string;
  yearTag: string;
  recipientLabel: string;

  // === المشهد الأول: الدعوة ===
  invitationTitle: string;
  invitationSubtitle: string;
  enterButton: string;

  // === المشهد الثاني: البهو الكبير ===
  hallHeadline: string;
  hallSubtitle: string;
  doorPast: string;
  doorPresent: string;
  doorFuture: string;
  doorHint: string;

  // === المشهد الثالث: الماضي (المكتبة الملكية) ===
  pastChapterLabel: string;
  pastTitle: string;
  pastMilestones: string[];
  pastMessage: string[];
  pastContinueButton: string;

  // === المشهد الرابع: الحاضر (الحديقة الزجاجية) ===
  presentChapterLabel: string;
  presentTitle: string;
  presentMessages: string[];
  presentContinueButton: string;

  // === المشهد الخامس: المستقبل (قاعة الاحتفال) ===
  futureChapterLabel: string;
  futureTitle: string;
  futureYears: [string, string, string];
  futureMessage: string[];
  futureContinueButton: string;

  // === المشهد السادس: النهاية (الكشف الأخير) ===
  finalChapterLabel: string;
  finalPrompt: string;
  openBookButton: string;
  finalHeadline: string;
  finalYear: string;
  finalDedication: string;
  finalGratitude: string;
  finalSinceLine: string;
  finalLetterHeading: string;
  finalLetter: string[];
  finalSignature: string;
  restartButton: string;

  // === أسماء المشاهد وأزرار التنقل ===
  sceneNames: Record<SceneId, string>;
  ui: {
    chapters: string;
    next: string;
    previous: string;
    close: string;
    loading: string;
    imageFallbackNote: string;
  };

  // === نصوص مشغل الموسيقى ===
  audioLabels: {
    playerLabel: string;
    play: string;
    pause: string;
    mute: string;
    unmute: string;
    volume: string;
    progress: string;
    fullscreen: string;
    exitFullscreen: string;
    missingFileMessage: string;
    missingFinalFileMessage: string;
    loadErrorMessage: string;
    endedNotice: string;
  };
}
