import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { OrnamentDivider, PalaceButton } from '../components/LuxuryPrimitives';
import { textTiming } from '../config/scenes';
import type { PalaceContent } from '../types/palace';

interface Scene04Props {
  content: PalaceContent;
  onContinue: () => void;
  onBack: () => void;
}

export function Scene04Present({ content, onContinue, onBack }: Scene04Props) {
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const paragraphs = content.presentMessages.filter((p) => p.trim().length > 0);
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
      aria-label={content.sceneNames.present}
      className="scene-scroll-shell palace-scroll safe-x"
    >
      <div className="relative z-20 mt-auto flex w-full max-w-xl flex-col items-center pb-2 text-center sm:my-auto sm:pb-0">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72 }}
          className="cinema-text-shadow mb-2 text-xs text-[#C6A66B] sm:text-sm"
        >
          {content.presentChapterLabel}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: textTiming.titleDurationSec + 0.1 }}
          className="font-royal cinema-text-shadow tablet-title text-balance text-[clamp(2rem,4.8vw,3.3rem)] font-normal leading-[1.3] text-[#F1E9DA]"
        >
          {content.presentTitle}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scaleX: 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.34, duration: 0.75 }}
          className="my-5"
        >
          <OrnamentDivider />
        </motion.div>

        {/* إطار الرسالة الزجاجي الفاخر (بدون أي نظام تسجيل صوتي أو ميكروفون) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.85 }}
          className="tablet-card w-full rounded-2xl border border-[#C6A66B]/35 bg-[#0B0B0D]/62 px-6 py-7 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.62)] sm:px-9 sm:py-8"
        >
          <motion.p
            key={paragraphIndex}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: textTiming.messageDurationSec }}
            className="font-editorial tablet-body text-lg leading-[1.82] text-[#F1E9DA]/95 sm:text-2xl"
          >
            {activeParagraph}
          </motion.p>

          {paragraphs.length > 1 && (
            <div className="mt-5 flex items-center justify-center gap-3 text-xs text-[#C6A66B]/90 tabular-nums">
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
        </motion.div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <PalaceButton variant="secondary" onClick={onBack} className="px-5">
            <ChevronRight className="h-4 w-4" />
            <span>{content.ui.previous}</span>
          </PalaceButton>
          <PalaceButton onClick={handleNext}>
            <span>
              {paragraphIndex < paragraphs.length - 1
                ? content.ui.next
                : content.presentContinueButton}
            </span>
            <ChevronLeft className="h-4 w-4" />
          </PalaceButton>
        </div>
      </div>
    </section>
  );
}
