import type { SceneId } from '../types/palace';

export interface CameraPreset {
  objectPosition: string;
  initialScale: number;
  settledScale: number;
  driftX: number;
  driftY: number;
}

export type ViewportProfile = 'mobile-portrait' | 'mobile-landscape' | 'tablet' | 'desktop';

export function getViewportProfile(width: number, height: number): ViewportProfile {
  if (width >= 1024) return 'desktop';
  if (width > height && height <= 520) return 'mobile-landscape';
  if (width >= 700) return 'tablet';
  return 'mobile-portrait';
}

export const CAMERA_PRESETS: Record<SceneId, Record<ViewportProfile, CameraPreset>> = {
  invitation: {
    desktop: { objectPosition: '50% 42%', initialScale: 1.09, settledScale: 1.03, driftX: 0, driftY: -0.5 },
    tablet: { objectPosition: '50% 40%', initialScale: 1.08, settledScale: 1.03, driftX: 0, driftY: 0 },
    'mobile-landscape': { objectPosition: '50% 38%', initialScale: 1.07, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '50% 42%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
  },
  'grand-hall': {
    desktop: { objectPosition: '50% 50%', initialScale: 1.08, settledScale: 1.02, driftX: 0, driftY: 0 },
    tablet: { objectPosition: '50% 48%', initialScale: 1.07, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-landscape': { objectPosition: '50% 48%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '50% 50%', initialScale: 1.05, settledScale: 1.01, driftX: 0, driftY: 0 },
  },
  past: {
    desktop: { objectPosition: '46% 52%', initialScale: 1.08, settledScale: 1.03, driftX: -0.8, driftY: 0 },
    tablet: { objectPosition: '44% 52%', initialScale: 1.07, settledScale: 1.02, driftX: -0.4, driftY: 0 },
    'mobile-landscape': { objectPosition: '45% 50%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '36% 56%', initialScale: 1.05, settledScale: 1.01, driftX: 0, driftY: 0 },
  },
  present: {
    desktop: { objectPosition: '50% 46%', initialScale: 1.09, settledScale: 1.03, driftX: 0.6, driftY: -0.4 },
    tablet: { objectPosition: '50% 45%', initialScale: 1.07, settledScale: 1.02, driftX: 0.3, driftY: 0 },
    'mobile-landscape': { objectPosition: '50% 44%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '46% 48%', initialScale: 1.05, settledScale: 1.02, driftX: 0, driftY: 0 },
  },
  future: {
    desktop: { objectPosition: '50% 48%', initialScale: 1.09, settledScale: 1.03, driftX: 0, driftY: 0.3 },
    tablet: { objectPosition: '50% 46%', initialScale: 1.07, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-landscape': { objectPosition: '50% 45%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '50% 46%', initialScale: 1.05, settledScale: 1.02, driftX: 0, driftY: 0 },
  },
  'final-reveal': {
    desktop: { objectPosition: '50% 48%', initialScale: 1.1, settledScale: 1.03, driftX: 0, driftY: -0.6 },
    tablet: { objectPosition: '50% 46%', initialScale: 1.08, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-landscape': { objectPosition: '50% 44%', initialScale: 1.06, settledScale: 1.02, driftX: 0, driftY: 0 },
    'mobile-portrait': { objectPosition: '50% 46%', initialScale: 1.05, settledScale: 1.01, driftX: 0, driftY: 0 },
  },
};
