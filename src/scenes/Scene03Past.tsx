import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { OrnamentDivider, PalaceButton } from '../components/LuxuryPrimitives';
import { textTiming } from '../config/scenes';
import type { PalaceContent } from '../types/palace';

interface Scene03Props {
  content: PalaceContent;
  onContinue: () => void;
  onBack: () => void;
}

export function Scene03Past({ content, onContinue, onBack }: Scene03Props) {
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const paragraphs = content.pastMessage.filter((p) => p.trim().length > 0);
  const hasMultiple = paragraphs.length > 1;
  const activeParagraph =
    paragraphs[Math.min(paragraphIndex, Math.max(0, paragraphs.length - 1))] ?? '';

  const handleNext = () => {
    if (paragraphIndex < paragraphs.length - 1) {
      setParagraphIndex((i) => i + 1);
    } else {
      onContinue();
    }
  };

  return (
    <section
      aria-label={content.sceneNames.past}
      className="scene-scroll-shell palace-scroll safe-x lg:pe-[7vw]"
    >
      <div className="tablet-card relative z-20 mt-auto flex w-full max-w-lg flex-col items-center rounded-2xl border border-[#C6A66B]/22 bg-[#0B0B0D]/58 px-6 py-6 text-center backdrop-blur-[8px] sm:my-auto sm:self-end sm:border-transparent sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72 }}
          className="cinema-text-shadow mb-2 text-xs text-[#C6A66B] sm:text-sm"
        >
          {content.pastChapterLabel}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: textTiming.titleDurationSec }}
          className="font-editorial cinema-text-shadow tablet-title text-balance text-[clamp(1.75rem,3.8vw,2.85rem)] font-normal leading-[1.28] text-[#F1E9DA]"
        >
          {content.pastTitle}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scaleX: 0.5 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.35, duration: 0.7 }}
          className="my-4"
        >
          <OrnamentDivider />
        </motion.div>

        {/* محطات الماضي بتوقيت مستقل عن طول النص */}
        <div className="tablet-compact-y mb-5 flex flex-col gap-2 sm:mb-6 sm:gap-2.5">
          {content.pastMilestones.map((line, idx) => (
            <motion.p
              key={`${line}-${idx}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: idx === 0 ? 1 : 0.9, y: 0 }}
              transition={{
                delay: textTiming.milestoneBaseDelaySec + idx * textTiming.milestoneStepSec,
                duration: 0.72,
              }}
              className={
                idx === 0
                  ? 'font-royal cinema-text-shadow text-lg text-[#DFC79A] sm:text-xl'
                  : 'cinema-text-shadow text-sm text-[#F1E9DA]/88 sm:text-base'
              }
            >
              {line}
            </motion.p>
          ))}
        </div>

        {/* رسالة الماضي الشخصية */}
        <motion.div
          key={paragraphIndex}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: textTiming.messageDurationSec }}
          className="min-h-[68px] max-w-md"
        >
          <p className="font-editorial cinema-text-shadow tablet-body text-lg leading-[1.75] text-[#F1E9DA]/95 sm:text-xl">
            &ldquo;{activeParagraph}&rdquo;
          </p>
        </motion.div>

        {hasMultiple && (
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

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <PalaceButton variant="secondary" onClick={onBack} className="px-5">
            <ChevronRight className="h-4 w-4" />
            <span>{content.ui.previous}</span>
          </PalaceButton>
          <PalaceButton onClick={handleNext}>
            <span>
              {paragraphIndex < paragraphs.length - 1
                ? content.ui.next
                : content.pastContinueButton}
            </span>
            <ChevronLeft className="h-4 w-4" />
          </PalaceButton>
        </div>
      </div>
    </section>
  );
}
