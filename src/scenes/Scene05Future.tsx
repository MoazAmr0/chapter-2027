import { motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { OrnamentDivider, PalaceButton } from '../components/LuxuryPrimitives';
import { textTiming, transitionDuration } from '../config/scenes';
import type { PalaceContent } from '../types/palace';

interface Scene05Props {
  content: PalaceContent;
  onContinue: () => void;
  onBack: () => void;
  onTransitionGlow: (glow: number, zoom: number) => void;
}

export function Scene05Future({
  content,
  onContinue,
  onBack,
  onTransitionGlow,
}: Scene05Props) {
  const [transitioning, setTransitioning] = useState(false);
  const [paragraphIndex, setParagraphIndex] = useState(0);

  const paragraphs = content.futureMessage.filter((p) => p.trim().length > 0);
  const activeParagraph =
    paragraphs[Math.min(paragraphIndex, Math.max(0, paragraphs.length - 1))] ?? '';

  const handleContinue = () => {
    if (paragraphIndex < paragraphs.length - 1) {
      setParagraphIndex((i) => i + 1);
      return;
    }
    setTransitioning(true);
    onTransitionGlow(0.42, 0.12);
    window.setTimeout(() => {
      onContinue();
    }, transitionDuration.futureToFinalMs);
  };

  return (
    <section
      aria-label={content.sceneNames.future}
      className="scene-scroll-shell palace-scroll safe-x"
    >
      <motion.div
        animate={transitioning ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="relative z-20 mt-auto flex w-full max-w-2xl flex-col items-center pb-2 text-center sm:my-auto sm:pb-0"
      >
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72 }}
          className="cinema-text-shadow mb-2 text-xs text-[#C6A66B] sm:text-sm"
        >
          {content.futureChapterLabel}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: textTiming.titleDurationSec }}
          className="font-royal cinema-text-shadow tablet-title text-balance text-[clamp(1.6rem,3.6vw,2.4rem)] font-normal text-[#DFC79A]"
        >
          {content.futureTitle}
        </motion.h1>

        {/* التسلسل الزمني للسنوات: 2025 ← 2026 ← 2027 */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="tablet-compact-y my-5 flex items-center justify-center gap-3 sm:my-7 sm:gap-6"
        >
          <span className="hidden h-px w-10 bg-gradient-to-l from-transparent to-[#C6A66B]/65 sm:block" />
          <span className="font-royal cinema-text-shadow text-2xl text-[#F1E9DA]/65 tabular-nums sm:text-5xl">
            {content.futureYears[0]}
          </span>
          <ArrowLeft className="h-4 w-4 text-[#C6A66B]/75 sm:h-6 sm:w-6" />
          <span className="font-royal cinema-text-shadow text-2xl text-[#F1E9DA]/85 tabular-nums sm:text-5xl">
            {content.futureYears[1]}
          </span>
          <ArrowLeft className="h-4 w-4 text-[#C6A66B] sm:h-6 sm:w-6" />
          <span className="font-royal text-champagne-foil text-3xl font-bold drop-shadow-[0_4px_24px_rgba(198,166,107,0.45)] tabular-nums sm:text-6xl">
            {content.futureYears[2]}
          </span>
          <span className="hidden h-px w-10 bg-gradient-to-r from-transparent to-[#C6A66B]/65 sm:block" />
        </motion.div>

        <OrnamentDivider className="mb-5" />

        <motion.p
          key={paragraphIndex}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: textTiming.messageDurationSec }}
          className="font-editorial cinema-text-shadow tablet-body max-w-xl text-lg leading-[1.78] text-[#F1E9DA]/95 sm:text-2xl"
        >
          {activeParagraph}
        </motion.p>

        {paragraphs.length > 1 && (
          <div className="mt-3 flex items-center gap-2 text-xs text-[#C6A66B]/90 tabular-nums">
            <button
              type="button"
              onClick={() => setParagraphIndex((i) => Math.max(0, i - 1))}
              disabled={paragraphIndex === 0}
              aria-label={content.ui.previous}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C6A66B]/35 transition hover:border-[#C6A66B] disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span>
              {paragraphIndex + 1} / {paragraphs.length}
            </span>
            <button
              type="button"
              onClick={() => setParagraphIndex((i) => Math.min(paragraphs.length - 1, i + 1))}
              disabled={paragraphIndex >= paragraphs.length - 1}
              aria-label={content.ui.next}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C6A66B]/35 transition hover:border-[#C6A66B] disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <PalaceButton variant="secondary" onClick={onBack} className="px-5">
            <ChevronRight className="h-4 w-4" />
            <span>{content.ui.previous}</span>
          </PalaceButton>
          <PalaceButton onClick={handleContinue} disabled={transitioning}>
            <span>
              {paragraphIndex < paragraphs.length - 1
                ? content.ui.next
                : content.futureContinueButton}
            </span>
            <ChevronLeft className="h-4 w-4" />
          </PalaceButton>
        </div>
      </motion.div>
    </section>
  );
}
