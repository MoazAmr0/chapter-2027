import { AUDIO_CONFIG } from '../config/audio';
import { MUSIC_TIMELINE_CUES, type MusicCue } from '../config/musicTimeline';
import { atmosphere } from '../config/theme';

export type TrackKey = 'main' | 'final';

export type SoundtrackStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'missing'
  | 'error';

export interface AudioSnapshot {
  activeTrack: TrackKey;
  status: SoundtrackStatus;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  /** هل يدعم المتصفح تغيير مستوى الصوت برمجياً؟ (false عادةً على آيفون) */
  supportsVolumeControl: boolean;
  /** هل أوقفت الموسيقى تلقائياً بسبب إخفاء التبويب؟ */
  pausedByLifecycle: boolean;
  /** طاقة موسيقية ناعمة (0..1) للتأثيرات الهادئة */
  energy: number;
  /** دفء الترددات المنخفضة (0..1) لتوهج الثريا والشموع */
  warmth: number;
  /** الحدث الموسيقي النشط حالياً من musicTimeline.ts (للموسيقى الأساسية) */
  activeCue: MusicCue | null;
}

type SnapshotListener = (snapshot: AudioSnapshot) => void;
type CueListener = (cue: MusicCue) => void;

function detectVolumeSupport(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return false;
  try {
    const probe = document.createElement('audio');
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

/**
 * مدير الصوت المركزي — AudioManager
 * يدير مسارين متصلين بتكرار تلقائي (loop = true):
 * 1) main-theme.mp3  → المشاهد 1–5 (يبدأ عند الضغط على «ابدئي الرحلة»)
 * 2) final-theme.mp3 → المشهد 6 (يتبدّل بسلاسة عند الضغط على «افتحي الفصل الأخير»)
 * يبقى عنصر واحد فقط هو النشط والمرتبط بمشغل الواجهة في كل لحظة.
 */
class AudioManager {
  private elements: Partial<Record<TrackKey, HTMLAudioElement>> = {};
  private missingTracks: Record<TrackKey, boolean> = { main: false, final: false };
  private sourceNodes: Partial<Record<TrackKey, MediaElementAudioSourceNode>> = {};

  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;

  private rafId: number | null = null;
  private fadeRafIds: Partial<Record<TrackKey, number>> = {};
  private lifecycleAttached = false;
  private cueResetTimer: number | null = null;
  private triggeredCueIds = new Set<string>();
  private lastCueTime = 0;

  private listeners = new Set<SnapshotListener>();
  private cueListeners = new Set<CueListener>();
  private smoothedEnergy = 0;
  private smoothedWarmth = 0;
  private lastEmitTs = 0;
  private hasStartedMainInSession = false;

  private state: AudioSnapshot = {
    activeTrack: 'main',
    status: 'idle',
    isPlaying: false,
    isMuted: AUDIO_CONFIG.muteDefault,
    volume: AUDIO_CONFIG.defaultVolume,
    currentTime: 0,
    duration: 0,
    supportsVolumeControl: detectVolumeSupport(),
    pausedByLifecycle: false,
    energy: 0,
    warmth: 0,
    activeCue: null,
  };

  constructor() {
    this.attachLifecycleListeners();
  }

  private getTrackSrc(track: TrackKey): string {
    return track === 'main' ? AUDIO_CONFIG.musicSource : AUDIO_CONFIG.finalMusicSource;
  }

  private getActiveElement(): HTMLAudioElement | null {
    return this.elements[this.state.activeTrack] ?? null;
  }

  private attachLifecycleListeners(): void {
    if (
      this.lifecycleAttached ||
      typeof window === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }
    this.lifecycleAttached = true;

    const handleVisibility = () => {
      if (document.hidden && AUDIO_CONFIG.lifecycle.pauseOnHide) {
        this.pauseForLifecycle();
      }
      // لا نستأنف التشغيل تلقائياً عند العودة
    };

    const handlePageHide = () => {
      this.pauseForLifecycle();
    };

    const handleBeforeUnload = () => {
      this.pauseForLifecycle();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
  }

  private pauseForLifecycle(): void {
    this.cancelFade('main');
    this.cancelFade('final');
    let pausedAny = false;
    (['main', 'final'] as TrackKey[]).forEach((track) => {
      const el = this.elements[track];
      if (el && !el.paused) {
        el.pause();
        pausedAny = true;
      }
    });
    if (pausedAny) {
      this.state.isPlaying = false;
      this.state.pausedByLifecycle = true;
      this.state.status = 'paused';
      this.emit(true);
    }
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeCue(listener: CueListener): () => void {
    this.cueListeners.add(listener);
    return () => {
      this.cueListeners.delete(listener);
    };
  }

  private emit(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastEmitTs < 65) return;
    this.lastEmitTs = now;
    const snap = { ...this.state };
    this.listeners.forEach((fn) => fn(snap));
  }

  private syncActiveMetrics(el: HTMLAudioElement): void {
    this.state.currentTime = el.currentTime || 0;
    this.state.duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
  }

  private ensureElement(track: TrackKey): HTMLAudioElement {
    const existing = this.elements[track];
    if (existing) return existing;

    const el = new Audio();
    el.src = this.getTrackSrc(track);
    el.preload = 'metadata';
    el.loop = AUDIO_CONFIG.loop;
    el.muted = this.state.isMuted;
    el.crossOrigin = 'anonymous';
    if (this.state.supportsVolumeControl) {
      el.volume = this.state.volume;
    }

    const isCurrent = () => this.state.activeTrack === track;

    const syncDuration = () => {
      if (!isCurrent()) return;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.state.duration = el.duration;
        this.emit(true);
      }
    };

    el.addEventListener('loadedmetadata', syncDuration);
    el.addEventListener('durationchange', syncDuration);
    el.addEventListener('canplay', syncDuration);

    el.addEventListener('timeupdate', () => {
      if (!isCurrent()) return;
      const t = el.currentTime || 0;
      this.state.currentTime = t;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.state.duration = el.duration;
      }
      if (track === 'main') {
        if (t < this.lastCueTime - 1.2) {
          this.triggeredCueIds.clear();
        }
        this.lastCueTime = t;
        this.evaluateCues(t);
      }
      this.emit();
    });

    el.addEventListener('playing', () => {
      if (!isCurrent()) return;
      this.state.isPlaying = true;
      this.state.pausedByLifecycle = false;
      this.state.status = 'playing';
      this.emit(true);
    });

    el.addEventListener('pause', () => {
      if (!isCurrent()) return;
      if (!el.ended) {
        this.state.isPlaying = false;
        if (this.state.status === 'playing' || this.state.status === 'loading') {
          this.state.status = 'paused';
        }
        this.emit(true);
      }
    });

    el.addEventListener('ended', () => {
      if (!isCurrent()) return;
      // عند تفعيل loop: true لا يحدث ended عادةً، ويُحفظ هذا الجزء كحماية احتياطية
      if (!el.loop) {
        this.cancelFade(track);
        this.state.isPlaying = false;
        this.state.status = 'ended';
        this.state.currentTime = this.state.duration || el.currentTime || 0;
        this.smoothedEnergy = 0;
        this.smoothedWarmth = 0;
        this.state.energy = 0;
        this.state.warmth = 0;
        this.emit(true);
      }
    });

    el.addEventListener('error', () => {
      this.missingTracks[track] = true;
      if (!isCurrent()) return;
      this.cancelFade(track);
      this.state.isPlaying = false;
      this.state.status = 'missing';
      this.emit(true);
    });

    this.elements[track] = el;
    return el;
  }

  private ensureAnalyser(track: TrackKey, el: HTMLAudioElement): void {
    if (typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.9;
        analyser.connect(ctx.destination);
        this.ctx = ctx;
        this.analyser = analyser;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      if (!this.sourceNodes[track] && this.analyser) {
        const source = this.ctx.createMediaElementSource(el);
        source.connect(this.analyser);
        this.sourceNodes[track] = source;
      }
    } catch {
      // في حال قيّد المتصفح ربط Web Audio يستمر الصوت عبر عنصر HTML Audio الأصلي
    }
  }

  private evaluateCues(currentTime: number): void {
    for (const cue of MUSIC_TIMELINE_CUES) {
      if (!cue.enabled) continue;
      if (this.triggeredCueIds.has(cue.id)) continue;
      if (currentTime >= cue.timestamp && currentTime - cue.timestamp < 1.8) {
        this.triggeredCueIds.add(cue.id);
        this.state.activeCue = cue;
        this.cueListeners.forEach((fn) => fn(cue));
        this.emit(true);

        if (this.cueResetTimer) window.clearTimeout(this.cueResetTimer);
        this.cueResetTimer = window.setTimeout(() => {
          if (this.state.activeCue?.id === cue.id) {
            this.state.activeCue = null;
            this.emit(true);
          }
        }, Math.max(1000, cue.durationSec * 1000));
      }
    }
  }

  private startReactivityLoop(): void {
    if (this.rafId !== null) return;
    const bins = new Uint8Array(128);

    const tick = () => {
      this.rafId = window.requestAnimationFrame(tick);
      if (document.hidden) return;

      let rawEnergy = 0;
      let rawWarmth = 0;
      const strength = atmosphere.musicReactivityStrength;

      if (this.state.isPlaying && !this.state.isMuted && this.analyser) {
        this.analyser.getByteFrequencyData(bins);
        let lowSum = 0;
        let midSum = 0;
        for (let i = 0; i < 12; i++) lowSum += bins[i];
        for (let i = 12; i < 40; i++) midSum += bins[i];
        rawWarmth = (lowSum / (12 * 255)) * strength;
        rawEnergy = ((lowSum / 12 + midSum / 28) / 510) * strength;
      }

      this.smoothedWarmth += (rawWarmth - this.smoothedWarmth) * 0.04;
      this.smoothedEnergy += (rawEnergy - this.smoothedEnergy) * 0.045;

      if (
        Math.abs(this.state.energy - this.smoothedEnergy) > 0.002 ||
        Math.abs(this.state.warmth - this.smoothedWarmth) > 0.002
      ) {
        this.state.energy = this.smoothedEnergy;
        this.state.warmth = this.smoothedWarmth;
        this.emit();
      }
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private cancelFade(track: TrackKey): void {
    const id = this.fadeRafIds[track];
    if (id !== undefined) {
      window.cancelAnimationFrame(id);
      delete this.fadeRafIds[track];
    }
  }

  private runFadeIn(track: TrackKey, el: HTMLAudioElement): void {
    if (!this.state.supportsVolumeControl) return;
    this.cancelFade(track);
    const startVol = Math.min(this.state.volume, AUDIO_CONFIG.fadeInStartVolume);
    const targetVol = this.state.volume;
    const duration = Math.max(400, AUDIO_CONFIG.fadeInMs);
    const startTime = performance.now();
    el.volume = startVol;

    const step = () => {
      if (this.state.activeTrack !== track || el.paused || this.state.isMuted) {
        delete this.fadeRafIds[track];
        return;
      }
      const progress = Math.min(1, (performance.now() - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 2.2);
      el.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
      if (progress < 1) {
        this.fadeRafIds[track] = window.requestAnimationFrame(step);
      } else {
        delete this.fadeRafIds[track];
      }
    };
    this.fadeRafIds[track] = window.requestAnimationFrame(step);
  }

  private fadeOutAndPause(track: TrackKey): void {
    const el = this.elements[track];
    if (!el || el.paused) return;
    this.cancelFade(track);

    if (!this.state.supportsVolumeControl || this.state.isMuted) {
      el.pause();
      return;
    }

    const startVol = el.volume;
    const duration = Math.max(300, AUDIO_CONFIG.fadeOutMs);
    const startTime = performance.now();

    const step = () => {
      if (this.state.activeTrack === track || el.paused) {
        delete this.fadeRafIds[track];
        return;
      }
      const progress = Math.min(1, (performance.now() - startTime) / duration);
      const eased = Math.pow(1 - progress, 1.8);
      el.volume = Math.max(0, Math.min(1, startVol * eased));
      if (progress < 1) {
        this.fadeRafIds[track] = window.requestAnimationFrame(step);
      } else {
        el.pause();
        el.volume = this.state.volume;
        delete this.fadeRafIds[track];
      }
    };
    this.fadeRafIds[track] = window.requestAnimationFrame(step);
  }

  /** قراءة المدة الحقيقية فقط دون بدء التشغيل إطلاقاً */
  preloadMetadata(): void {
    if (!this.elements.main && !this.missingTracks.main) {
      const mainEl = this.ensureElement('main');
      mainEl.load();
    }
    if (!this.elements.final && !this.missingTracks.final) {
      const finalEl = this.ensureElement('final');
      finalEl.load();
    }
  }

  /**
   * تُستدعى عند ضغط المستخدمة على زر «ابدئي الرحلة» في شاشة الدعوة الأولى.
   * تبدأ الموسيقى الأساسية من الثانية صفر مع Fade-in ناعم وتكرار تلقائي.
   */
  async startFromZeroWithFadeIn(): Promise<void> {
    if (this.hasStartedMainInSession && this.state.activeTrack === 'main') {
      return;
    }

    this.state.activeTrack = 'main';
    this.state.activeCue = null;

    if (this.missingTracks.main) {
      this.state.isPlaying = false;
      this.state.status = 'missing';
      this.emit(true);
      return;
    }

    this.hasStartedMainInSession = true;
    this.fadeOutAndPause('final');

    const el = this.ensureElement('main');
    el.loop = AUDIO_CONFIG.loop;
    el.muted = this.state.isMuted;
    this.triggeredCueIds.clear();
    this.lastCueTime = 0;
    try {
      el.currentTime = 0;
    } catch {
      // قد يرفض المتصفح تعيين currentTime قبل loadedmetadata
    }
    this.syncActiveMetrics(el);
    this.state.pausedByLifecycle = false;
    this.ensureAnalyser('main', el);
    this.startReactivityLoop();
    this.state.status = 'loading';
    this.emit(true);

    if (this.state.supportsVolumeControl) {
      el.volume = Math.min(this.state.volume, AUDIO_CONFIG.fadeInStartVolume);
    }

    try {
      await el.play();
      this.state.isPlaying = true;
      this.state.status = 'playing';
      this.runFadeIn('main', el);
      this.evaluateCues(0);
    } catch (err) {
      this.hasStartedMainInSession = false;
      this.state.isPlaying = false;
      const msg = err instanceof Error ? err.message : '';
      if (this.missingTracks.main || el.error || msg.toLowerCase().includes('not supported')) {
        this.state.status = 'missing';
      } else {
        this.state.status = 'error';
      }
    }
    this.emit(true);
  }

  /**
   * تُستدعى عند ضغط المستخدمة على زر «افتحي الفصل الأخير».
   * تُخفِض صوت الموسيقى الأساسية بنعومة وتوقفها، وتُشغّل موسيقى الفصل الأخير (loop = true).
   */
  async switchToFinalTheme(): Promise<void> {
    if (this.state.activeTrack === 'final' && this.state.isPlaying) {
      return;
    }

    this.state.activeTrack = 'final';
    this.state.activeCue = null;
    if (this.cueResetTimer) {
      window.clearTimeout(this.cueResetTimer);
      this.cueResetTimer = null;
    }

    this.fadeOutAndPause('main');

    if (this.missingTracks.final) {
      this.state.isPlaying = false;
      this.state.currentTime = 0;
      this.state.duration = 0;
      this.state.status = 'missing';
      this.emit(true);
      return;
    }

    const el = this.ensureElement('final');
    el.loop = AUDIO_CONFIG.loop;
    el.muted = this.state.isMuted;
    try {
      el.currentTime = 0;
    } catch {
      // تجاهل
    }
    this.syncActiveMetrics(el);
    this.state.pausedByLifecycle = false;
    this.ensureAnalyser('final', el);
    this.startReactivityLoop();
    this.state.status = 'loading';
    this.emit(true);

    if (this.state.supportsVolumeControl) {
      el.volume = Math.min(this.state.volume, AUDIO_CONFIG.fadeInStartVolume);
    }

    try {
      await el.play();
      this.state.isPlaying = true;
      this.state.status = 'playing';
      this.runFadeIn('final', el);
    } catch (err) {
      this.state.isPlaying = false;
      const msg = err instanceof Error ? err.message : '';
      if (this.missingTracks.final || el.error || msg.toLowerCase().includes('not supported')) {
        this.state.status = 'missing';
      } else {
        this.state.status = 'error';
      }
    }
    this.emit(true);
  }

  /**
   * عند إعادة الرحلة من البداية من شاشة النهاية:
   * نعود بسلاسة إلى الموسيقى الأساسية (main-theme.mp3) دون تعطيل أي مشهد.
   */
  async switchToMainTheme(): Promise<void> {
    if (this.state.activeTrack === 'main') {
      return;
    }
    this.hasStartedMainInSession = false;
    await this.startFromZeroWithFadeIn();
  }

  /** استكمال التشغيل يدوياً للموسيقى النشطة حالياً من موضع توقفها */
  async play(): Promise<void> {
    const track = this.state.activeTrack;
    if (this.missingTracks[track]) {
      this.state.status = 'missing';
      this.emit(true);
      return;
    }
    const el = this.ensureElement(track);
    el.loop = AUDIO_CONFIG.loop;
    el.muted = this.state.isMuted;
    this.ensureAnalyser(track, el);
    this.startReactivityLoop();
    this.state.pausedByLifecycle = false;
    if (this.state.supportsVolumeControl) {
      el.volume = this.state.volume;
    }
    try {
      await el.play();
      if (track === 'main') {
        this.hasStartedMainInSession = true;
      }
      this.state.isPlaying = true;
      this.state.status = 'playing';
      this.syncActiveMetrics(el);
    } catch {
      this.state.isPlaying = false;
      this.state.status = el.error ? 'missing' : 'error';
    }
    this.emit(true);
  }

  pause(): void {
    const track = this.state.activeTrack;
    this.cancelFade(track);
    const el = this.getActiveElement();
    if (!el) return;
    el.pause();
    this.state.isPlaying = false;
    this.state.status = el.ended ? 'ended' : 'paused';
    this.emit(true);
  }

  togglePlay(): void {
    if (this.state.isPlaying) {
      this.pause();
    } else {
      void this.play();
    }
  }

  toggleMute(): void {
    this.state.isMuted = !this.state.isMuted;
    (['main', 'final'] as TrackKey[]).forEach((track) => {
      const el = this.elements[track];
      if (el) {
        el.muted = this.state.isMuted;
      }
    });
    this.emit(true);
  }

  setVolume(nextVolume: number): void {
    if (!this.state.supportsVolumeControl) return;
    this.cancelFade(this.state.activeTrack);
    const clamped = Math.max(0, Math.min(1, nextVolume));
    this.state.volume = clamped;
    if (clamped > 0 && this.state.isMuted) {
      this.state.isMuted = false;
    }
    const activeEl = this.getActiveElement();
    if (activeEl) {
      activeEl.muted = this.state.isMuted;
      activeEl.volume = clamped;
    }
    this.emit(true);
  }

  seekTo(seconds: number): void {
    const el = this.getActiveElement();
    if (!el || !Number.isFinite(this.state.duration) || this.state.duration <= 0) return;
    const clamped = Math.max(0, Math.min(this.state.duration, seconds));
    el.currentTime = clamped;
    this.state.currentTime = clamped;
    if (this.state.activeTrack === 'main') {
      this.lastCueTime = clamped;
      MUSIC_TIMELINE_CUES.forEach((cue) => {
        if (cue.timestamp >= clamped) {
          this.triggeredCueIds.delete(cue.id);
        }
      });
    }
    if (this.state.status === 'ended' && clamped < this.state.duration - 0.5) {
      this.state.status = 'paused';
    }
    this.emit(true);
  }
}

export const audioManager = new AudioManager();
