import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { audioManager, type AudioSnapshot } from './AudioManager';
import { AUDIO_CONFIG } from '../config/audio';

const INITIAL_SNAPSHOT: AudioSnapshot = {
  activeTrack: 'main',
  status: 'idle',
  isPlaying: false,
  isMuted: AUDIO_CONFIG.muteDefault,
  volume: AUDIO_CONFIG.defaultVolume,
  currentTime: 0,
  duration: 0,
  supportsVolumeControl: true,
  pausedByLifecycle: false,
  energy: 0,
  warmth: 0,
  activeCue: null,
};

const AudioContextValue = createContext<AudioSnapshot>(INITIAL_SNAPSHOT);

export function AudioProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AudioSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    audioManager.preloadMetadata();
    return audioManager.subscribe(setSnapshot);
  }, []);

  return <AudioContextValue.Provider value={snapshot}>{children}</AudioContextValue.Provider>;
}

export function useAudio(): AudioSnapshot {
  return useContext(AudioContextValue);
}

/** تنسيق الوقت بصيغة دقائق:ثوانٍ حقيقية (مثال: 00:13 / 00:40) */
export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
