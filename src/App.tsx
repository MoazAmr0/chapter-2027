/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from './audio/AudioManager';
import { AudioProvider, useAudio } from './audio/AudioProvider';
import { AtmosphereEffects } from './components/AtmosphereEffects';
import { CinematicStage } from './components/CinematicStage';
import { FloatingAudioBar } from './components/FloatingAudioBar';
import { SITE_CONTENT } from './config/content';
import { lightingLevels, SCENE_ORDER, transitionDuration } from './config/scenes';
import { Scene01Invitation } from './scenes/Scene01Invitation';
import { Scene02GrandHall } from './scenes/Scene02GrandHall';
import { Scene03Past } from './scenes/Scene03Past';
import { Scene04Present } from './scenes/Scene04Present';
import { Scene05Future } from './scenes/Scene05Future';
import { Scene06FinalReveal } from './scenes/Scene06FinalReveal';
import type { SceneId } from './types/palace';

function PalaceExperience() {
  const audio = useAudio();
  const content = SITE_CONTENT;
  const [activeSceneId, setActiveSceneId] = useState<SceneId>('invitation');
  const [visitedScenes, setVisitedScenes] = useState<Set<SceneId>>(
    () => new Set(['invitation'])
  );

  // تحكم سينمائي عابر في الكاميرا والإضاءة من المشاهد
  const [zoomPush, setZoomPush] = useState(0);
  const [warmFlood, setWarmFlood] = useState(0);
  const [spotlightFocus, setSpotlightFocus] = useState(0);
  const [dustBoost, setDustBoost] = useState(1);

  // تأثيرات متزامنة ولطيفة مع الجدول الزمني للموسيقى (musicTimeline.ts)
  const [cueLighting, setCueLighting] = useState(1);
  const [cueZoomPush, setCueZoomPush] = useState(0);
  const [cueWarmFlood, setCueWarmFlood] = useState(0);
  const [cueBokehBoost, setCueBokehBoost] = useState(1);
  const cueTimerRef = useRef<number | null>(null);

  // حركة بارالاكس لطيفة بالماوس أو اللمس
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [isMobile, setIsMobile] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeScene = useMemo(
    () => SCENE_ORDER.find((s) => s.id === activeSceneId) ?? SCENE_ORDER[0],
    [activeSceneId]
  );

  // تثبيت اللغة العربية واتجاه RTL بالكامل
  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
  }, []);

  // الاستماع لأحداث المزامنة الموسيقية الهادئة دون التأثير على طول أو سرعة النصوص
  useEffect(() => {
    const unsubscribe = audioManager.subscribeCue((cue) => {
      if (cueTimerRef.current !== null) {
        window.clearTimeout(cueTimerRef.current);
      }
      setCueLighting(cue.lightingIntensity);
      setCueZoomPush(cue.cameraZoomDelta);
      setCueWarmFlood(cue.warmBloom);
      setCueBokehBoost(cue.bokehMultiplier);

      cueTimerRef.current = window.setTimeout(() => {
        setCueLighting(1);
        setCueZoomPush(0);
        setCueWarmFlood(0);
        setCueBokehBoost(1);
        cueTimerRef.current = null;
      }, Math.max(1000, cue.durationSec * 1000));
    });

    return () => {
      unsubscribe();
      if (cueTimerRef.current !== null) {
        window.clearTimeout(cueTimerRef.current);
        cueTimerRef.current = null;
      }
    };
  }, []);

  // كشف حجم الشاشة لتحسين الأداء على الهواتف
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // تحميل المشهد التالي فقط مسبقاً للحفاظ على الأداء
  useEffect(() => {
    const nextMeta = SCENE_ORDER[activeScene.index + 1];
    if (nextMeta) {
      const img = new Image();
      img.src = nextMeta.image;
    }
  }, [activeScene.index]);

  const navigateTo = useCallback((nextId: SceneId) => {
    // ملاحظة: لا نوقف الموسيقى ولا نعيد تشغيلها عند الانتقال أو إعادة الرحلة
    setZoomPush(0);
    setWarmFlood(0);
    setSpotlightFocus(0);
    setDustBoost(1);
    setActiveSceneId(nextId);
    setVisitedScenes((prev) => {
      const next = new Set(prev);
      next.add(nextId);
      return next;
    });
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      setParallax({ x: nx, y: ny });
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) {
        touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current || !e.touches[0]) return;
      const dx = (e.touches[0].clientX - touchStartRef.current.x) / window.innerWidth;
      const dy = (e.touches[0].clientY - touchStartRef.current.y) / window.innerHeight;
      setParallax({
        x: Math.max(-0.9, Math.min(0.9, dx * 2.2)),
        y: Math.max(-0.9, Math.min(0.9, dy * 2.2)),
      });
    };
    const onTouchEnd = () => {
      touchStartRef.current = null;
      setParallax({ x: 0, y: 0 });
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  const effectiveZoomPush = zoomPush + cueZoomPush;
  const effectiveWarmFlood = Math.min(0.82, warmFlood + cueWarmFlood);
  const effectiveBokehBoost = dustBoost * cueBokehBoost;

  return (
    <main className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#0B0B0D] text-[#F1E9DA]">
      {/* خلفية القصر الملكي الاحتفالي بنظام الكاميرا 2.5D */}
      <CinematicStage
        scene={activeScene}
        parallaxX={parallax.x}
        parallaxY={parallax.y}
        zoomPush={effectiveZoomPush}
        warmFlood={effectiveWarmFlood}
        spotlightFocus={spotlightFocus}
        dimLevel={lightingLevels[activeSceneId]}
        audioWarmth={audio.warmth}
        audioEnergy={audio.energy}
        cueLighting={cueLighting}
      />

      {/* طبقة الثلوج الهادئة والجزيئات الذهبية الخفيفة عبر HTML5 Canvas */}
      <AtmosphereEffects
        audioEnergy={audio.energy}
        bokehBoost={effectiveBokehBoost}
        isMobile={isMobile}
      />

      {/* شريط علوي هادئ وفخم بالعربية فقط */}
      <header className="tablet-header pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 bg-gradient-to-b from-[#0B0B0D]/62 via-[#0B0B0D]/22 to-transparent px-4 py-2.5 safe-top safe-x sm:px-7 sm:py-4 lg:py-5">
        <button
          type="button"
          onClick={() => navigateTo('invitation')}
          className="pointer-events-auto flex flex-col items-start text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B]"
        >
          <span className="font-royal cinema-text-shadow whitespace-nowrap text-[15px] font-bold text-[#DFC79A] sm:text-xl">
            {content.brandTitle}
          </span>
          <span className="cinema-text-shadow hidden text-[11px] text-[#F1E9DA]/72 sm:block">
            {content.brandSubtitle}
          </span>
        </button>

        <div className="pointer-events-auto flex items-start gap-1.5 sm:items-center sm:gap-2.5">
          <FloatingAudioBar content={content} />
        </div>
      </header>

      {/* المشاهد الستة المتصلة */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSceneId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: transitionDuration.sceneFadeSec, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 min-h-[100dvh] w-full"
        >
          {activeSceneId === 'invitation' && (
            <Scene01Invitation
              content={content}
              onEnter={() => navigateTo('grand-hall')}
              onTriggerGateVisual={({ zoom, flood }) => {
                setZoomPush(zoom);
                setWarmFlood(flood);
              }}
            />
          )}

          {activeSceneId === 'grand-hall' && (
            <Scene02GrandHall
              content={content}
              visitedScenes={visitedScenes}
              onOpenDoor={(target) => navigateTo(target)}
              onCameraZoom={(zoom, flood) => {
                setZoomPush(zoom);
                setWarmFlood(flood);
              }}
            />
          )}

          {activeSceneId === 'past' && (
            <Scene03Past
              content={content}
              onBack={() => navigateTo('grand-hall')}
              onContinue={() => navigateTo('present')}
            />
          )}

          {activeSceneId === 'present' && (
            <Scene04Present
              content={content}
              onBack={() => navigateTo('past')}
              onContinue={() => navigateTo('future')}
            />
          )}

          {activeSceneId === 'future' && (
            <Scene05Future
              content={content}
              onBack={() => navigateTo('present')}
              onTransitionGlow={(glow, zoom) => {
                setWarmFlood(glow);
                setZoomPush(zoom);
              }}
              onContinue={() => navigateTo('final-reveal')}
            />
          )}

          {activeSceneId === 'final-reveal' && (
            <Scene06FinalReveal
              content={content}
              onCameraReveal={({ zoom, spotlight, flood, dustBoost: db }) => {
                setZoomPush(zoom);
                setSpotlightFocus(spotlight);
                setWarmFlood(flood);
                setDustBoost(db);
              }}
              onRestart={() => {
                void audioManager.switchToMainTheme();
                navigateTo('invitation');
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* مؤشر الفصول الهادئ في الأسفل */}
      <nav
        aria-label={content.ui.chapters}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-center justify-center pb-3 safe-bottom"
      >
        <div className="pointer-events-auto flex items-center gap-2">
          {SCENE_ORDER.map((s) => {
            const isActive = activeSceneId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-label={content.sceneNames[s.id]}
                onClick={() => navigateTo(s.id)}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B] ${
                  isActive
                    ? 'w-7 bg-[#C6A66B]'
                    : 'w-1.5 bg-[#F1E9DA]/30 hover:bg-[#C6A66B]/65'
                }`}
              />
            );
          })}
        </div>
      </nav>
    </main>
  );
}

export default function App() {
  return (
    <AudioProvider>
      <PalaceExperience />
    </AudioProvider>
  );
}
