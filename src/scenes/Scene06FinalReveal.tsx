import { motion } from 'framer-motion';
import { BookOpen, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { audioManager } from '../audio/AudioManager';
import { OrnamentDivider, PalaceButton } from '../components/LuxuryPrimitives';
import { WishingLantern } from '../components/WishingLantern';
import { transitionDuration } from '../config/scenes';
import type { PalaceContent } from '../types/palace';

interface Scene06Props {
  content: PalaceContent;
  onCameraReveal: (state: {
    zoom: number;
    spotlight: number;
    flood: number;
    dustBoost: number;
  }) => void;
  onRestart: () => void;
}

export function Scene06FinalReveal({
  content,
  onCameraReveal,
  onRestart,
}: Scene06Props) {
  const [stage, setStage] = useState<'sealed' | 'opening' | 'revealed'>('sealed');

  const handleOpenBook = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    // إيقاف الموسيقى الأساسية بنعومة وتشغيل موسيقى الفصل الأخير بتكرار تلقائي
    void audioManager.switchToFinalTheme();
    onCameraReveal({ zoom: 0.14, spotlight: 0.72, flood: 0.22, dustBoost: 1.65 });

    window.setTimeout(() => {
      setStage('revealed');
      onCameraReveal({ zoom: 0.16, spotlight: 0.56, flood: 0.18, dustBoost: 1.45 });
    }, transitionDuration.bookOpenMs);
  };

  return (
    <section
      aria-label={content.sceneNames['final-reveal']}
      className="scene-scroll-shell palace-scroll safe-x"
    >
      {/* حالة الكتاب المغلق ثم لحظة الفتح */}
      {stage !== 'revealed' && (
        <motion.div
          animate={stage === 'opening' ? { scale: 1.04 } : { scale: 1 }}
          transition={{ duration: 1.65, ease: [0.22, 1, 0.36, 1] }}
          className="scene-safe-center relative z-20 flex flex-col items-center py-2 text-center"
        >
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85 }}
            className="cinema-text-shadow mb-2 text-xs text-[#C6A66B] sm:text-sm"
          >
            {content.finalChapterLabel}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: stage === 'opening' ? 0.28 : 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.95 }}
            className="font-royal cinema-text-shadow mb-6 max-w-xl whitespace-pre-line px-3 text-[clamp(1.1rem,2.7vw,1.75rem)] leading-[1.68] text-[#F1E9DA] sm:mb-8"
          >
            {content.finalPrompt}
          </motion.h1>

          {/* الكتاب الملكي ثلاثي الأبعاد */}
          <div className="perspective-book tablet-book-stage relative mb-8 flex h-[170px] w-[260px] items-center justify-center sm:h-[205px] sm:w-[360px]" dir="ltr">
            {stage === 'opening' && (
              <div
                aria-hidden="true"
                className="animate-book-light pointer-events-none absolute -top-24 h-52 w-64 rounded-full bg-[radial-gradient(ellipse_at_bottom,rgba(255,232,175,0.88)_0%,rgba(198,166,107,0.38)_45%,transparent_78%)] blur-xl"
              />
            )}

            <div className="preserve-3d relative flex h-[132px] w-[220px] items-stretch sm:h-[160px] sm:w-[310px]">
              <div className="relative h-full w-1/2 rounded-l-md border border-[#C6A66B]/60 bg-gradient-to-r from-[#231913] to-[#30231B] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
                <div className="absolute inset-2 rounded-l-sm border border-[#C6A66B]/25 bg-gradient-to-r from-[#E6D6B8] to-[#F1E9DA] opacity-90" />
              </div>

              <div className="relative h-full w-1/2 rounded-r-md border border-[#C6A66B]/60 bg-gradient-to-l from-[#231913] to-[#30231B] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
                <div className="absolute inset-2 flex flex-col items-center justify-center rounded-r-sm border border-[#C6A66B]/30 bg-gradient-to-l from-[#E2CFA9] to-[#F5EBD6] px-3 text-center">
                  <span className="font-royal text-xs text-[#5C4527] tabular-nums">
                    {content.finalYear}
                  </span>
                  <div className="my-1.5 h-px w-8 bg-[#806747]/50" />
                  <span className="font-editorial text-xs text-[#30231B]" dir="rtl">
                    {content.recipientName}
                  </span>
                </div>
              </div>

              <motion.div
                initial={{ rotateY: 0 }}
                animate={{ rotateY: stage === 'opening' ? -158 : 0 }}
                transition={{ duration: 1.55, ease: [0.22, 1, 0.36, 1] }}
                className="preserve-3d absolute inset-y-0 right-0 w-1/2 origin-left"
              >
                <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-r-md border border-[#C6A66B]/80 bg-[linear-gradient(135deg,#3A2A1F_0%,#241A13_60%,#1A130E_100%)] p-3 shadow-[inset_0_0_24px_rgba(198,166,107,0.18),0_20px_50px_rgba(0,0,0,0.8)]">
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-r-sm border border-[#C6A66B]/55 px-2" dir="rtl">
                    <span className="font-royal text-xs text-[#DFC79A] tabular-nums">
                      {content.finalYear}
                    </span>
                    <div className="my-2 h-1.5 w-1.5 rotate-45 border border-[#C6A66B]" />
                    <span className="font-royal text-xs text-[#C6A66B]/90">
                      {content.brandTitle}
                    </span>
                  </div>
                </div>
                <div
                  className="backface-hidden absolute inset-0 rounded-l-md border border-[#C6A66B]/40 bg-gradient-to-r from-[#DFCCA5] to-[#F5EBD6]"
                  style={{ transform: 'rotateY(180deg)' }}
                />
              </motion.div>

              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 transition-opacity duration-700 ${
                  stage === 'opening' ? 'opacity-100' : 'opacity-25'
                } bg-[radial-gradient(ellipse_at_center,rgba(255,232,175,0.9),transparent)]`}
              />
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 h-8 w-64 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(198,166,107,0.38)_0%,transparent_75%)] blur-md"
            />
          </div>

          <motion.div
            animate={stage === 'opening' ? { opacity: 0, y: 8 } : { opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <PalaceButton
              onClick={handleOpenBook}
              disabled={stage !== 'sealed'}
              className="font-royal px-9 py-3.5 text-base tracking-normal sm:px-11 sm:py-4 sm:text-lg"
            >
              <BookOpen className="h-4 w-4 text-[#C6A66B]" />
              <span>{content.openBookButton}</span>
            </PalaceButton>
          </motion.div>
        </motion.div>
      )}

      {/* لحظة الكشف النهائي والرسالة الكاملة */}
      {stage === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          className="scene-safe-center relative z-20 flex w-full max-w-2xl flex-col items-center px-2 pt-2 pb-10 text-center"
        >
          <p className="font-royal cinema-text-shadow text-lg text-[#DFC79A] sm:text-xl">
            {content.finalHeadline}
          </p>

          <div className="my-1.5 flex items-center gap-4">
            <span className="h-px w-8 bg-[#C6A66B]/60 sm:w-14" />
            <h1 className="font-royal text-champagne-foil text-5xl font-bold tabular-nums sm:text-7xl">
              {content.finalYear}
            </h1>
            <span className="h-px w-8 bg-[#C6A66B]/60 sm:w-14" />
          </div>

          <p className="font-royal cinema-text-shadow mt-2 text-base text-[#F1E9DA] sm:text-lg">
            {content.finalDedication}
            <span className="mx-2 text-[#C6A66B]">·</span>
            <span className="text-[#DFC79A]">{content.recipientName}</span>
          </p>

          <p className="cinema-text-shadow mt-1.5 text-sm text-[#F1E9DA]/90 sm:text-base">
            {content.finalGratitude}
          </p>

          <p className="mt-1.5 text-xs text-[#C6A66B] sm:text-sm">
            {content.finalSinceLine}
          </p>

          <OrnamentDivider className="my-6" />

          <article className="tablet-card w-full rounded-2xl border border-[#C6A66B]/34 bg-[#0B0B0D]/76 px-6 py-7 text-start backdrop-blur-md shadow-[0_24px_60px_rgba(0,0,0,0.72)] sm:px-9 sm:py-8">
            <h2 className="font-royal mb-4 text-center text-lg text-[#C6A66B] sm:text-xl">
              {content.finalLetterHeading}
            </h2>

            <div className="space-y-4">
              {content.finalLetter
                .filter((p) => p.trim().length > 0)
                .map((para, idx) => (
                  <p
                    key={idx}
                    className="font-editorial tablet-body text-lg leading-[1.88] text-[#F1E9DA]/95 sm:text-xl"
                  >
                    {para}
                  </p>
                ))}
            </div>

            <div className="mt-6 border-t border-[#C6A66B]/22 pt-5 text-end">
              <p className="font-editorial text-base text-[#F1E9DA]/80 sm:text-lg">
                {content.finalSignature}
              </p>
              <p className="font-royal mt-1 text-lg text-[#DFC79A] sm:text-xl">
                {content.senderName}
              </p>
            </div>
          </article>

          <WishingLantern onRestart={onRestart} />

          <div className="mt-7">
            <PalaceButton variant="secondary" onClick={onRestart}>
              <RotateCcw className="h-4 w-4 text-[#C6A66B]" />
              <span>{content.restartButton}</span>
            </PalaceButton>
          </div>
        </motion.div>
      )}
    </section>
  );
}
