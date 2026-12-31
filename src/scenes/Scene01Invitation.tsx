import { motion } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { audioManager } from '../audio/AudioManager';
import { OrnamentDivider, PalaceButton } from '../components/LuxuryPrimitives';
import { textTiming, transitionDuration } from '../config/scenes';
import { buttonShimmer } from '../config/theme';
import type { PalaceContent } from '../types/palace';

interface Scene01Props {
  content: PalaceContent;
  onEnter: () => void;
  onTriggerGateVisual: (state: { zoom: number; flood: number }) => void;
}

export function Scene01Invitation({
  content,
  onEnter,
  onTriggerGateVisual,
}: Scene01Props) {
  const [gatesOpen, setGatesOpen] = useState(false);

  const handleEnter = () => {
    if (gatesOpen) return;
    // بدء الموسيقى الوحيدة من الثانية صفر مع Fade-in ناعم بالتزامن مع فتح البوابة والانتقال للمشهد التالي
    void audioManager.startFromZeroWithFadeIn();
    setGatesOpen(true);
    onTriggerGateVisual({ zoom: 0.14, flood: 0.42 });
    window.setTimeout(() => {
      onEnter();
    }, transitionDuration.gateOpenMs);
  };

  return (
    <section
      aria-label={content.sceneNames.invitation}
      className="scene-scroll-shell palace-scroll safe-x"
    >
      {/* ستارة البداية المظلمة التي تكشف القصر الملكي تدريجياً */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.85 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-[5] bg-[#0B0B0D]"
      />

      {/* بوابة الحديد المطاوع الملكية التي تنفتح بهدوء عند بدء الرحلة */}
      <div
        aria-hidden="true"
        className="perspective-deep pointer-events-none fixed inset-0 z-[8] flex overflow-hidden"
        dir="ltr"
      >
        <motion.div
          animate={
            gatesOpen
              ? { rotateY: -68, x: '-24%', opacity: 0 }
              : { rotateY: 0, x: '0%', opacity: 0.22 }
          }
          transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-1/2 origin-left border-r border-[#C6A66B]/30 bg-[repeating-linear-gradient(90deg,rgba(11,11,13,0.92)_0px,rgba(11,11,13,0.92)_2px,transparent_2px,transparent_36px)]"
        />
        <motion.div
          animate={
            gatesOpen
              ? { rotateY: 68, x: '24%', opacity: 0 }
              : { rotateY: 0, x: '0%', opacity: 0.22 }
          }
          transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-1/2 origin-right border-l border-[#C6A66B]/30 bg-[repeating-linear-gradient(90deg,rgba(11,11,13,0.92)_0px,rgba(11,11,13,0.92)_2px,transparent_2px,transparent_36px)]"
        />
      </div>

      {/* طبقة تعتيم ناعمة خلف منطقة النصوص لضمان وضوح القراءة فوق البوابة المضاءة */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[15] bg-[radial-gradient(ellipse_80%_55%_at_50%_62%,rgba(11,11,13,0.68)_0%,rgba(11,11,13,0.32)_54%,rgba(11,11,13,0)_88%)] sm:bg-[radial-gradient(ellipse_62%_46%_at_50%_54%,rgba(11,11,13,0.62)_0%,rgba(11,11,13,0.22)_58%,rgba(11,11,13,0)_88%)]"
      />

      {/* محتوى شاشة الدعوة */}
      <motion.div
        animate={gatesOpen ? { opacity: 0, y: -14, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-20 mt-auto flex max-w-2xl flex-col items-center pb-4 text-center sm:my-auto sm:pb-0"
      >
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: textTiming.invitationRevealDelaySec * 0.65, duration: 0.9 }}
          className="cinema-text-shadow mb-3 text-sm text-[#DFC79A] sm:mb-4 sm:text-base"
        >
          {content.recipientLabel}{' '}
          <span className="text-[#F1E9DA]">{content.recipientName}</span>
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: textTiming.invitationTitleDelaySec * 0.65,
            duration: textTiming.titleDurationSec + 0.2,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="font-editorial cinema-text-shadow tablet-title text-balance text-[clamp(1.75rem,4.6vw,3.15rem)] font-normal leading-[1.35] text-[#F1E9DA]"
        >
          {content.invitationTitle}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scaleX: 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: textTiming.invitationSubtitleDelaySec * 0.65, duration: 0.85 }}
          className="my-5 sm:my-6"
        >
          <OrnamentDivider />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: textTiming.invitationSubtitleDelaySec * 0.72, duration: 0.9 }}
          className="font-editorial cinema-text-shadow tablet-body tablet-compact-y mb-7 text-xl text-[#DFC79A] sm:mb-9 sm:text-2xl"
        >
          {content.invitationSubtitle}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: textTiming.invitationButtonDelaySec * 0.72, duration: 0.85 }}
        >
          <PalaceButton
            onClick={handleEnter}
            disabled={gatesOpen}
            className={`font-royal overflow-hidden px-9 py-3.5 text-base tracking-normal sm:px-12 sm:py-4 sm:text-lg ${
              buttonShimmer.enabled ? 'btn-shimmer-gold' : ''
            }`}
          >
            <span className="relative z-10">{content.enterButton}</span>
            <ChevronLeft className="relative z-10 h-4 w-4 text-[#C6A66B] transition-transform duration-300 group-hover:-translate-x-1" />
          </PalaceButton>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.9 }}
          transition={{ delay: textTiming.invitationButtonDelaySec * 0.85, duration: 0.95 }}
          className="tablet-compact-y mt-8 flex items-center gap-3 text-xs text-[#DFC79A]/90 sm:mt-11 sm:text-sm"
        >
          <span className="h-px w-7 bg-[#C6A66B]/60" />
          <span className="font-royal cinema-text-shadow">{content.yearTag}</span>
          <span className="h-px w-7 bg-[#C6A66B]/60" />
        </motion.div>
      </motion.div>
    </section>
  );
}
