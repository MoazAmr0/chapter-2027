import { useEffect, useRef } from 'react';
import { atmosphere } from '../config/theme';

interface AtmosphereEffectsProps {
  /** طاقة الموسيقى الناعمة (0..1) */
  audioEnergy?: number;
  /** مضاعف كثافة/توهج الجزيئات الذهبية من جدول المزامنة */
  bokehBoost?: number;
  isMobile: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

interface BokehParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  baseAlpha: number;
  phase: number;
  hueWarm: boolean;
}

/**
 * طبقة المؤثرات الشتوية والاحتفالية الخفيفة عبر HTML5 Canvas:
 * - تساقط ثلوج قليل جداً، بطيء وهادئ وشفاف (لا يحجب النصوص أو العمارة).
 * - جزيئات ذهبية دافئة (Golden Dust / Warm Bokeh) حول البوابة ومصادر الإضاءة.
 * - تتوقف تلقائياً عند إخفاء التبويب للحفاظ على البطارية والأداء.
 */
export function AtmosphereEffects({
  audioEnergy = 0,
  bokehBoost = 1,
  isMobile,
}: AtmosphereEffectsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const energyRef = useRef(audioEnergy);
  const boostRef = useRef(bokehBoost);

  useEffect(() => {
    energyRef.current = audioEnergy;
  }, [audioEnergy]);

  useEffect(() => {
    boostRef.current = bokehBoost;
  }, [bokehBoost]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const snowCount = atmosphere.snowEnabled
      ? isMobile
        ? atmosphere.snowCountMobile
        : atmosphere.snowCountDesktop
      : 0;

    const dustCount = atmosphere.goldenDustEnabled
      ? isMobile
        ? atmosphere.goldenDustMobile
        : atmosphere.goldenDustDesktop
      : 0;

    const flakes: Flake[] = Array.from({ length: snowCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 1.9,
      vy: 14 + Math.random() * 20, // ببطء شديد وهدوء
      vx: (Math.random() - 0.5) * 9,
      alpha: 0.14 + Math.random() * (atmosphere.snowMaxOpacity - 0.14),
      phase: Math.random() * Math.PI * 2,
    }));

    const bokeh: BokehParticle[] = Array.from({ length: dustCount }, () => {
      // تركيز لطيف حول المنتصف (البوابة/الثريا) مع انتشار طبيعي
      const spreadX = (Math.random() + Math.random()) / 2;
      const spreadY = 0.15 + Math.random() * 0.78;
      return {
        x: spreadX * width,
        y: spreadY * height,
        r: 1.4 + Math.random() * 3.8,
        vy: -(5 + Math.random() * 11),
        vx: (Math.random() - 0.5) * 6,
        baseAlpha: 0.16 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
        hueWarm: Math.random() > 0.25,
      };
    });

    let rafId: number | null = null;
    let lastTs = performance.now();

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      rafId = window.requestAnimationFrame(draw);

      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;
      const energy = energyRef.current;
      const boost = boostRef.current;

      ctx.clearRect(0, 0, width, height);

      // 1. الجزيئات الذهبية الدافئة (Warm Bokeh)
      for (let i = 0; i < bokeh.length; i++) {
        const p = bokeh[i];
        p.y += p.vy * dt * (0.9 + energy * 0.65) * Math.max(0.8, boost);
        p.x += (p.vx + Math.sin(t * 0.4 + p.phase) * 5) * dt;

        if (p.y < -16) {
          p.y = height + 14;
          p.x = ((Math.random() + Math.random()) / 2) * width;
        }
        if (p.x < -16) p.x = width + 12;
        if (p.x > width + 16) p.x = -12;

        const twinkle = 0.72 + Math.sin(t * 1.15 + p.phase) * 0.28;
        const alpha = Math.min(0.68, p.baseAlpha * twinkle * boost + energy * 0.14);

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.8);
        if (p.hueWarm) {
          grad.addColorStop(0, `rgba(255, 240, 200, ${alpha})`);
          grad.addColorStop(0.45, `rgba(198, 166, 107, ${alpha * 0.45})`);
          grad.addColorStop(1, 'rgba(198, 166, 107, 0)');
        } else {
          grad.addColorStop(0, `rgba(241, 233, 218, ${alpha * 0.85})`);
          grad.addColorStop(0.5, `rgba(223, 199, 154, ${alpha * 0.3})`);
          grad.addColorStop(1, 'rgba(223, 199, 154, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. تساقط الثلوج الخفيف والهادئ
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(t * 0.55 + f.phase) * 8) * dt;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x < -8) f.x = width + 6;
        if (f.x > width + 8) f.x = -6;

        ctx.fillStyle = `rgba(245, 242, 236, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const startLoop = () => {
      if (rafId === null && !document.hidden) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const handleVisibility = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden) {
        startLoop();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    startLoop();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isMobile]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[12] h-[100dvh] w-full"
    />
  );
}
