import { motion } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { OrnamentDivider } from '../components/LuxuryPrimitives';
import { transitionDuration } from '../config/scenes';
import type { PalaceContent, SceneId } from '../types/palace';

interface Scene02Props {
  content: PalaceContent;
  visitedScenes: Set<SceneId>;
  onOpenDoor: (target: 'past' | 'present' | 'future') => void;
  onCameraZoom: (zoom: number, flood: number) => void;
}

interface DoorOption {
  id: 'past' | 'present' | 'future';
  order: string;
  labelKey: 'doorPast' | 'doorPresent' | 'doorFuture';
}

const DOORS: DoorOption[] = [
  { id: 'past', order: 'الأول', labelKey: 'doorPast' },
  { id: 'present', order: 'الثاني', labelKey: 'doorPresent' },
  { id: 'future', order: 'الثالث', labelKey: 'doorFuture' },
];

export function Scene02GrandHall({
  content,
  visitedScenes,
  onOpenDoor,
  onCameraZoom,
}: Scene02Props) {
  const [openingDoor, setOpeningDoor] = useState<'past' | 'present' | 'future' | null>(null);

  const handleSelectDoor = (id: 'past' | 'present' | 'future') => {
    if (openingDoor) return;
    setOpeningDoor(id);
    onCameraZoom(0.16, 0.34);
    window.setTimeout(() => {
      onOpenDoor(id);
    }, transitionDuration.hallDoorOpenMs);
  };

  return (
    <section
      aria-label={content.sceneNames['grand-hall']}
      className="scene-scroll-shell palace-scroll safe-x"
    >
      <motion.div
        animate={openingDoor ? { opacity: 0, y: -12 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.65 }}
        className="scene-safe-center relative z-20 flex w-full max-w-4xl flex-col items-center py-2 text-center"
      >
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="font-editorial cinema-text-shadow tablet-title max-w-xl text-balance text-[clamp(1.75rem,4.2vw,2.9rem)] font-normal leading-[1.3] text-[#F1E9DA]"
        >
          {content.hallHeadline}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scaleX: 0.5 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.28, duration: 0.8 }}
          className="my-4 sm:my-5"
        >
          <OrnamentDivider />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.92 }}
          transition={{ delay: 0.42, duration: 0.8 }}
          className="cinema-text-shadow tablet-body tablet-gap-sm mb-6 text-sm text-[#DFC79A] sm:mb-10 sm:text-base"
        >
          {content.hallSubtitle}
        </motion.p>

        {/* الأبواب الثلاثة المتناظرة */}
        <div className="perspective-deep grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-5">
          {DOORS.map((door, idx) => {
            const isPastFirst = door.id === 'past' && !visitedScenes.has('past');
            const isOpening = openingDoor === door.id;
            const isOther = openingDoor !== null && !isOpening;

            return (
              <motion.button
                key={door.id}
                type="button"
                initial={{ opacity: 0, y: 20 }}
                animate={{
                  opacity: isOther ? 0.25 : 1,
                  y: 0,
                  scale: isOpening ? 1.05 : 1,
                }}
                transition={{
                  delay: openingDoor ? 0 : 0.35 + idx * 0.14,
                  duration: 0.72,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onClick={() => handleSelectDoor(door.id)}
                disabled={openingDoor !== null}
                className={`tablet-door-card group relative flex min-h-[76px] flex-row items-center justify-between overflow-hidden rounded-t-[20px] rounded-b-[10px] border px-5 py-4 text-center transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B] sm:min-h-[212px] sm:flex-col sm:justify-center sm:rounded-t-[76px] sm:rounded-b-[6px] sm:px-4 sm:py-8 ${
                  isPastFirst
                    ? 'border-[#C6A66B]/90 bg-[#0B0B0D]/64 shadow-[0_12px_40px_rgba(0,0,0,0.65),0_0_24px_rgba(198,166,107,0.16)]'
                    : 'border-[#C6A66B]/48 bg-[#0B0B0D]/54 hover:border-[#C6A66B]/90 hover:bg-[#171719]/68'
                } backdrop-blur-[6px]`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(246,220,162,0.58)_0%,rgba(198,166,107,0.2)_55%,transparent_100%)] transition-opacity duration-700 ${
                    isOpening ? 'opacity-100' : 'opacity-0 group-hover:opacity-35'
                  }`}
                />

                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-1.5 hidden rounded-t-[68px] rounded-b-[4px] border border-[#C6A66B]/25 transition-transform duration-700 sm:block ${
                    isOpening ? 'scale-x-0 opacity-0' : 'group-hover:border-[#C6A66B]/50'
                  }`}
                />

                <div className="relative z-10 flex items-center gap-3 sm:flex-col sm:gap-2">
                  <span className="text-xs text-[#C6A66B]">الباب {door.order}</span>
                  <span className="font-royal cinema-text-shadow whitespace-nowrap text-xl text-[#F1E9DA] transition-colors group-hover:text-[#DFC79A] sm:text-2xl">
                    {content[door.labelKey]}
                  </span>
                </div>

                <div className="relative z-10 flex items-center gap-1.5 text-xs text-[#C6A66B]/90 sm:mt-4">
                  {isPastFirst && <span className="hidden sm:inline">{content.doorHint}</span>}
                  <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}
