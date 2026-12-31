import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { audioManager } from '../audio/AudioManager';
import { formatAudioTime, useAudio } from '../audio/AudioProvider';
import { AUDIO_CONFIG } from '../config/audio';
import type { PalaceContent } from '../types/palace';

interface FloatingAudioBarProps {
  content: PalaceContent;
}

/** أيقونات SVG نحيفة ومصمّمة بدقة متناهية لتناسب هوية القصر والفضاء */
function PlayThinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[12px] w-[12px] translate-x-[0.5px] sm:h-[15px] sm:w-[15px]"
      aria-hidden="true"
    >
      <path
        d="M8.5 6.4L17.4 12L8.5 17.6V6.4Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PauseThinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[12px] w-[12px] sm:h-[15px] sm:w-[15px]"
      aria-hidden="true"
    >
      <path
        d="M9 6.75V17.25M15 6.75V17.25"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VolumeThinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[12.5px] w-[12.5px] sm:h-[15px] sm:w-[15px]"
      aria-hidden="true"
    >
      <path
        d="M11.2 6.8L7.4 10H4.5C4.22 10 4 10.22 4 10.5V13.5C4 13.78 4.22 14 4.5 14H7.4L11.2 17.2C11.52 17.47 12 17.24 12 16.82V7.18C12 6.76 11.52 6.53 11.2 6.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M15.1 9.6C16.1 10.6 16.1 13.4 15.1 14.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M17.8 7.5C19.8 9.6 19.8 14.4 17.8 16.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeOpacity="0.68"
      />
    </svg>
  );
}

function MuteThinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-[12.5px] w-[12.5px] sm:h-[15px] sm:w-[15px]"
      aria-hidden="true"
    >
      <path
        d="M11.2 6.8L7.4 10H4.5C4.22 10 4 10.22 4 10.5V13.5C4 13.78 4.22 14 4.5 14H7.4L11.2 17.2C11.52 17.47 12 17.24 12 16.82V7.18C12 6.76 11.52 6.53 11.2 6.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 9.8L19.5 14.2M19.5 9.8L15.5 14.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FullscreenEnterThinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[13.5px] w-[13.5px]" aria-hidden="true">
      <path
        d="M8.5 4.75H5.75C5.2 4.75 4.75 5.2 4.75 5.75V8.5M15.5 4.75H18.25C18.8 4.75 19.25 5.2 19.25 5.75V8.5M19.25 15.5V18.25C19.25 18.8 18.8 19.25 18.25 19.25H15.5M4.75 15.5V18.25C4.75 18.8 5.2 19.25 5.75 19.25H8.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FullscreenExitThinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[13.5px] w-[13.5px]" aria-hidden="true">
      <path
        d="M4.75 8.5H7.5C8.05 8.5 8.5 8.05 8.5 7.5V4.75M19.25 8.5H16.5C15.95 8.5 15.5 8.05 15.5 7.5V4.75M15.5 19.25V16.5C15.5 15.95 15.95 15.5 16.5 15.5H19.25M8.5 19.25V16.5C8.5 15.95 8.05 15.5 7.5 15.5H4.75"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * وحدة تحكم صوتية مصغّرة (Mini Audio Console) عصرية وفائقة الأناقة
 * تعمل بنفس الكفاءة والتصميم مع الصوت الأول (main-theme.mp3) والصوت الثاني (final-theme.mp3)
 * مع مؤشر موجات صوتية ذهبي حي، شريط تقدم دقيق بمؤشر مضيء، ووقت رقمي متناسق.
 */
export function FloatingAudioBar({ content }: FloatingAudioBarProps) {
  const audio = useAudio();
  const labels = content.audioLabels;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supportsFullscreen, setSupportsFullscreen] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);

  useEffect(() => {
    const doc = document as Document & {
      webkitFullscreenEnabled?: boolean;
      webkitFullscreenElement?: Element | null;
    };
    setSupportsFullscreen(Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled));

    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  useEffect(() => {
    if (audio.status === 'missing' || audio.status === 'error') {
      setShowNotice(true);
      const t = window.setTimeout(() => setShowNotice(false), 4500);
      return () => window.clearTimeout(t);
    }
    setShowNotice(false);
  }, [audio.status]);

  const toggleFullscreen = async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void>;
      webkitFullscreenElement?: Element | null;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
      }
    } catch {
      // تجاهل الرفض في الأجهزة أو الإطارات المقيدة
    }
  };

  const hasRealDuration = Number.isFinite(audio.duration) && audio.duration > 0;
  const effectiveRatio =
    scrubRatio !== null
      ? scrubRatio
      : hasRealDuration
        ? Math.max(0, Math.min(1, audio.currentTime / audio.duration))
        : 0;
  const displayTime =
    scrubRatio !== null && hasRealDuration ? scrubRatio * audio.duration : audio.currentTime;

  const isEffectivelyMuted =
    audio.isMuted || (audio.supportsVolumeControl && audio.volume === 0);
  const isAnimatingWave = audio.isPlaying && !isEffectivelyMuted;

  const getRatioFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handleTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasRealDuration) return;
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = getRatioFromClientX(e.clientX);
    setScrubRatio(ratio);
  };

  const handleTrackPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current || !hasRealDuration) return;
    setScrubRatio(getRatioFromClientX(e.clientX));
  };

  const handleTrackPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    if (hasRealDuration) {
      const ratio = getRatioFromClientX(e.clientX);
      audioManager.seekTo(ratio * audio.duration);
    }
    setScrubRatio(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const restHeights = [0.28, 0.42, 0.3, 0.22];

  return (
    <div role="group" aria-label={labels.playerLabel} className="relative flex flex-col items-end">
      {/* Mini Audio Console — سطر واحد فائق الدمج على الموبايل وفخم على التابلت واللابتوب */}
      <div
        className="flex flex-row items-center gap-1 rounded-full border border-[rgba(212,175,55,0.25)] bg-[#06070B]/74 px-1.5 py-[3px] backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,243,214,0.06)] transition-colors duration-300 hover:border-[rgba(212,175,55,0.38)] sm:gap-2 sm:px-2.5 sm:py-1"
      >
        {/* مجموعة التحكم الأساسية: تشغيل/إيقاف + موجات حية + كتم + صوت + ملء الشاشة */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => audioManager.togglePlay()}
              aria-label={audio.isPlaying ? labels.pause : labels.play}
              title={audio.isPlaying ? labels.pause : labels.play}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-[rgba(212,175,55,0.28)] bg-[rgba(212,175,55,0.08)] text-[#E6CE9B] transition duration-200 hover:border-[rgba(223,199,154,0.6)] hover:bg-[rgba(212,175,55,0.16)] hover:text-[#FFF3D8] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B]/70 sm:h-8 sm:w-8"
            >
              {audio.isPlaying ? <PauseThinIcon /> : <PlayThinIcon />}
            </button>

            {/* مؤشر موجات صوتية حي ومصغّر (4 أعمدة ذهبية دقيقة) */}
            <div
              aria-hidden="true"
              className="flex h-3 w-[12px] items-end justify-between px-[0.5px] sm:h-4 sm:w-[18px] sm:px-[1px]"
              dir="ltr"
            >
              {[1, 2, 3, 4].map((bar, idx) => (
                <span
                  key={bar}
                  className={`eq-bar h-2.5 w-[1.5px] rounded-full bg-gradient-to-t from-[#9C7C38] via-[#D4AF37] to-[#F5E7C6] sm:h-3.5 sm:w-[2px] ${
                    isAnimatingWave ? `eq-bar-playing-${bar}` : ''
                  }`}
                  style={
                    isAnimatingWave
                      ? undefined
                      : { transform: `scaleY(${restHeights[idx]})`, opacity: 0.42 }
                  }
                />
              ))}
            </div>
          </div>

          {/* كتم / إلغاء الكتم */}
          <button
            type="button"
            onClick={() => audioManager.toggleMute()}
            aria-label={audio.isMuted ? labels.unmute : labels.mute}
            title={audio.isMuted ? labels.unmute : labels.mute}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#E8DAC0]/82 transition duration-200 hover:bg-[rgba(212,175,55,0.12)] hover:text-[#F8E7BE] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B]/70 sm:h-8 sm:w-8"
          >
            {isEffectivelyMuted ? <MuteThinIcon /> : <VolumeThinIcon />}
          </button>

          {/* شريط التحكم في مستوى الصوت — يُخفى تلقائياً على iPhone / iOS */}
          {AUDIO_CONFIG.playerSettings.showVolumeWhenSupported && audio.supportsVolumeControl && (
            <div className="hidden items-center px-1 md:flex" dir="ltr">
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={audio.isMuted ? 0 : audio.volume}
                onChange={(e) => audioManager.setVolume(parseFloat(e.target.value))}
                aria-label={labels.volume}
                className="palace-slider w-14 lg:w-16"
              />
            </div>
          )}

          {/* ملء الشاشة (أنيق وصغير على الشاشات الأكبر) */}
          {AUDIO_CONFIG.playerSettings.showFullscreenWhenSupported && supportsFullscreen && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? labels.exitFullscreen : labels.fullscreen}
              title={isFullscreen ? labels.exitFullscreen : labels.fullscreen}
              className="hidden h-7 w-7 items-center justify-center rounded-full text-[#DFC79A]/70 transition duration-200 hover:bg-[rgba(212,175,55,0.12)] hover:text-[#F8E7BE] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A66B]/70 sm:flex"
            >
              {isFullscreen ? <FullscreenExitThinIcon /> : <FullscreenEnterThinIcon />}
            </button>
          )}
        </div>

        {/* فاصل عمودي رفيع جداً */}
        {AUDIO_CONFIG.playerSettings.showProgressBar && (
          <span
            aria-hidden="true"
            className="h-3 w-px bg-[rgba(212,175,55,0.2)] sm:h-4"
          />
        )}

        {/* شريط التقدّم الدقيق والوقت الرقمي المدمج */}
        {AUDIO_CONFIG.playerSettings.showProgressBar && (
          <div dir="ltr" className="flex items-center gap-1.5 pe-1 sm:gap-2.5 sm:px-1.5 sm:pe-1.5">
            <div
              ref={trackRef}
              role="progressbar"
              aria-label={labels.progress}
              aria-valuenow={Math.round(effectiveRatio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerEnd}
              onPointerCancel={handleTrackPointerEnd}
              className={`group/bar relative flex h-4 w-[42px] touch-none items-center sm:h-5 sm:w-[88px] md:w-[104px] ${
                hasRealDuration ? 'cursor-pointer' : 'cursor-default opacity-45'
              }`}
            >
              <div className="relative h-[2px] w-full rounded-full bg-[rgba(241,233,218,0.18)] transition-[height] duration-200 group-hover/bar:h-[3.5px]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#8A6D32] via-[#D4AF37] to-[#F7E9C8]"
                  style={{ width: `${effectiveRatio * 100}%` }}
                />
              </div>

              {hasRealDuration && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFF5DE] shadow-[0_0_7px_rgba(223,199,154,0.95),0_0_2px_rgba(255,255,255,0.9)] transition-transform duration-150 group-hover/bar:scale-[1.35] sm:h-[7px] sm:w-[7px]"
                  style={{ left: `${effectiveRatio * 100}%` }}
                />
              )}
            </div>

            <span className="whitespace-nowrap font-mono text-[9.5px] tracking-[0.02em] text-[#EFE3C8]/88 tabular-nums sm:text-[10.5px] sm:tracking-[0.04em]">
              {hasRealDuration
                ? `${formatAudioTime(displayTime)} / ${formatAudioTime(audio.duration)}`
                : `${formatAudioTime(displayTime)} / --:--`}
            </span>
          </div>
        )}
      </div>

      {/* تنبيه عربي لطيف في حال عدم وجود الملف أو خطأ في التحميل */}
      {showNotice && (
        <div
          role="status"
          className="mt-2 max-w-[230px] rounded-xl border border-[rgba(212,175,55,0.28)] bg-[#08080D]/92 px-3 py-2 text-center text-[11px] leading-relaxed text-[#F1E9DA]/88 backdrop-blur-md shadow-lg"
        >
          {audio.status === 'missing'
            ? audio.activeTrack === 'final'
              ? labels.missingFinalFileMessage
              : labels.missingFileMessage
            : labels.loadErrorMessage}
        </div>
      )}

      {/* إشعار Tooltip مدمج وناعم عند إيقاف الموسيقى تلقائياً بعد مغادرة التبويب */}
      {!showNotice && audio.pausedByLifecycle && !audio.isPlaying && (
        <div
          role="status"
          className="relative mt-1 max-w-[180px] rounded-full border border-[rgba(212,175,55,0.22)] bg-[#06070B]/84 px-2.5 py-0.5 text-center text-[9.5px] leading-tight tracking-[0.01em] text-[#DFC79A]/88 backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.48)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[3px] left-5 h-1.5 w-1.5 rotate-45 border-l border-t border-[rgba(212,175,55,0.24)] bg-[#06070B]/90"
          />
          توقّفت مؤقتاً — اضغطي للتشغيل
        </div>
      )}
    </div>
  );
}
