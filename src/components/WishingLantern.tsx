import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Camera, RotateCcw, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { DeepSpaceCanvas, type DeepSpaceCanvasHandle } from './DeepSpaceCanvas';
import { OrnamentDivider, PalaceButton } from './LuxuryPrimitives';
import { getHijriDateFor15June2025 } from '../utils/skyMap2025';

interface WishingLanternProps {
  onRestart: () => void;
}

interface EmberPoint {
  id: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  duration: number;
}

const COUPLE_TITLE = 'Hodoa & Moaz';
const DATE_RANGE = '15/6/2025 — 1/1/2027';
const QUOTE_LINE = '«كل أمنية معاكي.. هتوصل بإذن الله»';
const HIJRI_DATE_15_JUNE_2025 = getHijriDateFor15June2025();
const SKY_MAP_CAPTION = `سماء مصر ليلة 15/6/2025 كانت كدا في لحظة بداية كلامي مع روحي يا روحي • ${HIJRI_DATE_15_JUNE_2025}`;

/**
 * مشهد ختامي تفاعلي — أمنية في سماء القصر (Wishing Lantern of 2027)
 * يظهر أسفل الرسالة الأخيرة مباشرةً، وعند إطلاق الفانوس ينتقل سينمائياً
 * نحو فضاء عميق ثلاثي الأبعاد عبر Three.js مع استمرار final-theme.mp3 دون أي انقطاع.
 */
export function WishingLantern({ onRestart }: WishingLanternProps) {
  const [wishDraft, setWishDraft] = useState('');
  const [releasedWish, setReleasedWish] = useState('');
  const [errorHint, setErrorHint] = useState('');
  const [phase, setPhase] = useState<'compose' | 'releasing' | 'space'>('compose');
  const [ascentStage, setAscentStage] = useState<'liftoff' | 'clouds' | 'horizon' | 'void' | 'reveal'>('liftoff');
  const [ascentStartMs, setAscentStartMs] = useState(0);
  const [spaceReveal, setSpaceReveal] = useState(0);
  const [wishStarIntensity, setWishStarIntensity] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [prefersReduced, setPrefersReduced] = useState(false);

  const deepSpaceRef = useRef<DeepSpaceCanvasHandle | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
      clearTimers();
    };
  }, []);

  // شرارات ذهبية ناعمة ترافق لحظة إشعال وانطلاق الفانوس
  const embers = useMemo<EmberPoint[]>(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        dx: (i % 2 === 0 ? 1 : -1) * (14 + ((i * 17) % 68)),
        dy: 32 + ((i * 23) % 96),
        size: 1.6 + (i % 3) * 1.1,
        delay: 0.15 + (i % 8) * 0.28,
        duration: 2.4 + (i % 4) * 0.55,
      })),
    []
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = wishDraft.trim();
    if (!cleaned) {
      setErrorHint('اكتبي أمنيتكِ أولاً قبل إطلاقها.');
      return;
    }

    clearTimers();
    setErrorHint('');
    setSavedNotice('');
    setReleasedWish(cleaned);
    setAscentStartMs(performance.now());
    setAscentStage(prefersReduced ? 'reveal' : 'liftoff');
    setSpaceReveal(prefersReduced ? 1 : 0);
    setWishStarIntensity(prefersReduced ? 0.95 : 0.15);
    setPhase('releasing');

    if (prefersReduced) {
      timersRef.current.push(
        window.setTimeout(() => {
          setPhase('space');
        }, 700)
      );
      return;
    }

    // تسلسل سينمائي متصل عبر 4 مراحل: الإقلاع (0–2.5s) ← السحاب (2.5–4.5s) ← الأفق والظلام الدامس (4.5–6.35s) ← انكشاف سماء 15/6/2025 (6.35–8.2s)
    timersRef.current.push(window.setTimeout(() => setAscentStage('clouds'), 2500));
    timersRef.current.push(window.setTimeout(() => setAscentStage('horizon'), 4300));
    timersRef.current.push(
      window.setTimeout(() => {
        setAscentStage('void');
        setWishStarIntensity(0.95);
      }, 5350)
    );
    timersRef.current.push(
      window.setTimeout(() => {
        setAscentStage('reveal');
        setSpaceReveal(1);
        setWishStarIntensity(1);
      }, 6350)
    );
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('space');
      }, 8250)
    );
  };

  const handleReturnToLetter = () => {
    clearTimers();
    setSpaceReveal(0);
    setWishStarIntensity(0);
    setSavedNotice('');
    setPhase('compose');
  };

  const handleNewWish = () => {
    clearTimers();
    setWishDraft('');
    setErrorHint('');
    setSavedNotice('');
    setSpaceReveal(0);
    setWishStarIntensity(0);
    setPhase('compose');
  };

  const handleSaveSnapshot = async () => {
    if (saving || !deepSpaceRef.current) return;
    setSaving(true);
    setSavedNotice('');
    const ok = await deepSpaceRef.current.captureMemoryPng({
      wishText: releasedWish,
      coupleTitle: COUPLE_TITLE,
      dateRange: DATE_RANGE,
      quoteLine: QUOTE_LINE,
    });
    setSaving(false);
    setSavedNotice(ok ? 'تم حفظ اللقطة كصورة عالية الجودة.' : 'تعذّر حفظ اللقطة على هذا المتصفح.');
    timersRef.current.push(
      window.setTimeout(() => {
        setSavedNotice('');
      }, 3600)
    );
  };

  const isOverlayOpen = phase === 'releasing' || phase === 'space';

  const skyOverlay = (
    <AnimatePresence>
      {isOverlayOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="أمنية في سماء القصر"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="palace-scroll fixed inset-0 z-[35] flex h-[100dvh] w-full flex-col items-center justify-between overflow-y-auto overflow-x-hidden bg-[#020308] px-4 pb-2 pt-20 safe-x safe-top sm:pt-24"
        >
          {/* فضاء WebGL ثلاثي الأبعاد الواقعي (خلفية ثابتة بلا أحداث مؤشر) */}
          <DeepSpaceCanvas
            ref={deepSpaceRef}
            spaceReveal={spaceReveal}
            wishStarIntensity={wishStarIntensity}
            reducedMotion={prefersReduced}
            ascentStartMs={ascentStartMs}
          />

          {/* وهج أفق القصر الدافئ في المرحلة الأولى فقط ثم يتلاشى للأسفل مع صعود الفانوس */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0.92, y: 0 }}
            animate={{
              opacity: phase === 'releasing' && ascentStage === 'liftoff' ? 0.56 : 0,
              y: phase === 'releasing' && ascentStage === 'liftoff' ? 40 : 190,
            }}
            transition={{ duration: prefersReduced ? 0.5 : 2.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[2] h-72 bg-[linear-gradient(0deg,rgba(48,34,20,0.92)_0%,rgba(22,19,28,0.52)_52%,rgba(2,3,8,0)_100%)]"
          />

          {/* زر العودة للرسالة أعلى اليمين (ملاحظة: بدون backdrop-blur فوق WebGL) */}
          <div className="pointer-events-none relative z-20 flex w-full max-w-4xl justify-end">
            <button
              type="button"
              onClick={handleReturnToLetter}
              aria-label="العودة إلى الرسالة"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#C6A66B]/40 bg-[#0B0B0D]/72 text-[#DFC79A] transition hover:border-[#DFC79A] hover:text-[#FFF3D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* مسرح انطلاق الفانوس وتحوله لنجم ثم ثبات العبارات الختامية فوق الفضاء الحي */}
          <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center py-4">
            {/* الفانوس الصاعد في العمق (Z-depth) حتى يتلاشى داخل نجم الأمنية */}
            <AnimatePresence>
              {phase === 'releasing' && (
                <motion.div
                  key="ascending-lantern"
                  initial={
                    prefersReduced
                      ? { opacity: 0.9, y: 0, scale: 0.6 }
                      : { opacity: 0, y: 150, scale: 1.08, x: 0 }
                  }
                  animate={
                    prefersReduced
                      ? { opacity: 0, y: -30, scale: 0.25 }
                      : {
                          opacity: [0, 1, 1, 0.65, 0.95, 0.48, 0],
                          y: [152, 82, 14, -38, -88, -138, -165],
                          x: [0, -16, 14, -10, 6, -3, 0],
                          scale: [1.1, 0.96, 0.82, 0.56, 0.28, 0.1, 0.04],
                        }
                  }
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: prefersReduced ? 0.7 : 6.1,
                    times: [0, 0.12, 0.36, 0.54, 0.72, 0.88, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-none flex flex-col items-center"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-12 rounded-full bg-[radial-gradient(circle,rgba(255,216,138,0.44)_0%,rgba(198,166,107,0.16)_42%,transparent_72%)] blur-xl"
                  />

                  {!prefersReduced && (
                    <div aria-hidden="true" className="pointer-events-none absolute top-28 h-1 w-1">
                      {embers.map((em) => (
                        <motion.span
                          key={em.id}
                          className="absolute rounded-full bg-[#FFE2A0]"
                          style={{
                            width: `${em.size}px`,
                            height: `${em.size}px`,
                            boxShadow: '0 0 6px rgba(255, 224, 150, 0.85)',
                          }}
                          initial={{ opacity: 0, x: 0, y: 0 }}
                          animate={{
                            opacity: [0, 0.9, 0],
                            x: [0, em.dx * 0.5, em.dx],
                            y: [0, em.dy * 0.55, em.dy],
                          }}
                          transition={{
                            duration: em.duration,
                            delay: em.delay,
                            repeat: Infinity,
                            ease: 'easeOut',
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <svg
                    viewBox="0 0 140 180"
                    className="relative z-10 h-44 w-36 drop-shadow-[0_18px_42px_rgba(255,196,102,0.45)] sm:h-52 sm:w-40"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="lanternGlowCore" cx="50%" cy="62%" r="60%">
                        <stop offset="0%" stopColor="#FFF8DF" />
                        <stop offset="32%" stopColor="#FFE09C" />
                        <stop offset="68%" stopColor="#D69C4B" />
                        <stop offset="100%" stopColor="#8E5B24" />
                      </radialGradient>
                      <linearGradient id="lanternRim" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#6D4A22" />
                        <stop offset="50%" stopColor="#DFC287" />
                        <stop offset="100%" stopColor="#6D4A22" />
                      </linearGradient>
                      <radialGradient id="lanternFlame" cx="50%" cy="70%" r="55%">
                        <stop offset="0%" stopColor="#FFFFFF" />
                        <stop offset="45%" stopColor="#FFE6A3" />
                        <stop offset="100%" stopColor="#E6952E" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    <path
                      d="M42 18 C54 12, 86 12, 98 18 C114 48, 114 96, 94 134 C82 138, 58 138, 46 134 C26 96, 26 48, 42 18 Z"
                      fill="url(#lanternGlowCore)"
                      stroke="#B88742"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M70 14 C70 55, 70 95, 70 137"
                      fill="none"
                      stroke="#8C602A"
                      strokeOpacity="0.28"
                      strokeWidth="1"
                    />
                    <path
                      d="M52 16 C44 55, 44 96, 54 135"
                      fill="none"
                      stroke="#8C602A"
                      strokeOpacity="0.24"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M88 16 C96 55, 96 96, 86 135"
                      fill="none"
                      stroke="#8C602A"
                      strokeOpacity="0.24"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M35 66 Q70 74 105 66"
                      fill="none"
                      stroke="#8C602A"
                      strokeOpacity="0.2"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M38 102 Q70 109 102 102"
                      fill="none"
                      stroke="#8C602A"
                      strokeOpacity="0.22"
                      strokeWidth="0.9"
                    />
                    <motion.ellipse
                      cx="70"
                      cy="112"
                      rx="13"
                      ry="20"
                      fill="url(#lanternFlame)"
                      animate={
                        prefersReduced
                          ? { opacity: 0.9 }
                          : { opacity: [0.78, 1, 0.84], ry: [19, 23, 18] }
                      }
                      transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <ellipse cx="70" cy="18" rx="28" ry="4.5" fill="url(#lanternRim)" opacity="0.82" />
                    <ellipse cx="70" cy="134" rx="24" ry="4.5" fill="url(#lanternRim)" />
                    <line
                      x1="70"
                      y1="138"
                      x2="70"
                      y2="156"
                      stroke="#C6A66B"
                      strokeWidth="1.2"
                      strokeOpacity="0.85"
                    />
                    <path d="M70 156 L66 168 L70 165 L74 168 Z" fill="#DFC79A" opacity="0.9" />
                  </svg>

                  {/* الأمنية تلمع بلطف مع الفانوس أثناء صعوده نحو النجوم */}
                  <p className="font-editorial cinema-text-shadow mt-2 max-w-xs text-center text-sm text-[#FFF2D6]/90 sm:text-base">
                    &ldquo;{releasedWish}&rdquo;
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* العبارات الختامية الثابتة فوق الفضاء العميق الحي */}
            <AnimatePresence>
              {phase === 'space' && (
                <motion.div
                  key="space-finale-copy"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                  className="scene-safe-center relative flex w-full max-w-xl flex-col items-center px-4 text-center"
                >
                  {/* هالة داكنة فائقة النعومة خلف العبارات لتباين مثالي أمام النجوم والسدم */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-6 -inset-y-8 -z-10 bg-[radial-gradient(ellipse_78%_68%_at_50%_46%,rgba(2,3,8,0.52)_0%,rgba(2,3,8,0.22)_52%,rgba(2,3,8,0)_76%)]"
                  />

                  <h2
                    className="font-royal text-champagne-foil text-[clamp(2rem,5.2vw,3.75rem)] font-bold tracking-[0.06em] [filter:drop-shadow(0_2px_10px_rgba(0,0,0,0.92))_drop-shadow(0_0_28px_rgba(2,3,8,0.88))]"
                    dir="ltr"
                  >
                    {COUPLE_TITLE}
                  </h2>

                  <OrnamentDivider className="my-4" />

                  <p
                    className="font-sans cinema-text-shadow text-sm tracking-[0.14em] text-[#DFC79A] tabular-nums sm:text-base"
                    dir="ltr"
                  >
                    {DATE_RANGE}
                  </p>

                  <p className="font-sans cinema-text-shadow mt-2.5 max-w-[92vw] px-3 text-[11.5px] leading-[1.7] text-[#E9D7B2]/86 sm:max-w-lg sm:text-[13px]">
                    {SKY_MAP_CAPTION}
                  </p>

                  <p className="font-calligraphy text-champagne-foil tablet-title mt-5 text-[clamp(1.45rem,3.4vw,2.35rem)] leading-[1.75] [filter:drop-shadow(0_2px_10px_rgba(0,0,0,0.94))_drop-shadow(0_0_24px_rgba(2,3,8,0.88))]">
                    {QUOTE_LINE}
                  </p>

                  <div className="mt-5 flex max-w-md flex-col items-center gap-2.5 px-3">
                    <span
                      aria-hidden="true"
                      className="h-px w-20 bg-gradient-to-r from-transparent via-[#DFC79A]/45 to-transparent"
                    />
                    <blockquote className="font-editorial italic text-[clamp(1.1rem,2.4vw,1.45rem)] leading-[1.85] tracking-[0.015em] text-[#F5E6C8] [text-shadow:0_2px_16px_rgba(0,0,0,0.95),0_0_28px_rgba(212,175,55,0.22)]">
                      &ldquo;{releasedWish}&rdquo;
                    </blockquote>
                    <span
                      aria-hidden="true"
                      className="h-px w-20 bg-gradient-to-r from-transparent via-[#DFC79A]/45 to-transparent"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* أزرار التحكم أسفل الشاشة — واضحة، متجاوبة، وبلا backdrop-blur فوق WebGL */}
          <div className="relative z-20 flex w-full max-w-2xl flex-col items-center gap-2.5 pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            {phase === 'releasing' && (ascentStage === 'liftoff' || ascentStage === 'clouds' || ascentStage === 'horizon') && (
              <p className="cinema-text-shadow text-xs text-[#DFC79A]/82 sm:text-sm">
                {ascentStage === 'liftoff'
                  ? 'ترتفع أمنيتكِ في سماء الليل...'
                  : ascentStage === 'clouds'
                    ? 'تعبر طبقة السحب نحو السماء المفتوحة...'
                    : 'تغادر الغلاف الجوي...'}
              </p>
            )}

            {phase === 'space' && (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  <PalaceButton
                    onClick={() => void handleSaveSnapshot()}
                    disabled={saving}
                    className="border-[#DFC79A]/75 bg-[#0A0B12]/82 px-5 text-sm backdrop-blur-none sm:px-7 sm:text-[15px]"
                  >
                    <Camera className="h-4 w-4 text-[#DFC79A]" />
                    <span>{saving ? 'جارٍ حفظ اللقطة...' : 'احتفظي باللقطة كذكرى 📸'}</span>
                  </PalaceButton>

                  <PalaceButton
                    variant="secondary"
                    onClick={onRestart}
                    className="border-[#C6A66B]/55 bg-[#0D0E17]/82 px-5 text-sm backdrop-blur-none sm:px-7 sm:text-[15px]"
                  >
                    <RotateCcw className="h-4 w-4 text-[#C6A66B]" />
                    <span>إعادة الرحلة من البداية ↻</span>
                  </PalaceButton>
                </div>

                <div className="flex items-center gap-4 text-xs text-[#DFC79A]/78">
                  <button
                    type="button"
                    onClick={handleNewWish}
                    className="inline-flex items-center gap-1.5 underline-offset-4 transition hover:text-[#FFF2D4] hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>اكتبي أمنية تانية</span>
                  </button>
                  <span aria-hidden="true" className="text-[#C6A66B]/40">·</span>
                  <button
                    type="button"
                    onClick={handleReturnToLetter}
                    className="inline-flex items-center gap-1.5 underline-offset-4 transition hover:text-[#FFF2D4] hover:underline"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>العودة إلى الرسالة</span>
                  </button>
                </div>

                {savedNotice && (
                  <p
                    role="status"
                    className="rounded-full border border-[#C6A66B]/38 bg-[#0A0B12]/90 px-4 py-1.5 text-xs text-[#DFC79A]"
                  >
                    {savedNotice}
                  </p>
                )}
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        aria-label="أمنية لعام 2027 في سماء القصر"
        className="tablet-card mt-7 w-full rounded-2xl border border-[#C6A66B]/34 bg-[#0B0B0D]/62 px-6 py-7 text-center backdrop-blur-md shadow-[0_20px_54px_rgba(0,0,0,0.62)] sm:px-9 sm:py-8"
      >
        <div className="mb-3 flex justify-center">
          <Sparkles className="h-5 w-5 text-[#DFC79A]" aria-hidden="true" />
        </div>

        <h2 className="font-royal cinema-text-shadow text-xl text-[#DFC79A] sm:text-2xl">
          أمنية لعام 2027 في سماء القصر
        </h2>

        <OrnamentDivider className="my-4" />

        <p className="font-editorial tablet-body mx-auto max-w-lg text-base leading-[1.8] text-[#F1E9DA]/90 sm:text-lg">
          الرسالة انتهت.. لكن حكايتنا لسه بتبدأ. اكتبي أمنية واحدة لعام 2027، واطلقيها في السماء
        </p>

        <form onSubmit={handleSubmit} className="mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-4">
          <label htmlFor="palace-wish-input" className="sr-only">
            اكتبي أمنيتكِ هنا
          </label>
          <input
            id="palace-wish-input"
            type="text"
            maxLength={140}
            value={wishDraft}
            onChange={(e) => {
              setWishDraft(e.target.value);
              if (errorHint) setErrorHint('');
            }}
            placeholder="اكتبي أمنيتكِ هنا..."
            className="w-full rounded-full border border-[#C6A66B]/42 bg-[#141312]/80 px-5 py-3.5 text-center font-editorial text-base text-[#F1E9DA] placeholder:text-[#F1E9DA]/45 transition focus:border-[#DFC79A] focus:outline-none focus:ring-2 focus:ring-[#C6A66B]/45 sm:text-lg"
          />

          {errorHint && (
            <p role="alert" className="text-xs text-[#DFC79A]">
              {errorHint}
            </p>
          )}

          <PalaceButton
            type="submit"
            className="btn-shimmer-gold font-royal overflow-hidden px-9 py-3.5 text-base tracking-normal sm:px-11 sm:text-lg"
          >
            <span className="relative z-10">طيري الأمنية في السما</span>
          </PalaceButton>
        </form>
      </motion.section>

      {typeof document !== 'undefined' ? createPortal(skyOverlay, document.body) : null}
    </>
  );
}
