import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { CAMERA_PRESETS, getViewportProfile, type ViewportProfile } from '../camera/cameraPresets';
import { cameraTiming, transitionDuration } from '../config/scenes';
import type { SceneMeta } from '../types/palace';

interface CinematicStageProps {
  scene: SceneMeta;
  parallaxX: number;
  parallaxY: number;
  zoomPush?: number;
  warmFlood?: number;
  spotlightFocus?: number;
  dimLevel?: number;
  audioWarmth?: number;
  audioEnergy?: number;
  cueLighting?: number;
}

export function CinematicStage({
  scene,
  parallaxX,
  parallaxY,
  zoomPush = 0,
  warmFlood = 0,
  spotlightFocus = 0,
  dimLevel = 0.34,
  audioWarmth = 0,
  audioEnergy = 0,
  cueLighting = 1,
}: CinematicStageProps) {
  const [profile, setProfile] = useState<ViewportProfile>(() =>
    typeof window !== 'undefined'
      ? getViewportProfile(window.innerWidth, window.innerHeight)
      : 'desktop'
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [scene.image]);

  useEffect(() => {
    const onResize = () => {
      setProfile(getViewportProfile(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const preset = CAMERA_PRESETS[scene.id][profile];
  const tx = parallaxX * -cameraTiming.parallaxStrengthDesktopPx + preset.driftX * 10;
  const ty = parallaxY * -cameraTiming.parallaxStrengthVerticalPx + preset.driftY * 10;

  // استجابة بصرية ناعمة جداً لطاقة الموسيقى ونبضات الجدول الزمني دون وميض أو تشتيت
  const clampedCue = Math.max(0.85, Math.min(1.45, cueLighting));
  const cueBrightnessDelta = (clampedCue - 1) * 0.22;
  const lightOpacityBoost = Math.min(0.42, audioWarmth * 0.26 + Math.max(0, clampedCue - 1) * 0.35);
  const plateBrightness = Math.max(
    0.9,
    Math.min(1.16, 1 + audioEnergy * 0.08 + cueBrightnessDelta)
  );
  const subtleAudioScale = audioWarmth * 0.012;

  return (
    <div className="pointer-events-none fixed inset-0 z-0 h-[100dvh] w-full overflow-hidden bg-[#0B0B0D]">
      <motion.div
        key={scene.id}
        initial={{ opacity: 0, scale: preset.initialScale + 0.04 }}
        animate={{
          opacity: 1,
          scale: preset.settledScale + zoomPush + subtleAudioScale,
        }}
        exit={{ opacity: 0, scale: preset.settledScale + 0.05 }}
        transition={{
          opacity: { duration: transitionDuration.backdropFadeSec, ease: [0.22, 1, 0.36, 1] },
          scale: {
            duration: zoomPush > 0 ? cameraTiming.pushDollyDurationSec : cameraTiming.settledDollyDurationSec,
            ease: [0.16, 1, 0.3, 1],
          },
        }}
        className="absolute inset-[-3%] will-change-transform"
        style={{
          transform: `translate3d(${tx}px, ${ty}px, 0)`,
          filter: `brightness(${plateBrightness.toFixed(3)})`,
          transition: 'filter 600ms ease-out',
        }}
      >
        {!imgFailed ? (
          <img
            src={scene.image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full select-none object-cover"
            style={{ objectPosition: preset.objectPosition }}
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_50%_35%,#30231B_0%,#171719_52%,#0B0B0D_100%)]" />
        )}
      </motion.div>

      {/* إضاءة محيطية متناسقة مع كل مشهد */}
      {scene.lightingMood === 'night-gold' && (
        <div
          aria-hidden="true"
          className="animate-shaft absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_62%,rgba(198,166,107,0.22)_0%,transparent_72%)] transition-opacity duration-700"
          style={{ opacity: Math.min(1, 0.65 + lightOpacityBoost) }}
        />
      )}

      {(scene.lightingMood === 'grand-amber' || scene.lightingMood === 'ballroom-gold') && (
        <div
          aria-hidden="true"
          className="animate-candle absolute inset-0 bg-[radial-gradient(ellipse_64%_46%_at_50%_18%,rgba(246,222,166,0.26)_0%,transparent_72%)] transition-opacity duration-700"
          style={{ opacity: Math.min(1, 0.6 + lightOpacityBoost * 1.1) }}
        />
      )}

      {scene.lightingMood === 'library-warm' && (
        <div
          aria-hidden="true"
          className="animate-candle absolute inset-0 bg-[radial-gradient(ellipse_48%_52%_at_22%_68%,rgba(235,176,84,0.28)_0%,transparent_65%),radial-gradient(ellipse_38%_48%_at_38%_28%,rgba(104,138,186,0.16)_0%,transparent_70%)] transition-opacity duration-700"
          style={{ opacity: Math.min(1, 0.7 + lightOpacityBoost * 0.9) }}
        />
      )}

      {scene.lightingMood === 'moon-silver' && (
        <div
          aria-hidden="true"
          className="animate-shaft absolute inset-0 bg-[radial-gradient(ellipse_48%_58%_at_64%_22%,rgba(202,220,250,0.25)_0%,transparent_65%),radial-gradient(ellipse_60%_38%_at_50%_88%,rgba(198,166,107,0.16)_0%,transparent_70%)] transition-opacity duration-700"
          style={{ opacity: Math.min(1, 0.65 + lightOpacityBoost * 0.9) }}
        />
      )}

      {scene.lightingMood === 'sanctuary-gold' && (
        <div
          aria-hidden="true"
          className="animate-candle absolute inset-0 bg-[linear-gradient(180deg,rgba(246,220,162,0.28)_0%,rgba(198,166,107,0.16)_48%,rgba(11,11,13,0.18)_100%)] transition-opacity duration-700"
          style={{ opacity: Math.min(1, 0.68 + lightOpacityBoost * 1.1) }}
        />
      )}

      {/* توهّج ذهبي عابر عند فتح البوابة أو الانتقال للنهاية */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-opacity duration-[1600ms] ease-out"
        style={{
          opacity: Math.min(0.82, warmFlood + lightOpacityBoost * 0.2),
          background:
            'radial-gradient(ellipse 65% 65% at 50% 52%, rgba(246, 224, 173, 0.72) 0%, rgba(198, 166, 107, 0.28) 42%, rgba(11, 11, 13, 0.1) 82%)',
        }}
      />

      {/* تركيز إضاءة مسرحية هادئة عند فتح الكتاب النهائي */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-opacity duration-[1400ms] ease-out"
        style={{
          opacity: spotlightFocus,
          background:
            'radial-gradient(ellipse 36% 42% at 50% 44%, rgba(245, 226, 180, 0.12) 0%, rgba(11, 11, 13, 0.56) 62%, rgba(11, 11, 13, 0.88) 100%)',
        }}
      />

      {/* طبقة تعتيم متوازنة لوضوح النصوص العربية */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background: `linear-gradient(180deg, rgba(11,11,13,${Math.min(0.68, dimLevel + 0.18)}) 0%, rgba(11,11,13,${Math.max(0.18, dimLevel - 0.12)}) 38%, rgba(11,11,13,${Math.min(0.76, dimLevel + 0.22)}) 100%)`,
        }}
      />

      <div aria-hidden="true" className="cinema-vignette absolute inset-0" />
    </div>
  );
}
